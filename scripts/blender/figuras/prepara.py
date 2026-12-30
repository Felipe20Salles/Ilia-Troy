# python prepara.py <pasta> [verniz]: 'verniz' troca o preto puro do modelo pelo preto quente da paleta, para as formas aparecerem
import sys
from PIL import Image
im=Image.open(sys.argv[1]+'/cor.png').convert('RGB')
if 'ajax' in sys.argv[1]:
    # Ájax: laranja do desenho (menos gritante) e bronze mais claro
    from PIL import ImageChops
    h,s_,v=im.convert('HSV').split();fx=lambda c,a,b:c.point(lambda x:255 if a<=x<=b else 0);mu=ImageChops.multiply
    la=mu(mu(fx(h,8,28),fx(s_,212,255)),fx(v,120,255));br=mu(mu(fx(h,20,36),fx(s_,120,205)),fx(v,90,185))
    v=Image.composite(v.point(lambda x:round(x*.9)),v,la);s_=Image.composite(s_.point(lambda x:round(x*.88)),s_,la)
    v=Image.composite(v.point(lambda x:round(min(255,x*1.18))),v,br);s_=Image.composite(s_.point(lambda x:round(min(255,x*1.08))),s_,br);h=Image.composite(h.point(lambda x:max(0,x-2)),h,br)
    im=Image.merge('HSV',(h,s_,v)).convert('RGB')
if 'trabalhador' in sys.argv[1]:
    # Trabalhador: roxo mais vivo, para o jogo reconhecer e trocar pela cor do povo
    from PIL import ImageChops
    h,s_,v=im.convert('HSV').split();fx=lambda c,a,b:c.point(lambda x:255 if a<=x<=b else 0)
    ro=ImageChops.multiply(ImageChops.multiply(fx(h,190,250),fx(s_,45,255)),fx(v,35,255))
    v=Image.composite(v.point(lambda x:min(255,round(x*1.3))),v,ro);s_=Image.composite(s_.point(lambda x:min(255,round(x*1.3))),s_,ro);h=Image.composite(h.point(lambda x:213),h,ro)
    im=Image.merge('HSV',(h,s_,v)).convert('RGB')
if len(sys.argv)>2:im=Image.merge('RGB',[c.point(lambda v,b=b:round(b+v*(255-b)/255)) for c,b in zip(im.split(),(52,38,33))])
open(sys.argv[1]+'/cor.raw','wb').write(im.tobytes());im.save(sys.argv[1]+'/cor.jpg',quality=90)
