# Figura fit para el avatar mujer (sobre la escultura Alto en pose A, antes del rig): menos surcos de estudio anatómico,
# glúteos más redondos y levantados, piernas algo más gruesas; todo simétrico. Lee bajo_orig.blend y escribe bajo.blend.
import bpy, os, numpy as np
from scipy.sparse import csr_matrix, diags
from scipy.spatial import cKDTree
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('bajo_orig.blend'))
hi = bpy.data.objects['Alto']; lo = bpy.data.objects['Cuerpo']
H = np.array([v.co[:] for v in hi.data.vertices]); H0 = H.copy(); n = len(H)
ed = np.array([e.vertices[:] for e in hi.data.edges])
A = csr_matrix((np.ones(2 * len(ed)), (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), shape=(n, n))
Dinv = diags(1 / np.maximum(A.sum(1).A1, 1)); W = Dinv @ A
x, y, z = H[:, 0], H[:, 1], H[:, 2]; ax = np.abs(x)
def suave(t): t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)
def banda(v, a, b, c, d): return suave((v - a) / (b - a)) * (1 - suave((v - c) / (d - c)))
# máscara de suavizado: glúteos (fuerte), piernas (media), abdomen y cadera (ligera); nada en manos, pies ni cara
piernas = banda(z, 0.06, 0.14, 0.86, 0.96) * (ax < 0.25)
gluteo = banda(z, 0.78, 0.86, 1.06, 1.14) * (y > -0.02) * (ax < 0.22)
torso = banda(z, 0.86, 0.95, 1.22, 1.3) * (ax < 0.2)
brazos = suave((ax - 0.15) / 0.03) * banda(z, 1.06, 1.1, 1.5, 1.55)
pecho = banda(z, 1.2, 1.28, 1.45, 1.52) * (ax < 0.17)
cuello = banda(z, 1.42, 1.47, 1.58, 1.63) * (ax < 0.09)
m = np.maximum.reduce([piernas * E('KP', 0.75), gluteo * E('KG', 1.0), torso * E('KT', 0.45), brazos * E('KA', 0.55), pecho * E('KS', 0.35), cuello * E('KC', 0.6)])
# quita el detalle medio (surcos entre músculos) y devuelve el volumen perdido con el detalle muy suavizado
it = int(E('IT', 60))
def lap(X, k):
    for _ in range(k): X = X + (0.5 * m)[:, None] * (W @ X - X)
    return X
S = lap(H, it); Dd = H - S
H = S + lap(Dd, it)
# glúteos: más redondos y un poco levantados (empuje desde un centro interior a cada lado)
G = E('GL', 0.014)
for s in (1, -1):
    c = np.array([s * 0.078, 0.035, 0.955])
    q = H - c; r = np.linalg.norm(q, axis=1); u = q / np.maximum(r, 1e-6)[:, None]
    RG = E('RGL', 0.075)
    w = np.exp(-(((H[:, 0] - c[0]) / RG) ** 2 + ((H[:, 2] - 0.965) / (RG * 1.13)) ** 2)) * (H[:, 1] > 0.0) * suave((H[:, 1] - 0.0) / 0.06)
    H += (G * w)[:, None] * u
    H[:, 2] += 0.006 * w * suave((0.95 - H[:, 2]) / 0.06)  # levanta el pliegue
# v248 reloj de arena: cadera más ancha a la altura del trocánter y cintura un poco más fina (solo el tronco, |x| < 0.16)
CAD = E('CADERA', 0.0)
if CAD:
    w = banda(H[:, 2], 0.76, 0.9, 0.97, 1.13) * suave((np.abs(H[:, 0]) - 0.04) / 0.1) * (np.abs(H[:, 0]) < 0.24)
    H[:, 0] += CAD * w * np.sign(H[:, 0])
CIN = E('CINTURA', 0.0)
if CIN:
    w = banda(H[:, 2], 1.04, 1.17, 1.23, 1.33) * (np.abs(H[:, 0]) < 0.16)
    H[:, 0] *= 1 - CIN * w
    H[:, 1] = H[:, 1] * (1 - 0.5 * CIN * w) + 0.004 * w  # algo menos de profundidad, sin mover la espalda
# piernas más gruesas: radial desde el eje de cada pierna (centroide por altura), menos por dentro (no chocan los muslos)
for s in (1, -1):
    lado = (H[:, 0] * s > 0.01) & (H[:, 2] < 0.9) & (H[:, 2] > 0.0)
    zs = np.linspace(0.0, 0.9, 46); cx = []; cy = []
    for a, b in zip(zs, zs[1:]):
        k = lado & (H[:, 2] >= a) & (H[:, 2] < b) & (np.abs(H[:, 0]) < 0.25)
        cx.append(np.median(H[k, 0]) if k.sum() > 10 else s * 0.09); cy.append(np.median(H[k, 1]) if k.sum() > 10 else 0.03)
    zm = (zs[:-1] + zs[1:]) / 2; CX = np.interp(H[:, 2], zm, cx); CY = np.interp(H[:, 2], zm, cy)
    fm = E('MUSLO', 0.075) * banda(H[:, 2], 0.5, 0.62, 0.8, 0.9)        # muslo
    fr = E('RODILLA', 0.035) * banda(H[:, 2], 0.42, 0.47, 0.5, 0.58)
    fp = E('PANT', 0.05) * banda(H[:, 2], 0.12, 0.25, 0.36, 0.46)      # pantorrilla
    f = np.maximum.reduce([fm, fr, fp]) * lado
    dx = H[:, 0] - CX; dy = H[:, 1] - CY
    med = suave((-dx * s) / 0.04)                                       # lado interior del muslo: la mitad
    f = f * (1 - 0.55 * med)
    H[:, 0] += f * dx; H[:, 1] += f * dy
# simetría exacta: cada vértice promedia con el espejo del otro lado
kd = cKDTree(H0 * [-1, 1, 1]); _, j = kd.query(H0)
H = 0.5 * (H + H[j] * [-1, 1, 1])
D = H - H0
print('desplazamiento mm: media', np.linalg.norm(D, axis=1).mean() * 1000, 'máx', np.linalg.norm(D, axis=1).max() * 1000)
for v, p in zip(hi.data.vertices, H): v.co = p
hi.data.update()
# la malla ligera sigue a la escultura (desplazamiento del vértice alto más cercano)
L = np.array([v.co[:] for v in lo.data.vertices]); _, jl = cKDTree(H0).query(L)
for v, p in zip(lo.data.vertices, L + D[jl]): v.co = p
lo.data.update()
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('bajo.blend'))
