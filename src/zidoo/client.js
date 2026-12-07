// -----------------------------------------------------------------------------
// HTTP client of the Zidoo control API: `GET http://<player>:9529/<endpoint>`,
// JSON answers carrying `status: 200` on success. No authentication on the
// documented API (https://apidoc.zidoo.tv).
//
// readStatus() turns the video and music player answers into one status:
// what plays (video, music or nothing), its title, position and duration.
// -----------------------------------------------------------------------------

/** The documented port of the API. */
export const API_PORT = 9529;

/** Wake-on-LAN port of the Zidoo documentation (the NIC matches the packet on any port). */
export const WOL_PORT = 9517;

export const ENDPOINTS = {
  model: 'ZidooControlCenter/getModel',
  sendKey: 'ZidooControlCenter/RemoteControl/sendkey',
  openApp: 'ZidooControlCenter/Apps/openApp',
  videoStatus: 'ZidooVideoPlay/getPlayStatus',
  videoPlayPause: 'ZidooVideoPlay/changeStatus',
  videoChange: 'ZidooVideoPlay/changevideo',
  videoSeek: 'ZidooVideoPlay/seekTo',
  musicStateV2: 'ZidooMusicControl/v2/getState',
  musicPlayPauseV2: 'ZidooMusicControl/v2/playOrPause',
  musicNextV2: 'ZidooMusicControl/v2/playNext',
  musicPreviousV2: 'ZidooMusicControl/v2/playLast',
  musicSeekV2: 'ZidooMusicControl/v2/seekTo',
  musicStatusV1: 'ZidooMusicControl/getPlayStatus',
  musicSeekV1: 'ZidooMusicControl/seekTo',
};

/** Keys of the Zidoo remote (`sendkey?key=`), by our stable key name. */
export const KEYS = {
  home: 'Key.Home',
  back: 'Key.Back',
  up: 'Key.Up',
  down: 'Key.Down',
  left: 'Key.Left',
  right: 'Key.Right',
  ok: 'Key.Ok',
  menu: 'Key.Menu',
  pop_up_menu: 'Key.PopMenu',
  play_pause: 'Key.MediaPlay.Pause',
  play: 'Key.MediaPlay',
  pause: 'Key.MediaPause',
  stop: 'Key.MediaStop',
  previous: 'Key.MediaPrev',
  next: 'Key.MediaNext',
  rewind: 'Key.MediaBackward',
  forward: 'Key.MediaForward',
  volume_up: 'Key.VolumeUp',
  volume_down: 'Key.VolumeDown',
  mute: 'Key.Mute',
  subtitle: 'Key.Subtitle',
  audio: 'Key.Audio',
  repeat: 'Key.Repeat',
  red: 'Key.UserDefine_A',
  green: 'Key.UserDefine_B',
  yellow: 'Key.UserDefine_C',
  blue: 'Key.UserDefine_D',
  movies: 'Key.movie',
  music: 'Key.music',
  files: 'Key.file',
  resolution: 'Key.Resolution',
  power_on: 'Key.PowerOn',
  standby: 'Key.PowerOn.Standby',
  power_off: 'Key.PowerOn.Poweroff',
};

/** Video status 806: no video is playing. 804: the player is switching media. */
export const VIDEO_NONE = 806;
export const VIDEO_SWITCHING = 804;

/** Music API v2 `state`: 3 playing, 4 paused (0: nothing). */
const MUSIC_V2_PLAYING = 3;

/**
 * Why a request failed: `unreachable` (no answer), `http` (an HTTP error),
 * `invalid` (not JSON), `failed` (a JSON status other than 200), `busy` (the
 * player is switching media: try again).
 */
export class ZidooError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'ZidooError';
    this.code = code;
    Object.assign(this, details);
  }
}

/**
 * `192.0.2.10` → `192.0.2.10:9529`; a typed port is kept.
 *
 * @param {string} host Address typed by the user, scheme and path removed.
 * @returns {string|null} `host:port`, or null when not usable in a URL.
 */
