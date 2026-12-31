# Veste o esqueleto da tropa numa figura nova: ossos na medida dela, mesmas orientações, pesos por região. python osso.py pasta tropa.glb saida.glb
import sys,json,struct,io,numpy as np

P,TR,OUT=sys.argv[1:4];cfg=json.load(open(P+'/juntas.json'))
b=open(TR,'rb').read();n=struct.unpack('<I',b[12:16])[0];G=json.loads(b[20:20+n]);BIN=b[28+n:]
def acc(i):
    a=G['accessors'][i];v=G['bufferViews'][a['bufferView']];k={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    assert a['componentType']==5126;return np.frombuffer(BIN,np.float32,a['count']*k,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k).astype(float)
def qm(q):
    x,y,z,w=np.array(q)/np.linalg.norm(q);return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def mq(m):
    w=np.sqrt(max(0,1+m[0,0]+m[1,1]+m[2,2]))/2;x=np.sqrt(max(0,1+m[0,0]-m[1,1]-m[2,2]))/2;y=np.sqrt(max(0,1-m[0,0]+m[1,1]-m[2,2]))/2;z=np.sqrt(max(0,1-m[0,0]-m[1,1]+m[2,2]))/2
    if w>1e-4:x=np.copysign(x,m[2,1]-m[1,2]);y=np.copysign(y,m[0,2]-m[2,0]);z=np.copysign(z,m[1,0]-m[0,1])
    else:
        k=np.argmax([x,y,z]);v=[m[0],m[1],m[2]]
        if k==0:y=np.copysign(y,m[0,1]);z=np.copysign(z,m[0,2])
        elif k==1:x=np.copysign(x,m[0,1]);z=np.copysign(z,m[1,2])
        else:x=np.copysign(x,m[0,2]);y=np.copysign(y,m[1,2])
    q=np.array([x,y,z,w]);return q/np.linalg.norm(q)
N=G['nodes'];nm=lambda i:N[i]['name'].split(':')[-1];J=G['skins'][0]['joints'];pai={c:i for i,x in enumerate(N) for c in x.get('children',[])}
RAIZ=[i for i,x in enumerate(N) if x['name']=='Tropa'][0];RR=qm(N[RAIZ].get('rotation',[0,0,0,1]));RS=np.array(N[RAIZ].get('scale',[1,1,1]));RT=np.array(N[RAIZ].get('translation',[0,0,0]))
def fk(rot,tra):
    R={RAIZ:RR};T={RAIZ:RT}
    def d(i):
        for c in N[i].get('children',[]):
            if 'mesh' in N[c]:continue
            R[c]=R[i]@qm(rot.get(c,N[c].get('rotation',[0,0,0,1])));T[c]=T[i]+R[i]@(RS*np.array(tra.get(c,N[c].get('translation',[0,0,0]))));d(c)
    d(RAIZ);return R,T
def pose(nome,f):
    a=[x for x in G['animations'] if x['name']==nome][0];ro={};tr={}
    for c in a['channels']:
        s=a['samplers'][c['sampler']];o=acc(s['output']);k=min(len(o)-1,round(f*(len(o)-1)));p=c['target']['path']
        if p=='rotation':ro[c['target']['node']]=o[k]
        if p=='translation':tr[c['target']['node']]=o[k]
    return ro,tr
R0,T0=fk({},{});print('repouso',{nm(i):np.round(T0[i],3).tolist() for i in J if nm(i) in('Hips','Spine','Spine1','Spine2','Neck','Head','LeftFoot','LeftToeBase')},'escala raiz',RS)
A,_=pose('andar',0);B,_=pose('andar',.5);mei={}
for i in A:
    q,r=A[i],B[i];r=r if q@r>0 else -r;mei[i]=(q+r)/np.linalg.norm(q+r)
RA,TA=fk(mei,{})
ESC=cfg['escala'];JT={}
for k,v in cfg['juntas'].items():
    v=np.array(v,float)*ESC
    if k[0]=='*':JT['Left'+k[1:]]=v;JT['Right'+k[1:]]=v*[-1,1,1]
    else:JT[k]=v
def mira(a,b_):
    a=a/np.linalg.norm(a);b_=b_/np.linalg.norm(b_);v=np.cross(a,b_);c=a@b_;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
ID={nm(i):i for i in J};RB={}
for nome,i in ID.items():RB[nome]=R0[i]
for s in('Left','Right'):
    for x,y in((s+'Shoulder',s+'Arm'),(s+'Arm',s+'ForeArm'),(s+'ForeArm',s+'Hand')):
        RB[x]=mira(TA[ID[y]]-TA[ID[x]],JT[y]-JT[x])@RA[ID[x]]
    RB[s+'Hand']=mira(TA[ID[s+'Hand']]-TA[ID[s+'ForeArm']],JT[s+'Hand']-JT[s+'ForeArm'])@RA[ID[s+'Hand']]
    for x,y in((s+'UpLeg',s+'Leg'),(s+'Leg',s+'Foot')):RB[x]=mira(T0[ID[y]]-T0[ID[x]],JT[y]-JT[x])@R0[ID[x]]
    a=(T0[ID[s+'ToeBase']]-T0[ID[s+'Foot']])*[1,0,1];c=(JT[s+'ToeBase']-JT[s+'Foot'])*[1,0,1];RB[s+'Foot']=mira(a,c)@R0[ID[s+'Foot']];RB[s+'ToeBase']=mira(a,c)@R0[ID[s+'ToeBase']]
# ---- malha
Z=np.load(P+'/malha.npz');conv=lambda v:np.stack([v[:,0],v[:,2],-v[:,1]],1);co=conv(Z['co'])*ESC;no=conv(Z['no']);vi=Z['vi'];uv=Z["uv"].copy();F=vi.reshape(-1,3);px=np.fromfile(P+'/cor.raw',np.uint8);LD=int((len(px)/3)**.5);px=px.reshape(LD,LD,3)/255.;H,W=px.shape[:2]
u=uv.reshape(-1,3,2);am=np.stack([px[np.clip(((1-((u*w[None,:,None]).sum(1))[:,1])*H).astype(int),0,H-1),np.clip(((u*w[None,:,None]).sum(1)[:,0]*W).astype(int),0,W-1)] for w in(np.array([1,1,1])/3,np.array([.6,.2,.2]),np.array([.2,.6,.2]),np.array([.2,.2,.6]))]).mean(0)
r,g,bb=am.T;lum=am.mean(1);CAN={'r':r,'g':g,'b':bb,'lum':lum}
# regra de cor em dados: [[canal, '<' ou '>', canal de referência ou null, fator], ...], todas valendo
def regra(L):return np.logical_and.reduce([(np.less if op=='<' else np.greater)(CAN[a],(CAN[ref] if ref else 1.)*float(k)) for a,op,ref,k in L])
capa=(bb>r*1.25)&(lum<cfg.get('lumCapa',.34)) if 'capa' not in cfg else regra(cfg['capa'])
# com regra de cor própria, só a maior mancha ligada é manto (as barras da roupa ficam de fora)
if 'capa' in cfg:
    ro=np.arange(len(co));fk_=F[capa]
    while True:
        n_=ro.copy();mi=ro[fk_].min(1)
        for k in range(3):np.minimum.at(n_,fk_[:,k],mi)
        n_=n_[n_]
        if (n_==ro).all():break
        ro=n_
    gr=ro[F[:,0]];q_,ct_=np.unique(gr[capa],return_counts=True);print('manchas',[int(x) for x in sorted(ct_)[::-1][:6]]);capa=capa&(gr==q_[ct_.argmax()])
# manto colado na saia ou nas pernas: nessas alturas a posição decide. [y mín, y máx, |x| do lado, z do lado, z com a cor, z sempre]
for y0,y1,xl,zl,zc,zs in cfg.get('zonaCapa',[]):
    f_=(co/ESC)[F].mean(1);k_=(f_[:,1]>=y0)&(f_[:,1]<y1);az=regra(cfg['capa']);capa=np.where(k_,(f_[:,2]<zs)|(az&(f_[:,2]<zc))|((np.abs(f_[:,0])>xl)&(f_[:,2]<zl)),capa)
# manto solto mas da mesma cor da roupa: uma curva vista de cima separa os dois. {y:[mín,máx], z:[...], x:[...]}: além de |x| é manto
if 'curvaCapa' in cfg:
    k=cfg['curvaCapa'];f_=(co/ESC)[F].mean(1);capa=np.where((f_[:,1]>=k['y'][0])&(f_[:,1]<k['y'][1]),(np.abs(f_[:,0]-k.get('meio',0))>np.interp(f_[:,2],k['z'],k['x']))&(r<.8),capa)
# nas zonas acima, conserta tinta trocada: azul na perna vira pele, pele no manto vira cor do manto
if 'zonaCapa' in cfg:
    f_=(co/ESC)[F].mean(1);y_=f_[:,1];az=regra(cfg['capa']);y0=min(z_[0] for z_ in cfg['zonaCapa']);y1=max([z_[1] for z_ in cfg['zonaCapa']]+cfg.get('curvaCapa',{'y':[0]})['y'][-1:]);zo=(y_>=y0)&(y_<y1)
    def pinta(alvo,fonte):
        if not alvo.any():return
        i_=np.where(fonte)[0];k_=i_[np.abs(am[i_]-np.median(am[i_],0)).sum(1).argmin()];uv.reshape(-1,3,2)[alvo]=uv.reshape(-1,3,2)[k_].mean(0)
    pele=(r>.75)&(bb<.5)&(y_>y0)&(y_<.68);perna=zo&~capa&(r<.7)&(y_<.69)&(f_[:,2]<cfg.get('zPerna',.02));pinta(perna,pele);pinta(zo&capa&~az,zo&capa&az);print('tinta',int(perna.sum()),int((zo&capa&~az).sum()))
# manchas escuras em cima da pele: [x mín, x máx, y mín, y máx, z mín, z máx]
# 'mancha': caixas onde respingos escuros ou vermelhos na perna recebem a cor da face limpa mais próxima (7º valor: vermelho mínimo da fonte, para pegar só pele)
for x0,x1,y0,y1,z0,z1,*cl in cfg.get('mancha',[]):
    f_=(co/ESC)[F].mean(1);cx=(f_[:,0]>x0)&(f_[:,0]<x1)&(f_[:,1]>y0)&(f_[:,1]<y1)&(f_[:,2]>z0)&(f_[:,2]<z1)&~capa;T_=uv.reshape(-1,3,2);su=np.zeros(len(F),bool)
    for i_ in range(9):
        for j_ in range(9-i_):
            q_=(T_*np.array([i_/8,j_/8,(8-i_-j_)/8])[None,:,None]).sum(1);c_=px[np.clip(((1-q_[:,1])*H).astype(int),0,H-1),np.clip((q_[:,0]*W).astype(int),0,W-1)];su|=(c_.max(1)<.42)|(c_[:,1]<c_[:,0]*.55)
    su&=cx;bo=np.where(cx&~su&(r>(cl[0] if cl else 0)))[0]
    for i_ in np.where(su)[0]:T_[i_]=T_[bo[((f_[bo]-f_[i_])**2).sum(1).argmin()]].mean(0)
    print('manchas limpas',int(su.sum()),'de',int(cx.sum()))
# 'linho': restos de pele em cima do pano, nas mesmas caixas, recebem a cor do pano mais próximo
for x0,x1,y0,y1,z0,z1 in cfg.get('linho',[]):
    f_=(co/ESC)[F].mean(1);cx=(f_[:,0]>x0)&(f_[:,0]<x1)&(f_[:,1]>y0)&(f_[:,1]<y1)&(f_[:,2]>z0)&(f_[:,2]<z1);T_=uv.reshape(-1,3,2);su=np.zeros(len(F),bool)
    for i_ in range(7):
        for j_ in range(7-i_):
            q_=(T_*np.array([i_/6,j_/6,(6-i_-j_)/6])[None,:,None]).sum(1);c_=px[np.clip(((1-q_[:,1])*H).astype(int),0,H-1),np.clip((q_[:,0]*W).astype(int),0,W-1)];su|=(c_[:,0]>.5)&(c_[:,2]<c_[:,0]*.62)
    su&=cx;bo=np.where(cx&~su)[0]
    if len(bo):
        for i_ in np.where(su)[0]:T_[i_]=T_[bo[((f_[bo]-f_[i_])**2).sum(1).argmin()]].mean(0)
    print('pano',int(su.sum()),'de',int(cx.sum()))
# 'claro': respingos de linho em cima da pele, mesmas caixas
for x0,x1,y0,y1,z0,z1 in cfg.get('claro',[]):
    f_=(co/ESC)[F].mean(1);cx=(f_[:,0]>x0)&(f_[:,0]<x1)&(f_[:,1]>y0)&(f_[:,1]<y1)&(f_[:,2]>z0)&(f_[:,2]<z1);T_=uv.reshape(-1,3,2);su=np.zeros(len(F),bool)
    for i_ in range(7):
        for j_ in range(7-i_):
            q_=(T_*np.array([i_/6,j_/6,(6-i_-j_)/6])[None,:,None]).sum(1);su|=px[np.clip(((1-q_[:,1])*H).astype(int),0,H-1),np.clip((q_[:,0]*W).astype(int),0,W-1)][:,2]>.5
    su&=cx;bo=np.where(cx&~su)[0]
    for i_ in np.where(su)[0]:T_[i_]=T_[bo[((f_[bo]-f_[i_])**2).sum(1).argmin()]].mean(0)
    print('respingos',int(su.sum()),'de',int(cx.sum()))
for x0,x1,y0,y1,z0,z1 in cfg.get('limpa',[]):
    f_=(co/ESC)[F].mean(1);cx=(f_[:,0]>x0)&(f_[:,0]<x1)&(f_[:,1]>y0)&(f_[:,1]<y1)&(f_[:,2]>z0)&(f_[:,2]<z1)&~capa;su=cx&(r<.89);bo=np.where(cx&~su)[0];k_=bo[np.abs(am[bo]-np.median(am[bo],0)).sum(1).argmin()];uv.reshape(-1,3,2)[su]=uv.reshape(-1,3,2)[k_].mean(0);print('limpas',int(su.sum()),'de',int(cx.sum()))
# perto da mão, tudo que não é cor de pele é manto: o pano não pode seguir os dedos
fc=(co/ESC)[F].mean(1);junto=(np.abs(fc[:,0])>cfg['mao']['x']-.03)&(fc[:,1]>cfg['mao']['y'][0]-.1)&(fc[:,1]<cfg['mao']['y'][1]+.12)
if capa.any():capa|=junto&(r<bb*1.25)
nv=len(co);cv=np.zeros(nv);ct=np.zeros(nv)
for k in range(3):np.add.at(cv,F[:,k],capa);np.add.at(ct,F[:,k],1)
ehc=cv/np.maximum(ct,1)>.5
X,Y,Zz=(co/ESC).T;sm=lambda a,b_,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b_-a),0,1))
IX={nm(i):k for k,i in enumerate(J)};PE=np.zeros((nv,len(J)));j=lambda k:JT[k]/ESC
def tronco(y):
    p=np.zeros((len(y),len(J)));L=['Hips','Spine','Spine1','Spine2'];ys=[j(k)[1] for k in L];r_=np.ones(len(y))
    for a in range(3,0,-1):t=sm(ys[a-1],ys[a],y);p[:,IX[L[a]]]=r_*t;r_=r_*(1-t)
    p[:,IX['Hips']]=r_;return p
