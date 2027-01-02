"""第 33 層的可拼接表面：沙紋、街道夯土、礫石、石板、石牆、剝漆木牆、棧板、木紋、木瓦、土牆、砂岩崖面。
全部由程式算出高度場，再推出法線、縫隙陰影與顏色；沒有外部素材。
每種表面輸出兩張：<名稱>.webp（顏色，已乘上縫隙陰影）與 <名稱>-n.webp（RG 法線、B 高度或漆面遮罩）。
用法：python bake-tiles.py [名稱…]（需要 numpy、scipy、Pillow）"""
import sys, os
import numpy as np
from multiprocessing import Pool
from PIL import Image
from scipy.spatial import cKDTree
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t


def lin(*c):
    c = np.array(c, float) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def spec(N, lo, hi, seed, beta=1.0, ax=1.0, ay=1.0):
    """可拼接的帶限雜訊；ax、ay 越大，那個方向的變化越慢（用來拉出木紋與層理）"""
    f = np.fft.rfft2(rng(seed).standard_normal((N, N)))
    k = np.hypot(np.fft.rfftfreq(N)[None, :] * N * ax, np.fft.fftfreq(N)[:, None] * N * ay)
    with np.errstate(divide='ignore'):
        a = np.where(k > 0, k ** -beta, 0) * np.exp(-(k / hi) ** 2) * (1 - np.exp(-(k / lo) ** 2))
    h = np.fft.irfft2(f * a, s=(N, N))
    return (h - h.mean()) / h.std()


def grid(N):
    a = (np.arange(N) + .5) / N
    return np.meshgrid(a, a)  # u 向右、v 向下


def cells(u, v, pts, k=2):
    d, i = cKDTree(pts, boxsize=1.0).query(np.stack([u % 1, v % 1], -1).reshape(-1, 2), k=k, workers=1)
    return d.reshape(*u.shape, k), i.reshape(*u.shape, k)


def scatter(n, seed, relax=2):
    p = rng(seed).random((n, 2))
    for _ in range(relax):
        s = rng(seed + 9).random((n * 40, 2)); i = cKDTree(p, boxsize=1.0).query(s)[1]; d = (s - p[i] + .5) % 1 - .5
        c = np.stack([np.bincount(i, d[:, q], n) / np.maximum(1, np.bincount(i, minlength=n)) for q in (0, 1)], 1); p = (p + c) % 1
    return p


def slope(h, px):
    return (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px), (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px)


def occl(h, px, steps=(1, 2, 4, 8, 16, 32), dirs=12):
    """高度場的水平線遮蔽：縫隙、石縫與板縫會自己暗下來"""
    o = np.zeros_like(h)
    for a in np.arange(dirs) / dirs * 2 * np.pi:
        m = np.zeros_like(h)
        for s in steps:
            x, y = int(round(np.cos(a) * s)), int(round(np.sin(a) * s))
            if x or y: m = np.maximum(m, (np.roll(h, (y, x), (0, 1)) - h) / (np.hypot(x, y) * px))
        o += m / np.sqrt(1 + m * m)
    return 1 - o / dirs


def stones(N, L, n, r, seed, flat=.55, sharp=2.2):
    """散落的小石頭：回傳高度（公尺）、編號與遮罩"""
    q = rng(seed); h = np.zeros((N, N)); ids = np.full((N, N), -1)
    for i in range(n):
        R = r[0] + (r[1] - r[0]) * q.random() ** 2.4; px = R / L * N; k = int(px * 1.5) + 2; cx, cy = q.random(2) * N; a = q.random() * 3.14; e = .6 + q.random() * .4
        Y, X = np.mgrid[-k:k + 1, -k:k + 1].astype(float); X -= cx % 1; Y -= cy % 1; c, s = np.cos(a), np.sin(a); x, y = (X * c + Y * s) / px, (Y * c - X * s) / px / e; t = np.arctan2(y, x)
        rad = np.hypot(x, y) * (1 + .1 * np.sin(3 * t + i) + .07 * np.sin(5 * t + i * 2.3)); z = np.clip(1 - rad ** sharp, 0, 1) ** .6 * R * flat * (1 + .25 * x)
        iy, ix = (int(cy) + np.arange(-k, k + 1)) % N, (int(cx) + np.arange(-k, k + 1)) % N; g = np.ix_(iy, ix); m = z > h[g]; h[g] = np.where(m, z, h[g]); ids[g] = np.where(m, i, ids[g])
    return h, ids


