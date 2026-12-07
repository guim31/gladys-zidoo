# Zidoo

Follow and control your **Zidoo** media players (Z9X, Z10, Z1000, UHD3000, UHD5000, UHD8000…) from Gladys, on your
local network, through the Zidoo control API: what plays, power with Wake-on-LAN, remote control keys, scenes when a
movie or music starts or ends.

> Developed without the hardware, against the Zidoo API documentation: feedback welcome on the Gladys forum.

## What you get

One device per player, with:

- **Power**: on / off. Off sends the player to standby (or a full power off, see the configuration); on wakes it
  up by Wake-on-LAN, through Gladys, and with the power key when it still answers.
- **Activity**: playing a video, playing music, no playback, or off (not answering).
- **Music player of Gladys 5.3**: playback (play, pause, stop), title, artist, album, duration and position (seek),
  for the video player and the music player of the Zidoo. The dashboard "Music" box shows it like any player.
- **Remote keys** as buttons: play, pause, stop, previous, next, rewind, fast forward, arrows, OK, back, menu,
  pop-up menu, volume +, volume − and mute.

The players are read every 5 seconds (configurable); only what changes is sent to Gladys.

## Configuration

1. On each player, read its IP address in **Settings → Network** and, ideally, reserve it in your router (DHCP).
2. In Gladys, open the integration's **Configuration** and type the address of up to three players. The port is
   9529, the one of the Zidoo API; type `address:port` only if yours differs.
3. The **MAC address** is optional: the integration reads it from the player the first time it answers and keeps
   it. Type it if the player is off when you set it up. Wake-on-LAN only works over a wired connection, and must be
   allowed in the player settings on some models.
4. Choose the **reading interval**, what **turning off** does (standby or full power off) and the **language of the
   names** (features, texts), then save. Click **Test the players**.
5. In **Discover**, add the players to Gladys.

There is nothing to turn on and no account: the API needs no password. When installing, Gladys asks you to allow
**Wake-on-LAN**: the magic packet is sent by Gladys, the integration's container cannot reach your network in
broadcast.

## Actions

- **Test the players**: asks each configured player for its model and firmware, or shows which ones do not answer.

## Scenes

Triggers:

- **Playback started**: the player starts a video or music, or moves to the next one. Filter by player and by
  media (video, music). Variables: title, media, player name.
- **Playback ended**: the player leaves the playback (end, stop, back to the menu, turned off). Same filters and
  variables.

Actions:

- **Press a remote key**: sends a key of the Zidoo remote (turn on by Wake-on-LAN, standby, power off, home,
  subtitles, audio track, coloured keys, Movies or Music app…).
- **Open an application**: opens an Android application installed on the player from its package name, e.g.
  `com.netflix.ninja` for Netflix.

## Dashboard

The **Zidoo** widget shows what the player plays, the position, and four buttons by priority: play/pause and stop
while something plays, then volume − and volume +, then power. The volume and power buttons can be hidden in the
widget settings.

## Limits

- The API gives no volume level for the video player: volume and mute are remote keys, not a slider.
- No poster, no library browsing or search, no playback of a file from Gladys.
- The status of a streaming application (Netflix, YouTube…) is not reported: only the Zidoo video and music
  players are.
- No notification from the player: changes are seen at the next reading.
- Players protected by a password (API authentication) are not supported.

## Troubleshooting

- **Off (not answering)**: the player is off, in standby, unplugged, or its address changed. Check it in
  **Settings → Network** and in the configuration.
- **Turning on does nothing**: check the MAC address (the wired one), that the player is wired, and that
  Wake-on-LAN is allowed in its settings. Older models (Z9S) cannot be woken up by the network.
- **"MAC address is unknown"**: the player never answered since the integration started: type its MAC address in the
  configuration.
- **A key does nothing**: some keys only act on some screens or models.
- More details in the logs: start the integration with `LOG_LEVEL=debug`.
