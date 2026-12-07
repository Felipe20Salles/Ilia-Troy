# Mede, quadro a quadro, a velocidade da mão direita (e esquerda) em cada animação, para achar o trecho do golpe.
import sys, os, bpy
args = sys.argv[sys.argv.index("--") + 1:]
pasta = args[0]
for item in args[1:]:
    nome, arq = item.split("=", 1)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(pasta, arq))
    arm = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"][0]
    act = arm.animation_data.action
    f0, f1 = map(int, act.frame_range)
    sc = bpy.context.scene
    prev = {}; linha = []
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        v = []
        for b in ("mixamorig:RightHand", "mixamorig:LeftHand"):
            p = arm.matrix_world @ arm.pose.bones[b].head
            v.append((p - prev[b]).length * 30 if b in prev else 0)
            prev[b] = p.copy()
        linha.append("%d:%.1f/%.1f" % (f, v[0], v[1]))
    print("VEL", nome, " ".join(linha))
