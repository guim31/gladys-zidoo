# Zidoo for Gladys Assistant

An external integration for [Gladys Assistant](https://gladysassistant.com) that follows and controls **Zidoo media
players** (Z9X, Z10, Z1000, UHD3000, UHD5000, UHD8000…) on the local network, through the documented
[Zidoo control API](https://apidoc.zidoo.tv) (HTTP, port 9529).

> **Developed without the hardware: feedback welcome.** The integration was tested against a fake player that
> follows the API documentation and its examples, not against a real Zidoo.

## What it does

- One Gladys device per player (up to three): power (standby or full power off, on by **Wake-on-LAN** through the
  Gladys core), the activity (video, music, nothing, off), and the **music player of Gladys 5.3** — playback state
  (play, pause, stop), title, artist, album, duration, position (seek) — for both the video and the music player of
  the Zidoo.
- Remote control keys as buttons: transport, arrows, OK, back, menus, volume and mute.
- Scene triggers **Playback started** and **Playback ended** (filter by player and by video / music), scene actions
  **Press a remote key** (34 keys, including power on by Wake-on-LAN) and **Open an application** (Android package
  name).
- A dashboard widget with what plays, the position and the main buttons.
- A **Test the players** action in the configuration.

The players are read every 5 seconds by default (2 to 60) on the local network; only changes are sent to Gladys.
Nothing leaves your network.

## Requirements

- Gladys Assistant **5.3.0** or later.
- A Zidoo player with its IP address (Settings → Network), reachable from the Gladys host on port 9529.
- For turning on: a wired connection, Wake-on-LAN allowed on the player, and the **Wake-on-LAN** permission granted
  to the integration at install time (the core sends the magic packet). Older models (Z9S) cannot be woken up.

## Installation

In Gladys, open **Integrations → Install from GitHub** and enter `https://github.com/guim31/gladys-zidoo`. Then type
the address of your players in the configuration, click **Test the players**, and add them from **Discover**.

User documentation: [English](docs/en.md), [français](docs/fr.md), [Deutsch](docs/de.md), [español](docs/es.md).

## Limits

- No volume level: the API reports none for the video player and documents no way to set it. Volume and mute are
  remote keys.
- No poster, no library browsing or search, no file playback from Gladys (manifest `music: {}`).
- Only the Zidoo video and music players report what plays: a streaming app (Netflix, YouTube…) shows as "no
  playback".
- Players with API authentication (password) are not supported.
- No notification from the player: changes are seen at the next reading.

## Development

```bash
npm ci
npm run format:check && npm run lint && npm test
node tools/fake-zidoo-server.js 9529 video   # a fake player: http://localhost:9529/ZidooVideoPlay/getPlayStatus
```

The tests run against the SDK's fake Gladys and a fake player (`test/helpers/fakeZidoo.js`) faithful to the API
documentation; `test/fixtures/zidoo/` holds the answers of the documentation (addresses anonymized).

## Credits

- API: the [Zidoo control API documentation](https://apidoc.zidoo.tv) published by Zidoo.
- Prior art: the Home Assistant custom integration [`zidoo-player`](https://github.com/wizmo2/zidoo-player) by
  wizmo2, for the music API v1 / v2 split, the seek parameters and the power keys (no code copied).
- Logo on the cover: the official Zidoo logo from [zidoo.tv](https://www.zidoo.tv), trademark of its owner.

## License

[Apache-2.0](LICENSE). Not affiliated with, nor endorsed by, Zidoo. Zidoo is a trademark of its owner.
