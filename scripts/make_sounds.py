"""Synthesises every sound from scratch, so the game ships no third-party audio. Run: python3 scripts/make_sounds.py"""
import math, os, random, struct, wave
R = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds')
random.seed(4)

def write(name, data):
    peak = max(1e-6, max(abs(x) for x in data))
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(R)
        w.writeframes(b''.join(struct.pack('<h', int(x / peak * 29000)) for x in data))

def tone(freq, secs, shape='tri', decay=6.0, attack=0.004, to=None):
    out, phase = [], 0.0
    n = int(R * secs)
    for i in range(n):
        t = i / R
        f = freq if to is None else freq * (to / freq) ** (i / n)
        phase += f / R
        p = phase % 1
        v = {'sin': math.sin(2 * math.pi * p), 'tri': 4 * abs(p - .5) - 1, 'sq': .5 if p < .5 else -.5}[shape]
        out.append(v * min(1, t / attack) * math.exp(-decay * t) * min(1, (n - i) / 80))
    return out

def noise(secs, decay, smooth):
    out, last = [], 0
    for i in range(int(R * secs)):
        last += (random.uniform(-1, 1) - last) * smooth
        out.append(last * math.exp(-decay * i / R))
    return out

def mix(*parts):
    n = max(int(at * R) + len(d) for at, d, _ in parts)
    out = [0.0] * n
    for at, d, g in parts:
        k = int(at * R)
        for i, x in enumerate(d): out[k + i] += x * g
    return out

write('tap', tone(520, .07, 'sin', 40, to=380))
write('jump', tone(260, .16, 'tri', 12, to=620))
write('coin', mix((0, tone(988, .09, 'tri', 14), .8), (.06, tone(1319, .28, 'tri', 12), 1)))
write('pass', tone(440, .1, 'sin', 26, to=520))
write('close', mix((0, noise(.22, 14, .5), .5), (0, tone(700, .2, 'tri', 10, to=1250), .8)))
write('shield', mix(*[(i * .07, tone(f, .4, 'tri', 7), .7) for i, f in enumerate((523, 659, 784, 1047))]))
write('smash', mix((0, noise(.4, 9, .35), 1.2), (0, tone(200, .3, 'tri', 9, to=70), .9)))
write('crash', mix((0, noise(.3, 13, .2), 1), (0, tone(330, .55, 'tri', 5, to=75), 1)))
write('best', mix(*[(t, tone(f, .55, 'tri', 5), .7) for t, f in ((0, 523), (.11, 659), (.22, 784), (.33, 1047), (.33, 659))]))

# 16-bar loop, 112 bpm, G pentatonic: marimba-like lead, round bass, soft shaker. Tails wrap to the start.
beat = 60 / 112
total = int(R * beat * 64)
music = [0.0] * total
def add(at, d, g):
    k = int(at * beat * R)
    for i, x in enumerate(d): music[(k + i) % total] += x * g
note = lambda m: 440 * 2 ** ((m - 69) / 12)
chords = [(43, (67, 71, 74)), (40, (64, 67, 71)), (36, (64, 67, 72)), (38, (66, 69, 74))]
lead = [[79, None, 76, 74, None, 71, 74, None], [76, 74, None, 71, 67, None, 71, None], [72, None, 76, 79, None, 76, 74, 72], [74, None, 78, 81, None, 78, 74, None]]
alt = [[83, 81, 79, None, 74, None, 79, None], [79, None, 76, None, 74, 71, None, 67], [76, 79, 84, None, 83, None, 79, 76], [81, None, 78, None, 74, None, None, None]]
for bar in range(16):
    root, ch = chords[bar % 4]
    b = bar * 4
    for q in (0, 1.5, 2.5): add(b + q, tone(note(root), .5, 'tri', 5), .5)
    for m in ch: add(b + 1, tone(note(m), .35, 'sin', 8), .11); add(b + 3, tone(note(m), .35, 'sin', 8), .11)
    for h in range(8): add(b + h * .5, noise(.05, 70, .9), .1 if h % 2 else .05)
    if bar >= 2:
        for h, m in enumerate((alt if (bar // 4) % 2 else lead)[bar % 4]):
            if m: add(b + h * .5, mix((0, tone(note(m), .5, 'sin', 9), 1), (0, tone(note(m) * 4, .08, 'sin', 45), .3)), .3)
write('music', music)
