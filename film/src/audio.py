"""配乐和音效，全部现场合成，没有采样。120 BPM，C 大调，15 小节，和声是动画歌里常见的“王道进行” F–G–Em–Am。python3 src/audio.py → build/mix.wav"""
import numpy as np, soundfile as sf, pathlib
from scipy.signal import butter, sosfilt, fftconvolve
SR, T = 48000, 30.0; N = int(SR * T); B = .5; rng = np.random.default_rng(3)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
filt = lambda k, f, x: sosfilt(butter(2, f, k, fs=SR, output="sos"), x)
bus = {k: np.zeros((N, 2)) for k in ("strum", "bass", "lead", "bell", "drum", "fx")}
def put(b, t, y, v=1, pan=0):
    a = int(round(t * SR))
    if a < 0: y = y[-a:]; a = 0
    y = y[:max(0, N - a)]; bus[b][a:a + len(y), 0] += y * v * (1 - max(0, pan)); bus[b][a:a + len(y), 1] += y * v * (1 + min(0, pan))
def ax(d): return np.arange(int(d * SR)) / SR
_c = {}
def pluck(m, d=.9, bright=.5):  # Karplus–Strong 拨弦
    k = (m, d, bright)
    if k not in _c:
        p = SR / hz(m); P = int(p) + 1; ratio = (P - bright / 2) / p; n = int(d * SR * ratio) + 8; z = rng.uniform(-1, 1, P); z = np.convolve(np.r_[z, z], np.ones(3) / 3, "same")[:P]; y = np.zeros(n + P); y[:P] = z; g = .996 if m < 60 else .993
        for i in range(P, n + P, P - 1):
            j = min(i + P - 1, n + P); s = y[i - P:j - P]; q = y[i - P + 1:j - P + 1]; y[i:j] = g * ((1 - bright / 2) * s + bright / 2 * q)[:j - i]
        y = np.interp(np.arange(int(d * SR)) * ratio, np.arange(n + P), y) * np.minimum(1, (d - ax(d)) / .06)  # 周期取整会走音，重采样校回来
        _c[k] = filt("high", 120, y)
    return _c[k]
def bell(m, d=1.1): x = ax(d); f = hz(m); return (np.sin(2 * np.pi * f * x) * np.exp(-x * 5) + .45 * np.sin(2 * np.pi * f * 3.98 * x) * np.exp(-x * 14) + .12 * np.sin(2 * np.pi * f * 9.2 * x) * np.exp(-x * 30)) * np.minimum(1, x / .001)
def whistle(m, d, prev=None):  # 口哨：正弦加一点气声，带滑音和颤音
    x = ax(d); f = hz(m) * np.ones_like(x)
    if prev: f = hz(prev) + (hz(m) - hz(prev)) * np.clip(x / .05, 0, 1)
    f *= 1 + .006 * np.sin(2 * np.pi * 5.6 * x) * np.clip((x - .12) / .15, 0, 1); ph = 2 * np.pi * np.cumsum(f) / SR; e = np.minimum(1, x / .025) * np.minimum(1, (d - x) / .05).clip(0)
    return (np.sin(ph) + .1 * np.sin(2 * ph) + .05 * filt("band", [1500, 5000], rng.standard_normal(len(x)))) * e
def bass(m, d=.42): x = ax(d); f = hz(m); return np.tanh(1.6 * (np.sin(2 * np.pi * f * x) + .35 * np.sin(4 * np.pi * f * x))) * np.exp(-x * 4) * np.minimum(1, x / .004) * np.minimum(1, (d - x) / .04)
def kick(): x = ax(.28); return np.sin(2 * np.pi * (52 * x + 5.2 * (1 - np.exp(-x * 32)))) * np.exp(-x * 13)
def clap():
    x = ax(.22); z = filt("band", [900, 4200], rng.standard_normal(len(x))); e = np.exp(-x * 26)
    for o in (.0, .011, .021): e = e + np.where(x >= o, np.exp(-(x - o) * 260), 0) * 1.2
    return z * e * .6
