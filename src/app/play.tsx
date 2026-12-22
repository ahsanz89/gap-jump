import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WORLD } from '../engine/config';
import { activeMissions, settleRun, type Mission, type RunResult } from '../engine/meta';
import type { GameEvent } from '../engine/types';
import { EMPTY_HUD, GameView, type GameHandle, type Hud } from '../game/GameView';
import { useApp } from '../state/AppState';
import { Bar, Button, Card, IconButton } from '../ui/kit';
import { CoinArt } from '../ui/Pip';
import { C, F, text } from '../ui/theme';

interface Outcome { run: RunResult; newBest: boolean; completed: Mission[]; best: number }

export default function Play() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { progress, getProgress, setProgress, calm, play, buzz } = useApp();
  const game = useRef<GameHandle>(null);
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [note, setNote] = useState<{ id: number; text: string } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [count, setCount] = useState(0);
  /** What this run has already paid out, in case it is revived. */
  const banked = useRef<RunResult | null>(null);
  const earned = useRef<Mission[]>([]);
  const phase = useRef(hud.phase);

  const say = useCallback((t: string) => setNote({ id: Date.now(), text: t }), []);
  const onEvents = useCallback((events: GameEvent[], h: Hud) => {
    phase.current = h.phase;
    setHud(h);
    for (const e of events) {
      if (e === 'jump') play('jump');
      else if (e === 'coin') { play('coin'); buzz('light'); }
      else if (e === 'pass') play('pass');
      else if (e === 'closeCall') { play('close'); buzz('light'); say('Close call!'); }
      else if (e === 'shieldUp') { play('shield'); buzz('success'); say('Shield ready!'); }
      else if (e === 'shieldBreak') { play('smash'); buzz('heavy'); say('Saved by the shield'); }
      else if (e === 'died') {
        play('crash');
        buzz('heavy');
        const run: RunResult = { score: h.score, coins: h.coins, closeCalls: h.closeCalls, walls: h.walls, bestStreak: h.bestStreak };
        const result = settleRun(getProgress(), run, banked.current);
        setProgress(result.progress); // saved before the results appear, so closing the app loses nothing
        banked.current = run;
        earned.current = [...earned.current, ...result.completed];
        const done = { run, newBest: result.newBest, completed: earned.current, best: result.progress.best };
        setTimeout(() => {
          setOutcome(done);
          if (done.newBest || result.completed.length) { play('best'); buzz('success'); }
        }, 550);
      }
    }
  }, [play, buzz, say, getProgress, setProgress]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 900);
    return () => clearTimeout(t);
  }, [note]);

  // "3, 2, 1" before play continues, so nobody resumes straight into a wall.
  useEffect(() => {
    if (count === 0) return;
    const t = setTimeout(() => {
      if (count === 1) game.current?.resume();
      setCount(count - 1);
    }, 600);
    return () => clearTimeout(t);
  }, [count]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') return;
      setCount(0);
      game.current?.pause();
    });
    return () => sub.remove();
  }, []);
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phase.current !== 'playing') return false; // default: leave
      game.current?.pause();
      return true;
    });
    return () => sub.remove();
  }, []));

  const restart = () => {
    banked.current = null;
    earned.current = [];
    setOutcome(null);
    setCount(0);
    setNote(null);
    game.current?.restart();
  };
  const home = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={{ flex: 1 }}>
      <GameView ref={game} mode="endless" skin={progress.skin} calm={calm} onEvents={onEvents} />

      <View pointerEvents="box-none" style={[s.hud, { paddingTop: insets.top + 12 }]}>
        <View pointerEvents="none" style={{ flexDirection: 'row', gap: 8, alignItems: 'center', height: 48 }}>
          <View style={s.pill}><CoinArt size={20} /><Text allowFontScaling={false} style={s.pillText}>{hud.coins}</Text></View>
          <View style={[s.pill, { gap: 5 }]} accessible accessibilityLabel={hud.shield ? 'Shield ready' : `Shield charge ${hud.charge} of ${WORLD.closeCallsForShield}`}>
            {Array.from({ length: WORLD.closeCallsForShield }, (_, i) => (
              <View key={i} style={[s.pip, (hud.shield || i < hud.charge) && { backgroundColor: hud.shield ? C.mint : C.coral }]} />
            ))}
            <Text allowFontScaling={false} style={s.pillSmall}>{hud.shield ? 'Shield on' : 'Shield'}</Text>
          </View>
        </View>
        {hud.phase === 'playing' ? <IconButton icon="pause" label="Pause" onPress={() => game.current?.pause()} /> : null}
      </View>

      {!outcome && (
        <View pointerEvents="none" style={[s.scoreBox, { top: insets.top + 66 }]}>
          <Text allowFontScaling={false} style={s.score}>{hud.score.toLocaleString()}</Text>
          {hud.mult > 1 ? <Text allowFontScaling={false} style={s.mult}>×{hud.mult} streak</Text> : null}
          {note ? <Animated.Text key={note.id} entering={ZoomIn.duration(140)} exiting={FadeOut.duration(160)} allowFontScaling={false} style={s.note}>{note.text}</Animated.Text> : null}
        </View>
      )}

      {hud.phase === 'ready' && (
        <View pointerEvents="none" style={s.start}>
          <Text maxFontSizeMultiplier={1.2} style={s.startTitle}>Tap to start</Text>
          <Text maxFontSizeMultiplier={1.2} style={s.startBody}>Tap to hop. Hold to jump higher.</Text>
        </View>
      )}

      {count > 0 && <View pointerEvents="none" style={s.start}><Animated.Text key={count} entering={ZoomIn.duration(180)} style={s.count}>{count}</Animated.Text></View>}

      {hud.phase === 'paused' && count === 0 && (
        <Animated.View entering={FadeIn.duration(120)} style={s.overlay}>
          <Card style={s.sheet}>
            <Text accessibilityRole="header" style={[text.title, s.center]}>Paused</Text>
            <Button kind="primary" big label="Resume" onPress={() => setCount(3)} />
            <Button kind="soft" label="Start over" onPress={restart} />
            <Button kind="soft" label="Home" onPress={home} />
          </Card>
        </Animated.View>
      )}

      {outcome && (
        <Animated.View entering={FadeIn.duration(160)} style={s.overlay}>
          <Animated.View entering={calm ? undefined : FadeInDown.duration(260)} style={{ width: '100%', alignItems: 'center' }}>
            <Card style={s.sheet}>
              <Results outcome={outcome} />
              <Button kind="primary" big label="Play again" onPress={restart} />
              {hud.revives < 1 && (
                <Button kind="action" label="Keep going" detail="One second chance per run" onPress={() => { setOutcome(null); game.current?.revive(); setCount(3); }} />
              )}
              <Button kind="soft" label="Home" onPress={home} />
            </Card>
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

function Results({ outcome }: { outcome: Outcome }) {
  const { progress } = useApp();
  const { run, newBest, completed, best } = outcome;
  const reward = completed.reduce((n, m) => n + m.reward, 0);
  const next = activeMissions(progress)[0];
  return (
    <View style={{ gap: 12 }}>
      <View style={{ alignItems: 'center' }}>
        <Text style={[text.strong, { color: newBest ? C.coralEdge : C.inkSoft }]}>{newBest ? 'New best!' : `Best ${best.toLocaleString()}`}</Text>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} style={{ fontFamily: F.display, fontSize: 60, lineHeight: 72, color: C.ink }}>{run.score.toLocaleString()}</Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
        <Stat n={run.walls} label="walls" /><Stat n={run.closeCalls} label="close calls" /><Stat n={run.coins + reward} label="coins earned" />
      </View>
      {/* Up to two missions by name; more become one line so the buttons stay on small screens. */}
      {(completed.length <= 2 ? completed : [{ id: 'all', label: `${completed.length} missions complete`, reward }]).map((m) => (
        <View key={m.id} style={s.done}><Text style={[text.strong, { flex: 1 }]}>{m.label}</Text><Text style={text.strong}>+{m.reward}</Text><CoinArt size={18} /></View>
      ))}
      {next ? (
        <View style={{ gap: 6 }}>
          <Text style={[text.body, { fontSize: 14 }]}>Next: {next.label} ({progress.missions[next.id] ?? 0} of {next.target})</Text>
          <Bar value={progress.missions[next.id] ?? 0} target={next.target} />
        </View>
      ) : null}
    </View>
  );
}
const Stat = ({ n, label }: { n: number; label: string }) => (
  <View style={{ alignItems: 'center' }} accessible accessibilityLabel={`${n} ${label}`}>
    <Text style={{ fontFamily: F.display, fontSize: 22, color: C.ink }}>{n}</Text>
    <Text style={[text.body, { fontSize: 13, lineHeight: 17 }]}>{label}</Text>
  </View>
);

const s = StyleSheet.create({
  hud: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 32, paddingHorizontal: 11, borderRadius: 12, backgroundColor: C.paper },
  pillText: { fontFamily: F.bold, fontSize: 17, color: C.ink },
  pillSmall: { fontFamily: F.bold, fontSize: 13, color: C.ink, marginLeft: 3 },
  pip: { width: 11, height: 11, borderRadius: 4, backgroundColor: '#D9C3A5' },
  scoreBox: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  score: { fontFamily: F.display, fontSize: 56, lineHeight: 66, color: C.paper, textShadowColor: '#2A1033AA', textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 1 },
  mult: { fontFamily: F.bold, fontSize: 16, color: C.ink, backgroundColor: C.gold, paddingHorizontal: 12, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
  note: { fontFamily: F.display, fontSize: 20, color: C.ink, backgroundColor: C.paper, paddingHorizontal: 14, paddingVertical: 5, borderRadius: 12, overflow: 'hidden', marginTop: 10 },
  start: { position: 'absolute', left: 0, right: 0, top: '80%', alignItems: 'center', paddingHorizontal: 20 },
  startTitle: { fontFamily: F.display, fontSize: 28, color: C.paper },
  startBody: { fontFamily: F.body, fontSize: 17, color: C.paper, marginTop: 4, textAlign: 'center' },
  count: { fontFamily: F.display, fontSize: 84, lineHeight: 98, color: C.paper },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#2A1033A6', alignItems: 'center', justifyContent: 'center', padding: 22 },
  sheet: { width: '100%', maxWidth: 400, gap: 14 },
  center: { textAlign: 'center' },
  done: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#CDEFDF', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 },
});
