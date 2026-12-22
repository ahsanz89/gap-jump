import { useRouter } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TUTORIAL_WALLS } from '../engine/game';
import type { GameEvent } from '../engine/types';
import { EMPTY_HUD, GameView, type GameHandle, type Hud } from '../game/GameView';
import { useApp } from '../state/AppState';
import { Button, Card } from '../ui/kit';
import { C, text } from '../ui/theme';

/** Learn by doing: five real walls that cannot end the run. */
const LESSONS = [
  { title: 'Tap to hop', body: 'Hop through the opening as the wall reaches you.' },
  { title: 'Nice! Again', body: 'Tap to hop.' },
  { title: 'Hold to jump higher', body: 'This opening is higher up. Press and hold.' },
  { title: 'Hold once more', body: 'The longer you hold, the higher you go.' },
  { title: "Don't jump", body: 'The low ceiling is open at the bottom. Just run.' },
];

export default function Tutorial() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { progress, getProgress, setProgress, calm, play, buzz } = useApp();
  const game = useRef<GameHandle>(null);
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [missed, setMissed] = useState(false);

  const onEvents = useCallback((events: GameEvent[], h: Hud) => {
    setHud(h);
    for (const e of events) {
      if (e === 'jump') play('jump');
      if (e === 'coin') play('coin');
      if (e === 'pass') { setMissed(false); play('pass'); buzz('light'); }
      if (e === 'bump') { setMissed(true); play('smash'); buzz('heavy'); }
      if (e === 'done') { play('best'); buzz('success'); }
    }
  }, [play, buzz]);
  const go = () => { setProgress({ ...getProgress(), tutorialDone: true }); router.replace('/play'); };
  const lesson = LESSONS[Math.min(hud.walls, LESSONS.length - 1)];

  return (
    <View style={{ flex: 1 }}>
      <GameView ref={game} mode="tutorial" skin={progress.skin} calm={calm} onEvents={onEvents} />
      <View pointerEvents="box-none" style={[s.top, { paddingTop: insets.top + 12 }]}>
        <View style={s.steps} accessible accessibilityLabel={`Step ${Math.min(hud.walls + 1, TUTORIAL_WALLS)} of ${TUTORIAL_WALLS}`}>
          {LESSONS.map((_, i) => <View key={i} style={[s.step, i < hud.walls && { backgroundColor: C.mint }, i === hud.walls && { backgroundColor: C.gold }]} />)}
        </View>
        {hud.phase !== 'done' && <Button label="Skip" onPress={go} style={{ minWidth: 88 }} />}
      </View>
      {hud.phase !== 'done' ? (
        <Animated.View key={`${hud.walls}${missed}`} entering={calm ? undefined : FadeInUp.duration(200)} pointerEvents="none" style={[s.tipBox, { top: insets.top + 92 }]} accessibilityLiveRegion="polite">
          <View style={s.tip}>
          <Text maxFontSizeMultiplier={1.3} style={[text.title, { fontSize: 24, textAlign: 'center' }]}>{hud.phase === 'ready' ? 'Meet Pip' : lesson.title}</Text>
          <Text maxFontSizeMultiplier={1.3} style={[text.body, { textAlign: 'center' }]}>
            {hud.phase === 'ready' ? 'Pip runs on its own. You do the jumping. Tap anywhere to begin.' : missed ? `Almost! Here it comes again. ${lesson.body}` : lesson.body}
          </Text>
          </View>
        </Animated.View>
      ) : (
        <Animated.View entering={FadeIn.duration(200)} style={s.overlay}>
          <Card style={{ width: '100%', maxWidth: 400, gap: 14 }}>
            <Text accessibilityRole="header" style={[text.title, { textAlign: 'center' }]}>You&apos;ve got it</Text>
            <Text style={text.body}>Two tips for big scores:</Text>
            <Text style={text.body}><Text style={text.strong}>Don&apos;t miss a coin.</Text> Coins in a row multiply your score, up to ×5.</Text>
            <Text style={text.body}><Text style={text.strong}>Cut it close.</Text> Four close calls charge a shield that saves you once.</Text>
            <Button big kind="primary" label="Play" onPress={go} />
          </Card>
        </Animated.View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  steps: { flexDirection: 'row', gap: 7, backgroundColor: C.paper, padding: 12, borderRadius: 14 },
  step: { width: 20, height: 10, borderRadius: 5, backgroundColor: '#D9C3A5' },
  tipBox: { position: 'absolute', left: 18, right: 18, alignItems: 'center' },
  tip: { width: '100%', maxWidth: 460, backgroundColor: C.paper, borderRadius: 24, padding: 18, gap: 4 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#2A1033A6', alignItems: 'center', justifyContent: 'center', padding: 22 },
});
