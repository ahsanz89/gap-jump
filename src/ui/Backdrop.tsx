import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { SCENES, SCENE_INDEX } from './theme';

/** Mesa skylines that tile: each path starts and ends at the same height over 400 units. */
const FAR = 'M0 70 H34 L44 34 H104 L112 58 H150 L166 20 H214 L224 48 H262 L272 70 H318 L330 42 H372 L382 70 H401 V200 H0 Z';
const NEAR = 'M0 92 Q30 92 40 70 L48 44 H92 L104 84 Q124 100 160 96 L172 60 H232 L240 88 Q280 108 312 92 L322 66 H356 L366 92 H401 V200 H0 Z';

type Key = 'ground' | 'wall' | 'cap' | 'sun';
const PALETTE = Object.fromEntries(
  (['ground', 'wall', 'cap', 'sun'] as Key[]).map((k) => [k, SCENES.map((s) => s[k])]),
) as Record<Key, string[]>;

export function useSceneFill(scene: SharedValue<number>, key: Key) {
  const colors = PALETTE[key];
  return useAnimatedStyle(() => ({ backgroundColor: interpolateColor(scene.value, SCENE_INDEX, colors) }));
}

/** One time of day's version of a layer. They are stacked, each fading in over the one before it. */
function SceneLayer({ index, scene, children }: { index: number; scene: SharedValue<number>; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: index === 0 ? 1 : Math.max(0, Math.min(1, scene.value - index + 1)) }));
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

function Ridge({ d, layer, scene, scroll, speed, tile, bottom }: {
  d: string; layer: 'far' | 'near'; scene: SharedValue<number>; scroll: SharedValue<number>; speed: number; tile: number; bottom: number;
}) {
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: -((scroll.value * speed) % tile) }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, bottom, width: tile * 3, height: tile / 2 }, move]}>
      {SCENES.map((s, n) => (
        <SceneLayer key={s.name} index={n} scene={scene}>
          <Svg width={tile * 3} height={tile / 2} viewBox="0 0 1200 200" preserveAspectRatio="none">
            {[0, 1, 2].map((i) => <G key={i} transform={`translate(${i * 400} 0)`}><Path d={d} fill={s[layer]} /></G>)}
          </Svg>
        </SceneLayer>
      ))}
    </Animated.View>
  );
}

const STARS = Array.from({ length: 26 }, (_, i) => ({ left: `${(i * 37.7) % 100}%`, top: `${(i * 23.3) % 46}%`, size: 2 + (i % 3) }) as const);

/** The paper canyon behind every screen. `scroll` is in pixels; hills move slower than the ground. */
export function Backdrop({ scene, scroll, width, height, groundY, sunAt = 0.36 }: {
  scene: SharedValue<number>; scroll: SharedValue<number>; width: number; height: number; groundY: number;
  /** Top of the sun, as a share of the sky. */
  sunAt?: number;
}) {
  const tile = Math.max(400, width * 0.8);
  const sun = useSceneFill(scene, 'sun');
  const sunSize = Math.min(width, height) * 0.3;
  const sunMove = useAnimatedStyle(() => ({ transform: [{ translateY: Math.sin((scene.value / 3) * Math.PI) * -height * 0.1 }] }));
  const stars = useAnimatedStyle(() => ({ opacity: Math.max(0, scene.value - 2) }));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {SCENES.map((s, i) => <SceneLayer key={s.name} index={i} scene={scene}><LinearGradient colors={s.sky} style={StyleSheet.absoluteFill} /></SceneLayer>)}
      <Animated.View style={[StyleSheet.absoluteFill, stars]}>
        {STARS.map((s, i) => <View key={i} style={{ position: 'absolute', left: s.left, top: s.top, width: s.size, height: s.size, borderRadius: 2, backgroundColor: '#FFFFFF' }} />)}
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', right: width * 0.1, top: groundY * sunAt, width: sunSize, height: sunSize, borderRadius: sunSize }, sun, sunMove]} />
      <Ridge d={FAR} layer="far" scene={scene} scroll={scroll} speed={0.12} tile={tile} bottom={height - groundY - 4 + tile * 0.09} />
      <Ridge d={NEAR} layer="near" scene={scene} scroll={scroll} speed={0.3} tile={tile} bottom={height - groundY - 4} />
    </View>
  );
}

/** The near ground, drawn after the walls so it hides their feet. */
export function Ground({ scene, scroll, height, groundY, scale }: {
  scene: SharedValue<number>; scroll: SharedValue<number>; height: number; groundY: number; scale: number;
}) {
  const fill = useSceneFill(scene, 'ground');
  const cap = useSceneFill(scene, 'cap');
  const gap = 64 * scale;
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: -(scroll.value % gap) }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: groundY, height: height - groundY, overflow: 'hidden' }, fill]}>
      <Animated.View style={[{ height: 5 * scale }, cap]} />
      <Animated.View style={[{ flexDirection: 'row', marginTop: 16 * scale }, move]}>
        {Array.from({ length: 24 }, (_, i) => (
          <View key={i} style={{ width: 26 * scale, height: 6 * scale, borderRadius: 3 * scale, marginRight: gap - 26 * scale, marginTop: (i % 2) * 20 * scale, backgroundColor: '#FFFFFF', opacity: 0.12 }} />
        ))}
      </Animated.View>
    </Animated.View>
  );
}
