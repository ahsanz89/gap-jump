import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, interpolateColor, useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { COIN_SLOTS, WALL_SLOTS, WORLD } from '../engine/config';
import { advance, createGame, multiplier, openingY, pause, press, release, resume, revive } from '../engine/game';
import type { GameEvent, GameState, Phase } from '../engine/types';
import { Backdrop, Ground, useSceneFill } from '../ui/Backdrop';
import { CoinArt, Pip } from '../ui/Pip';
import { SCENES, WALLS_PER_SCENE } from '../ui/theme';

export interface Hud {
  phase: Phase; score: number; coins: number; mult: number; streak: number; bestStreak: number;
  charge: number; shield: boolean; walls: number; closeCalls: number; revives: number;
}
export const EMPTY_HUD: Hud = {
  phase: 'ready', score: 0, coins: 0, mult: 1, streak: 0, bestStreak: 0, charge: 0, shield: false, walls: 0, closeCalls: 0, revives: 0,
};
export interface GameHandle { pause(): void; resume(): void; revive(): void; restart(): void }

function toHud(s: GameState): Hud {
  'worklet';
  return {
    phase: s.phase, score: s.score, coins: s.coinCount, mult: multiplier(s), streak: s.streak, bestStreak: s.bestStreak,
    charge: s.charge, shield: s.shield, walls: s.wallsPassed, closeCalls: s.closeCalls, revives: s.revivesUsed,
  };
}
const newSeed = () => Math.floor(Math.random() * 0x7fffffff);
const SPARKS = 9;

/**
 * Draws and runs the game. The rules and every moving part run on the UI thread, so play stays
 * smooth while React is busy; React hears about it only when something happens (onEvents).
 */
