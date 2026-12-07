// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`, Gladys 5.1+) and the manifest
// action of the Configuration screen (`actions`).
//
// The triggers (`playback_started`, `playback_stopped`) are fired by the hub
// from the status it reads, whatever started the playback.
// -----------------------------------------------------------------------------

import { KEYS } from './zidoo/client.js';
import { ActionFailure, DONE, ERRORS, fill } from './texts.js';

/** Keys of the `send_key` scene action: the remote keys; `power_on` also wakes the player up. */
export const SCENE_KEYS = Object.keys(KEYS);

/** An Android package name: `com.netflix.ninja`. */
const PACKAGE = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/i;

export const SCENE_ACTIONS = {
  async send_key(hub, fields) {
    const player = hub.playerOf(fields.device);
    if (!SCENE_KEYS.includes(fields.key)) {
      throw new ActionFailure(ERRORS.unknown_key);
    }
    hub.logAction(player, `scene send_key ${fields.key}`);
    if (fields.key === 'power_on') {
      await hub.powerOn(player);
      return;
    }
    if (fields.key === 'standby' || fields.key === 'power_off') {
      await hub.powerOffPlayer(player, fields.key);
      return;
    }
    await hub.run(player, (client) => client.sendKey(KEYS[fields.key]));
  },

  async open_app(hub, fields) {
    const player = hub.playerOf(fields.device);
    const name = typeof fields.package === 'string' ? fields.package.trim() : '';
    if (!PACKAGE.test(name) || name.length > 200) {
      throw new ActionFailure(ERRORS.missing_app);
    }
    hub.logAction(player, `scene open_app ${name}`);
    await hub.run(player, (client) => client.openApp(name));
  },
};

/** Manifest actions (the buttons of the Configuration screen). */
export const ACTIONS = {
  async test_connection(hub) {
    const players = [...hub.players.values()];
    if (players.length === 0) {
      throw new ActionFailure(ERRORS.no_player);
    }
    const answered = [];
    const failed = [];
    for (const player of players) {
      const label = `${hub.nameOf(player)} (${player.host.replace(/:9529$/, '')})`;
      try {
        const info = await hub.identify(player);
        const model = [info.model, info.firmware].filter(Boolean).join(', ');
        answered.push(model ? `${label} — ${model}` : label);
        await hub.refresh(player);
      } catch {
        failed.push(label);
        await hub.apply(player, null);
      }
    }
    if (answered.length === 0) {
      throw new ActionFailure(fill(ERRORS.none_answered, { details: failed.join(', ') }));
    }
    return failed.length === 0
      ? fill(DONE.tested, { details: answered.join(', ') })
      : fill(DONE.some_failed, { details: answered.join(', '), failed: failed.join(', ') });
  },
};
