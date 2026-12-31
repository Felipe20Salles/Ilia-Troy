# python cor.py pasta : clareia o preto puro para o preto quente da paleta e troca o verde do desenho por roxo,
# que o jogo reconhece e pinta com a cor de cada povo.
import sys
from PIL import Image,ImageChops,ImageFilter
P=sys.argv[1];im=Image.open(P+'/cor.png').convert('RGB')
if not any(n in P for n in('portao','muralha','palacio','casa','altar','fogueira','barricada','lenhadores','mina')):
    h,s,v=im.convert('HSV').split();fx=lambda c,a,b:c.point(lambda x:255 if a<=x<=b else 0);mu=ImageChops.multiply
    ve=mu(mu(fx(h,33,95),fx(s,42 if 'nau' in P else 60,255)),fx(v,35,205))
    ve=ve.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(3))
    r=v.point(lambda x:min(255,round(x*1.12)));im=Image.composite(Image.merge('HSV',(h.point(lambda x:213),s.point(lambda x:min(150,x)),r)).convert('RGB'),im,ve);ve.save(P+'/mascara.png')
b=(34,24,20);im=Image.merge('RGB',[c.point(lambda x,b=b:round(b+x*(255-b)/255)) for c,b in zip(im.split(),b)]);im.save(P+'/cor-jogo.png')
