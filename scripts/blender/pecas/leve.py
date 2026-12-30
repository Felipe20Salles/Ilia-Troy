# Uso: blender -b --factory-startup -P leve.py -- original.glb pasta_saida altura tris lado_da_pintura
# Deixa leve uma construção do Meshy: base no chão, centro na origem, pintura nova cozida do original.
import bpy,sys,math,os,numpy as np,time,bmesh
ORI,SAI,ALT,TRIS,LADO=sys.argv[sys.argv.index("--")+1:][:5];ALT=float(ALT);TRIS=int(TRIS);LADO=int(LADO);t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;bpy.ops.import_scene.gltf(filepath=ORI)
hi=[o for o in sc.objects if o.type=="MESH"][0];mw=hi.matrix_world.copy();hi.parent=None;hi.matrix_world=mw
def so(*o):
    bpy.ops.object.select_all(action="DESELECT")
    for x in o:x.select_set(True)
    bpy.context.view_layer.objects.active=o[-1]
so(hi);bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
n=len(hi.data.vertices);c=np.empty(n*3,np.float32);hi.data.vertices.foreach_get("co",c);c=c.reshape(-1,3);a,b=c.min(0),c.max(0);k=ALT/(b[2]-a[2])
c=(c-np.array([(a[0]+b[0])/2,(a[1]+b[1])/2,a[2]]))*k;hi.data.vertices.foreach_set("co",c.astype(np.float32).ravel());hi.data.update();print("MEDIDA",(b-a)*k)
lo=hi.copy();lo.data=hi.data.copy();lo.name="leve";sc.collection.objects.link(lo)
bm=bmesh.new();bm.from_mesh(lo.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5*k);bm.to_mesh(lo.data);bm.free()
while lo.data.uv_layers:lo.data.uv_layers.remove(lo.data.uv_layers[0])
so(lo);lo.data.materials.clear();md=lo.modifiers.new("d","DECIMATE");md.ratio=TRIS/len(lo.data.polygons);bpy.ops.object.modifier_apply(modifier="d");print("LEVE",len(lo.data.polygons),time.time()-t0)
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_all(action="SELECT");bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.002);bpy.ops.object.mode_set(mode="OBJECT")
src=[x for x in hi.data.materials[0].node_tree.nodes if x.type=="BSDF_PRINCIPLED"][0].inputs["Base Color"].links[0].from_node
while src.type!="TEX_IMAGE":src=[i for i in src.inputs if i.links][0].links[0].from_node
def mat(nome,img,emite):
    m=bpy.data.materials.new(nome);m.use_nodes=True;nt=m.node_tree;nt.nodes.clear();t=nt.nodes.new("ShaderNodeTexImage");t.image=img;o=nt.nodes.new("ShaderNodeOutputMaterial")
    if emite:e=nt.nodes.new("ShaderNodeEmission");nt.links.new(t.outputs[0],e.inputs[0]);nt.links.new(e.outputs[0],o.inputs[0])
    nt.nodes.active=t;return m
hi.data.materials.clear();hi.data.materials.append(mat("f",src.image,True));out=bpy.data.images.new("cor",LADO,LADO,alpha=False);lo.data.materials.append(mat("a",out,False))
sc.render.engine="CYCLES";sc.cycles.samples=4;sc.cycles.device="CPU";sc.render.bake.margin=6;so(hi,lo)
bpy.ops.object.bake(type="EMIT",use_selected_to_active=True,cage_extrusion=ALT*.012,max_ray_distance=ALT*.035)
os.makedirs(SAI,exist_ok=True);out.filepath_raw=os.path.join(SAI,"cor.png");out.file_format="PNG";out.save();bpy.data.objects.remove(hi,do_unlink=True)
lo.data.materials.clear();bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SAI,"leve.blend"));print("FIM",time.time()-t0)
