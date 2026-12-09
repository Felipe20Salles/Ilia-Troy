# Monta o GLB do jogo: corpo com esqueleto do Mixamo + espada na mão direita + escudo no antebraço esquerdo + animações.
# Uso: blender -b -P montar_glb.py -- pasta saida.glb previa_prefixo [nome=arquivo.fbx[@inicio-fim] ...]
import sys, os, bpy, math
args = sys.argv[sys.argv.index("--") + 1:]
pasta, saida, previa = args[0], args[1], args[2]
anims = dict(a.split("=", 1) for a in args[3:])

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
bpy.ops.import_scene.fbx(filepath=os.path.join(pasta, "agamemnon-corpo.fbx"), automatic_bone_orientation=False)
arm = [o for o in sc.objects if o.type == "ARMATURE"][0]
arm.name = "Agamemnon"

# A ação de 2 quadros que veio junto abre os braços (pose em T). O repouso do esqueleto é a pose original
# do modelo, onde as armas encaixam nas mãos: descarta a ação e zera a pose antes de prender as armas.
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
arm.animation_data_clear()
for pb in arm.pose.bones: pb.matrix_basis.identity()
bpy.context.view_layer.update()

def prender(arquivo, osso):
    antes = set(sc.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(pasta, arquivo))
    novos = [o for o in sc.objects if o not in antes]
    mesh = [o for o in novos if o.type == "MESH"][0]
    mw = mesh.matrix_world.copy()
    mesh.parent = arm; mesh.parent_type = "BONE"; mesh.parent_bone = osso
    mesh.matrix_world = mw
    for o in novos:
        if o is not mesh: bpy.data.objects.remove(o, do_unlink=True)
    print("PRESO", arquivo, "->", osso)
prender("agamemnon-espada.glb", "mixamorig:RightHand")
prender("agamemnon-escudo.glb", "mixamorig:LeftForeArm")

def curvas(acao):
    # Blender 5: as curvas ficam em camadas > faixas > grupos de canais.
    return [fc for L in acao.layers for st in L.strips for cb in st.channelbags for fc in cb.fcurves]

carregadas = {}
def carregar(arquivo):
    if arquivo in carregadas: return carregadas[arquivo]
    antes = set(sc.objects); acoes = set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=os.path.join(pasta, arquivo), automatic_bone_orientation=False)
    nova = [a for a in bpy.data.actions if a not in acoes][0]
    for o in [o for o in sc.objects if o not in antes]:
        bpy.data.objects.remove(o, do_unlink=True)
    nova.use_fake_user = True; nova.name = os.path.splitext(arquivo)[0]
    carregadas[arquivo] = nova
    return nova

def no_lugar(acao):
    # Corrida no lugar: tira o avanço do quadril (o jogo é que move o herói), mantendo o sobe-e-desce.
    for fc in curvas(acao):
        if "Hips" in fc.data_path and fc.data_path.endswith("location"):
            k = fc.keyframe_points; a, b = k[0].co.copy(), k[-1].co.copy(); drift = b[1] - a[1]
            if abs(drift) > 0.05:
                print("QUADRIL eixo", fc.array_index, "deriva removida", round(drift, 2))
                for p in k:
                    d = drift * (p.co[0] - a[0]) / max(1, b[0] - a[0])
                    p.co[1] -= d; p.handle_left[1] -= d; p.handle_right[1] -= d

print("FPS cena", sc.render.fps)
arm.animation_data_create()
for nome, spec in anims.items():
    arquivo, _, faixa = spec.partition("@")
    acao = carregar(arquivo)
    if nome == "correr": no_lugar(acao)
    ini, fim = (int(v) for v in faixa.split("-")) if faixa else (int(v) for v in acao.frame_range)
    tr = arm.animation_data.nla_tracks.new(); tr.name = nome
    st = tr.strips.new(nome, ini, acao); st.action_frame_start = ini; st.action_frame_end = fim
    print("ANIM", nome, arquivo, ini, fim)

for img in bpy.data.images:
    if img.size[0] > 1024: img.scale(1024, 1024)

bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=saida, export_format="GLB", export_image_format="JPEG", export_jpeg_quality=85,
                          export_animation_mode="NLA_TRACKS", export_skins=True, export_yup=True)
print("SALVO", saida, os.path.getsize(saida))
