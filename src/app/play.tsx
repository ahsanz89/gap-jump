import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SongPlayer } from '../audio/sounds';
import { activeMissions, settleRun, songUnlocked, type Mission, type RunResult } from '../engine/meta';
import { SONGS } from '../engine/songs';
import type { GameEvent } from '../engine/types';
import { EMPTY_HUD, GameView, type GameHandle, type Hud } from '../game/GameView';
import { useApp } from '../state/AppState';
import { Band, NoteArt, Stars } from '../ui/Art';
import { Bar, Button, Card, IconButton } from '../ui/kit';
import { C, F, text } from '../ui/theme';

interface Outcome { run: RunResult; finished: boolean; newBest: boolean; completed: Mission[]; best: number; unlocked: string[] }

export default function Play() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { progress, settings, getProgress, setProgress, calm, play, buzz, setInSong } = useApp();
  const index = songUnlocked(progress, settings.song) ? settings.song : 0;
  const song = SONGS[index];
  const game = useRef<GameHandle>(null);
  const music = useRef<SongPlayer | null>(null);
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [note, setNote] = useState<{ id: number; text: string } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [count, setCount] = useState(0);
  /** What this run has already paid out, in case it is revived. */
  const banked = useRef<RunResult | null>(null);
  const earned = useRef<{ completed: Mission[]; unlocked: string[] }>({ completed: [], unlocked: [] });
  const last = useRef<Hud>(EMPTY_HUD);

  useEffect(() => {
    setInSong(true);
    music.current = new SongPlayer(song.id, settings.music);
    return () => { music.current?.remove(); music.current = null; setInSong(false); };
  }, [song.id, settings.music, setInSong]);

  const say = useCallback((t: string) => setNote({ id: Date.now(), text: t }), []);
  const finish = useCallback((h: Hud, finished: boolean) => {
    music.current?.pause();
    const run: RunResult = { score: h.score, pickups: h.pickups, closeCalls: h.closeCalls, notes: h.notes, bestClean: h.bestClean, stars: h.stars };
    const result = settleRun(getProgress(), song.id, run, banked.current);
    setProgress(result.progress); // saved before the results appear, so closing the app loses nothing
    banked.current = run;
    earned.current = { completed: [...earned.current.completed, ...result.completed], unlocked: [...earned.current.unlocked, ...result.unlocked] };
    const done = { run, finished, newBest: result.newBest, best: result.progress.best[song.id] ?? 0, ...earned.current };
    setTimeout(() => {
      setOutcome(done);
      if (finished || done.newBest || result.unlocked.length) { play('best'); buzz('success'); }
    }, 650);
  }, [getProgress, setProgress, song.id, play, buzz]);

  const onEvents = useCallback((events: GameEvent[], h: Hud) => {
    const before = last.current;
    last.current = h;
    setHud(h);
    music.current?.setBand(h.band);
    if (before.phase === 'paused' && h.phase === 'playing') music.current?.resume(h.track);
    if (before.phase === 'playing' && h.phase === 'paused') music.current?.pause();
    for (const e of events) {
      if (e === 'jump') play('jump');
      else if (e === 'count') play('count');
      else if (e === 'verse') music.current?.start(h.rate);
      else if (e === 'note') music.current?.sync(h.track);
      else if (e === 'pickup') buzz('light');
      else if (e === 'closeCall') { play('close'); say('Close call!'); }
      else if (e === 'bandUp') { play('shield'); buzz('success'); say('The band is back!'); }
      else if (e === 'star') { play('best'); buzz('success'); say(`Star ${h.stars}!`); }
      else if (e === 'verseEnd' && !events.includes('star') && h.phase === 'playing') say(`Verse ${h.verse + 1}`);
      else if (e === 'bump') { play(h.band === 0 ? 'crash' : 'smash'); buzz('heavy'); music.current?.drop(); if (h.band > 0) say('Oops! Keep going'); }
      else if (e === 'died') finish(h, false);
      else if (e === 'done') finish(h, true);
    }
  }, [play, buzz, say, finish]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 1000);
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
      if (last.current.phase !== 'playing') return false; // default: leave
      game.current?.pause();
      return true;
    });
    return () => sub.remove();
  }, []));

  const restart = () => {
    banked.current = null;
    earned.current = { completed: [], unlocked: [] };
    music.current?.pause();
    setOutcome(null);
    setCount(0);
    setNote(null);
    game.current?.restart();
  };
  const home = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={{ flex: 1 }}>
      <GameView ref={game} mode="song" song={index} easy={settings.easy} skin={progress.skin} calm={calm} onEvents={onEvents} />

      <View pointerEvents="box-none" style={[s.hud, { paddingTop: insets.top + 12 }]}>
        <View pointerEvents="none" style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={[s.pill, { paddingHorizontal: 8 }]}><Band size={30} playing={hud.band} /></View>
          <View style={s.pill}><NoteArt size={20} /><Text allowFontScaling={false} style={s.pillText}>{hud.pickups}</Text></View>
        </View>
        {hud.phase === 'playing' ? <IconButton icon="pause" label="Pause" onPress={() => game.current?.pause()} /> : null}
      </View>

      {!outcome && (
        <View pointerEvents="none" style={[s.scoreBox, { top: insets.top + 70 }]}>
          <Text allowFontScaling={false} style={s.score}>{hud.score.toLocaleString()}</Text>
          {hud.mult > 1 ? <Text allowFontScaling={false} style={s.mult}>×{hud.mult}</Text> : null}
          {note ? <Animated.Text key={note.id} entering={ZoomIn.duration(140)} exiting={FadeOut.duration(160)} allowFontScaling={false} style={s.note}>{note.text}</Animated.Text> : null}
        </View>
      )}

      {count === 0 && !outcome && (
        <View pointerEvents="none" style={s.start}>
          {hud.phase === 'ready' ? (
            <>
              <Text maxFontSizeMultiplier={1.2} style={s.startTitle}>Tap to start</Text>
              <Text maxFontSizeMultiplier={1.2} style={s.startBody}>Tap to hop. Hold to jump higher.</Text>
            </>
          ) : (
            <View style={{ width: '100%', maxWidth: 420, alignItems: 'center', gap: 10 }}>
              <Text allowFontScaling={false} style={s.songName}>{song.name}</Text>
              <View style={{ width: '100%' }}><Bar value={hud.progress} target={1} color={C.gold} track="#FFFFFF33" /></View>
              <Stars earned={hud.stars} dim="#FFFFFF33" />
            </View>
          )}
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
              {!outcome.finished && hud.revives < 1 && (
                <Button kind="action" label="Keep going" detail="One second chance per run" onPress={() => { setOutcome(null); game.current?.revive(); setCount(3); }} />
              )}
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Button kind="soft" style={{ flex: 1 }} label="Songs" onPress={() => router.replace('/songs')} />
                <Button kind="soft" style={{ flex: 1 }} label="Home" onPress={home} />
              </View>
            </Card>
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

function Results({ outcome }: { outcome: Outcome }) {
  const { progress } = useApp();
  const { run, finished, newBest, completed, best, unlocked } = outcome;
  const reward = completed.reduce((n, m) => n + m.reward, 0);
  const next = activeMissions(progress)[0];
  return (
    <View style={{ gap: 10 }}>
      <View style={{ alignItems: 'center' }}>
        <Stars earned={run.stars} size={40} />
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} style={{ fontFamily: F.display, fontSize: 54, lineHeight: 66, color: C.ink }}>{run.score.toLocaleString()}</Text>
        <Text style={[text.strong, { color: newBest ? C.coralEdge : C.inkSoft }]}>{finished ? 'You played the whole song!' : newBest ? 'New best!' : `Best ${best.toLocaleString()}`}</Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
        <Stat n={run.notes} label="notes played" /><Stat n={run.closeCalls} label="close calls" /><Stat n={run.pickups + reward} label="notes earned" />
      </View>
      {unlocked.length > 0 && <View style={[s.done, { backgroundColor: '#FFE9A6' }]}><Text style={[text.strong, { flex: 1 }]}>New song{unlocked.length > 1 ? 's' : ''}: {unlocked.join(' and ')}</Text></View>}
      {/* One mission by name; more become one line so the buttons stay on small screens. */}
      {(completed.length <= 1 ? completed : [{ id: 'all', label: `${completed.length} missions complete`, reward }]).map((m) => (
        <View key={m.id} style={s.done}><Text style={[text.strong, { flex: 1 }]}>{m.label}</Text><Text style={text.strong}>+{m.reward}</Text><NoteArt size={18} /></View>
      ))}
      {next && completed.length + unlocked.length === 0 ? (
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
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 48, paddingHorizontal: 13, borderRadius: 16, backgroundColor: C.paper },
  pillText: { fontFamily: F.bold, fontSize: 18, color: C.ink },
  scoreBox: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  score: { fontFamily: F.display, fontSize: 52, lineHeight: 62, color: C.paper, textShadowColor: '#2A1033AA', textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 1 },
  mult: { fontFamily: F.bold, fontSize: 17, color: C.ink, backgroundColor: C.gold, paddingHorizontal: 14, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
  note: { fontFamily: F.display, fontSize: 20, color: C.ink, backgroundColor: C.paper, paddingHorizontal: 14, paddingVertical: 5, borderRadius: 12, overflow: 'hidden', marginTop: 10 },
  start: { position: 'absolute', left: 0, right: 0, top: '80%', alignItems: 'center', paddingHorizontal: 28 },
  startTitle: { fontFamily: F.display, fontSize: 28, color: C.paper },
  startBody: { fontFamily: F.body, fontSize: 17, color: C.paper, marginTop: 4, textAlign: 'center' },
  songName: { fontFamily: F.bold, fontSize: 17, color: C.paper },
  count: { fontFamily: F.display, fontSize: 84, lineHeight: 98, color: C.paper },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#2A1033A6', alignItems: 'center', justifyContent: 'center', padding: 22 },
  sheet: { width: '100%', maxWidth: 400, gap: 12 },
  center: { textAlign: 'center' },
  done: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#CDEFDF', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 },
});
