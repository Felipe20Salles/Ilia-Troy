# Separa escudo e espada do corpo pelas partes soltas e pinta cada grupo para conferir.
# Uso: blender -b -P separar.py -- modelo.fbx saida_prefixo [exportar]
import sys, bpy, math
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]
src, out = args[0], args[1]
export = len(args) > 2
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=src)
obj = [o for o in bpy.context.scene.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = obj; obj.select_set(True)
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.separate(type="LOOSE"); bpy.ops.object.mode_set(mode="OBJECT")
parts = [o for o in bpy.context.scene.objects if o.type == "MESH"]

SHIELD_X = float(dict(a.split("=") for a in args[3:] if "=" in a).get("sx", 0.33)) if len(args) > 3 else 0.33

def box(p):
    bb = [p.matrix_world @ Vector(c) for c in p.bound_box]
    mn = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
    mx = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
    return mn, mx

def kind(p):
    mn, mx = box(p); c = (mn + mx) / 2
    if c.x > SHIELD_X and 0.5 < c.z < 1.15: return "escudo"
    # Borda do escudo: um anel em volta do centro do disco (y=0,015; z=0,838), mais perto do corpo.
    r = math.hypot(c.y - 0.015, c.z - 0.838)
    if c.x > 0.20 and 0.21 < r < 0.31 and (mx.x - mn.x) < 0.12 and mx.z < 1.13 and mn.z > 0.54 and c.y < 0.13: return "escudo"
    if c.x < -0.30 and mx.z < 0.80 and mn.z > 0.25 and c.y < 0.2: return "espada"
    return "corpo"

groups = {"corpo": [], "escudo": [], "espada": []}
for p in parts:
    k = kind(p)
    if k != "corpo":
        mn, mx = box(p); c = (mn + mx) / 2
        if (k == "escudo" and c.x < 0.36) or (k == "espada" and c.y > 0.05):
            print("FRONT", k, "c=(%.3f,%.3f,%.3f) size=(%.3f,%.3f,%.3f) faces=%d" % (c.x, c.y, c.z, mx.x-mn.x, mx.y-mn.y, mx.z-mn.z, len(p.data.polygons)))
for p in parts: groups[kind(p)].append(p)
print("GRUPOS", {k: len(v) for k, v in groups.items()})

joined = {}
for k, ps in groups.items():
    if not ps: continue
    bpy.ops.object.select_all(action="DESELECT")
    for p in ps: p.select_set(True)
    bpy.context.view_layer.objects.active = ps[0]
    if len(ps) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = k; joined[k] = o
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.0003); bpy.ops.object.mode_set(mode="OBJECT")
    mn, mx = box(o); print("GRUPO", k, "faces", len(o.data.polygons), "min", tuple(round(v, 3) for v in mn), "max", tuple(round(v, 3) for v in mx))

if export:
    for k, o in joined.items():
        bpy.ops.object.select_all(action="DESELECT"); o.select_set(True)
        bpy.context.view_layer.objects.active = o
        if k == "corpo":
            # Corpo mais leve para o Mixamo (e para o jogo): 30 mil triângulos.
            tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
            mod = o.modifiers.new("leve", "DECIMATE"); mod.ratio = min(1.0, 30000 / tris)
            bpy.ops.object.modifier_apply(modifier="leve")
            print("CORPO triangulos", tris, "->", sum(len(p.vertices) - 2 for p in o.data.polygons))
            bpy.ops.export_scene.fbx(filepath=out + "-corpo.fbx", use_selection=True, object_types={"MESH"}, path_mode="COPY", embed_textures=True)
        else:
            bpy.ops.export_scene.gltf(filepath=out + "-" + k + ".glb", use_selection=True, export_format="GLB")
    print("EXPORTADO")

# Prévia colorida: corpo cinza, escudo azul, espada vermelha.
cols = {"corpo": (.7, .7, .7, 1), "escudo": (.2, .4, 1, 1), "espada": (1, .2, .2, 1)}
for k, o in joined.items(): o.color = cols[k]
sc = bpy.context.scene
sc.render.engine = "BLENDER_WORKBENCH"; sc.display.shading.color_type = "OBJECT"
sc.render.resolution_x, sc.render.resolution_y = 500, 700
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); cam.data.type = "ORTHO"; cam.data.ortho_scale = 2.3
sc.collection.objects.link(cam); sc.camera = cam
for name, loc, rot in [("frente", (0, -6, .92), (math.pi/2, 0, 0)), ("lado", (6, 0, .92), (math.pi/2, 0, math.pi/2)), ("tras", (0, 6, .92), (math.pi/2, 0, math.pi))]:
    cam.location = loc; cam.rotation_euler = rot
    sc.render.filepath = out + "-cores-" + name + ".png"; bpy.ops.render.render(write_still=True)