def rows(N, count, seed, wmin, wmax, L):
    """分排的木板或石塊：回傳排號、塊號、到左右緣與上下緣的距離（公尺）"""
    u, v = grid(N); q = rng(seed); r = np.floor(v * count).astype(int) % count; fv = v * count % 1; pid = np.zeros((N, N), int); du = np.zeros((N, N)); base = 0
    for j in range(count):
        x, cuts = q.random() * wmin / L, []
        while x < 1.02: cuts.append(x); x += (wmin + (wmax - wmin) * q.random()) / L
        cuts = np.array(sorted(c for c in cuts if c < 1)) if len(cuts) > 1 else np.array([q.random()])
        if len(cuts) > 1 and (cuts[0] + 1 - cuts[-1]) < wmin / L * .7: cuts = cuts[:-1] if len(cuts) > 2 else cuts
        m = r == j; uu = u[m]; k = np.searchsorted(cuts, uu) - 1; lo = np.where(k < 0, cuts[-1] - 1, cuts[k]); hi = np.where(k + 1 >= len(cuts), cuts[0] + 1, cuts[(k + 1) % len(cuts)]); du[m] = np.minimum(uu - lo, hi - uu) * L; pid[m] = base + k % len(cuts); base += len(cuts)
    return r, pid, du, np.minimum(fv, 1 - fv) * L / count, fv


def per(pid, seed, lo=0., hi=1.):
    return (lo + (hi - lo) * rng(seed).random(pid.max() + 2))[pid]


def grainy(N, seed, stretch=26):
    """木紋：細纖維＋年輪波紋＋裂紋，沿 u 方向"""
    fib = spec(N, 30, 420, seed, .35, stretch, 1); ring = spec(N, 3, 40, seed + 1, .9, stretch * .6, 1); crack = spec(N, 10, 160, seed + 2, .5, stretch * 1.4, 1)
    wave = np.sin(ring * 3.1 + fib * .35); return fib, wave, sm(1.75, 2.7, crack)


