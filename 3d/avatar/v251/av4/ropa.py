# LODE v252 · ropa como malla propia (se ejecuta dentro de preparar2.py con exec: usa me, arm, hip, cue, L, attr, ...)
# Cada prenda es un CAMPO continuo en metros sobre la pose de reposo (> 0 dentro de la prenda): escote, sisas, cinturilla y
# bajo son curvas suaves, no una selección de vértices. La malla se CORTA exactamente en el nivel 0 (se parten los
# triángulos), así el borde es una línea limpia, y el cuerpo recibe el mismo campo en _ROPA: el shader deja de pintar la
# piel justo por dentro de esa línea. (Antes se elegían vértices y se alisaba el borde: piel y tela no coincidían.)
import bmesh, json
from mathutils.bvhtree import BVHTree
from scipy.sparse import csr_matrix, diags

RO = json.load(open('ropa.json'))
smt = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
mezcla_ = lambda a, b, w: a * (1 - w) + b * w
Mw = np.array(MW); Mi = np.linalg.inv(Mw); esc = 1 / MW.to_scale()[0]   # metros → unidades del objeto
def aCuerpo(P): W = (np.c_[P, np.ones(len(P))] @ Mw.T)[:, :3]; return np.c_[W[:, 0], W[:, 2], -W[:, 1]]
def aObjeto(B): return (np.c_[B[:, 0], -B[:, 2], B[:, 1], np.ones(len(B))] @ Mi.T)[:, :3]
def metrico(f, P, h=5e-4):
    """distancia aproximada (m) al nivel 0 de f: f / |∇f|"""
    g = np.stack([(f(P + h * e) - f(P - h * e)) / (2 * h) for e in np.eye(3)], 1)
    return f(P) / np.maximum(np.linalg.norm(g, axis=1), 1e-3)
_A, _K = L['LeftUpLeg'], L['LeftLeg']; _lm = np.linalg.norm(_K - _A); _ax = (_K - _A) / _lm
_r0 = ADEL - _ax * ADEL.dot(_ax); _r0 = _r0 / np.linalg.norm(_r0)
_r9 = np.array([1.0, 0, 0]); _r9 = _r9 - _ax * _r9.dot(_ax) - _r0 * _r9.dot(_r0); _r9 = _r9 / np.linalg.norm(_r9)
def muslo(P):
    """posición a lo largo del muslo (0 cadera → 1 rodilla) y ángulo (0 delante, 90 por fuera), reflejado al lado izquierdo"""
    q = np.c_[np.abs(P[:, 0]), P[:, 1], P[:, 2]] - _A; t = q @ _ax
    return t / _lm, np.degrees(np.arctan2(q @ _r9, q @ _r0))

# ---------- campos ----------
def campo_short(S):
    def cintura(P): return hip + S['cintura'] - S.get('caidaFrente', 0) * smt((P[:, 2] - L['Hips'][2]) / 0.1 + 0.5) - P[:, 1]
    def bajo(P):
        t, a = muslo(P); d = np.full(len(P), float(S['dobladillo']))
        if S.get('bajoAtras'): d = d + S['bajoAtras'] * smt((np.abs(a) - 60) / 70)    # el glúteo levanta la tela: algo más larga detrás
        return (d - t) * _lm
    return cintura, bajo

def campo_top(T):
    # escote y sisa se describen con el ángulo que rodea el hombro visto de lado (centro cy, cz): 0° delante, 90° la línea
    # del hombro, 180° detrás. Así cada tirante es una cinta continua que pasa de delante a atrás sin cortes.
    cy, cz = hip + T['centro'][0], T['centro'][1]; n = T.get('forma', 2.4)
    E_, S_ = T['escote'], T['sisa']
    def ang(P): t = np.degrees(np.arctan2(P[:, 1] - cy, P[:, 2] - cz)); return np.where(t < -90, t + 360, t)
    def tau(P, k): t = ang(P); return np.where(t < 90, (90 - t) / (90 - k['delante']), (t - 90) / (k['detras'] - 90))
    def abajo(P): return P[:, 1] - (hip + T['abajo'])
    def escote(P):                                       # detrás se estrecha a la vez que la sisa se mete: los tirantes van en diagonal hacia el centro
        s_ = tau(P, E_); ex = E_['x'] - np.where(ang(P) >= 90, E_.get('estrecha', 0) * smt(s_ / 0.75), 0)
        return (np.abs(P[:, 0]) / ex) ** n + s_ ** n - 1
    def sisa(P):
        s_ = tau(P, S_); atras = ang(P) >= 90
        rx = S_['radio'] + np.where(atras, S_['nadador'] * smt(s_ / 0.5), 0)      # espalda nadadora: el hueco se mete hacia el centro
        return (np.maximum(S_['x'] - np.abs(P[:, 0]), 0) / rx) ** n + s_ ** n - 1
    def brazo(P): return np.minimum(T.get('brazo', 0.2) - np.abs(P[:, 0]), cue + 0.09 - P[:, 1])   # ni brazos ni cabeza
    return abajo, escote, sisa, brazo

