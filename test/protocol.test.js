// -----------------------------------------------------------------------------
// The Zidoo answers of the documentation (test/fixtures/zidoo/, examples of
// https://apidoc.zidoo.tv, addresses anonymized) turned into statuses, and the
// configuration parsing.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  modelOf,
  musicV1StatusOf,
  musicV2StatusOf,
  videoStatusOf,
  withPort,
} from '../src/zidoo/client.js';
import { normalizeConfig, parseInterval, parseMac } from '../src/config.js';
import { titleOf } from '../src/devices.js';

const fixture = async (name) =>
  JSON.parse(await readFile(new URL(`./fixtures/zidoo/${name}.json`, import.meta.url), 'utf8'));

test('getModel: model, firmware and the wired MAC address', async () => {
  assert.deepEqual(modelOf(await fixture('get-model')), {
    model: 'UHD8000',
    firmware: 'v1.2.22',
    mac: '02:00:5e:10:00:01',
  });
  assert.deepEqual(modelOf({ status: 200 }), { model: null, firmware: null, mac: null });
});

test('video getPlayStatus: title, playing, times in seconds; 806 is nothing', async () => {
  assert.deepEqual(videoStatusOf(await fixture('video-playing')), {
    source: 'video',
    playing: true,
    title: 'The Revenant',
    artist: '',
    album: '',
    path: '/emby/videos/33370/stream.bluray',
    duration: 9381,
    position: 3,
  });
  assert.equal(videoStatusOf(await fixture('video-none')), null);
});

test('music v2 getState and v1 getPlayStatus', async () => {
  const v2 = musicV2StatusOf(await fixture('music-v2-playing'));
  assert.equal(v2.playing, true);
  assert.equal(v2.title, 'Ai Wo Bie Zou');
  assert.equal(v2.album, '24bit 192KHZ MQS');
  assert.equal(v2.duration, 284);
  assert.equal(v2.position, 135);
  assert.equal(
    musicV2StatusOf({ ...(await fixture('music-v2-playing')), state: 4 }).playing,
    false,
  );
  assert.equal(musicV2StatusOf({ state: 0 }), null);

  const v1 = musicV1StatusOf(await fixture('music-v1-playing'));
  assert.equal(v1.artist, 'Claude Debussy');
  assert.equal(v1.position, 61);
  assert.equal(musicV1StatusOf({ status: 200, isPlay: false, music: {} }), null);
});

test('a title falls back to the file name', () => {
  const status = { source: 'video', title: '', path: '/mnt/smb/nas#Movies/Big%20Buck%20Bunny.mkv' };
  assert.equal(titleOf(status), 'Big Buck Bunny');
  assert.equal(titleOf(null), '');
});

test('addresses, MAC addresses and interval of the configuration', () => {
  assert.equal(withPort('192.0.2.10'), '192.0.2.10:9529');
  assert.equal(withPort('192.0.2.10:8080'), '192.0.2.10:8080');
  assert.equal(withPort('a b'), null);
  const config = normalizeConfig({
    host_1: 'http://192.0.2.10/',
    mac_1: '02-00-5E-10-00-01',
    host_2: '192.0.2.10:9529',
    host_3: 'zidoo.lan',
    interval: '1',
    power_off: 'explode',
    language: 'de',
  });
  assert.deepEqual(config.players, [
    { slot: 1, host: '192.0.2.10:9529', mac: '02:00:5e:10:00:01' },
    { slot: 3, host: 'zidoo.lan:9529', mac: null },
  ]);
  assert.equal(config.interval, 2);
  assert.equal(config.powerOff, 'standby');
  assert.equal(config.language, 'de');
  assert.equal(parseInterval(''), 5);
  assert.equal(parseInterval(600), 60);
  assert.deepEqual(parseMac('0200.5e10.0001'), { mac: '02:00:5e:10:00:01', invalid: false });
  assert.equal(parseMac('02:00:5e').invalid, true);
});
