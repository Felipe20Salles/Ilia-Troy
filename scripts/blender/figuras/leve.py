# Uso: blender -b --factory-startup -P leve.py -- original.glb pasta_saida altura tris [lado_da_pintura] [altura_do_pescoco] [topo_da_testa]
import bpy,sys,math,os,numpy as np,time
from mathutils import Vector
ORI,SAI,ALT,TRIS=sys.argv[sys.argv.index("--")+1:][:4];X_=sys.argv[sys.argv.index("--")+5:];ALT=float(ALT);TRIS=int(TRIS);LADO=int(X_[0]) if X_ else 1024;PESC=float(X_[1]) if len(X_)>1 else ALT*.8;TESTA=float(X_[2]) if len(X_)>2 else PESC+.2;t0=time.time()
eh_rosto=lambda c:PESC-.03<c.z<TESTA and abs(c.x)<.075 and c.y<-.045
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=ORI)
hi=[o for o in sc.objects if o.type=="MESH"][0];mw=hi.matrix_world.copy();hi.parent=None;hi.matrix_world=mw
bpy.ops.object.select_all(action="DESELECT");hi.select_set(True);bpy.context.view_layer.objects.active=hi
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
n=len(hi.data.vertices);c=np.empty(n*3,np.float32);hi.data.vertices.foreach_get("co",c);c=c.reshape(-1,3)
a,b=c.min(0),c.max(0);print("CAIXA",a,b,"mats",len(hi.data.materials),time.time()-t0)
k=ALT/(b[2]-a[2]);pe=c[c[:,2]<a[2]+.08*(b[2]-a[2])];cx=(pe[:,0].min()+pe[:,0].max())/2;cy=pe[:,1].mean()
c=(c-np.array([cx,cy,a[2]]))*k;hi.data.vertices.foreach_set("co",c.astype(np.float32).ravel());hi.data.update()
lo=hi.copy();lo.data=hi.data.copy();lo.name="leve";sc.collection.objects.link(lo)
import bmesh
bm=bmesh.new();bm.from_mesh(lo.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5);bm.to_mesh(lo.data);bm.free()
while lo.data.uv_layers:lo.data.uv_layers.remove(lo.data.uv_layers[0])
bpy.ops.object.select_all(action="DESELECT");lo.select_set(True);bpy.context.view_layer.objects.active=lo
lo.data.materials.clear()
tot=len(lo.data.polygons);md=lo.modifiers.new("d","DECIMATE");md.ratio=TRIS/tot
nv=len(lo.data.vertices);q=np.empty(nv*3,np.float32);lo.data.vertices.foreach_get("co",q);q=q.reshape(-1,3)
fino=(q[:,2]>PESC)&(abs(q[:,0])<.16)|(abs(q[:,0])>.3)&(q[:,2]<.95*ALT/1.8)&(q[:,2]>.7*ALT/1.8)
g=lo.vertex_groups.new(name="d");g.add(np.nonzero(~fino)[0].tolist(),1,"REPLACE");g.add(np.nonzero(fino)[0].tolist(),.65,"REPLACE");rosto=(q[:,2]>PESC-.03)&(q[:,2]<TESTA)&(abs(q[:,0])<.075)&(q[:,1]<-.045);g.add(np.nonzero(rosto)[0].tolist(),.04,"REPLACE");md.vertex_group="d";md.vertex_group_factor=1
bpy.ops.object.modifier_apply(modifier="d")
lo.vertex_groups.clear();print("LEVE",tot,"->",len(lo.data.polygons),"cabeca",sum(p.center.z>PESC for p in lo.data.polygons),"rosto",sum(eh_rosto(p.center) for p in lo.data.polygons),time.time()-t0)
for p in lo.data.polygons:p.use_smooth=True
bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_all(action="SELECT");bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.003);bpy.ops.object.mode_set(mode="OBJECT")
uvl=lo.data.uv_layers[0].data
for p in lo.data.polygons:
    if p.center.z>PESC and abs(p.center.x)<.16 or eh_rosto(p.center):
        for l in p.loop_indices:uvl[l].uv=uvl[l].uv*(3 if eh_rosto(p.center) else 1.5)+Vector((9 if eh_rosto(p.center) else 3,0))
bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_all(action="SELECT");bpy.ops.uv.select_all(action="SELECT");bpy.ops.uv.pack_islands(margin=.002);bpy.ops.object.mode_set(mode="OBJECT")
src=None
for nd in hi.data.materials[0].node_tree.nodes:
    if nd.type=="BSDF_PRINCIPLED" and nd.inputs["Base Color"].links:src=nd.inputs["Base Color"].links[0].from_node
    print(nd.type,getattr(getattr(nd,"image",None),"size",[0,0])[:])
while src.type!="TEX_IMAGE":src=[i for i in src.inputs if i.links][0].links[0].from_node
im=src.image
def mat(nome,img,alvo=False):
    m=bpy.data.materials.new(nome);m.use_nodes=True;nt=m.node_tree;nt.nodes.clear();t=nt.nodes.new("ShaderNodeTexImage");t.image=img;o=nt.nodes.new("ShaderNodeOutputMaterial")
    if not alvo:e=nt.nodes.new("ShaderNodeEmission");nt.links.new(t.outputs[0],e.inputs[0]);nt.links.new(e.outputs[0],o.inputs[0])
    nt.nodes.active=t;return m
hi.data.materials.clear();hi.data.materials.append(mat("f",im))
out=bpy.data.images.new("cor",LADO,LADO,alpha=False);lo.data.materials.append(mat("a",out,True))
sc.render.engine="CYCLES";sc.cycles.samples=8;sc.cycles.device="CPU";sc.render.bake.margin=6
hi.select_set(True);lo.select_set(True);bpy.context.view_layer.objects.active=lo
bpy.ops.object.bake(type="EMIT",use_selected_to_active=True,cage_extrusion=.015,max_ray_distance=.04)
out.filepath_raw=os.path.join(SAI,"cor.png");out.file_format="PNG";out.save();print("COZIDO",time.time()-t0)
bpy.data.objects.remove(hi,do_unlink=True)
bpy.data.orphans_purge(do_recursive=True);lo.data.materials.clear();lo.data.materials.append(mat("fim",bpy.data.images.load(os.path.join(SAI,"cor.png"))))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SAI,"leve.blend"))
# vistas com grade de medida
sc.render.engine="BLENDER_WORKBENCH";sc.display.shading.light="FLAT";sc.display.shading.color_type="TEXTURE";sc.view_settings.view_transform="Standard"
cam=bpy.data.objects.new("c",bpy.data.cameras.new("c"));sc.collection.objects.link(cam);sc.camera=cam;cam.data.type="ORTHO";cam.data.ortho_scale=2;sc.render.resolution_x=sc.render.resolution_y=1000
for nome,p,r in(("frente",(0,-5,.95),(math.pi/2,0,0)),("lado",(5,0,.95),(math.pi/2,0,math.pi/2)),("costas",(0,5,.95),(math.pi/2,0,math.pi))):
    cam.location=p;cam.rotation_euler=r;sc.render.filepath=os.path.join(SAI,nome+".png");bpy.ops.render.render(write_still=True)
print("FIM",time.time()-t0)
