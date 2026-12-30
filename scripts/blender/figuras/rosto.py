import bpy,sys,math,os
from mathutils import Vector
A=sys.argv[sys.argv.index('--')+1:];S=A[0];sc=bpy.context.scene
def luz():
    sc.render.engine="BLENDER_WORKBENCH";sc.display.shading.light="FLAT";sc.display.shading.color_type="TEXTURE";sc.view_settings.view_transform="Standard"
def cam(alvo,esc,pre):
    c=bpy.data.objects.new("c",bpy.data.cameras.new("c"));sc.collection.objects.link(c);sc.camera=c;c.data.type="ORTHO";c.data.ortho_scale=esc;sc.render.resolution_x=sc.render.resolution_y=700
    for n,a in(("f",0),("e",.6),("d",-.6)):
        c.location=alvo+Vector((math.sin(a)*5,-math.cos(a)*5,0));c.rotation_euler=(math.pi/2,0,a)
        for m in("FLAT","STUDIO"):
            sc.display.shading.light=m;sc.display.shading.color_type="TEXTURE" if m=="FLAT" else "SINGLE";sc.render.filepath=S+"/r-"+pre+n+m[0]+".png";bpy.ops.render.render(write_still=True)
if A[1]=="orig":
    bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;bpy.ops.import_scene.gltf(filepath=A[2]);o=[o for o in sc.objects if o.type=="MESH"][0];bb=[o.matrix_world@Vector(v) for v in o.bound_box];z0=min(v.z for v in bb);k=(max(v.z for v in bb)-z0)/1.97
    luz();cam(Vector((0,0,z0+1.63*k)),.42*k,"o")
else:
    bpy.ops.wm.open_mainfile(filepath=S+"/"+A[2]+"/leve.blend");sc=bpy.context.scene;luz();cam(Vector((0,0,1.63)),.42,"b")