campos = {}                                         # prenda → función(P en ejes del cuerpo) → metros
if 'short' in RO:
    cS, bS = campo_short(RO['short']); campos[1] = lambda P: np.minimum(cS(P), bS(P))
if 'top' in RO:
    aT, eT, sT, zT = campo_top(RO['top'])
    campos[2] = lambda P: np.minimum(np.minimum(aT(P), zT(P)), np.minimum(np.clip(metrico(eT, P), -.2, .2), np.clip(metrico(sT, P), -.2, .2)))
def campo(P):
    fs = np.stack([campos[k](P) for k in sorted(campos)], 1); ks = np.array(sorted(campos))
    j = fs.argmax(1); return fs[np.arange(len(P)), j], ks[j]

# ---------- el cuerpo: cuánto se mete cada vértice bajo la tela (el shader descarta _ROPA > 0,015) ----------
FC, cualC = campo(co)
# «solape»: cuánta piel se sigue pintando bajo el borde de la tela (short holgado: más, para que no se vea hueco por el bajo)
sol = np.full(len(co), 0.006)
for k, nm in ((1, 'short'), (2, 'top')):
    if nm in RO: sol[cualC == k] = RO[nm].get('solape', 0.006)
if 'short' in RO and 'solapeBajo' in RO['short']:
    sol = np.where((cualC == 1) & (bS(co) < cS(co)), RO['short']['solapeBajo'], sol)
if 'short' in RO and RO['short'].get('suelto'):     # entre las piernas la piel no asoma (los muslos del modelo están unidos ahí)
    sol = np.where(co[:, 1] < hip, mezcla_(0.0, sol, smt((np.abs(co[:, 0]) - 0.01) / 0.035)) * np.where(bS(co) < cS(co), mezcla_(1.0, 0.62, smt((co[:, 2] - 0.0) / 0.05)), 1.0), sol)
if 'short' in RO and RO['short'].get('suelto'):     # sentado o tumbado, la cara interna del muslo se abre más que la tela y asomaba en picos: ahí la piel se corta casi en el bajo
    _t, _a = muslo(co); _in = smt((-_a - 14) / 22) * (1 - smt((-_a - 165) / 12)) * (cualC == 1) * (bS(co) < cS(co))
    sol = np.where(_in > 0, mezcla_(sol, np.minimum(sol, RO['short'].get('solapeDentro', 0.007)), _in), sol)
attr('_ROPA', np.clip(FC, -0.1, 0.2) + 0.015 - sol)
attr('_SHORT', np.full(len(co), -1.0))              # sin ropa pintada: es tela de verdad

# ---------- la malla de tela ----------
# ceñida (top, short de ciclista): copia de la piel cortada en la línea; suelta (short del hombre): prenda construida aparte
_DR = os.environ.get('DIR_ROPA', '../av4')
exec(open(_DR + ('/short_suelto.py' if 'short' in RO and RO['short'].get('suelto') else '/ropa_cenida.py')).read())

# ---------- la piel tapada se mete un poco: junto a la línea de la cintura y en los bordes del top no puede asomar por encima ----------
_hu = RO.get('hundir', 0.004)
if _hu:
    _nb = np.array([v.normal[:] for v in me.data.vertices]); _cerca = (cualC == 2) if 'top' in RO else np.zeros(len(co), bool)
    if 'short' in RO: _cerca = _cerca | ((cualC == 1) & (cS(co) < bS(co)))
    _d = _hu * smt((FC + 0.001) / 0.010) * _cerca; _ob = me.data
    _pos = [k.data for k in _ob.shape_keys.key_blocks] if _ob.shape_keys else []
    for i in np.nonzero(_d > 1e-5)[0]:
        q = Vector(_nb[i]) * (_d[i] * esc); _ob.vertices[i].co -= q
        for k in _pos: k[i].co -= q
    print('ropa: piel hundida bajo la tela', int((_d > 1e-5).sum()))
