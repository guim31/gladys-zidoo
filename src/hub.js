// -----------------------------------------------------------------------------
// The players of the integration: their status, read every few seconds by an
// internal timer (the devices are published with `should_poll: false`: the
// core never polls them, Gladys#3198), the commands, the scene events.
//
// Only changes leave the container: publishNowPlaying diffs the now-playing
// snapshot (the position is a sample the dashboard extrapolates),
// publishChangedStates the power switch and the activity text.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { KEYS, WOL_PORT, ZidooClient, ZidooError } from './zidoo/client.js';
import {
  BUTTONS,
  buildDevice,
  defaultName,
  deviceIds,
  featureKeyOf,
  modeOf,
  nowPlayingOf,
  otherStates,
  playbackStateOf,
  slotOf,
  titleOf,
} from './devices.js';
import { MacStore } from './store.js';
import { ActionFailure, DONE, ERRORS, fill } from './texts.js';

const logger = createLogger({ name: 'zidoo' });

export const WIDGET_KEY = 'remote';
export const SCENE_TRIGGER = { STARTED: 'playback_started', STOPPED: 'playback_stopped' };

/** Consecutive missed readings before a player is considered off. */
export const MISSES_BEFORE_OFFLINE = 2;

/** Unchanged states are re-sent every 6 hours (the front flags values older than 48 h). */
const HEARTBEAT_MS = 6 * 60 * 60 * 1000;

export const DEFAULT_TIMINGS = {
  pollInterval: null, // null: the interval of the configuration
  requestTimeout: 4000,
  followUp: 2500, // re-read after a command, which takes a moment to show
  offHold: 20_000, // after standby, a player still answering while it falls asleep stays off
  wakeRetry: 2100, // the core sends one Wake-on-LAN packet per 2 s (429 beyond)
};

/** Consecutive "switching media" answers (804) tolerated before a reading counts as missed. */
const MAX_SWITCHING = 5;

export class Hub {
  /**
   * @param {Object} gladys SDK instance.
   * @param {Object} [options]
   * @param {Function} [options.fetch] fetch implementation (tests).
   * @param {Object} [options.timings] DEFAULT_TIMINGS overrides (tests).
   * @param {string|null} [options.dataDir] Where the learned MAC addresses are kept.
   * @param {Function} [options.now] Clock, ms (tests).
   */
  constructor(
    gladys,
    { fetch = globalThis.fetch, timings = {}, dataDir = null, now = () => Date.now() } = {},
  ) {
    this.gladys = gladys;
    this.now = now;
    this.fetch = fetch;
    this.timings = { ...DEFAULT_TIMINGS, ...timings };
    this.store = new MacStore(dataDir);
    this.players = new Map();
    this.language = 'fr';
    this.interval = 5;
    this.powerOff = 'standby';
    this.timer = null;
    this.followUps = new Set();
    this.widgetSignature = '';
  }

  /** Applies a normalized config; keeps the status of a player whose address did not change. */
  async configure({ players, language, interval = 5, powerOff = 'standby' }) {
    await this.store.load();
    this.language = language;
    this.powerOff = powerOff;
    const next = new Map();
    for (const { slot, host, mac } of players) {
      const previous = this.players.get(slot);
      const player =
        previous?.host === host
          ? previous
          : {
              slot,
              host,
              client: new ZidooClient({
                host,
                fetch: this.fetch,
                timeout: this.timings.requestTimeout,
              }),
              status: null,
              reachable: null,
              busy: null,
              misses: 0,
              generation: 0,
              switching: 0,
              offUntil: 0,
              model: null,
              firmware: null,
            };
      player.mac = mac ?? null;
      next.set(slot, player);
    }
    this.players = next;
    if (interval !== this.interval) {
      this.interval = interval;
      if (this.timer) {
        this.startPolling();
      }
    }
  }

  /** The devices of the configured players, in the language of the names. */
  buildDevices() {
    return [...this.players.values()].map((player) =>
      buildDevice(this.gladys, player, this.language),
    );
  }

