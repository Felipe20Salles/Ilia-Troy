# perfil ampliado da cabeça com régua. python perfil.py <pasta>
import sys
from PIL import Image,ImageDraw
f=Image.open(sys.argv[1]+'/lado.png').convert('RGB').crop((380,60,620,300)).resize((900,900));q=ImageDraw.Draw(f)
for k in range(140,200,2):
  y=(1000-(k/100+.05)*500-60)*3.75;q.line((0,y,900,y),fill=(255,0,0) if k%10==0 else (110,110,110));q.text((2,y-11),str(k/100),fill=(255,255,0))
for k in range(-20,25,5):
  x=(500-k*5-380)*3.75;q.line((x,0,x,900),fill=(0,120,255));q.text((x,2),'z%.2f'%(k/100),fill=(255,255,0))
f.save('perfil.jpg')