def shaker(): x = ax(.07); return filt("high", 6500, rng.standard_normal(len(x))) * np.exp(-x * 55) * np.minimum(1, x / .008)
def pop(f0=420, d=.14): x = ax(d); return np.sin(2 * np.pi * (f0 * x + f0 * .6 * (1 - np.exp(-x * 40)) / 40 * 2)) * np.exp(-x * 30) * np.minimum(1, x / .002)
def boing(): x = ax(.34); return np.sin(2 * np.pi * (180 * x + 520 * x * x + 2.2 * np.sin(2 * np.pi * 11 * x) * np.exp(-x * 5))) * np.exp(-x * 7) * np.minimum(1, x / .004)
def thud(): x = ax(.25); return np.sin(2 * np.pi * (78 * x + 3.5 * (1 - np.exp(-x * 30)))) * np.exp(-x * 15)
def whoosh(d=.45, up=True): x = np.linspace(0, 1, int(d * SR)); z = rng.standard_normal(len(x)); a, b = filt("band", [300, 1100], z), filt("band", [1400, 5200], z); k = x if up else 1 - x; return (a * (1 - k) + b * k) * np.sin(np.pi * x) ** 2
def tick(): x = ax(.03); return filt("band", [2200, 7000], rng.standard_normal(len(x))) * np.exp(-x * 190)

