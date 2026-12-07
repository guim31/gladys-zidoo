// -----------------------------------------------------------------------------
// The integration against the SDK's fake Gladys and fake players: discovery,
// states of the created devices (internal polling, no onPoll), commands,
// Wake-on-LAN, scene events, a player that stops answering, quiet logs.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MUSIC_PLAYBACK_STATE as PLAYBACK } from '@gladysassistant/integration-sdk';
import { FakeZidoo, until } from './helpers/fakeZidoo.js';
import { createAll, createWorld } from './helpers/world.js';

const ID = 'ext:test-integration:zidoo:1';
const f = (key, slot = 1) => `ext:test-integration:zidoo:${slot}:${key}`;
const feature = (gladys, key) =>
  gladys.fake.discoveredDevices[0].features.find((item) => item.external_id === f(key));
const wakes = (gladys) => gladys.fake.requests.filter((r) => r.path === '/network/wake');

async function created(options) {
  const world = await createWorld(options);
  await createAll(world.gladys);
  world.hub.startPolling();
  return world;
}

test('a configured player is discovered with its model, even before it is added', async (t) => {
  const { gladys, app } = await createWorld();
  t.after(() => app.stop());
  const [device] = gladys.fake.discoveredDevices;
  assert.equal(device.external_id, ID);
  assert.equal(device.name, 'Zidoo UHD8000');
  assert.equal(device.should_poll, false);
  assert.deepEqual(device.params, [{ name: 'ZIDOO_HOST', value: '192.0.2.10:9529' }]);
  assert.equal(feature(gladys, 'power').name, 'Marche', 'French names by default');
  assert.equal(gladys.fake.states.length, 0, 'no state before the device exists');
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('a video: every state once created, then only changes, from the internal timer', async (t) => {
  const player = new FakeZidoo().playVideo();
  const { gladys, app } = await created({ players: [player] });
  t.after(() => app.stop());
  const poll = t.mock.method(gladys.fake, 'poll');

  assert.equal(gladys.fake.lastState(f('power')), 1);
  assert.equal(gladys.fake.lastState(f('mode')), "Lecture d'une vidéo");
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.PLAYING);
  assert.equal(gladys.fake.lastState(f('title')), 'Big Buck Bunny');
  assert.equal(gladys.fake.lastState(f('duration')), 596);

  const count = gladys.fake.states.length;
  await new Promise((resolve) => setTimeout(resolve, 80)); // several readings
  assert.equal(gladys.fake.states.length, count, 'nothing republished while nothing changes');

  player.playback.playing = false;
  await until(() => gladys.fake.lastState(f('playback_state')) === PLAYBACK.PAUSED, 1000, 'pause');
  player.stopPlayback();
  await until(() => gladys.fake.lastState(f('playback_state')) === PLAYBACK.IDLE, 1000, 'stop');
  assert.equal(gladys.fake.lastState(f('title')), '');
  assert.equal(gladys.fake.lastState(f('mode')), 'Aucune lecture');
  assert.equal(gladys.fake.lastState(f('power')), 1);
  assert.equal(poll.mock.callCount(), 0, 'the core never had to poll');
});

test('music: API v2 on a recent model, v1 on an older one', async (t) => {
  const recent = new FakeZidoo().playMusic();
  const older = new FakeZidoo({ address: '192.0.2.11', model: 'Z9X', musicApi: 'v1' }).playMusic({
    title: 'Song',
    artist: 'Band',
    playing: false,
  });
  const { gladys, app } = await created({ players: [recent, older] });
  t.after(() => app.stop());
  assert.equal(gladys.fake.lastState(f('mode')), 'Lecture de musique');
  assert.equal(gladys.fake.lastState(f('artist')), 'Claude Debussy');
  assert.equal(gladys.fake.lastState(f('album')), 'Suite bergamasque');
  assert.equal(gladys.fake.lastState(f('position')), 61);
  assert.equal(gladys.fake.lastState(f('title', 2)), 'Song');
  assert.equal(gladys.fake.lastState(f('playback_state', 2)), PLAYBACK.PAUSED);
  assert.ok(older.requests.some((r) => r.endpoint === 'ZidooMusicControl/getPlayStatus'));
});

test('a player that stops answering is off, then comes back; one log line each way', async (t) => {
  const player = new FakeZidoo().playVideo();
  const lines = [];
  const logger = {};
  for (const level of ['debug', 'info', 'warn', 'error']) logger[level] = () => {};
  const { gladys, app } = await created({ players: [player], logger });
  t.after(() => app.stop());
  const previous = process.env.LOG_LEVEL;
  process.env.LOG_LEVEL = 'info';
  t.after(() => {
    process.env.LOG_LEVEL = previous;
  });
  const keep = (...args) => lines.push(args.map(String).join(' '));
  t.mock.method(console, 'log', keep);
  t.mock.method(console, 'error', keep);

  player.playback.position += 30_000; // normal reading: nothing at info
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.deepEqual(lines, []);

  player.online = false;
  await until(() => gladys.fake.lastState(f('power')) === 0, 1000, 'off');
  assert.equal(gladys.fake.lastState(f('mode')), 'Éteint (ne répond pas)');
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.IDLE);
  await new Promise((resolve) => setTimeout(resolve, 60));
  player.online = true;
  await until(() => gladys.fake.lastState(f('power')) === 1, 1000, 'back');
  assert.equal(lines.length, 2, lines.join('\n'));
  assert.match(lines[0], /does not answer/);
  assert.match(lines[1], /answers/);
});