export function withPort(host) {
  if (typeof host !== 'string' || host === '' || host.length > 253) {
    return null;
  }
  try {
    const url = new URL(`http://${host}/`);
    if (url.username !== '' || url.pathname !== '/' || url.search !== '' || url.hash !== '') {
      return null;
    }
    return `${url.hostname}:${url.port || API_PORT}`;
  } catch {
    return null;
  }
}

const ms = (value) =>
  Number.isFinite(Number(value)) && Number(value) >= 0 ? Math.floor(Number(value) / 1000) : null;
const text = (value) => (typeof value === 'string' ? value.trim() : '');

/** The status of a video answer (`getPlayStatus`), or null when no video plays. */
export function videoStatusOf(answer) {
  if (answer?.status !== 200 || !answer.video || typeof answer.video !== 'object') {
    return null;
  }
  const { video } = answer;
  return {
    source: 'video',
    playing: Number(video.status) === 1,
    title: text(video.title),
    artist: '',
    album: '',
    path: text(video.path),
    duration: ms(video.duration),
    position: ms(video.currentPosition),
  };
}

/** The status of a music API v2 answer (`v2/getState`), or null when nothing plays. */
export function musicV2StatusOf(answer) {
  const state = Number(answer?.state);
  if (!state || !answer.playingMusic || typeof answer.playingMusic !== 'object') {
    return null;
  }
  const music = answer.playingMusic;
  return {
    source: 'music',
    playing: state === MUSIC_V2_PLAYING,
    title: text(music.title),
    artist: text(music.artist),
    album: text(music.album),
    path: text(music.uri) || String(music.id ?? ''),
    duration: ms(answer.duration),
    position: ms(answer.position),
  };
}

/** The status of a music API v1 answer (`getPlayStatus`), or null when nothing plays. */
export function musicV1StatusOf(answer) {
  if (answer?.status !== 200 || !answer.music || typeof answer.music !== 'object') {
    return null;
  }
  const playing = Boolean(answer.state?.playing);
  if (!answer.isPlay && !playing) {
    return null;
  }
  const { music } = answer;
  return {
    source: 'music',
    playing,
    title: text(music.title),
    artist: text(music.artist),
    album: text(music.album),
    path: text(music.uri) || String(music.id ?? ''),
    duration: ms(answer.state?.duration),
    position: ms(answer.state?.position),
  };
}

/** The identity of a `getModel` answer. */
export function modelOf(answer) {
  const mac = [answer?.net_mac, answer?.wif_mac].find(
    (value) => typeof value === 'string' && /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(value),
  );
  return {
    model: text(answer?.model) || text(answer?.disModel) || null,
    firmware: text(answer?.firmware) || null,
    // The wired MAC first: the Zidoo documentation wakes the wired interface only.
    mac: mac ? mac.toLowerCase() : null,
  };
}

export class ZidooClient {
  /**
   * @param {Object} options
   * @param {string} options.host `address:port`.
   * @param {Function} [options.fetch] fetch implementation (tests).
   * @param {number} [options.timeout] Request timeout, ms.
   */
  constructor({ host, fetch = globalThis.fetch, timeout = 4000 }) {
    this.host = host;
    this.fetch = fetch;
    this.timeout = timeout;
    /** Which music API answers: null until known, then 'v2' or 'v1'. */
    this.musicApi = null;
  }