def pulse(f, x, w=.25, n=None):  # 带限脉冲波：游戏机音色
    y = np.zeros_like(x); f = np.broadcast_to(f, x.shape); ph = np.cumsum(f) / SR; top = int(min(n or 40, 15000 // f.max()))
    for k in range(1, top + 1): y += np.sin(np.pi * k * w) / k * np.cos(2 * np.pi * k * ph)
    return y * .7
def chip(m, d, prev=None):
    x = ax(d); f = np.full_like(x, hz(m))
    if prev: f = hz(prev) + (hz(m) - hz(prev)) * np.clip(x / .025, 0, 1)
    f = f * (1 + .007 * np.sin(2 * np.pi * 6 * x) * np.clip((x - .14) / .1, 0, 1)); return filt("low", 6500, pulse(f, x, .25, 24)) * np.minimum(1, x / .004) * (.55 + .45 * np.exp(-x * 7)) * np.minimum(1, (d - x) / .025).clip(0)
def blip(m, d=.11): x = ax(d); return filt("low", 5000, pulse(hz(m), x, .5, 12)) * np.exp(-x * 26) * np.minimum(1, x / .002)
def saw(notes, d):  # 厚合成器和弦
    x = ax(d); y = np.zeros_like(x)
    for m in notes:
        for c in (-.09, 0, .1):
            f = hz(m + c); p0 = rng.random()
            for k in range(1, int(min(26, 9000 // f)) + 1): y += np.sin(2 * np.pi * k * (f * x + p0)) / k
    return filt("high", 180, y) * (.35 + .65 * np.exp(-x * 9)) * np.minimum(1, x / .004) * np.minimum(1, (d - x) / .04).clip(0) / len(notes)
def snare(): x = ax(.2); return .7 * filt("band", [1400, 8500], rng.standard_normal(len(x))) * np.exp(-x * 22) + .7 * np.sin(2 * np.pi * (190 * x + 1.2 * (1 - np.exp(-x * 40)))) * np.exp(-x * 24)
def hat(o=0): x = ax(.16 if o else .05); return filt("high", 7500, rng.standard_normal(len(x))) * np.exp(-x * (22 if o else 85))
def crash(): x = ax(1.4); return filt("high", 4200, rng.standard_normal(len(x))) * np.exp(-x * 3.4)

# —— 和声 ——
CH = {"C": (36, [60, 64, 67, 72]), "G": (43, [59, 62, 67, 74]), "Am": (45, [60, 64, 69, 72]), "F": (41, [60, 65, 69, 72]), "Em": (40, [59, 64, 67, 71])}
bars = ["C", "C", "F", "G", "Em", "Am", "F", "G", "Em", "Am", "F", "G", None, "FG", None]
def groove(t0, c, full, half=False, fill=False):  # 一小节（或半小节）的伴奏
    root, notes = CH[c]; L = 2 if half else 4
    for o in np.arange(0, L, .5): put("bass", t0 + o * B, bass(root + (12 if o % 1 else 0), .24), .85)
    for o in ((0, 1.5) if half else (0, 1.5, 3) if full else (0, 1.5)): put("strum", t0 + o * B, saw(notes, .34), .8, -.12)
    for k in range(int(L * 4)): put("strum", t0 + k * B / 4, blip([*notes, notes[1] + 12][[0, 2, 1, 3, 2, 4, 3, 1][k % 8]] + 12), .34, .45 * (-1) ** k)
    for k in range(L):
        put("drum", t0 + k * B, kick(), 1.0); put("drum", t0 + (k + .5) * B, hat(1), .3, .2); put("drum", t0 + k * B, hat(), .16, .2); put("drum", t0 + (k + .75) * B, hat(), .1, .2)
        if k % 2 and full: put("drum", t0 + k * B, snare(), .62, .04)
    if fill:
        for k, v in enumerate((.3, .4, .5, .62)): put("drum", t0 + (L - 1 + k / 4) * B, snare(), v)
for i, m in enumerate((72, 76, 79, 84)): put("bell", .5 + i * .06, bell(m), .3)
for i, m in enumerate((67, 72, 76, 79, 84, 88, 91, 96)): put("strum", 1.0 + i * B / 4, blip(m, .16), .5, .2)
for k in range(4): put("drum", 1.5 + k * B / 4, snare(), .24 + .1 * k)
for b, c in enumerate(bars):
    if c == "FG": groove(26, "F", 1, True); groove(27, "G", 1, True, True)
    elif c and b: groove(b * 2, c, b > 1, fill=b in (3, 5, 7, 9, 11))
q = 0.0; i = 0
while q < 1.7: put("strum", 24 + q, blip([79, 81, 83, 84, 86, 88, 89, 91][i % 8] - 12, .12), .5 + .02 * i, .3 * (-1) ** i); q += max(.09, .27 - i * .016); i += 1  # 标签页开多了：伴奏停住
for k in range(6): put("drum", 25.25 + k * B / 4, snare(), .14 + .09 * k)
for t in (4, 8, 12, 16, 20, 26, 29): put("drum", t, crash(), .32, .1)
# —— 主旋律（拍号, 音, 拍长），从第 3 小节进 ——
M = {2: [(0, 81, .5), (.5, 84, .5), (1, 81, .5), (1.5, 79, .5), (2, 77, .5), (2.5, 79, .5), (3, 81, 1)], 3: [(0, 83, .75), (.75, 81, .25), (1, 79, .5), (1.5, 74, .5), (2, 79, .5), (2.5, 81, .5), (3, 83, 1)],
     4: [(0, 84, .5), (.5, 83, .5), (1, 79, .5), (1.5, 76, 1), (2.5, 79, .5), (3, 83, .5), (3.5, 79, .5)], 5: [(0, 81, 1.5), (2, 76, .5), (2.5, 79, .5), (3, 81, .5), (3.5, 83, .5)],
     6: [(0, 84, .5), (.5, 84, .25), (.75, 83, .25), (1, 81, .5), (1.5, 77, .5), (2, 81, .5), (2.5, 84, .5), (3, 86, 1)], 7: [(0, 86, .75), (.75, 84, .25), (1, 83, .5), (1.5, 79, .5), (2, 83, .5), (2.5, 86, .5), (3, 88, 1)],
     8: [(0, 88, .5), (.5, 86, .5), (1, 83, .5), (1.5, 79, 1), (2.5, 83, .5), (3, 86, .5), (3.5, 83, .5)], 9: [(0, 84, 1.5), (2, 81, .5), (2.5, 83, .5), (3, 84, .5), (3.5, 86, .5)],
     10: [(0, 88, .5), (.5, 86, .5), (1, 84, .5), (1.5, 81, 1), (2.5, 84, .5), (3, 86, .5), (3.5, 84, .5)], 11: [(0, 83, .5), (.5, 84, .5), (1, 86, .5), (1.5, 83, .5), (2, 86, .5), (2.5, 88, .5), (3, 91, 1)],
     13: [(0, 93, .5), (.5, 91, .5), (1, 88, .5), (1.5, 84, .5), (2, 86, .5), (2.5, 88, .5), (3, 91, 1)]}
prev = None
for b, bar in M.items():
    for o, m, d in bar:
        put("lead", b * 2 + o * B, chip(m, d * B * .94, prev), .5, .05); prev = m
        if b >= 6: put("bell", b * 2 + o * B, bell(m), .2, .3)
        if b >= 10: put("lead", b * 2 + o * B, chip(m - 12, d * B * .94), .22, -.3)
# 结尾：当、当、当——
for t, c, v in ((28, "C", .85), (28.5, "G", .85), (29, "C", 1.0)):
    root, n = CH[c]; put("strum", t, saw([*n, n[0] + 12], .3 if t < 29 else .95), 1.1 * v); put("bass", t, bass(root, .3 if t < 29 else .9), v); put("drum", t, kick(), v); put("drum", t, snare(), .7 * v); put("lead", t, chip({28: 88, 28.5: 86, 29: 96}[t], .28 if t < 29 else .8), .5)
for j, m in enumerate((84, 88, 91, 96)): put("bell", 29 + j * .03, bell(m, 1), .3)

# —— 音效，时刻和 film.js 对应 ——
F = lambda t, y, v, pan=0: put("fx", t, y, v, pan)
def don(): x = ax(.6); return np.tanh(2.2 * np.sin(2 * np.pi * (64 * x + 4.5 * (1 - np.exp(-x * 22)))) * np.exp(-x * 7)) + .35 * filt("band", [500, 3000], rng.standard_normal(len(x))) * np.exp(-x * 45)  # 太鼓“咚”
def slash(): x = ax(.3); z = rng.standard_normal(len(x)); return (filt("band", [2500, 9000], z) * np.exp(-((x - .08) / .045) ** 2) + .4 * filt("band", [800, 2500], z) * np.exp(-((x - .13) / .05) ** 2))  # 斜切“唰”
def quack(): x = ax(.2); f = 330 - 420 * x; return filt("band", [500, 2600], np.tanh(4 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * (1 + .6 * np.sin(2 * np.pi * 55 * x))) * np.minimum(1, x / .012) * np.minimum(1, (.2 - x) / .06)
def gaan(): x = ax(.8); return sum(np.sin(2 * np.pi * hz(m) * x) * np.exp(-x * 5) + .5 * np.sin(2 * np.pi * hz(m) * 2.76 * x) * np.exp(-x * 9) for m in (46, 52, 58)) / 3  # 大受打击
def achoo():  # 吸气—喷嚏
    a = ax(.2); b = ax(.26); z = rng.standard_normal(len(a) + len(b)); y1 = filt("band", [900, 2600], z[:len(a)]) * (a / .2) ** 2 * .5; v = np.sin(2 * np.pi * (420 * b - 300 * b * b)) * np.exp(-b * 14) * .5; y2 = filt("band", [1300, 7000], z[len(a):]) * np.exp(-b * 13) + v; return np.r_[y1, y2]
def kira(t, v=.1, pan=.2):
    for i, m in enumerate((96, 100, 103, 108)): F(t + i * .045, bell(m, .6), v, pan)
for i in range(9): F(.0 + i * .05 + rng.uniform(0, .015), tick(), .5)
for i, t in enumerate([.5, 4, 8, 12, 16, 20, 24]):
    F(t, don(), .85, .1)
    if i: F(t - .46, boing(), .22, .25); F(t - .3, slash(), .75, 0); F(t - .3, pop(620 + i * 40, .1), .25, -.4 + i * .1)
for i in range(4): F(.72 + i * .09, pop(480 + i * 60), .22, .3)
INS = [2.1, 6, 8.75, 10.1, 13, 17, 20.5, 24.3]
for t in INS: F(t - .02, slash(), .4, -.5)
kira(2.2, .1, -.3); kira(2.62, .08, .3); kira(20.75, .1, -.3); kira(23.32, .12); kira(26.2, .12); kira(27.2, .08, .4)
for i in range(26): F(5.0 + i * .036 + rng.uniform(0, .03), pop(1500 + rng.uniform(-300, 700), .05), .05, rng.uniform(-.3, .8))  # 雨点
for i, m in enumerate((88, 91, 95, 96, 100)): F(6.05 + i * .13, bell(m, .8), .07, .4)  # 雪
F(6.55, achoo(), .75, -.3)
z = rng.standard_normal(int(3 * SR)); x = np.linspace(0, 1, len(z)); w = filt("band", [250, 1300], z) * np.minimum(1, x / .06) * (1 - x) ** 1.3 * (1 + .4 * np.sin(2 * np.pi * 1.7 * x * 3)); F(8.5, w, .5, .2); F(8.48, don(), .7, .2)  # 开闸、水
F(8.92, gaan(), .4, -.2); F(10.35, quack(), .5, -.3); F(10.62, quack(), .35, -.3)
def horn(a, b, d=.16): x = ax(d); return np.tanh(2 * (np.sin(2 * np.pi * a * x) + np.sin(2 * np.pi * b * x))) * np.minimum(1, x / .01) * np.minimum(1, (d - x) / .02)
F(13.25, horn(440, 554), .09, .4); F(13.5, horn(440, 554, .24), .09, .4); F(14.75, horn(392, 494, .5), .07, .1)
for i in range(9): F(13.08 + i * .125, tick(), .45, -.4)  # 嗒嗒嗒
for i in range(4): F(12.05 + i * .07, pop(360 + i * 55), .12, .3)
for i in range(3): F(16.3 + i * .12, slash(), .35, .2)
F(17.15, whoosh(.6), .45, -.3); F(17.55, pop(700), .2, .3)
for i in range(6): F(20.5 + i * .5, thud(), .75, .25); F(20.5 + i * .5, pop(330 * 2 ** ([0, 2, 4, 5, 7, 9][i] / 12), .16), .4, .25); F(20.5 + i * .5, tick(), .6, .25)
for i in range(11): F(24.25 + (i * .2 if i < 4 else i * .11 + .4), pop(440 * 2 ** (i / 12), .1), .32, -.3 + i * .1)  # 标签页
F(25.55, whoosh(.45), .4); F(26.0, don(), 1.0)
for i in range(11): F(26.04 + i * .05, pop(400 + i * 45, .1), .16, .1 + i * .06)

# —— 混音 ——
ir = rng.standard_normal((int(.9 * SR), 2)) * np.exp(-ax(.9) * 6)[:, None]; ir = np.stack([filt("band", [350, 6000], ir[:, c]) for c in (0, 1)], 1); ir /= np.sqrt((ir ** 2).sum(0))
rev = lambda x, k: x + k * np.stack([fftconvolve(x[:, c], ir[:, c])[:N] for c in (0, 1)], 1)
nrm = lambda x: x / (np.sqrt((x ** 2).mean()) + 1e-9)
bus["strum"] = np.stack([filt("high", 160, bus["strum"][:, c]) for c in (0, 1)], 1)
lv = dict(strum=.030, bass=.036, lead=.032, bell=.011, drum=.044, fx=.036); wet = dict(strum=.16, bass=0, lead=.2, bell=.35, drum=.05, fx=.12)
mix = sum(rev(nrm(bus[k]) * lv[k], wet[k]) for k in bus); mix = np.tanh(mix * 2.6) / 1.15
e = int(.35 * SR); mix[-e:] *= np.linspace(1, 0, e)[:, None]; mix *= .62 / np.abs(mix).max()
out = pathlib.Path(__file__).resolve().parent.parent / "build"; out.mkdir(exist_ok=True); sf.write(out / "mix.wav", mix.astype(np.float32), SR)
for a in range(0, 30, 4): s = mix[a * SR:(a + 4) * SR]; print(f"{a:2d}s  {20 * np.log10(np.sqrt((s ** 2).mean())):.1f} dB", {k: round(float(20 * np.log10(np.sqrt(((nrm(bus[k]) * lv[k])[a * SR:(a + 4) * SR] ** 2).mean()) + 1e-6)), 1) for k in bus})
