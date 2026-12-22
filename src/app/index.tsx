import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { activeMissions } from '../engine/meta';
import { useApp } from '../state/AppState';
import { Button, IconButton } from '../ui/kit';
import { CoinCount, MenuScene } from '../ui/Page';
import { Pip } from '../ui/Pip';
import { C, F } from '../ui/theme';

export default function Home() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { progress, calm } = useApp();
  const next = activeMissions(progress)[0];
  const title = Math.min(width * 0.2, height * 0.115, 130);
  return (
    <View style={{ flex: 1 }}>
      <MenuScene groundAt={0.62} sunAt={0.6} />
      <View style={[s.top, { paddingTop: insets.top + 12 }]}>
        <CoinCount value={progress.coins} />
        <IconButton icon="gear" label="Settings" onPress={() => router.push('/settings')} />
      </View>
      <View style={[s.title, { top: height * 0.135 }]} accessible accessibilityRole="header" accessibilityLabel="Gap Jump">
        <Text allowFontScaling={false} style={{ fontFamily: F.display, fontSize: title, lineHeight: title * 1.1, color: C.ink }}>GAP</Text>
        <Text allowFontScaling={false} style={{ fontFamily: F.display, fontSize: title, lineHeight: title * 1.1, color: C.paper, textShadowColor: C.coralEdge, textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 1 }}>JUMP</Text>
        {progress.best > 0 ? <Text maxFontSizeMultiplier={1.2} style={s.best}>Best {progress.best.toLocaleString()}</Text> : null}
      </View>
      <Hopper size={Math.min(width * 0.2, height * 0.1)} ground={height * 0.62} skin={progress.skin} calm={calm} />
      <View style={[s.bottom, { paddingBottom: insets.bottom + 20 }]}>
        <View style={s.menu}>
        <Button big kind="primary" label="Play" onPress={() => router.push(progress.tutorialDone ? '/play' : '/tutorial')} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Button style={{ flex: 1 }} label="Skins" onPress={() => router.push('/skins')} />
          <Button style={{ flex: 1 }} label="Missions" onPress={() => router.push('/missions')} />
        </View>
        <Text maxFontSizeMultiplier={1.3} style={s.next}>{next ? `Next mission: ${next.label}` : 'All missions complete'}</Text>
        </View>
      </View>
    </View>
  );
}

function Hopper({ size, ground, skin, calm }: { size: number; ground: number; skin: number; calm: boolean }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = calm ? 0 : withRepeat(withDelay(700, withSequence(
      withTiming(1, { duration: 320, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 300, easing: Easing.in(Easing.quad) }),
    )), -1);
  }, [calm, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -y.value * size * 0.4 }, { rotate: `${y.value * -8}deg` }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', alignSelf: 'center', top: ground - size * 1.4 }, style]}><Pip size={size} skin={skin} /></Animated.View>;
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18 },
  title: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  best: { fontFamily: F.bold, fontSize: 18, color: C.ink, marginTop: 4 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24, alignItems: 'center' },
  menu: { width: '100%', maxWidth: 440, gap: 14 },
  next: { fontFamily: F.body, fontSize: 15, color: '#FFE9D6', textAlign: 'center' },
});
