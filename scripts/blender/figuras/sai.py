import bpy,sys,numpy as np,os
P=sys.argv[-1];bpy.ops.wm.open_mainfile(filepath=os.path.join(P,"leve.blend"));o=bpy.data.objects["leve"];m=o.data
nl=len(m.loops);vi=np.empty(nl,np.int32);m.loops.foreach_get("vertex_index",vi);uv=np.empty(nl*2,np.float32);m.uv_layers[0].data.foreach_get("uv",uv)
co=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get("co",co);no=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get("normal",no)
assert all(len(p.vertices)==3 for p in m.polygons)
np.savez(os.path.join(P,"malha.npz"),vi=vi,uv=uv.reshape(-1,2),co=co.reshape(-1,3),no=no.reshape(-1,3));print("ok",nl//3)
