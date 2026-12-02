import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Pressable, SafeAreaView, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import * as Haptics from 'expo-haptics';
import { createGame, jump, pause, resume, revive, step } from './src/engine/game';
import { WORLD } from './src/engine/config';
import type { GameState } from './src/engine/types';
import { applyRun, buySkin, MISSIONS, SKINS } from './src/engine/meta';
import { asyncKV, DEFAULT_PROGRESS, DEFAULT_SETTINGS, load, Progress, save, Settings } from './src/storage/storage';

type Screen = 'home' | 'tutorial' | 'game' | 'settings' | 'shop';
const C = { bg: '#101a2e', panel: '#1b2a47', accent: '#7CE38B', text: '#EAF1FF', muted: '#9FB0CF', danger: '#FF6B6B', wall: '#3F5C9A' };

function Btn({ label, onPress, kind = 'primary' }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [s.btn, kind === 'ghost' && s.btnGhost, pressed && { opacity: 0.7 }]}>
      <Text style={[s.btnText, kind === 'ghost' && { color: C.text }]}>{label}</Text>
    </Pressable>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [progress, setProgress] = useState<Progress>(DEFAULT_PROGRESS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      setSettings(await load(asyncKV, 'gj.settings', DEFAULT_SETTINGS));
      setProgress(await load(asyncKV, 'gj.progress', DEFAULT_PROGRESS));
      setReady(true);
    })();
  }, []);
  const updProgress = (p: Progress) => { setProgress(p); save(asyncKV, 'gj.progress', p); };
  const updSettings = (v: Settings) => { setSettings(v); save(asyncKV, 'gj.settings', v); };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen === 'home') return false;
      if (screen !== 'game') setScreen('home'); // in-game back is handled by Game (pause)
      return screen !== 'game';
    });
    return () => sub.remove();
  }, [screen]);

  if (!ready) return <View style={s.root} />;
  return (
    <SafeAreaView style={s.root}>
      <StatusBar barStyle="light-content" />
      {screen === 'home' && (
        <View style={s.center}>
          <Text style={s.title}>GAP JUMP</Text>
          <Text style={s.sub}>Tap to leap through the gaps.</Text>
          <Text style={s.best}>Best {progress.best}   ·   Coins {progress.coins}</Text>
          <Btn label="Play" onPress={() => setScreen(progress.tutorialDone ? 'game' : 'tutorial')} />
          <Btn label="Skins" kind="ghost" onPress={() => setScreen('shop')} />
          <Btn label="Settings" kind="ghost" onPress={() => setScreen('settings')} />
          <View style={s.missions}>
            {MISSIONS.map((m) => (
              <Text key={m.id} style={s.mission}>{(progress.missions[m.id] ?? 0) >= m.target ? '✓ ' : '○ '}{m.label}</Text>
            ))}
          </View>
        </View>
      )}
      {screen === 'tutorial' && (
        <View style={s.center}>
          <Text style={s.title}>How to play</Text>
          <Text style={s.body}>1. Your hopper runs forward on its own.</Text>
          <Text style={s.body}>2. Tap anywhere to jump.</Text>
          <Text style={s.body}>3. Land inside the glowing gap in each wall. Walls with a low gap you can run straight through.</Text>
          <Text style={s.body}>4. Grab coins, chain passes for combos, graze edges for near-miss bonus.</Text>
          <Btn label="Got it, play!" onPress={() => { updProgress({ ...progress, tutorialDone: true }); setScreen('game'); }} />
        </View>
      )}
      {screen === 'settings' && (
        <View style={s.center}>
          <Text style={s.title}>Settings</Text>
          {(['sound', 'music', 'haptics', 'reduceEffects'] as const).map((k) => (
            <Btn key={k} kind="ghost" label={`${{ sound: 'Sound', music: 'Music', haptics: 'Haptics', reduceEffects: 'Reduce effects' }[k]}: ${settings[k] ? 'On' : 'Off'}`}
              onPress={() => updSettings({ ...settings, [k]: !settings[k] })} />
          ))}
          <Btn label="Back" onPress={() => setScreen('home')} />
        </View>
      )}
      {screen === 'shop' && (
        <View style={s.center}>
          <Text style={s.title}>Skins</Text>
          <Text style={s.best}>Coins {progress.coins}</Text>
          {SKINS.map((k, i) => (
            <Btn key={k.name} kind={progress.skin === i ? 'primary' : 'ghost'}
              label={`${k.name} ${progress.unlocked.includes(i) ? (progress.skin === i ? '(equipped)' : '(owned)') : `- ${k.cost} coins`}`}
              onPress={() => { const p = buySkin(progress, i); if (p) updProgress(p); }} />
          ))}
          <Btn label="Back" onPress={() => setScreen('home')} />
        </View>
      )}
      {screen === 'game' && (
        <Game settings={settings} progress={progress} onFinish={(r) => updProgress(applyRun(progress, r))} onHome={() => setScreen('home')} />
      )}
    </SafeAreaView>
  );
}