def save(name, col, h, L, b=None, N=None, dark=.75, bump=1.0, q=(84, 88)):
    px = L / h.shape[0]; ao = occl(h * bump, px); dx, dy = slope(h * bump, px); l = np.sqrt(1 + dx * dx + dy * dy); c = np.clip(col * (1 - dark + dark * ao[..., None] ** 1.5), 0, 1)
    rgb = np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055); hh = (h - h.min()) / max(1e-9, h.max() - h.min()) if b is None else np.clip(b, 0, 1); nn = np.stack([-dx / l * .5 + .5, dy / l * .5 + .5, hh], -1)
    for suffix, a, k in (('', rgb, q[0]), ('-n', nn, q[1])):
        im = Image.fromarray((a * 255 + .5).astype(np.uint8)); im = im.resize((N, N), Image.LANCZOS) if N and N != h.shape[0] else im; f = f'{HERE}/{name}{suffix}.webp'; im.save(f, quality=k, method=6); print(name + suffix, im.size, os.path.getsize(f) // 1024, 'KB')


# ── 各種表面 ──
def sand(N=1024, L=2.6):
    u, v = grid(N); w = spec(N, 1, 5, 1, 1.6) * .62 + spec(N, 4, 14, 2, 1.2) * .16; ph = 2 * np.pi * (v * 27 + u * 4 + w); amp = .45 + .55 * sm(-1.1, .9, spec(N, 1, 4, 3, 1.3))
    r = .5 + .5 * np.sin(ph + .55 * np.sin(ph)); h = r * .0085 * amp + spec(N, 2, 9, 4, 1.4) * .006; g = spec(N, 120, 500, 5, .1); st, ids = stones(N, L, 70, (.004, .017), 6); bury = st - .002; h = np.maximum(h + g * .00022, h + bury)
    t = np.clip(.5 + .3 * (r - .5) * amp + g * .05 + spec(N, 3, 20, 7, 1) * .06, 0, 1)[..., None]; col = mix(lin(176, 126, 80), lin(236, 196, 140), t); m = (bury > .0004)[..., None]; k = per(np.maximum(ids, 0), 8)[..., None]; col = np.where(m, mix(lin(120, 84, 62), lin(196, 160, 122), k), col)
    save('sand', col, h, L, dark=.55)


def dirt(N=1024, L=3.2):
    u, v = grid(N); base = spec(N, 2, 12, 11, 1.5) * .007 + spec(N, 10, 90, 12, 1.1) * .0022; p = scatter(130, 13); d, _ = cells(u + spec(N, 4, 30, 14, 1) * .006, v + spec(N, 4, 30, 15, 1) * .006, p); e = (d[..., 1] - d[..., 0]) * L; patch = sm(.2, 1.1, spec(N, 1, 5, 16, 1.4)); crack = (1 - sm(.0, .011, e)) * patch
    h = base - crack * .007; q = rng(17); tone = np.zeros((N, N))
    for i in range(16):  # 蹄印與靴印
        cx, cy, a = q.random() * N, q.random() * N, q.random() * 6.28; R = (.062 if i % 3 else .05) / L * N; k = int(R * 2.6); Y, X = np.mgrid[-k:k + 1, -k:k + 1].astype(float); c, s = np.cos(a), np.sin(a); x, y = (X * c + Y * s) / R, (Y * c - X * s) / R
        if i % 3: ring = np.hypot(x, y * .86); z = -np.exp(-((ring - .82) / .2) ** 2) * sm(-.72, -.4, -y + .1 * x) + .35 * np.exp(-((ring - 1.25) / .16) ** 2)
        else: sole = np.maximum(np.abs(x) / (.62 - .1 * np.sin(y * 1.6)), np.abs(y) / 1.75); z = -(1 - sm(.82, 1.02, sole)) * (.8 + .2 * np.sign(np.sin(y * 9))) + .3 * np.exp(-((sole - 1.14) / .1) ** 2)
        g = np.ix_((int(cy) + np.arange(-k, k + 1)) % N, (int(cx) + np.arange(-k, k + 1)) % N); h[g] += z * .009; tone[g] += np.minimum(z, 0) * .18
    st, ids = stones(N, L, 620, (.003, .02), 18); bury = st - .0022; h = np.maximum(h, h + bury); straw = np.zeros((N, N)); yy = np.arange(N)
    for i in range(150):
        x0, y0, a, l = q.random() * N, q.random() * N, q.random() * 6.28, (12 + q.random() * 34); t = np.linspace(0, l, int(l * 2)); b = (q.random() - .5) * .02; xs, ys = (x0 + np.cos(a + b * t) * t).astype(int) % N, (y0 + np.sin(a + b * t) * t).astype(int) % N; straw[ys, xs] = 1; straw[(ys + 1) % N, xs] = np.maximum(straw[(ys + 1) % N, xs], .6)
    h += straw * .0016; f = spec(N, 60, 480, 19, .2); t = np.clip(.48 + spec(N, 2, 16, 20, 1.2) * .12 + f * .06 + tone, 0, 1)[..., None]; col = mix(lin(120, 82, 52), lin(204, 158, 108), t); k = per(np.maximum(ids, 0), 21)[..., None]; col = np.where((bury > .0003)[..., None], mix(lin(112, 86, 68), lin(190, 164, 134), k), col); col = mix(col, lin(214, 178, 108), straw[..., None] * .75); col *= (1 - crack[..., None] * .35)
    save('dirt', col, h, L, dark=.7)


def gravel(N=1024, L=2.2):
    u, v = grid(N); w = spec(N, 6, 40, 31, 1) * .004; H = np.zeros((N, N)); I = np.zeros((N, N), int); base = 0
    for n, s, k in ((420, 32, 1.), (1500, 33, .55)):
        p = scatter(n, s, 1); d, i = cells(u + w, v + np.roll(w, 77, 0), p); r = d[..., 0] / (d[..., 1] + 1e-6); size = per(i[..., 0], s + 5, .45, 1.); z = np.clip(1 - (r / size) ** 2.4, 0, 1) ** .7 * .017 * k * size; m = z > H + (0 if base == 0 else .001); H = np.where(m, z, H); I = np.where(m, i[..., 0] + base, I); base += n
    fine = spec(N, 100, 480, 34, .2); h = H + fine * .0003 + spec(N, 2, 8, 35, 1.4) * .004; k = per(I, 36)[..., None]; hue = per(I, 37)[..., None]; col = mix(mix(lin(112, 74, 52), lin(190, 140, 98), k), lin(206, 184, 154), (hue > .84) * .8); col = mix(col, lin(178, 130, 86), (1 - sm(.0, .004, H))[..., None]); save('gravel', col * (1 + fine[..., None] * .05), h, L, N=512, dark=.85)


def flag(N=1024, L=3.6):
    u, v = grid(N); p = scatter(26, 41, 3); w1, w2 = spec(N, 3, 30, 42, 1.3) * .006, spec(N, 3, 30, 43, 1.3) * .006; d, i = cells(u + w1, v + w2, p); e = (d[..., 1] - d[..., 0]) * L; pid = i[..., 0]; slab = sm(.012, .05, e + spec(N, 12, 60, 44, 1) * .006); tilt = (per(pid, 45) - .5) * .022
    chip = sm(1.2, 2.2, spec(N, 6, 60, 46, 1.2)); pit = sm(1.4, 2.4, spec(N, 40, 220, 47, .6)); h = slab * (.02 + tilt * .5) - chip * slab * .006 - pit * .002 + spec(N, 4, 40, 48, 1.3) * .0022; drift = spec(N, 1, 6, 49, 1.4) * .006 + .009; m = h < drift; g = spec(N, 90, 480, 50, .2)
    stone = mix(lin(150, 112, 78), lin(214, 176, 130), np.clip(per(pid, 51, .2, .9) + spec(N, 3, 40, 52, 1) * .1 + g * .04, 0, 1)[..., None]); sandc = mix(lin(190, 142, 94), lin(224, 180, 126), np.clip(.5 + g * .12, 0, 1)[..., None]); col = np.where(m[..., None], sandc, stone * (1 - pit[..., None] * .3)); h = np.where(m, drift + g * .0003, h); save('flag', col, h, L, N=768, dark=.7)


def ashlar(N=1024, L=3.2):
    r, pid, du, dv, fv = rows(N, 7, 61, .52, 1.15, L); w = spec(N, 5, 50, 62, 1.2); e = np.minimum(du, dv) + w * .0055 - sm(.9, 2.2, spec(N, 4, 22, 63, 1.3)) * .03; block = sm(.004, .026, e); pits = sm(1.3, 2.6, spec(N, 22, 150, 64, .7)); layer = spec(N, 4, 70, 65, 1.0, 9, 1)
    crack = 1 - sm(.0, .05, np.abs(spec(N, 2, 12, 66, 1.2))); crack *= sm(.5, 1.4, spec(N, 1, 5, 67, 1.3)); h = block * (.026 + (per(pid, 68) - .5) * .014) + block * (layer * .0016 + spec(N, 6, 60, 69, 1.3) * .0022 - pits * .0045 - crack * .004); g = spec(N, 80, 480, 70, .2)
    t = np.clip(.52 + (per(pid, 71) - .5) * .5 + layer * .07 + spec(N, 2, 12, 72, 1.2) * .06 + g * .035, 0, 1)[..., None]; col = mix(lin(146, 106, 74), lin(226, 188, 140), t); col = mix(col, col * np.array([1.12, .9, .78]), (per(pid, 73) > .78)[..., None] * .6); col *= 1 - (pits[..., None] * .28 + crack[..., None] * .3); col = mix(lin(128, 92, 62), col, block[..., None]); save('ashlar', col, h, L, dark=.8)


def siding(N=1024, L=2.4):
    r, pid, du, dv, fv = rows(N, 16, 81, 1.2, 2.3, L); fib, wave, crack = grainy(N, 82, 30); step = L / 16; prof = fv ** 1.1 * .013  # v 向下：板的下緣較厚，壓在下一片上
    joint = 1 - sm(.001, .004, du); peel = spec(N, 5, 90, 85, 1.0, 5, 1) * .75 + spec(N, 2, 14, 86, 1.2) * .7 + sm(.72, 1, fv) * .55 + sm(.05, 0, du) * .9 + (per(pid, 87) - .5) * 1.1; bare = sm(1.35, 1.55, peel); u, v = grid(N); nail = np.zeros((N, N))
    for k in range(4): nail = np.maximum(nail, 1 - sm(.0045, .0065, np.hypot(((u * L - (k + .5) * L / 4) + L / 2) % L - L / 2, (fv - .82) * step)))
    h = prof + (1 - bare) * .0011 + wave * .00025 * (.4 + bare) + fib * .0002 * (.3 + bare) - crack * .0018 * bare - joint * .008 - nail * .0012; tone = per(pid, 88, .86, 1.04); paint = np.clip(tone + fib * .02 + wave * .012 + spec(N, 1, 8, 89, 1.2) * .035, .6, 1.12) * .82
    wood = mix(lin(96, 76, 60), lin(172, 148, 122), np.clip(.5 + wave * .14 + fib * .13 + (per(pid, 90) - .5) * .4, 0, 1)[..., None]) * (1 - crack[..., None] * .6); col = mix(paint[..., None] * np.ones(3), wood, bare[..., None]); stain = nail[..., None]; run = sm(.0, 1, nd.uniform_filter1d(nail, 60, axis=0, mode='wrap') * 9); col = mix(col, col * np.array([.72, .5, .36]), np.maximum(stain, run[..., None] * .5)); save('siding', col, h, L, b=(1 - bare) * (1 - nail), dark=.85)


def deck(N=1024, L=2.0):
    r, pid, du, dv, fv = rows(N, 12, 101, .9, 1.9, L); fib, wave, crack = grainy(N, 102, 24); step = L / 12; cup = (1 - (2 * fv - 1) ** 2) * .0016; gap = sm(.0025, .0075, np.minimum(dv, du) + fib * .0004); u, v = grid(N); nail = np.zeros((N, N))
    for k in range(4):
        for o in (.24, .76): nail = np.maximum(nail, 1 - sm(.0042, .006, np.hypot(((u * L - (k + .5) * L / 4) + L / 2) % L - L / 2, (fv - o) * step)))
    knots = np.zeros((N, N)); q = rng(103)
    for _ in range(20): cx, cy, R = q.random(), q.random(), .012 + q.random() * .012; x, y = ((u - cx + .5) % 1 - .5) * L / 1.7, ((v - cy + .5) % 1 - .5) * L; d = np.hypot(x, y) / R; knots = np.maximum(knots, np.clip(1.25 - d, 0, 1)); wave = wave + np.exp(-d * d * .16) * np.sin(d * 5) * .8
    h = gap * (.018 + (per(pid, 104) - .5) * .004) + gap * (cup + wave * .00045 + fib * .00032 - crack * .003 - nail * .0014); t = np.clip(.5 + wave * .13 + fib * .11 + (per(pid, 105) - .5) * .46, 0, 1)[..., None]; col = mix(lin(104, 82, 62), lin(186, 160, 128), t); col = mix(col, lin(70, 48, 34), np.clip(knots, 0, 1)[..., None] * .75) * (1 - crack[..., None] * .55); col = mix(col, lin(74, 58, 50), nail[..., None] * .8); save('deck', col, h, L, dark=.92)


def grain(N=1024, L=1.2):
    fib, wave, crack = grainy(N, 121, 18); u, v = grid(N); knots = np.zeros((N, N)); q = rng(123)
    for _ in range(5): cx, cy, R = q.random(), q.random(), .012 + q.random() * .014; d = np.hypot(((u - cx + .5) % 1 - .5) * L / 1.8, ((v - cy + .5) % 1 - .5) * L) / R; knots = np.maximum(knots, np.clip(1.2 - d, 0, 1)); wave = wave + np.exp(-d * d * .14) * np.sin(d * 5) * .9
    h = wave * .0005 + fib * .0004 - crack * .0034; t = np.clip(.52 + wave * .15 + fib * .13 + spec(N, 1, 6, 124, 1.2) * .08, 0, 1)[..., None]; col = mix(lin(118, 108, 98), lin(204, 194, 180), t); col = mix(col, lin(76, 62, 52), np.clip(knots, 0, 1)[..., None] * .7) * (1 - crack[..., None] * .55); save('grain', col, h, L, N=512, dark=.8)


def shingle(N=1024, L=2.4):
    r, pid, du, dv, fv = rows(N, 11, 131, .1, .24, L); fib, wave, crack = (np.rot90(a) for a in grainy(N, 132, 20)); lift = per(pid, 133); drop = (per(pid, 134) - .5) * .18; f2 = np.clip(fv + drop, 0, 1); edge = sm(.002, .006, du); butt = 1 - sm(.93, .97, f2); split = sm(1.9, 2.6, np.rot90(spec(N, 8, 90, 135, .6, 22, 1)))
    h = edge * butt * (.004 + f2 * .015 + lift * .006) + wave * .0004 + fib * .0003 - split * .004; t = np.clip(.45 + wave * .1 + fib * .1 + (per(pid, 136) - .5) * .75, 0, 1)[..., None]; col = mix(lin(88, 74, 64), lin(172, 152, 132), t); col = mix(col, col * np.array([1.15, .86, .66]), (per(pid, 137) > .7)[..., None] * .7) * (1 - split[..., None] * .5); save('shingle', col, h, L, N=768, dark=.95)


def adobe(N=1024, L=3.2):
    r, pid, du, dv, fv = rows(N, 22, 141, .28, .31, L); e = np.minimum(du, dv) + spec(N, 10, 90, 142, 1.1) * .002; brick = sm(.004, .012, e); fall = spec(N, 1.5, 7, 143, 1.5) + spec(N, 8, 60, 144, 1.1) * .16; gone = sm(1.32, 1.4, fall); lip = np.exp(-((fall - 1.3) / .07) ** 2); trowel = spec(N, 3, 40, 145, 1.2, 1, 2.6); hair = (1 - sm(0, .022, np.abs(spec(N, 2, 18, 146, 1.1)))) * sm(.3, 1.2, spec(N, 1, 4, 147, 1.2))
    g = spec(N, 80, 480, 148, .2); h = (1 - gone) * (.022 + trowel * .0016 + spec(N, 2, 10, 149, 1.4) * .0022 - hair * .003) + gone * (brick * .009 + g * .0006) + lip * .002; wall = mix(lin(198, 172, 138), lin(238, 222, 194), np.clip(.55 + trowel * .1 + spec(N, 1, 8, 150, 1.2) * .13 + g * .03, 0, 1)[..., None]) * (1 - hair[..., None] * .35)
    br = mix(lin(120, 66, 44), lin(186, 116, 78), per(pid, 151)[..., None]); br = mix(lin(150, 124, 98), br, brick[..., None]); save('adobe', mix(wall, br, gone[..., None]), h, L, N=768, dark=.75)


def cliff(N=1024, L=9.0):
    u, v = grid(N); w = spec(N, 1, 8, 161, 1.5) * .016 + spec(N, 6, 40, 162, 1.2) * .004; vv = (v + w) % 1; q = rng(163); cuts = np.sort(np.concatenate([q.random(13), q.random(8)])); n = len(cuts); s = np.searchsorted(cuts, vv); k = s % n; lo = np.where(s == 0, cuts[-1] - 1, cuts[k - 1]); hi = np.where(s == n, cuts[0] + 1, cuts[k]); d = np.minimum(vv - lo, hi - vv) * L; hard = q.random(n)[k]
    uu = (u + spec(N, 3, 40, 165, 1.2) * .006) % 1; slot = np.zeros((N, N)); blk = np.zeros((N, N))  # 每一層岩石各有自己的垂直節理
    for j in range(n):
        m = k == j; c = np.sort(q.random(3 + int(q.random() * 7))); t = np.searchsorted(c, uu[m]); a, b = c[t - 1] - (t == 0), c[t % len(c)] + (t == len(c)); e = np.minimum(uu[m] - a, b - uu[m]) * L; slot[m] = (1 - sm(.0, .05 + .1 * q.random(), e)) * (.35 + .65 * q.random()); blk[m] = q.random(len(c) + 1)[t % len(c)]
    ledge = sm(0, .2, d + spec(N, 6, 60, 164, 1.2) * .03) * (.1 + hard * .34 + blk * .1); lam = spec(N, 20, 200, 166, .7, 10, 1); pit = sm(1.3, 2.4, spec(N, 10, 60, 167, .9)); h = ledge - slot * .16 + lam * .01 + spec(N, 3, 40, 168, 1.5) * .05 - pit * .05
    pal = np.stack([lin(158, 82, 50), lin(196, 116, 70), lin(224, 164, 108), lin(178, 96, 58), lin(234, 196, 146), lin(140, 74, 50)]); a = pal[(q.random(n) * 6).astype(int)[k]]; g = spec(N, 60, 480, 169, .3); col = mix(a, pal.mean(0), .45) * (1 + lam[..., None] * .06 + g[..., None] * .05 + spec(N, 1, 10, 170, 1.2)[..., None] * .06 + (blk[..., None] - .5) * .14); varn = sm(.3, 1.7, spec(N, 2, 24, 171, 1.0, 1, 5)); col = mix(col, lin(84, 50, 38), varn[..., None] * .4) * (1 - slot[..., None] * .4 - pit[..., None] * .25); save('cliff', col, h, L, dark=.75, bump=.8)


ALL = dict(sand=sand, dirt=dirt, gravel=gravel, flag=flag, ashlar=ashlar, siding=siding, deck=deck, grain=grain, shingle=shingle, adobe=adobe, cliff=cliff)
def run(n): ALL[n]()


if __name__ == '__main__':
    want = sys.argv[1:] or list(ALL)
    with Pool(min(4, len(want))) as p: p.map(run, want, 1)