  async publishDevices() {
    await this.gladys.publishDiscoveredDevices(this.buildDevices());
  }

  isCreated(slot) {
    const id = deviceIds(this.gladys, slot).device;
    return (this.gladys.devices ?? []).some((device) => device.external_id === id);
  }

  /** The name the user gave the device in Gladys, else the default one. */
  nameOf(player) {
    const id = deviceIds(this.gladys, player.slot).device;
    const created = (this.gladys.devices ?? []).find((device) => device.external_id === id);
    return created?.name || defaultName(player.slot, player.model);
  }

  /** The MAC address for Wake-on-LAN: the configured one, else the one the player reported. */
  macOf(player) {
    return player.mac ?? this.store.get(player.host);
  }

  /** The player of a device (or device external id), or an ActionFailure. */
  playerOf(deviceOrId) {
    const externalId = typeof deviceOrId === 'string' ? deviceOrId : deviceOrId?.external_id;
    const player = this.players.get(slotOf(this.gladys, externalId));
    if (!player) {
      throw new ActionFailure(ERRORS.unknown_device);
    }
    return player;
  }

  /** A ZidooError, in the user's words. */
  failure(player, err) {
    if (err instanceof ActionFailure) {
      return err;
    }
    let code = 'unreachable';
    if (err instanceof ZidooError) {
      // An HTTP error means something answers on that port, but not a player.
      code = err.code === 'http' ? 'invalid' : err.code;
    }
    return new ActionFailure(
      fill(ERRORS[code] ?? ERRORS.unreachable, { name: this.nameOf(player) }),
    );
  }

  // --- Reading ---------------------------------------------------------------------

  /** Model, firmware and MAC address, read once per address. */
  async identify(player) {
    const info = await player.client.model();
    player.model = info.model;
    player.firmware = info.firmware;
    await this.store.set(player.host, info.mac);
    return info;
  }

  /** Reads one player and publishes what changed. Never throws. */
  async refresh(player) {
    if (player.busy) {
      return player.busy;
    }
    player.busy = (async () => {
      const generation = player.generation;
      let status = null;
      try {
        if (!player.model) {
          await this.identify(player);
        }
        status = await player.client.readStatus();
        player.switching = 0;
      } catch (err) {
        if (err.code === 'busy' && player.switching < MAX_SWITCHING) {
          // Switching media: the next reading tells what plays.
          player.switching += 1;
          return;
        }
        logger.debug(`Status of player ${player.slot}: ${err.message}`);
      }
      // A command answered meanwhile: its reading is newer than this one.
      if (generation !== player.generation) {
        return;
      }
      if (status !== null && this.now() < player.offUntil) {
        // Turned off by Gladys: still answering while it falls asleep.
        return;
      }
      if (status === null && player.reachable && player.misses + 1 < MISSES_BEFORE_OFFLINE) {
        // One missed reading (Wi-Fi, a busy player) is not an outage: keep the
        // last status, no event, no log.
        player.misses += 1;
        return;
      }
      await this.apply(player, status);
    })().finally(() => {
      player.busy = null;
    });
    return player.busy;
  }

  async refreshAll() {
    await Promise.all([...this.players.values()].map((player) => this.refresh(player)));
  }

  /**
   * Records a status (null: the player does not answer), fires the scene
   * events and publishes the states of a created device.
   */
  async apply(player, status) {
    const previous = player.status;
    const wasReachable = player.reachable;
    player.reachable = status !== null;
    player.status = status;
    player.misses = 0;

    if (wasReachable !== player.reachable) {
      const name = this.nameOf(player);
      if (player.reachable) {
        logger.info(`${name} answers (${player.model ?? 'Zidoo'})`);
      } else if (wasReachable !== null || this.isCreated(player.slot)) {
        // A player in standby does not answer either: not an error.
        logger.info(`${name} does not answer (off or unreachable)`);
      }
    }

    // No event on the first reading: what plays at start-up did not just start.
    if (wasReachable !== null) {
      await this.fireSceneEvents(player, previous, status);
    }

    if (this.isCreated(player.slot)) {
      await this.publishStates(player);
    }
    this.nudgeWidget();
  }

