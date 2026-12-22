import { HOLDS, JUMP_AIRTIME, STEP, WORLD, requiredWindow, speedFor, verseRate } from '../src/engine/config';
import { fall, solveWall } from '../src/engine/fairness';
import { advance, collides, createGame, makeWall, multiplier, pause, press, release, resume, revive, trackTime, verseSlots } from '../src/engine/game';
import { COURSES, SONGS, noteName } from '../src/engine/songs';
import type { GameEvent, GameState, Wall } from '../src/engine/types';

const TICK = STEP * 1.0001;
const empty = (over: Partial<GameState> = {}) => Object.assign(createGame({ seed: 1 }), { walls: [], nextSlot: 1e9, slot: 1e9, phase: 'playing' }, over) as GameState;
const run = (s: GameState, secs: number) => {
  const out: GameEvent[] = [];
  for (let i = 0; i < Math.round(secs * 60); i++) out.push(...advance(s, 1 / 60));
  return out;
};
const wall = (s: GameState, x: number, gapY: number, gapHeight: number, over: Partial<Wall> = {}) => {
  const w: Wall = { id: 1, slot: 0, x, gapY, gapHeight, drift: 0, driftPhase: 0, midi: 60, verse: 0, noteY: -1, taken: false, closest: 999, passed: false, broken: false, ...over };
  s.walls.push(w);
  return w;
};

/** Plays by reading only the next wall on screen. `slop` is random timing error in seconds, each way. */
function playBot(o: { seed: number; song: number; easy?: boolean; slop?: number; view?: number; until: (s: GameState) => boolean }) {
  const s = createGame({ seed: o.seed, song: o.song, easy: o.easy, viewWidth: o.view });
  const all: GameEvent[] = [];
  let r = o.seed * 7 + 1;
  const err = () => { r = (r * 1103515245 + 12345) % 2147483648; return ((r / 2147483648) * 2 - 1) * (o.slop ?? 0); };
  let planned = -1, at = 0, until = -1;
  press(s);
  while (s.phase === 'playing' && !o.until(s)) {
    const w = s.walls.find((q) => q.x + WORLD.wallWidth > WORLD.playerX && !q.passed);
    if (w && w.gapY > 0 && w.id !== planned && w.x < (o.view ?? 360)) {
      const sol = solveWall(w.gapY, w.gapHeight, w.drift, s.speed);
      planned = w.id;
      at = s.time + (w.x - WORLD.playerX - WORLD.playerSize) / s.speed - sol.lead + err();
      until = at + sol.hold;
    }
    if (at > 0 && s.time >= at) { press(s); at = 0; }
    if (s.holding && s.time >= until) release(s);
    all.push(...advance(s, TICK));
  }
  return { s, all };
}

describe('songs', () => {
  it.each(SONGS)('$name fills whole walls, keeps the shared tempo and has a chord for each', (song) => {
    const beats = song.notes.reduce((n, [, b]) => n + b, 0);
    expect(beats % song.beatsPerWall).toBeCloseTo(0);
    expect(song.beat * song.beatsPerWall).toBeCloseTo(WORLD.interval);
    expect(song.chords).toHaveLength(beats / song.beatsPerWall);
  });
  it('reads the tune off the walls: Twinkle starts C G A G F E D C', () => {
    expect(COURSES[0].pitches.slice(0, 8).map(noteName).join(' ')).toBe('C G A G F E D C');
  });
  it('higher notes are higher gaps', () => {
    const { pitches, heights } = COURSES[0];
    expect(heights[pitches.indexOf(69)]).toBe(1);
    expect(heights[pitches.indexOf(60)]).toBe(0);
    expect(heights[pitches.indexOf(67)]).toBeGreaterThan(heights[pitches.indexOf(65)]);
  });
});

