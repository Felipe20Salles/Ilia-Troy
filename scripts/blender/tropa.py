# Tropa leve do mapa (territorios.html): três malhas com o mesmo esqueleto (guerreiro, heroi, trabalhador),
# textura única refeita (cor + máscara de pano/armadura) e as animações do jogo.
# Uso: blender -b --factory-startup -P tropa.py -- pasta_mixamo andar.glb pasta_saida pasta_previa
import sys, os, math, bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, Quaternion
PASTA, ANDAR, SAIDA, PREVIA = sys.argv[sys.argv.index("--") + 1:][:4]
sc_tris = {"corpo": 2800, "elmo": 900, "capa": 1000, "escudo": 420, "espada": 140}
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
M = "mixamorig:"

def fbx(arq):
    antes = set(sc.objects); ac = set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=os.path.join(PASTA, arq), automatic_bone_orientation=False)
    return [o for o in sc.objects if o not in antes], [a for a in bpy.data.actions if a not in ac]
def rot(arm, n): return (arm.matrix_world @ arm.pose.bones[n].matrix).to_quaternion()
def pos(arm, n): return arm.matrix_world @ arm.pose.bones[n].head

# ---- corpo e pose em T (a ação de dois quadros que veio do Mixamo)
novos, acs = fbx("agamemnon-corpo.fbx")
arm = [o for o in novos if o.type == "ARMATURE"][0]; corpo = [o for o in novos if o.type == "MESH"][0]
arm.name = "Tropa"
sc.frame_set(1); bpy.context.view_layer.update()
NOMES = [b.name for b in arm.data.bones]
T = {n: rot(arm, n) for n in NOMES}
print("T braco esq", (pos(arm, M + "LeftHand") - pos(arm, M + "LeftArm")).normalized()[:], "quadril", pos(arm, M + "Hips")[:], "pe", pos(arm, M + "LeftFoot")[:])
QUADRIL_T = pos(arm, M + "Hips").z
for a in acs: bpy.data.actions.remove(a)
arm.animation_data_clear()
for pb in arm.pose.bones: pb.matrix_basis.identity(); pb.rotation_mode = "QUATERNION"
bpy.context.view_layer.update()

# ---- escudo e espada entram na malha com peso total num osso
def arma(arq, osso):
    antes = set(sc.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(PASTA, arq))
    nv = [o for o in sc.objects if o not in antes]; m = [o for o in nv if o.type == "MESH"][0]
    mw = m.matrix_world.copy(); m.parent = None; m.matrix_world = mw
    for o in nv:
        if o is not m: bpy.data.objects.remove(o, do_unlink=True)
    g = m.vertex_groups.new(name=osso); g.add(range(len(m.data.vertices)), 1, "REPLACE"); return m
