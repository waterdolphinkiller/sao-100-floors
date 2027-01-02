"""馬場與拴馬樁的馬。用法：python3 bake-horse.py <輸出資料夾>
身體原點在地面、胸腹中央；頸原點在肩胛、頭原點在頂骨、四肢原點在近端關節並沿 −Y 伸展。毛色用執行期的乘色調整，所以這裡以淺棕為底。"""
import sys, numpy as np
from sculpt import Clay, bake, rgb, noise
COAT, DARK, HOOF, HIDE, BRASS, PINK = 0xa87c58, 0x3a2a20, 0x4a3c30, 0x5b3d25, 0xb98a3c, 0x7a5a4c
def coat(seed, amt=.05): # 毛流：沿身體方向拉長的細紋，加上腹面較淺
    n = noise((96, 96, 96), 1.5, seed); f = noise((96, 96, 96), .6, seed + 1)
    def g(P, N, C, occ): q = (P * [30, 30, 12]).astype(int) % 96; r = (P * [150, 150, 40]).astype(int) % 96; C[:, :3] *= (1 + amt * n[q[:, 0], q[:, 1], q[:, 2]] + amt * .6 * f[r[:, 0], r[:, 1], r[:, 2]])[:, None]; return C
    return g
def body(saddle, tris):
    c = Clay([-.42, .6, -1.0], [.42, 1.72, 1.0], .0125)
    c.loft([[-.82, .1, .12, .15, 1.2], [-.68, .225, .235, .27, 1.21], [-.45, .272, .275, .31, 1.2], [-.16, .285, .245, .36, 1.17], [.12, .288, .24, .395, 1.165], [.36, .262, .3, .38, 1.17], [.56, .215, .27, .35, 1.16], [.74, .12, .17, .2, 1.17]], COAT, None, axis=2, power=2.15, k=.04, rough=.62)
    for k in (-1, 1):
        c.ell([k * .185, 1.13, .42], [.095, .27, .17], COAT, .09, rot=(.25, 0, 0), rough=.62); c.ell([k * .165, 1.1, -.53], [.125, .29, .21], COAT, .1, rot=(-.15, 0, 0), rough=.62); c.ell([k * .19, .98, .46], [.075, .14, .1], COAT, .07, rough=.62); c.ell([k * .1, 1.1, .64], [.09, .13, .08], COAT, .09, rough=.62) # 肩、臀、前臂根、胸
        c.cap([k * .2, 1.3, -.3], [k * .16, 1.38, -.62], .06, .05, COAT, .08, rough=.62)
    c.cap([0, 1.405, -.62], [0, 1.425, .3], .05, .055, COAT, .12, rough=.62); c.cap([0, 1.34, -.78], [0, 1.24, -.86], .05, .035, COAT, .05, rough=.62) # 背脊與尾根
    c.cap([0, 1.3, .52], [0, 1.44, .7], .16, .14, COAT, .08, flat=(0, 1.3), rough=.62) # 頸根
    if saddle: # 鞍墊、皮鞍、肚帶、捲毯
        w = lambda y: np.interp(y, [.98, 1.15, 1.3, 1.44], [.31, .315, .285, .16]).astype(np.float32)
        def pad(x, y, z): top = 1.455 + .02 * (z * 3) ** 2; d = np.maximum(np.abs(np.abs(x) - w(y)) - .016, np.maximum(np.abs(z + .02) - .3, np.maximum(1.04 - y, y - top))); return np.minimum(d, np.maximum(np.maximum(np.abs(y - top) - .014, np.abs(x) - .17), np.abs(z + .02) - .3)) * .7
        c.add(pad, [-.36, 1.03, -.34], [.36, 1.53, .3], 0x7a3a2c, .006, rough=.97) # .97：格紋毯
        for k in (-1, 1): c.slab([k * .325, 1.17, -.02], [.016, .15, .13], HIDE, .01, .012, rot=(0, 0, k * .04), rough=.55); c.cap([k * .335, 1.1, .0], [k * .345, .84, .02], .012, .012, HIDE, .004, flat=(0, 1.6), rough=.55); c.ring([k * .345, .78, .02], .055, .011, 0x8a6a42, .004, rot=(1.57, 0, 0), sq=(1, 1), rough=.6); c.slab([k * .345, .728, .02], [.03, .008, .045], 0x8a6a42, .004, .005, rough=.6)
        c.loft([[-.24, .15, .05, .06, 1.5], [-.16, .175, .055, .05, 1.49], [0, .15, .035, .05, 1.48], [.12, .13, .05, .05, 1.49], [.2, .1, .06, .05, 1.5]], HIDE, None, axis=2, power=2.4, k=.02, rough=.48)
        c.horn([[-.15, 1.52, -.23], [0, 1.63, -.28], [.15, 1.52, -.23]], .02, .02, HIDE, .02, n=9, rough=.48); c.cap([0, 1.54, .18], [0, 1.62, .2], .022, .02, HIDE, .02, rough=.48); c.ell([0, 1.635, .205], [.034, .016, .034], HIDE, .008, rough=.45); c.cap([-.19, 1.53, -.37], [.19, 1.53, -.37], .062, .062, 0x8a8068, .01, rough=.95); [c.ring([x, 1.53, -.37], .063, .008, HIDE, .003, rot=(0, 0, 1.57), rough=.6) for x in (-.1, .1)]
        c.ring([0, 1.12, .05], .318, .016, HIDE, .006, rot=(1.57, 0, 0), sq=(1, 1.08), rough=.6)
    return c.warp(.0016, 1.3, 3).paint(coat(4)).mesh(tris, ao=.9)
