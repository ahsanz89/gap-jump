import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { songUnlocked } from '../engine/meta';
import { SONGS, noteColor } from '../engine/songs';
import { useApp } from '../state/AppState';
import { Bop, Stars } from '../ui/Art';
import { Button, IconButton } from '../ui/kit';
import { MenuScene, NoteCount } from '../ui/Page';
import { C, F } from '../ui/theme';

/** The title is set on a stave, and each letter sits on its note. */
const TITLE = [...'HOPSONG'].map((letter, i) => ({ letter, midi: [60, 64, 67, 72, 67, 64, 60][i], rise: [0, 0.16, 0.34, 0.5, 0.34, 0.16, 0][i] }));

export default function Home() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { progress, settings, calm } = useApp();
  const song = SONGS[songUnlocked(progress, settings.song) ? settings.song : 0];
  const size = Math.min(width * 0.172, height * 0.105, 110);
  const boxHeight = size * 2;
  return (
    <View style={{ flex: 1 }}>
      <MenuScene groundAt={0.6} sunAt={0.6} />
      <View style={[s.top, { paddingTop: insets.top + 12 }]}>
        <NoteCount value={progress.coins} />
        <IconButton icon="gear" label="Settings" onPress={() => router.push('/settings')} />
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, top: height * 0.15, height: boxHeight, alignItems: 'center' }} accessible accessibilityRole="header" accessibilityLabel="Hopsong">
        {[0, 1, 2, 3, 4].map((i) => <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: size * (0.42 + i * 0.29), height: 2, backgroundColor: C.paper, opacity: 0.55 }} />)}
        <View style={{ flexDirection: 'row', height: '100%', alignItems: 'flex-end' }}>
          {TITLE.map((t, i) => (
            <Text key={i} allowFontScaling={false} style={{ fontFamily: F.display, fontSize: size, lineHeight: size * 1.2, marginBottom: t.rise * size, color: C.paper, textShadowColor: C.ink, textShadowOffset: { width: 0, height: size * 0.055 }, textShadowRadius: 1 }}>{t.letter}</Text>
          ))}
        </View>
      </View>
      <Hopper size={Math.min(width * 0.2, height * 0.1)} ground={height * 0.6} skin={progress.skin} calm={calm} />
      <View style={[s.bottom, { paddingBottom: insets.bottom + 20 }]}>
        <View style={s.menu}>
          <Button big kind="primary" label="Play" detail={song.name} onPress={() => router.push(progress.tutorialDone ? '/play' : '/tutorial')} />
          <Button label="Songs" onPress={() => router.push('/songs')} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Button style={{ flex: 1 }} label="Skins" onPress={() => router.push('/skins')} />
            <Button style={{ flex: 1 }} label="Missions" onPress={() => router.push('/missions')} />
          </View>
          {height > 640 ? <View style={{ alignItems: 'center' }}><Stars earned={progress.stars[song.id] ?? 0} size={24} dim="#FFFFFF2E" /></View> : null}
        </View>
      </View>
    </View>
  );
}

/** Bop hopping on the spot, with a note popping up at the top of each hop. */
function Hopper({ size, ground, skin, calm }: { size: number; ground: number; skin: number; calm: boolean }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = calm ? 0 : withRepeat(withDelay(560, withSequence(
      withTiming(1, { duration: 320, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 320, easing: Easing.in(Easing.quad) }),
    )), -1);
  }, [calm, y]);
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: -y.value * size * 0.4 }, { rotate: `${y.value * -8}deg` }] }));
  const note = useAnimatedStyle(() => ({ opacity: y.value, transform: [{ translateY: -y.value * size * 0.5 }, { scale: 0.6 + y.value * 0.4 }] }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', alignSelf: 'center', top: ground - size * 1.4 }}>
      <Animated.View style={[{ position: 'absolute', left: size * 1.15, top: size * 0.5, width: size * 0.42, height: size * 0.42, borderRadius: size, backgroundColor: noteColor(67), borderWidth: 3, borderColor: C.paper, alignItems: 'center', justifyContent: 'center' }, note]}>
        <Text allowFontScaling={false} style={{ fontFamily: F.display, fontSize: size * 0.19, lineHeight: size * 0.26, color: C.ink }}>G</Text>
      </Animated.View>
      <Animated.View style={body}><Bop size={size} skin={skin} /></Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24, alignItems: 'center' },
  menu: { width: '100%', maxWidth: 440, gap: 12 },
});
