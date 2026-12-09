import sys, bpy
args = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=args[0])
for o in bpy.context.scene.objects:
    print("OBJ", o.type, o.name, "bones=%d" % len(o.data.bones) if o.type == "ARMATURE" else "")
    if o.type == "ARMATURE":
        print("OSSOS", [b.name for b in o.data.bones][:60])
for a in bpy.data.actions:
    print("ACAO", a.name, "quadros", tuple(a.frame_range))