def neck(tris): # 往前上方伸出，鬃毛倒向左側
    c = Clay([-.24, -.24, -.24], [.24, .8, .74], .0088); r = np.random.default_rng(5); a, b = np.array([0, -.02, -.02]), np.array([0, .54, .4]); c.horn([a, a * .5 + b * .5 + [0, .04, .0], b], .235, .125, COAT, .03, n=9, flat=(0, 1.75), rough=.62); c.cap([0, -.1, .1], [0, .4, .4], .11, .075, COAT, .07, flat=(0, 1.5), rough=.62)
    for i in range(26):
        t = i / 25; R = .232 - .112 * t; p = a + (b - a) * (t * 1.03) + np.array([0, .6, -.8]) * (R + .022 + .03 * np.sin(t * 3.14)); hw = R / 1.75; L = r.uniform(.2, .3) * (1 - .3 * t); c.horn([p + [-.02, -.02, .01], p + [.04, .035, .0], p + [hw + .045, -.05, .05], p + [hw + .038 + r.uniform(-.008, .012), -L, .1 + r.uniform(-.02, .03)]], .034, .01, DARK, .01, n=9, rough=.5)
    def fl(P, N, C, occ): m = np.clip(1.3 - np.abs(C[:, :3] / np.maximum(occ, .3)[:, None] ** .6 - rgb(DARK)).sum(1) * 4, 0, 1); C[:, :3] *= (1 + m * .3 * np.sin(P[:, 2] * 260 + P[:, 1] * 60))[:, None]; return C
    return c.warp(.0012, 1.3, 7).paint(coat(6)).paint(fl).mesh(tris, ao=.85)
