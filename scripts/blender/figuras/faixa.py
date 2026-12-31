# python faixa.py <pasta> [ângulos topo base]: tira os desenhos da barra da túnica do Heitor na pintura (cor.png) e deixa a faixa lisa, com os filetes.
# Precisa de numpy (Python do Blender) e lê/grava PPM: converta com PIL antes e depois (cor-cavalos.ppm -> cor-lisa.ppm).
# Heitor: '-150.0000,-79.9416,-37.4062,-9.8832,25.1460,75.1877,125.2294,150.0000 0.7275,0.7275,0.7159,0.7117,0.7117,0.7243,0.7254,0.7254 0.6225,0.6225,0.6046,0.6004,0.6015,0.6151,0.6204,0.6204'
import sys,numpy as np
def le(n):
    b=open(n,'rb').read();h=b.split(b'\n',3);W,H=map(int,h[1].split());return np.frombuffer(h[3],np.uint8).reshape(H,W,3).copy()
def grava(n,a):open(n,'wb').write(b'P6\n%d %d\n255\n'%(a.shape[1],a.shape[0])+a.tobytes())
P=sys.argv[1];im=le(P+'/cor-cavalos.ppm');H,W=im.shape[:2]
Z=np.load(P+'/malha.npz');c=Z['co'];co=np.stack([c[:,0],c[:,2],-c[:,1]],1);F=Z['vi'].reshape(-1,3);uv=Z['uv'].reshape(-1,3,2)
f=co[F].mean(1);fs=np.where((f[:,1]>.55)&(f[:,1]<.78)&(abs(f[:,0])<.27)&(f[:,2]>-.16))[0]
xs=[];ys=[];ps=[]
for i in fs:
    t=np.stack([uv[i][:,0]*W,(1-uv[i][:,1])*H],1)-.5;a,b=np.floor(t.min(0)).astype(int)-2,np.ceil(t.max(0)).astype(int)+2
    gx,gy=np.meshgrid(np.arange(max(a[0],0),min(b[0],W-1)+1),np.arange(max(a[1],0),min(b[1],H-1)+1));gx=gx.ravel();gy=gy.ravel()
    M=np.array([[*t[0],1],[*t[1],1],[*t[2],1]]).T
    if abs(np.linalg.det(M))<1e-6:continue
    w=np.linalg.solve(M,np.stack([gx,gy,np.ones(len(gx))])).T;L=np.linalg.norm(t[[1,2,0]]-t,axis=1).max();k=w.min(1)>-2.2/max(L,1);w=np.clip(w[k],0,1);w/=w.sum(1,keepdims=True)
    c_=im[gy[k],gx[k]].astype(float)
    if len(c_)==0 or ((c_[:,0]>45)&(c_[:,0]>c_[:,1]*1.8)).mean()>.5:continue
    xs.append(gx[k]);ys.append(gy[k]);ps.append(w@co[F[i]])
x=np.concatenate(xs);y=np.concatenate(ys);p=np.concatenate(ps);cor=im[y,x].astype(float);ang=np.degrees(np.arctan2(p[:,0],p[:,2]+.0))
def mapa(c,n):
    m=np.zeros((220,1200,3),np.uint8);i=((ang+150)/300*1199).astype(int);j=((.78-p[:,1])/.23*219).astype(int);k=(i>=0)&(i<1200)&(j>=0)&(j<220);m[j[k],i[k]]=c[k];grava(P+'/'+n,m)
# só a face de fora da saia: a perna e o forro ficam como estão
fora=(p[:,0]/.235)**2+((p[:,2]-.01)/.155)**2>.72;x=x[fora];y=y[fora];p=p[fora];cor=cor[fora];ang=ang[fora]
mapa(cor,'faixa-antes.ppm')
if len(sys.argv)>2:
    A,T,B=[np.array(v.split(','),float) for v in sys.argv[2:5]]
    oc=(cor[:,0]>170)&(cor[:,1]>110)&(cor[:,2]<140)&(p[:,1]<np.interp(ang,A,T))&(p[:,1]>np.interp(ang,A,B));med=np.median(cor[oc],0);print('ocre',med)
    al=(p[:,1]<np.interp(ang,A,T))&(p[:,1]>np.interp(ang,A,B))&~((cor[:,0]>45)&(cor[:,0]>cor[:,1]*1.8))&~((cor[:,0]>222)&(cor[:,2]>116));im[y[al],x[al]]=med;grava(P+'/cor-lisa.ppm',im);mapa(im[y,x],'faixa-depois.ppm');print('texels',int(al.sum()))