def cadeia(q,ks,raios):
    # peso ao longo de um membro: projeta no eixo e mistura perto de cada junta
    p=np.zeros((len(q),len(J)));r_=np.ones(len(q))
    for a in range(len(ks)-1,0,-1):
        c=j(ks[a]);d=(c-j(ks[a-1]));d/=np.linalg.norm(d);t=sm(-raios[a],raios[a],(q-c)@d);p[:,IX[ks[a]]]=r_*t;r_=r_*(1-t)
    p[:,IX[ks[0]]]=r_;return p
q=co/ESC;base=tronco(Y);PE[:]=base;C=cfg
# braços
for s,sg in(('Left',1),('Right',-1)):
    ax=X*sg;om=j(s+'Arm');mao=j(s+'Hand')
    lim=C['bracoX'][0]+(C['bracoX'][1]-C['bracoX'][0])*np.clip((om[1]-Y)/(om[1]-mao[1]),0,1.3)
    B_=(ax>lim-.03)&(Y>C['maoY'])&(Y<om[1]+.16)&~ehc;t=sm(-.03,.03,ax-lim)[:,None]
    br=cadeia(q,[s+'Arm',s+'ForeArm',s+'Hand'],[0,.05,.03]);PE[B_]=(PE*(1-t)+br*t)[B_]
