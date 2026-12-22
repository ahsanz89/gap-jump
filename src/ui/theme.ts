import { StyleSheet } from 'react-native';

/** Interface colours. The scene behind has its own palettes, below. */
export const C = {
  ink: '#2A1033', inkSoft: '#6B4C72', paper: '#FFF7E8', paperDim: '#F3E3CB', line: '#E3CDB0',
  gold: '#FFD23F', goldEdge: '#D98E12', coral: '#FF6B4A', coralEdge: '#B8391F', mint: '#2FB58A', white: '#FFFFFF',
};
export const F = { display: 'BowlbyOne_400Regular', body: 'Figtree_600SemiBold', bold: 'Figtree_800ExtraBold' };
export const SPACE = { xs: 4, s: 8, m: 14, l: 22, xl: 34 };

/** Times of day. The run moves to the next one every WALLS_PER_SCENE walls. */
export const WALLS_PER_SCENE = 12;
export const SCENES = [
  { name: 'Dawn', sky: ['#FF8F6B', '#FFE3A8'], sun: '#FFF3CF', far: '#F58A66', near: '#CF4E5C', ground: '#6A2549', wall: '#3E1539', cap: '#FFE9C7' },
  { name: 'Noon', sky: ['#3FBCE6', '#DDF7EA'], sun: '#FFFFFF', far: '#7FD6B8', near: '#35A48E', ground: '#155A60', wall: '#0D3A48', cap: '#FFF6D9' },
  { name: 'Dusk', sky: ['#7650CF', '#FFA6A6'], sun: '#FFD9A0', far: '#B862B6', near: '#7E3A97', ground: '#401C66', wall: '#270F48', cap: '#FFE0C4' },
  { name: 'Night', sky: ['#2B3FA0', '#94B6F2'], sun: '#F4F6FF', far: '#4C6CC4', near: '#2F479B', ground: '#141F58', wall: '#0A1240', cap: '#DCE7FF' },
] as const;
export const SCENE_INDEX = SCENES.map((_, i) => i);

export const text = StyleSheet.create({
  title: { fontFamily: F.display, fontSize: 30, color: C.ink },
  body: { fontFamily: F.body, fontSize: 16, lineHeight: 23, color: C.inkSoft },
  strong: { fontFamily: F.bold, fontSize: 16, color: C.ink },
});
