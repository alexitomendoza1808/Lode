# LODE · prueba avatar 2 · opción 1: los músculos trabajados como PIEZAS aparte sobre un maniquí gris liso.
# Cada pieza sale de la huella de un músculo de Z-Anatomy sobre el cuerpo (subdividido), se levanta con un abombado que
# baja a cero en sus bordes (surcos entre piezas) y hereda los pesos del cuerpo (va con el mismo rig).
# Guarda por vértice: _FC (coordenada de estrías: ángulo alrededor de la inserción, en metros), _TEND (tendón 0..1),
# _PIEZA (músculo). Uso: python -I piezas.py <humano_n.blend> <mapa.npz> <salida.blend> <nivel_subdiv> [glb_app]
import sys, os, re, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy, bmesh
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
from etiquetas import Etiquetador, dominante
SRC, MAPA, SAL, NIV = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]); GLB = sys.argv[5] if len(sys.argv) > 5 else None
E = Etiquetador(MAPA)
bpy.ops.wm.open_mainfile(filepath=SRC)
sc = bpy.context.scene
rig = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]; cuerpo = [o for o in bpy.data.objects if o.type == 'MESH'][0]
def cab(n): return np.array(rig.matrix_world @ rig.data.bones['mixamorig:' + n].head_local)
hip, cue, xh = cab('Hips')[2], cab('Neck')[2], abs(cab('LeftArm')[0])

# ---- maniquí: cabeza sin rasgos (alisado fuerte de toda la cabeza, orejas incluidas)
md0 = cuerpo.data
gh = cuerpo.vertex_groups['mixamorig:Head'].index; gn = cuerpo.vertex_groups['mixamorig:Neck'].index
wh = np.zeros(len(md0.vertices))
for v in md0.vertices:
    for g in v.groups:
        if g.group == gh: wh[v.index] += g.weight
        if g.group == gn: wh[v.index] += 0.4 * g.weight
co = np.array([v.co[:] for v in md0.vertices])
ed = np.array([e.vertices[:] for e in md0.edges])
deg = np.bincount(ed.ravel(), minlength=len(co)).astype(float)
k = np.clip((wh - 0.25) * 2.0, 0, 1)[:, None]
def lap(c):
    s = np.zeros_like(c); np.add.at(s, ed[:, 0], c[ed[:, 1]]); np.add.at(s, ed[:, 1], c[ed[:, 0]])
    return s / np.maximum(deg, 1)[:, None] - c
for it in range(140):
    co = co + 0.6 * k * lap(co); co = co - 0.63 * k * lap(co)
for v, c in zip(md0.vertices, co): v.co = c
md0.update()

# ---- copia subdividida para las piezas
def copia_sub(niv):
    o = cuerpo.copy(); o.data = cuerpo.data.copy(); sc.collection.objects.link(o)
    for m in list(o.modifiers):
        if m.type != 'ARMATURE': o.modifiers.remove(m)
    arm_mod = [m for m in o.modifiers if m.type == 'ARMATURE']
    for m in arm_mod: o.modifiers.remove(m)
    if niv:
        s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = niv
        bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s')
    return o

# músculos trabajados en el remo (como la referencia: espalda, deltoides y tríceps)
TRABAJADOS = r'^(Latissimus dorsi|Teres major|Teres minor|Infraspinatus|(Descending|Transverse|Ascending) part of trapezius|(Clavicular|Acromial|Scapular spinal) part of deltoid|(Long|Lateral|Medial) head of triceps brachii)'
sh = cab('LeftArm'); el = cab('LeftForeArm')
def insercion(nombre, s):
    m = lambda p: p * np.array([s, 1, 1])
    if re.match(r'^(Latissimus|Teres major)', nombre): return m(sh + 0.17 * (el - sh) + np.array([0, -0.02, -0.01]))
    if nombre.startswith('Descending'): return m(sh + np.array([-0.05, 0.02, 0.03]))
    if nombre.startswith('Transverse'): return m(sh + np.array([-0.07, 0.05, 0.0]))
    if nombre.startswith('Ascending'): return m(np.array([sh[0] - 0.12, sh[1] + 0.07, sh[2] - 0.06]))
    if 'deltoid' in nombre: return m(sh + 0.42 * (el - sh))
    if re.match(r'^(Infraspinatus|Teres minor)', nombre): return m(sh + np.array([0.01, 0.03, 0.0]))
    if 'triceps' in nombre: return m(el + 0.03 * (el - sh) / np.linalg.norm(el - sh))
    return None