# saia e pernas
def saia(y,x,topo,barra):
    p=np.zeros((len(y),len(J)));t=.95*sm(topo,topo-.2,y);e=sm(-.1,.1,x);p[:,IX['Hips']]=1-t;p[:,IX['LeftUpLeg']]=t*e;p[:,IX['RightUpLeg']]=t*(1-e);return p
bx=(Y<C['saia'][0])&(np.abs(X)<C['saiaX'])&~ehc;PE[bx]=saia(Y,X,*C['saia'])[bx]
pe=(Y<C['saia'][1])&~ehc
for s,sg in(('Left',1),('Right',-1)):
    m=pe&(X*sg>0);PE[m]=cadeia(q,[s+'UpLeg',s+'Leg',s+'Foot',s+'ToeBase'],[0,.05,.035,.03])[m]
# cabeça e pescoço
cb=(Y>C['pescoco'])&(np.abs(X)<.16)&~ehc;t=sm(C['pescoco'],j('Neck')[1]+.03,Y)[:,None];t2=sm(j('Head')[1]-.05,j('Head')[1]+.02,Y)
# contorno da cabeça (z -> altura do queixo, das abas do elmo e da nuca): tudo acima dele move inteiro com a cabeça
dura=np.zeros(nv,bool)
if 'cabeca' in C:lm=np.interp(Zz,*C['cabeca']);t2=sm(lm-.045,lm,Y);dura=(Y>=lm)&(np.abs(X)<.16)&~ehc
hc=np.zeros_like(PE);hc[:,IX['Head']]=t2;hc[:,IX['Neck']]=1-t2;PE[cb]=(base*(1-t)+hc*t)[cb]
# manto: preso nas costas, segue um pouco o quadril e as pernas; sobre o ombro acompanha metade do braço
if ehc.any():
    y=Y;t=sm(1.36,.8,y);l=.35*sm(.85,.35,y);e=sm(-.12,.12,X);p=np.zeros_like(PE);p[:,IX['Spine2']]=1-t;p[:,IX['Hips']]=t*(1-l);p[:,IX['LeftUpLeg']]=t*l*e;p[:,IX['RightUpLeg']]=t*l*(1-e)
    for s,sg in(('Left',1),('Right',-1)):
        k=(C['mantoBraco']*sm(.15,.29,X*sg)*sm(1.12,1.3,y)*sm(-.24,-.12,Zz))[:,None];a=np.zeros_like(p);a[:,IX[s+'Arm']]=1;p=p*(1-k)+a*k
    PE[ehc]=p[ehc]