escudo = arma("agamemnon-escudo.glb", M + "LeftForeArm"); espada = arma("agamemnon-espada.glb", M + "RightHand")
mw = corpo.matrix_world.copy(); corpo.parent = None; corpo.matrix_world = mw
for md in list(corpo.modifiers): corpo.modifiers.remove(md)
def so(*objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
so(corpo, escudo, espada); bpy.ops.object.make_single_user(type="SELECTED_OBJECTS", object=True, obdata=True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# ---- textura: classifica cada ponto em pano, armadura ou resto
img = None
for n in corpo.data.materials[0].node_tree.nodes:
    if n.type == "BSDF_PRINCIPLED":
        l = n.inputs["Base Color"].links; img = l[0].from_node.image if l else None
print("IMG", img and (img.name, img.size[:]))
if img.size[0] > 1024: img.scale(1024, 1024)
W, H = img.size
px = np.array(img.pixels[:], np.float32).reshape(H, W, 4)[..., :3]
mx = px.max(2); mn = px.min(2); d = mx - mn + 1e-6; r, g, b = px[..., 0], px[..., 1], px[..., 2]
hue = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60; sat = d / (mx + 1e-6)
azul = (hue > 165) & (hue < 265) & (sat > .2)
pano = (azul & (hue >= 211)).astype(np.float32); arma_ = (azul & (hue < 211)).astype(np.float32)
lum = px @ np.array([.3, .59, .11], np.float32)
cor = px.copy()
# Pano e armadura ficam em cinza (o jogo multiplica pela cor); pele e couro clareiam um pouco.
for mk, k in ((pano, 3.2), (arma_, 2.4)):
    v = np.clip((mx * k) ** .8, .12, 1); cor = np.where(mk[..., None] > .5, v[..., None], cor)
resto = (pano + arma_) < .5
cor = np.where(resto[..., None], np.clip(cor ** .85 * 1.1, 0, 1), cor)
def nova_img(nome, a):
    i = bpy.data.images.new(nome, W, H, alpha=False); i.pixels[:] = np.concatenate([a, np.ones((H, W, 1), np.float32)], 2).ravel(); i.pack(); return i
iCor = nova_img("fonte_cor", cor); iMas = nova_img("fonte_mascara", np.stack([pano, arma_, np.zeros_like(pano)], 2))

# ---- separa o corpo em corpo / elmo / capa
me = corpo.data; uv = me.uv_layers[0].data
gi = {g.index: g.name for g in corpo.vertex_groups}
alt = np.array([v.co.z for v in me.vertices]); cab = np.zeros(len(me.vertices))
for v in me.vertices:
    for e in v.groups:
        if gi[e.group] in (M + "Head", M + "HeadTop_End"): cab[v.index] += e.weight
def classe(p):
    c = np.mean([cab[i] for i in p.vertices])
    if c > .5: return 1
    u = np.mean([uv[l].uv[:] for l in p.loop_indices], 0); x = int(u[0] % 1 * W) % W; y = int(u[1] % 1 * H) % H
    # Os dois grandes panos da capa no atlas (frente e verso).
    if .10 < u[0] < .62 and .33 < (u[1] % 1) < .78 and pano[y, x] > .5: return 2
    if pano[y, x] > .5 and np.mean([alt[i] for i in p.vertices]) < .8: return 2  # barra da capa
    return 0
cl = [classe(p) for p in me.polygons]
print("FACES corpo/elmo/capa", [cl.count(k) for k in range(3)])
def parte(nome, k):
    o = corpo.copy(); o.data = corpo.data.copy(); o.name = nome; sc.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if cl[f.index] != k], context="FACES"); bm.to_mesh(o.data); bm.free(); return o
P = {"corpo": parte("corpo", 0), "elmo": parte("elmo", 1), "capa": parte("capa", 2), "escudo": escudo, "espada": espada}

def mat_emit(nome, im):
    m = bpy.data.materials.new(nome); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = im; e = nt.nodes.new("ShaderNodeEmission"); o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(t.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], o.inputs[0]); return m
mNada = mat_emit("fNada", bpy.data.images.new("preto", 4, 4))
mCor, mMas = mat_emit("fCor", iCor), mat_emit("fMas", iMas)
# Cópia detalhada de cada parte (fonte da textura) e versão leve.
altas, leves = {}, {}
for k, o in P.items():
    hi = o.copy(); hi.data = o.data.copy(); hi.name = k + "_alta"; sc.collection.objects.link(hi)
    # um conjunto de UV só, para o material achar a textura certa
    hi.data.materials.clear(); hi.data.materials.append(mCor); altas[k] = hi
    so(o); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.remove_doubles(threshold=.004); bpy.ops.object.mode_set(mode="OBJECT")
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    md = o.modifiers.new("leve", "DECIMATE"); md.ratio = min(1, sc_tris[k] / max(1, tris)); bpy.ops.object.modifier_apply(modifier="leve")
    for p in o.data.polygons: p.use_smooth = True
    print("PARTE", k, tris, "->", sum(len(p.vertices) - 2 for p in o.data.polygons)); leves[k] = o

