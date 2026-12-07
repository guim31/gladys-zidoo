// -----------------------------------------------------------------------------
// Integration configuration (manifest `config_schema`): up to three players,
// an address and an optional MAC address each, the reading interval, what
// "off" does, and the language of the texts the container produces.
// -----------------------------------------------------------------------------

import { withPort } from './zidoo/client.js';

export const LANGUAGES = ['en', 'fr', 'de', 'es'];

/** Number of player slots (`host_1` … `host_3`). Slots are the device ids: forever. */
export const SLOTS = [1, 2, 3];

export const POWER_OFF_MODES = ['standby', 'power_off'];

/** Reading interval bounds, in seconds (an integer field: the form has no step). */
export const INTERVAL = { min: 2, max: 60 };

// Defaults: they MUST match the `default` values of the manifest
// (test/manifest.test.js checks it).
export const DEFAULT_CONFIG = {
  host_1: '',
  mac_1: '',
  host_2: '',
  mac_2: '',
  host_3: '',
  mac_3: '',
  interval: 5,
  power_off: 'standby',
  language: 'fr',
};

/**
 * Cleans an address typed by the user: `http://192.0.2.10:9529/` → `192.0.2.10:9529`.
 *
 * @param {unknown} raw The field value.
 * @returns {{ host: string|null, invalid: boolean }} `address:port` (null when empty).
 */
export function parseHost(raw) {
  const text = String(raw ?? '').trim();
  if (text === '') {
    return { host: null, invalid: false };
  }
  const host = withPort(
    text
      .replace(/^https?:\/\//i, '')
      .replace(/\/.*$/, '')
      .toLowerCase(),
  );
  return host ? { host, invalid: false } : { host: null, invalid: true };
}

/**
 * `AA-BB-CC-DD-EE-FF`, `aabb.ccdd.eeff` or `aabbccddeeff` → `aa:bb:cc:dd:ee:ff`.
 *
 * @param {unknown} raw The field value.
 * @returns {{ mac: string|null, invalid: boolean }} The MAC address (null when empty).
 */
export function parseMac(raw) {
  const text = String(raw ?? '').trim();
  if (text === '') {
    return { mac: null, invalid: false };
  }
  const hex = text.replace(/[:\-.\s]/g, '').toLowerCase();
  if (!/^[0-9a-f]{12}$/.test(hex)) {
    return { mac: null, invalid: true };
  }
  return { mac: hex.match(/../g).join(':'), invalid: false };
}

/** The interval in seconds, within its bounds; the default when not a number. */
export function parseInterval(raw) {
  const value = Number(String(raw ?? '').replace(',', '.'));
  if (!Number.isFinite(value) || String(raw ?? '').trim() === '') {
    return DEFAULT_CONFIG.interval;
  }
  return Math.min(INTERVAL.max, Math.max(INTERVAL.min, Math.round(value)));
}

/**
 * @param {Record<string, unknown>} [raw] The config returned by the SDK.
 * @returns {{ players: Array<{ slot: number, host: string, mac: string|null }>,
 *   invalid: number[], invalidMac: number[], interval: number, powerOff: string,
 *   language: string }}
 */
export function normalizeConfig(raw = {}) {
  const players = [];
  const invalid = [];
  const invalidMac = [];
  for (const slot of SLOTS) {
    const { host, invalid: bad } = parseHost(raw?.[`host_${slot}`]);
    const { mac, invalid: badMac } = parseMac(raw?.[`mac_${slot}`]);
    if (bad) {
      invalid.push(slot);
    } else if (host && !players.some((player) => player.host === host)) {
      // The same player typed twice would be two devices: the first slot wins.
      players.push({ slot, host, mac });
      if (badMac) {
        invalidMac.push(slot);
      }
    }
  }
  const language = LANGUAGES.includes(raw?.language) ? raw.language : DEFAULT_CONFIG.language;
  const powerOff = POWER_OFF_MODES.includes(raw?.power_off)
    ? raw.power_off
    : DEFAULT_CONFIG.power_off;
  return {
    players,
    invalid,
    invalidMac,
    interval: parseInterval(raw?.interval),
    powerOff,
    language,
  };
}
