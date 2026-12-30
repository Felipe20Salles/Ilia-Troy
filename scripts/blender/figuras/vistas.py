# vistas com régua para marcar as juntas. python vistas.py <pasta>
import sys
from PIL import Image,ImageDraw
P=sys.argv[1];w=Image.new('RGB',(1800,1000),'white')
for i,(n,a,b) in enumerate([('frente',150,850),('lado',250,650),('costas',150,850)]):
  f=Image.open(P+'/'+n+'.png').convert('RGB');d=ImageDraw.Draw(f)
  for k in range(0,20):
    y=1000-(k*.1+.05)/2*1000;d.line((0,y,1000,y),fill=(255,0,0) if k%5==0 else (170,170,170));d.text((a+2,y-11),'%.1f'%(k*.1),fill=(255,0,0))
  for k in range(-5,6):
    x=500+k*50;d.line((x,0,x,1000),fill=(0,0,255) if k==0 else (190,190,220))
  w.paste(f.crop((a,0,b,1000)),([0,700,1100][i],0))
w.save(P+'/vistas.png')
