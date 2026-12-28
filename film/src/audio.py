"""配乐和音效，全部现场合成，没有采样。120 BPM，C 大调，15 小节。python3 src/audio.py → build/mix.wav"""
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

# —— 和声：C G Am F，最后落回 C ——
CH = {"C": (48, [60, 64, 67, 72]), "G": (43, [59, 62, 67, 71]), "Am": (45, [60, 64, 69, 72]), "F": (41, [60, 65, 69, 72]), "Dm": (50, [62, 65, 69, 74])}
bars = ["C", "C", "C", "G", "Am", "F", "C", "G", "F", "G", "Am", "F", "G", "C", "C"]
for b, c in enumerate(bars):
    t0 = b * 2; root, notes = CH[c]
    if b == 0:  # 开场只有几声拨弦
        for k, m in ((1, 60), (2, 64), (2.5, 67), (3, 72), (3.5, 67)): put("strum", k * B, pluck(m), .55, .1)
        continue
    if b == 12:  # 标签页开多了：伴奏停住，只剩越来越快的拨弦
        q = 0.0; i = 0
        while q < 1.75: put("strum", t0 + q, pluck([67, 69, 71, 72, 74, 76, 77, 79][i % 8] - 12, .3), .4 + .02 * i, .3 * (-1) ** i); q += max(.09, .27 - i * .016); i += 1
        continue
    if b == 14: continue
    for k, (o, down) in enumerate([(0, 1), (1, 1), (1.5, 0), (2.5, 0), (3, 1), (3.5, 0)]):  # 尤克里里扫弦
        for j, m in enumerate(notes if down else notes[::-1][:3]): put("strum", t0 + o * B + (.012 if down else .008) * j + rng.uniform(0, .004), pluck(m, .7, .4 if down else .25), .5 if down else .34, -.25)
    for o, m in ((0, root), (1.5, root + 7), (2, root), (3, root + 12 if b % 2 else root + 7)): put("bass", t0 + o * B, bass(m - 12 if m > 47 else m), .8)
    for k in range(4):
        if k % 2 == 0: put("drum", t0 + k * B, kick(), .9)
        elif b >= 2: put("drum", t0 + k * B, clap(), .5, .06)
        for h in (0, .5): put("drum", t0 + (k + h) * B, shaker(), .34 if h else .2, .35)
    if b % 4 == 3: put("drum", t0 + 3.5 * B, clap(), .32); put("drum", t0 + 3.75 * B, clap(), .4)
# —— 口哨主旋律（拍号, 音, 拍长），从第 3 小节进 ——
M = [[(0, 79, .5), (.5, 76, .5), (1, 79, .5), (1.5, 84, 1), (3, 83, .5), (3.5, 81, .5)], [(0, 79, 1), (1.5, 74, .5), (2, 76, .5), (2.5, 77, .5), (3, 79, 1)],
     [(0, 81, .5), (.5, 79, .5), (1, 76, .5), (1.5, 72, 1), (3, 76, .5), (3.5, 79, .5)], [(0, 81, 1.4), (2, 79, .5), (2.5, 77, .5), (3, 76, .5), (3.5, 74, .5)],
     [(0, 79, .5), (.5, 76, .5), (1, 79, .5), (1.5, 84, 1), (3, 86, .5), (3.5, 84, .5)], [(0, 83, 1), (1.5, 79, .5), (2, 81, .5), (2.5, 83, .5), (3, 86, 1)],
     [(0, 84, .5), (.5, 81, .5), (1, 77, .5), (1.5, 81, 1), (3, 79, .5), (3.5, 77, .5)], [(0, 79, 1), (1.5, 83, .5), (2, 86, 1), (3, 83, 1)],
     [(0, 84, .5), (.5, 83, .5), (1, 81, .5), (1.5, 76, 1), (3, 81, .5), (3.5, 84, .5)], [(0, 86, .5), (.5, 84, .5), (1, 81, .5), (1.5, 77, 1), (3, 79, .5), (3.5, 83, .5)]]
prev = None
for i, bar in enumerate(M):
    for o, m, d in bar: put("lead", (2 + i) * 2 + o * B, whistle(m, d * B + .03, prev), .5, .05); prev = m
    if i >= 4:
        for o, m, d in bar: put("bell", (2 + i) * 2 + o * B, bell(m), .16, .3)
for o, m, d in [(0, 84, .5), (.5, 88, .5), (1, 84, .5), (1.5, 79, 1), (2.5, 81, .5), (3, 83, .5), (3.5, 79, .5)]: put("lead", 26 + o * B, whistle(m, d * B + .03), .52, .05); put("bell", 26 + o * B, bell(m), .22, .3)
# 结尾：当、当、当——
for t, v in ((28, .8), (28.5, .8), (29, 1.0)):
    n = [48, 55, 60, 64, 67, 72] if t != 28.5 else [43, 55, 59, 62, 67, 71]
    for j, m in enumerate(n): put("strum", t + j * .01, pluck(m, 1.0 if t > 28.9 else .4), .6 * v, -.1)
    put("bass", t, bass(36 if t != 28.5 else 43, .8), .9 * v); put("drum", t, kick(), v); put("drum", t, clap(), .55 * v)
