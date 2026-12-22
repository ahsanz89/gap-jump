/**
 * The levels. Each song is a tune old enough to be free for anyone to use. A wall stands every
 * `beatsPerWall` beats, and the height of its opening is the pitch of the note played there.
 */
export interface Song {
  id: string;
  name: string;
  origin: string;
  /** Seconds per beat at normal speed. Every song works out to one wall per 1.2 seconds. */
  beat: number;
  beatsPerWall: number;
  /** [midi pitch, length in beats] */
  notes: [number, number][];
  /** One chord per wall, used by the sound script. */
  chords: string;
  /** Total stars needed to unlock it. */
  stars: number;
}

const line = (pitches: number[], lengths: number[]): [number, number][] => pitches.map((p, i) => [p, lengths[i]]);
const EVEN = [1, 1, 1, 1, 1, 1, 2];
const twinkleA = [...line([60, 60, 67, 67, 69, 69, 67], EVEN), ...line([65, 65, 64, 64, 62, 62, 60], EVEN)];
const twinkleB = line([67, 67, 65, 65, 64, 64, 62], EVEN);
const odeStart = line([64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64], Array(12).fill(1));
const odeHalf = line([64, 62, 62], [1.5, 0.5, 2]);
const odeEnd = line([62, 60, 60], [1.5, 0.5, 2]);
const jingle = [
  ...line([64, 64, 64, 64, 64, 64, 64, 67, 60, 62, 64], [1, 1, 2, 1, 1, 2, 1, 1, 1.5, 0.5, 4]),
  ...line([65, 65, 65, 65, 65, 64, 64, 64, 64], [1, 1, 1.5, 0.5, 1, 1, 1, 0.5, 0.5]),
];
const row = [
  ...line([60, 60, 60, 62, 64, 64, 62, 64, 65, 67], [3, 3, 2, 1, 3, 2, 1, 2, 1, 6]),
  ...line([72, 72, 72, 67, 67, 67, 64, 64, 64, 60, 60, 60], Array(12).fill(1)),
  ...line([67, 65, 64, 62, 60], [2, 1, 2, 1, 6]),
];

export const SONGS: Song[] = [
  { id: 'twinkle', name: 'Twinkle, Twinkle', origin: 'French melody, 1700s', beat: 0.6, beatsPerWall: 2, stars: 0,
    notes: [...twinkleA, ...twinkleB, ...twinkleB, ...twinkleA], chords: 'CCFCFCGCCFCGCFCGCCFCFCGC' },
  { id: 'jacques', name: 'Frère Jacques', origin: 'French round, 1700s', beat: 0.6, beatsPerWall: 2, stars: 1,
    notes: [
      ...line([60, 62, 64, 60, 60, 62, 64, 60], Array(8).fill(1)), ...line([64, 65, 67, 64, 65, 67], [1, 1, 2, 1, 1, 2]),
      ...line([67, 69, 67, 65, 64, 60, 67, 69, 67, 65, 64, 60], [0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 1, 1]),
      ...line([60, 55, 60, 60, 55, 60], [1, 1, 2, 1, 1, 2]),
    ], chords: 'CCCCCCCCCCCCGCGC' },
  { id: 'row', name: 'Row, Row, Row Your Boat', origin: 'American round, 1852', beat: 0.2, beatsPerWall: 6, stars: 3,
    notes: [...row, ...row], chords: 'CCCCCCGCCCCCCCGC' },
  { id: 'ode', name: 'Ode to Joy', origin: 'Beethoven, 1824', beat: 0.6, beatsPerWall: 2, stars: 5,
    notes: [
      ...odeStart, ...odeHalf, ...odeStart, ...odeEnd,
      ...line([62, 62, 64, 60, 62, 64, 65, 64, 60, 62, 64, 65, 64, 62, 60, 62, 55], [1, 1, 1, 1, 1, 0.5, 0.5, 1, 1, 1, 0.5, 0.5, 1, 1, 1, 1, 2]),
      ...odeStart, ...odeEnd,
    ], chords: 'CCGGCCGGCCGGCCGCGCGCGCCGCCGGCCGC' },
  { id: 'jingle', name: 'Jingle Bells', origin: 'J. L. Pierpont, 1857', beat: 0.6, beatsPerWall: 2, stars: 8,
    notes: [...jingle, ...line([64, 62, 62, 64, 62, 67], [1, 1, 1, 1, 2, 2]), ...jingle, ...line([67, 67, 65, 62, 60], [1, 1, 1, 1, 4])],
    chords: 'CCCCCCCCFFCCGGGGCCCCCCCCFFCCGGCC' },
];

/** Pitch sounding when each wall is reached. */
export const wallPitches = (song: Song): number[] => {
  const total = song.notes.reduce((n, [, b]) => n + b, 0);
  return Array.from({ length: Math.round(total / song.beatsPerWall) }, (_, i) => {
    let at = 0;
    for (const [pitch, beats] of song.notes) {
      at += beats;
      if (at > i * song.beatsPerWall + 1e-6) return pitch;
    }
    return song.notes[0][0];
  });
};

const LETTER = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const STEP_OF = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
/** One colour per note name, as on classroom bells. The letter is always shown too. */
const COLORS = ['#FF5A4A', '#FF9A3C', '#FFD23F', '#6FD06B', '#35C3C1', '#7C8CFF', '#F07BD0'];
export const noteName = (midi: number) => LETTER[midi % 12];
export const noteColor = (midi: number) => COLORS[STEP_OF[midi % 12]];
/** Staff position, so equal steps up the scale are equal steps up the screen. */
const staff = (midi: number) => Math.floor(midi / 12) * 7 + STEP_OF[midi % 12];

/** Everything the engine needs, worked out once: pitches and 0–1 heights. */
export const COURSES = SONGS.map((song) => {
  const pitches = wallPitches(song);
  const steps = pitches.map(staff);
  const lo = Math.min(...steps);
  const hi = Math.max(...steps);
  return { pitches, heights: steps.map((p) => (p - lo) / (hi - lo)) };
});
