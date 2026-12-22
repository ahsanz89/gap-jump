import * as Haptics from 'expo-haptics';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState as NativeAppState } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { loadSounds, playSound, setMusic, unloadSounds, type SoundName } from '../audio/sounds';
import { DEFAULT_PROGRESS, DEFAULT_SETTINGS, deviceKV, load, sanitizeProgress, save, type Progress, type Settings } from '../storage/storage';

interface Value {
  progress: Progress;
  settings: Settings;
  /** True when the player or the system asks for less movement. */
  calm: boolean;
  /** Always the latest saved progress, safe to read from callbacks. */
  getProgress: () => Progress;
  setProgress: (p: Progress) => void;
  setSettings: (s: Settings) => void;
  play: (name: SoundName) => void;
  tapHaptic: () => void;
  buzz: (kind: 'light' | 'heavy' | 'success') => void;
  /** Menu music gives way while a song is being played. */
  setInSong: (v: boolean) => void;
}
const Context = createContext<Value | null>(null);

export function useApp(): Value {
  const v = useContext(Context);
  if (!v) throw new Error('useApp needs AppStateProvider');
  return v;
}

export function AppStateProvider({ children, onReady }: { children: React.ReactNode; onReady: () => void }) {
  const [progress, setP] = useState(DEFAULT_PROGRESS);
  const [settings, setS] = useState(DEFAULT_SETTINGS);
  const [inSong, setInSong] = useState(false);
  const [ready, setReady] = useState(false);
  const latest = useRef(progress);
  const systemCalm = useReducedMotion();

  useEffect(() => {
    loadSounds();
    (async () => {
      const [s, p] = await Promise.all([load(deviceKV, 'hs.settings', DEFAULT_SETTINGS), load(deviceKV, 'hs.progress', DEFAULT_PROGRESS)]);
      latest.current = sanitizeProgress(p);
      setP(latest.current);
      setS(s);
      setReady(true);
      onReady();
    })();
    return unloadSounds;
  }, [onReady]);

  useEffect(() => {
    if (!ready) return;
    const on = settings.music && !inSong;
    setMusic(on);
    const sub = NativeAppState.addEventListener('change', (state) => setMusic(state === 'active' && on));
    return () => sub.remove();
  }, [ready, settings.music, inSong]);

  const setProgress = useCallback((p: Progress) => { latest.current = p; setP(p); save(deviceKV, 'hs.progress', p); }, []);
  const setSettings = useCallback((v: Settings) => { setS(v); save(deviceKV, 'hs.settings', v); }, []);
  const getProgress = useCallback(() => latest.current, []);
  const play = useCallback((name: SoundName) => { if (settings.sound) playSound(name); }, [settings.sound]);
  const buzz = useCallback((kind: 'light' | 'heavy' | 'success') => {
    if (!settings.haptics) return;
    const job = kind === 'success'
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : Haptics.impactAsync(kind === 'heavy' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light);
    job.catch(() => {});
  }, [settings.haptics]);
  const tapHaptic = useCallback(() => buzz('light'), [buzz]);

  const value = useMemo(
    () => ({ progress, settings, calm: settings.reduceEffects || systemCalm, getProgress, setProgress, setSettings, play, tapHaptic, buzz, setInSong }),
    [progress, settings, systemCalm, getProgress, setProgress, setSettings, play, tapHaptic, buzz],
  );
  return ready ? <Context.Provider value={value}>{children}</Context.Provider> : null;
}