# mãos fechadas: os dedos se enrolam em volta do cabo
PU={}
for s,sg in(('Left',1),('Right',-1)):
    m_=C['mao'];K_=np.array(m_['no'])*[sg,1,1];d=np.array(m_['dir'],float)*[sg,1,1];d/=np.linalg.norm(d);n_=np.array([-sg,0,0.]);n_-=d*(n_@d);n_/=np.linalg.norm(n_);r_=m_['raio']
    sel=~ehc&(X*sg>m_['x'])&(Y>m_['y'][0])&(Y<m_['y'][1]);v_=q-K_;s_=v_@d;h_=v_@n_;lat=v_-np.outer(s_,d)-np.outer(h_,n_);th=np.minimum(s_/r_,m_.get('max',3.6));ra=np.maximum(r_-h_,.006)
    novo=K_+lat+np.outer(r_-ra*np.cos(th),n_)+np.outer(ra*np.sin(th),d);w_=sel&(s_>0);co[w_]=novo[w_]*ESC
    PU[s+'Hand']=(RB[s+'Hand'].T@((K_+n_*r_*.75)*ESC-JT[s+'Hand'])/RS).tolist();print(s,'dedos',int(w_.sum()),PU[s+'Hand'])
# suaviza entre vizinhos do mesmo tipo (no ombro, manto e manga vão juntos)
E_=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);E_=np.concatenate([E_,E_[:,::-1]]);E_=E_[(ehc[E_[:,0]]==ehc[E_[:,1]])|(np.minimum(Y[E_[:,0]],Y[E_[:,1]])>C.get('ombroY',1.12))]
for _ in range(max(5,round(5*len(F)/7000))):
    s_=np.zeros_like(PE);c_=np.zeros(nv);np.add.at(s_,E_[:,0],PE[E_[:,1]]);np.add.at(c_,E_[:,0],1);m=c_>0;PE[m]=.5*PE[m]+.5*s_[m]/c_[m,None]