export const GameView = forwardRef<GameHandle, {
  mode: 'endless' | 'tutorial'; skin: number; calm: boolean; onEvents: (events: GameEvent[], hud: Hud) => void;
}>(function GameView({ mode, skin, calm, onEvents }, ref) {
  const { width, height } = useWindowDimensions();
  const groundY = Math.round(height * 0.74);
  const scale = Math.min(width / 360, groundY / 330);
  const viewWidth = width / scale;

  const initial = useMemo(() => createGame(newSeed(), viewWidth, mode), []); // eslint-disable-line react-hooks/exhaustive-deps
  const game = useSharedValue<GameState>(initial);
  const frame = useSharedValue(0);
  const scene = useSharedValue(0);
  const squash = useSharedValue(0);
  const shake = useSharedValue(0);
  const spark = useSharedValue({ x: 0, y: 0, kind: 0 });
  const sparkT = useSharedValue(1);
  const scroll = useDerivedValue(() => { void frame.value; return game.value.distance * scale; });

  useEffect(() => {
    scheduleOnUI(() => { 'worklet'; game.value.viewWidth = viewWidth; });
  }, [viewWidth, game]);

  useFrameCallback(({ timeSincePreviousFrame }) => {
    'worklet';
    const s = game.value;
    if (s.phase !== 'playing') return;
    const events = advance(s, (timeSincePreviousFrame ?? 16) / 1000);
    frame.value += 1;
    if (events.length === 0) return;
    for (const e of events) {
      if (e === 'jump') squash.value = withSequence(withTiming(1, { duration: 70 }), withSpring(0, { damping: 20, stiffness: 260 }));
      if (e === 'land') squash.value = withSequence(withTiming(-1, { duration: 60 }), withSpring(0, { damping: 20, stiffness: 300 }));
      if (e === 'pass') {
        const next = Math.floor(s.wallsPassed / WALLS_PER_SCENE) % SCENES.length;
        if (Math.round(scene.value) !== next) scene.value = withTiming(next, { duration: calm ? 0 : 2600 });
      }
      if (calm) continue;
      if (e === 'coin' || e === 'shieldBreak' || e === 'died' || e === 'closeCall') {
        spark.value = { x: WORLD.playerX + WORLD.playerSize / 2, y: s.y + WORLD.playerSize / 2, kind: e === 'coin' ? 0 : e === 'closeCall' ? 1 : 2 };
        sparkT.value = 0;
        sparkT.value = withTiming(1, { duration: e === 'coin' ? 420 : 620, easing: Easing.out(Easing.cubic) });
      }
      if (e === 'died' || e === 'shieldBreak' || e === 'bump') {
        shake.value = withSequence(withTiming(1, { duration: 40 }), withTiming(-0.8, { duration: 60 }), withTiming(0.5, { duration: 60 }), withTiming(0, { duration: 80 }));
      }
    }
    scheduleOnRN(onEvents, events, toHud(s));
  });

  useImperativeHandle(ref, () => ({
    pause: () => scheduleOnUI(() => {
      'worklet';
      if (game.value.phase !== 'playing') return;
      pause(game.value);
      scheduleOnRN(onEvents, [], toHud(game.value));
    }),
    resume: () => scheduleOnUI(() => { 'worklet'; resume(game.value); scheduleOnRN(onEvents, [], toHud(game.value)); }),
    revive: () => scheduleOnUI(() => { 'worklet'; revive(game.value); frame.value += 1; scheduleOnRN(onEvents, [], toHud(game.value)); }),
    restart: () => {
      const seed = newSeed();
      scheduleOnUI(() => {
        'worklet';
        game.value = createGame(seed, viewWidth, mode);
        scene.value = withTiming(0, { duration: 300 });
        frame.value += 1;
        scheduleOnRN(onEvents, [], toHud(game.value));
      });
    },
  }), [game, frame, scene, viewWidth, mode, onEvents]);

  const down = useCallback(() => scheduleOnUI(() => {
    'worklet';
    const starting = game.value.phase === 'ready';
    press(game.value);
    if (starting) scheduleOnRN(onEvents, [], toHud(game.value));
  }), [game, onEvents]);
  const up = useCallback(() => scheduleOnUI(() => { 'worklet'; release(game.value); }), [game]);

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value * 9 }, { translateY: shake.value * -5 }] }));
  const size = WORLD.playerSize * scale * 1.12; // drawn a touch bigger than its hitbox, so grazes are forgiving
  const inset = (size - WORLD.playerSize * scale) / 2;
  const player = useAnimatedStyle(() => {
    void frame.value;
    const s = game.value;
    return {
      opacity: s.invulnerable > 0 && Math.floor(s.invulnerable * 12) % 2 === 1 ? 0.45 : 1,
      transform: [
        { translateY: -s.y * scale },
        { rotate: `${s.onGround ? 0 : Math.max(-14, Math.min(14, -s.vy / 45))}deg` },
        { scaleX: 1 - squash.value * 0.16 },
        { scaleY: 1 + squash.value * 0.18 },
      ],
    };
  });
  const shadow = useAnimatedStyle(() => {
    void frame.value;
    const k = 1 - Math.min(0.6, game.value.y / 220);
    return { opacity: 0.35 * k, transform: [{ scaleX: k }] };
  });
  const shieldStyle = useAnimatedStyle(() => { void frame.value; return { opacity: game.value.shield ? 1 : 0 }; });

  return (
    <View style={StyleSheet.absoluteFill} accessible accessibilityRole="button" accessibilityLabel="Game. Tap to hop, hold to jump higher."
      onStartShouldSetResponder={() => true} onResponderGrant={down} onResponderRelease={up} onResponderTerminate={up}>
      <Animated.View style={[StyleSheet.absoluteFill, shakeStyle]} pointerEvents="none">
        <Backdrop scene={scene} scroll={scroll} width={width} height={height} groundY={groundY} />
        {Array.from({ length: WALL_SLOTS }, (_, i) => (
          <WallView key={i} slot={i} game={game} frame={frame} scene={scene} scale={scale} groundY={groundY} />
        ))}
        {Array.from({ length: COIN_SLOTS }, (_, i) => <CoinView key={i} slot={i} game={game} frame={frame} scale={scale} groundY={groundY} />)}
        <Ground scene={scene} scroll={scroll} height={height} groundY={groundY} scale={scale} />
        <Animated.View style={[{ position: 'absolute', left: WORLD.playerX * scale - inset - 3, top: groundY + 1, width: size + 6, height: 6 * scale, borderRadius: 6 * scale, backgroundColor: '#000000' }, shadow]} />
        <Animated.View style={[{ position: 'absolute', left: WORLD.playerX * scale - inset, top: groundY - size * 1.4, width: size, height: size * 1.4, transformOrigin: 'bottom' }, player]}>
          <Animated.View style={[{ position: 'absolute', left: -size * 0.28, top: size * 0.12, width: size * 1.56, height: size * 1.56, borderRadius: size, borderWidth: 3, borderColor: '#FFFFFF', backgroundColor: '#FFFFFF44' }, shieldStyle]} />
          <Pip size={size} skin={skin} />
        </Animated.View>
        {!calm && Array.from({ length: SPARKS }, (_, i) => <Spark key={i} index={i} at={spark} t={sparkT} scale={scale} groundY={groundY} />)}
      </Animated.View>
    </View>
  );
});

