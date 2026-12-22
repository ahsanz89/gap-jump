import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Easing, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../state/AppState';
import { Backdrop, Ground } from './Backdrop';
import { IconButton } from './kit';
import { NoteArt } from './Art';
import { C, F } from './theme';

/** The canyon, drifting gently, behind menu screens. */
export function MenuScene({ groundAt = 0.74, sunAt }: { groundAt?: number; sunAt?: number }) {
  const { width, height } = useWindowDimensions();
  const { calm } = useApp();
  const scene = useSharedValue(0);
  const scroll = useSharedValue(0);
  useEffect(() => {
    scroll.value = calm ? 0 : withRepeat(withTiming(64000, { duration: 1600000, easing: Easing.linear }), -1);
  }, [calm, scroll]);
  const groundY = Math.round(height * groundAt);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Backdrop scene={scene} scroll={scroll} width={width} height={height} groundY={groundY} sunAt={sunAt} />
      <Ground scene={scene} scroll={scroll} height={height} groundY={groundY} scale={Math.min(width / 360, 1.6)} />
    </View>
  );
}

export function NoteCount({ value }: { value: number }) {
  return (
    <View accessible accessibilityLabel={`${value} notes`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, paddingHorizontal: 14, borderRadius: 16, backgroundColor: C.paper }}>
      <NoteArt size={24} />
      <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: F.bold, fontSize: 18, color: C.ink }}>{value.toLocaleString()}</Text>
    </View>
  );
}

/** Shared frame for Songs, Skins, Missions and Settings. */
export function Page({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={{ flex: 1 }}>
      <MenuScene groundAt={0.88} />
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 14, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <IconButton icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={{ flex: 1, fontFamily: F.display, fontSize: 26, color: C.ink }}>{title}</Text>
        {right}
      </View>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 28, gap: 14, width: '100%', maxWidth: 560, alignSelf: 'center' }}>{children}</ScrollView>
    </View>
  );
}
