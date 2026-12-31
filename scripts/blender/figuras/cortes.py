# cortes horizontais vistos de cima, com a cor da pintura: python(numpy) cortes.py <pasta> y y y ... -> cortes.ppm
import sys,numpy as np
P=sys.argv[1];Z=np.load(P+'/malha.npz');c=Z['co'];F=Z['vi'].reshape(-1,3);u=Z['uv'].reshape(-1,3,2)
p=np.fromfile(P+'/cor.raw',np.uint8);n=int((len(p)/3)**.5);p=p.reshape(n,n,3);ys=[float(v) for v in sys.argv[2:]];im=np.full((600,600*len(ys),3),60,np.uint8)
im[:, :]=60
w=np.array([(a,b,1-a-b) for a in np.linspace(0,1,14) for b in np.linspace(0,1-a,14)]);q=np.einsum('kv,fvd->fkd',w,c[F]).reshape(-1,3);t=np.einsum('kv,fvd->fkd',w,u).reshape(-1,2)
co=p[np.clip(((1-t[:,1])*n).astype(int),0,n-1),np.clip((t[:,0]*n).astype(int),0,n-1)]
for i,y in enumerate(ys):
    for g in range(-3,4):im[:,i*600+300+g*100 if abs(g)<3 else i*600]=100;im[300+g*100 if abs(g)<3 else 0,i*600:(i+1)*600]=100
    k=(abs(q[:,2]-y)<.008)&(abs(q[:,0])<.295)&(abs(q[:,1])<.295);X=(300+q[k,0]*1000).astype(int);Y=(300+q[k,1]*1000).astype(int)
    for a in(0,1,2):
        for b in(0,1,2):im[Y+a,X+b+i*600]=co[k]
open('cortes.ppm','wb').write(b'P6 %d %d 255\n'%(im.shape[1],600)+im.tobytes())