interface PieceProps { slot: number; game: SharedValue<GameState>; frame: SharedValue<number>; scale: number; groundY: number }

/**
 * One reusable wall. Pillars are taller than the screen and only ever move, never resize, which
 * keeps layout out of the frame loop. Broken walls fall away.
 */
function WallView({ slot, game, frame, scene, scale, groundY }: PieceProps & { scene: SharedValue<number> }) {
  const w = WORLD.wallWidth * scale;
  const tall = groundY + 60;
  const fill = useSceneFill(scene, 'wall');
  const cap = useSceneFill(scene, 'cap');
  const x = useAnimatedStyle(() => {
    void frame.value;
    const wall = game.value.walls.find((q) => q.slot === slot);
    return { opacity: wall ? (wall.broken ? 0.25 : 1) : 0, transform: [{ translateX: wall ? wall.x * scale : -999 }] };
  });
  const lower = useAnimatedStyle(() => {
    void frame.value;
    const wall = game.value.walls.find((q) => q.slot === slot);
    const h = !wall || wall.gapY <= 0 ? -20 : openingY(game.value, wall);
    return { transform: [{ translateY: groundY - h * scale }] };
  });
  const upper = useAnimatedStyle(() => {
    void frame.value;
    const wall = game.value.walls.find((q) => q.slot === slot);
    const h = wall ? openingY(game.value, wall) + wall.gapHeight : 0;
    return { transform: [{ translateY: groundY - h * scale - tall }] };
  });
  const capHeight = 9 * scale;
  const lip = 4 * scale;
  const capStyle = { position: 'absolute' as const, left: -lip, right: -lip, height: capHeight, borderRadius: 4 * scale };
  const band = { position: 'absolute' as const, left: 0, right: 0, height: 5 * scale, backgroundColor: '#FFFFFF', opacity: 0.1 };
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: w }, x]}>
      <Animated.View style={[{ position: 'absolute', top: 0, width: w, height: tall }, fill, lower]}>
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: w * 0.24, backgroundColor: '#FFFFFF', opacity: 0.1 }} />
        <View style={[band, { top: 26 * scale }]} />
        <View style={[band, { top: 52 * scale }]} />
        <Animated.View style={[capStyle, { top: 0 }, cap]} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', top: 0, width: w, height: tall }, fill, upper]}>
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: w * 0.24, backgroundColor: '#FFFFFF', opacity: 0.1 }} />
        <View style={[band, { bottom: 26 * scale }]} />
        <View style={[band, { bottom: 52 * scale }]} />
        <Animated.View style={[capStyle, { bottom: 0 }, cap]} />
      </Animated.View>
    </Animated.View>
  );
}

function CoinView({ slot, game, frame, scale, groundY }: PieceProps) {
  const size = WORLD.coinSize * scale;
  const style = useAnimatedStyle(() => {
    void frame.value;
    const c = game.value.coins.find((q) => q.slot === slot && !q.taken);
    return {
      opacity: c ? 1 : 0,
      transform: [
        { translateX: c ? c.x * scale : -99 },
        { translateY: groundY - (c ? c.y : 0) * scale - size },
        { scaleX: 0.72 + 0.28 * Math.abs(Math.cos(game.value.time * 3 + slot)) },
      ],
    };
  });
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, style]}><CoinArt size={size} /></Animated.View>;
}

const SPARK_COLORS = ['#FFD23F', '#FFFFFF', '#FF6B4A'];
function Spark({ index, at, t, scale, groundY }: {
  index: number; at: SharedValue<{ x: number; y: number; kind: number }>; t: SharedValue<number>; scale: number; groundY: number;
}) {
  const angle = (index / SPARKS) * Math.PI * 2 + 0.3;
  const size = (index % 3 === 0 ? 9 : 6) * scale;
  const style = useAnimatedStyle(() => {
    const reach = (at.value.kind === 2 ? 70 : 38) * t.value * (index % 2 ? 1 : 0.7);
    return {
      opacity: t.value >= 1 ? 0 : 1 - t.value,
      backgroundColor: interpolateColor(at.value.kind, [0, 1, 2], SPARK_COLORS),
      transform: [
        { translateX: (at.value.x + Math.cos(angle) * reach) * scale - size / 2 },
        { translateY: groundY - (at.value.y + Math.sin(angle) * reach) * scale - size / 2 },
        { rotate: `${t.value * 200}deg` },
      ],
    };
  });
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size, borderRadius: size / 4 }, style]} />;
}