test('video commands use the player API, and their result is published', async (t) => {
  const player = new FakeZidoo().playVideo();
  const { gladys, app } = await created({ players: [player] });
  t.after(() => app.stop());
  const [device] = gladys.fake.discoveredDevices;
  const set = (key, value) => gladys.fake.setValue(device, feature(gladys, key), value);

  assert.deepEqual(await set('playback_state', PLAYBACK.PAUSED), { success: true });
  assert.equal(player.requests.at(-2).endpoint, 'ZidooVideoPlay/changeStatus');
  assert.equal(player.playback.playing, false);
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.PAUSED);
  await set('play', 1);
  assert.equal(player.playback.playing, true);
  await set('position', 300);
  assert.equal(player.playback.position, 300_000, 'ms, parameter spelt "positon"');
  await set('next', 1);
  assert.equal(gladys.fake.lastState(f('title')), 'Next video');
  await set('up', 1);
  assert.equal(player.keys.at(-1), 'Key.Up');
  await set('volume_mute', 1);
  assert.equal(player.keys.at(-1), 'Key.Mute');
  await set('playback_state', PLAYBACK.IDLE);
  assert.equal(player.keys.at(-1), 'Key.MediaStop');
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.IDLE);

  const refused = await set('pause', 1);
  assert.equal(refused.success, false, 'nothing to pause');
  assert.match(refused.error.fr, /Rien n'est en lecture/);
});

test('music commands: the v2 toggle only when needed, seek in ms', async (t) => {
  const player = new FakeZidoo().playMusic();
  const { gladys, app } = await created({ players: [player] });
  t.after(() => app.stop());
  const [device] = gladys.fake.discoveredDevices;
  const set = (key, value) => gladys.fake.setValue(device, feature(gladys, key), value);
  await set('play', 1);
  assert.ok(!player.requests.some((r) => r.endpoint.endsWith('playOrPause')), 'already playing');
  await set('pause', 1);
  assert.equal(player.playback.playing, false);
  await set('position', 120);
  assert.equal(player.playback.position, 120_000);
  await set('previous', 1);
  assert.equal(gladys.fake.lastState(f('title')), 'Previous song');
});

