"""Recorta as artes geradas (laboratorio/ceramica) para cooperativo/assets/ceramica.
Uso: python scripts/arte-ceramica.py"""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw
RAIZ=Path(__file__).resolve().parent.parent
ORI,DES=RAIZ/'laboratorio/ceramica',RAIZ/'cooperativo/assets/ceramica'
DES.mkdir(parents=True,exist_ok=True)
rgb=lambda h:tuple(int(h[i:i+2],16) for i in(1,3,5))
VERNIZ,LINHO=rgb('#1C1311'),rgb('#F1E2C3')

# Reis: cinco painéis; os mantos azuis passam para a cor do povo (matiz, saturação e brilho).
reis=Image.open(ORI/'arte-reis.png').convert('RGB')
PAINEL={'agamemnon':(5,303),'menelau':(311,609),'ajax':(619,917),'aquiles':(927,1225),'odisseu':(1234,1532)}
MANTO={'menelau':(152,1.0,1.45),'aquiles':(120,1.0,1.5)}  # matiz 0-255
for nome,(a,b) in PAINEL.items():
    im=reis.crop((a,75,b,75+int((b-a)*1.45)))
    if nome in MANTO:
        h,sa,v=im.convert('HSV').split();t,ks,kv=MANTO[nome]
        m=ImageChops.multiply(h.point(lambda x:255 if 115<x<170 else 0),sa.point(lambda x:255 if x>60 else 0))
        novo=Image.merge('HSV',(h.point(lambda x:t),sa.point(lambda x:min(255,int(x*ks))),v.point(lambda x:min(255,int(x*kv))))).convert('RGB')
        im.paste(novo,(0,0),m)
    im.resize((480,696),Image.LANCZOS).save(DES/f'rei-{nome}.webp',quality=88)
    l=b-a;im.crop((0,10,l,10+l)).resize((160,160),Image.LANCZOS).save(DES/f'rosto-{nome}.webp',quality=88)

# Medalhões: só a silhueta é aproveitada; o disco é refeito com a cor exata da paleta.
R_,G_,B_=Image.open(ORI/'arte-icones.png').convert('RGB').split();folha=ImageChops.lighter(ImageChops.lighter(R_,G_),B_)
clara=lambda h,k=.25:tuple(round(x*(1-k)+y*k) for x,y in zip(rgb(h),LINHO))
G=[['comida','madeira','bronze','gloria'],['pop','mic','sal','fti'],['ita','t','atena','machado']]
COR={'comida':rgb('#DDA743'),'madeira':rgb('#B98450'),'bronze':rgb('#C8673A'),'gloria':LINHO,'pop':rgb('#6E9C80'),'atena':rgb('#DDA743'),'machado':rgb('#B98450'),
 'mic':clara('#7E4A78',.3),'esp':clara('#4A74B0'),'sal':rgb('#E08A3A'),'fti':rgb('#3FA796'),'ita':rgb('#93A544'),'t':clara('#A32D22',.15)}
def medalha(nome,sil):
    n=512;im=Image.new('RGBA',(n,n));d=ImageDraw.Draw(im)
    d.ellipse((2,2,n-3,n-3),fill=LINHO+(255,));d.ellipse((24,24,n-25,n-25),fill=COR[nome]+(255,))
    im.paste(Image.new('RGBA',(n,n),VERNIZ+(255,)),(0,0),sil)
    pre='povo-' if nome in('mic','esp','sal','fti','ita','t') else ''
    im.resize((128,128),Image.LANCZOS).save(DES/f'{pre}{nome}.webp',quality=92)
for i,lin in enumerate(G):
    for j,nome in enumerate(lin):
        y0,x0=round(i*341.3),j*384;c=folha.crop((x0,y0,x0+384,y0+341))
        x1,y1,x2,y2=c.point(lambda v:255 if v>120 else 0).getbbox();cx,cy,r=(x1+x2)/2,(y1+y2)/2,(x2-x1)/2
        dentro=Image.new('L',c.size);ImageDraw.Draw(dentro).ellipse((cx-r*.9,cy-r*.9,cx+r*.9,cy+r*.9),fill=255)
        a=ImageChops.multiply(c.point(lambda v:max(0,min(255,round((92-v)/42*255)))),dentro)
        medalha(nome,a.crop((round(cx-r),round(cy-r),round(cx+r),round(cy+r))).resize((512,512),Image.LANCZOS))
# Lambda de Esparta, desenhado.
l=Image.new('L',(512,512));ImageDraw.Draw(l).polygon([(222,92),(290,92),(404,404),(326,404),(256,200),(186,404),(108,404)],fill=255);medalha('esp',l)

# Ícones pequenos: aqui o medalhão inteiro serve; o disco é trocado só na borda, para igualar o aro dos outros.
folha2=Image.open(ORI/'arte-icones2.png').convert('RGB')
NOMES2=['tenda','pesca','fazenda','mina','altar','quartel','guerra','paz','troca','terra','explorar','inverno','fome','heroi','barricada','anfora']
CX,CY,R2=[313.5,617,917,1221],[131,386,636,888],123
for k,nome in enumerate(NOMES2):
    x,y=CX[k%4],CY[k//4];c=folha2.crop((round(x-R2),round(y-R2),round(x+R2),round(y+R2))).resize((512,512),Image.LANCZOS)
    m=Image.new('L',(512,512));ImageDraw.Draw(m).ellipse((20,20,491,491),fill=255)
    im=Image.new('RGBA',(512,512));ImageDraw.Draw(im).ellipse((2,2,509,509),fill=LINHO+(255,));im.paste(c,(0,0),m)
    im.resize((128,128),Image.LANCZOS).save(DES/f'{nome}.webp',quality=92)
