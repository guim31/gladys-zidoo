// -----------------------------------------------------------------------------
// A fake Zidoo player, faithful to the Zidoo control API documentation
// (https://apidoc.zidoo.tv): `GET /<endpoint>` on port 9529, JSON answers with
// `status: 200`; the video player answers 806 when no video plays; the music
// player has the v2 API on recent models (`v2/getState`, no `status` field)
// and only the v1 one (`getPlayStatus`) on older ones.
//
// Used by the tests through `network()` (a fetch on in-memory players), and
// by tools/fake-zidoo-server.js as a real HTTP server (Docker check).
// -----------------------------------------------------------------------------

export const PORT = 9529;

export class FakeZidoo {
  constructor({
    address = '192.0.2.10',
    model = 'UHD8000',
    firmware = 'v1.2.22',
    mac = '02:00:5e:10:00:01',
    musicApi = 'v2',
  } = {}) {
    this.address = address;
    this.host = `${address}:${PORT}`;
    this.model = model;
    this.firmware = firmware;
    this.mac = mac;
    this.musicApi = musicApi;
    this.playback = null;
    this.online = true;
    this.switching = false;
    this.requests = [];
    this.keys = [];
    this.apps = [];
  }

  /** Puts a video in playback, like the remote would. Times in ms, as the API. */
  playVideo({
    title = 'Big Buck Bunny',
    path = '/mnt/smb/192.0.2.5#Movies/Big Buck Bunny.mkv',
    duration = 596_000,
    position = 12_000,
    playing = true,
  } = {}) {
    this.playback = { source: 'video', title, path, duration, position, playing };
    return this;
  }

  playMusic({
    title = 'Clair de lune',
    artist = 'Claude Debussy',
    album = 'Suite bergamasque',
    path = '/storage/emulated/0/Music/clair-de-lune.flac',
    duration = 300_000,
    position = 61_000,
    playing = true,
  } = {}) {
    this.playback = { source: 'music', title, artist, album, path, duration, position, playing };
    return this;
  }

  stopPlayback() {
    this.playback = null;
  }

  video() {
    return this.playback?.source === 'video' ? this.playback : null;
  }

  music() {
    return this.playback?.source === 'music' ? this.playback : null;
  }