GROSOR = {'Latissimus': (0.011, 0.05), 'Teres': (0.012, 0.03), 'Infraspinatus': (0.011, 0.035), 'trapezius': (0.009, 0.04),
          'deltoid': (0.017, 0.04), 'triceps': (0.016, 0.03)}

def piezas(o):
    md = o.data; n = len(md.vertices)
    co = np.empty(n * 3, np.float32); md.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(float)
    Mw = np.array(o.matrix_world); V = co @ Mw[:3, :3].T + Mw[:3, 3]
    dom = dominante(o, {b.name for b in rig.data.bones})
    mus, fino, fibc = E.etiquetar(V, dom, hip, cue, xh, dmax=0.12)
    sel = np.array([fino[i] >= 0 and bool(re.match(TRABAJADOS, E.nombres[fino[i]])) for i in range(n)])
    ed = np.empty(len(md.edges) * 2, np.int32); md.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
    a, b = ed[:, 0], ed[:, 1]; ln = np.linalg.norm(V[a] - V[b], axis=1)
    lab = np.where(sel, fino, -1)
    import collections
    print('antes', collections.Counter(E.nombres[k][:22] for k in lab if k >= 0).most_common(30))
    # rellenar la espalda: lo que queda sin pieza entre los músculos trabajados toma la pieza vecina (Z-Anatomy deja ahí
    # músculos que no se trabajan o huecos por el ajuste del torso)
    dd_ = np.array([d.replace('Left', '').replace('Right', '') for d in dom])
    eleg = (V[:, 1] > -0.01) & np.isin(dd_, ['Spine', 'Spine1', 'Spine2', 'Shoulder', 'Neck', 'Arm']) & (V[:, 2] > hip + 0.12) & (V[:, 2] < sh[2] + 0.06)
    for it in range(45):
        libre = eleg & (lab < 0)
        if not libre.any(): break
        cand = np.full(n, -1)
        ea = libre[a] & (lab[b] >= 0); cand[a[ea]] = lab[b[ea]]
        eb_ = libre[b] & (lab[a] >= 0); cand[b[eb_]] = lab[a[eb_]]
        nuevo = cand >= 0; lab[nuevo] = cand[nuevo]
    # limpiar etiquetas: difusión de la pertenencia a cada pieza (bordes suaves, sin dientes)
    uni = np.unique(lab); idx = np.searchsorted(uni, lab)
    Aj = csr_matrix((np.ones(2 * len(a)), (np.concatenate([a, b]), np.concatenate([b, a]))), shape=(n, n))
    Aj = csr_matrix(Aj.multiply(1.0 / np.asarray(Aj.sum(1)).ravel()[:, None]))
    M = np.zeros((n, len(uni)), np.float32); M[np.arange(n), idx] = 1
    for it in range(70): M = 0.5 * M + 0.5 * (Aj @ M)
    lab = uni[M.argmax(1)]
    from scipy.sparse.csgraph import connected_components
    mismo = lab[a] == lab[b]
    Gc = csr_matrix((np.ones(mismo.sum()), (a[mismo], b[mismo])), shape=(n, n))
    nc, comp = connected_components(Gc, directed=False)
    tam = np.bincount(comp)
    lab[(tam[comp] < 150) & (lab >= 0)] = -1
    for it in range(60):  # segunda pasada de relleno (huecos que dejaron las islas)
        libre = eleg & (lab < 0)
        if not libre.any(): break
        cand = np.full(n, -1)
        ea = libre[a] & (lab[b] >= 0); cand[a[ea]] = lab[b[ea]]
        eb_ = libre[b] & (lab[a] >= 0); cand[b[eb_]] = lab[a[eb_]]
        nuevo = cand >= 0; lab[nuevo] = cand[nuevo]
    print('después', collections.Counter(E.nombres[k][:22] for k in lab if k >= 0).most_common(30))
    # anillo exterior de 3 vueltas: se marca para fundirse con el maniquí
    nucleo = lab >= 0
    for it in range(3):
        libre = lab < 0; cand = np.full(n, -1)
        ea = libre[a] & (lab[b] >= 0); cand[a[ea]] = lab[b[ea]]
        eb_ = libre[b] & (lab[a] >= 0); cand[b[eb_]] = lab[a[eb_]]
        lab[cand >= 0] = cand[cand >= 0]
    borde = np.zeros(n, bool); x = lab[a] != lab[b]; borde[a[x]] = True; borde[b[x]] = True
    G = csr_matrix((np.concatenate([ln, ln]), (np.concatenate([a, b]), np.concatenate([b, a]))), shape=(n, n))
    dist = dijkstra(G, directed=False, indices=np.nonzero(borde)[0], min_only=True, limit=0.08)
    dist[~np.isfinite(dist)] = 0.08
    afuera = np.nonzero(~nucleo)[0]
    dout = dijkstra(G, directed=False, indices=afuera, min_only=True, limit=0.03) if len(afuera) else np.full(n, 0.03)
    dout[~np.isfinite(dout)] = 0.03
    FUNDE = np.clip(dout / 0.014, 0, 1)   # 0 en el borde exterior, 1 dentro de la pieza
    nr = np.empty(n * 3, np.float32); md.vertices.foreach_get('normal', nr); nr = nr.reshape(-1, 3)
    h = np.zeros(n); FC = np.zeros(n); TEND = np.zeros(n); FT = np.zeros(n)
    for kk in np.unique(lab[lab >= 0]):
        nm = E.nombres[kk]; m = lab == kk
        T, R = next((v for k_, v in GROSOR.items() if k_ in nm), (0.009, 0.035))
        s = np.clip(dist[m] / R, 0, 1); h[m] = 0.0012 + T * (1 - (1 - s) ** 2.2)
        lado = 1 if nm.endswith('.l') else -1
        ins = insercion(nm, lado)
        P = V[m]; cen = P.mean(0); nmed = nr[m].mean(0); nmed /= np.linalg.norm(nmed)
        e1 = cen - ins; r0 = np.linalg.norm(e1); e1 = e1 - nmed * e1.dot(nmed); e1 /= np.linalg.norm(e1); e2 = np.cross(nmed, e1)
        q = P - ins
        FC[m] = np.arctan2(q @ e2, q @ e1) * r0
        dd = np.linalg.norm(q, axis=1); FT[m] = (dd - dd.min()) / (dd.max() - dd.min() + 1e-6)   # 0 en la inserción
        # tendones (zonas blancas)
        if 'triceps' in nm and nm.startswith('Long'):
            TEND[m] = np.clip((0.22 - FT[m]) / 0.1, 0, 1)
        if 'trapezius' in nm:
            TEND[m] = np.clip((0.02 - np.abs(P[:, 0])) / 0.012, 0, 1) * np.clip((P[:, 2] - (sh[2] - 0.16)) / 0.04, 0, 1)
        if nm.startswith('Latissimus'):
            TEND[m] = np.clip((0.05 - np.abs(P[:, 0])) / 0.025, 0, 1) * np.clip(((hip + 0.22) - P[:, 2]) / 0.06, 0, 1)
    # nuevo objeto con solo las caras de las piezas
    bm = bmesh.new(); bm.from_mesh(md); bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
    fuera = [f for f in bm.faces if not all(lab[v.index] >= 0 for v in f.verts)]  # las caras entre dos piezas quedan: son el surco
    for v in bm.verts: v.co = v.co + bm.verts[v.index].normal * float(h[v.index]) if lab[v.index] >= 0 else v.co
    # atributos antes de borrar (bmesh conserva capas)
    capas = {}
    VALLE = (1 - np.clip(dist / 0.0045, 0, 1)) * FUNDE
    for nombre, arr in (('_FC', FC), ('_TEND', TEND), ('_PIEZA', lab.astype(float)), ('_FT', FT), ('_VALLE', VALLE), ('_FUNDE', FUNDE)):
        L_ = bm.verts.layers.float.new(nombre)
        for v in bm.verts: v[L_] = float(arr[v.index])
    bmesh.ops.delete(bm, geom=fuera, context='FACES')
    sueltos = [v for v in bm.verts if not v.link_faces]; bmesh.ops.delete(bm, geom=sueltos, context='VERTS')
    pz = o.copy(); pz.data = o.data.copy(); pz.data.name = 'musculos'; bm.to_mesh(pz.data); bm.free()  # copia: los nombres de grupos viven en la malla
    pz.name = 'musculos'; sc.collection.objects.link(pz)
    for g in o.vertex_groups: pass
    pz.parent = rig; m_ = pz.modifiers.new('Armature', 'ARMATURE'); m_.object = rig
    for p in pz.data.polygons: p.use_smooth = True
    bpy.data.objects.remove(o)
    print('piezas', len(np.unique(lab[lab >= 0])), 'caras', len(pz.data.polygons))
    return pz

pz = piezas(copia_sub(NIV))
if GLB:  # estimación para la app: piezas sobre la malla baja, exportadas solas
    for o in list(sc.objects):
        if o not in (rig, pz): o.select_set(False)
    for o in sc.objects: o.select_set(o in (rig, pz))
    bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', use_selection=True, export_animations=False, export_attributes=True,
                              export_skins=True, export_materials='NONE', export_morph=False)
bpy.ops.wm.save_as_mainfile(filepath=SAL)