function Game({ settings, progress, onFinish, onHome }: {
  settings: Settings; progress: Progress; onFinish: (r: { score: number; coins: number; near: number }) => void; onHome: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const scale = width / WORLD.width;
  const groundPx = Math.min(height * 0.28, 180);
  const stateRef = useRef<GameState>(createGame(Date.now() & 0xffffff));
  const [, setTick] = useState(0);
  const reported = useRef(false);
  const [flash, setFlash] = useState('');

  const haptic = useCallback((style: Haptics.ImpactFeedbackStyle) => { if (settings.haptics) Haptics.impactAsync(style).catch(() => {}); }, [settings.haptics]);

  useEffect(() => {
    let raf = 0; let last = Date.now();
    const loop = () => {
      const now = Date.now(); const dt = (now - last) / 1000; last = now;
      const g = stateRef.current;
      if (g.phase === 'playing') {
        const ev = step(g, dt);
        if (ev.coin || ev.passed) haptic(Haptics.ImpactFeedbackStyle.Light);
        if (ev.nearMiss) setFlash('Close call! +5');
        if (ev.died) {
          haptic(Haptics.ImpactFeedbackStyle.Heavy);
          if (!reported.current) { reported.current = true; onFinish({ score: g.score, coins: g.coinCount, near: g.nearMisses }); }
        }
      }
      setTick((t) => (t + 1) % 1e6);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const sub = AppState.addEventListener('change', (st) => { if (st !== 'active') pause(stateRef.current); });
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      const g = stateRef.current;
      if (g.phase === 'playing') pause(g); else if (g.phase === 'paused') resume(g); else onHome();
      return true;
    });
    return () => { cancelAnimationFrame(raf); sub.remove(); back.remove(); };
  }, [haptic, onFinish, onHome]);

  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(''), 700); return () => clearTimeout(t); }, [flash]);

  const g = stateRef.current;
  const restart = () => { stateRef.current = createGame(Date.now() & 0xffffff); reported.current = false; jump(stateRef.current); };
  const skin = SKINS[progress.skin]?.color ?? C.accent;
  const toY = (h: number, size: number) => groundPx + (h + size) * scale; // distance from bottom of container to top edge

  return (
    <View style={{ flex: 1 }}>
      <Pressable style={{ flex: 1 }} onPressIn={() => { if (jump(g)) haptic(Haptics.ImpactFeedbackStyle.Light); }} accessibilityLabel="Tap to jump">
        <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]} />
        {g.barriers.map((b) => {
          const left = b.x * scale; const w = b.width * scale; const top = height;
          const gapTopPx = (b.gapY + b.gapHeight) * scale; const gapBotPx = b.gapY * scale;
          return (
            <React.Fragment key={b.id}>
              {/* lower block */}
              <View style={{ position: 'absolute', left, width: w, bottom: groundPx - 0, height: gapBotPx, backgroundColor: C.wall }} />
              {/* upper block */}
              <View style={{ position: 'absolute', left, width: w, bottom: groundPx + gapTopPx, height: top, backgroundColor: C.wall }} />
              {!settings.reduceEffects && <View style={{ position: 'absolute', left: left - 2, width: w + 4, bottom: groundPx + gapBotPx, height: gapTopPx - gapBotPx, borderWidth: 2, borderColor: C.accent, opacity: 0.5 }} />}
            </React.Fragment>
          );
        })}
        {g.coins.map((c) => (
          <View key={c.id} style={{ position: 'absolute', left: c.x * scale, bottom: groundPx + c.y * scale, width: WORLD.coinSize * scale, height: WORLD.coinSize * scale, borderRadius: 99, backgroundColor: '#FFD166' }} />
        ))}
        <View style={{ position: 'absolute', left: g.playerX * scale, bottom: groundPx + g.y * scale, width: WORLD.playerSize * scale, height: WORLD.playerSize * scale, borderRadius: 8, backgroundColor: skin }} />
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: groundPx, backgroundColor: C.panel }} />
        <View style={s.hud} pointerEvents="none">
          <Text style={s.score}>{g.score}</Text>
          <Text style={s.hudSmall}>x{Math.max(1, Math.min(g.combo, 10))} · coins {g.coinCount}</Text>
          {!!flash && <Text style={s.flash}>{flash}</Text>}
          {g.phase === 'ready' && <Text style={s.flash}>Tap to start</Text>}
        </View>
      </Pressable>
      {g.phase === 'playing' && <Pressable style={s.pauseBtn} accessibilityLabel="Pause" onPress={() => pause(g)}><Text style={s.btnText}>II</Text></Pressable>}
      {g.phase === 'paused' && (
        <View style={s.overlay}><Text style={s.title}>Paused</Text>
          <Btn label="Resume" onPress={() => resume(g)} /><Btn label="Restart" kind="ghost" onPress={restart} /><Btn label="Home" kind="ghost" onPress={onHome} /></View>
      )}
      {g.phase === 'over' && (
        <View style={s.overlay}>
          <Text style={s.title}>Game over</Text>
          <Text style={s.score}>{g.score}</Text>
          <Text style={s.best}>{g.score >= progress.best && g.score > 0 ? 'New best!' : `Best ${progress.best}`} · +{g.coinCount} coins</Text>
          <Btn label="Retry" onPress={restart} />
          {g.revivesUsed < 1 && <Btn label="Revive (once)" kind="ghost" onPress={() => { revive(g); reported.current = false; }} />}
          <Btn label="Home" kind="ghost" onPress={onHome} />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  title: { color: C.text, fontSize: 40, fontWeight: '900', letterSpacing: 2 },
  sub: { color: C.muted, fontSize: 16 },
  best: { color: C.accent, fontSize: 16, fontWeight: '700' },
  body: { color: C.text, fontSize: 16, textAlign: 'center', maxWidth: 320 },
  btn: { backgroundColor: C.accent, minWidth: 220, minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  btnGhost: { backgroundColor: C.panel },
  btnText: { color: '#0b1a10', fontSize: 18, fontWeight: '800' },
  missions: { marginTop: 16, gap: 4 }, mission: { color: C.muted, fontSize: 14 },
  hud: { position: 'absolute', top: 24, left: 0, right: 0, alignItems: 'center' },
  score: { color: C.text, fontSize: 56, fontWeight: '900' }, hudSmall: { color: C.muted, fontSize: 16 },
  flash: { color: '#FFD166', fontSize: 20, fontWeight: '800', marginTop: 8 },
  pauseBtn: { position: 'absolute', top: 16, right: 16, width: 48, height: 48, borderRadius: 24, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#101a2ee6', alignItems: 'center', justifyContent: 'center', gap: 12 },
});
