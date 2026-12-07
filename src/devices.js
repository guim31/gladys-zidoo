// -----------------------------------------------------------------------------
// A Zidoo player → one Gladys device, and its status → feature states.
//
// The device is keyed by its configuration slot (1 to 3): it must exist while
// the player is off, when nothing identifies it. Feature keys are forever.
//
// Gladys 5.3 music player (capabilities/music.md): the now-playing features
// carry the SDK's `${device}:${type}` ids and are published by
// publishNowPlaying (nowPlayingOf); the power switch and the activity text by
// publishChangedStates (otherStates). The remote keys are push buttons.
// The API reports no volume for the video player and offers no documented way
// to set it: volume and mute are keys, not levels.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CAT,
  DEVICE_FEATURE_TYPES as TYPE,
  DEVICE_FEATURE_UNITS as UNIT,
  MUSIC_PLAYBACK_STATE,
} from '@gladysassistant/integration-sdk';
import { KEYS } from './zidoo/client.js';
import { MODE_LABELS, NAMES, pick } from './texts.js';

export const DEVICE_TYPE = 'zidoo';
export const PARAM_HOST = 'ZIDOO_HOST';

/** Upper bound of duration and position, in seconds (display bound only). */
export const MAX_SECONDS = 86_400;
const MAX_TEXT = 200;

/**
 * The push buttons: feature key → Gladys type and the remote key it sends.
 * Without `key`, the hub uses the player's own command (play, pause, skip).
 */
export const BUTTONS = {
  play: { category: CAT.MUSIC, type: TYPE.MUSIC.PLAY },
  pause: { category: CAT.MUSIC, type: TYPE.MUSIC.PAUSE },
  stop: { category: CAT.TELEVISION, type: TYPE.TELEVISION.STOP, key: KEYS.stop },
  previous: { category: CAT.MUSIC, type: TYPE.MUSIC.PREVIOUS },
  next: { category: CAT.MUSIC, type: TYPE.MUSIC.NEXT },
  rewind: { category: CAT.TELEVISION, type: TYPE.TELEVISION.REWIND, key: KEYS.rewind },
  forward: { category: CAT.TELEVISION, type: TYPE.TELEVISION.FORWARD, key: KEYS.forward },
  up: { category: CAT.TELEVISION, type: TYPE.TELEVISION.UP, key: KEYS.up },
  down: { category: CAT.TELEVISION, type: TYPE.TELEVISION.DOWN, key: KEYS.down },
  left: { category: CAT.TELEVISION, type: TYPE.TELEVISION.LEFT, key: KEYS.left },
  right: { category: CAT.TELEVISION, type: TYPE.TELEVISION.RIGHT, key: KEYS.right },
  enter: { category: CAT.TELEVISION, type: TYPE.TELEVISION.ENTER, key: KEYS.ok },
  return: { category: CAT.TELEVISION, type: TYPE.TELEVISION.RETURN, key: KEYS.back },
  menu: { category: CAT.TELEVISION, type: TYPE.TELEVISION.MENU, key: KEYS.menu },
  tools: { category: CAT.TELEVISION, type: TYPE.TELEVISION.TOOLS, key: KEYS.pop_up_menu },
  volume_up: {
    category: CAT.TELEVISION,
    type: TYPE.TELEVISION.VOLUME_UP,
    key: KEYS.volume_up,
  },
  volume_down: {
    category: CAT.TELEVISION,
    type: TYPE.TELEVISION.VOLUME_DOWN,
    key: KEYS.volume_down,
  },
  volume_mute: {
    category: CAT.TELEVISION,
    type: TYPE.TELEVISION.VOLUME_MUTE,
    key: KEYS.mute,
  },
};

export function deviceIds(gladys, slot) {
  return gladys.externalIds(DEVICE_TYPE, String(slot));
}

/** `ext:…:zidoo:2` (or one of its features) → 2, null when not one of ours. */
export function slotOf(gladys, externalId) {
  const prefix = gladys.externalId(`${DEVICE_TYPE}:`);
  if (typeof externalId !== 'string' || !externalId.startsWith(prefix)) {
    return null;
  }
  const slot = Number(externalId.slice(prefix.length).split(':')[0]);
  return Number.isInteger(slot) ? slot : null;
}

/** `ext:…:zidoo:1:position` → `position`. */
export function featureKeyOf(externalId) {
  return typeof externalId === 'string' ? externalId.split(':').at(-1) : '';
}

/** "UHD8000" → "Zidoo UHD8000", "ZIDOO Z9X" stays as is. */
export function modelName(model) {
  return (/zidoo/i.test(model) ? model : `Zidoo ${model}`).slice(0, 60);
}