PE[dura]=0;PE[dura,IX['Head']]=1;print('cabeca',int(dura.sum()))
o4=np.argsort(-PE,1)[:,:4];w4=np.take_along_axis(PE,o4,1);w4/=w4.sum(1,keepdims=True)
# 'forma': encorpa e ajusta a roupa depois dos pesos prontos. membro {osso: fator}, ombro (m), peito (fator), alturas [[de],[para]] da saia, manto {topo, alt, larg, fundo, z}
if 'forma' in C:
    f_=C['forma'];n=q*0;cap_=ehc.astype(float);seg={'Arm':'ForeArm','ForeArm':'Hand','UpLeg':'Leg','Leg':'Foot'};antes=co/ESC-q
    for s,sg in(('Left',1),('Right',-1)):
        for k,kf in f_['membro'].items():
            a_=j(s+k);d=j(s+seg[k])-a_;d/=np.linalg.norm(d);v_=q-a_;w_=PE[:,IX[s+k]]*(1-cap_)
            if k in('Arm','ForeArm'):
                if k=='Arm':w_=w_+cap_*sm(.15,.24,X*sg)*sm(1.1,1.25,Y)
            else:w_=w_*(1-sm(.56,.62,Y))
            n+=(w_*(kf-1))[:,None]*(v_-np.outer(v_@d,d))
        br=(PE[:,IX[s+'Arm']]+PE[:,IX[s+'ForeArm']]+PE[:,IX[s+'Hand']])*(1-cap_)+cap_*sm(.12,.24,X*sg)*sm(1.05,1.3,Y);n[:,0]+=sg*f_['ombro']*br
        n[:,1]+=f_.get('sobe',0)*sm(.1,.2,X*sg)*sm(1.3,1.42,Y)*(1-dura)
        for k in('Arm','ForeArm','Hand'):JT[s+k]=JT[s+k]+np.array([sg*f_['ombro'],0,0])*ESC
    br=np.clip(sum(PE[:,IX[s+k]] for s in('Left','Right') for k in('Arm','ForeArm','Hand')),0,1)
    t=(f_['peito']-1)*sm(1.08,1.3,Y)*(1-sm(1.48,1.56,Y))*(1-br*(1-cap_));n[:,0]+=np.clip(X,-.2,.2)*t;n[:,2]+=(Zz-.02)*t
    m=(~ehc)&(np.abs(X)<C['saiaX']);n[m,1]+=np.interp(Y[m],*f_['alturas'])-Y[m]
    k=f_['manto'];b_=np.clip((k['topo']-Y)/(k['topo']-.26),0,1)*cap_;b2=sm(0,.6,b_);n[:,1]+=np.maximum(k['topo']-Y,0)*(1-k['alt'])*cap_;n[:,0]+=X*(k['larg']-1)*b2;n[:,2]+=(Zz-k['z'])*(k['fundo']-1)*b2*(Zz<k['z'])
    co=(q+antes+n)*ESC