def head(blaze, tris): # 臉朝前下方約 45 度；含籠頭
    c = Clay([-.18, -.52, -.16], [.18, .3, .56], .0066); c.ell([0, -.01, .03], [.09, .115, .12], COAT, .03, rough=.6); c.cap([0, -.0, .08], [0, -.3, .33], .098, .062, COAT, .04, flat=(0, 1.12), rough=.6)
    for k in (-1, 1): c.ell([k * .042, -.13, .07], [.046, .115, .1], COAT, .04, rough=.6); c.ell([k * .066, -.035, .125], [.03, .034, .045], COAT, .03, rough=.6)
    c.ell([0, -.345, .365], [.06, .062, .07], PINK, .035, rough=.7); c.ell([0, -.385, .325], [.042, .035, .05], PINK, .025, rough=.7)
    for k in (-1, 1):
        c.ell([k * .036, -.335, .42], [.013, .02, .016], 0x1a100c, .008, rot=(.4, k * .3, 0), rough=.8, cut=True); c.cap([k * .055, -.385, .37], [k * .05, -.35, .27], .003, .003, 0x2a1a14, .006, rough=.8, cut=True)
        c.ell([k * .084, -.047, .137], [.02, .024, .027], 0x120c08, .002, rough=.06); c.horn([[k * .082, -.02, .106], [k * .1, -.014, .138], [k * .088, -.026, .166]], .008, .006, COAT, .006, n=5, rough=.6) # 眼與眼皮
        c.horn([[k * .05, .08, .0], [k * .068, .15, -.004], [k * .06, .215, .02]], .034, .006, COAT, .02, n=7, flat=(2, 1.4), rough=.65); c.horn([[k * .056, .1, .024], [k * .068, .15, .02], [k * .062, .19, .028]], .014, .004, 0x4a3228, .008, n=5, rough=.8, cut=True)
    for i in range(7): x = (i - 3) * .012; c.horn([[x * .6, .11, -.02], [x, .13, .07], [x * 1.4, .02, .135], [x * 1.6, -.05 - abs(i - 3) * -.008, .15]], .018, .006, DARK, .01, n=7, rough=.5)
    for t, rad, w in ((.72, .083, 1.0), (.08, .112, 1.0)): p = np.array([0, -.0, .08]) * (1 - t) + np.array([0, -.3, .33]) * t; c.ring(p, rad, .0085, HIDE, .003, rot=(-.7, 0, 0), sq=(.92, 1.08), rough=.55)
    for k in (-1, 1): c.horn([[k * .082, .02, .07], [k * .092, -.1, .13], [k * .072, -.205, .27]], .0085, .0085, HIDE, .003, n=8, rough=.55); c.ring([k * .074, -.215, .262], .018, .005, BRASS, .002, rot=(0, 0, 1.57), rough=.3)
    if blaze:
        def white(P, N, C, occ): t = np.clip((.02 - P[:, 1]) / .34, 0, 1); w = np.interp(t, [0, .2, .6, 1], [.004, .026, .016, .03]); m = np.clip((w - np.abs(P[:, 0])) * 160, 0, 1) * (N[:, 2] > .15) * (P[:, 1] < .035) * (np.abs(C[:, :3] - rgb(HIDE)).sum(1) > .25); C[:, :3] += (rgb(0xf4ecdf) * occ[:, None] ** .6 - C[:, :3]) * m[:, None]; return C
        c.paint(white)
    return c.warp(.0008, 1.3, 9).paint(coat(8, .04)).mesh(tris, ao=.8)
