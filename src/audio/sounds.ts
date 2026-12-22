import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

const FILES = {
  tap: require('../../assets/sounds/tap.wav'),
  jump: require('../../assets/sounds/jump.wav'),
  count: require('../../assets/sounds/pass.wav'),
  close: require('../../assets/sounds/close.wav'),
  shield: require('../../assets/sounds/shield.wav'),
  smash: require('../../assets/sounds/smash.wav'),
  crash: require('../../assets/sounds/crash.wav'),
  best: require('../../assets/sounds/best.wav'),
};
export type SoundName = keyof typeof FILES;
const VOLUME: Record<SoundName, number> = { tap: 0.4, jump: 0.16, count: 0.6, close: 0.35, shield: 0.5, smash: 0.6, crash: 0.7, best: 0.7 };

let players: Partial<Record<SoundName, AudioPlayer>> = {};
let music: AudioPlayer | null = null;

/** Audio is decoration: if the device cannot play it, the game carries on silently. */
const quietly = (fn: () => void) => { try { fn(); } catch { /* no audio on this device */ } };

export function loadSounds() {
  quietly(() => {
    // Mixing means the player's own music keeps going.
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
    for (const name of Object.keys(FILES) as SoundName[]) {
      const p = createAudioPlayer(FILES[name]);
      p.volume = VOLUME[name];
      players[name] = p;
    }
    music = createAudioPlayer(require('../../assets/sounds/music.wav'));
    music.loop = true;
    music.volume = 0.28;
  });
}
export function unloadSounds() {
  quietly(() => { Object.values(players).forEach((p) => p?.remove()); music?.remove(); });
  players = {};
  music = null;
}
export function playSound(name: SoundName) {
  quietly(() => {
    const p = players[name];
    if (!p) return;
    p.seekTo(0).catch(() => {});
    p.play();
  });
}
export function setMusic(on: boolean) {
  quietly(() => (on ? music?.play() : music?.pause()));
}

/** The three mixes of one song: tune alone, with bass and chords, with drums. */
const SONG_FILES: Record<string, number[]> = {
  twinkle: [require('../../assets/songs/twinkle-1.m4a'), require('../../assets/songs/twinkle-2.m4a'), require('../../assets/songs/twinkle-3.m4a')],
  jacques: [require('../../assets/songs/jacques-1.m4a'), require('../../assets/songs/jacques-2.m4a'), require('../../assets/songs/jacques-3.m4a')],
  row: [require('../../assets/songs/row-1.m4a'), require('../../assets/songs/row-2.m4a'), require('../../assets/songs/row-3.m4a')],
  ode: [require('../../assets/songs/ode-1.m4a'), require('../../assets/songs/ode-2.m4a'), require('../../assets/songs/ode-3.m4a')],
  jingle: [require('../../assets/songs/jingle-1.m4a'), require('../../assets/songs/jingle-2.m4a'), require('../../assets/songs/jingle-3.m4a')],
};
const SONG_VOLUME = 0.85;
/** Drift between picture and music worth correcting; smaller corrections would be more audible than the drift. */
const MAX_DRIFT = 0.16;

/**
 * Plays a song in time with the game. All three mixes run together and only the one matching the
 * band's size is audible, so the band can change mid-note.
 */
export class SongPlayer {
  private mixes: AudioPlayer[] = [];
  private level = 3;
  private ducked: ReturnType<typeof setTimeout> | null = null;

  constructor(songId: string, private enabled: boolean) {
    if (enabled) quietly(() => { this.mixes = SONG_FILES[songId].map((f) => createAudioPlayer(f)); });
    this.mix();
  }
  private mix() {
    quietly(() => this.mixes.forEach((p, i) => { p.volume = i === this.level - 1 && !this.ducked ? SONG_VOLUME : 0; }));
  }
  /** Start a verse from the top. */
  start(rate: number) {
    quietly(() => this.mixes.forEach((p) => { p.setPlaybackRate(rate); p.seekTo(0).catch(() => {}); p.play(); }));
  }
  setBand(level: number) {
    if (level === this.level || level < 1) return;
    this.level = level;
    this.mix();
  }
  /** A bumped note goes missing: silence for a moment. */
  drop() {
    if (this.ducked) clearTimeout(this.ducked);
    this.ducked = setTimeout(() => { this.ducked = null; this.mix(); }, 650);
    this.mix();
  }
  /** Keep to the game's clock. */
  sync(seconds: number) {
    quietly(() => this.mixes.forEach((p) => {
      if (p.playing && seconds > 0 && Math.abs(p.currentTime - seconds) > MAX_DRIFT) p.seekTo(seconds).catch(() => {});
    }));
  }
  pause() { quietly(() => this.mixes.forEach((p) => p.pause())); }
  resume(seconds: number) {
    if (seconds < 0) return; // still counting in: the verse will start itself
    quietly(() => this.mixes.forEach((p) => { p.seekTo(seconds).catch(() => {}); p.play(); }));
  }
  remove() {
    if (this.ducked) clearTimeout(this.ducked);
    quietly(() => this.mixes.forEach((p) => p.remove()));
    this.mixes = [];
  }
}