describe('fairness', () => {
  it('every wall of every song and verse leaves the promised press window', () => {
    SONGS.forEach((_, song) => [false, true].forEach((easy) => {
      for (let verse = 0; verse < 6; verse++) for (let seed = 1; seed <= 10; seed++) {
        const s = createGame({ seed, song, easy });
        COURSES[song].pitches.forEach((_p, note) => {
          const w = makeWall(s, note, verse, 0);
          expect(solveWall(w.gapY, w.gapHeight, w.drift, speedFor(verseRate(verse, easy))).window).toBeGreaterThanOrEqual(requiredWindow(verse, easy));
        });
      }
    }));
  });
  it('there is always time to land a full jump before the next wall', () => {
    expect(WORLD.interval / verseRate(99, false) - JUMP_AIRTIME).toBeGreaterThan(0.25);
  });
  it('every song can be played for six verses without a single bump, on phones and tablets', () => {
    SONGS.forEach((_, song) => {
      for (let seed = 1; seed <= 20; seed++) {
        const { s, all } = playBot({ seed, song, view: seed % 3 ? 360 : 620, until: (g) => g.verse >= 6 });
        if (all.includes('bump')) throw new Error(`${SONGS[song].name}, seed ${seed}: bump in verse ${s.verse + 1}`);
        expect(s.stars).toBe(3);
      }
    });
  });
  it('is forgiving: three verses with 60 ms of timing error either way', () => {
    let finished = 0;
    for (let seed = 1; seed <= 60; seed++) if (playBot({ seed, song: seed % 5, slop: 0.06, until: (g) => g.verse >= 3 }).s.phase === 'playing') finished++;
    expect(finished).toBeGreaterThanOrEqual(57);
  });
});

describe('music timing', () => {
  it('each wall is centred on the player exactly on its beat, in every verse', () => {
    const s = createGame({ seed: 3 });
    press(s);
    let checked = 0;
    while (s.verse < 3) {
      s.invulnerable = 9;
      const before = trackTime(s);
      advance(s, TICK);
      if (Math.floor(before / WORLD.interval) !== Math.floor(trackTime(s) / WORLD.interval) && trackTime(s) >= 0 && before >= -0.1) {
        const near = Math.min(...s.walls.map((w) => Math.abs(w.x + WORLD.wallWidth / 2 - WORLD.playerX - WORLD.playerSize / 2)));
        if (trackTime(s) < COURSES[0].pitches.length * WORLD.interval - 0.1) { expect(near).toBeLessThan(4); checked++; }
      }
    }
    expect(checked).toBeGreaterThan(60);
  });
  it('announces two count-in beats, then the verse', () => {
    const { all } = playBot({ seed: 1, song: 1, until: (g) => g.verse >= 1 && g.slot % verseSlots(1) > 3 });
    expect(all.filter((e) => ['count', 'verse', 'verseEnd'].includes(e))).toEqual(['count', 'count', 'verse', 'verseEnd', 'count', 'count', 'verse']);
  });
  it('replays identically whatever the frame rate', () => {
    const at = (fps: number) => { const s = createGame({ seed: 42 }); press(s); for (let i = 0; i < fps * 2; i++) advance(s, 1 / fps); return s; };
    expect(Math.abs(at(30).distance - at(120).distance)).toBeLessThan(5);
    expect(createGame({ seed: 42 })).toEqual(createGame({ seed: 42 }));
  });
});

describe('jumping', () => {
  const peak = (hold: number) => {
    const s = empty(); press(s); let top = 0;
    for (let t = 0; t < 0.7; t += STEP) { if (t >= hold) release(s); advance(s, TICK); top = Math.max(top, s.y); }
    return top;
  };
  it('holding longer jumps higher', () => {
    const p = HOLDS.map(peak);
    for (let i = 1; i < p.length; i++) expect(p[i]).toBeGreaterThan(p[i - 1]);
  });
  it('cannot jump again in mid-air, but remembers a press just before landing', () => {
    const s = empty(); press(s); run(s, 0.2); const vy = s.vy; press(s); advance(s, TICK);
    expect(s.vy).toBeLessThan(vy);
    const t = empty({ y: 12, vy: -300, onGround: false }); press(t);
    expect(run(t, 0.15).filter((e) => e === 'jump')).toHaveLength(1);
  });
  it('uses the same arc as the fairness check', () => {
    const s = empty(); press(s); advance(s, TICK);
    expect(s.y).toBeCloseTo(fall(0, WORLD.jumpVelocity, true).y);
  });
  it('the first tap starts the song without jumping', () => {
    const s = createGame({ seed: 1 }); press(s);
    expect(run(s, 0.3)).not.toContain('jump');
  });
});