def leg(kind, sock, tris):
    if kind == 'fu': c = Clay([-.13, -.54, -.14], [.13, .16, .14], .008); c.cap([0, .06, 0], [0, -.4, 0], .098, .056, COAT, .03, flat=(0, 1.15), rough=.62); c.ell([0, -.46, .004], [.056, .062, .06], COAT, .03, rough=.62); c.ell([.0, -.06, .03], [.07, .16, .08], COAT, .05, rough=.62)
    elif kind == 'hu': c = Clay([-.15, -.56, -.2], [.15, .2, .2], .008); c.cap([0, .06, .0], [0, -.4, -.0], .15, .058, COAT, .04, flat=(0, 1.4), rough=.62); c.ell([0, -.46, -.012], [.05, .064, .072], COAT, .03, rough=.62); c.ell([0, -.03, .05], [.085, .17, .1], COAT, .06, rough=.62)
    else: # 管骨、球節、蹄：原點在腕／飛節，地面在 −.5
        c = Clay([-.09, -.53, -.1], [.09, .09, .14], .0062); c.ell([0, 0, 0], [.046, .06, .052], DARK, .02, rough=.62); c.cap([0, -.03, 0], [0, -.31, 0], .037, .031, DARK, .02, flat=(0, 1.15), rough=.62); c.cap([0, -.08, -.03], [0, -.3, -.026], .014, .015, DARK, .02, rough=.62); c.ell([0, -.335, -.004], [.041, .045, .046], DARK, .02, rough=.62); c.cap([0, -.35, .004], [0, -.42, .034], .034, .038, DARK, .02, rough=.62)
        hoof = lambda x, y, z: np.maximum(np.sqrt((x / 1.) ** 2 + ((z - .045 - (-.42 - y) * .35) / 1.12) ** 2) - np.interp(y, [-.5, -.41], [.066, .046]).astype(np.float32), np.maximum(y + .412, -.5 - y)) * .8
        c.add(hoof, [-.08, -.5, -.05], [.08, -.41, .14], HOOF, .005, rough=.45); [c.horn([[np.sin(a) * .036, -.36, np.cos(a) * .04], [np.sin(a) * .05, -.41, np.cos(a) * .052 + .02], [np.sin(a) * .045, -.445, np.cos(a) * .05 + .03]], .012, .004, DARK, .008, n=5, rough=.7) for a in np.linspace(1.9, 4.4, 7)]
        if sock:
            def white(P, N, C, occ): m = np.clip((-.18 - P[:, 1]) * 30, 0, 1) * (P[:, 1] > -.414); C[:, :3] += (rgb(0xf0e8da) * occ[:, None] ** .6 - C[:, :3]) * m[:, None]; return C
            c.paint(white)
    if kind in ('fu', 'hu'): c.paint(lambda P, N, C, occ: (C.__setitem__((slice(None), slice(0, 3)), C[:, :3] + (rgb(DARK) * occ[:, None] ** .6 - C[:, :3]) * (np.clip((-.3 - P[:, 1]) * 7, 0, 1) * .9)[:, None]), C)[1]) # 往下漸深
    return c.warp(.0008, 1.3, 11).paint(coat(12, .04)).mesh(tris, ao=.8)
def tail(tris):
    c = Clay([-.12, -.92, -.22], [.12, .08, .14], .0085); r = np.random.default_rng(8); c.cap([0, .02, .02], [0, -.16, -.05], .036, .026, DARK, .01, rough=.5)
    for i in range(22): a = i / 22 * 6.283; d = np.array([np.cos(a), 0, np.sin(a)]); R = r.uniform(.4, 1); c.horn([d * .02 + [0, -.02, 0], d * .055 * R + [0, -.2, -.09], d * .1 * R + [0, -.5, -.08], d * .05 * R + [r.uniform(-.015, .015), -r.uniform(.68, .87), -.03]], .027, .008, DARK, .012, n=8, rough=.5)
    return c.paint(lambda P, N, C, occ: (C.__setitem__((slice(None), slice(0, 3)), C[:, :3] * (1 + .3 * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 20 + P[:, 1] * 12))[:, None]), C)[1]).mesh(tris, ao=.85)
if __name__ == '__main__':
    j = dict(horse_body=(body, False, 5200), horse_saddled=(body, True, 8200), horse_neck=(neck, 3400), horse_head=(head, False, 4200), horse_blaze=(head, True, 4200), horse_fu=(leg, 'fu', False, 700), horse_hu=(leg, 'hu', False, 800), horse_low=(leg, 'low', False, 900), horse_sock=(leg, 'low', True, 900), horse_tail=(tail, 1500))
    bake(sys.argv[1] + '/horse.glb', j, ['horse_body', 'horse_saddled', 'horse_neck', 'horse_head', 'horse_blaze', 'horse_tail'])
