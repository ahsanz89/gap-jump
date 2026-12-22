import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, interpolateColor, useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { WALL_SLOTS, WORLD, verseRate } from '../engine/config';
import { advance, createGame, multiplier, openingY, pause, press, release, resume, revive, trackTime, verseSlots } from '../engine/game';
import { noteColor, noteName } from '../engine/songs';
import type { GameEvent, GameState, Phase } from '../engine/types';
import { Bop } from '../ui/Art';
import { Backdrop, Ground, useSceneFill } from '../ui/Backdrop';
import { C, F, SCENES } from '../ui/theme';

export interface Hud {
  phase: Phase; score: number; pickups: number; mult: number; bestClean: number; band: number; stars: number; notes: number;
  walls: number; closeCalls: number; revives: number; verse: number;
  /** 0–1 through the current verse. */
  progress: number;
  /** Where the music should be, in seconds, and how fast it should play. */
  track: number; rate: number;
  /** Pitch shown by each reusable wall. */
  pitches: number[];
}
export const EMPTY_HUD: Hud = {
  phase: 'ready', score: 0, pickups: 0, mult: 1, bestClean: 0, band: 3, stars: 0, notes: 0, walls: 0, closeCalls: 0, revives: 0, verse: 0,
  progress: 0, track: -1, rate: 1, pitches: [],
};
export interface GameHandle { pause(): void; resume(): void; revive(): void; restart(): void }

function toHud(s: GameState): Hud {
  'worklet';
  const pitches: number[] = [];
  for (let i = 0; i < WALL_SLOTS; i++) pitches.push(60);
  for (const w of s.walls) pitches[w.slot] = w.midi;
  const track = trackTime(s);
  return {
    phase: s.phase, score: s.score, pickups: s.pickups, mult: multiplier(s), bestClean: s.bestClean, band: s.band, stars: s.stars, notes: s.notesPlayed,
    walls: s.wallsPassed, closeCalls: s.closeCalls, revives: s.revivesUsed, verse: s.verse,
    progress: Math.max(0, Math.min(1, track / ((verseSlots(s.song) - WORLD.restSlots) * WORLD.interval))),
    track, rate: verseRate(s.verse, s.easy), pitches,
  };
}
const newSeed = () => Math.floor(Math.random() * 0x7fffffff);
const SPARKS = 9;

/**
 * Draws and runs the game. The rules and every moving part run on the UI thread, so play stays
 * smooth while React is busy; React hears about it only when something happens (onEvents).
 */
