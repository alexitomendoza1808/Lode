# LODE · prueba avatar 2 · etiqueta puntos del cuerpo con el músculo de Z-Anatomy más cercano (nube de mapear.py).
import re
import numpy as np
from mathutils.kdtree import KDTree

IDS = ["", "pecho_sup", "pecho_med", "pecho_inf", "delt_ant", "delt_lat", "delt_post", "trap_sup", "trap_med", "dorsal", "romboides",
       "biceps", "triceps", "antebrazo", "abs_sup", "abs_inf", "oblicuos", "gluteos", "cuadriceps", "isquios", "aductores", "pantorrillas"]
# músculos que en Z-Anatomy llevan encima una lámina (aponeurosis, cintilla o músculo delgado): si el preferido está justo debajo, gana
PREF = [(r'^External abdominal oblique', r'^Rectus abdominis', 0.025), (r'^Iliotibial tract', r'^Vastus lateralis', 0.03)]
FUERA = ('Hand', 'Foot', 'ToeBase', 'Head')


def _kd(P, idx=None):
    if idx is None: idx = np.arange(len(P))
    t = KDTree(len(idx))
    for i, k in enumerate(idx): t.insert(P[k], i)
    t.balance(); return t


class Etiquetador:
    def __init__(self, npz):
        d = np.load(npz, allow_pickle=True)
        self.Q, self.L, self.app, self.fib = d['Q'], d['L'], d['app'], d['fib']
        self.nombres = [str(n) for n in d['nombres']]
        self.kd = _kd(self.Q); self.kr = _kd(d['RB'])
        self.pref = []
        for a, b, m in PREF:
            ids = [k for k, n in enumerate(self.nombres) if re.search(b, n)]
            sel = np.nonzero(np.isin(self.L, ids))[0]
            self.pref.append((re.compile(a), _kd(self.Q, sel), self.L[sel], m))

    def etiquetar(self, V, dom, hip, cue, xh, pezon=None, dmax=0.06):
        """V: puntos (Blender); dom: hueso dominante sin prefijo; hip/cue: altura de Hips/Neck; xh: |x| del hombro.
        Devuelve mus (id app), fino (músculo de Z-Anatomy o -1) y fibc (coordenada de estrías)."""
        N = len(V); mus = np.zeros(N); fino = np.full(N, -1); fibc = np.zeros(N)
        I = IDS.index
        for i in range(N):
            dd = dom[i].replace('Left', '').replace('Right', '')
            if not dd or dd.startswith(FUERA): continue
            _, j, dist = self.kd.find(V[i])
            if dist > dmax: continue
            k = self.L[j]
            for pat, t, lab, mg in self.pref:
                if pat.search(self.nombres[k]):
                    _, j2, d2 = t.find(V[i])
                    if d2 < dist + mg: k = lab[j2]; dist = d2
            if pezon is not None and V[i, 1] < 0 and pezon[1] - 0.055 < V[i, 2] < pezon[1] + 0.1 and abs(V[i, 0]) < pezon[0] + 0.07 \
                    and re.match(r'^(Rectus abdominis|External abdominal oblique|Serratus anterior)', self.nombres[k]):
                # borde bajo del pectoral: MakeHuman (con más pecho) lo tiene más abajo que Z-Anatomy
                k = self.nombres.index('Sternocostal head of pectoralis major muscle.' + ('l' if V[i, 0] > 0 else 'r'))
            fino[i] = k
            a = self.app[k]
            if a == I('trap_med'):
                _, _, dr = self.kr.find(V[i])
                if dr < dist + 0.022: a = I('romboides')
            mus[i] = a
            f = self.fib[k]; fb = np.array([f[0], f[2], -f[1]]); pb = np.array([V[i, 0], V[i, 2], -V[i, 1]])
            perp = np.cross(fb, [0, 0, 1.0])
            if np.linalg.norm(perp) < 1e-3: perp = np.cross(fb, [1.0, 0, 0])
            fibc[i] = pb.dot(perp / np.linalg.norm(perp))
        # recto abdominal: abajo del ombligo (primer tercio de su altura) = abs_inf, arriba = abs_sup
        for s in (1, -1):
            m = (mus == -1) & (np.sign(V[:, 0]) == s)
            if m.sum() < 5: continue
            z = V[m, 2]; u = (z - np.percentile(z, 1)) / (np.percentile(z, 99) - np.percentile(z, 1))
            mus[m] = np.where(u > 0.34, I('abs_sup'), I('abs_inf'))
        mus[mus == -1] = I('abs_sup')
        PEC = [I('pecho_sup'), I('pecho_med'), I('pecho_inf')]
        for s in (1, -1):
            m = np.isin(mus, PEC) & (np.sign(V[:, 0]) == s) & (np.abs(V[:, 0]) < xh)
            if m.sum() < 10: continue
            z = V[m, 2]; u = (z - np.percentile(z, 2)) / (np.percentile(z, 98) - np.percentile(z, 2))
            mus[m] = np.where(u > 0.6, PEC[0], np.where(u < 0.22, PEC[2], PEC[1]))
        return mus, fino, fibc


def dominante(me, huesos):
    gn = [g.name for g in me.vertex_groups]
    dom = []
    for v in me.data.vertices:
        gs = [g for g in v.groups if g.weight > 0 and gn[g.group] in huesos]
        dom.append(gn[max(gs, key=lambda g: g.weight).group].replace('mixamorig:', '') if gs else '')
    return dom