  /** Answers one request: `{ status, body }` (body: an object sent as JSON). */
  handle(endpoint, query) {
    this.requests.push({ endpoint, ...Object.fromEntries(query) });
    const ok = { status: 200, body: { status: 200 } };
    const video = this.video();
    const music = this.music();
    switch (endpoint) {
      case 'ZidooControlCenter/getModel':
        return {
          status: 200,
          body: {
            status: 200,
            model: this.model,
            disModel: this.model,
            deviceName: this.model,
            ip: this.address,
            net_mac: this.mac,
            wif_mac: '02:00:5e:10:00:ff',
            firmware: this.firmware,
            androidversion: '11',
            ableRemoteBoot: true,
            ableRemoteShutdown: true,
            ableRemoteSleep: false,
          },
        };
      case 'ZidooControlCenter/RemoteControl/sendkey': {
        const key = query.get('key') ?? '';
        if (!key.startsWith('Key.')) {
          return { status: 200, body: { status: 805 } };
        }
        this.keys.push(key);
        if (key === 'Key.MediaStop') this.stopPlayback();
        if (key === 'Key.MediaPause' && this.playback) this.playback.playing = false;
        if (key === 'Key.MediaPlay' && this.playback) this.playback.playing = true;
        if (key === 'Key.PowerOn.Standby' || key === 'Key.PowerOn.Poweroff') {
          this.stopPlayback();
          this.online = false;
        }
        return ok;
      }
      case 'ZidooControlCenter/Apps/openApp':
        this.apps.push(query.get('packageName'));
        return ok;
      case 'ZidooVideoPlay/getPlayStatus':
        if (this.switching) {
          return { status: 200, body: { status: 804 } };
        }
        if (!video) {
          return { status: 200, body: { status: 806 } };
        }
        return {
          status: 200,
          body: {
            status: 200,
            video: {
              status: video.playing ? 1 : 0,
              title: video.title,
              path: video.path,
              currentPosition: video.position,
              duration: video.duration,
              width: 3840,
              height: 2160,
              output: '3840X2160P @ 23.976Hz YUV422 12Bits HDR10',
            },
            subtitle: { index: 0, information: 'Off (0/2)' },
            audio: { index: 0, information: 'English DTS-HD MA 5.1 48.0KHz (1/2)' },
          },
        };
      case 'ZidooVideoPlay/changeStatus':
        if (!video) return { status: 200, body: { status: 806 } };
        video.playing = query.get('status') === '1';
        return ok;
      case 'ZidooVideoPlay/changevideo':
        if (!video) return { status: 200, body: { status: 806 } };
        video.title = query.get('tag') === '1' ? 'Next video' : 'Previous video';
        video.path = `/mnt/smb/192.0.2.5#Movies/${video.title}.mkv`;
        video.position = 0;
        return ok;
      case 'ZidooVideoPlay/seekTo':
        if (!video) return { status: 200, body: { status: 806 } };
        video.position = Number(query.get('positon'));
        return ok;
      case 'ZidooMusicControl/v2/getState':
        if (this.musicApi !== 'v2') return { status: 404, body: null };
        if (!music) return { status: 200, body: { state: 0, position: 0, duration: 0 } };
        return {
          status: 200,
          body: {
            state: music.playing ? 3 : 4,
            position: music.position,
            duration: music.duration,
            playingMusic: {
              id: 1,
              type: 1,
              title: music.title,
              artist: music.artist,
              album: music.album,
              uri: music.path,
              extension: 'flac',
            },
            volumeData: { maxVolume: 100, currenttVolume: 40, isMute: false },
          },
        };
      case 'ZidooMusicControl/v2/playOrPause':
        if (this.musicApi !== 'v2') return { status: 404, body: null };
        if (!music) return { status: 200, body: { status: 806 } };
        music.playing = !music.playing;
        return ok;
      case 'ZidooMusicControl/v2/playNext':
      case 'ZidooMusicControl/v2/playLast':
        if (this.musicApi !== 'v2') return { status: 404, body: null };
        if (!music) return { status: 200, body: { status: 806 } };
        music.title = endpoint.endsWith('playNext') ? 'Next song' : 'Previous song';
        music.path = `/storage/emulated/0/Music/${music.title}.flac`;
        music.position = 0;
        return ok;
      case 'ZidooMusicControl/v2/seekTo':
      case 'ZidooMusicControl/seekTo':
        if (!music) return { status: 200, body: { status: 806 } };
        music.position = Number(query.get('time'));
        return ok;
      case 'ZidooMusicControl/getPlayStatus':
        if (!music) return { status: 200, body: { status: 200, isPlay: false } };
        return {
          status: 200,
          body: {
            status: 200,
            isPlay: true,
            music: {
              id: 12,
              title: music.title,
              artist: music.artist,
              album: music.album,
              uri: music.path,
            },
            state: { playing: music.playing, position: music.position, duration: music.duration },
          },
        };
      default:
        return { status: 404, body: null };
    }
  }
}

/**
 * A fetch serving the given players; any other host, or a player set
 * offline, fails like an unreachable address.
 */
export function network(...players) {
  return async (url) => {
    const parsed = new URL(url);
    const player = players.find((candidate) => candidate.host === parsed.host);
    if (!player || !player.online) {
      throw new TypeError('fetch failed');
    }
    const { status, body } = player.handle(parsed.pathname.slice(1), parsed.searchParams);
    return body === null
      ? new Response('Not Found', { status })
      : new Response(JSON.stringify(body), {
          status,
          headers: { 'content-type': 'application/json' },
        });
  };
}

/** Waits until `check()` is true. */
export async function until(check, timeout = 2000, what = 'the condition') {
  const start = Date.now();
  while (!(await check())) {
    if (Date.now() - start > timeout) {
      throw new Error(`Timed out waiting for ${what}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}