describe('band, scoring and stars', () => {
  it('only the opening is safe', () => {
    const s = empty(); const w = wall(s, WORLD.playerX, 100, 100);
    expect(collides(s, w)).toBe(true);
    s.y = 110; expect(collides(s, w)).toBe(false);
    s.y = 190; expect(collides(s, w)).toBe(true);
  });
  it('each bump costs one musician, and the run ends when none are left', () => {
    const s = empty();
    for (const left of [2, 1, 0]) {
      s.walls = []; s.invulnerable = 0; wall(s, WORLD.playerX + 40, 100, 100);
      expect(run(s, 0.4).filter((e) => e === 'bump')).toHaveLength(1);
      expect(s.band).toBe(left);
    }
    expect(s.phase).toBe('over');
    expect(run(s, 1)).toEqual([]);
  });
  it('a bumped wall plays no note and scores nothing', () => {
    const s = empty(); wall(s, WORLD.playerX + 40, 100, 100); run(s, 1);
    expect(s).toMatchObject({ score: 0, notesPlayed: 0, clean: 0, wallsPassed: 1 });
  });
  it('clean notes raise the multiplier and bring a musician back', () => {
    const s = empty({ band: 1, clean: WORLD.notesPerMusician - 1 }); wall(s, WORLD.playerX, 0, 200);
    expect(run(s, 0.6)).toContain('bandUp');
    expect(s.band).toBe(2); expect(multiplier(s)).toBe(2); expect(s.score).toBe(20);
  });
  it('a verse with too many bumps earns no star', () => {
    const s = createGame({ seed: 1, easy: true }); press(s);
    while (s.verse < 1) advance(s, 1 / 60);
    expect(s.stars).toBe(0);
  });
  it('easy cannot be lost: a song nobody jumps in still finishes', () => {
    SONGS.forEach((_, song) => {
      const s = createGame({ seed: 1, song, easy: true }); press(s);
      const events = run(s, 400);
      expect(s.phase).toBe('done'); expect(events).not.toContain('died');
    });
  });
});

describe('session lifecycle', () => {
  it('pausing freezes everything', () => {
    const s = createGame({ seed: 2 }); press(s); run(s, 0.3); pause(s);
    const frozen = JSON.stringify(s); run(s, 5);
    expect(JSON.stringify(s)).toBe(frozen);
    resume(s); run(s, 0.1); expect(JSON.stringify(s)).not.toBe(frozen);
  });
  it('a long stall does not skip the player into a wall', () => {
    const s = createGame({ seed: 2 }); press(s); const d = s.distance; advance(s, 30);
    expect(s.distance - d).toBeLessThan(30);
  });
  it('revives once, paused, with part of the band and a clear path', () => {
    const s = empty({ phase: 'over', band: 0 }); wall(s, WORLD.playerX, 100, 100);
    expect(revive(s)).toBe(true); expect(s).toMatchObject({ phase: 'paused', band: 2 });
    resume(s); run(s, 0.4); expect(s.phase).toBe('playing');
    s.phase = 'over'; expect(revive(s)).toBe(false);
  });
  it('the tutorial cannot be failed, and finishes', () => {
    const s = createGame({ seed: 1, mode: 'tutorial' }); press(s);
    expect(run(s, 8)).toContain('bump'); expect(s.phase).toBe('playing');
    let until = 0; const events: GameEvent[] = [];
    for (let i = 0; i < 120 * 60 && s.phase === 'playing'; i++) {
      const w = s.walls.find((q) => !q.passed);
      if (w && w.gapY > 0 && s.onGround) {
        const sol = solveWall(w.gapY, w.gapHeight, 0, s.speed);
        if ((w.x - WORLD.playerX - WORLD.playerSize) / s.speed <= sol.lead) { press(s); until = s.time + sol.hold; }
      }
      if (s.holding && s.time >= until) release(s);
      events.push(...advance(s, TICK));
    }
    expect(s.phase).toBe('done'); expect(events).not.toContain('bump');
  });
});
