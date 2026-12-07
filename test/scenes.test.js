// -----------------------------------------------------------------------------
// Scene actions and the "Test the players" action: a success resolves (green
// in Gladys), every failure throws the four-language message (red).
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeZidoo } from './helpers/fakeZidoo.js';
import { createWorld } from './helpers/world.js';

const ID = 'ext:test-integration:zidoo:1';

test('send_key sends the remote key; an unknown key or an unreachable player fails in red', async (t) => {
  const { gladys, app, player } = await createWorld();
  t.after(() => app.stop());
  const ack = await gladys.fake.sceneAction('send_key', { device: ID, key: 'subtitle' });
  assert.equal(ack.success, true);
  assert.equal(player.keys.at(-1), 'Key.Subtitle');
  const bad = await gladys.fake.sceneAction('send_key', { device: ID, key: 'self_destruct' });
  assert.equal(bad.success, false);
  assert.equal(bad.error.fr, 'Touche de télécommande inconnue.');
  player.online = false;
  const off = await gladys.fake.sceneAction('send_key', { device: ID, key: 'home' });
  assert.equal(off.success, false);
  assert.match(off.error.fr, /ne répond pas/);
  assert.match(off.error.es, /no responde/);
});

test('open_app opens the package; a missing name or an unknown device fails in red', async (t) => {
  const { gladys, app, player } = await createWorld();
  t.after(() => app.stop());
  const ack = await gladys.fake.sceneAction('open_app', {
    device: ID,
    package: ' com.netflix.ninja ',
  });
  assert.equal(ack.success, true);
  assert.deepEqual(player.apps, ['com.netflix.ninja']);
  const missing = await gladys.fake.sceneAction('open_app', { device: ID, package: 'Netflix' });
  assert.equal(missing.success, false);
  assert.match(missing.error.fr, /nom de paquet/);
  const unknown = await gladys.fake.sceneAction('open_app', {
    device: 'ext:test-integration:zidoo:3',
    package: 'com.netflix.ninja',
  });
  assert.equal(unknown.success, false);
  assert.match(unknown.error.fr, /n'est plus configuré/);
});

test('test_connection: green when the players answer, red when none does', async (t) => {
  const off = new FakeZidoo({ address: '192.0.2.11' });
  off.online = false;
  const { gladys, app, players } = await createWorld({ players: [new FakeZidoo(), off] });
  t.after(() => app.stop());
  const some = await gladys.fake.action('test_connection', {});
  assert.equal(some.success, true);
  assert.match(some.data.message.fr, /\(192\.0\.2\.10\) — UHD8000, v1\.2\.22/);
  assert.match(some.data.message.fr, /Ne répondent pas : Zidoo 2 \(192\.0\.2\.11\)/);

  players[0].online = false;
  const none = await gladys.fake.action('test_connection', {});
  assert.equal(none.success, false);
  assert.match(none.error.fr, /Aucun lecteur Zidoo n’a répondu/);
});

test('test_connection without any address fails in red', async (t) => {
  const { gladys, app } = await createWorld({ config: {} });
  t.after(() => app.stop());
  const ack = await gladys.fake.action('test_connection', {});
  assert.equal(ack.success, false);
  assert.match(ack.error.en, /No Zidoo player is configured/);
});