export const GameView = forwardRef<GameHandle, {
  mode: 'song' | 'tutorial'; song?: number; easy?: boolean; skin: number; calm: boolean; onEvents: (events: GameEvent[], hud: Hud) => void;
}>(function GameView({ mode, song = 0, easy = false, skin, calm, onEvents }, ref) {
  const { width, height } = useWindowDimensions();
  const groundY = Math.round(height * 0.74);
  const scale = Math.min(width / 360, groundY / 330);
  const viewWidth = width / scale;

  const initial = useMemo(() => createGame({ seed: newSeed(), viewWidth, mode, song, easy }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [pitches, setPitches] = useState(() => { const p = Array(WALL_SLOTS).fill(60); initial.walls.forEach((w) => { p[w.slot] = w.midi; }); return p; });
  const game = useSharedValue<GameState>(initial);
  const frame = useSharedValue(0);
  const scene = useSharedValue(0);
  const squash = useSharedValue(0);
  const shake = useSharedValue(0);
  const spark = useSharedValue({ x: 0, y: 0, kind: 0 });
  const sparkT = useSharedValue(1);
  const pulse = useSharedValue(0);
  const scroll = useDerivedValue(() => { void frame.value; return game.value.distance * scale; });

  const report = useCallback((events: GameEvent[], hud: Hud) => {
    if (events.length === 0 || events.includes('spawn')) setPitches(hud.pitches);
    onEvents(events, hud);
  }, [onEvents]);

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
      if (e === 'verseEnd') scene.value = withTiming(s.verse % SCENES.length, { duration: calm ? 0 : 2200 });
      if (e === 'note') pulse.value = withSequence(withTiming(1, { duration: 60 }), withTiming(0, { duration: 420 }));
      if (calm) continue;
      if (e === 'pickup' || e === 'bump' || e === 'star') {
        spark.value = { x: WORLD.playerX + WORLD.playerSize / 2, y: s.y + WORLD.playerSize / 2, kind: e === 'pickup' ? 0 : e === 'star' ? 1 : 2 };
        sparkT.value = 0;
        sparkT.value = withTiming(1, { duration: e === 'pickup' ? 420 : 700, easing: Easing.out(Easing.cubic) });
      }
      if (e === 'bump') {
        shake.value = withSequence(withTiming(1, { duration: 40 }), withTiming(-0.8, { duration: 60 }), withTiming(0.5, { duration: 60 }), withTiming(0, { duration: 80 }));
      }
    }
    scheduleOnRN(report, events, toHud(s));
  });

  useImperativeHandle(ref, () => ({
    pause: () => scheduleOnUI(() => {
      'worklet';
      if (game.value.phase !== 'playing') return;
      pause(game.value);
      scheduleOnRN(report, [], toHud(game.value));
    }),
    resume: () => scheduleOnUI(() => { 'worklet'; resume(game.value); scheduleOnRN(report, [], toHud(game.value)); }),
    revive: () => scheduleOnUI(() => { 'worklet'; revive(game.value); frame.value += 1; scheduleOnRN(report, [], toHud(game.value)); }),
    restart: () => {
      const seed = newSeed();
      scheduleOnUI(() => {
        'worklet';
        game.value = createGame({ seed, viewWidth, mode, song, easy });
        scene.value = withTiming(0, { duration: 300 });
        frame.value += 1;
        scheduleOnRN(report, [], toHud(game.value));
      });
    },
  }), [game, frame, scene, viewWidth, mode, song, easy, report]);

  const down = useCallback(() => scheduleOnUI(() => {
    'worklet';
    const starting = game.value.phase === 'ready';
    press(game.value);
    if (starting) scheduleOnRN(report, [], toHud(game.value));
  }), [game, report]);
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

  return (
    <View style={StyleSheet.absoluteFill} accessible accessibilityRole="button" accessibilityLabel="Game. Tap to hop, hold to jump higher."
      onStartShouldSetResponder={() => true} onResponderGrant={down} onResponderRelease={up} onResponderTerminate={up}>
      <Animated.View style={[StyleSheet.absoluteFill, shakeStyle]} pointerEvents="none">
        <Backdrop scene={scene} scroll={scroll} width={width} height={height} groundY={groundY} />
        <Stave scale={scale} groundY={groundY} pulse={pulse} />
        {pitches.map((midi, i) => <WallView key={i} slot={i} midi={midi} game={game} frame={frame} scene={scene} scale={scale} groundY={groundY} />)}
        <Ground scene={scene} scroll={scroll} height={height} groundY={groundY} scale={scale} />
        <Animated.View style={[{ position: 'absolute', left: WORLD.playerX * scale - inset - 3, top: groundY + 1, width: size + 6, height: 6 * scale, borderRadius: 6 * scale, backgroundColor: '#000000' }, shadow]} />
        <Animated.View style={[{ position: 'absolute', left: WORLD.playerX * scale - inset, top: groundY - size * 1.4, width: size, height: size * 1.4, transformOrigin: 'bottom' }, player]}>
          <Bop size={size} skin={skin} />
        </Animated.View>
        {!calm && Array.from({ length: SPARKS }, (_, i) => <Spark key={i} index={i} at={spark} t={sparkT} scale={scale} groundY={groundY} />)}
      </Animated.View>
    </View>
  );
});