# ---- cabeça sem elmo: rosto, cabelo, barba (e chapéu de palha do trabalhador), presos ao osso da cabeça
hp = arm.matrix_world @ arm.data.bones[M + "Head"].head_local; C = hp + Vector((0, -.015, .10))
def prim(tipo, c, loc, esc, rot_=(0, 0, 0), mas=(0, 0, 0), **kw):
    getattr(bpy.ops.mesh, "primitive_" + tipo + "_add")(location=C + Vector(loc), rotation=rot_, **kw)
    o = bpy.context.active_object; o.scale = esc; bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    for f in o.data.polygons: f.use_smooth = True
    g = o.vertex_groups.new(name=M + "Head"); g.add(range(len(o.data.vertices)), 1, "REPLACE"); o["cor"] = c; o["mas"] = mas; return o
PELE, CAB = (.70, .44, .30), (.13, .08, .05)
E = dict(segments=14, ring_count=10)
rosto = [prim("uv_sphere", PELE, (0, 0, 0), (.085, .10, .125), radius=1, **E), prim("cylinder", PELE, (0, .03, -.13), (.055, .055, .09), vertices=10, radius=1, depth=1.6),
  prim("uv_sphere", CAB, (0, .022, .03), (.097, .105, .118), radius=1, **E), prim("uv_sphere", CAB, (0, -.035, -.075), (.068, .075, .075), radius=1, **E),
  prim("cone", PELE, (0, -.105, -.005), (.014, .02, .03), vertices=6, radius1=1, radius2=.3, depth=2)]
rosto += [prim("uv_sphere", (.05, .03, .02), (s_ * .034, -.089, .022), (.012, .008, .008), radius=1, segments=6, ring_count=4) for s_ in (-1, 1)]
chapeu = [prim("cylinder", (.72, .56, .32), (0, .01, .075), (.2, .2, .008), vertices=16, radius=1, depth=2), prim("uv_sphere", (.66, .50, .28), (0, .01, .085), (.105, .11, .08), radius=1, **E)]
for lst, k in ((rosto, "rosto"), (chapeu, "chapeu")):
    for n, o in enumerate(lst): leves[k + str(n)] = o

# Antebraço esquerdo do trabalhador (no modelo ele fica escondido atrás do escudo).
def osso_pos(n): return arm.matrix_world @ arm.data.bones[M + n].head_local
a_, b_ = osso_pos("LeftForeArm"), osso_pos("LeftHand"); dv = b_ - a_
o = prim("cylinder", PELE, (0, 0, 0), (.041, .041, dv.length * .52), vertices=10, radius=1, depth=2); o.data.transform(dv.to_track_quat("Z", "Y").to_matrix().to_4x4()); o.location = (a_ + b_) / 2
o.vertex_groups[0].name = M + "LeftForeArm"; leves["braco0"] = o

# ---- UV novo, junto para todas as partes, e cozimento da cor e da máscara
objs = list(leves.values())
for o in objs:
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name="UVMap")
so(*objs); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.004)
bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.pack_islands(margin=.004); bpy.ops.object.mode_set(mode="OBJECT")
sc.render.engine = "CYCLES"; sc.cycles.samples = 1; sc.cycles.device = "CPU"; sc.render.bake.margin = 4; sc.render.bake.use_clear = False
TAM = 1024
def cozer(nome, fonte, chave, fundo):
    im = bpy.data.images.new(nome, TAM, TAM, alpha=False); im.generated_color = (*fundo, 1); im.colorspace_settings.name = fonte.image_cs
    alvo = bpy.data.materials.new("alvo_" + nome); alvo.use_nodes = True; t = alvo.node_tree.nodes.new("ShaderNodeTexImage"); t.image = im; alvo.node_tree.nodes.active = t
    for k, o in leves.items():
        o.data.materials.clear()
        if k in altas:
            h = altas[k]; h.data.materials.clear(); h.data.materials.append(mNada if k == "espada" and fonte.mat is mMas else fonte.mat); o.data.materials.append(alvo)
            for x in altas.values(): x.hide_render = x is not h
            for x in objs: x.hide_render = x is not o
            bpy.ops.object.select_all(action="DESELECT"); h.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o
            bpy.ops.object.bake(type="EMIT", use_selected_to_active=True, cage_extrusion=.03, max_ray_distance=.08)
        else:
            m = bpy.data.materials.new(k); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); e = nt.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = (*lin(o[chave], fonte), 1)
            q = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(e.outputs[0], q.inputs[0]); t = nt.nodes.new("ShaderNodeTexImage"); t.image = im; nt.nodes.active = t
            o.data.materials.append(m); o.hide_render = False; so(o); bpy.ops.object.bake(type="EMIT")
    im.filepath_raw = os.path.join(SAIDA, nome + ".png"); im.file_format = "PNG"; im.save(); print("COZIDO", nome); return im
