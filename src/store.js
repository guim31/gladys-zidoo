// -----------------------------------------------------------------------------
// The MAC addresses the players reported (`getModel`), kept in /data so that
// a player found off after a restart of the integration can still be woken
// up. Nothing else is stored. A missing or read-only /data only costs that.
// -----------------------------------------------------------------------------

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'zidoo' });

const FILE = 'zidoo-macs.json';

export class MacStore {
  /** @param {string|null} dir Directory of the file; null keeps the addresses in memory only. */
  constructor(dir) {
    this.dir = dir;
    this.macs = {};
    this.loaded = false;
    this.failing = false;
  }

  async load() {
    if (this.loaded) {
      return;
    }
    this.loaded = true;
    if (!this.dir) {
      return;
    }
    try {
      const data = JSON.parse(await readFile(join(this.dir, FILE), 'utf8'));
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        for (const [host, mac] of Object.entries(data)) {
          if (typeof mac === 'string' && /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/.test(mac)) {
            this.macs[host] = mac;
          }
        }
      }
    } catch (err) {
      if (err.code !== 'ENOENT') {
        logger.debug(`MAC addresses not read: ${err.message}`);
      }
    }
  }

  get(host) {
    return this.macs[host] ?? null;
  }

  /** Remembers the MAC address of a player; written only when it changed. */
  async set(host, mac) {
    if (!mac || this.macs[host] === mac) {
      return;
    }
    this.macs[host] = mac;
    if (!this.dir) {
      return;
    }
    try {
      await mkdir(this.dir, { recursive: true });
      const path = join(this.dir, FILE);
      await writeFile(`${path}.tmp`, `${JSON.stringify(this.macs, null, 2)}\n`);
      await rename(`${path}.tmp`, path);
      this.failing = false;
    } catch (err) {
      logger[this.failing ? 'debug' : 'warn'](`MAC addresses not saved: ${err.message}`);
      this.failing = true;
    }
  }
}
