# Escudos dos guerreiros: aro do desenho aprovado, cor do povo e o símbolo já usado no placar. python escudos.py <repo>
import sys
from PIL import Image,ImageDraw,ImageFilter,ImageChops
R=sys.argv[1];L=512
fo=Image.open(R+'/laboratorio/personagens/desenho-guerreiro.png').convert('RGB').crop((983,284,1405,722)).resize((L,L),Image.LANCZOS)
ic=Image.open(R+'/laboratorio/ceramica/arte-icones.png').convert('L')
CX={'mic':(579,515),'sal':(952,515),'fti':(1326,515),'ita':(207,853),'t':(582,853)}
COR={'mic':0x7e4a78,'esp':0x4a74b0,'sal':0xe08a3a,'fti':0x3fa796,'ita':0x93a544,'t':0xa32d22}
def disco(r):
    m=Image.new('L',(L*2,L*2),0);ImageDraw.Draw(m).ellipse((L-r*2,L-r*2,L+r*2,L+r*2),fill=255);return m.resize((L,L),Image.LANCZOS)
for p,c in COR.items():
    cor=((c>>16)&255,(c>>8)&255,c&255)
    if p=='esp':
        s=Image.new('L',(L*2,L*2),0);d=ImageDraw.Draw(s);d.polygon([(472,200),(552,200),(850,800),(700,800),(512,400),(324,800),(174,800)],fill=255);s=s.resize((L,L),Image.LANCZOS)
    else:
        x,y=CX[p];r=160;k=ic.crop((x-r,y-r,x+r,y+r)).resize((L,L),Image.LANCZOS)
        s=k.point(lambda v:max(0,min(255,int((62-v)*255/26))));s=ImageChops.multiply(s,disco(238))
        s=s.resize((400,400),Image.LANCZOS);q=Image.new('L',(L,L),0);q.paste(s,(56,56));s=q
    # campo: cor do povo, com uma luz pintada de leve no alto à esquerda
    lz=Image.new('L',(L,L),0);ImageDraw.Draw(lz).polygon([(0,0),(L,0),(0,L)],fill=26);lz=lz.filter(ImageFilter.GaussianBlur(5))
    campo=Image.composite(Image.new('RGB',(L,L),(255,240,215)),Image.new('RGB',(L,L),cor),lz)
    campo.paste((28,19,17),(0,0),s)
    o=fo.copy();o.paste((58,34,24),(0,0),disco(233));o.paste(campo,(0,0),disco(228))
    o.save(R+'/cooperativo/assets/figuras/escudo-soldado-%s.jpg'%p,quality=88)