class F: pass
def lin(c, fonte): return [((v + .055) / 1.055) ** 2.4 if v > .04 else v / 12.92 for v in c] if fonte.image_cs == "sRGB" else list(c)
fc = F(); fc.mat = mCor; fc.image_cs = "sRGB"; fm = F(); fm.mat = mMas; fm.image_cs = "sRGB"
cozer("tropa-cor", fc, "cor", (.3, .25, .2)); iMasF = cozer("tropa-mascara", fm, "mas", (0, 0, 0))
pxM = np.array(iMasF.pixels[:], np.float32).reshape(TAM, TAM, 4)

# ---- menos ossos: dedos e pontas somem dentro do osso maior
def destino(n):
    if "Hand" in n and n[-1].isdigit(): return n.split("Hand")[0] + "Hand"
    if n.endswith("Toe_End"): return n.replace("Toe_End", "ToeBase")
    if n.endswith("HeadTop_End"): return M + "Head"
for o in objs:
    for g in list(o.vertex_groups):
        dst = destino(g.name)
        if not dst: continue
        dg = o.vertex_groups.get(dst) or o.vertex_groups.new(name=dst)
        for v in o.data.vertices:
            for e in v.groups:
                if e.group == g.index: dg.add([v.index], e.weight, "ADD")
        o.vertex_groups.remove(g)

# ---- animações: tudo vira rotação de mundo em relação à pose em T (assim serve de qualquer esqueleto Mixamo)
FPS = 30; sc.render.fps = FPS; PASSO = 2
OSSOS = [n for n in NOMES if not destino(n)]
def amostrar(a_arm, t_ref, quadris, ini, fim, n):
    q0 = []
    for k in range(n):
        f = ini + (fim - ini) * k / (n - 1); sc.frame_set(int(math.floor(f)), subframe=f % 1); bpy.context.view_layer.update()
        q0.append(({b: rot(a_arm, b) @ t_ref[b].inverted() for b in OSSOS if b in a_arm.pose.bones}, pos(a_arm, M + "Hips") * quadris,
                   [pos(a_arm, M + s + "ToeBase") * quadris for s in ("Left", "Right")]))
    return q0
def usar(a_arm, ac):
    a_arm.animation_data_create()
    for t in list(a_arm.animation_data.nla_tracks): a_arm.animation_data.nla_tracks.remove(t)
    a_arm.animation_data.action = ac
    if hasattr(ac, "slots") and len(ac.slots): a_arm.animation_data.action_slot = ac.slots[0]
