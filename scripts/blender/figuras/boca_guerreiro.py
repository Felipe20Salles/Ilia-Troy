# Limpa a pintura da boca do guerreiro: tira as duas manchas sob o lábio e marca a linha da boca. blender -b -P boca_guerreiro.py -- pasta
import bpy,sys,os,numpy as np
P=sys.argv[-1];bpy.ops.wm.open_mainfile(filepath=os.path.join(P,"leve.blend"));m=bpy.data.objects["leve"].data
im=bpy.data.images.load(os.path.join(P,"cor.png"));W,H=im.size;a=np.empty(W*H*4,np.float32);im.pixels.foreach_get(a);a=a.reshape(H,W,4)
uv=m.uv_layers[0].data;LINHA=np.array([.29,.10,.06]);n1=n2=0
def cor(c0,c1):  # cor mediana da pintura numa caixa do rosto
    v=[]
    for p in m.polygons:
        c=p.center
        if c.y<-.06 and all(c0[i]<c[j]<c1[i] for i,j in((0,0),(1,2))):
            t=sum((uv[l].uv for l in p.loop_indices),start=uv[0].uv*0)/3;v.append(a[min(H-1,int(t[1]*H)),min(W-1,int(t[0]*W)),:3])
    return np.median(np.array(v),0)
BARBA=cor((-.02,1.53),(.02,1.55));PELE=cor((.018,1.612),(.03,1.63));print('cores',BARBA,PELE)
for p in m.polygons:
    c=p.center
    if not(1.53<c.z<1.632 and abs(c.x)<.06 and c.y<-.06):continue
    q=np.array([m.vertices[m.loops[l].vertex_index].co[:] for l in p.loop_indices]);u=np.array([uv[l].uv[:] for l in p.loop_indices])*[W,H]-.5
    x0,y0=np.floor(u.min(0)-2).astype(int);x1,y1=np.ceil(u.max(0)+2).astype(int);X,Y=np.meshgrid(np.arange(max(x0,0),min(x1,W-1)+1),np.arange(max(y0,0),min(y1,H-1)+1))
    d=np.linalg.det(np.array([u[1]-u[0],u[2]-u[0]]))
    if abs(d)<1e-6:continue
    b1=((X-u[0,0])*(u[2,1]-u[0,1])-(Y-u[0,1])*(u[2,0]-u[0,0]))/d;b2=((u[1,0]-u[0,0])*(Y-u[0,1])-(u[1,1]-u[0,1])*(X-u[0,0]))/d;b0=1-b1-b2
    e=2/max(1,abs(d)**.5);k=(b0>-e)&(b1>-e)&(b2>-e);x=b0*q[0,0]+b1*q[1,0]+b2*q[2,0];z=b0*q[0,2]+b1*q[1,2]+b2*q[2,2];px=a[Y,X,:3]
    lum=px.mean(2);man=k&(abs(x)<.0315)&(z>1.535)&(z<1.5622)&(lum>.24);px[man]=BARBA
    suj=k&(abs(x)>.02)&(abs(x)<.0345)&(z>1.611)&(z<1.63)&(lum<.4);px[suj]=PELE
    lin=k&(abs(x)<.027)&(abs(z-(1.5712-3.5*x*x))<.0014*(1-(x/.03)**2)+.0004);px[lin]=LINHA;a[Y,X,:3]=px;n1+=man.sum();n2+=lin.sum()
im.pixels.foreach_set(a.ravel());im.filepath_raw=os.path.join(P,"cor.png");im.file_format="PNG";im.save();print("BOCA",n1,n2)