  async publishStates(player) {
    const ids = deviceIds(this.gladys, player.slot);
    try {
      await this.gladys.publishChangedStates(
        otherStates(this.gladys, player.slot, player.status, this.language),
        { heartbeat: HEARTBEAT_MS },
      );
      await this.gladys.publishNowPlaying(ids.device, nowPlayingOf(player.status));
      player.publishFailing = false;
    } catch (err) {
      // One warning per outage, not one per reading.
      logger[player.publishFailing ? 'debug' : 'warn'](`States not published: ${err.message}`);
      player.publishFailing = true;
    }
  }

  async fireSceneEvents(player, previous, status) {
    const was = previous?.source ?? null;
    const now = status?.source ?? null;
    let key = null;
    if (now && (!was || previous.path !== status.path || previous.title !== status.title)) {
      key = SCENE_TRIGGER.STARTED;
    } else if (was && !now) {
      key = SCENE_TRIGGER.STOPPED;
    }
    if (!key) {
      return;
    }
    const source = now ? status : previous;
    const data = {
      device: deviceIds(this.gladys, player.slot).device,
      media: source.source === 'video' ? 'video' : 'audio',
      title: titleOf(source),
      player: this.nameOf(player),
    };
    logger.debug(`Scene event ${key}: ${data.media} on ${data.player}`);
    try {
      await this.gladys.publishSceneEvent(key, data);
      this.sceneEventsFailing = false;
    } catch (err) {
      logger[this.sceneEventsFailing ? 'debug' : 'warn'](`Scene event not sent: ${err.message}`);
      this.sceneEventsFailing = true;
    }
  }

  /** Asks the dashboards to re-pull the widget when what it shows changed. */
  nudgeWidget() {
    const signature = JSON.stringify(
      [...this.players.values()].map(({ slot, status }) => [
        slot,
        modeOf(status),
        playbackStateOf(status),
        titleOf(status),
      ]),
    );
    if (signature !== this.widgetSignature) {
      this.widgetSignature = signature;
      this.gladys.requestWidgetRefresh(WIDGET_KEY);
    }
  }

  startPolling() {
    this.stopPolling();
    this.timer = setInterval(
      () => {
        this.refreshAll().catch((err) => logger.debug(`Polling: ${err.message}`));
      },
      this.timings.pollInterval ?? this.interval * 1000,
    );
    this.timer.unref?.();
  }