# manto e corpo se separam onde só se encostam
mis=(ehc[F].any(1))&(~ehc[F].all(1));print('faces',len(F),'manto',int(capa.sum()),'mistas',int(mis.sum()))
solta=mis&(Y[F].max(1)<C.get('ombroY',1.12));
# sobras do modelo que ficam escondidas entre as pernas: [|x| máx, y mín, y máx, z mín, z máx]
for x_,y0,y1,z0,z1 in C.get('tira',[]):f_=q[F].mean(1);solta|=(np.abs(f_[:,0])<x_)&(f_[:,1]>y0)&(f_[:,1]<y1)&(f_[:,2]>z0)&(f_[:,2]<z1)
vi=vi.reshape(-1,3)[~solta].ravel();uv=uv.reshape(-1,3,2)[~solta].reshape(-1,2);print('soltas',int(solta.sum()))
key=np.concatenate([vi[:,None],np.round(uv*4096)],1);_,pri,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();v=vi[pri];print('vertices',len(v))
# ---- grava GLB
bio=io.BytesIO(open(P+'/cor.jpg','rb').read());buf=b'';bv=[];ac=[]
def poe(a,ct_,tp,tgt=None,mm=False):
    global buf
    d=a.tobytes();buf+=b'\0'*(-len(buf)%4);x={'buffer':0,'byteOffset':len(buf),'byteLength':len(d)}
    if tgt:x['target']=tgt
    bv.append(x);buf+=d;y={'bufferView':len(bv)-1,'componentType':ct_,'count':len(a),'type':tp}
    if mm:y['min']=a.min(0).tolist();y['max']=a.max(0).tolist()
    ac.append(y);return len(ac)-1
