# Troiano provisório: o GLB do Agamemnon com o azul trocado por vermelho-carmim (capa, penacho, armadura escura).
# Uso: blender -b -P troiano.py -- entrada.glb saida.glb previa.png
import sys, bpy, math, colorsys
import numpy as np
args = sys.argv[sys.argv.index("--") + 1:]
src, dst, prev = args
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)

def recolor(img):
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)
    r, g, b = px[:, 0], px[:, 1], px[:, 2]
    mx = np.max(px[:, :3], axis=1); mn = np.min(px[:, :3], axis=1); d = mx - mn + 1e-6
    hue = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    sat = d / (mx + 1e-6)
    # Azuis e azul-petróleo (hue 170-260) com alguma saturação viram carmim; o resto (pele, bronze) fica.
    sel = (hue > 170) & (hue < 265) & (sat > 0.12)
    v = mx[sel]; s = np.minimum(1, sat[sel] * 1.25)
    nh = 356 / 60.0
    # HSV -> RGB para hue fixo ~356° (vermelho levemente rosado): r=v, g=v*(1-s), b=v*(1-s*f).
    f = nh - math.floor(nh)
    px[sel, 0] = np.minimum(1, v * 1.9 + 0.06)
    px[sel, 1] = v * (1 - s) * 0.8 + 0.02
    px[sel, 2] = v * (1 - s * f) * 0.7 + 0.02
    img.pixels[:] = px.ravel()
    img.pack()
    print("RECOR", img.name, w, h, "pixels trocados", int(sel.sum()))

for img in bpy.data.images:
    if img.size[0] == 0: continue
    # Só as texturas de cor (as de normal e rugosidade ficam como estão).
    usada_como_cor = any(n.type == "TEX_IMAGE" and n.image == img and any(l.to_socket.name == "Base Color" for l in n.outputs[0].links)
                         for m in bpy.data.materials if m.node_tree for n in m.node_tree.nodes)
    if usada_como_cor: recolor(img)

for o in bpy.context.scene.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", export_image_format="JPEG", export_jpeg_quality=85,
                          export_animation_mode="ACTIONS", export_skins=True, export_yup=True)
print("SALVO", dst)

sc = bpy.context.scene
sc.render.engine = "BLENDER_WORKBENCH"; sc.display.shading.color_type = "TEXTURE"
sc.render.resolution_x, sc.render.resolution_y = 500, 700
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); cam.data.type = "ORTHO"; cam.data.ortho_scale = 2.3
sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, -6, .92); cam.rotation_euler = (math.pi/2, 0, 0)
for o in sc.objects:
    if o.animation_data: o.animation_data.action = None
sc.render.filepath = prev; bpy.ops.render.render(write_still=True)
