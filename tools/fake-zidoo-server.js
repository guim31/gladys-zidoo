// -----------------------------------------------------------------------------
// A fake Zidoo player as a real HTTP server, for checks outside the unit tests
// (the integration in its locked-down Docker container against a "player"):
//
//   node tools/fake-zidoo-server.js [port] [video|music|idle]
//
// Serves the API of test/helpers/fakeZidoo.js on the given port (9529).
// -----------------------------------------------------------------------------

import { createServer } from 'node:http';
import { FakeZidoo } from '../test/helpers/fakeZidoo.js';

const port = Number(process.argv[2] ?? 9529);
const mode = process.argv[3] ?? 'video';
const player = new FakeZidoo();
if (mode === 'video') player.playVideo();
if (mode === 'music') player.playMusic();

createServer((req, res) => {
  const url = new URL(req.url, 'http://fake');
  const { status, body } = player.handle(url.pathname.slice(1), url.searchParams);
  console.log(`${req.method} ${url.pathname}${url.search} -> ${body?.status ?? status}`);
  res.writeHead(status, { 'content-type': body === null ? 'text/plain' : 'application/json' });
  res.end(body === null ? 'Not Found' : JSON.stringify(body));
}).listen(port, () => console.log(`Fake Zidoo (${mode}) on port ${port}`));
