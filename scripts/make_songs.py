"""Renders each song in src/engine/songs.ts as three mixes: tune alone, plus bass and chords, plus
drums. The game plays all three together and lets only one be heard, so losing a musician changes
the music without a gap. Needs numpy, ffmpeg and Node 22.18+. Run: python3 scripts/make_songs.py"""
import json, os, subprocess, wave
import numpy as np
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'assets', 'songs')
os.makedirs(OUT, exist_ok=True)
songs = json.loads(subprocess.check_output(['node', '--no-warnings', '--input-type=module', '-e',
    "import('./src/engine/songs.ts').then(m => console.log(JSON.stringify(m.SONGS)))"], cwd=ROOT))
R = 32000
rng = np.random.default_rng(3)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def pluck(freq, secs, partials, decay):
    t = np.arange(int(R * secs)) / R
    out = sum(g * np.sin(2 * np.pi * freq * k * t) * np.exp(-decay * (1 + .5 * k) * t) for k, g in partials)
    out *= np.minimum(1, t / .004) * np.minimum(1, (secs - t) / .03)
    return out
bell = lambda m, s: pluck(hz(m), max(.35, s + .25), [(1, 1), (2, .35), (4, .22), (6, .06)], 2.3)
bass = lambda m, s: pluck(hz(m), s, [(1, 1), (2, .5), (3, .2)], 2.2)
soft = lambda m, s: pluck(hz(m), s, [(1, 1), (2, .25), (3, .1)], 2.8)
def noise(secs, decay): return rng.uniform(-1, 1, int(R * secs)) * np.exp(-decay * np.arange(int(R * secs)) / R)
def kick():
    t = np.arange(int(R * .22)) / R
    return np.sin(2 * np.pi * (48 * t + 5 * (1 - np.exp(-28 * t)))) * np.exp(-14 * t)
hat = np.diff(noise(.05, 80), prepend=0)
snare = noise(.13, 30) * .7 + pluck(185, .13, [(1, 1)], 20) * .5
CHORD = {'C': (36, (60, 64, 67)), 'F': (41, (60, 65, 69)), 'G': (43, (59, 62, 67))}

for song in songs:
    beat, per = song['beat'], song['beatsPerWall']
    step = beat * per
    n = int(R * (len(song['chords']) * step + .9))
    tune, band, drums = np.zeros(n), np.zeros(n), np.zeros(n)
    def add(track, at, d, g):
        k = int(at * R); d = d[:max(0, n - k)]; track[k:k + len(d)] += d * g
    at = 0
    for midi, beats in song['notes']:
        add(tune, at, bell(midi + 12, beats * beat), .5)
        at += beats * beat
    for i, c in enumerate(song['chords']):
        root, notes = CHORD[c]
        t = i * step
        add(band, t, bass(root, step * .55), .5)
        add(band, t + step / 2, bass(root + 7 if c != 'F' else root + 7, step * .4), .34)
        for m in notes: add(band, t + step / 2, soft(m, step * .4), .1)
        add(drums, t, kick(), .75)
        add(drums, t + step / 2, snare, .3)
        for h in range(4): add(drums, t + step * h / 4, hat, .14 if h % 2 else .08)
    for level, mix in enumerate((tune, tune + band, tune + band + drums), 1):
        wav = os.path.join('/tmp', f"{song['id']}-{level}.wav")
        with wave.open(wav, 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(R)
            w.writeframes((np.tanh(mix * .95) * 30000).astype('<i2').tobytes())
        subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'aac', '-b:a', '72k', '-movflags', '+faststart', os.path.join(OUT, f"{song['id']}-{level}.m4a")])
    print(song['id'], round(n / R, 1), 's')
