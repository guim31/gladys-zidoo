// -----------------------------------------------------------------------------
// A complete test world: the SDK's fake Gladys, the integration wired on it,
// and fake Zidoo players on a fake network.
// -----------------------------------------------------------------------------

import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../../src/app.js';
import { FakeZidoo, network } from './fakeZidoo.js';

export const FAST_TIMINGS = { pollInterval: 20, requestTimeout: 200, followUp: 10 };

/** The configuration of the given players, slot by slot. */
export function configFor(players, extra = {}) {
  return {
    ...Object.fromEntries(players.map((player, index) => [`host_${index + 1}`, player.address])),
    ...extra,
  };
}

export async function createWorld({
  players,
  config,
  devices = [],
  connect = true,
  timings = FAST_TIMINGS,
  dataDir = null,
  logger,
} = {}) {
  const servers = players ?? [new FakeZidoo()];
  const gladys = createFakeGladys({
    config: config ?? configFor(servers),
    devices,
    ...(logger ? { logger } : {}),
  });
  const app = registerHandlers(gladys, { fetch: network(...servers), timings, dataDir });
  if (connect) {
    await gladys.connect();
  }
  return { gladys, app, hub: app.hub, players: servers, player: servers[0] };
}

/** "Adds" every discovered device in Gladys, as the user would. */
export async function createAll(gladys) {
  for (const device of gladys.fake.discoveredDevices) {
    await gladys.fake.deviceCreated(device);
  }
}
