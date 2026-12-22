# v252 · Ilustración del cuádriceps (referencia «DESPUÉS»): una sola imagen para los dos avatares y las dos piernas.
# Eje x = ángulo alrededor del muslo respecto a la rótula (0 = delante, + hacia fuera), de U0 a U1 grados.
# Eje y = altura t (0 = rodilla, 1 = articulación de la cadera), de T0 a T1. RGB = color de la luz; A = cobertura (0 = piel).
# Uso: python3 cuadriceps.py <salida.webp> [vista.png]
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as gf, map_coordinates
from scipy.interpolate import splprep, splev

U0, U1, T0, T1 = -122., 132., -.16, 1.04
W, H, SS = 512, 704, 2
w, h = W * SS, H * SS
DEG = .135                                 # cm de piel por grado (radio ≈ 7,7 cm)
ALTO = 38.                                 # cm entre rodilla y cadera
px = lambda a: (a - U0) / (U1 - U0) * w
py = lambda t: (T1 - t) / (T1 - T0) * h
X, Y = np.meshgrid(np.arange(w) + .5, np.arange(h) + .5)
A = U0 + X / w * (U1 - U0); T = T1 - Y / h * (T1 - T0)
CMX, CMY = (U1 - U0) * DEG / w, (T1 - T0) * ALTO / h     # cm por píxel (casi cuadrados)
rng = np.random.default_rng(4)

def forma(pts, suave=0.):
    p = np.array(pts, float); q = np.c_[px(p[:, 0]), py(p[:, 1])]; q = np.vstack([q, q[:1]])
    tck, _ = splprep(q.T, s=suave, per=True, k=3); c = np.array(splev(np.linspace(0, 1, 900), tck)).T
    k = Image.new('1', (w, h)); ImageDraw.Draw(k).polygon([tuple(v) for v in c], fill=1); m = np.array(k)
    return edt(m, sampling=(CMY, CMX)) - edt(~m, sampling=(CMY, CMX))     # cm: + dentro

s = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1))

