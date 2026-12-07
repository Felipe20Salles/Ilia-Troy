# Converte o GLB do Agamemnon em FBX para o Mixamo.
# Uso: blender -b --factory-startup -P glb_para_fbx.py -- entrada.glb saida.fbx
import sys, bpy

args = sys.argv[sys.argv.index("--") + 1:]
src, dst = args[0], args[1]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)

meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
print("malhas:", [m.name for m in meshes])

# Aplica as transformações herdadas (o arquivo vem com vários nós girados) e junta tudo numa só malha.
for o in bpy.context.scene.objects:
    o.select_set(o.type == "MESH")
bpy.context.view_layer.objects.active = meshes[0]
for m in meshes:
    mw = m.matrix_world.copy()
    m.parent = None
    m.matrix_world = mw
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
if len(meshes) > 1:
    bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
obj.name = "Agamemnon"

# Remove os nós vazios que sobraram.
for o in list(bpy.context.scene.objects):
    if o.type != "MESH":
        bpy.data.objects.remove(o, do_unlink=True)

# O modelo olha para +X; o Mixamo quer a frente em -Y.
import math
from mathutils import Matrix
obj.data.transform(Matrix.Rotation(-math.pi / 2, 4, "Z"))
obj.data.update()
obj.select_set(True)
bpy.context.view_layer.objects.active = obj

# Altura de uma pessoa (1,85 m), pés no chão, centrado.
dims = obj.dimensions
s = 1.85 / dims.z
obj.scale = (s, s, s)
bpy.ops.object.transform_apply(scale=True)
from mathutils import Vector
bb = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
minz = min(v.z for v in bb)
cx = (min(v.x for v in bb) + max(v.x for v in bb)) / 2
cy = (min(v.y for v in bb) + max(v.y for v in bb)) / 2
obj.location = (-cx, -cy, -minz)
bpy.ops.object.transform_apply(location=True)
print("dimensoes:", tuple(round(d, 3) for d in obj.dimensions))

# Texturas 4096 -> 1024: o Mixamo só precisa delas para mostrar a prévia.
for img in bpy.data.images:
    if img.size[0] > 1024:
        img.scale(1024, 1024)
        img.pack()

bpy.ops.export_scene.fbx(filepath=dst, use_selection=False, object_types={"MESH"},
                         path_mode="COPY", embed_textures=True, apply_scale_options="FBX_SCALE_ALL")
print("salvo:", dst)
