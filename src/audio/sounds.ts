import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

const FILES = {
  tap: require('../../assets/sounds/tap.wav'),
  jump: require('../../assets/sounds/jump.wav'),
  coin: require('../../assets/sounds/coin.wav'),
  pass: require('../../assets/sounds/pass.wav'),
  close: require('../../assets/sounds/close.wav'),
  shield: require('../../assets/sounds/shield.wav'),
  smash: require('../../assets/sounds/smash.wav'),
  crash: require('../../assets/sounds/crash.wav'),
  best: require('../../assets/sounds/best.wav'),
};
export type SoundName = keyof typeof FILES;
const VOLUME: Record<SoundName, number> = { tap: 0.4, jump: 0.45, coin: 0.5, pass: 0.25, close: 0.6, shield: 0.6, smash: 0.7, crash: 0.7, best: 0.7 };

let players: Partial<Record<SoundName, AudioPlayer>> = {};
let music: AudioPlayer | null = null;

/** Audio is decoration: if the device cannot play it, the game carries on silently. */
const quietly = (fn: () => void) => { try { fn(); } catch { /* no audio on this device */ } };

export function loadSounds() {
  quietly(() => {
    // Mixing means the player's own music keeps going; silent mode is respected.
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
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