/** The name proposed at discovery: the model when known ("Zidoo UHD8000"). */
export function defaultName(slot, model) {
  if (model) {
    const name = modelName(model);
    return slot === 1 ? name : `${name.slice(0, 56)} (${slot})`;
  }
  return slot === 1 ? 'Zidoo' : `Zidoo ${slot}`;
}

/**
 * @param {Object} gladys SDK instance.
 * @param {{ slot: number, host: string, model?: string|null }} player
 * @param {string} language Language of the feature names.
 * @returns {Object} The Gladys device.
 */
export function buildDevice(gladys, { slot, host, model }, language) {
  const names = pick(NAMES, language);
  const ids = deviceIds(gladys, slot);
  const feature = (key, fields) => ({
    name: names[key],
    external_id: ids.feature(key),
    selector: ids.feature(key),
    read_only: true,
    has_feedback: false,
    keep_history: false,
    min: 0,
    max: 0,
    ...fields,
  });
  const music = (type, fields = {}) => feature(type, { category: CAT.MUSIC, type, ...fields });

  const features = [
    feature('power', {
      category: CAT.TELEVISION,
      type: TYPE.TELEVISION.BINARY,
      max: 1,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    }),
    feature('mode', { category: CAT.TEXT, type: TYPE.TEXT.TEXT }),
    music(TYPE.MUSIC.PLAYBACK_STATE, {
      max: MUSIC_PLAYBACK_STATE.IDLE,
      read_only: false,
      has_feedback: true,
    }),
    music(TYPE.MUSIC.TITLE),
    music(TYPE.MUSIC.ARTIST),
    music(TYPE.MUSIC.ALBUM),
    music(TYPE.MUSIC.DURATION, { unit: UNIT.SECONDS, max: MAX_SECONDS }),
    music(TYPE.MUSIC.POSITION, {
      unit: UNIT.SECONDS,
      max: MAX_SECONDS,
      read_only: false,
      has_feedback: true,
    }),
  ];
  for (const [key, { category, type }] of Object.entries(BUTTONS)) {
    features.push(feature(key, { category, type, max: 1, read_only: false }));
  }

  return {
    name: defaultName(slot, model),
    external_id: ids.device,
    selector: ids.device,
    model: model ? modelName(model) : 'Zidoo',
    should_poll: false,
    features,
    params: [{ name: PARAM_HOST, value: host }],
  };
}

/** The activity of a status: `video`, `music`, `idle`, or `offline` (null status). */
export function modeOf(status) {
  if (!status) {
    return 'offline';
  }
  return status.source ?? 'idle';
}

/** The music playback state of a status (null status: the player does not answer). */
export function playbackStateOf(status) {
  if (!status?.source) {
    return MUSIC_PLAYBACK_STATE.IDLE;
  }
  return status.playing ? MUSIC_PLAYBACK_STATE.PLAYING : MUSIC_PLAYBACK_STATE.PAUSED;
}

/** The title shown: the one the player reports, else the file name, else nothing. */
export function titleOf(status) {
  if (!status?.source) {
    return '';
  }
  const fromPath = decodeURIComponentSafe(
    String(status.path ?? '')
      .split('/')
      .pop() ?? '',
  );
  return (status.title || fromPath.replace(/\.[a-z0-9]{2,4}$/i, '')).slice(0, MAX_TEXT);
}

function decodeURIComponentSafe(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * The publishNowPlaying snapshot of a status. Nothing playing (or off): IDLE
 * and the texts cleared explicitly (an absent key is "unchanged").
 *
 * @param {Object|null} status The status, null when the player does not answer.
 * @returns {Object} The snapshot.
 */
export function nowPlayingOf(status) {
  if (!status?.source) {
    return {
      playback_state: MUSIC_PLAYBACK_STATE.IDLE,
      title: '',
      artist: '',
      album: '',
      duration: 0,
      position: 0,
    };
  }
  return {
    playback_state: playbackStateOf(status),
    title: titleOf(status),
    artist: (status.artist ?? '').slice(0, MAX_TEXT),
    album: (status.album ?? '').slice(0, MAX_TEXT),
    // 0 when unknown: the music box shows "Live".
    duration: Math.min(MAX_SECONDS, status.duration ?? 0),
    position: Math.min(MAX_SECONDS, status.position ?? 0),
  };
}

/** The power switch and the activity text, in the publishStates format. */
export function otherStates(gladys, slot, status, language) {
  const ids = deviceIds(gladys, slot);
  return [
    { device_feature_external_id: ids.feature('power'), state: status ? 1 : 0 },
    {
      device_feature_external_id: ids.feature('mode'),
      text: pick(MODE_LABELS, language)[modeOf(status)],
    },
  ];
}