for j, m in enumerate((84, 88, 91, 96)): put("bell", 29 + j * .03, bell(m, 1), .3)

# —— 音效，时刻和 film.js 对应 ——
F = lambda t, y, v, pan=0: put("fx", t, y, v, pan)
for i in range(9): F(.0 + i * .05 + rng.uniform(0, .015), tick(), .5)
LAND = [.5, 4, 8, 12, 16, 20, 24]
for i, t in enumerate(LAND):
    F(t, thud(), .8, .25); F(t + .01, pop(300 + i * 25), .35, .25)
    if i: F(t - .5, boing(), .3, .25); F(t - .32, whoosh(.36, False), .3, .1); F(t - .3, pop(620 + i * 40, .1), .3, -.4 + i * .1)
for i in range(4): F(.72 + i * .09, pop(480 + i * 60), .22, .3)
F(2.98, whoosh(.5), .18, .2)
for i in range(26): F(5.0 + i * .042 + rng.uniform(0, .03), pop(1500 + rng.uniform(-300, 700), .05), .05, rng.uniform(-.3, .8))  # 雨点
for i, m in enumerate((88, 91, 95, 96, 100)): F(6.05 + i * .13, bell(m, .8), .07, .4)  # 雪
z = rng.standard_normal(int(3.2 * SR)); x = np.linspace(0, 1, len(z)); w = filt("band", [250, 1300], z) * np.minimum(1, x / .06) * (1 - x) ** 1.3 * (1 + .4 * np.sin(2 * np.pi * 1.7 * x * 3.2)); F(8.5, w, .5, .2)  # 水
F(8.0, whoosh(.4, False), .35, .2); F(8.42, whoosh(.35), .3, .1)
for t in (9.6, 10.6): F(t, pop(900, .08), .16, .5); F(t + .09, pop(1050, .08), .16, .5)  # 小黄鸭
def horn(a, b, d=.16): x = ax(d); return np.tanh(2 * (np.sin(2 * np.pi * a * x) + np.sin(2 * np.pi * b * x))) * np.minimum(1, x / .01) * np.minimum(1, (d - x) / .02)
F(13.25, horn(440, 554), .07, -.2); F(13.5, horn(440, 554, .24), .07, -.2); F(14.75, horn(392, 494, .2), .05, .6)
for i in range(6): F(12.05 + i * .06, pop(360 + i * 55), .14, .3); F(16.03 + i * .05, pop(420 + i * 50), .14, .3)
for t in (17, 18, 18.5): F(t, bell(91, .25), .05, .5); F(t + .1, bell(96, .3), .05, .5)  # 小车“滴滴”
for i in range(6): F(20.5 + i * .5, thud(), .75, .25); F(20.5 + i * .5, pop(330 * 2 ** ([0, 2, 4, 5, 7, 9][i] / 12), .16), .4, .25)
F(23.35, pop(700), .3, .25)
for i in range(11): F(24.25 + (i * .2 if i < 4 else i * .11 + .4), pop(440 * 2 ** (i / 12), .1), .3, -.3 + i * .1)  # 标签页
F(26, whoosh(.9), .3); F(26.0, thud(), .8)
for i in range(11): F(26.04 + i * .05, pop(400 + i * 45, .1), .16, .1 + i * .06)

# —— 混音 ——
ir = rng.standard_normal((int(.9 * SR), 2)) * np.exp(-ax(.9) * 6)[:, None]; ir = np.stack([filt("band", [350, 6000], ir[:, c]) for c in (0, 1)], 1); ir /= np.sqrt((ir ** 2).sum(0))
rev = lambda x, k: x + k * np.stack([fftconvolve(x[:, c], ir[:, c])[:N] for c in (0, 1)], 1)
nrm = lambda x: x / (np.sqrt((x ** 2).mean()) + 1e-9)
bus["strum"] = np.stack([filt("high", 160, bus["strum"][:, c]) for c in (0, 1)], 1)
lv = dict(strum=.050, bass=.040, lead=.026, bell=.012, drum=.038, fx=.036); wet = dict(strum=.12, bass=0, lead=.3, bell=.35, drum=.06, fx=.12)
mix = sum(rev(nrm(bus[k]) * lv[k], wet[k]) for k in bus); mix = np.tanh(mix * 2.6) / 1.15
e = int(.35 * SR); mix[-e:] *= np.linspace(1, 0, e)[:, None]; mix *= .62 / np.abs(mix).max()
out = pathlib.Path(__file__).resolve().parent.parent / "build"; out.mkdir(exist_ok=True); sf.write(out / "mix.wav", mix.astype(np.float32), SR)
for a in range(0, 30, 4): s = mix[a * SR:(a + 4) * SR]; print(f"{a:2d}s  {20 * np.log10(np.sqrt((s ** 2).mean())):.1f} dB", {k: round(float(20 * np.log10(np.sqrt(((nrm(bus[k]) * lv[k])[a * SR:(a + 4) * SR] ** 2).mean()) + 1e-6)), 1) for k in bus})