  /** One GET; resolves the JSON answer, whatever its `status`. */
  async get(endpoint, params = {}, { timeout = this.timeout } = {}) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      query.set(key, String(value));
    }
    const suffix = query.size > 0 ? `?${query}` : '';
    let response;
    try {
      response = await this.fetch(`http://${this.host}/${endpoint}${suffix}`, {
        signal: AbortSignal.timeout(timeout),
        headers: { 'cache-control': 'no-cache' },
      });
    } catch (err) {
      throw new ZidooError('unreachable', `No answer from ${this.host}: ${err.message}`);
    }
    const body = await response.text().catch(() => '');
    if (!response.ok) {
      throw new ZidooError('http', `HTTP ${response.status} from ${this.host}`, {
        httpStatus: response.status,
      });
    }
    try {
      const json = JSON.parse(body);
      if (json && typeof json === 'object') {
        return json;
      }
    } catch {
      // Not JSON: handled below.
    }
    throw new ZidooError('invalid', `${this.host} did not answer like a Zidoo player`);
  }

  /** One command: its JSON status must be 200. */
  async call(endpoint, params = {}) {
    const answer = await this.get(endpoint, params);
    if (answer.status !== 200) {
      throw new ZidooError('failed', `${endpoint} refused (status ${answer.status})`, {
        status: answer.status,
      });
    }
    return answer;
  }

  async model() {
    const answer = await this.get(ENDPOINTS.model);
    if (answer.status !== 200) {
      throw new ZidooError('invalid', `${this.host} did not answer like a Zidoo player`);
    }
    return modelOf(answer);
  }

  /**
   * What plays: the video player first, then the music player (API v2 of the
   * recent models, else v1). Throws when the player does not answer.
   *
   * @returns {Promise<Object>} `{ source: 'video'|'music'|null, playing, title,
   *   artist, album, path, duration, position }` (seconds).
   */
  async readStatus() {
    const video = await this.get(ENDPOINTS.videoStatus);
    if (video.status === VIDEO_SWITCHING) {
      throw new ZidooError('busy', `${this.host} is switching media`);
    }
    const playing = videoStatusOf(video) ?? (await this.readMusic());
    return playing ?? { source: null, playing: false };
  }

  async readMusic() {
    if (this.musicApi !== 'v1') {
      let refused;
      try {
        const answer = await this.get(ENDPOINTS.musicStateV2);
        if (typeof answer.state === 'number') {
          this.musicApi = 'v2';
          return musicV2StatusOf(answer);
        }
        refused = true; // a JSON answer without `state`: no v2 API
      } catch (err) {
        // The video player just answered: a v2 request that hangs on a model
        // never seen with v2 is an old firmware, not a player gone.
        if (err.code === 'unreachable' && this.musicApi === 'v2') {
          throw err;
        }
        // Only a 404 says the endpoint does not exist; a 500 or a bad body
        // may be a music service still starting: v2 is tried again next time.
        // A v2 request that hangs (the video player just answered) is an old
        // firmware too: waiting for it at every reading would slow every command.
        refused = (err.code === 'http' && err.httpStatus === 404) || err.code === 'unreachable';
      }
      // An older model: no v2 music API. Known for good only on a clear refusal.
      if (refused && this.musicApi === null) {
        this.musicApi = 'v1';
      }
    }
    try {
      return musicV1StatusOf(await this.get(ENDPOINTS.musicStatusV1));
    } catch (err) {
      if (err.code === 'unreachable') {
        throw err;
      }
      return null;
    }
  }

  sendKey(key) {
    return this.call(ENDPOINTS.sendKey, { key });
  }

  openApp(packageName) {
    return this.call(ENDPOINTS.openApp, { packageName });
  }

  /** Play or pause what plays (`status.source`), by the player's own commands. */
  async setPlaying(status, play) {
    if (status.source === 'video') {
      return this.call(ENDPOINTS.videoPlayPause, { status: play ? 1 : 0 });
    }
    if (status.source === 'music' && this.musicApi === 'v2') {
      // A toggle: only sent when the state differs.
      return status.playing === play ? null : this.call(ENDPOINTS.musicPlayPauseV2);
    }
    return this.sendKey(play ? KEYS.play : KEYS.pause);
  }

  /** Next (1) or previous (0) title. */
  async skip(status, next) {
    if (status.source === 'video') {
      return this.call(ENDPOINTS.videoChange, { type: 0, tag: next ? 1 : 0 });
    }
    if (status.source === 'music' && this.musicApi === 'v2') {
      return this.call(next ? ENDPOINTS.musicNextV2 : ENDPOINTS.musicPreviousV2);
    }
    return this.sendKey(next ? KEYS.next : KEYS.previous);
  }

  /** Seek to `seconds`. The video parameter is spelt `positon` by the API. */
  seek(status, seconds) {
    const millis = Math.max(0, Math.round(seconds)) * 1000;
    if (status.source === 'video') {
      return this.call(ENDPOINTS.videoSeek, { positon: millis });
    }
    return this.call(this.musicApi === 'v2' ? ENDPOINTS.musicSeekV2 : ENDPOINTS.musicSeekV1, {
      time: millis,
    });
  }
}