test('power: standby key off; Wake-on-LAN through the core with the learned MAC', async (t) => {
  const dataDir = await mkdtemp(join(tmpdir(), 'zidoo-'));
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  const player = new FakeZidoo();
  const { gladys, app } = await created({ players: [player], dataDir });
  t.after(() => app.stop());
  const [device] = gladys.fake.discoveredDevices;
  const saved = JSON.parse(await readFile(join(dataDir, 'zidoo-macs.json'), 'utf8'));
  assert.deepEqual(saved, { '192.0.2.10:9529': '02:00:5e:10:00:01' }, 'the wired MAC');

  await gladys.fake.setValue(device, feature(gladys, 'power'), 0);
  assert.equal(player.keys.at(-1), 'Key.PowerOn.Standby');
  await until(() => gladys.fake.lastState(f('power')) === 0, 1000, 'off');

  const on = await gladys.fake.setValue(device, feature(gladys, 'power'), 1);
  assert.equal(on.success, true);
  assert.deepEqual(wakes(gladys).at(-1).body, { mac: '02:00:5e:10:00:01', port: 9517 });
});

test('a MAC learned before a restart still wakes a player found off', async (t) => {
  const dataDir = await mkdtemp(join(tmpdir(), 'zidoo-'));
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  const first = await createWorld({ dataDir });
  first.app.stop();
  const player = new FakeZidoo();
  player.online = false;
  const { gladys, app } = await createWorld({ players: [player], dataDir });
  t.after(() => app.stop());
  const ack = await gladys.fake.sceneAction('send_key', { device: ID, key: 'power_on' });
  assert.equal(ack.success, true);
  assert.equal(wakes(gladys).at(-1).body.mac, '02:00:5e:10:00:01');
});

test('turning on a player never seen, without MAC address, fails in red', async (t) => {
  const player = new FakeZidoo();
  player.online = false;
  const { gladys, app } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  const ack = await gladys.fake.sceneAction('send_key', { device: ID, key: 'power_on' });
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /adresse MAC est inconnue/);
  assert.equal(wakes(gladys).length, 0);

  const configured = await createWorld({
    players: [player],
    config: { host_1: player.address, mac_1: '02-00-5E-10-00-AA', power_off: 'power_off' },
  });
  t.after(() => configured.app.stop());
  const woken = await configured.gladys.fake.sceneAction('send_key', {
    device: ID,
    key: 'power_on',
  });
  assert.equal(woken.success, true);
  assert.equal(wakes(configured.gladys).at(-1).body.mac, '02:00:5e:10:00:aa');
});

test('full power off when chosen in the configuration', async (t) => {
  const player = new FakeZidoo();
  const { gladys, app } = await createWorld({
    players: [player],
    config: { host_1: player.address, power_off: 'power_off' },
  });
  t.after(() => app.stop());
  await createAll(gladys);
  const [device] = gladys.fake.discoveredDevices;
  await gladys.fake.setValue(device, feature(gladys, 'power'), 0);
  assert.equal(player.keys.at(-1), 'Key.PowerOn.Poweroff');
});

test('scene events: start and end of a playback, not at start-up', async (t) => {
  const player = new FakeZidoo().playVideo();
  const { gladys, app } = await created({ players: [player] });
  t.after(() => app.stop());
  assert.equal(gladys.fake.sceneEvents.length, 0, 'what plays at start-up did not just start');

  player.stopPlayback();
  await until(() => gladys.fake.sceneEvents.length === 1, 1000, 'stopped');
  player.playMusic();
  await until(() => gladys.fake.sceneEvents.length === 2, 1000, 'started');
  player.playMusic({ title: 'Next', path: '/storage/emulated/0/Music/next.flac' });
  await until(() => gladys.fake.sceneEvents.length === 3, 1000, 'next song');
  const [stopped, started, next] = gladys.fake.sceneEvents;
  assert.equal(stopped.key ?? stopped.type, 'playback_stopped');
  const data = (event) => event.data ?? event.payload ?? event;
  assert.equal(data(stopped).media, 'video');
  assert.equal(data(stopped).title, 'Big Buck Bunny');
  assert.equal(data(started).media, 'audio');
  assert.equal(data(started).device, ID);
  assert.equal(data(started).player, 'Zidoo UHD8000');
  assert.equal(data(next).title, 'Next');
});