def hebras(ang, curva, escala, largo, semilla):
    """estrías finas a lo largo de un campo de direcciones (LIC corto, a resolución final y ampliado). 0 = hacia arriba"""
    r = np.random.default_rng(semilla); n = gf(r.standard_normal((H, W)), escala); n /= n.std()
    an = np.broadcast_to(ang + curva, (h, w))[SS // 2::SS, SS // 2::SS]; dx, dy = np.sin(an), -np.cos(an)
    ys, xs = np.mgrid[0:H, 0:W].astype(float); acc = np.zeros((H, W)); lee = lambda f, y, x: map_coordinates(f, (y, x), order=1, mode='nearest')
    for sg in (1, -1):
        x, y = xs.copy(), ys.copy()
        for k in range(largo):
            ux, uy = lee(dx, y, x), lee(dy, y, x); x += sg * ux * 2.; y += sg * uy * 2.
            acc += lee(n, y, x) * (1 - k / (largo + 2))
    acc -= gf(acc, 9.); acc /= acc.std(); f = np.clip(acc * .27 + .5, 0, 1)
    return np.asarray(Image.fromarray((f * 65535).astype('int32')).resize((w, h), 2), float) / 65535.

# ── cabezas (ángulo°, t), pierna izquierda: − = hacia dentro ──
RF = forma([(-10, .20), (-18, .31), (-26, .45), (-31, .62), (-29, .82), (-16, 1.02), (4, 1.12), (26, 1.02), (37, .82), (38, .62), (31, .44), (21, .30), (12, .20), (1, .165)])
VM = forma([(-31, .76), (-27, .61), (-21, .45), (-14, .31), (-11.5, .20), (-12.5, .085), (-22, -.01), (-44, -.05), (-67, -.028), (-82, .06), (-84, .21), (-72, .37), (-54, .53), (-39, .68)])
VL = forma([(26, .075), (17, .14), (15, .22), (22, .32), (31, .46), (37, .62), (37, .80), (30, 1.0), (30, 1.14), (80, 1.14), (112, 1.0), (121, .75), (119, .50), (107, .32), (85, .19), (57, .10), (38, .045)])
VL2 = forma([(52, .15), (55, .32), (61, .53), (63, .80), (56, 1.14), (128, 1.14), (123, .75), (121, .50), (109, .32), (87, .19), (66, .115)])   # banda externa del vasto
SA = forma([(-6, 1.14), (-20, .94), (-31, .75), (-44, .60), (-62, .44), (-76, .29), (-82, .14), (-84, -.02), (-90, -.10), (-99, -.06), (-100, .10), (-96, .27), (-84, .44), (-68, .59), (-52, .74), (-39, .92), (-26, 1.14)])
AD = forma([(-20, 1.14), (-34, .88), (-52, .68), (-72, .51), (-92, .33), (-110, .30), (-120, .6), (-118, .9), (-100, 1.14)])
TE = forma([(-11, .255), (-14, .15), (-17, .06), (-20, -.02), (-15, -.09), (0, -.115), (17, -.09), (22, -.02), (18, .06), (14, .15), (12, .255), (0, .29)])

def lin(c): c = np.array(c) / 255.; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
OSC, MED, CLA, ORI, CRE = map(lin, [(150, 40, 20), (206, 72, 42), (240, 120, 78), (255, 205, 160), (255, 226, 176)])
img = np.zeros((h, w, 3)); cob = np.zeros((h, w))

def cabeza(D, fib, claro=0., grad=0., prof=2.2, grosor=.14, orla=1., luz=(-.35, .5), alto=1.):
    """pinta una cabeza: cúpula sombreada + estrías + filo claro; D en cm"""
    global img, cob
    m = s(-.04, .05, D)
    cup = np.sqrt(np.clip(1 - (1 - np.clip(D / prof, 0, 1)) ** 2, 0, 1))                 # cúpula 0 (borde) → 1 (vientre)
    cs = gf(cup, 5 * SS); gy, gx = np.gradient(cs)
    som = np.clip(.5 + 26 * SS * (gx * -luz[0] * -1 + gy * -luz[1] * -1) * .5, 0, 1)      # luz desde arriba-dentro
    v = np.clip(.20 + .34 * cup + .30 * (som - .5) + .40 * (fib - .5) + claro + grad, 0, 1)[..., None]
    c = np.where(v < .5, OSC + (MED - OSC) * (v / .5), MED + (CLA - MED) * ((v - .5) / .5))
    f = np.exp(-(np.clip(D, 0, 9) / grosor) ** 2) * orla + .5 * np.exp(-np.clip(D, 0, 9) / .5) * orla
    f = np.clip(f, 0, 1)[..., None]
    c = c * (1 - f) + ORI * f
    # sombra que la cabeza deja sobre lo que hay debajo
    so = (np.exp(-np.clip(-D, 0, 9) / .28) * (D < 0) * .42 * (cob > .3))[..., None]
    img = img * (1 - so) + OSC * .55 * so
    img = img * (1 - m[..., None]) + c * m[..., None]; cob = np.maximum(cob, m * alto)

rad = np.deg2rad
# estrías: 0 = vertical; + = hacia fuera al subir
fRF = hebras(np.zeros((h, w)) + rad(0), rad(1.05) * (A - 2) / 28 * s(.2, .9, T) - rad(.4) * (A - 2) / 20 * (1 - s(.15, .4, T)), .62, 20, 1)
fVM = hebras(np.full((h, w), rad(-40.)), -rad(26.) * (.2 - T) / .3, .62, 18, 2)
fVL = hebras(np.full((h, w), rad(19.)), -rad(10.) * (T - .4), .62, 20, 3)
fSA = hebras(np.full((h, w), rad(33.)), rad(14.) * (T - .5), .62, 22, 5)
fAD = hebras(np.full((h, w), rad(-42.)), 0 * T, .62, 18, 6)
# fondo entre cabezas: fascia rojo oscuro (sin huecos de piel)
base = np.maximum.reduce([RF, VM, VL, SA]); R = 1.7
hinch = edt(base < 0, sampling=(CMY, CMX)) <= R; cierre = edt(hinch, sampling=(CMY, CMX)) > R          # cierre: solo rellena entre cabezas
fond = gf(cierre.astype(float), 1. * SS) * s(.13, .24, T)
img = img * (1 - fond[..., None]) + (OSC * .5 + MED * .4) * fond[..., None]; cob = np.maximum(cob, fond)
cabeza(AD, fAD, claro=.05, prof=3.2, orla=.35, alto=.75)
cabeza(VL, fVL, claro=.05, prof=3.0)
cabeza(VL2, fVL, claro=.10, prof=2.6, orla=.8)
cabeza(RF, fRF, claro=.02, grad=.26 * (s(.35, .8, T) - .45), prof=2.9, orla=.75 * s(.20, .33, T))
cabeza(VM, fVM, claro=.0, grad=.42 * (s(.0, .42, T) - .5), prof=3.4, grosor=.16, orla=1.)
cabeza(SA, fSA, claro=.12, prof=1.0, grosor=.09, orla=.85, alto=.92)
# plumas claras que nacen en el tendón (abajo) y en lo alto del recto
pl = s(.0, .5, RF) * np.clip((fRF - .42) * 3., 0, 1)
arr = pl * s(.7, 1.05, T) * .42; aba = pl * (1 - s(.17, .40, T)) * .9
for k, c in ((arr, CRE), (aba, lin((255, 214, 140)))): img = img * (1 - k[..., None]) + c * k[..., None]
# tendón del cuádriceps y rótula: amarillo cálido arriba → crema → piel
m = s(-.25, .35, TE) * (VM < .02) * (VL < .02); m = gf(m.astype(float), 1.2 * SS) * (1 - s(.10, .285, T) * np.clip(1.25 - 1.1 * fRF, 0, 1))   # arriba se deshace en hebras dentro del recto
q = s(-.02, .10, T)[..., None]; q2 = s(.10, .25, T)[..., None]; ct = (lin((255, 238, 220)) * (1 - q) + lin((252, 214, 150)) * q) * (1 - q2) + lin((246, 158, 84)) * q2
hb = .9 + .16 * (fRF[..., None] - .5); img = img * (1 - m[..., None]) + ct * hb * m[..., None]
cob *= 1 - (1 - s(.0, .26, T)) * (SA > -.1) * (VM < 0)          # el sartorio se funde bajo la rodilla
cob = np.maximum(cob * (1 - m), m * s(-.10, .13, T) * .9)
# resplandor suave sobre la piel de alrededor (se funde): cobertura baja y color cálido
fuera = np.clip(-np.maximum.reduce([VM, VL, RF, SA]), 0, 99)
hal = .46 * s(-.13, .02, T) * np.exp(-fuera / 1.3) * (1 - cob); tot = np.clip(cob + hal, 0, 1)
img = np.where(tot[..., None] > 1e-4, (img * cob[..., None] + lin((255, 178, 130)) * hal[..., None]) / np.maximum(cob + hal, 1e-4)[..., None], lin((255, 178, 130)))
# desvanecido lateral interno (aductor → piel) y arriba (bajo el short)
tot *= s(-119, -92, A) * (1 - s(112, 128, A)) * s(-.15, -.06, T)

def bajar(a): return a.reshape(H, SS, W, SS, -1).mean((1, 3))
im = bajar(img); al = bajar(tot)[..., 0]
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 0, 1) ** (1 / 2.4) - .055)
rgb = (np.clip(srgb(im), 0, 1) * 255 + .5).astype('uint8')
out = Image.fromarray(np.dstack([rgb, (al * 255 + .5).astype('uint8')]), 'RGBA')
out.save(sys.argv[1], quality=88, method=6, alpha_quality=90, exact=True)
if len(sys.argv) > 2:
    f = Image.new('RGB', (W * 2, H), (205, 206, 210)); f.paste(out, (0, 0), out); f.paste(Image.fromarray(rgb), (W, 0)); f.save(sys.argv[2])
