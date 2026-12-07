// -----------------------------------------------------------------------------
// The `remote` widget: valid content within the core budget in every state,
// buttons that act on the player, failures in red.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { formatPosition } from '../src/widgets.js';
import { FakeZidoo } from './helpers/fakeZidoo.js';
import { createWorld } from './helpers/world.js';

const ID = 'ext:test-integration:zidoo:1';

async function content(gladys, settings, language = 'fr') {
  const ack = await gladys.fake.widgetGet('remote', { settings, language });
  assert.equal(ack.success, true, JSON.stringify(ack.error));
  assert.deepEqual(validateWidgetContent(ack.data.content), []);
  const components = ack.data.content.components;
  assert.ok(components.length <= 8, 'core budget: 8 components');
  assert.ok(components.filter((c) => c.type === 'text').length <= 2, 'two texts at most');
  const keys = components.filter((c) => c.action).map((c) => c.action.key);
  assert.equal(new Set(keys).size, keys.length, 'distinct action keys');
  return ack.data.content;
}

const buttons = (data) =>
  data.components.filter((c) => c.type === 'button').map((c) => c.action.key);

test('playing: title, position and four buttons', async (t) => {
  const player = new FakeZidoo().playMusic();
  const { gladys, app } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  const data = await content(gladys, { device: ID });
  const [heading, caption, status] = data.components;
  assert.equal(heading.text, 'Clair de lune');
  assert.equal(caption.text, 'Claude Debussy · Zidoo UHD8000');
  assert.deepEqual(
    status.items.map((item) => item.value),
    ['Lecture de musique', '1:01 / 5:00'],
  );
  assert.deepEqual(buttons(data), ['play_pause', 'stop', 'volume_down', 'volume_up']);
  assert.equal(data.ttl_seconds, 15);

  const hidden = await content(gladys, { device: ID, hide_volume: true, hide_power: 'true' });
  assert.deepEqual(buttons(hidden), ['play_pause', 'stop']);
  const noVolume = await content(gladys, { device: ID, hide_volume: true });
  assert.equal(noVolume.components.at(-1).action.key, 'power', 'the power button takes the room');
});

test('idle, off, unknown and unset device: valid content in every language', async (t) => {
  const player = new FakeZidoo();
  const { gladys, app, hub } = await createWorld({ players: [player] });
  t.after(() => app.stop());
  for (const language of ['en', 'fr', 'de', 'es']) {
    await content(gladys, { device: ID }, language);
    await content(gladys, {}, language);
    await content(gladys, { device: 'ext:test-integration:zidoo:2' }, language);
  }
  const idle = await content(gladys, { device: ID }, 'en');
  assert.deepEqual(buttons(idle), ['volume_down', 'volume_up', 'power']);
  assert.equal(idle.components.at(-1).label, 'Turn off');
  player.online = false;
  await hub.refreshAll();
  await hub.refreshAll(); // two missed readings: off
  const off = await content(gladys, { device: ID }, 'en');
  assert.equal(off.components[1].text, 'Off (not answering)');
  assert.equal(off.components.at(-1).label, 'Turn on');
});

test('the buttons act on the player; a failure is red', async (t) => {
  const player = new FakeZidoo().playVideo();
  const { gladys, app } = await createWorld({
    players: [player],
    config: { host_1: player.address, mac_1: '02:00:5e:10:00:01' },
  });
  t.after(() => app.stop());
  const act = (key) => gladys.fake.widgetAction('remote', key, {}, { settings: { device: ID } });

  const paused = await act('play_pause');
  assert.equal(paused.success, true);
  assert.equal(paused.data.message.fr, 'Envoyé à Zidoo UHD8000.');
  assert.equal(player.playback.playing, false);
  await act('play_pause');
  assert.equal(player.playback.playing, true);
  await act('volume_up');
  assert.equal(player.keys.at(-1), 'Key.VolumeUp');
  await act('stop');
  assert.equal(player.playback, null);
  await act('power');
  assert.equal(player.keys.at(-1), 'Key.PowerOn.Standby');
  const on = await act('power');
  assert.equal(on.success, true, 'Wake-on-LAN sent');
  assert.match(on.data.message.en, /Wake-up sent/);

  const failed = await act('stop');
  assert.equal(failed.success, false);
  assert.match(failed.error.fr, /ne répond pas/);
});

test('positions are written like a player shows them', () => {
  assert.equal(formatPosition(5025), '1:23:45');
  assert.equal(formatPosition(225), '3:45');
  assert.equal(formatPosition(-1), '');
});
