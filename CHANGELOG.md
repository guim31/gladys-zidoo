# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.0] - 2026-12-07

### Added

- Zidoo media players on the local network, through the Zidoo control API: up
  to three players, read every 5 seconds by default (2 to 60).
- Per player: power (standby or full power off; on by Wake-on-LAN through
  Gladys, with the MAC address read from the player and remembered), activity
  (video, music, no playback, off), Gladys 5.3 music player (playback state,
  title, artist, album, duration, position with seek) and remote control keys
  as buttons.
- Scene triggers "Playback started" and "Playback ended" (video / music
  filter), scene actions "Press a remote key" and "Open an application".
- Dashboard widget with what plays, the position and the main buttons.
- "Test the players" action, texts and documentation in English, French, German
  and Spanish.

[Unreleased]: https://github.com/guim31/gladys-zidoo/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guim31/gladys-zidoo/releases/tag/v1.0.0