CL = {}; DUR = {}
for nome, arq, a, b, laco in [("parado", "Sword And Shield Idle.fbx", None, None, 1), ("correr", "Run With Sword.fbx", None, None, 1), ("golpeA", "Sword And Shield Slash.fbx", 14, 30, 0),
  ("golpeB", "Sword And Shield Slash.fbx", 30, 42, 0), ("golpeC", "Stable Sword Outward Slash.fbx", 20, 34, 0), ("bloqueio", "Sword And Shield Block.fbx", None, None, 0)]:
    nv, ac = fbx(arq); fa = [o for o in nv if o.type == "ARMATURE"][0]; sc.render.fps = FPS
    a = a or ac[0].frame_range[0]; b = b or ac[0].frame_range[1]; d_ = (b - a) / 30
    CL[nome] = amostrar(fa, T, 1, a, b, max(3, round(d_ * FPS / PASSO) + 1)); DUR[nome] = d_
    for o in nv: bpy.data.objects.remove(o, do_unlink=True)
antes = set(sc.objects); sc.render.fps = 30; ac0 = set(bpy.data.actions)
bpy.ops.import_scene.gltf(filepath=ANDAR); nv = [o for o in sc.objects if o not in antes]
sa = [o for o in nv if o.type == "ARMATURE"][0]; AC = {a.name.split(".")[0]: a for a in bpy.data.actions if a not in ac0}
usar(sa, AC["TPose"]); sc.frame_set(0); bpy.context.view_layer.update(); TS = {b: rot(sa, b) for b in OSSOS if b in sa.pose.bones}
print("SOLDADO T braco", (pos(sa, M + "LeftHand") - pos(sa, M + "LeftArm")).normalized()[:], "faltam", [b for b in OSSOS if b not in TS])
esc = QUADRIL_T / pos(sa, M + "Hips").z
for nome, o_ in (("andar", "Walk"), ("ocioso", "Idle")):
    usar(sa, AC[o_]); a, b = AC[o_].frame_range; d_ = (b - a) / 30
    print("CLIPE", nome, a, b); CL[nome] = amostrar(sa, TS, esc, a, b, round(d_ * FPS / PASSO) + 1); DUR[nome] = d_
    # Este esqueleto olha para o outro lado: gira meia-volta.
    Z = Quaternion((0, 0, 1), math.pi)
    CL[nome] = [({b_: Z @ q @ Z.inverted() for b_, q in r_.items()}, Z @ h, [Z @ v for v in p]) for r_, h, p in CL[nome]]
for o in nv: bpy.data.objects.remove(o, do_unlink=True)

def sem_deriva(c):
    a, b = c[0][1].copy(), c[-1][1].copy(); n = len(c) - 1
    for k, (r_, h, p) in enumerate(c):
        dv = (b - a) * k / n; dv.z = 0; h -= dv
        for v in p: v -= dv
for k in ("andar", "correr", "ocioso", "parado"): sem_deriva(CL[k])
for c in CL.values():  # centra o quadril
    m = sum((h for _, h, _ in c), Vector()) / len(c)
    for _, h, p in c:
        h.x -= m.x; h.y -= m.y
