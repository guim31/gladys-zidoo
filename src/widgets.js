// -----------------------------------------------------------------------------
// Dashboard widget `remote` (manifest `widgets`, Gladys 5.1+): what the player
// plays, its position, and up to four buttons — play/pause, stop, volume
// down, volume up, power.
//
// Budget (8 components, 2 texts and 4 buttons at most): heading, caption,
// status list and four buttons, by priority — while something plays,
// play/pause, stop and the volume keys; otherwise the volume keys and power.
// The volume and power buttons can be hidden (settings).
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { deviceIds, modeOf, playbackStateOf, titleOf } from './devices.js';
import { WIDGET_KEY } from './hub.js';
import { ActionFailure, DONE, ERRORS, MODE_LABELS, fill, pick } from './texts.js';

export { WIDGET_KEY };

/** The core drops the buttons of a widget beyond four. */
const MAX_BUTTONS = 4;

export const WIDGET_ACTIONS = ['play_pause', 'stop', 'volume_down', 'volume_up', 'power'];

export const TEXT = {
  pick: {
    en: 'Choose a Zidoo player in the widget settings.',
    fr: 'Choisissez un lecteur Zidoo dans les réglages du widget.',
    de: 'Wähle einen Zidoo-Player in den Widget-Einstellungen.',
    es: 'Elija un reproductor Zidoo en los ajustes del widget.',
  },
  unknown: ERRORS.unknown_device,
  activity: { en: 'Activity', fr: 'Activité', de: 'Aktivität', es: 'Actividad' },
  position: { en: 'Position', fr: 'Position', de: 'Position', es: 'Posición' },
  play: { en: 'Play', fr: 'Lire', de: 'Abspielen', es: 'Reproducir' },
  pause: { en: 'Pause', fr: 'Pause', de: 'Pause', es: 'Pausa' },
  stop: { en: 'Stop', fr: 'Stop', de: 'Stopp', es: 'Detener' },
  volume_down: { en: 'Volume −', fr: 'Volume −', de: 'Leiser', es: 'Volumen −' },
  volume_up: { en: 'Volume +', fr: 'Volume +', de: 'Lauter', es: 'Volumen +' },
  power_on: { en: 'Turn on', fr: 'Allumer', de: 'Einschalten', es: 'Encender' },
  power_off: { en: 'Turn off', fr: 'Éteindre', de: 'Ausschalten', es: 'Apagar' },
};

const MODE_COLORS = {
  offline: WIDGET_COLORS.NEUTRAL,
  idle: WIDGET_COLORS.PRIMARY,
  video: WIDGET_COLORS.SUCCESS,
  music: WIDGET_COLORS.SUCCESS,
};

const textOnly = (text) => ({
  ttl_seconds: 300,
  components: [{ type: 'text', variant: 'body', text }],
});

/** 5025 → "1:23:45", 225 → "3:45". */
export function formatPosition(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '';
  }
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

function button(lang, key, icon, label = key) {
  return { type: 'button', label: pick(TEXT[label], lang), icon, action: { key } };
}

const isTrue = (value) => value === true || value === 'true';

function playerOfSettings(hub, settings) {
  return [...hub.players.values()].find(
    (player) => deviceIds(hub.gladys, player.slot).device === settings.device,
  );
}

/**
 * @param {Object} hub The hub.
 * @param {{ settings?: Object, language?: string }} request The widget request.
 * @returns {Object} The widget content.
 */
export function buildContent(hub, { settings = {}, language = 'en' } = {}) {
  const lang = MODE_LABELS[language] ? language : 'en';
  if (typeof settings.device !== 'string' || settings.device === '') {
    return textOnly(pick(TEXT.pick, lang));
  }
  const player = playerOfSettings(hub, settings);
  if (!player) {
    return textOnly(pick(TEXT.unknown, lang));
  }
  const { status } = player;
  const mode = modeOf(status);
  const modeLabel = pick(MODE_LABELS, lang)[mode];
  const title = titleOf(status);
  const name = hub.nameOf(player);

  const components = [
    { type: 'text', variant: 'heading', text: (title || name).slice(0, 80) },
    {
      type: 'text',
      variant: 'caption',
      text: (title ? [status.artist, name].filter(Boolean).join(' · ') : modeLabel).slice(0, 80),
    },
  ];

  const items = [
    { label: pick(TEXT.activity, lang), value: modeLabel.slice(0, 40), color: MODE_COLORS[mode] },
  ];
  if (status?.source && status.position !== null && status.position !== undefined) {
    items.push({
      label: pick(TEXT.position, lang),
      value: status.duration
        ? `${formatPosition(status.position)} / ${formatPosition(status.duration)}`
        : formatPosition(status.position),
      icon: 'clock',
    });
  }
  components.push({ type: 'status', items });

  const buttons = [];
  if (status?.source) {
    buttons.push(
      status.playing
        ? button(lang, 'play_pause', 'pause', 'pause')
        : button(lang, 'play_pause', 'play', 'play'),
      button(lang, 'stop', 'square'),
    );
  }
  if (status && !isTrue(settings.hide_volume)) {
    buttons.push(button(lang, 'volume_down', 'volume-1'), button(lang, 'volume_up', 'volume-2'));
  }
  if (!isTrue(settings.hide_power)) {
    buttons.push(button(lang, 'power', 'power', status ? 'power_off' : 'power_on'));
  }
  components.push(...buttons.slice(0, MAX_BUTTONS));

  // The position moves: re-read every 15 s while something plays.
  return { ttl_seconds: status?.source ? 15 : 120, components };
}

export const WIDGETS = {
  [WIDGET_KEY]: {
    get(hub, request) {
      return buildContent(hub, request ?? {});
    },

    /** A widget action receives no language: the toast carries all four. */
    async action(hub, actionKey, { settings = {} } = {}) {
      const player = hub.playerOf(settings.device);
      hub.logAction(player, `widget ${actionKey}`);
      switch (actionKey) {
        case 'play_pause':
          await hub.command(player, playbackStateOf(player.status) === 1 ? 'pause' : 'play');
          break;
        case 'stop':
        case 'volume_down':
        case 'volume_up':
          await hub.command(player, actionKey);
          break;
        case 'power':
          if (!player.status) {
            return hub.powerOn(player);
          }
          await hub.powerOffPlayer(player);
          break;
        default:
          throw new ActionFailure(ERRORS.unknown_key);
      }
      return fill(DONE.done, { name: hub.nameOf(player) });
    },
  },
};
