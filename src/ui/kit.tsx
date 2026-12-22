import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useApp } from '../state/AppState';
import { C, F, text } from './theme';

const ICONS = {
  pause: 'M7 4h4v16H7z M14 4h4v16h-4z',
  back: 'M15 4 L7 12 L15 20',
  gear: 'M4 7h10 M18 7h2 M4 17h2 M10 17h10 M16 4.5v5 M8 14.5v5',
  play: 'M7 4 L20 12 L7 20 Z',
  check: 'M4 12 L10 18 L20 6',
};
export type IconName = keyof typeof ICONS;
export function Icon({ name, size = 24, color = C.ink }: { name: IconName; size?: number; color?: string }) {
  const solid = name === 'pause' || name === 'play';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={ICONS[name]} fill={solid ? color : 'none'} stroke={color} strokeWidth={solid ? 1.5 : 3.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const KINDS = {
  primary: { face: C.gold, edge: C.goldEdge, label: C.ink },
  action: { face: C.coral, edge: C.coralEdge, label: C.ink },
  /** For use on a card, where plain would blend in. */
  soft: { face: C.paperDim, edge: '#CDB28E', label: C.ink },
  plain: { face: C.paper, edge: '#D3B692', label: C.ink },
};

/** Chunky button that physically presses down onto its edge. */
export function Button({ label, detail, onPress, kind = 'plain', big, disabled, style }: {
  label: string; detail?: string; onPress: () => void; kind?: keyof typeof KINDS; big?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { play, tapHaptic } = useApp();
  const k = KINDS[kind];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={detail ? `${label}, ${detail}` : label} accessibilityState={{ disabled: !!disabled }}
      disabled={disabled} onPressIn={tapHaptic} onPress={() => { play('tap'); onPress(); }} style={[{ opacity: disabled ? 0.5 : 1 }, style]}>
      {({ pressed }) => (
        <View style={{ paddingBottom: 6, borderRadius: 20, backgroundColor: k.edge, transform: [{ translateY: pressed ? 4 : 0 }], ...(pressed && { paddingBottom: 2, marginBottom: 4 }) }}>
          <View style={[s.face, { backgroundColor: k.face, minHeight: big ? 72 : 54 }]}>
            <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: F.display, fontSize: big ? 28 : 18, color: k.label }}>{label}</Text>
            {detail ? <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: F.bold, fontSize: 13, color: k.label }}>{detail}</Text> : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { play, tapHaptic } = useApp();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPressIn={tapHaptic} onPress={() => { play('tap'); onPress(); }}
      style={({ pressed }) => [s.icon, pressed && { transform: [{ scale: 0.92 }] }]}>
      <Icon name={icon} />
    </Pressable>
  );
}

export const Card = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;

export function Bar({ value, target, color, track }: { value: number; target: number; color?: string; track?: string }) {
  const done = value >= target;
  return (
    <View style={[s.track, track ? { backgroundColor: track } : null]}>
      <View style={{ width: `${Math.min(100, (value / target) * 100)}%`, height: '100%', borderRadius: 5, backgroundColor: color ?? (done ? C.mint : C.coral) }} />
    </View>
  );
}

export function Toggle({ label, detail, value, onChange }: { label: string; detail: string; value: boolean; onChange: (v: boolean) => void }) {
  const { play, tapHaptic } = useApp();
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} style={s.row}
      onPress={() => { tapHaptic(); play('tap'); onChange(!value); }}>
      <View style={{ flex: 1 }}>
        <Text style={text.strong}>{label}</Text>
        <Text style={[text.body, { fontSize: 14, lineHeight: 19 }]}>{detail}</Text>
      </View>
      <View style={[s.switch, { backgroundColor: value ? C.mint : '#BDA68C', alignItems: value ? 'flex-end' : 'flex-start' }]}>
        <View style={s.knob}>{value ? <Icon name="check" size={14} color={C.mint} /> : null}</View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  face: { borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  icon: { width: 48, height: 48, borderRadius: 16, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: C.paper, borderRadius: 26, padding: 20 },
  track: { height: 10, borderRadius: 5, backgroundColor: C.paperDim, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 8 },
  switch: { width: 56, height: 32, borderRadius: 16, padding: 4, justifyContent: 'center' },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
});