f4=lambda a:np.ascontiguousarray(a,np.float32);uvg=uv[pri]*[1,-1]+[0,1]
at={'POSITION':poe(f4(co[v]),5126,'VEC3',34962,True),'NORMAL':poe(f4(no[v]),5126,'VEC3',34962),'TEXCOORD_0':poe(f4(uvg),5126,'VEC2',34962),'JOINTS_0':poe(np.ascontiguousarray(o4[v],np.uint16),5123,'VEC4',34962),'WEIGHTS_0':poe(f4(w4[v]),5126,'VEC4',34962)}
ii=poe(inv.astype(np.uint16),5123,'SCALAR',34963)
nodes=[];IB=[]
for k,i in enumerate(J):
    nome=nm(i);p_=pai[i];Rp,Tp=(RR,RT) if p_==RAIZ else (RB[nm(p_)],JT[nm(p_)]);l=Rp.T@(JT[nome]-Tp)/RS;x={'name':N[i]['name'],'rotation':mq(Rp.T@RB[nome]).tolist(),'translation':l.tolist()}
    if nome in PU:x['extras']={'punho':PU[nome]}
    ch=[J.index(c) for c in N[i].get('children',[])]
    if ch:x['children']=ch
    nodes.append(x);M=np.eye(4);M[:3,:3]=RB[nome].T/RS[0];M[:3,3]=-RB[nome].T@JT[nome]/RS[0];IB.append(M.T.ravel())
ib=poe(f4(np.array(IB)),5126,'MAT4');nJ=len(J);nodes+= [{'name':'figura','mesh':0,'skin':0},{'name':'Tropa','rotation':N[RAIZ].get('rotation',[0,0,0,1]),'scale':RS.tolist(),'translation':RT.tolist(),'children':[0,nJ]}]
buf+=b'\0'*(-len(buf)%4);bv.append({'buffer':0,'byteOffset':len(buf),'byteLength':len(bio.getvalue())});buf+=bio.getvalue();buf+=b'\0'*(-len(buf)%4)
g={'asset':{'version':'2.0'},'scene':0,'scenes':[{'nodes':[nJ+1]}],'nodes':nodes,'meshes':[{'name':'figura','primitives':[{'attributes':at,'indices':ii,'material':0}]}],'skins':[{'joints':list(range(nJ)),'inverseBindMatrices':ib}],
 'materials':[{'name':'figura','pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0}}],'textures':[{'source':0,'sampler':0}],'samplers':[{'magFilter':9729,'minFilter':9987}],'images':[{'bufferView':len(bv)-1,'mimeType':'image/jpeg'}],'accessors':ac,'bufferViews':bv,'buffers':[{'byteLength':len(buf)}]}
js=json.dumps(g,separators=(',',':')).encode();js+=b' '*(-len(js)%4);open(OUT,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(js)+len(buf))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf);print('salvo',28+len(js)+len(buf))