test('a player switching media (804) keeps its last status, no event', async (t) => {
  const player = new FakeZidoo().playVideo();
  const { gladys, app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  await createAll(gladys);
  player.switching = true;
  await hub.refreshAll();
  await hub.refreshAll();
  await hub.refreshAll();
  assert.equal(gladys.fake.lastState(f('power')), 1);
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.PLAYING);
  assert.deepEqual(gladys.fake.sceneEvents, []);
});

test('addresses and MAC addresses not understood are reported in the Configuration screen', async (t) => {
  const bad = await createWorld({ config: { host_1: '192.0.2.10', host_2: 'a b' } });
  t.after(() => bad.app.stop());
  const status = bad.gladys.fake.connectionStatus;
  assert.equal(status.connected, false);
  assert.match(status.message.fr, /lecteur 2/);
  assert.equal(typeof status.message.de, 'string', 'the four languages, not a string');

  const mac = await createWorld({ config: { host_1: '192.0.2.10', mac_1: 'zz' } });
  t.after(() => mac.app.stop());
  assert.match(mac.gladys.fake.connectionStatus.message.en, /MAC address not understood/);
});

test('one missed reading during a movie is not the end of the movie', async (t) => {
  const player = new FakeZidoo().playVideo();
  const { gladys, app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  await createAll(gladys);
  player.online = false;
  await hub.refreshAll();
  player.online = true;
  await hub.refreshAll();
  assert.deepEqual(gladys.fake.sceneEvents, [], 'no stopped/started pair');
  assert.equal(gladys.fake.lastState(f('power')), 1);
  player.online = false;
  await hub.refreshAll();
  await hub.refreshAll();
  assert.equal(gladys.fake.lastState(f('power')), 0, 'two missed readings: off');
  assert.equal(gladys.fake.sceneEvents.length, 1);
});

test('an HTTP error on a command is red, and the last status is kept', async (t) => {
  const player = new FakeZidoo().playVideo();
  const { gladys, app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  await createAll(gladys);
  const entry = hub.players.get(1);
  entry.client.fetch = async () => new Response('Server error', { status: 500 });
  const [device] = gladys.fake.discoveredDevices;
  const ack = await gladys.fake.setValue(device, feature(gladys, 'pause'), 1);
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /pas comme un lecteur Zidoo/);
  assert.equal(entry.status.source, 'video', 'the last real status is kept');
  assert.deepEqual(gladys.fake.sceneEvents, []);
});

test('a reading slower than a command does not overwrite its result', async (t) => {
  const player = new FakeZidoo().playVideo();
  const { gladys, app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  await createAll(gladys);
  const entry = hub.players.get(1);
  const fetch = entry.client.fetch;
  let release;
  entry.client.fetch = async (url, options) => {
    const answer = await fetch(url, options); // read before the command
    await new Promise((resolve) => {
      release = resolve;
    });
    return answer;
  };
  const reading = hub.refresh(entry);
  await until(() => release, 1000, 'reading in flight');
  entry.client.fetch = fetch;
  await gladys.fake.setValue(
    gladys.fake.discoveredDevices[0],
    feature(gladys, 'playback_state'),
    PLAYBACK.PAUSED,
  );
  release();
  await reading;
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.PAUSED);
});

test('a reading started while a command runs does not overwrite its result', async (t) => {
  const player = new FakeZidoo().playVideo();
  const { gladys, app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  await createAll(gladys);
  const entry = hub.players.get(1);
  const fetch = entry.client.fetch;
  let releaseCommand;
  let releaseReading;
  let readingStarted = false;
  entry.client.fetch = async (url, options) => {
    if (url.includes('changeStatus')) {
      await new Promise((resolve) => {
        releaseCommand = resolve;
      });
      return fetch(url, options);
    }
    if (releaseCommand && !readingStarted && url.includes('getPlayStatus')) {
      readingStarted = true;
      const answer = await fetch(url, options); // read before the command lands
      await new Promise((resolve) => {
        releaseReading = resolve;
      });
      return answer;
    }
    return fetch(url, options);
  };
  const command = gladys.fake.setValue(
    gladys.fake.discoveredDevices[0],
    feature(gladys, 'playback_state'),
    PLAYBACK.PAUSED,
  );
  await until(() => releaseCommand, 1000, 'command in flight');
  const reading = hub.refresh(entry);
  await until(() => releaseReading, 1000, 'reading in flight');
  releaseCommand();
  await command;
  releaseReading();
  await reading;
  assert.equal(gladys.fake.lastState(f('playback_state')), PLAYBACK.PAUSED);
});

test('a player still answering while it falls asleep stays off', async (t) => {
  let clock = 1_000_000;
  const player = new FakeZidoo().playVideo();
  const world = await createWorld({ players: [player] });
  t.after(() => world.app.stop());
  // Same world, with a clock the test moves.
  world.hub.now = () => clock;
  await createAll(world.gladys);
  const { gladys, hub } = world;
  const ack = await gladys.fake.sceneAction('send_key', { device: ID, key: 'standby' });
  assert.equal(ack.success, true);
  assert.equal(gladys.fake.lastState(f('power')), 0, 'off at once');
  player.online = true; // the real player answers a few more seconds
  await hub.refreshAll();
  assert.equal(gladys.fake.lastState(f('power')), 0);
  clock += 30_000;
  await hub.refreshAll();
  assert.equal(gladys.fake.lastState(f('power')), 1, 'an answer after the hold is real');
});

test('a transient error of the music API v2 does not switch the player to v1', async (t) => {
  const player = new FakeZidoo().playMusic();
  const { app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  const { client } = hub.players.get(1);
  client.musicApi = null;
  const fetch = client.fetch;
  client.fetch = async (url, options) =>
    url.includes('v2/getState') ? new Response('busy', { status: 500 }) : fetch(url, options);
  await client.readStatus();
  assert.equal(client.musicApi, null, 'v2 tried again later');
  client.fetch = fetch;
  await client.readStatus();
  assert.equal(client.musicApi, 'v2');
});

test('Wake-on-LAN is sent again after the core rate limit', async (t) => {
  const player = new FakeZidoo();
  player.online = false;
  const { gladys, app } = await createWorld({
    players: [player],
    config: { host_1: player.address, mac_1: '02:00:5e:10:00:01' },
    timings: { pollInterval: 20, requestTimeout: 200, followUp: 10, wakeRetry: 5 },
  });
  t.after(() => app.stop());
  let calls = 0;
  const wake = gladys.wakeOnLan.bind(gladys);
  gladys.wakeOnLan = async (...args) => {
    calls += 1;
    if (calls === 1) {
      throw Object.assign(new Error('Too many requests'), { status: 429 });
    }
    return wake(...args);
  };
  const ack = await gladys.fake.sceneAction('send_key', { device: ID, key: 'power_on' });
  assert.equal(ack.success, true);
  assert.equal(calls, 2);
});

test('a music API v2 that hangs on an old firmware switches the player to v1', async (t) => {
  const player = new FakeZidoo({ musicApi: 'v1' }).playMusic();
  const { app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  const { client } = hub.players.get(1);
  client.musicApi = null;
  const fetch = client.fetch;
  client.fetch = async (url, options) => {
    if (url.includes('v2/getState')) {
      throw new TypeError('timeout');
    }
    return fetch(url, options);
  };
  const status = await client.readStatus();
  assert.equal(status.title, 'Clair de lune');
  assert.equal(client.musicApi, 'v1');
});
