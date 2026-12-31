# Uso: blender -b --factory-startup -P sai.py -- pasta saida.glb : junta malha e pintura num GLB e tira quatro retratos
import bpy,sys,os,math
P,S=sys.argv[sys.argv.index("--")+1:][:2];bpy.ops.wm.open_mainfile(filepath=os.path.join(P,"leve.blend"));o=bpy.data.objects["leve"];sc=bpy.context.scene
m=bpy.data.materials.new("peca");m.use_nodes=True;nt=m.node_tree;t=nt.nodes.new("ShaderNodeTexImage");t.image=bpy.data.images.load(os.path.join(P,"cor-jogo.png"));b=[x for x in nt.nodes if x.type=="BSDF_PRINCIPLED"][0];nt.links.new(t.outputs[0],b.inputs["Base Color"]);nt.nodes.active=t;o.data.materials.append(m)
bpy.ops.export_scene.gltf(filepath=S,export_format="GLB",export_image_format="JPEG",export_image_quality=88,export_animations=False)
sc.render.engine="BLENDER_WORKBENCH";sc.display.shading.light="STUDIO";sc.display.shading.color_type="TEXTURE";sc.view_settings.view_transform="Standard";sc.render.resolution_x=sc.render.resolution_y=600
c=bpy.data.objects.new("c",bpy.data.cameras.new("c"));sc.collection.objects.link(c);sc.camera=c;c.data.type="ORTHO";d=max(o.dimensions);c.data.ortho_scale=d*1.35
for i in range(4):
    a=math.radians(35+90*i);c.location=(math.sin(a)*20,-math.cos(a)*20,16+o.dimensions.z/2);c.rotation_euler=(math.radians(51),0,a);sc.render.filepath=os.path.join(P,"v%d.png"%i);bpy.ops.render.render(write_still=True)
print("DIM",o.dimensions[:],len(o.data.polygons),os.path.getsize(S))