  stopPolling() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    for (const timeout of this.followUps) {
      clearTimeout(timeout);
    }
    this.followUps.clear();
  }

  /** Re-reads a player a moment after a command, which takes a moment to show. */
  followUp(player) {
    const timeout = setTimeout(() => {
      this.followUps.delete(timeout);
      // The address of the slot may have changed meanwhile: that player is gone.
      if (this.players.get(player.slot) !== player) {
        return;
      }
      this.refresh(player).catch(() => {});
    }, this.timings.followUp);
    timeout.unref?.();
    this.followUps.add(timeout);
  }

  // --- Commands --------------------------------------------------------------------

  /**
   * Runs a command on a player, then reads and applies its status.
   *
   * @param {Object} player The player.
   * @param {Function} run `(client) => Promise`.
   */
  async run(player, run) {
    // Readings started before this command are stale once it answers.
    player.generation += 1;
    try {
      await run(player.client);
    } catch (err) {
      throw this.failure(player, err);
    }
    // And so are those started while it ran: they may have read the state before it.
    player.generation += 1;
    try {
      await this.apply(player, await player.client.readStatus());
    } catch (err) {
      logger.debug(`Status after a command on player ${player.slot}: ${err.message}`);
    }
    this.followUp(player);
  }

  /** What plays now, read from the player (a command acts on the current media). */
  async current(client) {
    return client.readStatus();
  }

  requireLoaded(player, status) {
    if (!status?.source) {
      throw new ActionFailure(fill(ERRORS.nothing_playing, { name: this.nameOf(player) }));
    }
  }

  /**
   * Wakes a player up: Wake-on-LAN through the core (the container cannot
   * broadcast), and the power key in case it only sleeps.
   *
   * @returns {Promise<Object>} The success message.
   */
  async powerOn(player) {
    player.offUntil = 0;
    if (player.reachable && player.misses === 0) {
      // It answers: it is on already.
      return fill(DONE.done, { name: this.nameOf(player) });
    }
    player.generation += 1;
    const mac = this.macOf(player);
    let woken = false;
    if (mac) {
      woken = await this.wake(mac);
    }
    // A player that only sleeps may still take the power key.
    let keyed = false;
    try {
      await player.client.sendKey(KEYS.power_on);
      keyed = true;
    } catch (err) {
      logger.debug(`Power key on player ${player.slot}: ${err.message}`);
    }
    if (!woken && !keyed) {
      throw new ActionFailure(
        fill(mac ? ERRORS.unreachable : ERRORS.cannot_wake, { name: this.nameOf(player) }),
      );
    }
    this.followUp(player);
    return fill(keyed ? DONE.done : DONE.waking, { name: this.nameOf(player) });
  }

  /** One Wake-on-LAN packet through the core, again once after its 2 s rate limit. */
  async wake(mac) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        await this.gladys.wakeOnLan(mac, { port: WOL_PORT });
        return true;
      } catch (err) {
        if (attempt === 0 && err.status === 429) {
          await new Promise((resolve) => setTimeout(resolve, this.timings.wakeRetry));
          continue;
        }
        logger.warn(`Wake-on-LAN not sent: ${err.message}`);
      }
    }
    return false;
  }

  /**
   * Standby or full power off (the configured one, unless `mode` is given);
   * the player is shown off at once and kept off while it falls asleep.
   */
  async powerOffPlayer(player, mode = this.powerOff) {
    player.generation += 1;
    try {
      await player.client.sendKey(mode === 'power_off' ? KEYS.power_off : KEYS.standby);
    } catch (err) {
      throw this.failure(player, err);
    }
    player.generation += 1;
    player.offUntil = this.now() + this.timings.offHold;
    await this.apply(player, null);
  }

  /** The commands of the feature keys (setValue, widget, scenes). */
  async command(player, key, value) {
    switch (key) {
      case 'power':
        if (Number(value) === 1) {
          await this.powerOn(player);
        } else {
          await this.powerOffPlayer(player);
        }
        return;
      case 'playback_state':
        if (Number(value) === 2) {
          return this.command(player, 'stop');
        }
        return this.command(player, Number(value) === 1 ? 'play' : 'pause');
      case 'play':
        await this.run(player, async (client) => {
          const status = await this.current(client);
          return status.source ? client.setPlaying(status, true) : client.sendKey(KEYS.play);
        });
        return;
      case 'pause':
        await this.run(player, async (client) => {
          const status = await this.current(client);
          this.requireLoaded(player, status);
          return client.setPlaying(status, false);
        });
        return;
      case 'previous':
      case 'next':
        await this.run(player, async (client) => {
          const status = await this.current(client);
          return status.source ? client.skip(status, key === 'next') : client.sendKey(KEYS[key]);
        });
        return;
      case 'position':
        await this.run(player, async (client) => {
          const status = await this.current(client);
          this.requireLoaded(player, status);
          return client.seek(status, Number(value));
        });
        return;
      default: {
        const button = BUTTONS[key];
        if (!button?.key) {
          throw new ActionFailure(ERRORS.unknown_key);
        }
        await this.run(player, (client) => client.sendKey(button.key));
      }
    }
  }

  /** One info line per user action (device control, widget, scene). */
  logAction(player, what) {
    logger.info(`${this.nameOf(player)}: ${what}`);
  }

  async setValue(device, feature, value) {
    const player = this.playerOf(device);
    const key = featureKeyOf(feature.external_id);
    this.logAction(player, `${key} = ${value}`);
    await this.command(player, key, value);
  }
}
