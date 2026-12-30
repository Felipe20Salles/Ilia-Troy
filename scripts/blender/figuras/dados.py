# Dados embutidos da página de aprovação. python dados.py <repo> <nome> <glb,...> <escudo,...>
import base64,sys,json
R,n,g,e=sys.argv[1:5];b=lambda p:base64.b64encode(open(p,'rb').read()).decode();A=R+'/cooperativo/assets/'
D={'tropa':b(A+'tropa/tropa.glb'),'glb':{k:b(A+'figuras/%s.glb'%k) for k in g.split(',')},'escudos':{k:'data:image/jpeg;base64,'+b(A+'figuras/escudo-%s.jpg'%k) for k in e.split(',')}}
open(R+'/laboratorio/personagens/dados-%s.js'%n,'w').write('window.DADOS='+json.dumps(D)+';')