def vel_pe(nome):  # velocidade do pé apoiado = velocidade natural da passada
    c = CL[nome]; dt = DUR[nome] / (len(c) - 1); v = []
    for k in range(len(c) - 1):
        s_ = min((0, 1), key=lambda i: c[k][2][i].z + c[k + 1][2][i].z); v.append((c[k + 1][2][s_].y - c[k][2][s_].y) / dt)
    v.sort(); return v[len(v) // 2]
print("VELOCIDADE andar %.2f correr %.2f m/s; duracao %.2f %.2f" % (vel_pe("andar"), vel_pe("correr"), DUR["andar"], DUR["correr"]))

ESQ = [M + "Left" + x for x in ("Shoulder", "Arm", "ForeArm", "Hand")]; DIR = [M + "Right" + x for x in ("Shoulder", "Arm", "ForeArm", "Hand")]
def copia(c): return [({b: q.copy() for b, q in r_.items()}, h.copy(), p) for r_, h, p in c]
def mira(lado, v): return Vector((1 if lado == "Left" else -1, 0, 0)).rotation_difference(Vector(v).normalized())
def braco(r_, lado, cima, baixo):
    r_[M + lado + "Arm"] = mira(lado, cima); r_[M + lado + "ForeArm"] = mira(lado, baixo); r_[M + lado + "Hand"] = r_[M + lado + "ForeArm"].copy()
def perna(r_, lado, cx, can):
    baixo_ = Vector((0, 0, -1)); a = baixo_.rotation_difference(Vector(cx).normalized()); c = baixo_.rotation_difference(Vector(can).normalized())
    r_[M + lado + "UpLeg"] = a; r_[M + lado + "Leg"] = c
RX = lambda g_: Quaternion((1, 0, 0), math.radians(g_))
TRONCO = [M + x for x in ("Spine", "Spine1", "Spine2", "Neck", "Head")]
# marchar: pernas da caminhada, escudo firme à frente, braço da espada com meio balanço
c = copia(CL["andar"]); ref = CL["parado"][0][0]
for r_, h, p in c:
    for b in ESQ: r_[b] = r_[b].slerp(ref[b], .85)
    for b in DIR: r_[b] = r_[b].slerp(ref[b], .45)
CL["marchar"] = c; DUR["marchar"] = DUR["andar"]
# guarda: em pé, relaxado, com o escudo ao lado e a espada baixa
c = copia(CL["ocioso"])
for r_, h, p in c:
    for b in ESQ: r_[b] = r_[b].slerp(ref[b], .55)
    for b in DIR: r_[b] = r_[b].slerp(ref[b], .2)
CL["guarda"] = c; DUR["guarda"] = DUR["ocioso"]
# carregar: caminhada com os braços segurando a carga sobre o ombro
c = copia(CL["andar"])
for r_, h, p in c:
    braco(r_, "Left", (.55, -.25, .45), (-.25, -.1, 1)); braco(r_, "Right", (-.55, -.25, .45), (.25, -.1, 1))
CL["carregar"] = c; DUR["carregar"] = DUR["andar"]
# trabalhar: ergue a ferramenta com as duas mãos e desce com o corpo
def suave(t): return t * t * (3 - 2 * t)
N = 21; c = []
for k in range(N):
    t = k / (N - 1)
    e = suave(t / .5) if t < .5 else (1 if t < .56 else 1 - suave((t - .56) / .16) if t < .72 else 0)  # 1 = erguido
    r_, h, p = copia([CL["ocioso"][0]])[0]; h = h.copy(); h.z -= .05 + .07 * (1 - e); h.y = .05 * (1 - e)
    ind = 34 * (1 - e) - 10 * e
    for j, b in enumerate(TRONCO): r_[b] = RX(ind * min(1, (j + 1) / 3) * (.6 if j > 2 else 1))
    perna(r_, "Left", (.16, -.42 - .1 * (1 - e), -1), (.04, .22, -1)); perna(r_, "Right", (-.2, .02, -1), (-.08, .48, -1))
    up = Vector((0, -.35, 1)); dn = Vector((0, -.8, -.62)); d1 = dn.lerp(up, e); f1 = Vector((0, -1, -.75)).lerp(Vector((0, .35, 1)), e)
    braco(r_, "Right", (-.38, d1.y, d1.z), (.30, f1.y, f1.z)); braco(r_, "Left", (.38, d1.y, d1.z), (-.42, f1.y, f1.z)); c.append((r_, h, p))
CL["trabalhar"] = c; DUR["trabalhar"] = 1.5
# morrer: os joelhos cedem, o corpo tomba e assenta (de costas ou de frente)
def queda(sentido):
    N = 20; c = []; base = CL["parado"][0]
    for k in range(N):
        t = k / (N - 1); j = suave(min(1, t / .42)); q = max(0, min(1, (t - .25) / .55)); q = q * q; as_ = max(0, (t - .8) / .2); tomb = q * 90 - 3 * math.sin(as_ * math.pi)
        r_, h, p = copia([base])[0]; R = RX(-sentido * tomb)
        alvo = {}
        perna(alvo, "Left", (.14, -.75 * j * (1 - q * .6) - .05, -1), (.10, .75 * j * (1 - q * .75) + .05, -1)); perna(alvo, "Right", (-.16, -.45 * j * (1 - q * .4), -1), (-.12, .9 * j * (1 - q * .6), -1))
        braco(alvo, "Left", (.9, -.1, -.35), (.8, -.35, .25)); braco(alvo, "Right", (-.9, .05, .25), (-.75, -.3, .6))
        for b in TRONCO: alvo[b] = RX(-sentido * 14 * (1 - q) * j)
        for b, v in alvo.items(): r_[b] = r_[b].slerp(v, j)
        for s_ in ("Left", "Right"):
            for b in ("Foot", "ToeBase"): r_[M + s_ + b] = r_[M + s_ + "Leg"].copy()
        r_[M + "Hips"] = r_[M + "Hips"].slerp(Quaternion(), j)
        r_ = {b: R @ v for b, v in r_.items()}
        z0 = base[1].z; h = Vector((0, sentido * .35 * q, (z0 - .22 * j * (1 - q)) * math.cos(math.radians(tomb)) + .13 * math.sin(math.radians(max(0, tomb))))); c.append((r_, h, p))
    return c
CL["cairTras"] = queda(1); CL["cairFrente"] = queda(-1); DUR["cairTras"] = DUR["cairFrente"] = 1.05

# ---- grava no esqueleto reduzido
so(arm); bpy.ops.object.mode_set(mode="EDIT")
for b in list(arm.data.edit_bones):
    if destino(b.name): arm.data.edit_bones.remove(b)
bpy.ops.object.mode_set(mode="OBJECT"); print("OSSOS", len(arm.data.bones))
A = arm.matrix_world; Aq = A.to_quaternion(); Ai = A.inverted(); sc.render.fps = FPS; arm.animation_data_create()
ordem = []
def desce(b):
    ordem.append(b)
    for f in b.children: desce(f)
for b in arm.data.bones:
    if not b.parent: desce(b)
for nome, c in CL.items():
    ac = bpy.data.actions.new(nome); ac.use_fake_user = True; arm.animation_data.action = ac; ant = {}
    for k, (r_, h, p) in enumerate(c):
        f = 1 + k * DUR[nome] * FPS / (len(c) - 1); q_arm = {}
        for b in ordem:
            mundo = (r_[b.name] @ T[b.name]) if b.name in r_ else None
            rest = b.matrix_local.to_quaternion(); pr = b.parent.matrix_local.to_quaternion() if b.parent else Quaternion(); pq = q_arm[b.parent.name] if b.parent else Quaternion()
            local_rest = pr.inverted() @ rest
            q = Aq.inverted() @ mundo if mundo else pq @ local_rest
            q_arm[b.name] = q; pb = arm.pose.bones[b.name]; v = local_rest.inverted() @ pq.inverted() @ q
            if b.name in ant and ant[b.name].dot(v) < 0: v.negate()
            ant[b.name] = v.copy(); pb.rotation_mode = "QUATERNION"; pb.rotation_quaternion = v; pb.keyframe_insert("rotation_quaternion", frame=f)
            if not b.parent: pb.location = rest.inverted() @ (Ai @ h - b.head_local); pb.keyframe_insert("location", frame=f)
    arm.animation_data.action = None
for nome in CL:
    tr = arm.animation_data.nla_tracks.new(); tr.name = nome; ac = bpy.data.actions[nome]; st = tr.strips.new(nome, 1, ac); st.name = nome
for pb in arm.pose.bones: pb.matrix_basis.identity()

# ---- monta as três malhas
for x in altas.values(): bpy.data.objects.remove(x, do_unlink=True)
bpy.data.objects.remove(corpo, do_unlink=True)
fim = bpy.data.materials.new("tropa"); fim.use_nodes = True
ro = [k for k in leves if k.startswith("rosto")]; ch = [k for k in leves if k.startswith("chapeu")]
VAR = {"guerreiro": ["corpo", "elmo", "capa", "escudo", "espada"], "heroi": ["corpo", "capa", "escudo", "espada"] + ro, "trabalhador": ["corpo", "braco0"] + ro + ch}
finais = []
for nome, ks in VAR.items():
    cs = []
    for k in ks: o = leves[k].copy(); o.data = leves[k].data.copy(); sc.collection.objects.link(o); o.hide_render = False; cs.append(o)
    so(*cs); bpy.ops.object.join(); o = bpy.context.active_object; o.name = nome; o.data.name = nome; o.data.materials.clear(); o.data.materials.append(fim)
    for p in o.data.polygons: p.material_index = 0
    bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    mwo = o.matrix_world.copy(); o.parent = arm; o.matrix_world = mwo; md = o.modifiers.new("Armature", "ARMATURE"); md.object = arm
    print("MALHA", nome, "tris", sum(len(p.vertices) - 2 for p in o.data.polygons)); finais.append(o)
for o in objs: bpy.data.objects.remove(o, do_unlink=True)
# Sobras da borda do escudo ficaram coladas no corpo e esticam nos golpes: some com toda face que estica demais.
for o in finais:
    base = [v.co.copy() for v in o.data.vertices]; ar = [[(p.vertices[i], p.vertices[(i + 1) % len(p.vertices)]) for i in range(len(p.vertices))] for p in o.data.polygons]; ruim = set()
    luv = o.data.uv_layers[0].data
    def de_pano(p):
        u_ = np.mean([luv[l].uv[:] for l in p.loop_indices], 0); return pxM[min(TAM - 1, int(u_[1] * TAM)), min(TAM - 1, int(u_[0] * TAM)), 0] > .5
    tecido = {p.index for p in o.data.polygons if de_pano(p)}
    for nome in ("golpeA", "golpeB", "golpeC", "cairTras", "correr"):
        for t in arm.animation_data.nla_tracks: t.mute = t.name != nome
        for f in range(1, 1 + int(DUR[nome] * FPS), 4):
            sc.frame_set(f); ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m_ = ev.to_mesh(); v = [x.co.copy() for x in m_.vertices]; ev.to_mesh_clear()
            for i, es in enumerate(ar):
                for a_, b_ in es:
                    L = (v[a_] - v[b_]).length; L0 = (base[a_] - base[b_]).length
                    if L > .11 and L > 2.6 * L0 and (i not in tecido or L > .34): ruim.add(i)
    for t in arm.animation_data.nla_tracks: t.mute = False
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in ruim], context="FACES"); 
    # Migalhas: ilhas minúsculas que sobram flutuando.
    bm.faces.ensure_lookup_table(); visto = set(); mig = []
    for f0 in bm.faces:
        if f0 in visto: continue
        ilha = [f0]; visto.add(f0); k = 0
        while k < len(ilha):
            for v in ilha[k].verts:
                for g_ in v.link_faces:
                    if g_ not in visto: visto.add(g_); ilha.append(g_)
            k += 1
        if sum(f.calc_area() for f in ilha) < (.012 if o.name == "trabalhador" else .0035) and max(v.co.z for f in ilha for v in f.verts) < 1.42: mig += ilha
    bmesh.ops.delete(bm, geom=mig, context="FACES"); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(o.data); bm.free(); print("ESTICADAS", o.name, len(ruim), "migalhas", len(mig))
so(arm, *finais)
bpy.ops.export_scene.gltf(filepath=os.path.join(SAIDA, "tropa.glb"), use_selection=True, export_format="GLB", export_animation_mode="NLA_TRACKS", export_skins=True, export_yup=True,
    export_force_sampling=True, export_frame_step=2, export_optimize_animation_size=True, export_tangents=False)
print("SALVO", os.path.getsize(os.path.join(SAIDA, "tropa.glb")))