/** Five music lines across the sky. They shimmer each time a note is played. */
function Stave({ scale, groundY, pulse }: { scale: number; groundY: number; pulse: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: 0.34 + pulse.value * 0.5 }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      {[46, 74, 102, 130, 158].map((h) => (
        <View key={h} style={{ position: 'absolute', left: 0, right: 0, top: groundY - h * scale, height: 2 * scale, backgroundColor: C.paper }} />
      ))}
    </Animated.View>
  );
}

/**
 * One reusable wall and its note. Pillars are taller than the screen and only ever move, never
 * resize, which keeps layout out of the frame loop. The rims and bubble carry the note's colour.
 */
function WallView({ slot, midi, game, frame, scene, scale, groundY }: {
  slot: number; midi: number; game: SharedValue<GameState>; frame: SharedValue<number>; scene: SharedValue<number>; scale: number; groundY: number;
}) {
  const w = WORLD.wallWidth * scale;
  const tall = groundY + 60;
  const fill = useSceneFill(scene, 'wall');
  const color = noteColor(midi);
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
  const bubble = WORLD.noteSize * scale;
  const note = useAnimatedStyle(() => {
    void frame.value;
    const s = game.value;
    const wall = s.walls.find((q) => q.slot === slot);
    if (!wall || wall.noteY < 0) return { opacity: 0, transform: [{ translateY: 0 }, { scale: 1 }] };
    const bob = Math.sin(s.time * 5 + slot) * 1.5;
    return { opacity: wall.taken ? 0 : 1, transform: [{ translateY: groundY - (wall.noteY + bob) * scale - bubble }, { scale: 1 }] };
  });
  const lip = 4 * scale;
  const rim = { position: 'absolute' as const, left: -lip, right: -lip, height: 10 * scale, borderRadius: 4 * scale, backgroundColor: color, borderWidth: 2 * scale, borderColor: C.paper };
  const band = { position: 'absolute' as const, left: 0, right: 0, height: 5 * scale, backgroundColor: '#FFFFFF', opacity: 0.1 };
  const shine = { position: 'absolute' as const, left: 0, top: 0, bottom: 0, width: w * 0.24, backgroundColor: '#FFFFFF', opacity: 0.1 };
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: w }, x]}>
      <Animated.View style={[{ position: 'absolute', top: 0, width: w, height: tall }, fill, lower]}>
        <View style={shine} /><View style={[band, { top: 26 * scale }]} /><View style={[band, { top: 52 * scale }]} /><View style={[rim, { top: 0 }]} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', top: 0, width: w, height: tall }, fill, upper]}>
        <View style={shine} /><View style={[band, { bottom: 26 * scale }]} /><View style={[band, { bottom: 52 * scale }]} /><View style={[rim, { bottom: 0 }]} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', top: 0, left: (w - bubble) / 2, width: bubble, height: bubble, borderRadius: bubble, backgroundColor: color, borderWidth: 2.5 * scale, borderColor: C.paper, alignItems: 'center', justifyContent: 'center' }, note]}>
        <Text allowFontScaling={false} style={{ fontFamily: F.display, fontSize: 12 * scale, lineHeight: 16 * scale, color: C.ink }}>{noteName(midi)}</Text>
      </Animated.View>
    </Animated.View>
  );
}

const SPARK_COLORS = ['#FFF7E8', '#FFD23F', '#FF6B4A'];
function Spark({ index, at, t, scale, groundY }: {
  index: number; at: SharedValue<{ x: number; y: number; kind: number }>; t: SharedValue<number>; scale: number; groundY: number;
}) {
  const angle = (index / SPARKS) * Math.PI * 2 + 0.3;
  const size = (index % 3 === 0 ? 9 : 6) * scale;
  const style = useAnimatedStyle(() => {
    const reach = 18 + (at.value.kind === 0 ? 30 : 60) * t.value * (index % 2 ? 1 : 0.7);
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
