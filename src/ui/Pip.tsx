import React from 'react';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { SKINS } from '../engine/meta';

/** The hopper. Drawn on a 100-unit square, with room above for each skin's topper. */
export const Pip = React.memo(function Pip({ size, skin }: { size: number; skin: number }) {
  const { body, shade } = SKINS[skin] ?? SKINS[0];
  return (
    <Svg width={size} height={size * 1.4} viewBox="0 -40 100 140">
      <Topper skin={skin} shade={shade} />
      <Rect x={0} y={0} width={100} height={100} rx={27} fill={shade} />
      <Rect x={0} y={0} width={100} height={88} rx={27} fill={body} />
      <Rect x={14} y={9} width={34} height={9} rx={4.5} fill="#FFFFFF" opacity={0.55} />
      <Ellipse cx={48} cy={43} rx={12.5} ry={15} fill="#FFFFFF" />
      <Ellipse cx={80} cy={43} rx={11} ry={15} fill="#FFFFFF" />
      <Ellipse cx={52.5} cy={44} rx={6} ry={8.5} fill="#2A1033" />
      <Ellipse cx={83.5} cy={44} rx={5.5} ry={8.5} fill="#2A1033" />
      <Circle cx={50} cy={40} r={2.2} fill="#FFFFFF" />
      <Circle cx={81.5} cy={40} r={2.2} fill="#FFFFFF" />
      <Path d="M58 64 Q66 72 74 64" stroke="#2A1033" strokeWidth={5} strokeLinecap="round" fill="none" />
      <Ellipse cx={32} cy={62} rx={7} ry={4.5} fill="#FF6B4A" opacity={0.45} />
    </Svg>
  );
});

function Topper({ skin, shade }: { skin: number; shade: string }) {
  switch (skin) {
    case 1: return <Path d="M50 4 V-14 M50 -12 Q30 -34 14 -20 Q28 -4 50 -10 Q70 -36 88 -24 Q74 -4 50 -10" stroke={shade} strokeWidth={6} strokeLinejoin="round" fill="#49C48C" />;
    case 2: return <Path d="M14 6 Q18 -26 52 -26 Q84 -26 86 -4 H112 V6 Z" fill={shade} />;
    case 3: return <Path d="M26 8 Q34 -30 74 -34 Q62 -14 76 8 Z" fill={shade} />;
    case 4: return <Path d="M16 6 L10 -28 L32 -12 L50 -36 L68 -12 L90 -28 L84 6 Z" fill="#FFD23F" stroke="#D98E12" strokeWidth={4} strokeLinejoin="round" />;
    case 5: return <Ellipse cx={50} cy={-20} rx={34} ry={9} fill="none" stroke="#FFD23F" strokeWidth={7} />;
    default: return <Path d="M36 6 Q30 -22 46 -30 Q46 -16 56 -24 Q62 -8 62 6 Z" fill={shade} />;
  }
}

export const CoinArt = React.memo(function CoinArt({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Circle cx={20} cy={20} r={20} fill="#D98E12" />
      <Circle cx={20} cy={18.5} r={17.5} fill="#FFD23F" />
      <Path d="M20 9 L23 16 L30 18.5 L23 21 L20 28 L17 21 L10 18.5 L17 16 Z" fill="#FFF7E8" />
    </Svg>
  );
});
