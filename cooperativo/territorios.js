// Demonstração: a guerra vista de cima, em territórios. Explorar, ocupar, construir, treinar e tomar as Portas Ceias.
// Tudo é desenhado em código (terreno, rio, mar, Troia, naus, gente); nenhum arquivo de arte é carregado.
'use strict';
(function(){
if(!window.THREE){document.body.textContent='Three.js não carregou.';return;}
const $=s=>document.querySelector(s);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Ruído e utilidades
let seed=20261206;
function rnd(){seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}
function hash(x,z){const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s);}
function vnoise(x,z){const xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi,u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf);const a=hash(xi,zi),b=hash(xi+1,zi),c=hash(xi,zi+1),d=hash(xi+1,zi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
function fbm(x,z){return vnoise(x,z)*.5+vnoise(x*2.1+5.2,z*2.1+1.3)*.25+vnoise(x*4.3+9.1,z*4.3+2.7)*.125;}
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function angLerp(a,b,t){let d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return a+d*t;}

// ---------- Relevo da Tróade: o Helesponto ao norte, o Egeu a oeste, o Ida ao sul, Troia entre o Escamandro e o Simoente.
// A geografia foi desenhada numa escala menor e é ampliada por K: o mapa cresceu para os povos ficarem mais longe uns dos outros.
const K=1.4,XMIN=-112*K,XMAX=104*K,ZMAX=81*K;
const TX=48*K,TZ=2*K;// Troia
const ESCAMANDRO=[[22,90],[24,62],[16,40],[4,18],[-6,0],[-16,-12],[-30,-30],[-40,-48],[-44,-74]].map(([x,z])=>[x*K,z*K]);
const SIMOENTE=[[124,-4],[92,-12],[66,-15],[44,-19],[22,-26],[0,-24],[-16,-12]].map(([x,z])=>[x*K,z*K]);
function distLinha(L,x,z){let m=1e9;for(let i=0;i<L.length-1;i++){const[ax,az]=L[i],[bx,bz]=L[i+1],dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);m=Math.min(m,Math.hypot(x-ax-dx*t,z-az-dz*t));}return m;}
function distRio(x,z){x+=2*Math.sin(z*.22);z+=1.5*Math.sin(x*.2);return Math.min(distLinha(ESCAMANDRO,x,z),distLinha(SIMOENTE,x,z)*1.15);}
function costa(x,z){x/=K;z/=K;
 const cw=-106+4*Math.sin(z*.06)+5*(fbm(z*.05,3.3)-.5)+7*Math.exp(-(((z+14)/11)**2));// Egeu, com a baía de Besica
 const cn=lerp(-64+3*Math.sin(x*.07)+4*(fbm(x*.05,7.1)-.5),-110,sm(58,78,x));// Helesponto
 return Math.min(x-cw,z-cn)*K;
}
const gs=(x,z,cx,cz,r,a)=>a*Math.exp(-((x-cx)**2+(z-cz)**2)/(r*r));
// Os montes do Ida e a colina de Batieia; as colinas de cobre de cada terra entram depois, junto com as lagoas.
const MORROS=[[26,-8,7,2.5],[100,10,15,6],[44,60,18,11],[82,58,20,13],[62,82,20,9],[18,84,16,7],[108,46,14,8]].map(([x,z,r,k])=>[x*K,z*K,r*K,k]);
const LAGOS=[];
function altura(x,z){
 const m=sm(-5,5,costa(x,z));
 let h=1+(fbm(x*.05,z*.05)-.5)*2.2;
 for(const[a,b,r,k]of MORROS)h+=gs(x,z,a,b,r,k);
 h+=4.5*sm(15,8,Math.hypot(x-TX,z-TZ));
 h=lerp(-4,h,m);
 const dr=distRio(x,z);if(dr<4.4)h=lerp(h,-.9,sm(4.4,1.4,dr));
 for(const L of LAGOS){const d=Math.hypot(x-L.x,z-L.z)*(1+(vnoise(x*.35,z*.35)-.5)*.25);if(d<L.r+3)h=lerp(h,-1.3,sm(L.r+3,L.r-.5,d));}
 return h;
}
const chao=(x,z)=>Math.max(altura(x,z),-.35);

// ---------- Territórios
const TIPO={
 praia:{n:'Praia',cor:[.5,.52,.29],ed:['pesca','tenda','quartel']},
 rio:{n:'Margem do rio',cor:[.4,.47,.25],ed:['pesca','tenda']},
 lago:{n:'Lagoa',cor:[.36,.47,.42],ed:['pesca','tenda']},
 planicie:{n:'Campo fértil',cor:[.55,.5,.25],ed:['fazenda','tenda','quartel']},
 bosque:{n:'Bosque',cor:[.3,.38,.2],ed:['lenha','tenda']},
 colina:{n:'Colina de cobre',cor:[.42,.5,.4],ed:['mina','tenda']},
 montanha:{n:'Montanha',cor:[.48,.48,.42],ed:['mina','lenha']},
 santuario:{n:'Santuário',cor:[.48,.51,.3],ed:['altar','tenda']},
 portao:{n:'Portão de Troia',cor:[.55,.52,.36],ed:['quartel','tenda']},
 cidade:{n:'Cidade',cor:[.7,.64,.5],ed:[]}
};
// Cada povo tem o mesmo conjunto em volta do acampamento: colina de cobre e bosque dos lados, campo fértil e lagoa atrás.
const REG=[
 {nome:'Acampamento de Micenas',x:-100,z:-84,tipo:'praia',camp:'mic',slots:5,desc:'A maior frota da praia. Daqui Agamêmnon dá as ordens.'},
 {nome:'Colinas do Sigeu',x:-72,z:-70,tipo:'colina',desc:'Pedras verdes de cobre afloram na encosta, à vista das naus.'},
 {nome:'Bosque dos Freixos',x:-128,z:-70,tipo:'bosque',desc:'Freixos altos: lanças e lenha.'},
 {nome:'Olival do Sigeu',x:-86,z:-50,tipo:'planicie',desc:'Terra vermelha e funda, boa para trigo entre as oliveiras.'},
 {nome:'Lagoa do Sigeu',x:-110,z:-50,tipo:'lago',lago:[0,-8],desc:'Água parada e cheia de tainhas, entre juncos.'},

 {nome:'Naus de Esparta',x:-22,z:-86,tipo:'praia',camp:'esp',slots:5,desc:'Menelau veio buscar Helena. Seus hoplitas não recuam.'},
 {nome:'Colina de Reteu',x:6,z:-72,tipo:'colina',desc:'A encosta do cabo esconde veios de cobre.'},
 {nome:'Bosque de Aquileu',x:-50,z:-72,tipo:'bosque',desc:'Pinheiros na margem do Escamandro.'},
 {nome:'Campo dos Aqueus',x:-8,z:-52,tipo:'planicie',desc:'O campo largo entre as naus e o rio. Terra negra de cheia.'},
 {nome:'Estomalimne',x:-34,z:-52,tipo:'lago',lago:[5,6],desc:'A lagoa da foz, onde o Escamandro descansa antes do mar.'},

 {nome:'Reteu, naus de Salamina',x:58,z:-86,tipo:'praia',camp:'sal',slots:5,desc:'No cabo Reteu, a ponta leste, a mais perto de Troia. Ájax segura o flanco.'},
 {nome:'Colinas de Ofrínio',x:84,z:-74,tipo:'colina',desc:'Morros de pedra verde sobre o Helesponto.'},
 {nome:'Bosque de Reteu',x:32,z:-72,tipo:'bosque',desc:'Carvalhos e pinheiros, bons para naus e torres.'},
 {nome:'Planície de Reteu',x:46,z:-54,tipo:'planicie',desc:'Trigo e cevada até onde a vista alcança.'},
 {nome:'Lagoa de Reteu',x:70,z:-58,tipo:'lago',lago:[-4,-4],desc:'Uma lagoa salobra atrás das dunas.'},

 {nome:'Besica, naus de Ítaca',x:-132,z:-12,tipo:'praia',camp:'ita',slots:5,desc:'Doze naus pretas na baía abrigada do Egeu. Odisseu sempre sabe o que se fala em cada tenda.'},
 {nome:'Colinas de Colonas',x:-122,z:14,tipo:'colina',desc:'Pedras verdes de cobre afloram na encosta.'},
 {nome:'Bosque de Besica',x:-122,z:-36,tipo:'bosque',desc:'Mata de carvalhos atrás da baía.'},
 {nome:'Campos de Besica',x:-104,z:4,tipo:'planicie',desc:'Terra plana e úmida, protegida do vento.'},
 {nome:'Lagoa de Besica',x:-104,z:-24,tipo:'lago',lago:[6,-5],desc:'Água doce que desce das colinas.'},

 {nome:'Hamaxito, tendas dos Mirmidões',x:-134,z:76,tipo:'praia',camp:'fti',slots:5,desc:'Longe de todos, na costa do Egeu: daqui Aquiles sai a saquear as cidades do sul da Tróade.'},
 {nome:'Colinas de Hamaxito',x:-124,z:102,tipo:'colina',desc:'O cobre aflora em pedras verdes sobre o mar.'},
 {nome:'Bosque de Hamaxito',x:-124,z:50,tipo:'bosque',desc:'Pinheiros retorcidos pelo vento do Egeu.'},
 {nome:'Campos de Crisa',x:-106,z:90,tipo:'planicie',desc:'O trigo de Crises, sacerdote de Apolo.'},
 {nome:'Lagoa de Hamaxito',x:-106,z:62,tipo:'lago',lago:[6,4],desc:'Salinas e água rasa, cheia de peixe.'},

 {nome:'Cabo Sigeu',x:-148,z:-82,tipo:'praia',desc:'A ponta onde o Helesponto encontra o Egeu. O vento traz destroços de naus.'},
 {nome:'Juncais do Escamandro',x:-62,z:-42,tipo:'rio',desc:'O rio se espalha em juncos antes do mar.'},
 {nome:'Bosque de Cila',x:-80,z:-18,tipo:'bosque',desc:'Carvalhos e pinheiros, bons para naus e torres.'},
 {nome:'Planície do Escamandro',x:-42,z:-16,tipo:'planicie',desc:'Terra negra de cheia. A melhor para trigo.'},
 {nome:'Vau do Escamandro',x:-12,z:-12,tipo:'rio',desc:'Onde o rio dá pé. Todo exército passa por aqui.'},
 {nome:'Margem do Simoente',x:14,z:-38,tipo:'rio',desc:'Salgueiros na margem mansa do Simoente.'},
 {nome:'Túmulo de Ilo',x:12,z:17,tipo:'santuario',desc:'O túmulo do avô de Príamo. Os deuses olham daqui.'},
 {nome:'Templo de Apolo Esmínteu',x:-100,z:38,tipo:'santuario',desc:'O santuário de Apolo dos ratos, entre ciprestes.'},
 {nome:'Calicolone',x:-70,z:22,tipo:'colina',desc:'A Colina Bela. Há cobre nas pedras.'},
 {nome:'Figueira Brava',x:-40,z:22,tipo:'planicie',desc:'A velha figueira na estrada da cidade.'},
 {nome:'Carvalhal de Zeus',x:-8,z:48,tipo:'bosque',desc:'Os carvalhos sagrados de Zeus, pai dos deuses.'},
 {nome:'Crisa',x:-84,z:104,tipo:'planicie',desc:'A cidade de Crises, sacerdote de Apolo.'},
 {nome:'Bosque de Larissa',x:-78,z:68,tipo:'bosque',desc:'Mata cerrada nas colinas do sul.'},
 {nome:'Larissa',x:-46,z:58,tipo:'colina',desc:'Uma cidadela pequena sobre a colina de cobre.'},
 {nome:'Colinas de Cebrene',x:-18,z:86,tipo:'colina',desc:'Pastos altos e minas antigas.'},
 {nome:'Neandria',x:-54,z:96,tipo:'colina',desc:'Uma fortaleza velha nas colinas, cercada de cobre.'},
 {nome:'Encosta do Ida',x:18,z:72,tipo:'bosque',desc:'Pinheiros na subida do monte.'},
 {nome:'Gárgaro',x:22,z:106,tipo:'montanha',desc:'O pico do Ida que olha para o mar.'},

 {nome:'Portas Ceias',x:30*K,z:4*K,tipo:'portao',tro:6,heitor:1,desc:'O portão de Troia. Heitor o guarda.'},
 {nome:'Ílion',x:TX,z:TZ,tipo:'cidade',desc:'As muralhas que Posêidon ergueu.'},
 {nome:'Batieia',x:26*K,z:-10*K,tipo:'colina',tro:4,desc:'A colina das sentinelas de Troia, diante das muralhas.'},
 {nome:'Campos de Timbra',x:54*K,z:-28*K,tipo:'planicie',tro:3,desc:'Trigais dos troianos, do outro lado do Simoente.'},
 {nome:'Templo de Apolo Timbreu',x:78*K,z:-32*K,tipo:'santuario',tro:3,desc:'Apolo protege Troia. Os guardas do templo também.'},
 {nome:'Margens do Simoente',x:76*K,z:-4*K,tipo:'rio',tro:3,desc:'O segundo rio de Troia corre manso entre os salgueiros.'},
 {nome:'Fontes do Escamandro',x:32*K,z:26*K,tipo:'rio',tro:2,desc:'Uma fonte quente e uma fria, onde as troianas lavam a roupa.'},
 {nome:'Pastos de Dárdano',x:64*K,z:26*K,tipo:'planicie',tro:3,desc:'Cavalos e rebanhos de Troia.'},
 {nome:'Arisbe',x:96*K,z:-52*K,tipo:'planicie',tro:3,desc:'Cidade aliada de Troia, na margem do Helesponto.'},
 {nome:'Colinas da Dardânia',x:102*K,z:12*K,tipo:'colina',tro:3,desc:'A terra de Dárdano, fundador da linhagem de Príamo.'},
 {nome:'Monte Ida',x:44*K,z:58*K,tipo:'montanha',tro:4,desc:'Cobre, pinheiros e os rebanhos de Príamo.'},
 {nome:'Percote',x:96*K,z:-24*K,tipo:'planicie',tro:2,desc:'Aldeia de pescadores que paga tributo a Príamo.'},
 {nome:'Bosques do Ida',x:66*K,z:46*K,tipo:'bosque',tro:2,desc:'Pinheiros escuros que dão as vigas de Troia.'},
 {nome:'Cumes do Ida',x:86*K,z:58*K,tipo:'montanha',tro:2,desc:'Dali Zeus assiste à guerra.'}
];
// Relevo de cada terra: colinas sobem, lagoas afundam (a lagoa fica ao lado do centro, para o exército ter onde ficar).
for(const r of REG){if(r.tipo==='colina'&&!r.tro)MORROS.push([r.x,r.z,11,3.2]);if(r.lago)LAGOS.push({x:r.x+r.lago[0],z:r.z+r.lago[1],r:4.6});}
const RI=n=>REG.findIndex(r=>r.nome===n);
const PORTAO=RI('Portas Ceias'),ILION=RI('Ílion');
// O acampamento é a base: só tendas e quartel. Comida, madeira e cobre vêm das terras em volta.
const edsDe=r=>r.camp?['tenda','quartel']:TIPO[r.tipo].ed;
const PRODUZ={praia:'comida',rio:'comida',lago:'comida',planicie:'comida',bosque:'madeira',colina:'bronze',montanha:'bronze e madeira',santuario:'glória',portao:'',cidade:''};
REG.forEach((r,i)=>{r.i=i;r.ed=[];r.explorado=false;r.dono=r.tro?'t':null;if(i===ILION)r.dono='t';r.ocupar=-1;r.ocupante=null;r.batedor=false;r.y=chao(r.x,r.z);});

// ---------- Povos: cada herói é o rei de uma cidade, com o que lhe sobra e o que lhe falta.
const GREGOS=['mic','esp','sal','fti','ita'];
const F={
 mic:{n:'Micenas',heroi:'chefe',cor:0x7a3f9a,c:[.5,.28,.64],fartura:'bronze',falta:'comida',forca:'Tesouro: começa com mais bronze, e os presentes valem mais.',fraq:'Arrogância: os outros reis começam menos amigos.',desc:'O rei dos reis. Rico em bronze, mas o exército come mais do que Micenas planta aqui.'},
 esp:{n:'Esparta',heroi:'menelau',cor:0x2f5fa8,c:[.22,.42,.8],fartura:'comida',falta:'bronze',forca:'Os melhores hoplitas: mais vida e mais força.',fraq:'Pouco bronze para armar tantos homens.',desc:'Trigo da Lacônia não falta. Bronze, sim.'},
 sal:{n:'Salamina',heroi:'ajax',cor:0xc0782a,c:[.86,.54,.18],fartura:'madeira',falta:'comida',forca:'Escudos: seus homens sofrem menos dano nas próprias terras.',fraq:'Pouca comida: depende de comércio.',desc:'Ilha de marinheiros e carpinteiros. Muita madeira, pouco trigo.'},
 fti:{n:'Ftia',heroi:'aquiles',cor:0x23a08f,c:[.16,.66,.6],fartura:'comida',falta:'madeira',forca:'Mirmidões: todos os seus soldados ferem mais.',fraq:'O gênio de Aquiles: uma ofensa pode tirá-lo da guerra.',desc:'Os mirmidões de Aquiles. Gado farto, mas pouca madeira na praia.'},
 ita:{n:'Ítaca',heroi:'odisseu',cor:0x4f8a2f,c:[.36,.62,.24],fartura:'madeira',falta:'bronze',forca:'Comércio: toda troca e todo carregador rende 50% a mais.',fraq:'Exército pequeno: começa com um hoplita só.',desc:'Ilha pobre e esperta. Madeira de navio para trocar por tudo.'},
 t:{n:'Troia',cor:0x9c2a22,c:[.78,.2,.15]}
};
GREGOS.forEach(f=>{F[f].camp=REG.findIndex(r=>r.camp===f);});
// Amizade inicial entre os reis (de quem joga para cada um dos outros).
const REL0={
 mic:{esp:40,sal:10,fti:-10,ita:20},
 esp:{mic:40,sal:15,fti:5,ita:25},
 sal:{mic:10,esp:15,fti:20,ita:-5},
 fti:{mic:-10,esp:5,sal:20,ita:0},
 ita:{mic:20,esp:25,sal:-5,fti:0}
};
// Os cinco heróis: povo, retrato pintado, poder e o tempo de recarga do poder.
const HER={
 chefe:{n:'Agamêmnon',f:'mic',av:'agamemnon',p:'Ordem do rei',d:'O exército anda e fere mais rápido por 10 s.',cd:45},
 menelau:{n:'Menelau',f:'esp',av:'menelau',p:'Por Helena!',d:'Cura todo o exército.',cd:60},
 ajax:{n:'Ájax',f:'sal',av:'ajax',p:'Escudo de sete couros',d:'O exército sofre metade do dano por 10 s.',cd:45},
 aquiles:{n:'Aquiles',f:'fti',av:'aquiles',p:'Fúria',d:'Aquiles fere três vezes mais por 10 s.',cd:40},
 odisseu:{n:'Odisseu',f:'ita',av:'odisseu',p:'Batedores',d:'Revela as terras escondidas perto das suas.',cd:60}
};

// Grade do terreno: 336 x 238 unidades, passo de meia unidade.
const W=336,D=238,STEP=.5,NX=W/STEP+1,NZ=D/STEP+1,NV=NX*NZ;
const EB=new Float32Array(NV),RID=new Int16Array(NV),BD=new Uint8Array(NV),HV=new Float32Array(NV),BASE=new Float32Array(NV*3);
const idx=(ix,iz)=>iz*NX+ix;
function regiaoEm(x,z){const ix=Math.round((x+W/2)/STEP),iz=Math.round((z+D/2)/STEP);if(ix<0||iz<0||ix>=NX||iz>=NZ)return -2;return RID[idx(ix,iz)];}
for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++){
 const x=-W/2+ix*STEP,z=-D/2+iz*STEP,i=idx(ix,iz),h=altura(x,z);HV[i]=h;
 if(x<XMIN||x>XMAX||Math.abs(z)>ZMAX){RID[i]=-2;continue;}
 if(costa(x,z)<-1.5){RID[i]=-1;continue;}
 const wx=x+5*(fbm(x*.05,z*.05)-.5)*2,wz=z+5*(fbm(x*.05+31,z*.05+17)-.5)*2;
 let best=1e9,b=0,b2=-1,sec=1e9;for(const r of REG){const d=(wx-r.x)**2+(wz-r.z)**2;if(d<best){sec=best;b2=b;best=d;b=r.i;}else if(d<sec){sec=d;b2=r.i;}}
 RID[i]=b;const o=REG[b2],q=REG[b];EB[i]=(sec-best)/(2*Math.hypot(o.x-q.x,o.z-q.z));
}
// Distância de cada ponto até a fronteira mais próxima (em passos da grade), para desenhar as bordas.
{const q=[];BD.fill(255);
 for(let iz=1;iz<NZ-1;iz++)for(let ix=1;ix<NX-1;ix++){const i=idx(ix,iz),r=RID[i];if(r<0)continue;
  for(const j of[i-1,i+1,i-NX,i+NX])if(RID[j]>=0&&RID[j]!==r){BD[i]=0;q.push(i);break;}}
 for(let k=0;k<q.length;k++){const i=q[k],d=BD[i];if(d>=8)continue;for(const j of[i-1,i+1,i-NX,i+NX])if(j>=0&&j<NV&&BD[j]>d+1){BD[j]=d+1;q.push(j);}}}
// Vizinhança entre territórios.
const ADJ=REG.map(()=>new Set());
{const cnt={};for(let iz=0;iz<NZ-1;iz++)for(let ix=0;ix<NX-1;ix++){const a=RID[idx(ix,iz)];if(a<0)continue;for(const j of[idx(ix+1,iz),idx(ix,iz+1)]){const b=RID[j];if(b>=0&&b!==a){const k=a<b?a+'-'+b:b+'-'+a;cnt[k]=(cnt[k]||0)+1;}}}
 for(const k in cnt)if(cnt[k]>6){const[a,b]=k.split('-').map(Number);ADJ[a].add(b);ADJ[b].add(a);}}

// Lugares de construção: pontos secos, longe da borda e do rio.
for(const r of REG){
 const n=r.slots||(r.i===ILION?0:r.tipo==='praia'||r.tipo==='planicie'?4:3),cand=[];
 for(let k=0;k<NV;k+=3){if(RID[k]!==r.i||BD[k]<6||HV[k]<.5)continue;const ix=k%NX,iz=(k-ix)/NX,x=-W/2+ix*STEP,z=-D/2+iz*STEP,d=Math.hypot(x-r.x,z-r.z);if(d<2.5||d>13||distRio(x,z)<5.5)continue;cand.push([x,z,d]);}
 cand.sort((a,b)=>a[2]-b[2]+(hash(a[0],a[1])-hash(b[0],b[1]))*3);
 r.slot=[];for(const c of cand){if(r.slot.length>=n)break;if(r.slot.every(s=>Math.hypot(s.x-c[0],s.z-c[1])>5.6))r.slot.push({x:c[0],z:c[1],b:null});}
}

// ---------- Cena
// Gráficos leves, para PC sem placa de vídeo: sem sombras, sem relevo nas texturas, sem suavizar bordas e na resolução 1x.
// Escolha guardada no navegador; sem escolha, liga sozinho quando o vídeo é o do processador (Intel, AMD integrado) ou desenhado por software.
const GRAF_KEY='ilia-graficos-v1';
const LEVE=(()=>{try{const v=localStorage.getItem(GRAF_KEY);if(v)return v==='leve';}catch(e){}
 if(/[?&]graficos=leve/.test(location.search))return true;
 try{const c=document.createElement('canvas').getContext('webgl'),e=c&&c.getExtension('WEBGL_debug_renderer_info'),r=e?String(c.getParameter(e.UNMASKED_RENDERER_WEBGL)):'';
  return /SwiftShader|llvmpipe|Basic Render|Intel|UHD|HD Graphics|Iris|Radeon\(TM\) Graphics|Vega \d+ Graphics|Mali|Adreno|PowerVR/i.test(r);}catch(e){return false;}})();
const canvas=$('#gl'),renderer=new THREE.WebGLRenderer({canvas,antialias:!LEVE,powerPreference:'high-performance'});
renderer.setPixelRatio(LEVE?1:Math.min(2,devicePixelRatio));renderer.shadowMap.enabled=!LEVE;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x1b2a33);scene.fog=new THREE.Fog(0x1b2a33,60,160);
const camera=new THREE.PerspectiveCamera(40,1,1,900);
const hemi=new THREE.HemisphereLight(0xe2eef6,0x4a4030,.42);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff1d6,.88);sun.position.set(-45,80,35);sun.castShadow=true;
sun.shadow.mapSize.set(4096,4096);Object.assign(sun.shadow.camera,{left:-60,right:60,top:50,bottom:-50,near:10,far:240});sun.shadow.bias=-.0008;sun.shadow.normalBias=.03;
scene.add(sun,sun.target);
const MATS={};
function mat(c,o){const k=c+(o?JSON.stringify(o):'');return MATS[k]||(MATS[k]=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.88,flatShading:true},o||{})));}

// Terreno com cores por vértice; as cores mudam com a posse, a névoa e a seleção.
const terrGeo=new THREE.PlaneGeometry(W,D,NX-1,NZ-1);terrGeo.rotateX(-Math.PI/2);
{const p=terrGeo.attributes.position;for(let i=0;i<NV;i++)p.setY(i,HV[i]);terrGeo.computeVertexNormals();}
terrGeo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(NV*3),3));
const PADS=REG.flatMap(r=>r.slot.map(s=>[s.x,s.z,r.camp?3.4:3]));
// O chão mistura texturas de verdade (capim, capim seco, terra, areia, pedra). Aqui se calcula quanto de cada uma vai em cada ponto;
// a cor do vértice só escurece, clareia ou tinge (dono, névoa), por cima da textura.
const PESO=new Float32Array(NV*4);
for(let i=0;i<NV;i++){
 const ix=i%NX,iz=(i-ix)/NX,x=-W/2+ix*STEP,z=-D/2+iz*STEP,h=HV[i],r=RID[i],tp=r>=0?REG[r].tipo:'';
 const n=fbm(x*.18,z*.18),n2=vnoise(x*1.1,z*1.1),n3=fbm(x*.04+7,z*.04+3);
 let c=r===-2?[.3,.33,.36]:({bosque:[.8,.84,.78],montanha:[.95,.95,.97],rio:[.94,1,.94]}[tp]||[1,1,1]).slice();
 const k=.86+n*.22+(n2-.5)*.06;c=c.map(v=>v*k);
 let wd=0,wt=0,ws=0,wr=0;
 if(r>=0&&tp!=='praia'){wd=sm(.48,.7,n3)*(tp==='bosque'?.35:.85);wt=sm(.6,.74,fbm(x*.33+3,z*.33-5))*.75;}
 if(tp==='praia')wd=sm(.45,.7,n3)*.5;
 if(h>5)wr=sm(5,9,h)*(.55+n2*.45);
 if(tp==='colina'||tp==='montanha'){const R=REG[r],dc=Math.hypot(x-R.x,z-R.z);wr=Math.max(wr,sm(13,5,dc+(n-.5)*4)*.75);}
 const cd=costa(x,z);ws=Math.max(1-sm(2.5+n2*2,7+n*3,cd),1-sm(.1,.45,h));if(r===-2)ws=0;
 if(h<-.1)wt=Math.max(wt,sm(-.1,-1.2,h)*.9);
 if(r>=0)for(const[px,pz,pr]of PADS){if(Math.abs(x-px)>pr+1||Math.abs(z-pz)>pr+1)continue;const d=Math.hypot(x-px,z-pz);if(d<pr+1)wt=Math.max(wt,(1-sm(pr-.8,pr+1,d+(n2-.5)*1.2))*.95);}
 PESO[i*4]=wd;PESO[i*4+1]=wt;PESO[i*4+2]=ws;PESO[i*4+3]=wr;
 BASE[i*3]=c[0];BASE[i*3+1]=c[1];BASE[i*3+2]=c[2];
}
terrGeo.setAttribute('peso',new THREE.BufferAttribute(PESO,4));
// Grão de capim: uma textura de ruído claro que multiplica as cores e tira o aspecto liso.
const grao=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=256;const x=cv.getContext('2d'),im=x.createImageData(256,256);
 for(let i=0;i<256*256;i++){const v=218+Math.random()*37;im.data[i*4]=v;im.data[i*4+1]=v;im.data[i*4+2]=v;im.data[i*4+3]=255;}x.putImageData(im,0,0);
 x.globalAlpha=.25;for(let k=0;k<900;k++){x.strokeStyle=Math.random()<.5?'#ffffff':'#c8c8c8';x.beginPath();const a=Math.random()*256,b=Math.random()*256;x.moveTo(a,b);x.lineTo(a+(Math.random()-.5)*3,b-2-Math.random()*4);x.stroke();}
 const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(W/7,D/7);t.anisotropy=4;return t;})();
const TEXL=new THREE.TextureLoader(),ANISO=renderer.capabilities.getMaxAnisotropy();
const texChao=n=>{const t=TEXL.load('assets/tex/'+n+'.jpg');t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=ANISO;return t;};
// Quanto o relevo das texturas (mapas de normais) pesa na luz do chão.
const RELEVO=.9;
const terrMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96});
terrMat.onBeforeCompile=sh=>{
 Object.assign(sh.uniforms,{tCapim:{value:texChao('capim')},tSeco:{value:texChao('capim-seco')},tTerra:{value:texChao('terra')},tAreia:{value:texChao('areia')},tPedra:{value:texChao('pedra')},
  ...(LEVE?{}:{nCapim:{value:texChao('capim-n')},nSeco:{value:texChao('capim-seco-n')},nTerra:{value:texChao('terra-n')},nAreia:{value:texChao('areia-n')},nPedra:{value:texChao('pedra-n')}})});
 sh.vertexShader='attribute vec4 peso;varying vec4 vPeso;varying vec2 vXZ;varying vec3 vWN;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPeso=peso;vXZ=(modelMatrix*vec4(position,1.)).xz;vWN=normalize(mat3(modelMatrix)*objectNormal);');
 sh.fragmentShader='uniform sampler2D tCapim,tSeco,tTerra,tAreia,tPedra,nCapim,nSeco,nTerra,nAreia,nPedra;varying vec4 vPeso;varying vec2 vXZ;varying vec3 vWN;\n'+
  (LEVE?'vec3 amostra(sampler2D t,vec2 u){return texture2D(t,u).rgb;}':'vec3 amostra(sampler2D t,vec2 u){return mix(texture2D(t,u).rgb,texture2D(t,mat2(.8,-.6,.6,.8)*u*.31+.37).rgb,.45);}')+'\n'+
  sh.fragmentShader.replace('#include <map_fragment>',[
  'vec2 u=vXZ*.17;float q=texture2D(tTerra,vXZ*.023).r;',
  'vec3 cc=amostra(tCapim,u)*vec3(1.35,1.9,2.9);',
  'float k1=smoothstep(.0,1.,vPeso.x+(q-.4)*.5*vPeso.x),k2=smoothstep(.15,.85,vPeso.y+(q-.4)*.6),k3=smoothstep(.1,.9,vPeso.z+(q-.4)*.4),k4=smoothstep(.2,.8,vPeso.w);',
  'cc=mix(cc,amostra(tSeco,u*.9)*vec3(1.26,1.35,1.35),k1);',
  'cc=mix(cc,amostra(tTerra,u)*vec3(1.22,1.27,1.32),k2);',
  'cc=mix(cc,amostra(tAreia,u*.7)*vec3(1.45,1.47,1.39),k3);',
  'cc=mix(cc,amostra(tPedra,u*.6)*vec3(1.28,1.49,2.2),k4);',
  // relevo fino de cada chão (mapas de normais), na mesma mistura das cores
  LEVE?'':'vec3 nn=texture2D(nCapim,u).xyz;nn=mix(nn,texture2D(nSeco,u*.9).xyz,k1);nn=mix(nn,texture2D(nTerra,u).xyz,k2);nn=mix(nn,texture2D(nAreia,u*.7).xyz,k3);nn=mix(nn,texture2D(nPedra,u*.6).xyz,k4);',
  LEVE?'':'nn=nn*2.-1.;float forca=RELEVO*(1.+k4*.9+k2*.3);vec3 relevoW=normalize(vWN+vec3(nn.x,0.,-nn.y)*forca);',
  'diffuseColor.rgb*=cc;'].join('\n')).replace('#include <normal_fragment_maps>',LEVE?'#include <normal_fragment_maps>':'#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(relevoW,0.)).xyz);').replace('RELEVO',RELEVO.toFixed(2));
};
const terrain=new THREE.Mesh(terrGeo,terrMat);terrain.receiveShadow=true;scene.add(terrain);
const S={jog:null,rei:null,ano:1,est:0,tEst:0,vel:1,fim:false,atena:0,sel:-1,hover:-1,jogando:false,volta:{},cd:{},ordem:0,escudo:0,furia:0,peste:0,cena:null,vistas:{}};
// Poderes e visão do mapa são de cada jogador. S.atena, r.explorado etc. valem sempre para S.jog; para(f,fn) olha pelo lado de outro.
const PODER0={atena:0,ordem:0,escudo:0,furia:0,peste:0};S.pod={};
const pod=f=>S.pod[f]||(S.pod[f]=Object.assign({},PODER0));
for(const k in PODER0){delete S[k];Object.defineProperty(S,k,{get:()=>pod(S.jog)[k],set:v=>{pod(S.jog)[k]=v;}});}
for(const r of REG){r.expl={};r.bate={};for(const[n,o]of[['explorado','expl'],['batedor','bate']]){delete r[n];Object.defineProperty(r,n,{get:()=>!!r[o][S.jog],set:v=>{r[o][S.jog]=v;}});}}
// Duelo: EU é quem está nesta tela, HUM são os jogadores de verdade, NET é 'a' (anfitrião), 'c' (convidado) ou vazio.
let DUELO=null,NET='',EU=null,HUM=[],DEST=null,recSujo=false;const EVENTOS=[];
const humano=f=>HUM.includes(f);
function para(f,fn){if(f===S.jog)return fn();const v=[S.jog,S.sel,S.rei,DEST,[...SELE]];S.jog=f;DEST=f===EU?null:f;SELE.clear();try{return fn();}finally{S.jog=v[0];S.sel=v[1];S.rei=v[2];DEST=v[3];SELE.clear();for(const u of v[4])SELE.add(u);}}
const cada=fn=>{for(const f of HUM)para(f,fn);};
const SEL_C=[1,.86,.45],LINE=[.97,.92,.78];
function recolor(){if(DEST){recSujo=true;return;}
 const col=terrGeo.attributes.color.array;
 for(let i=0;i<NV;i++){
  let c0=BASE[i*3],c1=BASE[i*3+1],c2=BASE[i*3+2];const r=RID[i];
  if(r>=0){const R=REG[r];
   const e=EB[i];
   if(!R.explorado){const l=c0*.3+c1*.59+c2*.11;c0=l*.34+.1;c1=l*.38+.12;c2=l*.42+.16;}
   else{
    if(R.dono){const k=(1-sm(.3,2.2,e))*(R.dono===S.jog?.2:.15),t=F[R.dono].c;c0=lerp(c0,t[0],k);c1=lerp(c1,t[1],k);c2=lerp(c2,t[2],k);}
    if(r===S.sel){c0*=1.13;c1*=1.13;c2*=1.08;}
    else if(r===S.hover){c0*=1.08;c1*=1.08;c2*=1.08;}
   }
  }
  col[i*3]=c0;col[i*3+1]=c1;col[i*3+2]=c2;
 }
 terrGeo.attributes.color.needsUpdate=true;
 for(const f of FLORA)f.paint();
 pintarBordas();desenharMini();
}

// ---------- Fronteiras: linhas finas sobre o terreno, na cor de quem é dono; tracejadas entre terras livres.
const BORDAS=[];
{
 // Arestas da grade onde muda o território (ou começa o mar), com os cantos em coordenadas dobradas.
 const segs={},add=(k,a,b)=>{(segs[k]||(segs[k]=[])).push([a,b]);};
 const chave=(a,b)=>{if(a<-1)a=-1;if(b<-1)b=-1;return a<b?a+'|'+b:b+'|'+a;};
 for(let iz=0;iz<NZ-1;iz++)for(let ix=0;ix<NX-1;ix++){const a=RID[idx(ix,iz)];
  const b=RID[idx(ix+1,iz)];if(a!==b&&(a>=0||b>=0)&&a!==-2&&b!==-2)add(chave(a,b),(2*ix+1)+','+(2*iz-1),(2*ix+1)+','+(2*iz+1));
  const c=RID[idx(ix,iz+1)];if(a!==c&&(a>=0||c>=0)&&a!==-2&&c!==-2)add(chave(a,c),(2*ix-1)+','+(2*iz+1),(2*ix+1)+','+(2*iz+1));}
 for(const k in segs){
  const L=segs[k],viz={};L.forEach((s,i)=>{for(const p of s)(viz[p]||(viz[p]=[])).push(i);});
  const usado=new Uint8Array(L.length);
  for(let i0=0;i0<L.length;i0++){if(usado[i0])continue;usado[i0]=1;
   const linha=[L[i0][0],L[i0][1]];
   for(const lado of[1,0]){let fim=lado?linha[linha.length-1]:linha[0];
    for(;;){const nx=(viz[fim]||[]).find(j=>!usado[j]);if(nx===undefined)break;usado[nx]=1;const s=L[nx],p=s[0]===fim?s[1]:s[0];if(lado)linha.push(p);else linha.unshift(p);fim=p;}}
   if(linha.length<4)continue;
   let pts=linha.map(p=>{const[a,b]=p.split(',').map(Number);return[-W/2+a*STEP/2,-D/2+b*STEP/2];});
   // Suaviza os degraus da grade (Chaikin) e afina os pontos.
   for(let it=0;it<3;it++){const q=[pts[0]];for(let j=0;j<pts.length-1;j++){const[a,b]=pts[j],[c,d]=pts[j+1];q.push([a*.75+c*.25,b*.75+d*.25],[a*.25+c*.75,b*.25+d*.75]);}q.push(pts[pts.length-1]);pts=q;}
   const fino=[pts[0]];for(const p of pts){const l=fino[fino.length-1];if(Math.hypot(p[0]-l[0],p[1]-l[1])>.45)fino.push(p);}pts=fino;if(pts.length<3)continue;
   const n=pts.length,pos=new Float32Array(n*2*3),uv=new Float32Array(n*2*2),ind=[];let acc=0;const w=.13;
   for(let j=0;j<n;j++){const[a,b]=pts[j],p0=pts[Math.max(0,j-1)],p1=pts[Math.min(n-1,j+1)];let tx=p1[0]-p0[0],tz=p1[1]-p0[1];const tl=Math.hypot(tx,tz)||1;tx/=tl;tz/=tl;
    if(j)acc+=Math.hypot(a-pts[j-1][0],b-pts[j-1][1]);
    for(const sd of[-1,1]){const x=a-tz*w*sd,z=b+tx*w*sd,y=Math.max(altura(x,z),-.3)+.12;const o=(j*2+(sd>0))*3;pos[o]=x;pos[o+1]=y;pos[o+2]=z;uv[(j*2+(sd>0))*2]=acc;uv[(j*2+(sd>0))*2+1]=sd>0?1:0;}
    if(j<n-1){const v=j*2;ind.push(v,v+1,v+2,v+1,v+3,v+2);}}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(ind);
   const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
    uniforms:{cor:{value:new THREE.Color(1,1,1)},op:{value:1},traco:{value:0}},
    vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 cor;uniform float op,traco;varying vec2 vU;void main(){float e=1.-abs(vU.y*2.-1.);float a=smoothstep(0.,.55,e);if(traco>.5&&fract(vU.x*.55)>.55)discard;vec3 c=mix(cor*.75,cor*1.25+.08,e);gl_FragColor=vec4(c,a*op);}'});
   const mesh=new THREE.Mesh(g,m);mesh.renderOrder=3;scene.add(mesh);
   const[ra,rb]=k.split('|').map(Number);BORDAS.push({a:ra,b:rb,mesh,m});
  }
 }
}
function pintarBordas(){
 const ouro=new THREE.Color(0xffe08a),branco=new THREE.Color(0xf4efe0);
 for(const B of BORDAS){
  const A=REG[B.b],Z=B.a>=0?REG[B.a]:null;// b é sempre >= a; a pode ser o mar (-1)
  const ex=A.explorado||(Z&&Z.explorado),da=A.dono,dz=Z?Z.dono:null;
  let vis=!!ex,cor=branco,op=.5,tr=1;
  if(!Z){vis=A.explorado&&!!da&&da!=='t'||A.explorado&&da==='t'&&A.i!==ILION;cor=da?branco.clone().lerp(new THREE.Color(F[da].cor),.5):branco;op=.9;tr=0;}
  else if(da!==dz&&(da||dz)){const f=S.jog&&(da===S.jog||dz===S.jog)?S.jog:(da&&da!=='t'?da:(dz||da));cor=branco.clone().lerp(new THREE.Color(F[f].cor),.5);op=.9;tr=0;if(!(A.explorado&&Z.explorado))op=.5;}
  else if(!A.explorado||!Z.explorado){op=.22;}
  if(S.sel>=0&&(B.b===S.sel||B.a===S.sel)){cor=ouro;op=1;tr=0;vis=true;}
  B.mesh.visible=vis;B.m.uniforms.cor.value.copy(cor);B.m.uniforms.op.value=op;B.m.uniforms.traco.value=tr;
 }
}

// ---------- Minimapa: o mapa inteiro num canto, com a área que a câmera vê; clique para ir até lá.
const MINI=$('#mini'),mctx=MINI.getContext('2d'),MW=216,MD=162,MXW=XMAX-XMIN,MZD=2*ZMAX;MINI.width=MW;MINI.height=MD;
const MIDX=new Int16Array(MW*MD),MH=new Float32Array(MW*MD);
for(let j=0;j<MD;j++)for(let i=0;i<MW;i++){const x=XMIN+i/MW*MXW,z=-ZMAX+j/MD*MZD;MIDX[j*MW+i]=regiaoEm(x,z);MH[j*MW+i]=altura(x,z);}
const miniBase=document.createElement('canvas');miniBase.width=MW;miniBase.height=MD;
function desenharMini(){
 const c=miniBase.getContext('2d'),im=c.createImageData(MW,MD);
 for(let k=0;k<MW*MD;k++){const r=MIDX[k];let col;
  if(r===-2)col=[20,26,30];else if(r<0)col=[22,58,86];
  else{const R=REG[r];if(!R.explorado)col=[52,60,66];else if(R.dono){const t=F[R.dono].c;col=[t[0]*230,t[1]*230,t[2]*230];}else{const t=TIPO[R.tipo].cor;col=[t[0]*210,t[1]*210,t[2]*210];}
   if(r===S.sel)col=col.map(v=>Math.min(255,v*1.35+30));const h=MH[k];if(h>5)col=col.map(v=>v*(1+Math.min(.25,(h-5)*.03)));}
  im.data[k*4]=col[0];im.data[k*4+1]=col[1];im.data[k*4+2]=col[2];im.data[k*4+3]=255;}
 c.putImageData(im,0,0);
}
const plano=new THREE.Plane(new THREE.Vector3(0,1,0),0),raio=new THREE.Raycaster(),cantos=[[-1,-1],[1,-1],[1,1],[-1,1]],pv=new THREE.Vector3(),v2=new THREE.Vector2();
const toMini=(x,z)=>[(x-XMIN)/MXW*MW,(z+ZMAX)/MZD*MD];
function desenharVisao(){
 mctx.drawImage(miniBase,0,0);
 mctx.strokeStyle='#fff6d8';mctx.lineWidth=1.5;mctx.beginPath();
 cantos.forEach(([a,b],k)=>{v2.set(a,b);raio.setFromCamera(v2,camera);if(!raio.ray.intersectPlane(plano,pv))pv.set(cam.x+a*60,0,cam.z-60);const[x,y]=toMini(pv.x,pv.z);k?mctx.lineTo(x,y):mctx.moveTo(x,y);});
 mctx.closePath();mctx.stroke();
 if(S.jog){mctx.fillStyle='#fff';for(const u of U){if(u.morto||u.f!==S.jog||!soldado(u))continue;const[x,y]=toMini(u.x,u.z);mctx.fillRect(x-1,y-1,2,2);}
  mctx.fillStyle='#ff6a52';for(const u of U){if(u.morto||!u.raid||u.raid.fase==='volta'||!u.fig.root.visible)continue;const[x,y]=toMini(u.x,u.z);mctx.fillRect(x-1,y-1,2.5,2.5);}
  for(const r of REG)if(r.dono===S.jog&&(r.toma||U.some(u=>u.raid&&!u.morto&&u.raid.r===r.i&&u.raid.fase!=='volta'))){const[x,y]=toMini(r.x,r.z);mctx.strokeStyle='#ff6a52';mctx.lineWidth=2;mctx.beginPath();mctx.arc(x,y,5+3*Math.sin(performance.now()/180),0,7);mctx.stroke();}}
}
MINI.addEventListener('contextmenu',e=>e.preventDefault());
MINI.addEventListener('pointerdown',e=>{const b=MINI.getBoundingClientRect(),x=XMIN+(e.clientX-b.left)/b.width*MXW,z=-ZMAX+(e.clientY-b.top)/b.height*MZD;if(e.button===2){if(!S.jogando)return;if(sele().length)ordemPonto(x,z);else{const ri=regiaoEm(x,z);if(ri>=0)ordemExercito(ri);}return;}cam.tx=x;cam.tz=z-cam.td*Math.cos(PITCH)*.1;});

// Mar e rio: um plano de água com espuma junto à margem.
const water=(()=>{
 const g=new THREE.PlaneGeometry(420*K,320*K,294,224);g.rotateX(-Math.PI/2);
 const p=g.attributes.position,prof=new Float32Array(p.count);for(let i=0;i<p.count;i++)prof[i]=-altura(p.getX(i),p.getZ(i));
 g.setAttribute('prof',new THREE.BufferAttribute(prof,1));
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:{value:0},raso:{value:new THREE.Color(0x4d6878)},fundo:{value:new THREE.Color(0x182b40)},luz:{value:new THREE.Color(1,1,1)}},
  vertexShader:'attribute float prof;uniform float t;varying float vP;varying vec2 vW;void main(){vP=prof;vec3 p=position;vW=p.xz;p.y+=sin(p.x*.5+t*1.3)*.04+cos(p.z*.6+t)*.04;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
  fragmentShader:'uniform float t;uniform vec3 raso,fundo,luz;varying float vP;varying vec2 vW;void main(){float d=clamp(vP/4.,0.,1.);vec3 c=mix(raso,fundo,d);float o=sin(vW.x*.9+vW.y*.4+t*1.6)*sin(vW.y*.7-t*1.1);c+=o*.03;float e=smoothstep(.6,.05,vP)*(.6+.4*sin(t*2.2+vW.x*1.3+vW.y*.7));c=mix(c,vec3(.95,.94,.86),e*.55);float a=mix(.6,.93,d);a=max(a,e*.75);gl_FragColor=vec4(c*luz,a);}'});
 const w=new THREE.Mesh(g,m);w.renderOrder=2;scene.add(w);return m;
})();

// Vegetação e pedras em instâncias; ficam escuras sob a névoa.
// Textura de verdade projetada pelos três eixos do mundo: dá veio à madeira, trama ao linho e fios à palha, sem precisar de UV.
function triplanar(m,nome,escala,ganho){const BS="\n";
 const t=texChao(nome);m.onBeforeCompile=sh=>{sh.uniforms.tDet={value:t};
  sh.vertexShader='varying vec3 vWP,vWN;'+BS+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+BS+'vec4 wp=vec4(transformed,1.);vec3 wn=objectNormal;'+BS+'#ifdef USE_INSTANCING'+BS+'wp=instanceMatrix*wp;wn=mat3(instanceMatrix)*wn;'+BS+'#endif'+BS+'vWP=(modelMatrix*wp).xyz;vWN=normalize(mat3(modelMatrix)*wn);');
  sh.fragmentShader='uniform sampler2D tDet;varying vec3 vWP,vWN;'+BS+sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>'+BS+
   'vec3 bw=pow(abs(vWN),vec3(4.));bw/=bw.x+bw.y+bw.z;vec3 p=vWP*'+escala.toFixed(3)+';'+
   'vec3 dt=texture2D(tDet,p.zy).rgb*bw.x+texture2D(tDet,p.xz).rgb*bw.y+texture2D(tDet,p.xy).rgb*bw.z;'+
   'diffuseColor.rgb*=dt*vec3('+ganho.map(v=>v.toFixed(3)).join(',')+');');};
 m.customProgramCacheKey=()=>nome+escala;return m;}
const FLORA=[];
// Onde ficam os canteiros de cada campo fértil (a vegetação não nasce em cima deles).
const CAMPOS=[];
for(const R of REG){if(R.tipo!=='planicie')continue;let n=0;
 for(let k=0;k<9&&n<6;k++){const a=k/9*6.283+hash(R.x,R.z+k)*.6,d=4.5+hash(R.x+k,R.z)*7,x=R.x+Math.sin(a)*d,z=R.z+Math.cos(a)*d;
  if(regiaoEm(x,z)!==R.i||altura(x,z)<.4||distRio(x,z)<5.5||R.slot.some(s=>Math.hypot(s.x-x,s.z-z)<4)||CAMPOS.some(c=>Math.hypot(c.x-x,c.z-z)<4.2))continue;
  CAMPOS.push({x,z,w:3.6+hash(x,z)*1.8,d:2.6+hash(z,x)*1.2,rot:a+(hash(x+1,z)-.5)*.6,k:k+R.i,reg:R.i});n++;}}
// Obstáculos que a gente contorna (troncos, pedras, construções, torres), guardados em quadrículas.
const OBST=new Map(),PALI=[],chaveO=(x,z)=>Math.floor(x/4)+','+Math.floor(z/4);
function obstaculo(x,z,r,slot){const k=chaveO(x,z);if(!OBST.has(k))OBST.set(k,[]);OBST.get(k).push({x,z,r,slot});}
function emVolta(x,z,fn){for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const l=OBST.get(chaveO(x+a*4,z+b*4));if(l)for(const o of l)if(!o.slot||o.slot.b)fn(o,o.slot?(o.slot.b.t==='rei'?2.1:1.35):o.r);}}
for(const r of REG)for(const s of r.slot)obstaculo(s.x,s.z,1.35,s);
function flora(geo,cor,lista,sombra,det){
 if(!lista.length)return;
 const mt=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9});if(det)triplanar(mt,det[0],det[1],det[2]);
 const m=new THREE.InstancedMesh(geo,mt,lista.length);
 m.castShadow=sombra;m.receiveShadow=true;const o=new THREE.Object3D(),c=new THREE.Color();
 lista.forEach((t,k)=>{o.position.set(t.x,t.y,t.z);o.rotation.set(0,t.r,0);o.scale.set(t.s,t.s*(t.sy||1),t.s);o.updateMatrix();m.setMatrixAt(k,o.matrix);});
 scene.add(m);
 FLORA.push({paint(){lista.forEach((t,k)=>{const R=REG[t.reg];c.setHex(cor);c.multiplyScalar(t.v);if(!R||!R.explorado){const l=c.r*.3+c.g*.59+c.b*.11;c.setRGB(l*.5+.11,l*.52+.12,l*.55+.15);}m.setColorAt(k,c);});m.instanceColor.needsUpdate=true;}});
}
{
 const pines=[],olives=[],cyp=[],rocks=[],reeds=[],cobre=[],pepitas=[];
 const lagoPerto=(x,z)=>{let m=1e9;for(const L of LAGOS)m=Math.min(m,Math.hypot(x-L.x,z-L.z)-L.r);return m;};
 const livre=(x,z)=>{const r=regiaoEm(x,z);if(r<0)return false;if(CAMPOS.some(c=>Math.abs(c.x-x)<3.4&&Math.abs(c.z-z)<3.4))return false;return REG[r].slot.every(s=>Math.hypot(s.x-x,s.z-z)>2.8)&&Math.hypot(REG[r].x-x,REG[r].z-z)>2.2;};
 for(let z=-ZMAX;z<=ZMAX;z+=1.25)for(let x=XMIN;x<=XMAX;x+=1.25){
  const jx=x+(hash(x,z)-.5)*1.3,jz=z+(hash(z,x)-.5)*1.3,r=regiaoEm(jx,jz);if(r<0)continue;
  const h=altura(jx,jz),t=REG[r].tipo,p=hash(jx*3.1,jz*1.7),dr=distRio(jx,jz);
  if(r===ILION&&Math.hypot(jx-TX,jz-TZ)<13)continue;
  const dl=lagoPerto(jx,jz);if(dl>.2&&dl<2.8&&h>-.4&&p<.45){reeds.push({x:jx,y:h,z:jz,r:p*9,s:.7+p,reg:r,v:.9+p*.3});continue;}
  if(dr<4.2&&dr>2.4&&h>-.3&&p<.28){reeds.push({x:jx,y:h,z:jz,r:p*9,s:.6+p,reg:r,v:.9+p*.3});continue;}
  if(h<.4||!livre(jx,jz))continue;
  const base={x:jx,y:h-.1,z:jz,r:p*20,reg:r,v:.85+hash(jx,jz*2)*.3};
  if(t==='bosque'&&p<.8)(p<.5?pines:olives).push(Object.assign(base,{s:1.1+p*1.4}));
  else if(t==='montanha'&&p<.5)(h>9?rocks:pines).push(Object.assign(base,{s:1+p*1.8}));
  else if((t==='planicie'||t==='rio'||t==='santuario')&&p<.06)(p<.035?olives:cyp).push(Object.assign(base,{s:1+p*6}));
  else if(t==='colina'&&p<.025)cyp.push(Object.assign(base,{s:1+p*12}));
  else if(t==='portao'&&p<.14)(p<.06?cyp:p<.1?pines:rocks).push(Object.assign(base,{s:1+p*5}));
  else if(t==='praia'&&p<.025)rocks.push(Object.assign(base,{s:.5+p*10}));
  else if(p>.985)cyp.push(Object.assign(base,{s:.9}));
 }
 for(const R of REG){if(R.tipo!=='colina'&&R.tipo!=='montanha')continue;const n=R.tipo==='colina'?9:5;
  for(let k=0;k<n;k++){const a=k/n*6.283+hash(R.x+k,R.z)*.7,d=4.5+hash(R.z+k,R.x)*6.5,x=R.x+Math.sin(a)*d,z=R.z+Math.cos(a)*d,h=altura(x,z);
   if(h<.4||!livre(x,z)||regiaoEm(x,z)!==R.i)continue;const s=2+hash(x,z)*1.6;cobre.push({x,y:h-.15,z,r:a*3,s,reg:R.i,v:.9+hash(z,x)*.25});
   for(let j=0;j<3;j++){const b=a+j*2.1,e=.55*s;pepitas.push({x:x+Math.sin(b)*e,y:h+.05,z:z+Math.cos(b)*e,r:b,s:.5+hash(x+j,z)*.4,reg:R.i,v:1});}}}
 for(const t of[...pines,...olives,...cyp])obstaculo(t.x,t.z,.16*t.s+.1);for(const t of rocks)obstaculo(t.x,t.z,.5*t.s);
 // Formas orgânicas: camadas e cachos tortos de propósito, com folhagem, casca e rocha de textura real.
 const torto=(g,a)=>{const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=hash(x*7.3+y*3.1,z*5.7-y*2.3)-.5;p.setXYZ(i,x+k*a,y+k*a*.6,z+(hash(z*6.1,x*4.3+y)-.5)*a);}g.computeVertexNormals();return g;};
 const juntar=gs=>{const P=[],N=[];for(const g0 of gs){const g=g0.index?g0.toNonIndexed():g0;g.computeVertexNormals();P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));return g;};
 const camada=(r,h,y,seg)=>{const c=new THREE.ConeGeometry(r,h,seg||8,2);c.translate(0,y,0);return torto(c,r*.28);};
 const trunk=new THREE.CylinderGeometry(.07,.13,1.3,6);trunk.translate(0,.65,0);
 const pine=juntar([camada(.95,1.25,1.25),camada(.78,1.15,1.9),camada(.6,1.05,2.5),camada(.4,.95,3.05),camada(.22,.7,3.5,6)]);
 const bola=(r,x,y,z)=>{const b=new THREE.IcosahedronGeometry(r,1);b.translate(x,y,z);return torto(b,r*.35);};
 const olive=juntar([bola(.62,0,1.35,0),bola(.48,.45,1.2,.15),bola(.45,-.4,1.25,-.2),bola(.4,.05,1.75,.1),bola(.38,-.1,1.2,.45)]);
 const cypG=juntar([bola(.42,0,1.3,0),bola(.38,0,1.95,0),bola(.3,0,2.55,0),bola(.2,0,3.05,0)]);cypG.scale(1,1.15,1);
 const rock=torto(new THREE.DodecahedronGeometry(.55,1),.35);rock.scale(1,.62,1);rock.translate(0,.12,0);
 const reed=new THREE.ConeGeometry(.12,.9,3);reed.translate(0,.4,0);
 const FOL=['capim-folhas',1.7,[1.69,1.94,2.86]];
 flora(trunk,0x6b5038,[...pines,...olives,...cyp],true,['casca',1.4,[2.69,2.97,4]]);
 flora(pine,0x30502c,pines,true,FOL);flora(olive,0x66703c,olives,true,FOL);flora(cypG,0x2c4a28,cyp,true,FOL);
 flora(rock,0x77736c,rocks,true,['pedra',.9,[1.55,1.75,2.5]]);
 // Cobre: rocha avermelhada com veios de minério (textura de foto) e pepitas cor de cobre na base.
 for(const t of cobre)obstaculo(t.x,t.z,.5*t.s);
 flora(rock,0xa48c7c,cobre,true,['rocha',.7,[1.7,1.6,1.55]]);
 const pep=torto(new THREE.DodecahedronGeometry(.4,0),.12);flora(pep,0xe0782a,pepitas,true);flora(reed,0x8a9a52,reeds,false);
}

// Campos férteis: canteiros arados e de trigo em volta do centro de cada planície, para se ver de longe onde plantar.
{
 // Texturas de foto (Poly Haven, CC0): canteiro arado com sulcos, trigo maduro e broto verde; os sulcos dão relevo aos três.
 const tf=(n,rx,ry)=>{const t=texChao(n);t.repeat.set(rx,ry);return t;},nS=LEVE?null:tf('sulcos-n',1,1);
 const TX2=[{map:tf('trigo',1.4,1.4),normalMap:nS,color:0xe9cc6e,normalScale:new THREE.Vector2(1.6,1.6)},
  {map:tf('sulcos',1,1),normalMap:nS,color:0xffffff,normalScale:new THREE.Vector2(1.4,1.4)},
  {map:tf('capim-folhas',1.2,1.2),normalMap:nS,color:0xd8f07a,normalScale:new THREE.Vector2(1.5,1.5)}];
 for(const c of CAMPOS){const R=REG[c.reg],g=new THREE.PlaneGeometry(c.w,c.d,6,5);g.rotateX(-Math.PI/2);g.rotateY(c.rot);const p=g.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,chao(c.x+p.getX(i),c.z+p.getZ(i))+.07);g.computeVertexNormals();
  const o=TX2[c.k%3],cor=new THREE.Color(o.color),m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:o.map,normalMap:o.normalMap,normalScale:o.normalScale,color:cor,roughness:1,polygonOffset:true,polygonOffsetFactor:-2}));m.position.set(c.x,0,c.z);m.receiveShadow=true;scene.add(m);
  FLORA.push({paint(){m.material.color.copy(cor).multiplyScalar(R.explorado?1:.32);}});}}

// ---------- Construções
function caixa(w,h,d,c,x,y,z,par){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;par&&par.add(m);return m;}
function cilindro(rt,rb,h,c,x,y,z,par,seg){const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||7),mat(c));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;par&&par.add(m);return m;}
function cone(r,h,c,x,y,z,par,seg,rot){const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,seg||4),mat(c));m.position.set(x,y,z);m.rotation.y=rot||Math.PI/4;m.castShadow=m.receiveShadow=true;par&&par.add(m);return m;}
function bandeira(c,x,y,z,par){cilindro(.04,.04,2.4,0x5a3e24,x,y+1.2,z,par,4);const f=new THREE.Mesh(new THREE.PlaneGeometry(.8,.5),mat(c,{side:THREE.DoubleSide}));f.position.set(x+.42,y+2.15,z);par.add(f);return f;}
const BANDEIRAS=[],FOGOS=[];
function cabana(par,x,z,rot){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot||0;caixa(1.4,.9,1.1,0x9a6a3e,0,.45,0,g);const t=cone(1.15,.7,0xb5532f,0,1.25,0,g);t.scale.set(1,1,.85);par.add(g);return g;}
let campoTex=null;
function campo(par,cx,cz,y0){
 if(!campoTex){const cv=document.createElement('canvas');cv.width=64;cv.height=64;const x=cv.getContext('2d');x.fillStyle='#c9a64e';x.fillRect(0,0,64,64);for(let i=0;i<64;i+=8){x.fillStyle='#a8873a';x.fillRect(0,i,64,3);}campoTex=new THREE.CanvasTexture(cv);campoTex.wrapS=campoTex.wrapT=THREE.RepeatWrapping;campoTex.repeat.set(1,3);}
 const g=new THREE.PlaneGeometry(3.4,2.6,6,5);g.rotateX(-Math.PI/2);const p=g.attributes.position;
 for(let i=0;i<p.count;i++)p.setY(i,chao(cx+p.getX(i)+1.6,cz+p.getZ(i))-y0+.07);
 g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:campoTex,roughness:1}));m.position.x=1.6;m.receiveShadow=true;par.add(m);return m;
}
// Troia: muralha em anel no alto da colina, torres, portão a oeste, casas e palácio.
const GUARDAS=[];
{
 const cx=TX,cz=TZ,R=10.5,N=36,g=new THREE.Group();scene.add(g);
 for(let k=0;k<N;k++){
  const a=k/N*Math.PI*2,b=(k+1)/N*Math.PI*2,m=(a+b)/2;if(Math.abs(m-Math.PI)<.2)continue;
  const x=cx+Math.cos(m)*R,z=cz+Math.sin(m)*R,y=altura(x,z);const w=caixa(2*Math.PI*R/N*1.06,2.6,1,0xcdb68c,x,y+.9,z,g);w.rotation.y=-m-Math.PI/2;
  if(k%3===0){const tx=cx+Math.cos(a)*R,tz=cz+Math.sin(a)*R,ty=altura(tx,tz);cilindro(1,1.1,3.6,0xc4ab7e,tx,ty+1.4,tz,g,8);cilindro(1.15,1.15,.35,0xb79d70,tx,ty+3.3,tz,g,8);}
 }
 for(const s of[-1,1]){const a=Math.PI+s*.24,tx=cx+Math.cos(a)*R,tz=cz+Math.sin(a)*R,ty=altura(tx,tz);caixa(1.9,4.4,1.9,0xc4ab7e,tx,ty+1.8,tz,g);caixa(2.1,.35,2.1,0xb79d70,tx,ty+4.1,tz,g);
  GUARDAS.push({x:tx,y:ty+4.28,z:tz,ph:rnd()*6});}
 const porta=caixa(.3,2.3,2.4,0x5a3a20,cx-R+.2,altura(cx-R,cz)+1,cz,g);
 for(let k=0;k<60;k++){const a=rnd()*Math.PI*2,d=2.2+rnd()*(R-3.4),x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d,y=altura(x,z),w=.9+rnd()*.8,h=.7+rnd()*.5,dd=.9+rnd()*.7;
  const c=caixa(w,h,dd,[0xe5d8bb,0xd9c8a4,0xeadfc8][k%3],x,y+h/2,z,g);c.rotation.y=a;const t=cone(Math.max(w,dd)*.75,.55,0xb5532f,x,y+h+.27,z,g,4,a+Math.PI/4);t.scale.set(1,1,.8);}
 const py=altura(cx,cz);caixa(5,.5,3.6,0xd8cbaa,cx,py+.25,cz,g);caixa(3.6,1.8,2.6,0xeae0c6,cx,py+1.4,cz,g);
 for(let k=0;k<6;k++)cilindro(.13,.15,1.8,0xf2ead6,cx-1.9,py+1.4,cz-1.25+k*.5,g,8);
 const tel=new THREE.Mesh(new THREE.CylinderGeometry(.01,1.9,.8,4,1),mat(0xb5532f));tel.rotation.set(0,Math.PI/4,0);tel.scale.set(1,1,.9);tel.position.set(cx,py+2.7,cz);tel.castShadow=true;g.add(tel);
 BANDEIRAS.push(bandeira(0x9c2a22,cx,py+3,cz+1,g));
}

// ---------- Gente: bonecos no estilo da folha de referência (Ájax e o batedor troiano).
// Cada parte que se mexe (corpo, pernas, braços, arma) é uma malha só, com as cores nos vértices; capa e escudo levam textura.
const MATV=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.66,metalness:.08});
const _m4=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_v=new THREE.Vector3(),_s=new THREE.Vector3(),_c=new THREE.Color();
// Junta peças [geometria, cor, x,y,z, rx,ry,rz, sx,sy,sz] numa geometria só.
function mesclar(pecas){
 const P=[],N=[],C=[];
 for(const[g0,cor,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1]of pecas){
  const g=(g0.index?g0.toNonIndexed():g0.clone());_m4.compose(_v.set(x,y,z),_q.setFromEuler(_e.set(rx,ry,rz)),_s.set(sx,sy,sz));g.applyMatrix4(_m4);
  const p=g.attributes.position,n=g.attributes.normal;_c.setHex(cor);
  for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i));C.push(_c.r,_c.g,_c.b);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));return g;
}
const Gb={
 box:new THREE.BoxGeometry(1,1,1),cyl:new THREE.CylinderGeometry(.5,.5,1,10),cylT:new THREE.CylinderGeometry(.5,.38,1,10),cone:new THREE.ConeGeometry(.5,1,8),
 sph:new THREE.SphereGeometry(.5,12,9),half:new THREE.SphereGeometry(.5,12,7,0,Math.PI*2,0,Math.PI*.55),low:new THREE.SphereGeometry(.5,10,6,0,Math.PI*2,Math.PI*.5,Math.PI*.5)
};
// Texturas: borda grega (meandro) da capa e o escudo com o sol, como na folha.
const TEXC={};
function texCapa(cor,borda){const k='c'+cor+'_'+borda;if(TEXC[k])return TEXC[k];
 const cv=document.createElement('canvas');cv.width=64;cv.height=128;const x=cv.getContext('2d'),b='#'+borda.toString(16).padStart(6,'0');
 x.fillStyle='#'+cor.toString(16).padStart(6,'0');x.fillRect(0,0,64,128);
 const gr=x.createLinearGradient(0,0,64,0);gr.addColorStop(0,'#0003');gr.addColorStop(.5,'#fff1');gr.addColorStop(1,'#0003');x.fillStyle=gr;x.fillRect(0,0,64,128);
 x.fillStyle=b;x.fillRect(0,104,64,3);x.fillRect(0,124,64,3);x.strokeStyle=b;x.lineWidth=2.2;x.beginPath();
 for(let i=0;i<64;i+=12){x.moveTo(i,121);x.lineTo(i,110);x.lineTo(i+8,110);x.lineTo(i+8,117);x.lineTo(i+4,117);x.lineTo(i+4,114);}x.stroke();
 const t=new THREE.CanvasTexture(cv);return TEXC[k]=t;}
function texEscudo(cor,ouro){const k='e'+cor+'_'+ouro;if(TEXC[k])return TEXC[k];
 const cv=document.createElement('canvas');cv.width=cv.height=128;const x=cv.getContext('2d'),o='#'+ouro.toString(16).padStart(6,'0');
 x.fillStyle=o;x.beginPath();x.arc(64,64,64,0,7);x.fill();
 const g=x.createRadialGradient(54,50,6,64,64,58);g.addColorStop(0,'#'+new THREE.Color(cor).lerp(new THREE.Color(0xffffff),.18).getHexString());g.addColorStop(1,'#'+new THREE.Color(cor).multiplyScalar(.6).getHexString());
 x.fillStyle=g;x.beginPath();x.arc(64,64,56,0,7);x.fill();
 x.strokeStyle=o;x.fillStyle=o;x.lineWidth=6;x.beginPath();x.arc(64,74,24,Math.PI*1.05,Math.PI*1.95);x.stroke();
 for(let i=0;i<7;i++){const a=Math.PI*(1.12+i*.127);x.beginPath();x.moveTo(64+Math.cos(a)*30,74+Math.sin(a)*30);x.lineTo(64+Math.cos(a-.06)*48,74+Math.sin(a-.06)*48);x.lineTo(64+Math.cos(a+.06)*48,74+Math.sin(a+.06)*48);x.fill();}
 x.fillRect(60,46,8,52);
 const t=new THREE.CanvasTexture(cv);return TEXC[k]=t;}
const PELE=0xc58a62,BRONZE=0xc9963f,COURO=0x6b4527,ESCURO=0x2e2119,OURO=0xe0b04f;
// Como cada tipo se veste. f = cor do povo.
function traje(tp,f){
 const fc=F[f]&&f!=='t'?F[f].cor:0x9c2a22;
 const base={tun:fc,pele:PELE,peito:BRONZE,saia:COURO,franja:BRONZE,grev:BRONZE,elmo:BRONZE,crista:fc,capa:null,borda:OURO,esc:fc,cabelo:ESCURO,barba:ESCURO,arma:'lanca',k:1};
 if(tp==='aqueu')return Object.assign(base,{peito:new THREE.Color(fc).lerp(new THREE.Color(0xd9c9a2),.55).getHex(),saia:0xd9c9a2,franja:new THREE.Color(fc).lerp(new THREE.Color(0xd9c9a2),.3).getHex(),grev:COURO,elmo:null,crista:null,esc:null,arma:'machado'});
 if(tp==='hoplita')return Object.assign(base,{peito:0xa9803f,franja:fc,capa:new THREE.Color(fc).multiplyScalar(.85).getHex(),borda:0xd9b25a});
 if(tp==='troiano')return Object.assign(base,{tun:0x9c2a22,peito:0x7a5433,saia:0xe6dcc6,franja:0x9c2a22,grev:0x5a3a22,crista:0xb3261e,capa:0x8e2a20,borda:0xd2a24e,esc:0x7a1d17,aljava:true});
 if(tp==='heitor')return Object.assign(base,{tun:0x8e1d16,franja:0x8e1d16,peito:OURO,crista:0xb3261e,capa:0x5e1410,borda:OURO,esc:0x7a1712,k:1.3});
 if(tp==='ajax')return Object.assign(base,{tun:0x26357d,franja:0x26357d,elmo:null,crista:null,capa:0x26357d,borda:OURO,esc:0x3a2c22,arma:'espada',k:1.5,cachos:true});
 if(tp==='chefe')return Object.assign(base,{tun:0x5b2a78,franja:0x5b2a78,peito:OURO,elmo:null,crista:null,coroa:true,capa:0x5b2a78,borda:OURO,esc:0x5b2a78,k:1.3,cachos:true});
 if(tp==='aquiles')return Object.assign(base,{tun:0x1f7f74,franja:0x1f7f74,peito:0xf0c75e,elmo:0xf0c75e,crista:0xf3eee0,capa:0x1f7f74,borda:OURO,esc:0x1f6f8a,k:1.32});
 if(tp==='odisseu')return Object.assign(base,{tun:0x3f5a2a,franja:0x3f5a2a,peito:0x8a6a3c,elmo:null,crista:null,pilos:true,capa:0x3f5a2a,borda:0xc8a35a,esc:0x4f6a2f,k:1.25,cachos:true});
 if(tp==='menelau')return Object.assign(base,{tun:0x2f5fa8,franja:0x2f5fa8,peito:OURO,crista:0xe7b43a,capa:0x23506e,borda:0xe2c070,esc:0x2f5fa8,k:1.3});
 return base;
}
// ---------- Tropa: modelo com esqueleto e movimento capturado (assets/tropa). Um corpo só para todos os povos; o pano e a armadura mudam de cor.
// Se o modelo não carregar, ficam os bonecos simples de antes.
const TROPA=(()=>{
 let mod=null,clips={},enc={};const MTR={},ESC=1.22,tl=new THREE.TextureLoader(),tc=tl.load('assets/tropa/tropa-cor.jpg'),tm=tl.load('assets/tropa/tropa-mascara.jpg');
 for(const t of[tc,tm]){t.flipY=false;t.anisotropy=4;}
 const MALHA={aqueu:'trabalhador',ajax:'heroi',chefe:'heroi',odisseu:'heroi'};
 const ARM={aqueu:0xcdbb92,hoplita:0xb98646,troiano:0x7d5236,heitor:0xd9a441,ajax:0xa87a42,chefe:0xe0b04f,aquiles:0xf0c75e,odisseu:0x9a7644,menelau:0xdcb050};
 function material(pano,arma){const k=pano+'_'+arma;if(MTR[k])return MTR[k];const m=new THREE.MeshStandardMaterial({map:tc,roughness:.75,skinning:true,side:THREE.DoubleSide});
  m.onBeforeCompile=s=>{s.uniforms.tMas={value:tm};s.uniforms.cPano={value:new THREE.Color(pano)};s.uniforms.cArma={value:new THREE.Color(arma)};
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tMas;uniform vec3 cPano,cArma;')
    .replace('#include <map_fragment>','#include <map_fragment>\nvec3 kT=texture2D(tMas,vUv).rgb;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*cPano*1.5,kT.r);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*cArma*1.5,kT.g);diffuseColor.rgb=pow(diffuseColor.rgb,vec3(.82))*1.22;')
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.36,kT.g);');};
  m.customProgramCacheKey=()=>'tropa';return MTR[k]=m;}
 const osso=(o,n)=>{let r=null;o.traverse(b=>{if(b.isBone&&b.name.endsWith(n)&&!r)r=b;});return r;};
 // Prende um objeto num osso de modo que, na pose medida, ele fique em pé e na posição dada (medidas do modelo).
 function prender(fig,no,geo,mt,e){const b=osso(fig.body,no);if(!b||!e)return;const m=new THREE.Mesh(geo,mt);m.castShadow=true;m.position.copy(e.p);m.quaternion.copy(e.q);m.scale.copy(e.s);b.add(m);}
 function encaixe(o,no,desloc,quat){const b=osso(o,no);o.updateMatrixWorld(true);const alvo=new THREE.Matrix4().compose(new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).add(desloc),quat||new THREE.Quaternion(),new THREE.Vector3(1,1,1));
  const l=new THREE.Matrix4().copy(b.matrixWorld).invert().multiply(alvo),r={p:new THREE.Vector3(),q:new THREE.Quaternion(),s:new THREE.Vector3()};l.decompose(r.p,r.q,r.s);return r;}
 let gMac=null,gCoroa=null,gPilos=null;
 function montar(tp,f){if(!mod)return null;const t=traje(tp,f),nm=MALHA[tp]||'guerreiro',rig=THREE.SkeletonUtils.clone(mod[nm]),root=new THREE.Group(),body=new THREE.Group();body.add(rig);root.add(body);
  const mt=material(tp==='aqueu'?t.tun:t.capa||t.tun,ARM[tp]||ARM.hoplita);rig.traverse(m=>{if(m.isMesh){m.material=mt;m.castShadow=true;}});
  const fig={root,body,rig,mix:new THREE.AnimationMixer(rig),acts:{},cur:null};
  if(tp==='aqueu'){gMac=gMac||mesclar([[Gb.cyl,COURO,0,.2,0,0,0,0,.035,.75,.035],[Gb.box,0x9a9a98,0,.52,.07,0,0,0,.035,.13,.19]]);prender(fig,'RightHand',gMac,MATV,enc.mao);}
  if(t.coroa){gCoroa=gCoroa||(()=>{const p=[[Gb.cyl,OURO,0,0,0,0,0,0,.215,.05,.235]];for(let i=0;i<8;i++){const a=i/8*Math.PI*2;p.push([Gb.cone,OURO,Math.sin(a)*.1,.05,Math.cos(a)*.11,0,0,0,.045,.09,.045]);}return mesclar(p);})();prender(fig,'Head',gCoroa,MATV,enc.cabeca);}
  if(t.pilos){gPilos=gPilos||mesclar([[Gb.cone,0x8a6a42,0,.06,0,0,0,0,.25,.24,.26]]);prender(fig,'Head',gPilos,MATV,enc.cabeca);}
  const h={ajax:1.22,chefe:1.12,aquiles:1.14,odisseu:1.1,menelau:1.12,heitor:1.14}[tp]||(.96+Math.random()*.08);root.scale.setScalar(ESC*h);fig.esc=ESC*h;
  tocar(fig,tp==='aqueu'?'ocioso':'guarda',{fade:0});fig.mix.setTime(Math.random()*2);return fig;}
 // Troca de animação com transição; 'uma' toca uma vez e segura o fim, ajustada à duração pedida.
 function tocar(fig,n,o={}){if(!clips[n])return;const a=fig.acts[n]||(fig.acts[n]=fig.mix.clipAction(clips[n]));
  if(fig.cur===n&&!o.uma){a.setEffectiveTimeScale(o.ts||1);return;}
  const ant=fig.cur&&fig.acts[fig.cur];a.reset();a.setLoop(o.uma?THREE.LoopOnce:THREE.LoopRepeat,o.uma?1:Infinity);a.clampWhenFinished=!!o.uma;a.setEffectiveWeight(1).setEffectiveTimeScale(o.dur?clips[n].duration/o.dur:o.ts||1);
  // Passos trocados entre si continuam no mesmo ponto da passada.
  if(ant&&ant!==a&&PASSOS[n]&&PASSOS[fig.cur])a.time=ant.time/ant.getClip().duration*clips[n].duration;else if(!o.uma&&n!=='trabalhar')a.time=Math.random()*clips[n].duration;
  a.play();if(ant&&ant!==a)ant.crossFadeTo(a,o.fade??.22,false);fig.cur=n;}
 // Velocidade natural de cada passada, em medidas do modelo por segundo: o pé apoiado fica parado no chão.
 const PASSOS={andar:1.47,marchar:1.47,carregar:1.47,correr:3.52};
 const pronto=[];
 if(THREE.GLTFLoader&&THREE.SkeletonUtils)new THREE.GLTFLoader().load('assets/tropa/tropa.glb',g=>{
  for(const a of g.animations)clips[a.name]=a;
  // Medidas para prender a ferramenta e a coroa.
  const o=THREE.SkeletonUtils.clone(g.scene),mx=new THREE.AnimationMixer(o);let ac=mx.clipAction(clips.trabalhar);ac.play();mx.setTime(0);
  enc.mao=encaixe(o,'RightHand',new THREE.Vector3(.02,-.03,.06),new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(.05,-.25,1).normalize()));
  mx.stopAllAction();mx.clipAction(clips.ocioso).play();mx.setTime(0);enc.cabeca=encaixe(o,'Head',new THREE.Vector3(0,.175,.0));
  const md={};for(const n of['guerreiro','heroi','trabalhador']){const c=THREE.SkeletonUtils.clone(g.scene),fora=[];c.traverse(m=>{if(m.isMesh&&m.name!==n)fora.push(m);else if(m.isMesh)m.geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.9,0),1.9);});fora.forEach(m=>m.parent.remove(m));md[n]=c;}
  mod=md;pronto.forEach(fn=>fn());},undefined,()=>{});
 return{montar,tocar,PASSOS,quandoPronto:fn=>mod?fn():pronto.push(fn)};
})();
const FIGC={};
function partesFigura(tp,f){
 const key=tp+'|'+f;if(FIGC[key])return FIGC[key];
 const t=traje(tp,f),sold=tp!=='aqueu',B=Gb,cab=t.cabelo;
 const corpo=[
  [B.cylT,t.peito,0,.86,0,0,0,0,.46,.42,.32],// couraça / túnica, larga nos ombros
  [B.box,t.peito,0,.97,.03,0,0,0,.34,.12,.3],// peito
  [B.cyl,COURO,0,.64,0,0,0,0,.4,.06,.29],// cinto
  [B.sph,t.pele,0,1.12,0,0,0,0,.1,.12,.1],// pescoço
  [B.sph,t.pele,0,1.24,.01,0,0,0,.24,.27,.25],// cabeça
  [B.sph,sold?t.tun:t.pele,-.25,1.03,0,0,0,0,.17,.14,.17],[B.sph,sold?t.tun:t.pele,.25,1.03,0,0,0,0,.17,.14,.17],// ombros de pano
  [B.cyl,t.tun,0,1.07,0,0,0,0,.36,.05,.28]// gola
 ];
 // Franjas da saia (ptérigas): tiras alternadas que caem do cinto.
 for(let i=0;i<12;i++){const a=i/12*Math.PI*2;corpo.push([B.box,i%2?t.saia:t.franja,Math.sin(a)*.19,.53,Math.cos(a)*.15,0,a,0,.09,.2,.03]);}
 corpo.push([B.cylT,t.saia,0,.56,0,0,0,0,.36,.18,.27]);
 if(t.barba)corpo.push([B.low,t.barba,0,1.18,.07,-.35,0,0,.19,.14,.16],[B.box,t.barba,0,1.24,.115,0,0,0,.11,.025,.02]);
 if(t.elmo){corpo.push([B.half,t.elmo,0,1.27,0,0,0,0,.29,.3,.3],[B.box,t.elmo,-.1,1.18,.08,0,.25,0,.04,.14,.1],[B.box,t.elmo,.1,1.18,.08,0,-.25,0,.04,.14,.1]);
  if(t.crista)corpo.push([B.box,t.crista,0,1.47,-.02,0,0,0,.06,.16,.36],[B.box,t.crista,0,1.36,-.2,.5,0,0,.05,.16,.12]);}
 else{corpo.push([B.half,cab,0,1.28,-.015,0,0,0,.27,.24,.27]);
  if(t.cachos)for(let i=0;i<7;i++){const a=Math.PI*.15+i/6*Math.PI*.7;corpo.push([B.sph,cab,Math.cos(a)*.13,1.24-Math.sin(a)*.0,-.06-Math.sin(a)*.08,0,0,0,.09,.11,.09]);}}
 if(t.coroa){corpo.push([B.cyl,OURO,0,1.37,0,0,0,0,.25,.05,.25]);for(let i=0;i<6;i++){const a=i/6*Math.PI*2;corpo.push([B.cone,OURO,Math.sin(a)*.12,1.42,Math.cos(a)*.12,0,0,0,.05,.08,.05]);}}
 if(t.pilos)corpo.push([B.cone,0x7a5a36,0,1.42,0,0,0,0,.27,.24,.27]);
 if(t.aljava)corpo.push([B.cyl,COURO,.1,.98,-.2,0,0,-.45,.1,.42,.1],[B.box,0xe8dcc0,.2,1.2,-.2,0,0,-.45,.08,.08,.06]);
 const perna=[[B.cyl,t.pele,0,-.12,0,0,0,0,.13,.26,.14],[B.cylT,t.grev,0,-.34,0,0,0,0,.13,.24,.13],[B.box,COURO,0,-.5,.035,0,0,0,.11,.05,.2]];
 const braco=[[B.cyl,t.pele,0,-.1,0,0,0,0,.1,.22,.1],[B.cyl,t.pele,0,-.29,0,0,0,0,.085,.18,.085],[B.cyl,sold?t.grev:COURO,0,-.3,0,0,0,0,.1,.12,.1],[B.sph,t.pele,0,-.42,0,0,0,0,.08,.08,.08]];
 const arma=t.arma==='espada'?[[B.box,0xd9dde2,0,.33,0,0,0,0,.05,.5,.015],[B.box,OURO,0,.07,0,0,0,0,.16,.03,.04],[B.cyl,COURO,0,0,0,0,0,0,.04,.12,.04]]
  :t.arma==='machado'?[[B.cyl,COURO,0,.1,0,0,0,0,.035,.62,.035],[B.box,0x8d8d8d,0,.36,.07,0,0,0,.04,.13,.17]]
  :[[B.cyl,0x6b4a2a,0,.3,0,0,0,0,.034,1.9,.034],[B.cone,0xd8b060,0,1.32,0,0,0,0,.09,.2,.09]];
 const capaG=new THREE.PlaneGeometry(.5,.86,4,6);{const p=capaG.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),x=p.getX(i);p.setZ(i,-(.43-y)*(.43-y)*.12+x*x*.9);p.setX(i,x*(.85+(.43-y)*.25));}capaG.translate(0,-.43,0);capaG.computeVertexNormals();}
 return FIGC[key]={t,corpo:mesclar(corpo),perna:mesclar(perna),braco:mesclar(braco),arma:mesclar(arma),
  aro:t.esc?mesclar([[B.cyl,BRONZE,0,0,-.015,Math.PI/2,0,0,.66,.05,.66]]):null,
  face:t.esc?new THREE.CircleGeometry(.31,20):null,capa:t.capa?capaG:null};
}
function figura(tp,f){
 const tr=TROPA.montar(tp,f);if(tr)return tr;
 const P=partesFigura(tp,f),t=P.t,root=new THREE.Group(),body=new THREE.Group();root.add(body);
 const m=(g,par,x,y,z,mt)=>{const o=new THREE.Mesh(g,mt||MATV);o.position.set(x,y,z);o.castShadow=true;par.add(o);return o;};
 m(P.corpo,body,0,0,0);
 const legL=new THREE.Group(),legR=new THREE.Group();legL.position.set(-.1,.55,0);legR.position.set(.1,.55,0);body.add(legL,legR);m(P.perna,legL,0,0,0);m(P.perna,legR,0,0,0);
 const armL=new THREE.Group(),armR=new THREE.Group();armL.position.set(-.3,1.02,0);armR.position.set(.3,1.02,0);body.add(armL,armR);m(P.braco,armL,0,0,0);m(P.braco,armR,0,0,0);
 const hand=new THREE.Group();hand.position.set(0,-.42,0);armR.add(hand);m(P.arma,hand,0,0,0);
 if(P.aro){const sh=new THREE.Group();sh.position.set(-.05,-.3,.2);armL.add(sh);m(P.aro,sh,0,0,0);
  const fm=MATS['esc'+t.esc]||(MATS['esc'+t.esc]=new THREE.MeshStandardMaterial({map:texEscudo(t.esc,0xd9a84a),roughness:.5,metalness:.3}));m(P.face,sh,0,0,.012,fm);
  armL.rotation.x=-.6;armL.rotation.z=-.15;sh.rotation.x=.6;}
 if(P.capa){const cm=MATS['capa'+t.capa]||(MATS['capa'+t.capa]=new THREE.MeshStandardMaterial({map:texCapa(t.capa,t.borda),roughness:.85,side:THREE.DoubleSide}));const c=m(P.capa,body,0,1.08,-.2,cm);c.rotation.x=.04;}
 root.scale.setScalar(t.k*1.6);
 return{root,body,legL,legR,armL,armR,hand};
}

for(const gd of GUARDAS){gd.fig=figura('troiano');gd.fig.root.position.set(gd.x,gd.y,gd.z);gd.fig.root.rotation.y=-Math.PI/2;scene.add(gd.fig.root);}
TROPA.quandoPronto(()=>{const troca=(o,tp,f)=>{const v=o.fig,n=figura(tp,f);n.root.position.copy(v.root.position);n.root.rotation.copy(v.root.rotation);n.root.visible=v.root.visible;scene.remove(v.root);scene.add(n.root);o.fig=n;};
 for(const gd of GUARDAS)troca(gd,'troiano');for(const u of U)if(!u.morto){troca(u,u.tipo,u.f);if(u.carga)porCarga(u);}});
// ---------- Acampamento grego no estilo da imagem de referência: linho com faixa na cor do povo, palha, troncos, naus com olho.
const hex=c=>'#'+new THREE.Color(c).getHexString();
function texCanvas(k,w,h,fn,rep){if(TEXC[k])return TEXC[k];const cv=document.createElement('canvas');cv.width=w;cv.height=h;fn(cv.getContext('2d'),w,h);const t=new THREE.CanvasTexture(cv);if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;}return TEXC[k]=t;}
// Linho cru com manchas e costuras; faixa larga embaixo e faixas finas nas emendas, na cor do povo.
const texLinho=(faixa,teto)=>texCanvas('lin'+faixa+teto,128,128,(x,w,h)=>{
 x.fillStyle='#cbbd9c';x.fillRect(0,0,w,h);const sj=x.createLinearGradient(0,0,0,h);sj.addColorStop(0,'#0000');sj.addColorStop(1,'#3a2a1640');x.fillStyle=sj;x.fillRect(0,0,w,h);
 for(let i=0;i<260;i++){x.fillStyle=`rgba(${120+Math.random()*60|0},${100+Math.random()*50|0},70,${Math.random()*.08})`;x.fillRect(Math.random()*w,Math.random()*h,2+Math.random()*10,1+Math.random()*3);}
 x.strokeStyle='#0000001a';x.lineWidth=1;for(let i=0;i<w;i+=16){x.beginPath();x.moveTo(i,0);x.lineTo(i,h);x.stroke();}
 const f=hex(faixa);x.fillStyle=f;
 if(teto){for(let i=0;i<4;i++)x.fillRect(i*w/4-3,0,6,h);x.fillRect(0,h-16,w,12);for(let i=0;i<w;i+=16){x.beginPath();x.arc(i+8,h-4,7,0,Math.PI);x.fill();}}
 else{x.fillRect(0,h-20,w,14);x.fillRect(0,4,w,5);}
});
const texPalha=()=>texCanvas('palha',128,128,(x,w,h)=>{x.fillStyle='#8f7448';x.fillRect(0,0,w,h);
 for(let i=0;i<900;i++){const px=Math.random()*w,py=Math.random()*h,l=8+Math.random()*14;x.strokeStyle=`rgba(${150+Math.random()*60|0},${120+Math.random()*50|0},${70+Math.random()*30|0},.7)`;x.lineWidth=1+Math.random();x.beginPath();x.moveTo(px,py);x.lineTo(px+(Math.random()-.5)*3,py+l);x.stroke();}
 x.fillStyle='#00000030';for(let i=0;i<h;i+=22)x.fillRect(0,i,w,3);},true);
const texRede=()=>texCanvas('rede',64,64,(x,w,h)=>{x.clearRect(0,0,w,h);x.strokeStyle='#4a5560';x.lineWidth=1.4;for(let i=-64;i<128;i+=8){x.beginPath();x.moveTo(i,0);x.lineTo(i+64,64);x.stroke();x.beginPath();x.moveTo(i+64,0);x.lineTo(i,64);x.stroke();}},true);
// Estandarte do povo com o elmo de crista, como os da imagem.
const texEstandarte=(c)=>texCanvas('est'+c,64,96,(x,w,h)=>{x.fillStyle=hex(c);x.fillRect(0,0,w,h);x.fillStyle='#00000030';x.fillRect(0,0,w,6);
 x.fillStyle='#e6d3a0';x.strokeStyle='#e6d3a0';x.lineWidth=3;x.strokeRect(5,8,w-10,h-20);
 x.beginPath();x.arc(32,50,13,Math.PI,0);x.lineTo(45,66);x.lineTo(36,66);x.lineTo(36,56);x.lineTo(28,56);x.lineTo(28,66);x.lineTo(19,66);x.closePath();x.fill();
 x.beginPath();x.moveTo(18,40);x.quadraticCurveTo(32,22,48,38);x.lineTo(46,42);x.quadraticCurveTo(32,30,20,44);x.fill();
 x.fillStyle=hex(c);for(let i=0;i<w;i+=12){x.beginPath();x.moveTo(i,h-10);x.lineTo(i+6,h);x.lineTo(i+12,h-10);x.fill();}});
const MT={};
const mtex=(k,mk)=>MT[k]||(MT[k]=mk());
const matLinho=(c,teto)=>mtex('l'+c+teto,()=>triplanar(new THREE.MeshStandardMaterial({map:texLinho(c,teto),roughness:.95}),'linho',1.6,[1.9,1.9,1.9]));
const matPalha=()=>mtex('palha',()=>triplanar(new THREE.MeshStandardMaterial({color:new THREE.Color(1.75,1.42,.98),roughness:1}),'palha',.7,[1,1,1]));
const matRede=()=>mtex('rede',()=>new THREE.MeshStandardMaterial({map:texRede(),transparent:true,alphaTest:.3,side:THREE.DoubleSide,roughness:1}));
const matEst=c=>mtex('e'+c,()=>new THREE.MeshStandardMaterial({map:texEstandarte(c),side:THREE.DoubleSide,roughness:.9}));
const MAD=0x6e5238,MAD2=0x58402b,MADC=0x8a6a48,PEDRA=0x8d8a82;
function malha(geo,mt,par,x=0,y=0,z=0,ry=0){const m=new THREE.Mesh(geo,mt);m.position.set(x,y,z);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;par.add(m);return m;}
const MATM=triplanar(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}),'casca',.9,[2.6,2.9,3.6]);
const unir=(pecas,par)=>malha(mesclar(pecas),MATM,par);
// Tenda de linho: paredes baixas, telhado em pirâmide com faixas, sanefa recortada, porta e pináculo.
function tendaG(par,x,z,w,d,h,faixa,ry,est){
 const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;par.add(g);
 const pw=h*.42,parede=new THREE.BoxGeometry(w,pw,d);malha(parede,matLinho(faixa,false),g,0,pw/2,0);
 const teto=new THREE.ConeGeometry(1,1,4,1,true);teto.rotateY(Math.PI/4);const t=malha(teto,matLinho(faixa,true),g,0,pw+(h-pw)/2,0);t.scale.set(w/1.414*1.12,h-pw,d/1.414*1.12);
 unir([[Gb.box,0x2a2018,0,pw*.42,d/2+.01,0,0,0,w*.26,pw*.84,.02],[Gb.box,faixa,-w*.15,pw*.45,d/2+.03,0,0,.12,.06,pw*.9,.02],[Gb.box,faixa,w*.15,pw*.45,d/2+.03,0,0,-.12,.06,pw*.9,.02],
  [Gb.cyl,MAD2,0,h+.15,0,0,0,0,.05,.5,.05],[Gb.cone,OURO,0,h+.45,0,0,0,0,.12,.25,.12]],g);
 if(est){const e=malha(new THREE.PlaneGeometry(.62,.95),matEst(faixa),g,w*.3,pw*.55+.25,d/2+.25);unir([[Gb.cyl,MAD2,w*.3,pw*.55+.8,d/2+.25,0,0,Math.PI/2,.03,.75,.03],[Gb.cyl,MAD2,w*.3+.38,pw*.55,d/2+.25,0,0,0,.04,pw*1.2+1.4,.04]],g);}
 return g;
}
// Galpão de palha aberto, sobre quatro esteios.
function galpao(par,w,d,h){
 const g=new THREE.Group();par.add(g);const pecas=[];
 for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]])pecas.push([Gb.cyl,MAD,a*w/2*.9,h/2,b*d/2*.9,0,0,0,.14,h,.14]);
 pecas.push([Gb.box,MAD2,0,h,0,0,0,0,w*.95,.1,.1],[Gb.box,MAD2,0,h,-d/2*.9,0,0,0,w*.95,.1,.1],[Gb.box,MAD2,0,h,d/2*.9,0,0,0,w*.95,.1,.1]);unir(pecas,g);
 for(const s of[-1,1]){const r=malha(new THREE.BoxGeometry(w*1.15,.14,d*.62),matPalha(),g,0,h+.42,s*d*.24);r.rotation.x=s*.62;}
 return g;
}
function cestos(par,lista){unir(lista.flatMap(([x,z,peixe])=>[[Gb.cylT,0x9a7a4a,x,.2,z,0,0,0,.42,.4,.42],[Gb.cyl,0x7d6038,x,.39,z,0,0,0,.44,.05,.44]].concat(peixe?[[Gb.sph,0x9aa6ad,x,.42,z,0,0,0,.34,.1,.34]]:[])),par);}
function pilhaToras(par,x,z,n,ry){const p=[];let k=0;for(let l=0;l<n;l++)for(let i=0;i<n-l;i++){const c=k++%2?0x8a6340:0x7a5535;p.push([Gb.cyl,c,x+(i-(n-l-1)/2)*.36,.18+l*.31,z,Math.PI/2,0,0,.34,1.7,.34],[Gb.cyl,0xc9a878,x+(i-(n-l-1)/2)*.36,.18+l*.31,z+.86,Math.PI/2,0,0,.28,.02,.28]);}
 const m=unir(p,par);m.rotation.y=ry||0;return m;}

function predio(tipo,x,z,f){
 const g=new THREE.Group(),y=chao(x,z),fc=F[f]?F[f].cor:0x2f5fa8;g.position.set(x,y,z);
 const rot=Math.atan2(-x,-z)*.3;
 if(tipo==='rei'){tendaG(g,0,0,3.2,2.5,3.1,fc,0,true);tendaG(g,-1.6,-.9,1.6,1.4,1.9,fc,.3);
  BANDEIRAS.push(bandeira(fc,1.9,0,-1,g));}
 else if(tipo==='tenda'){tendaG(g,-.7,.1,1.7,1.5,2,fc,.15,true);tendaG(g,1,-.5,1.3,1.2,1.7,fc,-.2);unir([[Gb.box,0x8a6a45,1.1,.22,.75,0,.3,0,.45,.44,.45],[Gb.cyl,0x7a5535,.6,.26,.95,0,0,0,.36,.52,.36]],g);}
 else if(tipo==='pesca'){const gp=galpao(g,2.4,1.7,1.4);
  const r=malha(new THREE.PlaneGeometry(1.5,1.1),matRede(),g,-1.55,.75,.3,Math.PI/2);unir([[Gb.cyl,MAD,-1.55,.7,-.5,0,0,0,.1,1.4,.1],[Gb.cyl,MAD,-1.55,.7,1.1,0,0,0,.1,1.4,.1],[Gb.cyl,MAD2,-1.55,1.35,.3,Math.PI/2,0,0,.06,1.7,.06]],g);
  cestos(g,[[.4,1.3,1],[1.1,1.15,1],[-.3,.2,1],[.5,-.1,0]]);const b=unir([[Gb.box,0x4f3a28,0,.18,0,0,0,0,2.3,.35,.75],[Gb.box,0x6b4f36,0,.36,0,0,0,0,2.1,.05,.6]],g);b.position.set(.6,0,2.1);b.rotation.y=.35;}
 else if(tipo==='lenha'){galpao(g,2,1.5,1.3);pilhaToras(g,.1,-.4,4,0);pilhaToras(g,1.7,.9,3,1.3);
  unir([[Gb.cyl,0x7a5535,-1.2,.25,1.1,0,0,0,.6,.5,.6],[Gb.cyl,0xc9a878,-1.2,.51,1.1,0,0,0,.52,.02,.52],[Gb.cyl,MAD2,-1.05,.75,1.1,0,0,.5,.06,.6,.06],[Gb.box,0x8d8d8d,-1.18,.53,1.1,0,0,.5,.05,.2,.25],
   [Gb.cyl,0xa07a50,-.6,.1,1.5,0,.5,Math.PI/2,.18,.6,.18],[Gb.cyl,0xa07a50,-1.7,.1,1.6,0,-.3,Math.PI/2,.18,.5,.18]],g);}
 else if(tipo==='fazenda'){campo(g,x,z,y);const c=galpao(g,1.4,1.2,1);c.position.set(-1.5,0,-.4);cestos(g,[[-1.4,.9,0],[-1,1.1,0]]);}
 else if(tipo==='mina'){const r=new THREE.Mesh(new THREE.DodecahedronGeometry(1.2,0),mat(0x8b8475));r.scale.set(1.3,.8,1);r.position.set(0,.5,-.3);r.castShadow=true;g.add(r);
  unir([[Gb.box,0x1c1511,0,.45,.72,0,0,0,.7,.85,.2],[Gb.box,MAD,-.42,.5,.78,0,0,0,.14,1,.14],[Gb.box,MAD,.42,.5,.78,0,0,0,.14,1,.14],[Gb.box,MAD,0,1,.78,0,0,0,1.05,.14,.16],
   [Gb.box,0x5a4130,1.2,.25,.9,0,.3,0,.6,.35,.45],[Gb.sph,0xb06a3a,1.2,.45,.9,0,0,0,.45,.2,.35],[Gb.box,MAD2,.6,.03,1.6,0,0,0,.08,.06,1.6]],g);}
 else if(tipo==='altar'){caixa(2.2,.3,2.2,0xd9cdb0,0,.15,0,g);for(const[a,b]of[[-.8,-.8],[.8,-.8],[-.8,.8],[.8,.8]])cilindro(.12,.14,1.4,0xeee4cc,a,1,b,g,8);caixa(2.1,.2,2.1,0xd9cdb0,0,1.8,0,g);caixa(.6,.5,.6,0xc8bb9c,0,.55,0,g);const f=cone(.22,.55,0xffa53a,0,1.05,0,g,5);f.material=new THREE.MeshBasicMaterial({color:0xffb347});f.castShadow=false;FOGOS.push(f);}
 else if(tipo==='quartel'){const p=[];for(let i=0;i<9;i++)for(const s of[-1,1]){p.push([Gb.cyl,MAD,-1.6+i*.4,.35,s*1.4,0,0,0,.1,.7,.1],[Gb.cyl,MAD,s*1.6,.35,-1.4+i*.35,0,0,0,.1,.7,.1]);}
  p.push([Gb.box,MAD2,0,.55,-1.4,0,0,0,3.3,.07,.07],[Gb.box,MAD2,-1.6,.55,0,0,0,0,.07,.07,2.9],[Gb.box,MAD2,1.6,.55,0,0,0,0,.07,.07,2.9],[Gb.box,MAD2,.9,.55,1.4,0,0,0,1.4,.07,.07],[Gb.box,MAD2,-1,.55,1.4,0,0,0,1.1,.07,.07]);
  p.push([Gb.box,MAD2,.6,1,-.9,0,0,0,1.4,.08,.08]);for(let k=0;k<5;k++)p.push([Gb.cyl,0x6b4a2a,.05+k*.28,.95,-.82,.15,0,0,.04,1.9,.04],[Gb.cone,0xd8b060,.05+k*.28,1.9,-.68,.15,0,0,.08,.18,.08]);
  for(let k=0;k<3;k++)p.push([Gb.cyl,fc,-.9+k*.55,.45,.6,Math.PI/2-.25,0,0,.62,.06,.62],[Gb.cyl,OURO,-.9+k*.55,.45,.64,Math.PI/2-.25,0,0,.68,.03,.68]);
  p.push([Gb.cyl,0x6b4f36,-.9,.6,-.6,0,0,0,.14,1.2,.14],[Gb.box,0x6b4f36,-.9,.95,-.6,0,0,0,.6,.1,.1]);unir(p,g);BANDEIRAS.push(bandeira(fc,1.2,0,-1,g));}
 g.rotation.y+=tipo==='fazenda'?0:rot;g.scale.setScalar(1.35);
 scene.add(g);return g;
}

// Naus: casco de tábuas, popa curva, olho pintado na proa, remos recolhidos, vela enrolada na verga.
function nau(x,z,rot,fc){
 const g=new THREE.Group(),s=new THREE.Shape();s.moveTo(-2.6,1.05);s.quadraticCurveTo(-2.2,0,-1.4,0);s.lineTo(1.6,0);s.quadraticCurveTo(2.4,.1,2.7,1.1);s.lineTo(2.45,1.15);s.quadraticCurveTo(2.2,.62,1.7,.62);s.lineTo(-1.8,.62);s.quadraticCurveTo(-2.25,.66,-2.38,1.1);
 const geo=new THREE.ExtrudeGeometry(s,{depth:1.05,bevelEnabled:true,bevelSize:.06,bevelThickness:.08,bevelSegments:1,curveSegments:8});geo.translate(0,0,-.52);
 const tx=texCanvas('casco',64,64,(c,w,h)=>{c.fillStyle='#4e3a29';c.fillRect(0,0,w,h);for(let i=0;i<h;i+=8){c.fillStyle=i%16?'#5d4632':'#3f2f22';c.fillRect(0,i,w,7);c.fillStyle='#2a1f16';c.fillRect(0,i+7,w,1);}},true);tx.repeat.set(.4,.9);
 const h=malha(geo,mtex('casco',()=>new THREE.MeshStandardMaterial({map:tx,roughness:.85})),g);
 const p=[[Gb.box,0x3a2b1f,0,.66,0,0,0,0,3.7,.08,.95],[Gb.box,0x2e2219,0,.74,.53,0,0,0,3.6,.1,.06],[Gb.box,0x2e2219,0,.74,-.53,0,0,0,3.6,.1,.06]];
 // popa em espiral e proa com o olho
 for(let i=0;i<7;i++){const a=i/6*Math.PI*1.1;p.push([Gb.box,0x4e3a29,-2.45-Math.sin(a)*.32,1.1+(1-Math.cos(a))*.32,0,0,0,a,.13,.2,.14]);}
 for(const sz of[-1,1])p.push([Gb.sph,0xe8e0cc,2.05,.42,sz*.58,0,0,0,.26,.18,.04],[Gb.sph,0x1a1410,2.09,.42,sz*.6,0,0,0,.12,.12,.04],[Gb.box,0x9c2a22,1.6,.22,sz*.585,0,0,0,1,.07,.02]);
 for(let i=0;i<7;i++)for(const sz of[-1,1])p.push([Gb.box,0x6b4f36,-1.3+i*.42,.55,sz*.75,0,0,sz*.0+(-.35*sz),.05,.05,.6]);
 p.push([Gb.cyl,0x4a3526,0,2.1,0,0,0,0,.1,3.1,.1],[Gb.box,0x4a3526,0,3.35,0,0,0,0,.08,.08,2.4],[Gb.cyl,0xd9ccae,0,3.22,0,Math.PI/2,0,0,.24,2.2,.24]);
 for(let i=0;i<5;i++)p.push([Gb.cyl,0xc9bb9a,0,3.22-.02,-1+i*.5,Math.PI/2,0,0,.27,.06,.27]);
 // cordas
 for(const[a,b]of[[2.45,1.1],[-2.3,1.2]]){const dx=a,dy=b-3.55,l=Math.hypot(dx,dy);p.push([Gb.cyl,0x3a3028,a/2,(3.55+b)/2,0,0,0,Math.atan2(-dx,dy),.025,l,.025]);}
 unir(p,g);
 const f=malha(new THREE.PlaneGeometry(.7,.42),mat(fc,{side:THREE.DoubleSide}),g,.35,4.05,0);unir([[Gb.cyl,0x4a3526,0,3.85,0,0,0,0,.04,.7,.04]],g);BANDEIRAS.push(f);
 g.position.set(x,Math.max(altura(x,z),-.5)-.12,z);g.rotation.y=rot;g.rotation.z=-.05;g.scale.setScalar(1.1);scene.add(g);
}
// Naus puxadas na areia diante de cada acampamento, de proa para o mar.
const ladoMar=R=>{let best=0,bh=1e9;for(let k=0;k<24;k++){const a=k/24*Math.PI*2,h=altura(R.x+Math.cos(a)*14,R.z+Math.sin(a)*14);if(h<bh){bh=h;best=a;}}return best;};
for(const R of REG){if(!R.camp)continue;const a=ladoMar(R),sx=Math.cos(a),sz=Math.sin(a);let d=4;while(d<30&&altura(R.x+sx*d,R.z+sz*d)>.35)d+=.5;
 const n=R.camp==='mic'?4:3;for(let k=0;k<n;k++){const o=(k-(n-1)/2)*4.6,x=R.x+sx*(d+.6)-sz*o,z=R.z+sz*(d+.6)+sx*o;nau(x,z,Math.atan2(-sz,sx)+(k%2?.06:-.05),F[R.camp].cor);}}

// Em volta de cada acampamento: paliçada de troncos pontudos com portão para a planície, torre de vigia, fogueira com caldeirão, caixas e pedras.
for(const R of REG){if(!R.camp)continue;const fc=F[R.camp].cor,cx=R.x,cz=R.z,RA=11.5,giro=ladoMar(R)+Math.PI-Math.PI/2,gc=Math.cos(giro),gs=Math.sin(giro),rx=(dx,dz)=>cx+dx*gc-dz*gs,rz=(dx,dz)=>cz+dx*gs+dz*gc;
 const livre=(x,z,m)=>R.slot.every(s=>Math.hypot(s.x-x,s.z-z)>m);
 const est=[];let k=0;
 for(let a=-.15;a<=Math.PI+.15;a+=.27/RA){if(Math.abs(a-Math.PI/2)<.17)continue;const x=cx+Math.cos(a+giro)*RA,z=cz+Math.sin(a+giro)*RA,h=altura(x,z);if(h<.05)continue;
  const y=chao(x,z),alt=1.15+((k*37)%11)/30;k++;est.push([Gb.cyl,k%3?MAD:0x5e4630,x,y+alt/2-.1,z,(k%5-2)*.025,0,(k%4-1.5)*.03,.24,alt,.24],[Gb.cone,0x7e6244,x,y+alt+.03,z,0,0,0,.24,.26,.24]);}
 for(let a=-.1;a<=Math.PI+.1;a+=.5){if(Math.abs(a-Math.PI/2)<.3)continue;const a2=a+.5,x1=cx+Math.cos(a+giro)*(RA-.2),z1=cz+Math.sin(a+giro)*(RA-.2),x2=cx+Math.cos(a2+giro)*(RA-.2),z2=cz+Math.sin(a2+giro)*(RA-.2);if(altura(x1,z1)<.05||altura(x2,z2)<.05)continue;
  const y=(chao(x1,z1)+chao(x2,z2))/2;est.push([Gb.box,MAD2,(x1+x2)/2,y+.65,(z1+z2)/2,0,-Math.atan2(z2-z1,x2-x1),0,Math.hypot(x2-x1,z2-z1),.12,.1]);}
 // portão
 const gx=rx(0,RA),gz=rz(0,RA),gy=chao(gx,gz),gp=[];
 for(const s of[-1,1])est.push([Gb.cyl,MAD2,rx(s*1.9,RA),gy+1,rz(s*1.9,RA),0,0,0,.34,2.1,.34],[Gb.cone,0x7e6244,rx(s*1.9,RA),gy+2.2,rz(s*1.9,RA),0,0,0,.36,.34,.36]);
 est.push([Gb.box,MAD2,gx,gy+1.9,gz,0,-giro,0,4.1,.18,.22]);
 malha(mesclar(est),MATM,scene);PALI.push({x:cx,z:cz,R:RA,giro,gx:rx(0,RA+1.7),gz:rz(0,RA+1.7),ix:rx(0,RA-1.7),iz:rz(0,RA-1.7)});
 const pg=malha(new THREE.PlaneGeometry(.9,1.25),matEst(fc),scene,rx(0,RA+.14),gy+1.15,rz(0,RA+.14),-giro);
 // torre de vigia num canto livre, do lado do mar
 let tx=rx(RA*.62,-RA*.18),tz=rz(RA*.62,-RA*.18);for(const[a,b]of[[.62,-.18],[-.62,-.18],[.7,.35],[-.7,.35]]){const x=rx(RA*a,RA*b),z=rz(RA*a,RA*b);if(livre(x,z,3.6)&&altura(x,z)>.1){tx=x;tz=z;break;}}
 obstaculo(tx,tz,1.2);const ty=chao(tx,tz),T=[],L=1.05,H=4.6;
 for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]])T.push([Gb.box,MAD,tx+a*L*.92,ty+H/2,tz+b*L*.92,b*.03,0,-a*.03,.26,H,.26]);
 for(const y0 of[1.3,2.8])for(const s of[-1,1]){T.push([Gb.box,MAD2,tx,ty+y0,tz+s*L*.92,0,0,.62,.1,2.4,.08],[Gb.box,MAD2,tx+s*L*.92,ty+y0,tz,.62,0,0,.08,2.4,.1]);}
 T.push([Gb.box,MADC,tx,ty+H,tz,0,0,0,L*2.5,.22,L*2.5]);
 for(let i=0;i<8;i++){const a=i/8*Math.PI*2;T.push([Gb.box,MAD,tx+Math.cos(a)*L*1.15,ty+H+.45,tz+Math.sin(a)*L*1.15,0,-a,0,.12,.8,.12]);}
 for(const s of[-1,1])T.push([Gb.box,MAD2,tx,ty+H+.7,tz+s*L*1.2,0,0,0,L*2.4,.1,.1],[Gb.box,MAD2,tx+s*L*1.2,ty+H+.7,tz,0,0,0,.1,.1,L*2.4]);
 for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]])T.push([Gb.box,MAD,tx+a*L*1.1,ty+H+1.1,tz+b*L*1.1,0,0,0,.14,1.6,.14]);
 T.push([Gb.cyl,MAD2,tx,ty+H+2.6,tz,0,0,0,.06,1.6,.06]);
 malha(mesclar(T),triplanar(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}),'tabuas',.55,[3.1,3.6,4.1]),scene);
 const tt=new THREE.ConeGeometry(1,1,4,1);tt.rotateY(Math.PI/4);const tm=malha(tt,matPalha(),scene,tx,ty+H+2.25,tz);tm.scale.set(L*2.1,1.1,L*2.1);
 malha(new THREE.PlaneGeometry(.9,1.3),matEst(fc),scene,tx,ty+H-.7,tz+L*.95);
 const fl=malha(new THREE.PlaneGeometry(1.1,.5),mat(fc,{side:THREE.DoubleSide}),scene,tx+.55,ty+H+3.1,tz);BANDEIRAS.push(fl);
 // fogueira com caldeirão
 let fx=cx,fz=cz+3.2;for(let t=0;t<40;t++){const a=t*2.4,d=2+t*.18,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;if(livre(x,z,3.2)&&altura(x,z)>.1&&Math.hypot(x-tx,z-tz)>3){fx=x;fz=z;break;}}
 obstaculo(fx,fz,.7);const fy=chao(fx,fz),Fp=[];
 for(let i=0;i<9;i++){const a=i/9*Math.PI*2;Fp.push([Gb.sph,PEDRA,fx+Math.cos(a)*.6,fy+.08,fz+Math.sin(a)*.6,0,a,0,.3,.2,.26]);}
 for(let i=0;i<3;i++){const a=i/3*Math.PI*2;Fp.push([Gb.cyl,0x5a3a22,fx+Math.cos(a)*.15,fy+.12,fz+Math.sin(a)*.15,Math.PI/2,a,0,.14,.8,.14],[Gb.cyl,MAD2,fx+Math.cos(a)*.55,fy+.8,fz+Math.sin(a)*.55,Math.cos(a)*.3,0,-Math.sin(a)*.3*0+(-.0),.05,1.7,.05]);}
 Fp.push([Gb.sph,0x2a2622,fx,fy+.95,fz,0,0,0,.5,.42,.5]);
 for(const[a,b,c]of[[1.6,.4,0],[1.9,-.3,1],[-1.5,.7,0]]){const x=fx+a,z=fz+b;if(c)Fp.push([Gb.cyl,0x7a5535,x,fy+.3,z,0,0,0,.5,.6,.5],[Gb.cyl,0x4a3526,x,fy+.45,z,0,0,0,.52,.05,.52]);else Fp.push([Gb.box,0x8a6a45,x,fy+.25,z,0,a,0,.55,.5,.55],[Gb.box,0x6b4f36,x,fy+.25,z,0,a,0,.57,.06,.57]);}
 malha(mesclar(Fp),MATV,scene);
 const fo=cone(.32,.7,0xffa53a,fx,fy+.4,fz,scene,5);fo.material=new THREE.MeshBasicMaterial({color:0xffa53a});fo.castShadow=false;FOGOS.push(fo);
 // pedras soltas e arbustos baixos dentro da paliçada
 const P=[];for(let i=0;i<14;i++){const a=i*2.1,d=4+((i*53)%60)/10,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*Math.min(d,7);if(!livre(x,z,2.8)||altura(x,z)<.1)continue;const y=chao(x,z);
  P.push(i%3?[Gb.sph,PEDRA,x,y+.08,z,0,a,0,.45,.28,.38]:[Gb.sph,0x56603a,x,y+.15,z,0,0,0,.7,.45,.7]);}
 if(P.length)malha(mesclar(P),MATV,scene);
}

// ---------- Unidades
const U=[],SELE=new Set();
const STATS={aqueu:{hp:3,atk:0,vel:2.8},hoplita:{hp:6,atk:1,vel:3.3},chefe:{hp:16,atk:2.2,vel:3.5},ajax:{hp:22,atk:1.8,vel:3.3},aquiles:{hp:14,atk:3,vel:4},odisseu:{hp:12,atk:1.6,vel:3.6},menelau:{hp:15,atk:2,vel:3.5},troiano:{hp:5,atk:1,vel:3.1},heitor:{hp:16,atk:2,vel:3.3}};
// Defesa: parte do golpe que a armadura segura. A vida desconta isso, então a resistência total de cada um é o hp da tabela.
const DEF={hoplita:.15,troiano:.1,chefe:.2,ajax:.35,aquiles:.2,odisseu:.15,menelau:.2,heitor:.25};
const NOMESH=['Eumelo','Toante','Leito','Arcesilau','Clônio','Esquédio','Elefenor','Polipetes','Leonteu','Guneu','Protoo','Anfímaco','Tálpio','Diores','Meges','Podarces','Esténelo','Euríalo','Meríones','Agapenor','Nireu','Fidipo','Antifo','Peneleu'];
let idU=0;
function vida(u,v){u.max=u.hp=v*(1-(u.def||0));}
function unidade(tipo,x,z,o){
 const f=(o&&o.f)||(tipo==='troiano'||tipo==='heitor'?'t':HER[tipo]?HER[tipo].f:S.jog);
 const st=STATS[tipo],u=Object.assign({tipo,f,fig:figura(tipo,f),x,z,face:rnd()*6,hp:st.hp,max:st.hp,atk:st.atk,vel:st.vel,ph:rnd()*6,cd:rnd(),atkT:-1,morto:false,tm:0,job:null,dest:null,posto:{x,z},casa:-1,mov:false,vagar:rnd()*4},o||{});
 u.id=++idU;u.def=DEF[tipo]||0;if(tipo==='hoplita')u.nome=NOMESH[(rnd()*NOMESH.length)|0];vida(u,st.hp);if(tipo==='hoplita'&&f==='esp'){vida(u,8);u.atk=1.3;}
 u.vel*=1.3;
 u.fig.root.position.set(x,chao(x,z),z);scene.add(u.fig.root);U.push(u);return u;
}
const soldado=u=>u.tipo!=='aqueu';
const heroi=u=>!!HER[u.tipo];
const vivos=(f)=>U.filter(u=>!u.morto&&f(u));
const exercito=f=>vivos(u=>u.f===f&&soldado(u));
const meu=u=>u.f===S.jog;
// Quem luta com quem: Troia contra todos; entre gregos, só quando você está em guerra com aquele rei.
// No duelo há trégua entre os dois no primeiro ano, para ninguém perder antes de se armar.
const tregua=()=>!!DUELO&&S.ano<2;
function hostis(a,b){
 if(a===b)return false;if(a==='t'||b==='t')return true;if(DUELO)return !tregua();
 if(a===S.jog)return F[b].estado==='guerra';if(b===S.jog)return F[a].estado==='guerra';
 return false;
}

// Vira aos poucos, com velocidade de giro de gente.
function girar(u,ang,dt,v){let d=((ang-u.face+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;const m=(v||6)*dt;u.face+=Math.max(-m,Math.min(m,d*Math.min(1,dt*9)));return Math.abs(d);}
// Paliçada: quem entra ou sai do acampamento passa pelo portão; quem só passa perto dá a volta.
function desvio(u,tx,tz){
 for(const p of PALI){const ux=u.x-p.x,uz=u.z-p.z,du=Math.hypot(ux,uz);if(du>p.R*3)continue;const gx=tx-p.x,gz=tz-p.z,dg=Math.hypot(gx,gz),dentro=du<p.R,alvoD=dg<p.R;if(dentro&&alvoD)continue;
  const dx=gx-ux,dz=gz-uz,A=dx*dx+dz*dz,B=ux*dx+uz*dz,C=du*du-p.R*p.R,q=B*B-A*C;if(q<=0||A<1e-6)continue;
  const t=(-B+(dentro?1:-1)*Math.sqrt(q))/A;if(t<0||t>1)continue;
  const rel=(x,z)=>{let a=Math.atan2(z,x)-p.giro;while(a<-Math.PI/2)a+=Math.PI*2;while(a>Math.PI*1.5)a-=Math.PI*2;return a;};
  let a=rel(ux+dx*t,uz+dz*t);
  // De fora para fora, entrando pelo portão: vale o ponto onde a linha sairia; se for na paliçada, dá a volta por fora.
  if(!dentro&&!alvoD&&Math.abs(a-Math.PI/2)<.12){const t2=(-B+Math.sqrt(q))/A;if(t2>0&&t2<=1)a=rel(ux+dx*t2,uz+dz*t2);}
  if(a<-.22||a>Math.PI+.22||Math.abs(a-Math.PI/2)<.12)continue;
  if(dentro!==alvoD){const noEixo=Math.abs(rel(ux,uz)-Math.PI/2)<.13&&Math.abs(du-p.R)<3;
   if(dentro)return noEixo?[p.gx,p.gz]:[p.ix,p.iz];if(noEixo)return[p.ix,p.iz];
   if(Math.hypot(u.x-p.gx,u.z-p.gz)<p.R*1.1&&Math.abs(rel(ux,uz)-Math.PI/2)<.9)return[p.gx,p.gz];tx=p.gx;tz=p.gz;}
  // dá a volta por fora, pelo lado mais curto
  if(du<p.R+5){const lado=Math.sign(ux*(tz-p.z)-uz*(tx-p.x))||1,k=1/du,r=(p.R+1.8-du)*.6;return[u.x+(-uz*lado*k)*4+ux*k*r,u.z+(ux*lado*k)*4+uz*k*r];}
  return[tx,tz];}
 return[tx,tz];}
function mover(u,tx,tz,dt,vel){
 const d=Math.hypot(tx-u.x,tz-u.z);
 if(d<.25){u.mov=false;u.vx=u.vz=0;return true;}
 const vm=(vel||u.vel)*(pod(u.f).ordem>0?1.6:1),livre=u.fura>0,[ax,az]=livre?[tx,tz]:desvio(u,tx,tz),ex=ax-u.x,ez=az-u.z,e=Math.hypot(ex,ez)||1;
 // Arranca e freia aos poucos.
 const v=Math.min(vm,.6+d*2.4),k=1-Math.exp(-dt*5);u.vx=lerp(u.vx||0,ex/e*v,k);u.vz=lerp(u.vz||0,ez/e*v,k);
 if(livre)u.fura-=dt;else emVolta(u.x,u.z,(o,r)=>{const R=r+.35,ox=u.x-o.x,oz=u.z-o.z,dd=Math.hypot(ox,oz)||.01;if(dd>R+.5||Math.hypot(tx-o.x,tz-o.z)<R+.1)return;
  const nx=ox/dd,nz=oz/dd,vn=u.vx*nx+u.vz*nz;if(vn<0){const f=dd<R?1:1-(dd-R)/.5,vt=-u.vx*nz+u.vz*nx,sg=Math.sign(vt)||1;u.vx-=nx*vn*f;u.vz-=nz*vn*f;u.vx+=-nz*sg*-vn*f*.8;u.vz+=nx*sg*-vn*f*.8;}
  if(dd<R){const p=(R-dd)*Math.min(1,dt*8);u.x+=nx*p;u.z+=nz*p;}});
 const sp=Math.hypot(u.vx,u.vz),s=sp>1e-4?Math.min(d,sp*dt)/sp:0;u.x+=u.vx*s;u.z+=u.vz*s;u.mov=true;
 if(sp>.15)girar(u,Math.atan2(u.vx,u.vz),dt);
 // Emperrou? Passa reto por um instante.
 u.tPr=(u.tPr||0)+dt;if(u.tPr>1.5){if(u.pX!==undefined&&Math.hypot(u.x-u.pX,u.z-u.pZ)<.6&&d>.8)u.fura=1.5;u.tPr=0;u.pX=u.x;u.pZ=u.z;}
 return false;
}
// O mais perto, mas evita quem já está cercado e não troca de adversário à toa.
// Batedor anda escondido: não foge no caminho e ninguém o ataca, na ida nem na volta.
const batedor=u=>!!u.job&&(u.job.kind==='explorar'||u.job.kind==='voltar');
function inimigo(u,raio){
 if(u.mira){if(!u.mira.morto&&hostis(u.f,u.mira.f)&&u.mira.fig.root.visible)return u.foco=u.mira;u.mira=null;u.posto={x:u.x,z:u.z,dir:u.face};}
 let best=null,bd=1e9;
 for(const e of U){if(e.morto||!hostis(u.f,e.f))continue;if(e.job&&e.job.kind==='treinar'||batedor(e))continue;
  if(u.casa>=0&&Math.hypot(e.x-u.posto.x,e.z-u.posto.z)>(u.casa===PORTAO?6:11))continue;
  if(u.raid&&u.raid.fase!=='volta'&&Math.hypot(e.x-REG[u.raid.r].x,e.z-REG[u.raid.r].z)>10&&Math.hypot(e.x-u.x,e.z-u.z)>3)continue;
  let d=Math.hypot(e.x-u.x,e.z-u.z);if(d>=raio)continue;if(e===u.foco)d-=1;else for(const o of U)if(o.foco===e&&o!==u&&!o.morto)d+=1.1;if(d<bd){bd=d;best=e;}}
 u.foco=best;return best;
}
// Ataque e defesa já com tudo o que vale agora: deuses, poderes, povo e postura. É o mesmo número que aparece na tela.
function ataque(u){return u.atk*(pod(u.f).atena>0?1.5:1)*(pod(u.f).ordem>0?1.25:1)*(u.tipo==='aquiles'&&pod(u.f).furia>0?3:1)*(u.f==='fti'?1.3:1)*(u.defende?.7:1);}
function defesa(e){let p=1-(e.def||0);if(e.defende)p*=.7;if(e.casa===PORTAO)p*=1-apoioPortao();if(pod(e.f).escudo>0)p*=.5;if(e.f==='sal'){const r=regiaoEm(e.x,e.z);if(r>=0&&REG[r].dono==='sal')p*=.75;}return 1-p;}
// Quem está parado em terra do próprio povo, sem luta há alguns segundos, se recupera.
function descansa(u){if(u.mov||u.emLuta||(u.semLuta||0)<5)return false;const r=regiaoEm(u.x,u.z);return r>=0&&REG[r].dono===u.f;}
function ferir(e,v){
 if(e.morto)return;
 v*=1-defesa(e);e.hp-=v;e.flash=.15;e.semLuta=0;mostrarDano(e,v);if(e.hp>0&&Math.random()<.12)SOM.voz(e,'dor');
 if(e.hp<=0)morrer(e);
}
function morrer(e){SOM.tocar('tropa-cai',{x:e.x,z:e.z,vol:.3,int:.45,dur:1.4});SOM.voz(e,'morte');
 e.morto=true;e.tm=0;e.mov=false;e.lado=(Math.random()-.5)*.8;VIDA.golpe(e.x,e.z,false);
 if(e.job&&e.job.b)e.job.b.trab=null;if(e.job&&e.job.kind==='explorar')REG[e.job.r].bate[e.f]=false;
 if(HER[e.tipo]){S.volta[e.tipo]=20;cada(()=>{if(e.f===S.jog||DUELO||F[e.f].estado!=='guerra')log(HER[e.tipo].n+' caiu ferido. Os escudeiros o levam às naus.',e.f===S.jog?'t':DUELO?'g':'');});}
 if(e.tipo==='heitor')cada(()=>log('Heitor recua para dentro das muralhas, ferido.','g'));
 if(humano(e.f)&&!HER[e.tipo]){const v=vivos(u=>u.f===e.f&&!HER[u.tipo]).length;if(v===0){if(DUELO)vencer(outroDe(e.f),'homens');else fim(false,'Não sobrou nenhum homem seu de pé na Tróade.');}}
}

// ---------- Construções: custos e produção
const ED={
 rei:{n:'Tenda do rei',desc:'Abriga 10 e recebe as provisões das naus.'},
 tenda:{n:'Tendas',pr:'prontas',custo:{madeira:20},desc:'+4 de população.'},
 pesca:{n:'Pescaria',custo:{madeira:15},desc:'+0,55 de comida por segundo.',prod:{comida:.55}},
 fazenda:{n:'Fazenda',custo:{madeira:15},desc:'+0,8 de comida por segundo; metade no inverno.',prod:{comida:.8}},
 lenha:{n:'Lenhadores',pr:'prontos',custo:{madeira:10},desc:'+0,45 de madeira por segundo.',prod:{madeira:.45}},
 mina:{n:'Mina de cobre',custo:{madeira:25},desc:'+0,22 de bronze por segundo.',prod:{bronze:.22}},
 altar:{n:'Altar',pr:'pronto',custo:{madeira:25,bronze:10},desc:'+0,15 de glória por segundo.',prod:{gloria:.15}},
 quartel:{n:'Quartel',pr:'pronto',custo:{madeira:30},desc:'Treina hoplitas com bronze e um aqueu; o preço sobe com o exército.'}
};
// Recrutamento em fila: cada clique paga e põe mais um na fila.
// Aqueus: comida, um a cada AQ_T segundos, se houver lugar nas tendas. Hoplitas: bronze, preço que sobe com o exército.
const AQ_CUSTO=12,AQ_T=6;
// Preço do n-ésimo hoplita: 10, 11, 12, 13, 14 (+1), depois +2 até o 10º, +3 até o 15º, e assim por diante.
function custoHop(n){let c=10;for(let k=2;k<=n;k++)c+=Math.floor((k-1)/5)+1;return c;}
// Conta os hoplitas treinados que ainda estão vivos, os que estão no quartel e os pagos na fila.
const hopsPagos=f=>vivos(u=>u.f===f&&(u.comprado||u.job&&u.job.kind==='treinar')).length+(F[f].filaHop||0);
const proxPreco=p=>{let n=1;while(n<500&&custoHop(n)<p)n++;return custoHop(n+1);};
const precoHop=f=>NET==='c'&&f===S.jog&&F[f].precoRede?F[f].precoRede:custoHop(hopsPagos(f)+1);
function recrutar(f){const c=F[f];if(c.comida<AQ_CUSTO||pop(f)+c.filaAq>=cap(f))return false;c.comida-=AQ_CUSTO;c.filaAq++;return true;}
function desrecrutar(f){const c=F[f];if(c.filaAq<1)return false;c.filaAq--;c.comida+=AQ_CUSTO;if(!c.filaAq)c.tAq=0;return true;}
// Barricada: estacas cruzadas no meio de uma terra sua. Quem invade precisa derrubá-la antes de começar a tomar a terra,
// e as estacas ferem um pouco quem está golpeando.
const BARR={custo:{madeira:20},hp:40,fere:.08};
function erguerBarricada(r,f){if(r.dono!==f||r.barr||r.i===ILION||!pode(BARR.custo,f))return false;pagar(BARR.custo,f);r.barr={hp:BARR.hp};r.barrAtk=null;barrVisual(r);return true;}
function barrVisual(r){
 const n=r.barr?Math.max(1,Math.ceil(r.barr.hp/BARR.hp*5)):0;if(r.barrG&&r.barrG.userData.n===n)return;
 if(r.barrG){scene.remove(r.barrG);r.barrG=null;}if(!n)return;
 const g=new THREE.Group(),MW=mat(0x8a5a30),MP=mat(0xe6c48c),pl=PALI.find(p=>p.x===r.x&&p.z===r.z);g.userData.n=n;
 // No acampamento, fecha o portão da paliçada; nas outras terras, um arco virado para Troia.
 const a0=pl?Math.atan2(pl.gx-r.x,pl.gz-r.z):Math.atan2(TX-r.x,TZ-r.z);
 for(let k=0;k<n;k++){let a,x,z;if(pl){a=a0;const o=(k-(n-1)/2)*1.6,mx=(pl.gx+pl.ix)/2,mz=(pl.gz+pl.iz)/2;x=mx+Math.cos(a0)*o;z=mz-Math.sin(a0)*o;}else{a=a0+(k-(n-1)/2)*.5;x=r.x+Math.sin(a)*3.4;z=r.z+Math.cos(a)*3.4;}const s=new THREE.Group();
  const tr=new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,2.2,6),MW);tr.rotation.z=Math.PI/2;tr.position.y=.42;s.add(tr);
  for(let j=0;j<4;j++)for(const lado of[-1,1]){const e=new THREE.Mesh(new THREE.ConeGeometry(.07,1.5,5),j%2?MW:MP);e.position.set(-.8+j*.53,.42,0);e.rotation.x=lado*.85;e.translateY(.32);e.castShadow=true;s.add(e);}
  s.position.set(x,chao(x,z),z);s.rotation.y=a;s.scale.setScalar(pl?1.25:1.5);g.add(s);}
 // mastro com a bandeira do dono, atrás da barricada, para se ver de longe que a terra está fechada
 if(r.dono&&F[r.dono]){const x=pl?(pl.ix+r.x)/2:r.x+Math.sin(a0)*1.6,z=pl?(pl.iz+r.z)/2:r.z+Math.cos(a0)*1.6,y=chao(x,z);
  const ms=new THREE.Mesh(new THREE.CylinderGeometry(.06,.07,3.6,5),MW);ms.position.set(x,y+1.8,z);ms.castShadow=true;g.add(ms);
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(1.1,.7),mat(F[r.dono].cor,{side:THREE.DoubleSide}));fl.position.set(x+.56,y+3.2,z);g.add(fl);}
 r.barrG=g;scene.add(g);
}
function destreinar(f){const c=F[f];if(c.filaHop<1)return false;c.filaHop--;c.bronze+=custoHop(hopsPagos(f)+1);return true;}
const NOMES={comida:'comida',madeira:'madeira',bronze:'bronze',gloria:'glória'};
// ---------- Ícones: pintados em SVG, com contorno escuro e luz de cima, no tema da Idade do Bronze.
const ICO=(()=>{
 const C='stroke="#24170c" stroke-width="1.1" stroke-linejoin="round"';
 const grad=(id,a,b)=>`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
 const DEFS=[];const svg=(defs,body)=>{if(defs)DEFS.push(defs);return`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;};
 return{
  comida:svg(grad('gpa','#f3c983','#a9682a')+grad('gw','#f6dc8a','#c7912f'),
   `<path d="M17 3.5c-.2 3 .4 5 1.8 6.6M17 3.5c1.4.8 2.2 2 2.2 3.6M17 3.5c-1.4.8-2 2.1-1.8 3.6" stroke="#24170c" stroke-width="1" fill="url(#gw)"/><ellipse cx="11" cy="14.5" rx="9" ry="6" fill="url(#gpa)" ${C}/><path d="M6.5 12.5l2 3M10 11.2l2 3.6M13.6 11.4l2 3.4" stroke="#7a4518" stroke-width="1.2" stroke-linecap="round"/><path d="M5 11.5c3-2.4 9-2.4 12 0" stroke="#ffe5b0" stroke-width=".9" fill="none" opacity=".7"/>`),
  barr:svg(grad('gbx','#e8b878','#8a5526'),
   `<g ${C}><rect x="2" y="13.2" width="20" height="3.2" rx="1.4" fill="url(#gbx)"/><path d="M4.2 21.5L15.8 3.2l2.2 1.4L6.4 22.9z" fill="url(#gbx)"/><path d="M19.8 21.5L8.2 3.2 6 4.6l11.6 18.3z" fill="url(#gbx)"/><path d="M15.8 3.2l1.6-1.6.6 2.9M8.2 3.2L6.6 1.6 6 4.5" fill="#f6dfb2"/></g>`),
  madeira:svg(grad('gm','#d99a5a','#7a4a22'),
   `<g ${C}><rect x="2.5" y="13" width="15" height="5.6" rx="2.8" fill="url(#gm)"/><rect x="5" y="7.2" width="15" height="5.6" rx="2.8" fill="url(#gm)"/><ellipse cx="17.6" cy="15.8" rx="2.1" ry="2.8" fill="#f1d29c"/><ellipse cx="20.1" cy="10" rx="2.1" ry="2.8" fill="#f1d29c"/></g><circle cx="17.6" cy="15.8" r=".9" fill="none" stroke="#b07a3e" stroke-width=".7"/><circle cx="20.1" cy="10" r=".9" fill="none" stroke="#b07a3e" stroke-width=".7"/>`),
  bronze:svg(grad('gb','#f3c27a','#a2601f'),
   `<path d="M3 6c2.5 1 4 1 6 0h6c2 1 3.5 1 6 0-1 3-1 9 0 12-2.5-1-4-1-6 0H9c-2-1-3.5-1-6 0 1-3 1-9 0-12z" fill="url(#gb)" ${C}/><path d="M7 9.5h10" stroke="#ffe3ae" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>`),
  gloria:svg(grad('gl','#c9e08f','#5c8a35'),
   `<g fill="url(#gl)" ${C}><path d="M12 20c-5-1-8-5-7.6-11 1.2.5 1.9 1.4 2.1 2.6.3-1.6 1.1-2.8 2.4-3.4"/><path d="M12 20c5-1 8-5 7.6-11-1.2.5-1.9 1.4-2.1 2.6-.3-1.6-1.1-2.8-2.4-3.4"/></g><g fill="url(#gl)" ${C}><ellipse cx="5.2" cy="14" rx="1.3" ry="2.4" transform="rotate(-35 5.2 14)"/><ellipse cx="18.8" cy="14" rx="1.3" ry="2.4" transform="rotate(35 18.8 14)"/><ellipse cx="7.6" cy="17.6" rx="1.2" ry="2.2" transform="rotate(-60 7.6 17.6)"/><ellipse cx="16.4" cy="17.6" rx="1.2" ry="2.2" transform="rotate(60 16.4 17.6)"/></g><circle cx="12" cy="5" r="1.8" fill="#f0c75e" ${C}/>`),
  pop:svg(grad('gp','#f0c97a','#9b6a26')+grad('gc','#e05a46','#8e1d16'),
   `<path d="M5 14c0-5 3-8.5 7-8.5s7 3.5 7 8.5v4.5h-3.2v-4l-2-1.2v5.2h-3.6v-5.2l-2 1.2v4H5z" fill="url(#gp)" ${C}/><path d="M7.5 6.3C9 2.5 15 2.5 16.5 6.3 14 5 10 5 7.5 6.3z" fill="url(#gc)" ${C}/>`),
  tenda:svg(grad('gt','#f2e6c8','#b9a57c'),
   `<path d="M12 3 21 18H3z" fill="url(#gt)" ${C}/><path d="M12 3v15M3 18h18" stroke="#3d5fa8" stroke-width="1.6"/><path d="M10 18l2-5 2 5z" fill="#2a1d12"/><path d="M12 3v-1.5l3 .8-3 .8" fill="#c0392b" ${C}/>`),
  pesca:svg(grad('gf2','#bfe0ea','#4f7e92'),
   `<path d="M3 12c3.5-4 9.5-5 14-1.6L21 7v10l-4-3.4C12.5 17 6.5 16 3 12z" fill="url(#gf2)" ${C}/><circle cx="7" cy="11.2" r="1" fill="#24170c"/><path d="M10.5 9.5c.8 1.6.8 3.4 0 5" stroke="#2c5566" stroke-width="1" fill="none"/>`),
  fazenda:svg(grad('gw2','#f6dc8a','#c7912f'),
   `<path d="M12 22V9" ${C}/><g fill="url(#gw2)" ${C}><ellipse cx="12" cy="5" rx="1.6" ry="3"/><ellipse cx="9.4" cy="9" rx="1.5" ry="2.8" transform="rotate(-30 9.4 9)"/><ellipse cx="14.6" cy="9" rx="1.5" ry="2.8" transform="rotate(30 14.6 9)"/><ellipse cx="9.4" cy="13.6" rx="1.5" ry="2.8" transform="rotate(-30 9.4 13.6)"/><ellipse cx="14.6" cy="13.6" rx="1.5" ry="2.8" transform="rotate(30 14.6 13.6)"/></g>`),
  lenha:svg(grad('ga','#e3e7ea','#7d868c')+grad('gh','#c9874a','#6b3f1c'),
   `<path d="M5 21 15.5 6" stroke="#24170c" stroke-width="3.4" stroke-linecap="round"/><path d="M5 21 15.5 6" stroke="url(#gh)" stroke-width="2" stroke-linecap="round"/><path d="M13 4.5c2.5-2 6.5-1.5 8 1.5-2.8-.5-4.5.4-5.6 2.5z" fill="url(#ga)" ${C}/>`),
  mina:svg(grad('gb2','#f3c27a','#a2601f')+grad('gh2','#c9874a','#6b3f1c')+grad('ga2','#d6dadd','#6d757b'),
   `<path d="M4 20 15 9" stroke="#24170c" stroke-width="3.2" stroke-linecap="round"/><path d="M4 20 15 9" stroke="url(#gh2)" stroke-width="1.8" stroke-linecap="round"/><path d="M9.5 4.5c4-1.5 8.5.5 10 4.5-1.8-1.6-3.5-2.1-5.5-2-.5-1.3-2.3-2.3-4.5-2.5z" fill="url(#ga2)" ${C}/><path d="M13 19c1.5.6 2.5.6 3.5 0h3c1 .6 2 .6 3 0-.4 1.5-.4 2.5 0 4-1-.6-2-.6-3 0h-3c-1-.6-2-.6-3.5 0 .5-1.5.5-2.5 0-4z" fill="url(#gb2)" ${C}/>`),
  altar:svg(grad('gs','#f1e8d4','#b9ab8c')+grad('gfo','#ffe08a','#e8561f'),
   `<path d="M12 2.5c3 2.5 3.6 5.5 1.6 8.5.2-1.6-.6-2.8-1.6-3.4-.4 1.4-1.6 2-1.6 3.4-1.8-2.4-.9-5.6 1.6-8.5z" fill="url(#gfo)" ${C}/><rect x="5" y="11.5" width="14" height="3" rx=".6" fill="url(#gs)" ${C}/><rect x="7" y="14.5" width="10" height="5" fill="url(#gs)" ${C}/><rect x="4.5" y="19.5" width="15" height="2.2" rx=".5" fill="url(#gs)" ${C}/>`),
  quartel:svg(grad('gsh','#e05a46','#8e1d16')+grad('gbr','#f3c27a','#a2601f'),
   `<path d="M4 3l16 18M20 3 4 21" stroke="#24170c" stroke-width="2.6"/><path d="M4 3l16 18M20 3 4 21" stroke="#9a6a3a" stroke-width="1.3"/><circle cx="12" cy="12.5" r="6" fill="url(#gsh)" ${C}/><circle cx="12" cy="12.5" r="6" fill="none" stroke="url(#gbr)" stroke-width="1.6"/><circle cx="12" cy="12.5" r="1.6" fill="url(#gbr)" ${C}/>`),
  guerra:svg(grad('gbr2','#f3c27a','#a2601f'),
   `<path d="M3 21 15 6M21 21 9 6" stroke="#24170c" stroke-width="2.8" stroke-linecap="round"/><path d="M3 21 15 6M21 21 9 6" stroke="#8a5a2a" stroke-width="1.4" stroke-linecap="round"/><path d="M15 6l2.5-3.5L17 7zM9 6 6.5 2.5 7 7z" fill="url(#gbr2)" ${C}/>`),
  paz:svg(grad('gpz','#c9e08f','#5c8a35'),
   `<path d="M3 20c4-1 8-5 10-10 1.5-3.5 4-5.5 8-6-1 4-3.5 6.5-7 8-5 2-8.5 5-11 8z" fill="url(#gpz)" ${C}/><path d="M6 17c2-.4 4-1.6 5.5-3.5M10 12.5c1.4-.2 2.6-1 3.5-2.3" stroke="#3d5a22" stroke-width=".9" fill="none"/>`),
  troca:svg(grad('gco','#ffe08a','#b8822a'),
   `<circle cx="9" cy="14" r="6" fill="url(#gco)" ${C}/><circle cx="15" cy="10" r="6" fill="url(#gco)" ${C}/><path d="M15 6.8v6.4M13 8.4h3.2a1.2 1.2 0 0 1 0 2.4h-2.4a1.2 1.2 0 0 0 0 2.4H17" stroke="#7a4f12" stroke-width="1" fill="none"/>`),
  terra:svg(grad('gfl','#e05a46','#8e1d16'),
   `<path d="M6 22V3" stroke="#24170c" stroke-width="2.2" stroke-linecap="round"/><path d="M6 22V3" stroke="#9a6a3a" stroke-width="1" stroke-linecap="round"/><path d="M7 4c4-1.5 7 1.5 12 0v8c-5 1.5-8-1.5-12 0z" fill="url(#gfl)" ${C}/>`),
  explorar:svg(grad('gex','#f1e4c2','#b49a62'),
   `<circle cx="12" cy="12" r="8.5" fill="url(#gex)" ${C}/><path d="M12 4.8l2.2 7.2L12 19.2 9.8 12z" fill="#c0392b" ${C}/><circle cx="12" cy="12" r="1.2" fill="#24170c"/>`),
  inverno:svg('',`<g stroke="#24170c" stroke-width="2.8" stroke-linecap="round"><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/></g><g stroke="#dfeef6" stroke-width="1.4" stroke-linecap="round"><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M10 5l2 2 2-2M10 19l2-2 2 2"/></g>`),
  fome:svg(grad('gbo','#c9874a','#6b3f1c'),
   `<path d="M3 11h18c0 5-4 8.5-9 8.5S3 16 3 11z" fill="url(#gbo)" ${C}/><path d="M5 11c2-1.2 12-1.2 14 0" stroke="#3b2412" stroke-width="1" fill="none"/><path d="M9 7c-1-1.2-1-2.4 0-3.6M13 7c-1-1.2-1-2.4 0-3.6" stroke="#9aa3a8" stroke-width="1.1" fill="none" stroke-linecap="round"/>`),
  troia:svg(grad('gtr','#efe1bf','#b39c6c'),
   `<path d="M3 21V9l3-2 3 2v-3l3-2 3 2v3l3-2 3 2v12z" fill="url(#gtr)" ${C}/><path d="M10 21v-5a2 2 0 0 1 4 0v5z" fill="#3a2716"/><path d="M12 4V1.5l3 .9-3 .9" fill="#c0392b" ${C}/>`),
  deus:svg(grad('gow','#d9c39a','#7d6234'),
   `<path d="M5 9c0-4 3-6 7-6s7 2 7 6v5c0 4-3 7-7 7s-7-3-7-7z" fill="url(#gow)" ${C}/><circle cx="9" cy="10" r="2.4" fill="#f6e7b0" ${C}/><circle cx="15" cy="10" r="2.4" fill="#f6e7b0" ${C}/><circle cx="9" cy="10" r=".9" fill="#24170c"/><circle cx="15" cy="10" r=".9" fill="#24170c"/><path d="M11 13.5l1 1.5 1-1.5z" fill="#c98a2a"/>`),
  get _defs(){return DEFS.join('');},
  heroi:svg(grad('ghe','#f3c27a','#a2601f')+grad('gcr','#e05a46','#8e1d16'),
   `<path d="M6 12c0-4.5 2.5-7.5 6-7.5s6 3 6 7.5v8h-3v-5h-6v5H6z" fill="url(#ghe)" ${C}/><path d="M9 11h6" stroke="#24170c" stroke-width="1.4"/><path d="M12 4.5c-1-2 3-3.5 6-2-2 .2-3.5 1-4 2.5z" fill="url(#gcr)" ${C}/>`)
 };
})();
{const f=document.createElementNS('http://www.w3.org/2000/svg','svg');f.setAttribute('width','0');f.setAttribute('height','0');f.setAttribute('aria-hidden','true');f.style.position='absolute';f.innerHTML='<defs>'+ICO._defs+'</defs>';document.body.prepend(f);}
// Ícone de cada construção.
const ICO_ED={rei:'tenda',tenda:'tenda',pesca:'pesca',fazenda:'fazenda',lenha:'lenha',mina:'mina',altar:'altar',quartel:'quartel'};
// Escolhe o ícone de um evento pelo que ele conta.
function icoEvento(t,c){
 const T=t.toLowerCase();
 if(/inverno|chuva|frio/.test(T))return'inverno';
 if(/fome|morreu de fome/.test(T))return'fome';
 if(/declara guerra|guerra a|ataca|tomam |tomando|para tomar|segue para|marcham para|toma |caiu|morre|saqueiam|saem de ílion|feridos?/.test(T))return'guerra';
 if(/troianos|troia /.test(T))return'troia';
 if(/paz|aliança|jura lutar/.test(T))return'paz';
 if(/troca|acordo|presente|vende|carregadores|compra/.test(T))return'troca';
 if(/ocupa|agora é sua|é sua/.test(T))return'terra';
 if(/explorad|explorar|pegadas|revela/.test(T))return'explorar';
 if(/atena|apolo|zeus|deuses|peste/.test(T))return'deus';
 if(/pronta|pronto|construíd|ergu/.test(T))return'quartel';
 if(/desembarca|aquiles|heitor|ájax|odisseu|menelau|agamêmnon/.test(T))return'heroi';
 return c==='t'?'guerra':c==='g'?'terra':'explorar';
}

// Barra de recursos com os ícones novos.
document.querySelectorAll('#hud .res, .res').forEach((el,i)=>{const k=['comida','madeira','bronze','gloria','pop'][i];const sv=el.querySelector('svg');if(k&&sv)sv.outerHTML=ICO[k];});

const pode=(c,f)=>Object.entries(c||{}).every(([k,v])=>F[f||S.jog][k]>=v);
const pagar=(c,f)=>{for(const k in c)F[f||S.jog][k]-=c[k];};
const txtCusto=c=>Object.entries(c||{}).map(([k,v])=>'<span class="cu">'+ICO[k]+v+'</span>').join(' ');
const donos=f=>REG.filter(r=>r.dono===(f||S.jog));
const custoOcupar=f=>Math.round((20+10*(donos(f).length-1))*(DUELO&&f==='ita'?.6:1));// no duelo não há comércio: a vantagem de Ítaca é ocupar barato
// Divisa: a terra toca uma terra sua. Para quem está aliado com você, as terras de um contam como passagem para o outro.
const adjDe=(ri,f)=>{f=f||S.jog;const al=f===S.jog?(d=>d&&d!=='t'&&d!==S.jog&&F[d].estado==='alianca'):(d=>d===S.jog&&F[f].estado==='alianca');return[...ADJ[ri]].some(a=>REG[a].dono===f||al(REG[a].dono));};
// Terras livres que você pode ocupar agora.
const livresPerto=()=>REG.filter(r=>!r.dono&&r.i!==ILION&&r.ocupar<0&&adjDe(r.i));
const ociosos=f=>vivos(u=>u.f===(f||S.jog)&&u.tipo==='aqueu'&&!u.job);
const pop=f=>vivos(u=>u.f===(f||S.jog)&&(u.tipo==='aqueu'||u.tipo==='hoplita')&&!(u.job&&u.job.kind==='levar')).length;
const cap=f=>10+REG.reduce((n,r)=>n+(r.dono===(f||S.jog)?r.ed.filter(b=>b.t==='tenda'&&b.pronto).length*4:0),0);
const temQuartel=f=>REG.some(r=>r.dono===(f||S.jog)&&r.ed.some(b=>b.t==='quartel'));
const quartelPronto=f=>REG.filter(r=>r.dono===(f||S.jog)).flatMap(r=>r.ed).find(b=>b.t==='quartel'&&b.pronto);
const ESTACOES=['Primavera','Verão','Outono','Inverno'],DUR=45;
const inverno=()=>S.est===3;

function construir(r,slot,tipo,pronto){
 const g=predio(tipo,slot.x,slot.z,r.dono),b={t:tipo,slot,r,g,prog:pronto?1:0,pronto:!!pronto,trab:null};slot.b=b;r.ed.push(b);if(!pronto){g.scale.set(1,.05,1);}return b;
}
function posicionarExercito(f,ri,ja){
 const r=REG[ri];F[f].exReg=ri;const ex=exercito(f).filter(u=>!u.solto);if(!ex.length)return;
 const ox=f===S.jog?1.5:-1.5,pl=PALI.find(p=>p.x===r.x&&p.z===r.z),cx=pl?lerp(r.x,pl.ix,.62):r.x+ox,cz=pl?lerp(r.z,pl.iz,.62):r.z+1.5;
 // Fileiras de quatro viradas para onde marcham, com o herói à frente. Todos no passo do mais lento.
 let mx=0,mz=0;for(const u of ex){mx+=u.x/ex.length;mz+=u.z/ex.length;}
 let dir=pl?Math.atan2(pl.gx-r.x,pl.gz-r.z):Math.hypot(cx-mx,cz-mz)>6&&!ja?Math.atan2(cx-mx,cz-mz):F[f].dirEx;if(dir===undefined){dir=Math.atan2(-cx*.4+TX*.4,8);}F[f].dirEx=dir;formar(ex,cx,cz,dir,ri,ja);
}
function formar(ex,cx,cz,dir,ri,ja){ex.sort((a,b)=>heroi(b)-heroi(a));const so=ex.length===1;
 const fx=Math.sin(dir),fz=Math.cos(dir),temH=heroi(ex[0]),ritmo=Math.min(...ex.map(u=>u.vel)),n=ex.length-(temH?1:0);
 ex.forEach((u,k)=>{let a=0,b=so?0:1.9;if(!so&&(!temH||k)){const i=k-(temH?1:0),fila=i/4|0,naFila=Math.min(4,n-fila*4);a=(i%4-(naFila-1)/2)*1.65;b=-fila*1.75;}
  let x=cx+fx*b-fz*a+(hash(k,ri)-.5)*.25,z=cz+fz*b+fx*a+(hash(ri,k)-.5)*.25;
  emVolta(x,z,(o,R)=>{const dx=x-o.x,dz=z-o.z,d=Math.hypot(dx,dz)||.01;if(d<R+.5){x=o.x+dx/d*(R+.5);z=o.z+dz/d*(R+.5);}});
  u.posto={x,z,dir};u.ritmo=ritmo;if(ja){u.x=x;u.z=z;u.face=dir;}});
}

// ---------- Estado inicial: cada povo com a tenda do rei, o herói, aqueus e hoplitas.
function iniciar(){
 S.jog=S.jog||'ita';EU=S.jog;HUM=DUELO?GREGOS.slice():[S.jog];
 for(const f of GREGOS){
  const c=F[f],r=REG[c.camp];
  Object.assign(c,{comida:60,madeira:40,bronze:15+(f==='mic'?40:0),gloria:0,rate:{},cresc:0,filaAq:0,tAq:0,filaHop:0,fome:0,exReg:c.camp,rel:REL0[S.jog][f]||0,estado:'paz',acordo:false,recolhido:0,aiT:rnd()*3,carT:4+rnd()*4});
  if(S.jog==='mic'&&f!=='mic')c.rel-=15;
  r.dono=f;c.rei=r.slot[0];construir(r,c.rei,'rei',true);
  for(let k=0;k<5;k++)unidade('aqueu',c.rei.x+2+rnd()*2,c.rei.z+2+rnd()*2,{f});
  unidade(F[f].heroi,r.x,r.z+1);
  for(let k=0;k<(f==='ita'?1:2);k++)unidade('hoplita',r.x+(k-1)*1.1,r.z+2.4,{f});
  posicionarExercito(f,c.camp,true);
  r.explorado=true;
 }
 cada(()=>{for(const f of GREGOS)REG[F[f].camp].explorado=true;for(const a of ADJ[F[S.jog].camp])REG[a].explorado=true;REG[ILION].explorado=true;});
 for(const r of REG){if(!r.tro)continue;
  const n=Math.ceil(r.tro*1.5)+(r.heitor?1:0);for(let k=0;k<n;k++){const a=k*2.4,d=k?1.6*Math.sqrt(k):0,x=r.x+Math.cos(a)*d,z=r.z+Math.sin(a)*d;
   const u=unidade(r.heitor&&k===0?'heitor':'troiano',x,z,{casa:r.i});u.posto={x,z};if(r.i===PORTAO&&u.tipo==='troiano'){vida(u,6);u.atk=1.2;}}}
 const c=F[S.jog];cam.tx=cam.x=REG[c.camp].x+4;cam.tz=cam.z=REG[c.camp].z+6;
 recolor();
}

// ---------- Interface
const LBL=REG.map(r=>{const d=document.createElement('div');d.className='lbl';d.innerHTML='<b></b><s class="barr" hidden></s><i></i>';$('#labels').append(d);return d;});
const armyTag=document.createElement('div');armyTag.className='army';$('#labels').append(armyTag);
function log(t,c,o){o=o||{};if(DEST){EVENTOS.push(['l',t,c||'',o.r,o.ico]);return;}const d=document.createElement('div');d.className='ev '+(c||'');const ic=o.ico||icoEvento(t,c);
 d.innerHTML='<span class="evi">'+(ICO[ic]||ICO.explorar)+'</span><span class="evt">'+t+'</span>';
 let lugar=o.r!==undefined?REG[o.r]:null;if(!lugar){const m=REG.find(r=>r.explorado&&t.includes(r.nome));if(m)lugar=m;}
 if(lugar){d.classList.add('ir');d.title='Ir até '+lugar.nome;d.addEventListener('click',()=>{cam.tx=lugar.x;cam.tz=lugar.z+4;});}
 const L=$('#log');L.prepend(d);while(L.children.length>6)L.lastChild.remove();
 setTimeout(()=>{d.style.opacity='0';setTimeout(()=>d.remove(),1000);},14000);}
let banT=0;function banner(t){if(DEST){EVENTOS.push(['b',t]);return;}const b=$('#banner');b.textContent=t;b.classList.add('on');banT=3.2;}
const J=()=>F[S.jog];
function objetivo(){
 const p=$('#goal-p');if(!S.jog){p.textContent='';return;}
 const c=J(),g=donos().length,ex=exercito(S.jog).length,camp=REG[c.camp].nome;
 let t;
 if(S.fim)t=DUELO?'O duelo acabou.':'Fim da demonstração.';
 else if(g<2)t='1. Ocupe uma terra vizinha do acampamento: a lagoa ou o campo dão comida, o bosque dá madeira, a colina dá cobre. Clique nela e em Ocupar.';
 else if(!REG.some(r=>r.dono===S.jog&&r.ed.some(b=>b.t==='pesca'||b.t==='fazenda')))t='2. Construa uma Pescaria na lagoa ou uma Fazenda no campo: seu povo precisa de comida.';
 else if(!REG.some(r=>r.dono===S.jog&&r.ed.some(b=>b.t==='lenha')))t='3. Ocupe o bosque e construa Lenhadores: é deles que vem a madeira.';
 else if(!DUELO&&!GREGOS.some(f=>f!==S.jog&&F[f].acordo))t='4. Clique num rei na lista à esquerda. Você tem muito de '+NOMES[c.fartura]+' e pouco de '+NOMES[c.falta]+': troque e faça um acordo de comércio.';
 else if(!temQuartel())t=(DUELO?'4':'5')+'. Construa um Quartel e treine hoplitas com bronze.';
 else t='Enfraqueça Troia e tome as Portas Ceias. As '+terrasTroia()+' terras dela dão +'+Math.round(apoioPortao()*100)+'% de defesa ao portão. Guarde as suas: Troia toma as que ficarem sem defesa.';
 if(DUELO&&temQuartel()&&!S.fim)t=(tregua()?'Arme-se: a trégua acaba no ano 2. ':'')+'Vença '+F[DUELO.ele].n+': tome o acampamento de '+HER[F[DUELO.ele].heroi].n+' ou as Portas Ceias. No fim do ano 10, vence quem tiver mais glória (você '+Math.floor(c.gloria)+', rival '+Math.floor(F[DUELO.ele].gloria)+').';
 const pd=REG.find(r=>r.dono===S.jog&&r.toma);if(pd&&!S.fim)t='Defenda '+pd.nome+'! Ponha o mouse sobre ela e aperte E para mandar tropas.';
 if(!S.fim&&!DUELO&&g>=1&&!livresPerto().length&&REG.some(r=>!r.dono&&r.i!==ILION))t='Você está cercado: não há terra livre na sua divisa. Saídas: faça aliança com um rei vizinho (as terras dele viram passagem para você), tome terras de Troia com o exército, ou explore além das terras dos outros.';
 p.textContent=t+' Ano '+S.ano+' de 10.';
}
let painelSujo=true,painelHTML='';
const relTxt=v=>v<=-50?'Hostil':v<-15?'Frio':v<25?'Neutro':v<60?'Amigo':'Leal';
const estTxt=c=>DUELO?(tregua()?'Trégua até o ano 2':'Em guerra'):c.estado==='guerra'?'Em guerra':c.estado==='alianca'?'Aliado':c.acordo?'Comércio':'Paz';
function painelRei(f){
 const c=F[f],h=f==='t'?{n:'Príamo'}:HER[c.heroi],jg=J(),h2=[];
 h2.push('<div class="rei-top">'+(h.av?'<img src="assets/identidade/avatar-'+h.av+'.webp" alt="">':'<span class="sem"></span>')+'<div><h2>'+h.n+'</h2><div class="kind">'+(f==='t'?'Rei de Troia':'Rei de '+c.n)+'</div></div></div>');
 if(DUELO&&f!=='t'){h2.push('<p>'+c.desc+'</p><div class="state">É o seu rival neste duelo. '+(tregua()?'No primeiro ano há trégua entre vocês. Depois, tome':'Tome')+' o acampamento de '+HER[c.heroi].n+' com três guerreiros ou mais, sem defensor por perto, e você vence.</div><p class="small">Glória: '+Math.floor(c.gloria)+'. Terras: '+donos(f).length+'.</p>');return h2.join('');}
 if(f==='t'){h2.push('<p>Príamo não manda arautos. Troia está em guerra com todos os gregos e manda colunas para tomar as terras na divisa dela.</p><div class="state">Terras: '+terrasTroia()+'. Cada uma ajuda a sustentar as Portas Ceias: hoje, +'+Math.round(apoioPortao()*100)+'% de defesa.</div>');return h2.join('');}
 h2.push('<p>'+c.desc+'</p>');
 h2.push('<div class="state"><div class="relbar"><i style="width:'+((c.rel+100)/2)+'%;background:'+(c.rel<-15?'#e8584a':c.rel<25?'#c9b27a':'#7fd07a')+'"></i></div>'+relTxt(c.rel)+' com você ('+Math.round(c.rel)+') · '+estTxt(c)+(c.recolhido>0?' · <b>recolhido às tendas</b>':'')+'</div>');
 h2.push('<p class="small">Tem fartura de <b>'+NOMES[c.fartura]+'</b> ('+Math.floor(c[c.fartura])+') e falta de <b>'+NOMES[c.falta]+'</b>. Glória: '+Math.floor(c.gloria)+'. Terras: '+donos(f).length+'. Exército: '+exercito(f).length+'.</p>');
 const ac=[],k=c.falta,rec=Math.round(25*(S.jog==='ita'?1.5:1));
 if(c.estado==='guerra'){
  ac.push('<button data-a="paz" data-f="'+f+'" '+(jg.bronze>=30?'':'disabled')+'>Propor a paz<small>oferecer 30 de bronze</small></button>');
 }else{
  ac.push('<button data-a="presente" data-f="'+f+'" '+(jg[k]>=20?'':'disabled')+'>Mandar um presente<small>20 de '+NOMES[k]+' · a amizade sobe</small></button>');
  ac.push('<button data-a="troca" data-f="'+f+'" '+(jg[k]>=20&&c[c.fartura]>=rec&&c.rel>=-10?'':'disabled')+'>Trocar<small>dar 20 de '+NOMES[k]+', receber '+rec+' de '+NOMES[c.fartura]+(c.rel<-10?' · ele não quer negociar':'')+'</small></button>');
  if(!c.acordo)ac.push('<button data-a="acordo" data-f="'+f+'" '+(c.rel>=25?'':'disabled')+'>Acordo de comércio<small>'+(c.rel>=25?'carregadores levam '+NOMES[c.fartura]+' para você e '+NOMES[jg.fartura]+' para ele':'precisa de amizade 25')+'</small></button>');
  else ac.push('<button class="sec" data-a="fimacordo" data-f="'+f+'">Encerrar o acordo<small>a amizade cai um pouco</small></button>');
  if(c.estado!=='alianca')ac.push('<button data-a="alianca" data-f="'+f+'" '+(c.rel>=60?'':'disabled')+'>Aliança<small>'+(c.rel>=60?'o exército dele vai com o seu contra Troia':'precisa de amizade 60')+'</small></button>');
  const conf=S.confGuerra&&S.confGuerra.f===f&&performance.now()-S.confGuerra.t<5000;
  ac.push('<button class="sec perigo" data-a="guerra" data-f="'+f+'">'+(conf?'Confirmar a guerra?<small>clique de novo para declarar</small>':'Declarar guerra<small>os outros reis também não vão gostar</small>')+'</button>');
 }
 h2.push('<div class="acts">'+ac.join('')+'</div>');
 return h2.join('');
}
function painel(){if(DEST)return;
 const el=$('#panel');let html;
 if(!S.rei&&!REG[S.sel]){el.hidden=true;painelHTML='';return;}el.hidden=false;
 if(S.rei){html=painelRei(S.rei);}
 else{const r=REG[S.sel];
 if(!r){html='<h2>A Tróade</h2><div class="kind">Clique num território</div><p>Cada cor é um povo. Os reis à esquerda são seus vizinhos: troque, faça acordos ou guerra. Vermelho é Troia.</p><div class="state"><strong>De onde vem cada coisa</strong><br>Comida: Pescaria (praia, rio, lagoa) e Fazenda (campo fértil)<br>Madeira: Lenhadores (acampamento, bosque, montanha)<br>Bronze: Mina de cobre (colina de pedras verdes, montanha)<br>Glória: Altar (santuário) e terras tomadas de Troia</div><p>O inverno chega a cada '+(DUR*3)+' segundos e traz colunas de Ílion.</p>';}
 else{
 const tp=TIPO[r.tipo],h=[],dono=r.dono&&r.dono!=='t'&&r.dono!==S.jog?F[r.dono]:null;
 h.push('<h2>'+(r.explorado?r.nome:'Terra desconhecida')+'</h2><div class="kind">'+(r.explorado?tp.n+(r.camp?' · dá comida e madeira':PRODUZ[r.tipo]?' · dá '+PRODUZ[r.tipo]:''):'Névoa')+'</div>');
 if(r.explorado)h.push('<p>'+r.desc+'</p>');
 const tro=vivos(u=>u.f==='t'&&u.casa===r.i).length,aqui=exercito(S.jog).filter(u=>Math.hypot(u.x-r.x,u.z-r.z)<10).length;
 if(!r.explorado){
  h.push('<div class="state">Ninguém sabe o que há lá.</div>');
  const viz=[...ADJ[r.i]].some(a=>REG[a].explorado);
  if(r.batedor)h.push('<div class="state">Um aqueu está a caminho.</div>');
  else h.push('<div class="acts"><button data-a="explorar" '+(viz&&ociosos().length?'':'disabled')+'>Explorar<small>'+(viz?(ociosos().length?'manda um aqueu sem trabalho':'nenhum aqueu sem trabalho'):'fica longe do que você conhece')+'</small></button></div>');
 }else if(r.i===ILION){
  h.push('<div class="state">As muralhas de Ílion não caem pela força. Talvez um presente as abra.</div>');
 }else if(r.dono==='t'){
  h.push('<div class="state">Guardado por '+tro+' troiano'+(tro===1?'':'s')+(r.i===PORTAO&&vivos(u=>u.tipo==='heitor').length?', Heitor entre eles':'')+'. Derrote todos e fique na terra até tomá-la.'+(r.i===PORTAO?' <b>As '+terrasTroia()+' terras de Troia dão +'+Math.round(apoioPortao()*100)+'% de defesa ao portão:</b> tome terras dela para enfraquecê-lo.':'')+'</div>');
  h.push('<div class="acts"><button data-a="mover">Atacar com o exército<small>'+exercito(S.jog).length+' guerreiros'+(GREGOS.some(f=>F[f].estado==='alianca')?' e os aliados':'')+'; botão direito também serve</small></button></div>');
 }else if(dono){
  h.push('<div class="state" style="border-left:4px solid #'+dono.cor.toString(16).padStart(6,'0')+'">Terra de '+dono.n+' · '+estTxt(dono)+'.'+(r.ed.length?' '+r.ed.map(b=>ED[b.t].n).join(', ')+'.':'')+'</div>');
  if(!r.camp&&dono.estado!=='guerra'){const p=precoTerra(r),k=dono.falta,ok=J()[k]>=p,aceita=dono.rel>=0,viz=adjDe(r.i);
   h.push('<div class="acts"><button data-a="comprar" data-f="'+r.dono+'" '+(ok&&aceita&&viz?'':'disabled')+'>Comprar esta terra<small>'+(!viz?'só terras na sua divisa':!aceita?HER[dono.heroi].n+' não vende a quem não é amigo':p+' de '+NOMES[k]+' · é do que '+dono.n+' precisa')+'</small></button></div>');}
  h.push('<div class="acts">'+(DUELO?'':'<button class="sec" data-a="verrei" data-f="'+r.dono+'">Falar com '+HER[dono.heroi].n+'</button>')+(dono.estado==='guerra'&&!tregua()&&(!r.camp||DUELO)?'<button data-a="mover">Atacar<small>fique lá sem guardas dele para tomar</small></button>':'')+'</div>');
 }else if(r.dono!==S.jog){
  if(r.ocupar>=0)h.push('<div class="state">'+(r.ocupante===S.jog?'Ocupando…':F[r.ocupante].n+' está ocupando…')+' <div class="prog"><i style="width:'+(r.ocupar*100|0)+'%"></i></div></div>');
  else{const c=custoOcupar(),ok=adjDe(r.i);h.push('<div class="state">Terra livre.</div><div class="acts"><button data-a="ocupar" '+(ok&&J().comida>=c?'':'disabled')+'>Ocupar<small>'+(ok?c+' de comida':'precisa fazer divisa com uma terra sua ou de um aliado')+'</small></button>'+'</div>');}
 }else{
  const lv=r.slot.filter(s=>!s.b).length;
  h.push('<div class="state">Sua terra. '+lv+' lugar'+(lv===1?'':'es')+' livre'+(lv===1?'':'s')+'.</div>');
  if(!r.barr)h.push('<div class="acts"><button data-a="barricada" '+(pode(BARR.custo)?'':'disabled')+' title="Quem invadir precisa derrubar as estacas antes de tomar a terra, e se fere um pouco.">Erguer barricada<small>'+txtCusto(BARR.custo)+' · segura invasores e fere um pouco</small></button></div>');
  r.slot.forEach((s,k)=>{
   if(s.b){const b=s.b,e=ED[b.t];let st=b.pronto?(e.prod?(b.trab&&b.trab.noPosto?'Trabalhando.':'Esperando um aqueu.'):e.desc):'Construindo…';
    h.push('<div class="slot"><strong class="ttl">'+ICO[ICO_ED[b.t]]+(b.t==='rei'?'Tenda de '+HER[J().heroi].n:e.n)+'</strong><small>'+st+'</small>'+(b.pronto?'':'<div class="prog"><i style="width:'+(b.prog*100|0)+'%"></i></div>'));
    if(b.t==='rei'){const c=J(),cheio=pop()+c.filaAq>=cap(),ok=c.comida>=AQ_CUSTO&&!cheio;
     h.push('<div class="acts"><button data-a="recrutar" '+(ok?'':'disabled')+'>Recrutar aqueu<small>'+(cheio?'sem lugar nas tendas: construa Tendas':'<span class="cu">'+ICO.comida+AQ_CUSTO+'</span> · um a cada '+AQ_T+' s')+'</small></button>'+(c.filaAq?'<button class="sec menos" data-a="desrecrutar" title="Tirar um da fila e receber a comida de volta">−1</button>':'')+'</div>'+(c.filaAq?'<div class="fila">'+ICO.pop+' Na fila: <b>'+c.filaAq+'</b>'+(pop()>=cap()?' · esperando lugar nas tendas':'<div class="prog"><i style="width:'+(c.tAq/AQ_T*100|0)+'%"></i></div>')+'</div>':''));}
    if(b.t==='quartel'&&b.pronto){const c=J(),p=precoHop(S.jog),ok=c.bronze>=p,tr=vivos(u=>u.f===S.jog&&u.job&&u.job.kind==='treinar').length;
     h.push('<div class="acts"><button data-a="treinar" '+(ok?'':'disabled')+'>Treinar hoplita<small><span class="cu">'+ICO.bronze+p+'</span> · o próximo custa '+proxPreco(p)+'</small></button>'+(c.filaHop?'<button class="sec menos" data-a="destreinar" title="Tirar um da fila e receber o bronze de volta">−1</button>':'')+'</div>'+(c.filaHop||tr?'<div class="fila">'+ICO.quartel+' Na fila: <b>'+c.filaHop+'</b>'+(tr?' · '+tr+' treinando':'')+(c.filaHop&&!ociosos().length?' · esperando um aqueu sem trabalho':'')+'</div>':''));}
    h.push('</div>');}
   else{const ops=edsDe(r).filter(t=>t!=='quartel'||!temQuartel());
    h.push('<div class="slot"><small>Lugar vazio</small><div class="acts">'+ops.map(t=>'<button data-a="construir" data-t="'+t+'" data-s="'+k+'" '+(pode(ED[t].custo)?'':'disabled')+' title="'+ED[t].desc+'" class="ed">'+ICO[ICO_ED[t]]+'<span><b>'+ED[t].n+'</b><small>'+txtCusto(ED[t].custo)+'</small></span></button>').join('')+'</div></div>');}
  });
 }
 if(r.explorado&&r.i!==ILION){const T=r.toma,bl=(T?'<div class="state">'+(r.dono===S.jog?'<b>Você está perdendo esta terra.</b> ':'')+(T.f===S.jog?'Seu exército toma a terra':F[T.f].n+' toma a terra')+(T.parado?' (parado pela luta)':'')+'<div class="prog"><i style="width:'+(T.p*100|0)+'%;background:'+hexc(T.f)+'"></i></div></div>':'')+(r.barr?'<div class="state">Barricada'+(r.barrAtk?' <b>sendo derrubada'+(r.barrAtk!==S.jog?' por '+F[r.barrAtk].n:'')+'</b>':'')+'<div class="prog"><i style="width:'+(r.barr.hp/BARR.hp*100|0)+'%;background:#a8783e"></i></div></div>':'')+blocoTropa(r);h.splice(r.explorado?2:1,0,bl);}
 html=h.join('');}}
 html='<button type="button" class="fechar" data-a="fechar" aria-label="Fechar" title="Fechar (Esc)">✕</button>'+html;
 if(html!==painelHTML){painelHTML=html;el.innerHTML=html;}
}
function fecharPainel(){S.sel=-1;S.rei=null;recolor();painelSujo=true;painel();hudReis();}
addEventListener('keydown',e=>{if(e.key==='Escape'&&!S.cena){if(SELE.size||INSP)largarTropa();else fecharPainel();}});
function treinar(f){if(!quartelPronto(f))return false;const p=precoHop(f);if(F[f].bronze<p)return false;F[f].bronze-=p;F[f].filaHop++;return true;}
function ocupar(r,f){const c=custoOcupar(f);if(F[f].comida<c||r.ocupar>=0||r.dono)return false;F[f].comida-=c;r.ocupar=0;r.ocupante=f;return true;}
// Preço de uma terra: caro de propósito, mais caro com construções e se o dono tem poucas terras.
function precoTerra(r){const d=F[r.dono],n=REG.filter(q=>q.dono===r.dono).length;return Math.round((70+r.ed.length*35)*(n<=3?1.6:1)*(d.rel>=40?.85:1)/5)*5;}
function amizade(f,v){const c=F[f];c.rel=clamp(c.rel+v,-100,100);painelSujo=true;}
$('#panel').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;SOM.tocar('clique');acaoPainel(b.dataset,REG[S.sel]);
});
function acaoPainel(d0,r){const a=d0.a,f=d0.f,c=f&&F[f],jg=J();
 if(NET==='c'&&['explorar','ocupar','construir','treinar','recrutar','desrecrutar','destreinar','barricada'].includes(a)){mandar({c:'pn',a,r:r.i,t:d0.t,s:+d0.s});return;}
 if(a==='fechar'){fecharPainel();return;}
 if(a==='explorar'){const u=ociosos().sort((p,q)=>Math.hypot(p.x-r.x,p.z-r.z)-Math.hypot(q.x-r.x,q.z-r.z))[0];if(!u)return;u.job={kind:'explorar',r:r.i};r.batedor=true;SOM.voz(u,'explorar');log('Um aqueu sai para explorar.','o');}
 else if(a==='ocupar'){if(ocupar(r,S.jog))for(const g of GREGOS)if(g!==S.jog&&adjDe(r.i,g)){amizade(g,-4);}}
 else if(a==='poe')colocar(r.i,1);else if(a==='tira')retirar(r.i,1);else if(a==='poetodos')colocar(r.i,999);
 else if(a==='mover')ordemExercito(r.i);
 else if(a==='comprar'){const d=F[f],p=precoTerra(r),k=d.falta;if(jg[k]<p||d.rel<0||r.camp)return;jg[k]-=p;d[k]+=p;r.dono=S.jog;r.explorado=true;amizade(f,-3);
  SOM.tocar('caixa',{vol:.55,dur:2});setTimeout(()=>SOM.tocar('acampamento',{vol:.3,dur:2.5}),500);
  log(HER[d.heroi].n+' vende '+r.nome+' por '+p+' de '+NOMES[k]+'.','g');banner(r.nome+' é sua');recolor();}
 else if(a==='construir'){const t=d0.t,s=r.slot[+d0.s];if(!pode(ED[t].custo)||s.b)return;pagar(ED[t].custo);construir(r,s,t,false);}
 else if(a==='treinar'){if(treinar(S.jog))SOM.tocar('escudo',{vol:.45});}
 else if(a==='recrutar'){if(recrutar(S.jog))SOM.tocar('acampamento',{vol:.25,dur:1.5});}
 else if(a==='desrecrutar')desrecrutar(S.jog);
 else if(a==='destreinar')destreinar(S.jog);
 else if(a==='barricada'){if(erguerBarricada(r,S.jog)){SOM.tocar('caixa',{vol:.45,dur:1.5});log('Barricada erguida em '+r.nome+'.','g');}}
 else if(a==='verrei'){S.rei=f;S.sel=-1;recolor();}
 else if(a==='presente'){if(jg[c.falta]<20)return;SOM.tocar('caixa',{vol:.5,dur:2});jg[c.falta]-=20;c[c.falta]+=20;amizade(f,S.jog==='mic'?18:12);log(HER[c.heroi].n+' recebe o presente com gosto.','g');}
 else if(a==='troca'){const rec=Math.round(25*(S.jog==='ita'?1.5:1));if(jg[c.falta]<20||c[c.fartura]<rec)return;SOM.tocar('caixa',{vol:.5,dur:2});jg[c.falta]-=20;c[c.falta]+=20;c[c.fartura]-=rec;jg[c.fartura]+=rec;amizade(f,3);log('Troca feita com '+c.n+': +'+rec+' de '+NOMES[c.fartura]+'.','g');}
 else if(a==='acordo'){SOM.tocar('favor',{vol:.5,dur:3});c.acordo=true;c.carT=2;amizade(f,5);log('Acordo de comércio com '+c.n+'. Os carregadores já se preparam.','g');banner('Acordo com '+c.n);}
 else if(a==='fimacordo'){c.acordo=false;amizade(f,-10);log('Você encerra o comércio com '+c.n+'.','o');}
 else if(a==='alianca'){SOM.tocar('favor',{vol:.55,dur:3});SOM.tocar('acampamento',{vol:.25,dur:2.5});c.estado='alianca';amizade(f,5);log(HER[c.heroi].n+' jura lutar ao seu lado.','g');banner('Aliança com '+c.n);}
 else if(a==='guerra'){const conf=S.confGuerra&&S.confGuerra.f===f&&performance.now()-S.confGuerra.t<5000;if(!conf){S.confGuerra={f,t:performance.now()};painelSujo=true;painel();setTimeout(()=>{painelSujo=true;painel();},5100);return;}S.confGuerra=null;declararGuerra(f,true);}
 else if(a==='paz'){if(jg.bronze<30)return;SOM.tocar('favor',{vol:.5,dur:3});jg.bronze-=30;c.bronze+=30;if(c.rel>=-75){c.estado='paz';c.rel=Math.max(c.rel,-20);log(HER[c.heroi].n+' aceita a paz.','g');banner('Paz com '+c.n);posicionarExercito(f,c.camp,false);}else{amizade(f,10);log(HER[c.heroi].n+' fica com o bronze e recusa a paz.','t');}}
 painelSujo=true;painel();hudReis();
}
function declararGuerra(f,porVoce){
 const c=F[f];c.estado='guerra';c.acordo=false;c.rel=Math.min(c.rel-50,-50);
 if(porVoce){for(const g of GREGOS)if(g!==f&&g!==S.jog)amizade(g,-10);log('Você declara guerra a '+c.n+'. Os outros reis não gostam de gregos contra gregos.','t');}
 else log(HER[c.heroi].n+' declara guerra a você!','t');
 banner(c.n+' em guerra com '+J().n);recolor();SOM.tocar('corneta',{vol:.6,dur:5});
}
function ordemExercito(ri){
 if(ri===ILION){banner('As muralhas não caem pela força');return;}
 if(!REG[ri].explorado){banner('Explore essa terra antes');return;}
 {const ex=exercito(S.jog);if(ex.length)SOM.voz(porta(ex),REG[ri].dono&&hostis(S.jog,REG[ri].dono)?'atacar':'mover');}
 if(NET==='c'){mandar({c:'ex',r:ri});return;}
 for(const u of exercito(S.jog)){u.solto=u.defende=u.marcha=false;u.mira=null;}
 posicionarExercito(S.jog,ri,false);SOM.passos();log('O exército marcha para '+REG[ri].nome+'.','g');aliadosJuntos(ri);
}
document.querySelectorAll('#speed button').forEach(b=>b.addEventListener('click',()=>velocidade(+b.dataset.v)));
function velocidade(v){if(DUELO)v=1;S.vel=v;document.querySelectorAll('#speed button').forEach(x=>x.classList.toggle('on',+x.dataset.v===v));}
$('#som').addEventListener('click',()=>SOM.alternar());
{const b=$('#graf');if(b){b.textContent=LEVE?'Gráficos: leves':'Gráficos: bonitos';b.title=LEVE?'Modo leve, para PC sem placa de vídeo. Clique para o modo bonito (sombras e relevo).':'Modo bonito. Clique para o modo leve, se o jogo estiver travando.';
 b.addEventListener('click',()=>{if(S.jogando&&!DUELO&&!confirm('Trocar os gráficos recarrega a página e a partida recomeça. Trocar?'))return;if(DUELO&&S.jogando){alert('No duelo, troque os gráficos antes de começar a partida.');return;}
  try{localStorage.setItem(GRAF_KEY,LEVE?'bonito':'leve');}catch(e){}location.reload();});}}
$('#atena').addEventListener('click',()=>pedirAtena());
function pedirAtena(){if(NET==='c'){mandar({c:'at'});return;}const jg=J();if(jg.gloria<40||S.atena>0)return;jg.gloria-=40;S.atena=DUR;SOM.tocar('deus-atena',{vol:.6});banner('Atena luta ao seu lado');log('Bênção de Atena: seu exército fere 50% mais por uma estação.','o');}

// Lista dos reis à esquerda.
const REIS=$('#reis');
// Placar: todos os reis em ordem de glória, você incluído; Troia fica por último, sem pontos.
let LIDER=null;
function montarReis(){LIDER=null;
 REIS.innerHTML='<h2>Placar de glória</h2><p class="como">Terra tomada de Troia: +15. Altar: +0,15 por segundo.</p>'+[...GREGOS,'t'].map(f=>{const c=F[f],h=f==='t'?{n:'Príamo',av:null}:HER[c.heroi],eu=f===S.jog;
  return '<button type="button" class="rei'+(eu?' eu':'')+'" data-f="'+f+'"'+(eu?' title="Ir ao seu acampamento"':'')+' style="--c:#'+c.cor.toString(16).padStart(6,'0')+'">'+(h.av?'<img src="assets/identidade/avatar-'+h.av+'.webp" alt="">':'<span class="sem"></span>')+'<span class="nm"><b>'+c.n+'</b><small>'+(eu?'você':h.n)+'</small></span>'+(f==='t'?'':'<span class="gl">'+ICO.gloria+'<b></b></span>')+'<span class="st"></span>'+(f==='t'?'':'<i class="bg"></i>')+'</button>';}).join('');
}
REIS.addEventListener('click',e=>{const b=e.target.closest('.rei');if(!b)return;const f=b.dataset.f;
 if(f===S.jog){const r=REG[F[f].camp];cam.tx=r.x;cam.tz=r.z+4;return;}
 S.rei=f;S.sel=-1;largarTropa();recolor();painelSujo=true;painel();});
function hudReis(){if(DEST)return;
 const g=f=>Math.floor(F[f].gloria),ord=[...GREGOS].sort((a,b)=>g(b)-g(a)),max=Math.max(1,g(ord[0]));
 // A lista muda de ordem só quando a posição muda, para não atrapalhar o clique nem o teclado.
 const quer=[...ord,'t'],bs=[...REIS.querySelectorAll('.rei')];
 if(bs.some((b,i)=>b.dataset.f!==quer[i])){const foco=document.activeElement;for(const f of quer)REIS.append(bs.find(b=>b.dataset.f===f));if(foco&&REIS.contains(foco))foco.focus({preventScroll:true});}
 // Avisa quando outro rei passa à frente; empate não troca o líder.
 if(!S.fim&&g(ord[0])>0&&(!LIDER||g(ord[0])>g(LIDER))&&LIDER!==ord[0]){LIDER=ord[0];log(LIDER===S.jog?'Você lidera em glória.':F[LIDER].n+' lidera em glória.',LIDER===S.jog?'g':'o');}
 for(const b of bs){const f=b.dataset.f,c=F[f],st=b.querySelector('.st');
  b.classList.toggle('on',S.rei===f);
  if(f==='t'){st.textContent='Em guerra · '+terrasTroia()+' terras';st.className='st guerra';continue;}
  b.querySelector('.gl b').textContent=g(f);b.querySelector('.gl').title=g(f)+' de glória';b.querySelector('.bg').style.width=g(f)/max*100+'%';
  const n=donos(f).length,terras=n+(n===1?' terra':' terras');
  if(f===S.jog){const p=1+GREGOS.filter(q=>g(q)>g(f)).length;st.textContent=(g(ord[0])?p+'º lugar · ':'')+terras;st.className='st';continue;}
  if(DUELO){st.textContent=estTxt(c)+(tregua()?'':' · '+terras);st.className='st '+(tregua()?'':'guerra');continue;}
  st.textContent=estTxt(c)+' · '+relTxt(c.rel);st.className='st '+(c.estado==='guerra'?'guerra':c.estado==='alianca'?'alianca':c.rel<-15?'frio':c.rel>=25?'amigo':'');}
}

// ---------- Controle das tropas: escolher guerreiros, dar ordens, ver vida, ataque e defesa.
// Os números na tela são dez vezes os internos, para não mostrar casas decimais.
let INSP=null,caixaSel=null,alvoMouse=null;
const N10=v=>Math.max(1,Math.round(v*10)),nomeU=u=>HER[u.tipo]?HER[u.tipo].n:u.tipo==='heitor'?'Heitor':u.tipo==='troiano'?'Troiano':u.nome||'Hoplita';
const sele=()=>{for(const u of SELE)if(u.morto)SELE.delete(u);return[...SELE];};
const TELA=document.createElement('canvas');TELA.id='barras';$('#labels').before(TELA);const tcx=TELA.getContext('2d');
const _t=new THREE.Vector3();
function naTela(u,h){_t.set(u.x,chao(u.x,u.z)+(h||0),u.z).project(camera);return _t.z>1?null:{x:(_t.x+1)/2*innerWidth,y:(1-_t.y)/2*innerHeight};}
// Guerreiro embaixo do ponteiro (mede na tela, com folga para ser fácil de acertar).
function tropaEm(px,py){let best=null,bd=1e9;for(const u of U){if(u.morto||!soldado(u)||!u.fig.root.visible)continue;const a=naTela(u,0),b=naTela(u,2.1);if(!a||!b)continue;
 const alt=Math.max(16,a.y-b.y),cy=(a.y+b.y)/2,dx=Math.abs(px-a.x)/(alt*.36),dy=Math.abs(py-cy)/(alt*.6);if(dx>1||dy>1)continue;const d=dx*dx+dy*dy-(meu(u)?.15:0);if(d<bd){bd=d;best=u;}}return best;}
const porta=l=>{l=[...l].filter(u=>!u.morto);return l.find(heroi)||l[(Math.random()*l.length)|0];};
function escolherTropa(l,junta){const antes=SELE.size;if(!junta)SELE.clear();INSP=null;for(const u of l)if(!u.morto&&meu(u)&&soldado(u))SELE.add(u);
 if(SELE.size&&SELE.size!==antes||SELE.size&&!junta)SOM.voz(porta(SELE),'escolher');
 if(S.sel>=0||S.rei)fecharPainel();hudTropa();}
function largarTropa(){SELE.clear();INSP=null;hudTropa();}
// Marca no chão onde a ordem foi dada.
const anelG=new THREE.RingGeometry(.62,.74,32).rotateX(-Math.PI/2),ANEIS=[],MARCAS=[];
function anel(i){if(!ANEIS[i]){const m=new THREE.Mesh(anelG,new THREE.MeshBasicMaterial({color:0xf0d9a0,transparent:true,opacity:.85,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));m.renderOrder=2;scene.add(m);ANEIS[i]=m;}return ANEIS[i];}
function marcar(x,z,cor){if(DEST)return;MARCAS.push({x,z,cor,t:0});}
function aliadosJuntos(ri){if(REG[ri].dono==='t')for(const f of GREGOS)if(F[f].estado==='alianca'&&!F[f].recolhido&&exercito(f).length){posicionarExercito(f,ri,false);log(F[f].n+' marcha junto.','g');}}
function ordemPonto(x,z){const l=sele();if(!l.length)return;const ri=regiaoEm(x,z);SOM.voz(porta(l),ri>=0&&REG[ri].dono&&hostis(S.jog,REG[ri].dono)?'atacar':'mover');
 if(ri<0)return;if(ri===ILION){banner('As muralhas não caem pela força');return;}if(!REG[ri].explorado){banner('Explore essa terra antes');return;}
 if(NET==='c'){mandar({c:'pt',x:+x.toFixed(2),z:+z.toFixed(2),u:l.map(u=>u.id)});marcar(x,z,0xf0d9a0);return;}
 let mx=0,mz=0;for(const u of l){mx+=u.x/l.length;mz+=u.z/l.length;u.solto=true;u.mira=null;u.marcha=true;u.foco=null;}
 const d=Math.hypot(x-mx,z-mz);formar(l,x,z,d>1.5?Math.atan2(x-mx,z-mz):l[0].face,ri);SOM.passos();marcar(x,z,0xf0d9a0);
 if(l.length===exercito(S.jog).length)aliadosJuntos(ri);}
function ordemAlvo(e){const l=sele();if(!l.length)return;SOM.voz(porta(l),'atacar');if(NET==='c'){mandar({c:'al',e:e.id,u:l.map(u=>u.id)});marcar(e.x,e.z,0xd9604a);return;}for(const u of l){u.solto=true;u.mira=e;u.marcha=false;u.defende=false;u.ritmo=0;}SOM.passos();marcar(e.x,e.z,0xd9604a);hudTropa();}
function comandoTropa(c){
 if(c==='todos'){escolherTropa(exercito(S.jog));return;}
 const l=sele();if(!l.length)return;if(NET==='c'){mandar({c:'cm',q:c,u:l.map(u=>u.id)});return;}
 if(c==='livre')for(const u of l){u.defende=false;u.marcha=false;}
 else if(c==='defender')for(const u of l){u.defende=true;u.mira=null;u.marcha=false;u.solto=true;u.posto={x:u.x,z:u.z,dir:u.face};}
 else if(c==='recuar'){const r=REG[J().camp],pl=PALI.find(p=>p.x===r.x&&p.z===r.z),x=pl?lerp(r.x,pl.ix,.62):r.x,z=pl?lerp(r.z,pl.iz,.62):r.z;for(const u of l){u.solto=true;u.mira=null;u.defende=false;u.marcha=true;}formar(l,x,z,pl?Math.atan2(pl.gx-r.x,pl.gz-r.z):0,J().camp);SOM.passos();}
 else if(c==='juntar'){for(const u of l){u.solto=u.defende=false;u.mira=null;u.marcha=true;}posicionarExercito(S.jog,J().exReg,false);SOM.passos();}
 hudTropa();
}
// Números de dano, só nas lutas do jogador e com a câmera perto.
const DANOS=[];
function mostrarDano(e,v,certo){if(cam.d>48||!e.fig.root.visible||!(certo||meu(e)||e.foco&&meu(e.foco)||SELE.size&&[...SELE].some(u=>u.foco===e)))return;const j=DANOS.find(d=>d.e&&d.e===e&&d.t<.4);if(j){j.b+=v;j.v=N10(j.b);j.t=0;return;}DANOS.push({e,b:v,x:e.x,z:e.z,v:N10(v),meu:meu(e),t:0,o:(Math.random()-.5)*22});if(DANOS.length>30)DANOS.shift();}
function corVida(u){return meu(u)?'#8fb574':hostis(S.jog,u.f)?'#c2543f':'#9aa6ad';}
function desenharTropa(raw){
 const dp=Math.min(2,devicePixelRatio||1),w=innerWidth*dp|0,h=innerHeight*dp|0;if(TELA.width!==w||TELA.height!==h){TELA.width=w;TELA.height=h;}
 tcx.setTransform(dp,0,0,dp,0,0);tcx.clearRect(0,0,innerWidth,innerHeight);if(!S.jog)return;
 let n=0;const por=(x,z,c,e,o)=>{const m=anel(n++);m.visible=true;m.position.set(x,chao(x,z)+.09,z);m.scale.setScalar(e);m.material.color.setHex(c);m.material.opacity=o;};
 for(const u of sele())por(u.x,u.z,u.defende?0x9fc0d8:0xf0d9a0,u.fig.esc?u.fig.esc*.85:1,.9);
 if(INSP){if(INSP.morto)INSP=null;else por(INSP.x,INSP.z,hostis(S.jog,INSP.f)?0xd9604a:0xb9c4c9,1.1,.9);}
 if(alvoMouse&&!alvoMouse.morto&&!SELE.has(alvoMouse)&&alvoMouse!==INSP)por(alvoMouse.x,alvoMouse.z,meu(alvoMouse)?0xf0d9a0:hostis(S.jog,alvoMouse.f)?0xd9604a:0xb9c4c9,1,.45);
 const miras=new Set(sele().map(u=>u.mira).filter(m=>m&&!m.morto&&m!==INSP));for(const m of miras)por(m.x,m.z,0xd9604a,1.25,.7);
 for(let i=MARCAS.length-1;i>=0;i--){const m=MARCAS[i];m.t+=raw*1.6;if(m.t>=1){MARCAS.splice(i,1);continue;}por(m.x,m.z,m.cor,1.7-m.t,1-m.t);}
 for(let i=n;i<ANEIS.length;i++)ANEIS[i].visible=false;
 // Barra de vida: em quem luta, está ferido ou foi escolhido.
 if(cam.d<80)for(const u of U){if(u.morto||!soldado(u)||!u.fig.root.visible)continue;const es=SELE.has(u)||u===INSP||u===alvoMouse;if(!es&&!u.emLuta&&u.hp>=u.max-.01)continue;
  const p=naTela(u,u.fig.esc?u.fig.esc*2.05:2.3);if(!p||p.x<-40||p.x>innerWidth+40||p.y<-20||p.y>innerHeight+20)continue;
  const L=Math.round(clamp(1150/cam.d,14,40)*(heroi(u)||u.tipo==='heitor'?1.35:1)),A=cam.d<40?5:4,x=Math.round(p.x-L/2),y=Math.round(p.y-A);
  tcx.fillStyle=es?'#f0d9a0':'#17110ccc';tcx.fillRect(x-1,y-1,L+2,A+2);tcx.fillStyle='#2b221a';tcx.fillRect(x,y,L,A);tcx.fillStyle=corVida(u);tcx.fillRect(x,y,Math.max(1,L*clamp(u.hp/u.max,0,1)),A);
  if(u.defende){tcx.fillStyle='#9fc0d8';tcx.beginPath();tcx.arc(x-6,y+A/2,3.2,0,7);tcx.fill();}}
 tcx.textAlign='center';tcx.font='600 13px "DM Sans",sans-serif';tcx.lineWidth=3;tcx.lineJoin='round';
 for(let i=DANOS.length-1;i>=0;i--){const d=DANOS[i];d.t+=raw/.9;if(d.t>=1){DANOS.splice(i,1);continue;}const p=naTela(d,2.2);if(!p)continue;if(d.txt){tcx.font='700 20px "DM Sans",sans-serif';tcx.strokeStyle='#140d08';tcx.fillStyle='#f0d9a0';tcx.globalAlpha=Math.min(1,(1-d.t)*2);tcx.strokeText(d.txt,p.x,p.y+26-d.t*22);tcx.fillText(d.txt,p.x,p.y+26-d.t*22);tcx.font='600 13px "DM Sans",sans-serif';continue;}tcx.globalAlpha=Math.min(1,(1-d.t)*2);tcx.strokeStyle='#140d08';tcx.fillStyle=d.meu?'#e89a86':'#f3e8cf';const y=p.y-10-d.t*24;tcx.strokeText('−'+d.v,p.x+d.o,y);tcx.fillText('−'+d.v,p.x+d.o,y);}
 tcx.globalAlpha=1;desenharArrasto();
 if(caixaSel){const c=caixaSel,x=Math.min(c.x0,c.x1),y=Math.min(c.y0,c.y1);tcx.fillStyle='#f0d9a022';tcx.strokeStyle='#f0d9a0';tcx.lineWidth=1.5;tcx.fillRect(x,y,Math.abs(c.x1-c.x0),Math.abs(c.y1-c.y0));tcx.strokeRect(x,y,Math.abs(c.x1-c.x0),Math.abs(c.y1-c.y0));}
}
function fecharCaixa(junta){const c=caixaSel;caixaSel=null;if(!c)return;const x0=Math.min(c.x0,c.x1),x1=Math.max(c.x0,c.x1),y0=Math.min(c.y0,c.y1),y1=Math.max(c.y0,c.y1);
 escolherTropa(exercito(S.jog).filter(u=>{const p=naTela(u,1);return p&&p.x>=x0&&p.x<=x1&&p.y>=y0&&p.y<=y1;}),junta);}
// Fichas dos guerreiros embaixo e o quadro de quem está escolhido.
const FICHAS=$('#tropas'),QUADRO=$('#quadro');let fichasK='',quadroH='';
const fazendo=u=>u.atkT>=0||u.emLuta?'lutando':u.marcha&&u.mov?'a caminho':u.mov?'marchando':u.defende?'defendendo':u.hp<u.max-.01&&descansa(u)?'descansando, recupera vida':'de prontidão';
function barraV(u){return '<span class="vd"><i style="width:'+(clamp(u.hp/u.max,0,1)*100).toFixed(0)+'%;background:'+corVida(u)+'"></i></span>';}
function hudTropa(){if(DEST)return;
 if(!S.jog)return;const ex=exercito(S.jog).filter(u=>!heroi(u)),k=ex.map(u=>u.id).join();
 if(k!==fichasK){fichasK=k;FICHAS.innerHTML=ex.map(u=>'<button type="button" class="ficha" data-u="'+u.id+'">'+ICO.pop+'<span class="vd"><i></i></span></button>').join('')||'<small>Treine hoplitas no quartel para ter tropa.</small>';}
 ex.forEach((u,i)=>{const b=FICHAS.children[i],v=b.querySelector('i'),q=u.hp/u.max;v.style.width=clamp(q,0,1)*100+'%';v.style.background=q<.35?'#c2543f':q<.7?'#d0a24a':'#8fb574';b.classList.toggle('on',SELE.has(u));b.classList.toggle('luta',!!u.emLuta);b.title=nomeU(u)+': vida '+N10(u.hp)+' de '+N10(u.max)+', '+fazendo(u);});
 for(const d of BAR.querySelectorAll('.heroi'))d.classList.toggle('sel',[...SELE].some(u=>u.tipo===d.dataset.h));
 const l=sele();let h='';const num=(r,v,t)=>'<span class="num" title="'+t+'"><small>'+r+'</small><b>'+v+'</b></span>';
 const pct=u=>Math.round(defesa(u)*100)+'%';
 if(l.length){const u=l[0],um=l.length===1,so=(f)=>l.reduce((a,x)=>a+f(x),0);
  h='<div class="qn"><b>'+(um?nomeU(u):l.length+' guerreiros')+'</b><small>'+(um?(heroi(u)?'Herói':'Hoplita')+' · '+fazendo(u):l.filter(x=>x.emLuta).length+' lutando · '+(n=>n+(n===1?' ferido':' feridos'))(l.filter(x=>x.hp<x.max*.5).length))+'</small>'+barraV(um?u:{hp:so(x=>x.hp),max:so(x=>x.max),f:S.jog})+'</div>'
   +num('Vida',um?N10(u.hp)+'/'+N10(u.max):N10(so(x=>x.hp))+'/'+N10(so(x=>x.max)),'Quanto ainda aguenta. Recupera parado em terra sua, fora de luta.')+num('Ataque',N10(um?ataque(u):so(ataque)),um?'Dano de cada golpe, antes da defesa do inimigo':'Soma do dano de um golpe de cada um')+num('Defesa',um?pct(u):Math.round(so(defesa)/l.length*100)+'%','Parte de cada golpe que o escudo e a armadura seguram')
   +'<div class="ord">'+[['livre','Atacar','','Persegue quem chegar perto'],['defender','Defender','F','Segura a posição: defesa maior, ataque menor, não persegue'],['recuar','Recuar','R','Volta ao acampamento sem parar para lutar'],['juntar','Juntar','G','Volta para junto do exército']].map(([c,n,t,d])=>'<button type="button" data-c="'+c+'" title="'+d+(t?' ('+t+')':'')+'" class="'+((c==='defender'&&l.every(x=>x.defende))||(c==='livre'&&l.every(x=>!x.defende&&!x.marcha))?'on':'')+'">'+n+(t?' <kbd>'+t+'</kbd>':'')+'</button>').join('')+'</div>';}
 else if(INSP&&!INSP.morto){const u=INSP;h='<div class="qn"><b>'+nomeU(u)+'</b><small>'+F[u.f].n+' · '+(hostis(S.jog,u.f)?'inimigo':'em paz com você')+'</small>'+barraV(u)+'</div>'+num('Vida',N10(u.hp)+'/'+N10(u.max),'')+num('Ataque',N10(ataque(u)),'')+num('Defesa',pct(u),'');}
 if(h!==quadroH){quadroH=h;QUADRO.innerHTML=h;QUADRO.hidden=!h;}
}
let fichaT=0,fichaU=0;
FICHAS.addEventListener('click',e=>{const b=e.target.closest('.ficha');if(!b)return;const u=U.find(x=>x.id===+b.dataset.u);if(!u||u.morto)return;const t=performance.now();
 if(fichaU===u.id&&t-fichaT<350){cam.tx=u.x;cam.tz=u.z;cam.td=Math.min(cam.td,34);}fichaT=t;fichaU=u.id;
 if(e.shiftKey&&SELE.has(u)){SELE.delete(u);hudTropa();}else escolherTropa([u],e.shiftKey);});
// pointerdown: o quadro é redesenhado várias vezes por segundo e um click poderia se perder no meio.
QUADRO.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-c]');if(b){e.preventDefault();comandoTropa(b.dataset.c);}});
QUADRO.addEventListener('keydown',e=>{const b=e.target.closest('[data-c]');if(b&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();comandoTropa(b.dataset.c);}});
$('#todos').addEventListener('click',()=>comandoTropa('todos'));
addEventListener('keydown',e=>{if(!S.jogando||S.cena||e.ctrlKey||e.altKey||e.metaKey)return;const c={q:'todos',f:'defender',r:'recuar',g:'juntar'}[e.key.toLowerCase()];if(c)comandoTropa(c);});

// ---------- Colocar e tirar tropas de uma terra, uma a uma: botões do painel, teclas E e C sobre o mapa, ou arrastando.
const guarnicao=ri=>exercito(S.jog).filter(u=>!u.mira&&regiaoEm(u.posto.x,u.posto.z)===ri);
function vaga(ri){const r=REG[ri],pl=PALI.find(p=>p.x===r.x&&p.z===r.z),cx=pl?lerp(r.x,pl.ix,.62):r.x+1.5,cz=pl?lerp(r.z,pl.iz,.62):r.z+1.5,oc=exercito(S.jog).map(u=>u.posto);
 for(let k=0;k<60;k++){const a=k*2.4,d=1.15*Math.sqrt(k),x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;let ok=regiaoEm(x,z)===ri&&!oc.some(p=>Math.hypot(p.x-x,p.z-z)<1.5);if(ok)emVolta(x,z,(o,R)=>{if(Math.hypot(x-o.x,z-o.z)<R+.5)ok=false;});if(ok)return{x,z,dir:Math.atan2(TX-x,TZ-z)};}
 return{x:cx,z:cz,dir:Math.atan2(TX-cx,TZ-cz)};}
function avisoTerra(ri,t){if(DEST){EVENTOS.push(['a',ri,t]);return;}const r=REG[ri];DANOS.push({x:r.x,z:r.z,txt:t,t:-.2,o:0});}
function podeIr(ri){if(ri===ILION){banner('As muralhas não caem pela força');return false;}if(!REG[ri].explorado){banner('Explore essa terra antes');return false;}return true;}
function colocar(ri,n){if(!podeIr(ri))return;if(NET==='c'){mandar({c:'po',r:ri,n:n||1});return;}const r=REG[ri],ja=new Set(guarnicao(ri));
 // Vem primeiro quem está livre e perto; herói, feridos e quem guarda outra terra ficam por último.
 const custo=u=>Math.hypot(u.x-r.x,u.z-r.z)+(heroi(u)?400:0)+(u.emLuta||u.mira?120:0)+(u.solto?45:0)+(u.hp<u.max*.4?60:0);
 const l=exercito(S.jog).filter(u=>!ja.has(u)).sort((a,b)=>custo(a)-custo(b)).slice(0,n||1);if(!l.length){banner('Todo o exército já está aqui');return;}
 const junto=J().exReg===ri;for(const u of l){u.mira=null;u.defende=false;u.marcha=true;u.ritmo=0;u.solto=!junto;if(!junto)u.posto=vaga(ri);}
 if(junto)posicionarExercito(S.jog,ri,false);SOM.passos();avisoTerra(ri,'+'+l.length);painelSujo=true;hudTropa();}
function retirar(ri,n){if(NET==='c'){mandar({c:'ti',r:ri,n:n||1});return;}const casa=J().camp,g=guarnicao(ri).sort((a,b)=>heroi(a)-heroi(b)||a.hp/a.max-b.hp/b.max).slice(0,n||1);if(!g.length){banner('Nenhuma tropa sua aqui');return;}
 const praCasa=J().exReg===ri;if(praCasa&&ri===casa){banner('Já estão no acampamento');return;}
 for(const u of g){u.mira=null;u.defende=false;u.marcha=true;u.ritmo=0;u.solto=praCasa;if(praCasa)u.posto=vaga(casa);}
 if(!praCasa)posicionarExercito(S.jog,J().exReg,false);SOM.passos();avisoTerra(ri,'−'+g.length);painelSujo=true;hudTropa();}
function blocoTropa(r){const n=guarnicao(r.i).length,tot=exercito(S.jog).length,fixo=r.i===J().camp&&J().exReg===r.i,ca=REG.filter(q=>q.i===r.i).length&&guarnicao(r.i).filter(u=>Math.hypot(u.x-u.posto.x,u.z-u.posto.z)>6).length;
 return '<div class="guarn"><span>Tropas<small>'+(ca?ca+' a caminho':n?'no lugar':'nenhuma')+'</small></span><button class="sec" data-a="tira" '+(n&&!fixo?'':'disabled')+' title="Tirar uma (C com o mouse sobre a terra)" aria-label="Tirar uma">−</button><b>'+n+'</b><button data-a="poe" '+(n<tot?'':'disabled')+' title="Colocar uma (E com o mouse sobre a terra)" aria-label="Colocar uma">+</button><button class="sec" data-a="poetodos" '+(n<tot?'':'disabled')+'>Todas</button></div>';}
addEventListener('keydown',e=>{if(!S.jogando||S.cena||e.ctrlKey||e.altKey||e.metaKey)return;const k=e.key.toLowerCase();if(k!=='e'&&k!=='c')return;const ri=S.hover>=0?S.hover:S.sel;if(ri>=0)(k==='e'?colocar:retirar)(ri,e.shiftKey?3:1);});
// Arrastar: pega o guerreiro (ou os escolhidos) e solta no lugar, no inimigo ou no minimapa.
let arrasto=null;
function soltarTropa(px,py){const a=arrasto;arrasto=null;if(!a)return;const l=a.l.filter(u=>!u.morto);if(!l.length)return;const el=document.elementFromPoint(px,py);escolherTropa(l);
 if(el===MINI){const b=MINI.getBoundingClientRect();ordemPonto(XMIN+(px-b.left)/b.width*MXW,-ZMAX+(py-b.top)/b.height*MZD);return;}
 if(el!==canvas)return;const t=tropaEm(px,py);if(t&&hostis(S.jog,t.f)){ordemAlvo(t);return;}pick({clientX:px,clientY:py});if(pontoP)ordemPonto(pontoP.x,pontoP.z);}
function desenharArrasto(){const a=arrasto;if(!a||!a.vai)return;const l=a.l.filter(u=>!u.morto);if(!l.length)return;tcx.lineCap='round';tcx.strokeStyle='#f0d9a0';tcx.lineWidth=2;tcx.setLineDash([7,6]);
 let x=0,y=0,n=0;for(const u of l){const p=naTela(u,.3);if(p){x+=p.x;y+=p.y;n++;}}if(n){tcx.beginPath();tcx.moveTo(x/n,y/n);tcx.lineTo(a.x,a.y);tcx.stroke();}tcx.setLineDash([]);
 const r=REG[a.ri],t=l.length+(l.length===1?' guerreiro':' guerreiros')+(r?' → '+(r.explorado?r.nome:'terra desconhecida'):'');tcx.font='600 13px "DM Sans",sans-serif';const w=tcx.measureText(t).width;
 tcx.fillStyle='#1b1814e6';tcx.fillRect(a.x+14,a.y-12,w+16,24);tcx.fillStyle='#f3e8cf';tcx.textAlign='left';tcx.fillText(t,a.x+22,a.y+5);}
function arrastarDe(el,quem){el.addEventListener('pointerdown',e=>{if(e.button!==0||!S.jogando)return;const u=quem(e);if(!u)return;arrasto={l:SELE.has(u)?sele():[u],x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,vai:false,ri:-1};
 const m=v=>{if(!arrasto)return;arrasto.x=v.clientX;arrasto.y=v.clientY;if(Math.hypot(v.clientX-arrasto.x0,v.clientY-arrasto.y0)>8)arrasto.vai=true;if(arrasto.vai)arrasto.ri=pick(v);};
 const f=v=>{removeEventListener('pointermove',m);removeEventListener('pointerup',f);removeEventListener('pointercancel',c);if(arrasto&&arrasto.vai&&!v.target.closest('#base'))soltarTropa(v.clientX,v.clientY);arrasto=null;},c=()=>{arrasto=null;removeEventListener('pointermove',m);removeEventListener('pointerup',f);removeEventListener('pointercancel',c);};
 addEventListener('pointermove',m);addEventListener('pointerup',f);addEventListener('pointercancel',c);});el.addEventListener('dragstart',e=>e.preventDefault());}
arrastarDe(FICHAS,e=>{const b=e.target.closest('.ficha');return b&&U.find(x=>x.id===+b.dataset.u&&!x.morto);});
arrastarDe($('#herois'),e=>{const b=e.target.closest('.rosto');return b&&vivos(x=>x.f===S.jog&&heroi(x))[0];});

// ---------- Câmera e controle
const cam={x:-28,z:-40,d:36,tx:-28,tz:-40,td:36};
const PITCH=.84,inclina=d=>.5+.34*Math.min(1,Math.max(0,(d-20)/40));
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();
const ray=new THREE.Raycaster(),mv=new THREE.Vector2();
let pontoP=null;
function pick(ev){mv.set(ev.clientX/innerWidth*2-1,-(ev.clientY/innerHeight)*2+1);ray.setFromCamera(mv,camera);const h=pontoNoChao(ray.ray);pontoP=h;return h?regiaoEm(h.x,h.z):-2;}
// Onde o raio do mouse toca o chão: em vez de testar os 640 mil triângulos do terreno, acha o ponto pela própria altura do relevo.
function pontoNoChao(R){const o=R.origin,d=R.direction;if(d.y>-1e-4)return null;let t=(0-o.y)/d.y;
 for(let k=0;k<6;k++){const x=o.x+d.x*t,z=o.z+d.z*t,h=chao(x,z);t=(h-o.y)/d.y;}
 const x=o.x+d.x*t,z=o.z+d.z*t;if(x<-W/2||x>W/2||z<-D/2||z>D/2)return null;return new THREE.Vector3(x,chao(x,z),z);}
let drag=null,cliqueU=null,cliqueT=0;
canvas.addEventListener('pointercancel',()=>{drag=null;caixaSel=null;arrasto=null;});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,b:e.button,moved:false,tr:e.button===0&&!e.shiftKey&&S.jogando?(t=>t&&meu(t)?t:null)(tropaEm(e.clientX,e.clientY)):null,cx:e.shiftKey&&e.button===0&&S.jogando};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{
 if(drag&&drag.cx){if(drag.moved||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6){drag.moved=true;caixaSel={x0:drag.x,y0:drag.y,x1:e.clientX,y1:e.clientY};}}
 else if(drag&&drag.tr){if(drag.moved||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8){if(!drag.moved){drag.moved=true;arrasto={l:SELE.has(drag.tr)?sele():[drag.tr],vai:true};}arrasto.x=e.clientX;arrasto.y=e.clientY;arrasto.ri=pick(e);if(arrasto.ri!==S.hover){S.hover=arrasto.ri;recolor();}}}
 else if(drag&&drag.b===0){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(drag.moved||Math.hypot(dx,dy)>6){drag.moved=true;const k=cam.d*.0019;cam.tx-=dx*k;cam.tz-=dy*k/Math.sin(PITCH)*.85;drag.x=e.clientX;drag.y=e.clientY;}}
 else if(!drag){alvoMouse=S.jogando?tropaEm(e.clientX,e.clientY):null;const r=pick(e);canvas.style.cursor=alvoMouse&&SELE.size&&hostis(S.jog,alvoMouse.f)?'crosshair':r>=0||alvoMouse?'pointer':'default';if(r!==S.hover){S.hover=r;recolor();}}
});
canvas.addEventListener('pointerup',e=>{
 if(!drag)return;const d=drag;drag=null;if(caixaSel){fecharCaixa(e.ctrlKey);return;}if(d.tr&&d.moved){soltarTropa(e.clientX,e.clientY);return;}if(d.moved||!S.jogando)return;
 const r=pick(e),t=tropaEm(e.clientX,e.clientY);
 if(d.b===0&&t&&meu(t)){const ag=performance.now(),dois=cliqueU===t&&ag-cliqueT<350;cliqueU=t;cliqueT=ag;
  if(dois)escolherTropa(exercito(S.jog).filter(u=>{const p=naTela(u,1);return p&&p.x>0&&p.x<innerWidth&&p.y>0&&p.y<innerHeight&&heroi(u)===heroi(t);}));
  else if(e.shiftKey&&SELE.has(t)){SELE.delete(t);hudTropa();}else escolherTropa([t],e.shiftKey);return;}
 if(d.b===0&&t){largarTropa();INSP=t;if(S.sel>=0||S.rei)fecharPainel();hudTropa();return;}
 if(d.b===2&&sele().length){if(t&&hostis(S.jog,t.f))ordemAlvo(t);else if(pontoP)ordemPonto(pontoP.x,pontoP.z);return;}
 if(d.b===0&&e.shiftKey)return;
 if(d.b===0){largarTropa();S.sel=r>=0?r:-1;S.rei=null;recolor();painelSujo=true;painel();}
 else if(d.b===2&&r>=0)ordemExercito(r);
});
canvas.addEventListener('wheel',e=>{e.preventDefault();cam.td=clamp(cam.td*(e.deltaY>0?1.12:.89),20,120);},{passive:false});
const keys=new Set();
addEventListener('keydown',e=>{if(e.target.closest&&e.target.closest('button')&&e.key===' ')return;keys.add(e.key.toLowerCase());if(e.key===' '){e.preventDefault();velocidade(S.vel?0:1);}if(e.key==='1')velocidade(1);if(e.key==='3')velocidade(3);});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));

// ---------- Estações e luz
const LUZ=[
 {sol:0xfff2d8,i:.85,ceu:0xd6e7f0,fundo:0x1b2a33,agua:[1,1,1]},
 {sol:0xffe6b0,i:.95,ceu:0xe3ecef,fundo:0x1d2d36,agua:[1.05,1.05,1]},
 {sol:0xffc98f,i:.8,ceu:0xe6d7bf,fundo:0x2a2722,agua:[1,.95,.88]},
 {sol:0xcbd9ea,i:.55,ceu:0xb9c6d2,fundo:0x151c22,agua:[.8,.85,.92]}
];
const cs=new THREE.Color(),ch=new THREE.Color(),cf=new THREE.Color();
const chuva=(()=>{const n=900,p=new Float32Array(n*6);for(let k=0;k<n;k++){const x=(rnd()-.5)*90,y=rnd()*40,z=(rnd()-.5)*70;p.set([x,y,z,x+.15,y-.9,z],k*6);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));const l=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xcfdbe6,transparent:true,opacity:0}));scene.add(l);return l;})();

// ---------- Regras por passo
function novaEstacao(){
 S.est=(S.est+1)%4;cada(()=>SOM.tocar('cronica',{vol:.3}));
 if(S.est===0){S.ano++;if(S.ano>10){if(DUELO){S.ano=10;const[a,b]=GREGOS,d=Math.floor(F[a].gloria)-Math.floor(F[b].gloria);vencer(d>0?a:d<0?b:null,'gloria');}else fim(false,'O décimo ano passou e Troia ainda está de pé.');return;}}
 cada(()=>banner(ESTACOES[S.est]+', ano '+S.ano));
 if(DUELO&&S.ano===2&&S.est===0)cada(()=>{banner('A trégua acabou');log('A trégua acabou: '+J().n+' e '+F[outroDe(S.jog)].n+' estão em guerra.','t',{ico:'guerra'});SOM.tocar('corneta',{vol:.5,dur:4});});
 if(S.est===3){cada(()=>log('Chega o inverno: as fazendas rendem metade e todos comem mais.','o'));gatilho('inverno',-1);}
 if(S.ano===1&&S.est===2)gatilho('briseida',-1);
 if(S.est===0)reforcosTroia();
 // Ano 1: um ataque, no inverno. Ano 2: dois. Depois, um por estação; do ano 6 em diante, duas colunas no verão e no inverno.
 if(S.ano>=3||S.est===3||S.ano===2&&S.est===1)campanha();if(S.ano>=6&&S.est%2&&terrasTroia()<=13)campanha();
}
// Na primavera, Troia repõe os guardas das terras que ainda são dela.
function reforcosTroia(){
 for(const r of REG){if(r.dono!=='t'||!r.tro)continue;const tem=vivos(u=>u.casa===r.i).length,falta=Math.min(2,Math.ceil(r.tro*1.5)-tem);
  for(let k=0;k<falta;k++){const a=rnd()*6.3,x=r.x+Math.cos(a)*2,z=r.z+Math.sin(a)*2,u=unidade('troiano',x,z,{casa:r.i});u.posto={x,z};}}
}
// ---------- Troia em campanha: colunas saem de Ílion para tomar as terras dos gregos na divisa.
// Cada terra que Troia tem sustenta as Portas Ceias: o portão fica mais duro.
const terrasTroia=()=>REG.filter(r=>r.dono==='t'&&r.i!==ILION&&r.i!==PORTAO).length;
const apoioPortao=()=>Math.min(.4,terrasTroia()*.035);
const coluna=ri=>vivos(u=>u.raid&&u.raid.fase!=='volta'&&u.raid.r===ri);
function alvoTroia(de){
 const div=REG.filter(r=>r.dono&&r.dono!=='t'&&!r.camp&&[...ADJ[r.i]].some(a=>REG[a].dono==='t')&&!coluna(r.i).length);
 const nota=r=>Math.hypot(r.x-(de?de.x:TX),r.z-(de?de.z:TZ))*.5+vivos(u=>u.f===r.dono&&soldado(u)&&Math.hypot(u.x-r.x,u.z-r.z)<12).length*4-donos(r.dono).length*2.2+rnd()*8;
 // Ninguém na divisa ainda: vai à terra grega mais perto.
 if(!div.length&&!de){const l=REG.filter(r=>r.dono&&r.dono!=='t'&&!r.camp&&!coluna(r.i).length);div.push(...l);}
 return div.map(r=>[nota(r),r]).sort((a,b)=>a[0]-b[0]).map(x=>x[1])[0];
}
function campanha(){
 if(REG[PORTAO].dono!=='t')return;const alvo=alvoTroia();if(!alvo)return;
 // Quanto mais terras Troia tem para guardar, menor a coluna.
 const n=Math.max(3,2+S.ano+Math.floor(donos(alvo.dono).length/5)-Math.floor(Math.max(0,terrasTroia()-13)*.8));
 // Com muita gente em campo, a coluna sai das guardas das outras terras em vez de gente nova.
 const raid=k=>({r:alvo.i,fase:'ida',t:0,n:0,lug:k}),velhos=[];
 if(vivos(u=>u.f==='t').length+n>80)for(const r of REG)if(r.dono==='t'&&r.i!==PORTAO&&!r.toma)velhos.push(...vivos(u=>u.casa===r.i&&!u.emLuta).slice(2));
 velhos.sort((a,b)=>Math.hypot(a.x-alvo.x,a.z-alvo.z)-Math.hypot(b.x-alvo.x,b.z-alvo.z));const cheio=velhos.length>=n;
 for(let k=0;k<n;k++){if(cheio){velhos[k].casa=-1;velhos[k].raid=raid(k);continue;}const u=unidade('troiano',TX-13+rnd()*2,TZ-1+rnd()*3,{raid:raid(k)});u.vel=2.9;}
 cada(()=>{const teu=alvo.dono===S.jog;if(teu||alvo.explorado)log(n+' troianos marcham para tomar '+alvo.nome+(teu?'.':', terra de '+F[alvo.dono].n+'.'),'t',{r:alvo.i});
 if(teu){banner('Troia marcha contra '+alvo.nome);SOM.tocar('troianos',{vol:.45,dur:3.5});const j=S.jog;setTimeout(()=>para(j,()=>SOM.tocar('corneta',{vol:.35,dur:3})),700);}});
}
function queimar(r){const ed=r.ed.filter(b=>b.t!=='rei');if(!ed.length)return'';const b=ed[(rnd()*ed.length)|0];scene.remove(b.g);r.ed.splice(r.ed.indexOf(b),1);b.slot.b=null;return' e queimam '+({tenda:'as tendas',lenha:'os lenhadores',altar:'o altar',quartel:'o quartel'}[b.t]||'a '+ED[b.t].n.toLowerCase());}
function soltarTrabalho(r){for(const b of r.ed)if(b.trab){b.trab.job=null;b.trab.noPosto=false;b.trab=null;}}
// Troia fica com a terra: parte da coluna vira guarda; se sobrar gente, o resto segue para a próxima.
function troiaToma(r){
 const de=r.dono;soltarTrabalho(r);const fogo=queimar(r);r.dono='t';r.tro=r.tro||2;r.ocupar=-1;
 cada(()=>{const teu=de===S.jog;if(teu||r.explorado)log('Os troianos tomam '+r.nome+(teu?'':' de '+F[de].n)+fogo+'.',teu?'t':'',{r:r.i});if(teu){banner('Você perdeu '+r.nome);SOM.tocar('queda',{vol:.35,dur:4});}});
 const g=coluna(r.i).sort((a,b)=>a.hp-b.hp),resto=g.length>=6&&g[0].raid.n<1?g.slice(3):[],prox=resto.length&&alvoTroia(r);
 g.forEach((u,k)=>{if(prox&&resto.includes(u)){u.raid={r:prox.i,fase:'ida',t:0,n:1,lug:k};return;}if(k>=4){u.raid.fase='volta';return;}const a=k*2.4,d=k?1.6*Math.sqrt(k):0;u.raid=null;u.casa=r.i;u.posto={x:r.x+Math.cos(a)*d,z:r.z+Math.sin(a)*d};});
 if(prox&&humano(prox.dono))para(prox.dono,()=>log('A coluna troiana segue para '+prox.nome+'.','t',{r:prox.i}));
}
// Um rei controlado pelo jogo: constrói, ocupa, treina e decide para onde vai o exército.
function pensar(f){
 const c=F[f],mine=donos(f),rate=c.rate;
 // Construir: comida e lenha primeiro, depois quartel e mina; guarda madeira para o quartel.
 const tem=t=>mine.some(r=>r.ed.some(b=>b.t===t)),economia=tem('lenha')&&(tem('pesca')||tem('fazenda')),querQuartel=!temQuartel(f)&&economia&&pop(f)>=5&&mine.some(r=>edsDe(r).includes('quartel')&&r.slot.some(s=>!s.b));
 let best=null,bs=0;
 for(const r of mine)for(const s of r.slot){if(s.b)continue;for(const t of edsDe(r)){
  if(t==='quartel'&&temQuartel(f))continue;
  if(r.camp&&t!=='quartel'&&!temQuartel(f)&&r.slot.filter(x=>!x.b).length===1)continue;
  let sc=0;
  if(t==='pesca'||t==='fazenda')sc=rate.comida<.3?3.2:rate.comida<.8?1.5:.4;
  else if(t==='lenha')sc=!tem('lenha')?3.5:c.madeira>120?.2:rate.madeira<.5?2.6:.6;
  else if(t==='mina')sc=!tem('mina')?2.8:rate.bronze<.25?1.6:.5;
  else if(t==='quartel')sc=querQuartel?3:0;
  else if(t==='tenda')sc=pop(f)>=cap(f)-1&&rate.comida>.3?2.7:0;
  else if(t==='altar')sc=1.1;
  if(r.ed.some(b=>b.t===t))sc-=1.2;
  if(querQuartel&&t!=='quartel'&&sc<3.2)sc=Math.min(sc,.9);
  if(!pode(ED[t].custo,f))continue;
  sc+=rnd()*.3;if(sc>bs){bs=sc;best={r,s,t};}}}
 if(best&&bs>1){pagar(ED[best.t].custo,f);construir(best.r,best.s,best.t,false);}
 if(c.madeira>=55&&rnd()<.25&&mine.filter(r=>r.barr).length<3){const b=mine.find(r=>!r.barr&&!r.camp&&[...ADJ[r.i]].some(a=>REG[a].dono==='t'));if(b)erguerBarricada(b,f);}
 // Ocupar a terra livre mais perto do acampamento.
 if(!REG.some(r=>r.ocupar>=0&&r.ocupante===f)&&c.comida>=custoOcupar(f)+15){
  const nMeu=REG.filter(q=>q.dono===S.jog).length,nDele=REG.filter(q=>q.dono===f).length;
  // Rei em paz respeita a divisa do jogador enquanto o jogador tiver menos terras, nos primeiros anos.
  const respeita=r=>S.jog&&F[f].estado!=='guerra'&&S.ano<=4&&nMeu<=nDele&&[...ADJ[r.i]].some(a=>REG[a].dono===S.jog);
  // Escolhe pelo que falta: primeiro comida, depois madeira, depois cobre; entre iguais, a mais perto do acampamento.
  const temT=ts=>mine.some(r=>ts.includes(r.tipo)&&!r.camp),COM=['lago','planicie','rio','praia'],
   falta=!temT(COM)||rate.comida<.2?COM:!temT(['bosque','montanha'])?['bosque','montanha']:!temT(['colina','montanha'])?['colina','montanha']:null,
   nota=r=>Math.hypot(r.x-REG[c.camp].x,r.z-REG[c.camp].z)-(falta&&falta.includes(r.tipo)?60:0);
  const cand=REG.filter(r=>!r.dono&&r.i!==ILION&&r.ocupar<0&&adjDe(r.i,f)&&!respeita(r)).sort((a,b)=>nota(a)-nota(b));
  if(cand[0]){ocupar(cand[0],f);if(cand[0].explorado&&adjDe(cand[0].i,S.jog))log(c.n+' ocupa '+cand[0].nome+'.','');}
 }
 // Os reis trocam entre si o que sobra pelo que falta.
 c.trocaT=(c.trocaT||0)-3;if(c.trocaT<=0){c.trocaT=15;const g=GREGOS.find(g=>g!==f&&g!==S.jog&&F[g].fartura===c.falta&&F[g][c.falta]>35);if(g&&c[c.fartura]>=(c.fartura==='comida'?custoOcupar(f)+80:60)){c[c.fartura]-=15;F[g][c.fartura]+=15;F[g][c.falta]-=15;c[c.falta]+=15;}else if(c[c.falta]<15&&c.bronze<20)c.bronze+=6;}
 // Treinar.
 const nAq=vivos(u=>u.f===f&&u.tipo==='aqueu').length;
 if(!c.filaHop&&ociosos(f).length>=1&&nAq>=5&&rate.comida>0&&exercito(f).length<14&&c.bronze>=precoHop(f))treinar(f);
 // Recruta quando falta mão de obra, sem gastar a comida guardada para ocupar a próxima terra.
 const vagas=mine.reduce((n,r)=>n+r.ed.filter(b=>b.pronto&&ED[b.t].prod&&!b.trab).length,0),livreP=REG.some(r=>!r.dono&&r.i!==ILION&&r.ocupar<0&&adjDe(r.i,f));
 const querSoldado=temQuartel(f)&&economia&&exercito(f).length<12&&c.bronze>=precoHop(f)+5;
 if(!c.filaAq&&(vagas>ociosos(f).length?c.comida>=AQ_CUSTO+4:ociosos(f).length<1&&c.comida>=AQ_CUSTO+(livreP&&!querSoldado?custoOcupar(f)+15:8)))recrutar(f);
 // Exército.
 const ex=exercito(f),alvoAtual=REG[c.exReg];
 if(c.recolhido>0){if(c.exReg!==c.camp)posicionarExercito(f,c.camp,false);return;}
 if(alvoAtual.dono==='t'&&vivos(u=>u.casa===alvoAtual.i).length)return;// já está atacando
 const emPerigo=REG.filter(r=>!r.camp&&(r.dono===f||r.dono===S.jog&&c.estado==='alianca')&&(r.toma&&r.toma.f==='t'||coluna(r.i).length)).sort((a,b)=>(b.dono===f)-(a.dono===f))[0];
 if(emPerigo&&ex.length+1>=coluna(emPerigo.i).length){if(c.exReg!==emPerigo.i){posicionarExercito(f,emPerigo.i,false);if(emPerigo.dono===S.jog)log(c.n+' vem defender '+emPerigo.nome+'.','g');}return;}
 if(c.estado==='guerra'){
  const meus=donos(S.jog).filter(r=>!r.camp).sort((a,b)=>Math.hypot(a.x-REG[c.camp].x,a.z-REG[c.camp].z)-Math.hypot(b.x-REG[c.camp].x,b.z-REG[c.camp].z));
  if(meus[0]&&ex.length>=exercito(S.jog).length){if(c.exReg!==meus[0].i){posicionarExercito(f,meus[0].i,false);log('O exército de '+c.n+' marcha contra '+meus[0].nome+'!','t');}return;}
 }
 const alvos=REG.filter(r=>r.dono==='t'&&r.i!==ILION&&(r.i!==PORTAO||S.ano>=6&&terrasTroia()<=8)&&[...ADJ[r.i]].some(a=>REG[a].dono&&REG[a].dono!=='t')).map(r=>({r,n:vivos(u=>u.casa===r.i).length*(r.i===PORTAO?1.6:1)+(r.heitor?3:0)})).sort((a,b)=>a.n-b.n);
 const a=alvos[0];
 if(a&&ex.length>=a.n*1.4+3){if(c.exReg!==a.r.i){posicionarExercito(f,a.r.i,false);if(a.r.explorado)log(c.n+' ataca '+a.r.nome+'.','');}}
 else if(c.exReg!==c.camp&&REG[c.exReg].dono!==f)posicionarExercito(f,c.camp,false);
}
let capT=0;
function regras(dt){
 S.tEst+=dt;if(S.tEst>=DUR){S.tEst-=DUR;novaEstacao();}
 for(const f in S.pod){const p=S.pod[f];for(const k in PODER0)if(p[k]>0)p[k]=Math.max(0,p[k]-dt);}
 for(const h in S.cd)if(S.cd[h]>0)S.cd[h]=Math.max(0,S.cd[h]-dt);
 // Produção e consumo de cada povo.
 for(const f of GREGOS){const c=F[f],rate={comida:.25,madeira:0,bronze:0,gloria:0};rate[c.fartura]+=.2;c.rate=rate;}
 for(const r of REG){const c=F[r.dono];if(!c||r.dono==='t')continue;for(const b of r.ed){if(!b.pronto||!ED[b.t].prod||!b.trab||!b.trab.noPosto)continue;for(const k in ED[b.t].prod)c.rate[k]+=ED[b.t].prod[k]*(b.t==='fazenda'&&inverno()?.5:1)*(b.t==='mina'&&r.veio?2:1)*(k===c.falta?.6:1);}}
 for(const f of GREGOS){const c=F[f],rate=c.rate;
  rate.comida-=pop(f)*.08*(inverno()?1.5:1)*(pod(f).peste>0?1.7:1);
  for(const k in rate)c[k]+=rate[k]*dt;
  if(c.comida<0){c.comida=0;c.fome+=dt;if(c.fome>8){c.fome=0;const v=vivos(u=>u.f===f&&u.tipo==='aqueu');if(v.length){morrer(v[0]);v[0].hp=0;if(humano(f))para(f,()=>{log('Um aqueu morreu de fome.','t');banner('Fome no acampamento');});}}}else c.fome=0;
  if(c.filaAq>0&&pop(f)<cap(f)){c.tAq+=dt;if(c.tAq>=AQ_T){c.tAq=0;c.filaAq--;const n=unidade('aqueu',c.rei.x+2,c.rei.z+2,{f});if(f===S.jog)SOM.voz(n,'pronto',{vol:.6});painelSujo=true;}}
  if(c.filaHop>0){const q=quartelPronto(f),u=q&&ociosos(f).sort((p,o)=>Math.hypot(p.x-q.slot.x,p.z-q.slot.z)-Math.hypot(o.x-q.slot.x,o.z-q.slot.z))[0];if(u){c.filaHop--;u.job={kind:'treinar',b:q,t:0};painelSujo=true;}}
  if(c.recolhido>0){c.recolhido-=dt;if(c.recolhido<=0&&f!==S.jog)log(HER[c.heroi].n+' sai das tendas e volta à guerra.','g');}
  if(!humano(f)){
   c.aiT-=dt;if(c.aiT<=0){c.aiT=3+rnd();pensar(f);}
   c.rel+=(REL0[S.jog][f]-(S.jog==='mic'?15:0)-c.rel)*.0015*dt;
   if(c.estado!=='guerra'&&c.rel<=-60){declararGuerra(f,false);}
   // Comércio: carregadores vão e vêm entre os acampamentos.
   if(c.acordo&&c.estado!=='guerra'){c.carT-=dt;if(c.carT<=0){c.carT=12;carregador(f,S.jog,c.fartura);carregador(S.jog,f,J().fartura);}}
  }
 }
 for(const h in S.volta)if(S.volta[h]>0){S.volta[h]-=dt;if(S.volta[h]<=0){const f=HER[h].f,c=F[f];unidade(h,c.rei.x+1.5,c.rei.z+1.5);posicionarExercito(f,c.exReg,false);if(humano(f))para(f,()=>log(HER[h].n+' volta à luta.','g'));}}
 // Obras.
 for(const r of REG)for(const b of r.ed)if(!b.pronto){b.prog=Math.min(1,b.prog+dt/6);b.g.scale.y=.05+.95*b.prog;if(b.prog>=1){b.pronto=true;if(humano(r.dono))para(r.dono,()=>log(ED[b.t].n+' '+(ED[b.t].pr||'pronta')+': '+r.nome+'.','g'));painelSujo=true;}}
 // Trabalhadores do mesmo povo.
 for(const r of REG)for(const b of r.ed)if(b.pronto&&ED[b.t].prod&&!b.trab&&r.dono&&r.dono!=='t'){const u=ociosos(r.dono).sort((p,q)=>Math.hypot(p.x-b.slot.x,p.z-b.slot.z)-Math.hypot(q.x-b.slot.x,q.z-b.slot.z))[0];if(!u)continue;u.job={kind:'trab',b};b.trab=u;u.noPosto=false;}
 // Ocupação.
 for(const r of REG)if(r.ocupar>=0){if(r.dono){r.ocupar=-1;continue;}r.ocupar+=dt/5;if(r.ocupar>=1){r.ocupar=-1;r.dono=r.ocupante;if(humano(r.dono))para(r.dono,()=>{r.explorado=true;log(r.nome+' agora é sua.','g');SOM.tocar('acampamento',{vol:.3,dur:2.5});gatilho('ocupar',r.i);});recolor();painelSujo=true;}}
 capT+=dt;if(capT>.5){capT=0;tomadas();}
}
// Tomar uma terra leva tempo e aparece no mapa, como a ocupação. Só avança sem defensor por perto; se o invasor sai, o dono se recupera.
const TOMA_S={t:9,g:6,k:8,c:15};
function tomadas(){
 for(const r of REG){if(!r.dono||r.camp&&!DUELO||r.i===ILION){r.toma=null;continue;}
  const troia=r.dono==='t';
  if(r.i===PORTAO&&troia&&S.ano<6&&!vivos(u=>u.casa===r.i).length&&!vivos(u=>humano(u.f)&&soldado(u)&&Math.hypot(u.x-r.x,u.z-r.z)<12).length){
   for(let k=0;k<5;k++){const a=k*2.4,d=k?1.6*Math.sqrt(k):0,x=r.x+Math.cos(a)*d,z=r.z+Math.sin(a)*d,u=unidade('troiano',x,z,{casa:r.i});u.posto={x,z};vida(u,6);u.atk=1.2;}
   if(!S.avisoPortao||S.tEst+S.ano*999-S.avisoPortao>40){S.avisoPortao=S.tEst+S.ano*999;cada(()=>log('Troia manda reforços às Portas Ceias.','t'));}continue;}
  const cnt={},perto=vivos(u=>soldado(u)&&Math.hypot(u.x-r.x,u.z-r.z)<(troia?12:10));
  for(const u of perto)if(hostis(u.f,r.dono)&&!(u.raid&&(u.raid.fase==='volta'||u.raid.r!==r.i))&&!(u.f==='t'&&u.casa>=0))cnt[u.f]=(cnt[u.f]||0)+1;
  if(r.camp)delete cnt.t;// no duelo, só o rival toma um acampamento, com três guerreiros ou mais
  let f=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0];if(r.camp&&f&&cnt[f]<3)f=null;
  if(f&&!troia&&f!=='t'&&cnt[f]<2)f=null;
  const T=r.toma,defende=f&&(perto.some(u=>hostis(u.f,f)&&Math.hypot(u.x-r.x,u.z-r.z)<(u.f==='t'&&u.casa>=0&&u.casa!==r.i?6:12))||troia&&vivos(u=>u.casa===r.i).length);
  if(!f||defende){if(T){T.parado=!!f;if(!f){T.p-=.06;if(T.p<=0)r.toma=null;}}if(r.barrAtk){r.barrAtk=null;painelSujo=true;}continue;}
  if(r.barr){const inv=perto.filter(u=>u.f===f&&!(u.raid&&(u.raid.fase==='volta'||u.raid.r!==r.i))&&!(u.f==='t'&&u.casa>=0));
   if(!r.barrAtk&&humano(r.dono))para(r.dono,()=>{SOM.aviso('atacados');log(F[f].n+' está derrubando a barricada de '+r.nome+'.','t',{r:r.i});SOM.tocar('corneta',{vol:.25,dur:2,int:6});});
   r.barrAtk=f;for(const u of inv){r.barr.hp-=ataque(u)*.5;if(Math.hypot(u.x-r.x,u.z-r.z)<8)ferir(u,BARR.fere);}
   const a=rnd()*6.28;VIDA.golpe(r.x+Math.sin(a)*2,r.z+Math.cos(a)*2,true);if(rnd()<.15)SOM.tocar('escudo',{x:r.x,z:r.z,vol:.25,int:.3});
   if(r.barr.hp<=0){r.barr=null;r.barrAtk=null;cada(()=>{if(r.dono===S.jog||r.explorado)log('A barricada de '+r.nome+' caiu.',r.dono===S.jog?'t':'g',{r:r.i});});}
   barrVisual(r);painelSujo=true;continue;}
  if(!T){r.toma={f,p:0};if(humano(r.dono))para(r.dono,()=>{SOM.aviso('atacados');log(F[f].n+' está tomando '+r.nome+'. Mande tropas para lá!','t',{r:r.i});if(r.camp)banner('Seu acampamento está caindo!');SOM.tocar('corneta',{vol:.3,dur:2.5,int:6});});}
  else if(T.f!==f){T.p-=.12;if(T.p<=0)r.toma={f,p:0};continue;}
  r.toma.parado=false;r.toma.p+=.5/TOMA_S[r.camp?'c':f==='t'?'t':troia?'g':'k']*Math.min(1.5,.7+cnt[f]*.1);
  if(r.toma.p<1)continue;
  r.toma=null;if(r.camp){vencer(f,'campo');return;}
  if(f==='t')troiaToma(r);
  else if(troia){const c=F[f],pri=!r.gloriaDada;r.gloriaDada=true;r.dono=f;const gl=pri?15:5;c.gloria+=gl;c.bronze+=pri?10:4;
   cada(()=>{if(f===S.jog){r.explorado=true;log(r.nome+' foi tomada: +'+gl+' de glória e '+(pri?10:4)+' de bronze saqueado.','g');SOM.tocar('feito',{vol:.55});banner(r.nome+' é sua');gatilho('tomar',r.i);}
   else{log(c.n+' toma '+r.nome+' e fica com a glória.','o');if(r.explorado)banner(r.nome+' cai para '+c.n);}});
   for(const g of GREGOS)if(F[g].exReg===r.i&&!humano(g))posicionarExercito(g,F[g].camp,false);}
  else{const de=r.dono;soltarTrabalho(r);r.dono=f;cada(()=>{log(F[f].n+' toma '+r.nome+' de '+F[de].n+'.',de===S.jog?'t':'g');if(f===S.jog)r.explorado=true;});}
  recolor();painelSujo=true;if(r.i===PORTAO&&f!=='t'){if(DUELO)vencer(f,'portao');else fim(true,f);}
 }
}
// Terra em disputa: a divisa pulsa na cor de quem está tomando (ou ocupando).
let pulsou=false;
function pulsarDivisas(now){const d=new Map();for(const r of REG)if(r.explorado||r.dono===S.jog){if(r.toma)d.set(r.i,r.toma.f);else if(r.ocupar>=0)d.set(r.i,r.ocupante);}
 if(!d.size){if(pulsou){pulsou=false;pintarBordas();}return;}
 if(!pulsou||now-pulsou>500){pintarBordas();pulsou=now;}const k=.5+.5*Math.sin(now/220);
 for(const B of BORDAS){const f=d.get(B.b)||d.get(B.a);if(!f)continue;B.mesh.visible=true;B.m.uniforms.traco.value=0;B.m.uniforms.op.value=.55+.45*k;B.m.uniforms.cor.value.setHex(F[f].cor).multiplyScalar(1+.5*k);}}
function porCarga(u){if(u.fig.mix){u.carga.position.set(0,1.93,.02);u.carga.scale.setScalar(1.35);}else u.carga.position.set(0,1.45,-.05);u.fig.body.add(u.carga);}
function carregador(de,para,res){
 const c=F[de];if(!ociosos(de).length&&pop(de)>3){}
 const u=unidade('aqueu',c.rei.x+1,c.rei.z+1,{f:de,job:{kind:'levar',para,res,n:Math.round(10*((de===S.jog?para:de)==='ita'||S.jog==='ita'?1.5:1))}});
 u.carga=new THREE.Mesh(new THREE.BoxGeometry(.32,.26,.26),mat(res==='comida'?0xd9b45a:res==='madeira'?0x8a5d34:res==='bronze'?0xd39a48:0xeeeeaa));porCarga(u);
}

function passo(u,dt){
 const f=u.fig;
 if(u.morto&&f.mix){if(!u.caiu){u.caiu=true;TROPA.tocar(f,u.lado>0?'cairTras':'cairFrente',{uma:true,dur:1.05,fade:.12});}u.tm+=dt;if(u.tm>6)f.root.position.y-=dt*.3;if(u.tm>9){scene.remove(f.root);U.splice(U.indexOf(u),1);}return;}
 if(u.morto){u.tm+=dt;const qk=Math.min(1,u.tm/.5);f.body.rotation.x=-qk*Math.PI/2*.95;f.body.rotation.z=qk*(u.lado||0);f.body.position.y=Math.min(1,u.tm/.5)*.18;if(u.tm>4)f.root.position.y-=dt*.25;if(u.tm>7){scene.remove(f.root);U.splice(U.indexOf(u),1);}return;}
 u.cd-=dt;
 let alvo=null;
 // Com ordem de ir a um lugar, vai até lá antes de voltar a lutar.
 if(u.marcha&&Math.hypot(u.x-u.posto.x,u.z-u.posto.z)<2.5)u.marcha=false;
 if(soldado(u)&&!u.marcha)alvo=inimigo(u,u.defende?2.6:u.raid?8:7.5);else u.foco=null;
 u.emLuta=!!alvo&&Math.hypot(alvo.x-u.x,alvo.z-u.z)<9;if(u.emLuta&&!u.lutava&&Math.random()<.5)SOM.voz(u,'grito');u.lutava=u.emLuta;
 if(soldado(u)){u.semLuta=u.emLuta?0:(u.semLuta||0)+dt;if(u.hp<u.max&&descansa(u))u.hp=Math.min(u.max,u.hp+u.max*.02*dt);}
 if(u.kx||u.kz){u.x+=u.kx*dt;u.z+=u.kz*dt;const q=Math.exp(-dt*9);u.kx*=q;u.kz*=q;if(Math.abs(u.kx)+Math.abs(u.kz)<.05)u.kx=u.kz=0;}
 if(alvo){
  const d=Math.hypot(alvo.x-u.x,alvo.z-u.z);
  if(d>(u.defende?2.65:u.mov?1.75:2.1)&&u.atkT<0)mover(u,alvo.x,alvo.z,dt);
  else{u.mov=false;const gi=girar(u,Math.atan2(alvo.x-u.x,alvo.z-u.z),dt,9);if(u.atkT<0&&u.cd<=0&&gi<.6){u.atkT=0;u.hit=false;u.alvo=alvo;}}
 }else if(u.tipo==='aqueu'){
  const casa=F[u.f].rei,p=vivos(e=>soldado(e)&&hostis(e.f,u.f)).find(e=>Math.hypot(e.x-u.x,e.z-u.z)<5);
  if(p&&!batedor(u)&&!(u.job&&u.job.kind==='levar')){u.noPosto=false;mover(u,casa.x,casa.z,dt,4.2);}
  else if(u.job&&u.job.kind==='levar'){const d=F[u.job.para].rei;if(F[u.f].estado==='guerra'&&u.f!==S.jog||F[u.job.para].estado==='guerra'&&u.job.para!==S.jog){morrerSem(u);return;}
   if(mover(u,d.x+1.5,d.z+1.5,dt,2.9)||Math.hypot(u.x-d.x-1.5,u.z-d.z-1.5)<1){F[u.job.para][u.job.res]+=u.job.n;
    const outro=u.f===S.jog?u.job.para:u.f;if(outro!==S.jog&&(u.f===S.jog||u.job.para===S.jog)){amizade(outro,1);}
    if(u.job.para===S.jog)log('Chegam '+u.job.n+' de '+NOMES[u.job.res]+' de '+F[u.f].n+'.','g');
    morrerSem(u);return;}}
  else if(u.job&&u.job.kind==='trab'){const b=u.job.b;if(!b.g.parent||b.r.dono!==u.f){u.job=null;u.noPosto=false;if(b.trab===u)b.trab=null;}else if(mover(u,b.slot.x+1.3,b.slot.z+1.1,dt,2.8)||Math.hypot(u.x-b.slot.x-1.3,u.z-b.slot.z-1.1)<.9){u.mov=false;u.noPosto=true;girar(u,Math.atan2(b.slot.x-u.x,b.slot.z-u.z),dt,4);}else u.noPosto=false;}
  else if(u.job&&u.job.kind==='explorar')para(u.f,()=>{const r=REG[u.job.r];if(r.explorado){r.batedor=false;u.job={kind:'voltar'};}else if(mover(u,r.x,r.z,dt,4.2)||Math.hypot(r.x-u.x,r.z-u.z)<6){r.explorado=true;r.batedor=false;u.job={kind:'voltar'};log(r.nome+' explorada.','o');SOM.tocar('descoberta',{vol:.5});recolor();painelSujo=true;gatilho('explorar',r.i);}});
  else if(u.job&&u.job.kind==='voltar'){if(mover(u,casa.x+2,casa.z+2,dt,4.2)||Math.hypot(casa.x-u.x,casa.z-u.z)<6)u.job=null;}
  else if(u.job&&u.job.kind==='treinar'){const b=u.job.b;if(mover(u,b.slot.x,b.slot.z+1.4,dt)||Math.hypot(u.x-b.slot.x,u.z-b.slot.z-1.4)<1.2){u.mov=false;u.job.t+=dt;if(u.job.t>2.5){morrerSem(u);unidade('hoplita',u.x,u.z,{f:u.f,comprado:true});posicionarExercito(u.f,F[u.f].exReg,false);if(humano(u.f)){para(u.f,()=>log('Um novo hoplita se junta ao exército.','g'));painelSujo=true;}return;}}}
  else{u.vagar-=dt;if(!u.dest||u.vagar<0){u.vagar=3+rnd()*5;const a=rnd()*6.3,d=3.4+rnd()*4;let x=casa.x+Math.cos(a)*d,z=casa.z+Math.sin(a)*d;if(altura(x,z)<.3){x=casa.x*2-x;z=casa.z*2-z;}u.dest={x,z};u.vagar=4+rnd()*9;}if(mover(u,u.dest.x,u.dest.z,dt,1.4))u.mov=false;}
 }else if(u.raid){
  const R=u.raid,r=REG[R.r];
  if(R.fase!=='volta'&&r.dono==='t'&&!r.toma){if(vivos(o=>o.casa===r.i).length<4){const a=R.lug*2.4,d=1.6*Math.sqrt(R.lug);u.raid=null;u.casa=r.i;u.posto={x:r.x+Math.cos(a)*d,z:r.z+Math.sin(a)*d};}else R.fase='volta';}
  else if(R.fase==='ida'||R.fase==='cerco'){const a=R.lug*2.4,d=1.5*Math.sqrt(R.lug),lx=r.x+Math.cos(a)*d,lz=r.z+Math.sin(a)*d;if(mover(u,lx,lz,dt)||Math.hypot(u.x-lx,u.z-lz)<1){u.mov=false;R.fase='cerco';}
   if(R.fase==='cerco'){R.t+=dt;if(R.t>60||!r.dono)R.fase='volta';}}
  else if(mover(u,TX-11,TZ,dt)||Math.hypot(u.x-TX+11,u.z-TZ)<3){morrerSem(u);return;}
 }else{const d=Math.hypot(u.x-u.posto.x,u.z-u.posto.z);if(d>(u.indo?.3:.9)){u.indo=true;mover(u,u.posto.x,u.posto.z,dt,u.ritmo);}else{u.indo=false;u.mov=false;if(u.posto.dir!==undefined)girar(u,u.posto.dir,dt,2.5);}}
 if(!u.mov)u.vx=u.vz=0;
 // Golpe de lança: recua, estoca, volta. O dano entra no meio.
 if(u.atkT>=0){u.atkT+=dt/.55;if(!u.hit&&u.atkT>.5){u.hit=true;const a=u.alvo;if(a&&!a.morto&&Math.hypot(a.x-u.x,a.z-u.z)<(u.defende?2.8:2.6)){SOM.tocar(u.f==='t'?(rnd()<.5?'espada':'escudo'):(rnd()<.55?'lanca':'espada'),{x:u.x,z:u.z,vol:.32,int:.07});VIDA.golpe(a.x,a.z,soldado(u));{const dx=a.x-u.x,dz=a.z-u.z,d=Math.hypot(dx,dz)||1;const kb=a.defende?.6:1.9;a.kx=dx/d*kb;a.kz=dz/d*kb;a.flash=.18;a.levou=.4;}ferir(a,ataque(u)*(.8+rnd()*.4));}}if(u.atkT>=1){u.atkT=-1;u.cd=(.45+rnd()*.5)*(pod(u.f).ordem>0?.6:1);}}
}
// Sai do mapa sem animação de morte (treino, entrega, volta para Troia).
function morrerSem(u){u.morto=true;scene.remove(u.fig.root);U.splice(U.indexOf(u),1);}
// Afasta quem se amontoa.
function separar(dt){const kS=Math.min(1,dt*9);for(let a=0;a<U.length;a++){const p=U[a];if(p.morto)continue;const sp=soldado(p);for(let b=a+1;b<U.length;b++){const q=U[b];if(q.morto)continue;const dx=q.x-p.x,dz=q.z-p.z;if(Math.abs(dx)>1.4||Math.abs(dz)>1.4)continue;
 const D=sp&&soldado(q)?1.4:1,d=Math.hypot(dx,dz);if(d>0&&d<D){const k=(D-d)/2/d*kS;p.x-=dx*k;p.z-=dz*k;q.x+=dx*k;q.z+=dz*k;}}}}

// Escolhe a animação pelo que a pessoa faz de fato; a passada segue a distância andada.
let quadroN=0;
function animarTropa(u,dt){
 const f=u.fig;if(!u.morto)f.root.position.set(u.x,chao(u.x,u.z),u.z),f.root.rotation.y=u.face;
 if(dt<=0)return;
 const v=Math.hypot(u.x-(u.ax??u.x),u.z-(u.az??u.z))/dt;u.ax=u.x;u.az=u.z;u.sp=lerp(u.sp||0,v,Math.min(1,dt*10));if(u.levou>0)u.levou-=dt;
 if(!u.morto){const T=TROPA.tocar,tr=u.tipo==='aqueu',n=u.sp/f.esc;
  if(u.atkT>=0){if(!u.gA){u.gA=true;T(f,['golpeA','golpeB','golpeC'][(Math.random()*3)|0],{uma:true,dur:.6,fade:.1});}}
  else{u.gA=false;
   if(u.mov&&n>.25){u.corre=n>(u.corre?2.1:2.7);const c=u.carga?'carregar':u.corre?'correr':tr?'andar':'marchar';T(f,c,{ts:Math.max(.5,Math.min(1.9,n/TROPA.PASSOS[c])),fade:.25});}
   else if(u.levou>0&&!tr){if(f.cur!=='bloqueio')T(f,'bloqueio',{uma:true,dur:.4,fade:.08});}
   else if(u.emLuta||u.defende)T(f,'parado',{fade:.2});
   else if(tr&&u.noPosto&&u.job&&u.job.b&&!['pesca','altar'].includes(u.job.b.t))T(f,'trabalhar',{ts:u.job.b.t==='fazenda'?.75:.9,fade:.3});
   else if(!u.mov)T(f,tr?'ocioso':'guarda',{fade:.35});}}
 // Fora da tela não gasta; de muito longe, atualiza um quadro sim, outro não.
 u.mdt=(u.mdt||0)+dt;const longe=Math.abs(u.x-cam.x)>cam.d*1.5||Math.abs(u.z-cam.z)>cam.d*1.7;if(!f.root.visible||longe){if(u.mdt>.5){f.mix.update(u.mdt);u.mdt=0;}return;}
 if(cam.d>60&&((u.nq=u.nq??(Math.random()*2|0))+quadroN)%2)return;f.mix.update(u.mdt);u.mdt=0;
}
function animar(u,dt){
 if(u.fig.mix)return animarTropa(u,dt);
 const f=u.fig;if(u.morto)return;
 const moving=u.mov;u.ph+=dt*(moving?u.vel*2.6:1.6);
 const s=Math.sin(u.ph);
 f.legL.rotation.x=moving?s*.65:0;f.legR.rotation.x=moving?-s*.65:0;f.body.position.y=moving?Math.abs(Math.cos(u.ph))*.06:0;
 let ar=moving?-s*.45-.2:-.35,phi=0,lean=0;
 if(u.tipo==='aqueu'){ar=moving?-s*.5:-.1;if(u.carga)ar=-2.9;if(u.noPosto&&!moving){const a=(u.ph*.55)%1;ar=a<.7?lerp(-.2,-2.7,a/.7):lerp(-2.7,-.2,(a-.7)/.3);lean=.12;}}
 if(u.atkT>=0){const a=u.atkT;ar=a<.4?lerp(-.6,-.15,a/.4):a<.6?lerp(-.15,-1.55,(a-.4)/.2):lerp(-1.55,-.6,(a-.6)/.4);phi=Math.PI/2;lean=a>.4&&a<.75?.18:0;}
 f.armR.rotation.x=ar;if(soldado(u))f.hand.rotation.x=phi-ar;else f.hand.rotation.x=-ar*.2+(u.noPosto?1:0);
 if(u.carga){f.armL.rotation.x=-2.9;}
 f.body.rotation.x=lean;f.body.position.z=u.atkT>=0&&u.atkT>.4&&u.atkT<.8?.28*Math.sin((u.atkT-.4)/.4*Math.PI):0;
 if(soldado(u)&&!moving&&u.atkT<0&&u.alvo&&!u.alvo.morto)f.armL.rotation.x=-1.05;else if(soldado(u)&&!u.carga)f.armL.rotation.x=-.6;
 const y=chao(u.x,u.z);f.root.position.set(u.x,y,u.z);f.root.rotation.y=u.face;
 if(u.flash>0){u.flash-=dt;f.body.position.y+=.06;f.body.rotation.x-=.25;}
}

// ---------- Herói do jogador: retrato e poder
const BAR=$('#herois'),HTAG={};
for(const h in HER){const t=document.createElement('div');t.className='htag';t.textContent=HER[h].n;t.hidden=true;$('#labels').append(t);HTAG[h]=t;}
function montarHeroi(){
 const h=J().heroi;BAR.innerHTML='';const d=document.createElement('div');d.className='heroi';d.dataset.h=h;
 d.innerHTML='<button class="rosto" type="button" title="Escolher '+HER[h].n+' (dois cliques: ver no mapa)"><img src="assets/identidade/avatar-'+HER[h].av+'.webp" alt=""><span class="vida"><i></i></span></button><b>'+HER[h].n+'</b><button class="poder" type="button" title="'+HER[h].d+'">'+HER[h].p+'<small></small></button>';
 BAR.append(d);
 for(const k in HTAG)HTAG[k].style.background='#'+F[HER[k].f].cor.toString(16).padStart(6,'0')+'dd';
}
BAR.addEventListener('click',e=>{const d=e.target.closest('.heroi');if(!d)return;const h=d.dataset.h,u=vivos(x=>x.tipo===h)[0];
 if(e.target.closest('.rosto')){if(u){const t=performance.now();if(t-(d._t||0)<350){cam.tx=u.x;cam.tz=u.z;cam.td=Math.min(cam.td,34);}d._t=t;escolherTropa([u],e.shiftKey);}return;}
 if(e.target.closest('.poder'))poder(h);});
function poder(h){if(HER[h].f!==S.jog)return;if(NET==='c'){mandar({c:'pd'});return;}if(S.cd[h]>0)return;SOM.tocar({odisseu:'revelar',ajax:'escudo',aquiles:'espada',menelau:'lanca',chefe:'escudo'}[h]||'escudo',{vol:.6,dur:3});
 const u=vivos(x=>x.tipo===h)[0];if(!u||S.cd[h]>0||!S.jogando||S.cena)return;
 if(h==='chefe'){S.ordem=10;banner('Agamêmnon: avante!');}
 else if(h==='ajax'){S.escudo=10;banner('Ájax ergue o escudo de sete couros');}
 else if(h==='aquiles'){S.furia=10;banner('A fúria de Aquiles');}
 else if(h==='odisseu'){let n=0;for(const r of donos())for(const a of ADJ[r.i])if(!REG[a].explorado){REG[a].explorado=true;n++;}if(!n)for(const r of REG)if(!r.explorado&&[...ADJ[r.i]].some(a=>REG[a].explorado)){r.explorado=true;n++;}recolor();painelSujo=true;banner(n?'Os batedores de Odisseu voltam':'Não há mais terras escondidas por perto');if(n)log('Odisseu revela '+n+' terra'+(n>1?'s':'')+'.','o');}
 else if(h==='menelau'){exercito(S.jog).forEach(x=>x.hp=x.max);banner('Por Helena!');log('Menelau reanima o exército: todos curados.','g');}
 S.cd[h]=HER[h].cd;hudHerois();
}
function hudHerois(){if(DEST)return;
 for(const d of BAR.children){const h=d.dataset.h,u=vivos(x=>x.tipo===h)[0],b=d.querySelector('.poder'),sm=b.querySelector('small');
  d.classList.toggle('caido',!u);d.querySelector('.vida i').style.width=(u?u.hp/u.max*100:0)+'%';
  const ativo={chefe:S.ordem,ajax:S.escudo,aquiles:S.furia}[h]>0;d.classList.toggle('ativo',ativo);
  b.disabled=!u||S.cd[h]>0;sm.textContent=!u?'nas naus, volta em '+Math.ceil(S.volta[h]||0)+' s':ativo?'em ação':S.cd[h]>0?'pronto em '+Math.ceil(S.cd[h])+' s':'pronto';}
}

// ---------- Cenas pintadas: chegam com a exploração, a conquista e o calendário; pausam o tempo e pedem uma escolha.
const NH=()=>HER[J().heroi].n;
const CENAS=[
 {quando:'explorar',r:RI('Cabo Sigeu'),art:'identidade/cena-naufragos',olho:'Cabo Sigeu',t:'Náufragos na areia',txt:()=>'Uma nau se partiu na tempestade. Doze homens agarram os destroços, e a carga boia entre eles: tábuas, ânforas, cordas.',ops:[
  {n:'Recolher os homens',d:'+3 aqueus, −20 de comida',f:()=>{J().comida=Math.max(0,J().comida-20);const rb=REG[RI('Cabo Sigeu')];for(let k=0;k<3;k++)unidade('aqueu',rb.x+rnd()*2,rb.z+rnd()*2,{f:S.jog});return'Os náufragos se juntam ao seu povo.';}},
  {n:'Salvar a carga',d:'+40 de madeira',f:()=>{J().madeira+=40;return'As tábuas da nau partida viram lenha e estacas.';}}]},
 {quando:'explorar',r:RI('Bosque dos Freixos'),art:'identidade/cena-pegadas',olho:'Bosque dos Freixos',t:'Pegadas frescas',txt:()=>'O batedor se agacha sobre a lama. "Sandálias troianas, de hoje cedo. Foram para o sul, para as colinas."',ops:[
  {n:'Seguir as pegadas',d:'revela o Bosque de Cila e a Calicolone',f:()=>{for(const n of['Bosque de Cila','Calicolone'])REG[RI(n)].explorado=true;recolor();return'As pegadas levam às colinas do sul.';}},
  {n:'Cortar os freixos',d:'+25 de madeira',f:()=>{J().madeira+=25;return'Os freixos viram cabos de lança.';}}]},
 {quando:'explorar',r:RI('Calicolone'),art:'identidade/cena-velho-pedras',olho:'Calicolone',t:'O velho das pedras',txt:()=>'Um pastor velho, sentado entre pedras verdes, pede pão. "Dou-vos o caminho do cobre, se me derdes de comer."',ops:[
  {n:'Dar pão ao velho',d:'−15 de comida; a mina daqui rende o dobro',f:()=>{J().comida=Math.max(0,J().comida-15);REG[RI('Calicolone')].veio=true;return'O velho aponta o veio de cobre na encosta.';}},
  {n:'Mandá-lo embora',d:'nada muda',f:()=>'O velho some entre as pedras.'}]},
 {quando:'explorar',r:RI('Túmulo de Ilo'),art:'identidade/cena-mirante',olho:'Túmulo de Ilo',t:'Do alto do túmulo',txt:()=>'Do túmulo do velho rei se vê a planície inteira, as muralhas de Troia e os fogos das sentinelas.',ops:[
  {n:'Contar os guardas',d:'revela todas as terras de Troia',f:()=>{for(const r of REG)if(r.dono==='t')r.explorado=true;recolor();return NH()+' conta cada lança nas colinas de Troia.';}},
  {n:'Honrar o morto',d:'+20 de glória',f:()=>{J().gloria+=20;return'O vinho escorre sobre a pedra do túmulo.';}}]},
 {quando:'tomar',r:RI('Templo de Apolo Timbreu'),art:'identidade/cena-criseida',olho:'Templo de Apolo',t:'Criseida, filha do sacerdote',txt:()=>'No templo, seus soldados acham Criseida. '+(S.jog==='mic'?'Você a quer como prêmio.':'Agamêmnon manda dizer que ela é dele.')+' O pai, sacerdote de Apolo, implora pela filha.',ops:[
  {n:'Devolvê-la ao pai',d:'+30 de glória',f:()=>{J().gloria+=30;return'O sacerdote abençoa seu povo em nome de Apolo.';}},
  {n:()=>S.jog==='mic'?'Ficar com ela':'Entregá-la a Agamêmnon',d:()=>S.jog==='mic'?'+30 de bronze, mas Apolo manda a peste: seu povo come mais por uma estação':'Micenas fica sua amiga (+25), mas Apolo manda a peste ao seu povo',f:()=>{if(S.jog==='mic')J().bronze+=30;else amizade('mic',25);S.peste=DUR;return'Apolo se enfurece. A peste entra no acampamento.';}}]},
 {quando:'inverno',r:-1,art:'identidade/cena-fogueiras',olho:'O primeiro inverno',t:'Fogueiras na praia',txt:()=>'A chuva fria chega do mar. Seus homens se juntam em volta das fogueiras e olham para as naus. Alguns falam em voltar para casa.',ops:[
  {n:'Dobrar a ração',d:'−25 de comida; seu exército luta mais forte neste inverno',f:()=>{J().comida=Math.max(0,J().comida-25);S.atena=Math.max(S.atena,DUR);return'De barriga cheia, ninguém fala em ir embora.';}},
  {n:()=>NH()+' fala aos homens',d:'+15 de glória',f:()=>{J().gloria+=15;return'"Viemos por Troia, e sem Troia não voltamos."';}}]},
 {quando:'briseida',r:-1,art:'identidade/heroi-aquiles',olho:'A ira de Aquiles',t:'A briga por Briseida',
  txt:()=>S.jog==='mic'?'Você devolveu Criseida ao pai e exige outro prêmio: Briseida, a cativa de Aquiles. Aquiles põe a mão na espada diante de todos os reis.'
   :S.jog==='fti'?'Os arautos de Agamêmnon vêm à sua tenda buscar Briseida, o seu prêmio. Os reis olham, esperando o que você vai fazer.'
   :'Agamêmnon tirou Briseida de Aquiles. Os dois gritam diante de todos os reis, e cada um espera que você fique do lado dele.',
  ops:[
  {n:()=>S.jog==='mic'?'Tomar Briseida':S.jog==='fti'?'Entregá-la e engolir a ofensa':'Ficar com Agamêmnon',
   d:()=>S.jog==='mic'?'+25 de glória; Aquiles fica hostil e recolhe os mirmidões às tendas por 2 estações':S.jog==='fti'?'Micenas fica sua amiga (+20); você perde 15 de glória':'Micenas +25, Ftia −30; Aquiles recolhe os mirmidões por 2 estações',
   f:()=>{if(S.jog==='mic'){J().gloria+=25;amizade('fti',-45);F.fti.recolhido=DUR*2;return'Aquiles se recolhe às tendas. Os mirmidões não lutam mais.';}
    if(S.jog==='fti'){amizade('mic',20);J().gloria=Math.max(0,J().gloria-15);return'Briseida vai embora com os arautos. Você não diz nada.';}
    amizade('mic',25);amizade('fti',-30);F.fti.recolhido=DUR*2;return'Aquiles se recolhe às tendas. Os mirmidões não lutam mais.';}},
  {n:()=>S.jog==='mic'?'Deixar Briseida com Aquiles':S.jog==='fti'?'Recolher-se às tendas':'Defender Aquiles',
   d:()=>S.jog==='mic'?'Ftia +30, mas os outros reis acham que você cedeu (−10)':S.jog==='fti'?'+30 de glória; Micenas fica hostil (−45)':'Ftia +25, Micenas −25',
   f:()=>{if(S.jog==='mic'){amizade('fti',30);for(const g of GREGOS)if(g!=='mic'&&g!=='fti')amizade(g,-10);return'Aquiles guarda a espada. Os outros reis cochicham.';}
    if(S.jog==='fti'){J().gloria+=30;amizade('mic',-45);return'Você fica nas tendas, tocando a lira. Sem você, os gregos sofrem.';}
    amizade('fti',25);amizade('mic',-25);return'Agamêmnon recua, furioso. Aquiles não esquece quem o defendeu.';}}]}
];
const fila=[];
const val=v=>typeof v==='function'?v():v;
function gatilho(q,ri){if(DUELO)return;for(const c of CENAS)if(c.quando===q&&c.r===ri&&!S.vistas[c.t]){S.vistas[c.t]=1;fila.push(c);}if(!S.cena)abrirCena();}
function abrirCena(){if(fila.length&&!S.cena)SOM.tocar('encontro',{vol:.5});
 const c=fila.shift();if(!c)return;S.cena=c;const el=$('#cena'),q=HER[J().heroi];
 el.querySelector('img.arte').src='assets/'+c.art+'.webp';
 el.querySelector('.olho').textContent=c.olho;el.querySelector('h2').textContent=c.t;el.querySelector('p').textContent=val(c.txt);
 const qm=el.querySelector('.quem');qm.querySelector('img').src='assets/identidade/avatar-'+q.av+'.webp';qm.querySelector('span').textContent='Você é '+q.n+', rei de '+J().n;
 el.querySelector('.ops').innerHTML=c.ops.map((o,k)=>'<button type="button" data-k="'+k+'">'+val(o.n)+'<small>'+val(o.d)+'</small></button>').join('');
 el.hidden=false;el.querySelector('.ops button').focus();
}
$('#cena').addEventListener('click',e=>{const b=e.target.closest('.ops button');if(!b||!S.cena)return;const txt=S.cena.ops[+b.dataset.k].f();log(txt,'o');S.cena=null;$('#cena').hidden=true;painelSujo=true;hud();abrirCena();});

// ---------- Fim: quem tomou o portão e quem tem mais glória.
function fim(vitoria,quem){SOM.tocar(vitoria?'vitoria':'queda',{vol:.6,dur:8});
 if(S.fim)return;S.fim=true;S.jogando=false;
 const rank=GREGOS.map(f=>[f,Math.floor(F[f].gloria)]).sort((a,b)=>b[1]-a[1]);
 const lista='<ol class="rank">'+rank.map(([f,g])=>'<li'+(f===S.jog?' class="eu"':'')+'><b>'+F[f].n+'</b> · '+HER[F[f].heroi].n+'<span>'+g+' de glória</span></li>').join('')+'</ol>';
 $('#over').hidden=false;
 $('#over').firstElementChild.innerHTML=vitoria?'<h1>As Portas Ceias caíram</h1><p>'+(quem===S.jog?'Seu exército':'O exército de '+F[quem].n)+' tomou o portão no ano '+S.ano+'. Ílion se tranca atrás das muralhas: só um truque abrirá a cidade.</p><p>'+(rank[0][0]===S.jog?'Você é o rei mais glorioso diante de Troia.':'O rei mais glorioso é '+HER[F[rank[0][0]].heroi].n+', de '+F[rank[0][0]].n+'.')+'</p>'+lista+'<button id="go" type="button">Continuar olhando o mapa</button>':'<h1>Derrota</h1><p>'+quem+'</p>'+lista+'<button id="go" type="button" onclick="location.reload()">Tentar de novo</button>';
 if(vitoria)$('#go').onclick=()=>{$('#over').hidden=true;};
 objetivo();
}


// ---------- Sons: os arquivos da biblioteca do jogo (assets/audio/sfx, Pixabay) e alguns sintetizados na hora (machado, martelo, vento).
// O volume cai com a distância até o ponto que a câmera olha; cada som tem um intervalo mínimo para não virar ruído.
const SOM=(()=>{
 const KEY='ilia-audio-enabled-v1';let ligado=true;try{const v=localStorage.getItem(KEY);if(v!==null)ligado=JSON.parse(v);}catch(e){}
 let ctx=null,mestre=null,efeitos=null,amb=null,musica=null;const buf={},carregando={},ultimo={};
 const BASE='../assets/audio/sfx/';
 function abrir(){if(ctx)return ctx;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;ctx=new AC();setTimeout(()=>vozesCarregar(),0);
  mestre=ctx.createGain();mestre.gain.value=ligado?1:0;mestre.connect(ctx.destination);
  efeitos=ctx.createGain();efeitos.gain.value=.8;efeitos.connect(mestre);amb=ctx.createGain();amb.gain.value=1;amb.connect(mestre);
  for(const n of['espada','lanca','escudo','flecha','tropa-cai','comando','marcha','descoberta','acampamento','feito','cronica','encontro','caixa','favor','corneta','troianos','tambores-guerra','revelar','deus-atena','peste','vitoria','queda'])carregar(n);
  ambiente();return ctx;}
 function carregar(n){if(buf[n]||carregando[n])return;carregando[n]=1;fetch(BASE+n+'.mp3').then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(a=>ctx.decodeAudioData(a)).then(b=>{buf[n]=b;}).catch(()=>{});}
 // Volume pela distância até o centro da tela (e um pouco pelo zoom).
 const _p=new THREE.Vector3();
 function perto(x,z){if(x===undefined)return 1;_p.set(x,Math.max(0,altura(x,z)),z).project(camera);const m=Math.max(Math.abs(_p.x),Math.abs(_p.y));if(_p.z>1||m>1.05)return 0;
  return (1-.45*m*m)*Math.max(.35,Math.min(1,46/cam.d));}
 function tocar(n,o={}){if(DEST){if(o.x===undefined)EVENTOS.push(['s',n,o.vol??.6,o.dur,o.int??.15]);return;}try{tocar0(n,o);}catch(e){}}
 function tocar0(n,o){if(!ctx||!ligado)return;const g0=(o.vol??.6)*perto(o.x,o.z);if(g0<.03)return;
  const agora=ctx.currentTime;if(ultimo[n]&&agora-ultimo[n]<(o.int??.15))return;ultimo[n]=agora;
  if(SINT[n])return SINT[n](g0);const b=buf[n];if(!b)return;
  const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;s.playbackRate.value=o.tom??(.94+Math.random()*.12);g.gain.value=g0;if(o.corte){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=o.corte;s.connect(f);f.connect(g);}else s.connect(g);g.connect(efeitos);
  const dur=o.dur??b.duration;s.start(agora,o.ini??0);if(dur<b.duration){g.gain.setValueAtTime(g0,agora+Math.max(0,dur-.6));g.gain.linearRampToValueAtTime(0,agora+dur);s.stop(agora+dur+.05);}}

 // Sintetizados: ruído filtrado com envelope curto.
 function ruido(seg){const b=ctx.createBuffer(1,ctx.sampleRate*seg,ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b;}
 let RU=null;
 function pancada(g0,freq,q,dec,grave){const t=ctx.currentTime;RU=RU||ruido(1);
  const s=ctx.createBufferSource();s.buffer=RU;const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=freq*(.9+Math.random()*.2);f.Q.value=q;const g=ctx.createGain();
  g.gain.setValueAtTime(g0,t);g.gain.exponentialRampToValueAtTime(.001,t+dec);s.connect(f);f.connect(g);g.connect(efeitos);s.start(t,Math.random()*.5);s.stop(t+dec+.02);
  if(grave){const o=ctx.createOscillator(),og=ctx.createGain();o.frequency.setValueAtTime(grave,t);o.frequency.exponentialRampToValueAtTime(grave*.5,t+.12);og.gain.setValueAtTime(g0*.9,t);og.gain.exponentialRampToValueAtTime(.001,t+.16);o.connect(og);og.connect(efeitos);o.start(t);o.stop(t+.18);}}
 // Madeira: três ressonâncias que morrem rápido e um toque abafado no início.
 function madeira(g0,t,modos,dec,corte){RU=RU||ruido(1);const d=.96+Math.random()*.08,lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=corte;lp.connect(efeitos);
  modos.forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain(),q=dec/(1+i*.6);o.frequency.value=f*d;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(g0*[.5,.28,.12][i],t+.003);g.gain.exponentialRampToValueAtTime(.0005,t+q);o.connect(g);g.connect(lp);o.start(t);o.stop(t+q+.02);});
  const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=RU;g.gain.setValueAtTime(g0*.35,t);g.gain.exponentialRampToValueAtTime(.0005,t+.03);s.connect(g);g.connect(lp);s.start(t,Math.random()*.5);s.stop(t+.04);}
 // Trabalho: cada obra soa uma vez; os lenhadores, um de cada vez, com longas pausas. Conta em tempo real, então 3x não acelera.
 let proxObra=0,proxLenha=0;
 function trabalho(){if(!S.jogando||!S.vel||S.cena||!ligado)return;const t=ctx.currentTime;
  if(cam.d>60)return;
  if(t>proxObra)for(const r of REG)for(const b of r.ed)if(!b.pronto&&!b.soou&&r.explorado&&perto(b.slot.x,b.slot.z)>0){b.soou=true;proxObra=t+5;proxLenha=Math.max(proxLenha,t+6);tocar('martelo',{x:b.slot.x,z:b.slot.z,vol:.3});return;}
  if(t>proxLenha){const l=[];for(const r of REG)if(r.explorado)for(const b of r.ed)if(b.pronto&&b.t==='lenha'&&b.trab&&b.trab.noPosto&&perto(b.slot.x,b.slot.z)>0)l.push(b);
   if(!l.length)return;const b=l[(Math.random()*l.length)|0];proxLenha=t+14+Math.random()*12;proxObra=Math.max(proxObra,t+3.5);tocar('machado',{x:b.slot.x,z:b.slot.z,vol:.26});}}
 // Fogueira: estalos baixos e irregulares sobre um sopro grave, só com a fogueira na tela.
 let gFogo=null;
 function fogueira(){const n=ctx.sampleRate*9,b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);let y=0;for(let i=0;i<n;i++){y+=((Math.random()*2-1)-y)*.04;d[i]=y*.35;}
  for(let k=0;k<38;k++){const i0=(Math.random()*(n-900))|0,a=.08+Math.random()*Math.random()*.4,c=60+Math.random()*200;for(let i=0;i<800;i++)d[i0+i]+=(Math.random()*2-1)*a*Math.exp(-i/c);}
  const s=ctx.createBufferSource(),f=ctx.createBiquadFilter();s.buffer=b;s.loop=true;f.type='lowpass';f.frequency.value=2600;gFogo=ctx.createGain();gFogo.gain.value=0;s.connect(f);f.connect(gFogo);gFogo.connect(amb);s.start();}
 const _f=new THREE.Vector3();
 const SINT={
  // Golpes em série curta, com o ritmo de um homem trabalhando; nunca contínuos.
  machado:g=>{let t=ctx.currentTime+.02;for(let i=0;i<3;i++){madeira(g*(.85+Math.random()*.15),t,[165,390,710],.17,1100);t+=1.05+Math.random()*.15;}},
  martelo:g=>{let t=ctx.currentTime+.02;const v=[.7,.8,1,.6];for(let i=0;i<4;i++){madeira(g*v[i],t,[290,640,1180],.1,1900);t+=.46+Math.random()*.06;}},
  clique:g=>pancada(g*.25,3200,6,.025)
 };
 // Ambiente contínuo: mar (mais alto perto da costa) e vento (mais forte de longe e no inverno).
 let gMar=null,gVento=null,fVento=null;
 function ambiente(){fogueira();
  fetch(BASE+'mar.mp3').then(r=>r.arrayBuffer()).then(a=>ctx.decodeAudioData(a)).then(b=>{const s=ctx.createBufferSource();s.buffer=b;s.loop=true;gMar=ctx.createGain();gMar.gain.value=0;s.connect(gMar);gMar.connect(amb);s.start();}).catch(()=>{});
  const s=ctx.createBufferSource();s.buffer=ruido(4);s.loop=true;fVento=ctx.createBiquadFilter();fVento.type='lowpass';fVento.frequency.value=420;gVento=ctx.createGain();gVento.gain.value=0;s.connect(fVento);fVento.connect(gVento);gVento.connect(amb);s.start();
 }
 function quadro(t){if(!ctx)return;trabalho();
  if(gFogo){let m=0;if(S.jogando&&cam.d<60)for(const f of FOGOS){f.getWorldPosition(_f);m=Math.max(m,perto(_f.x,_f.z));}gFogo.gain.value+=(m*.22-gFogo.gain.value)*.04;}
  if(gMar){const dc=Math.abs(costa(cam.x,cam.z));gMar.gain.value+=((.55*(1-Math.min(1,Math.max(0,(dc-4)/45)))*(1-Math.min(.6,(cam.d-30)/150)))-gMar.gain.value)*.05;}
  if(gVento){const alvo=.018+Math.min(.05,cam.d/2600)+(inverno()?.05:0)+Math.sin(t/3100)*.008;gVento.gain.value+=(alvo-gVento.gain.value)*.03;fVento.frequency.value=380+Math.sin(t/1700)*120+(inverno()?160:0);}}
 function alternar(){ligado=!ligado;try{localStorage.setItem(KEY,JSON.stringify(ligado));}catch(e){}abrir();if(mestre)mestre.gain.setTargetAtTime(ligado?1:0,ctx.currentTime,.1);botao();}
 function botao(){const b=$('#som');if(b){b.textContent=ligado?'♪ Som':'♪ Mudo';b.setAttribute('aria-pressed',String(ligado));b.classList.toggle('on',ligado);}}
 // O navegador só libera áudio depois de um gesto do jogador.
 addEventListener('pointerdown',()=>abrir(),{once:true});addEventListener('keydown',()=>abrir(),{once:true});
 // Ordem de andar: só passos na terra, com o tinido de metal da gravação filtrado.
 const passos=()=>DEST?DUELO&&EVENTOS.push(['p']):tocar('marcha',{vol:.5,dur:3.2,int:2.5,corte:700});
 // ---- Vozes dos bonecos: gravações em ../assets/audio/vozes/<grupo>/<fala>-<n>.mp3, listadas em vozes.json.
 // Sem o arquivo, a fala simplesmente não toca. Uma fala por vez; gritos e mortes com intervalo próprio.
 const VDIR='../assets/audio/vozes/',GRUPO={chefe:'agamemnon'},vbuf={},vult={};let VMAN=null,falaAte=0;
 const VINT={atacados:25,escolher:.9,mover:.9,atacar:.9,pronto:2,explorar:1.5,grito:1.6,dor:1.2,morte:.5};
 function vozesCarregar(){if(VMAN)return;VMAN={};fetch(VDIR+'vozes.json').then(r=>r.ok?r.json():{}).then(m=>{VMAN=m||{};
  for(const k in VMAN){const L=Array.isArray(VMAN[k])?VMAN[k].map(a=>k.split('/')[0]+'/'+a):Array.from({length:+VMAN[k]||0},(_,i)=>k+'-'+(i+1)+'.mp3');VMAN[k]=L.length;
   L.forEach((arq,i)=>{const n=k+'-'+(i+1);fetch(VDIR+arq).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(a=>ctx.decodeAudioData(a)).then(b=>{vbuf[n]=aparar(b);}).catch(()=>{});});}}).catch(()=>{});}
 // Gravação caseira: corta o silêncio do começo e do fim e leva o pico a 90%.
 function aparar(b){let pk=0;const C=[];for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);C.push(d);for(let i=0;i<d.length;i++)pk=Math.max(pk,Math.abs(d[i]));}
  if(pk<.001)return b;const th=pk*.06,sr=b.sampleRate,d0=C[0];let i0=0,i1=d0.length-1;while(i0<i1&&C.every(d=>Math.abs(d[i0])<th))i0++;while(i1>i0&&C.every(d=>Math.abs(d[i1])<th))i1--;
  i0=Math.max(0,i0-(sr*.04|0));i1=Math.min(d0.length-1,i1+(sr*.18|0));const n=i1-i0+1,o=ctx.createBuffer(b.numberOfChannels,n,sr),k=.9/pk,fi=sr*.12|0;
  C.forEach((d,c)=>{const q=o.getChannelData(c);for(let i=0;i<n;i++)q[i]=d[i0+i]*k*Math.min(1,(n-i)/fi);});return o;}
 function voz(u,fala,o={}){if(!ctx||!ligado||!u||DEST)return;const g=GRUPO[u.tipo]||u.tipo,k=g+'/'+fala,n=VMAN&&VMAN[k];if(!n)return;
  const t=ctx.currentTime,fala1=!['grito','dor','morte'].includes(fala);if(fala1&&t<falaAte)return;if(vult[fala]&&t-vult[fala]<VINT[fala])return;
  const g0=(o.vol??.85)*(fala1?1:perto(u.x,u.z));if(g0<.05)return;
  const b=vbuf[k+'-'+(1+(Math.random()*n|0))];if(!b)return;vult[fala]=t;if(fala1)falaAte=t+b.duration;
  const s=ctx.createBufferSource(),gn=ctx.createGain();s.buffer=b;s.playbackRate.value=fala1?1:.95+Math.random()*.1;gn.gain.value=g0;s.connect(gn);gn.connect(efeitos);s.start(t);}
 // Aviso ao jogador, sem distância: "Estamos sendo atacados". No duelo, vai para a tela de quem é avisado.
 const aviso=k=>{if(DEST){if(DUELO)EVENTOS.push(['v',k]);return;}voz({tipo:'aviso'},k,{vol:.95});};
 return{tocar,passos,quadro,alternar,botao,abrir,voz,vozesCarregar,aviso,vozes:()=>Object.fromEntries(Object.entries(vbuf).map(([k,b])=>[k,+b.duration.toFixed(2)]))};
})();
SOM.botao();

// ---------- Vida no mapa: rebanhos que pastam e andam, cavalos de Troia, gaivotas na costa, fumaça das fogueiras, poeira e faíscas no combate.
const VIDA=(()=>{
 // Partículas: sprites com textura macia, num grupo só.
 const texMacia=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,30);g.addColorStop(0,'#fff');g.addColorStop(.5,'#ffffff88');g.addColorStop(1,'#fff0');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
 const PART=[],LIVRES=[];
 function particula(tipo,x,y,z){
  let p=LIVRES.pop();if(!p){p={s:new THREE.Sprite(new THREE.SpriteMaterial({map:texMacia,transparent:true,depthWrite:false}))};scene.add(p.s);}
  p.tipo=tipo;p.t=0;p.s.visible=true;p.s.position.set(x,y,z);const m=p.s.material;
  if(tipo==='fumaca'){m.color.setHex(0x8c8a86);p.vida=4+Math.random()*2;p.v=[(Math.random()-.5)*.25+.25,.9+Math.random()*.3,(Math.random()-.5)*.25];p.t0=.5;p.t1=2.6;p.op=.42;}
  else if(tipo==='poeira'){m.color.setHex(0xb59a72);p.vida=.9;p.v=[(Math.random()-.5)*1.6,.6+Math.random()*.5,(Math.random()-.5)*1.6];p.t0=.3;p.t1=1.2;p.op=.55;}
  else{m.color.setHex(0xffd27a);p.vida=.35;p.v=[(Math.random()-.5)*7,2+Math.random()*3,(Math.random()-.5)*7];p.t0=.12;p.t1=.05;p.op=1;}
  m.opacity=p.op;PART.push(p);}
 function golpe(x,z,metal){const y=chao(x,z);for(let i=0;i<3;i++)particula('poeira',x+(Math.random()-.5)*.6,y+.15,z+(Math.random()-.5)*.6);if(metal)for(let i=0;i<5;i++)particula('faisca',x,y+1.3,z);}
 // Animais: geometria unida com cor nos vértices.
 const pernas=(cor,x0,z0,h)=>[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>[Gb.cyl,cor,a*x0,h/2,b*z0,0,0,0,.08,h,.08]);
 const GEO={
  ovelha:mesclar([[Gb.sph,0xe9e2d2,0,.55,0,0,0,0,.62,.48,.85],[Gb.sph,0x2a2420,0,.62,.47,0,0,0,.22,.26,.3],...pernas(0x2a2420,.17,.25,.36)]),
  cabra:mesclar([[Gb.sph,0x8a6a48,0,.55,0,0,0,0,.42,.42,.78],[Gb.sph,0x6b5038,0,.8,.42,0,0,0,.2,.24,.3],[Gb.cone,0xd8ccb0,-.06,1.0,.38,-.5,0,0,.04,.2,.04],[Gb.cone,0xd8ccb0,.06,1.0,.38,-.5,0,0,.04,.2,.04],...pernas(0x5a4030,.13,.24,.4)]),
  cavalo:mesclar([[Gb.sph,0x6e4a2e,0,1.05,0,0,0,0,.6,.62,1.45],[Gb.box,0x6e4a2e,0,1.45,.62,-.7,0,0,.26,.7,.3],[Gb.box,0x5e3e26,0,1.75,.92,-.2,0,0,.22,.24,.52],[Gb.box,0x2a1c12,0,1.62,.48,-.7,0,0,.08,.6,.2],[Gb.cyl,0x2a1c12,0,1,-.75,.6,0,0,.06,.6,.06],...pernas(0x4a3020,.2,.5,.85)])
 };
 const BICHOS=[],MODB={},MODB_ARQ_FALHOU={},MODB_ARQ={ovelha:'ovelha',cabra:'ovelha',vaca:'vaca',cavalo:'cavalo'},ALT_B={ovelha:.95,cabra:.85,vaca:1.5,cavalo:1.85};
 function rebanho(tipo,cx,cz,n,raio){for(let i=0;i<n;i++){const a=Math.random()*6.3,d=Math.random()*raio,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;if(altura(x,z)<.4)continue;
  const m=new THREE.Mesh(GEO[tipo]||GEO.ovelha,MATV);m.castShadow=!LEVE;m.scale.setScalar(tipo==='cavalo'?.9:1);m.visible=!MODB_ARQ[tipo];scene.add(m);
  const b={m,tipo,x,z,cx,cz,raio,face:Math.random()*6.3,alvo:null,pausa:Math.random()*5,ph:Math.random()*6,vel:tipo==='cavalo'?1.1:tipo==='vaca'?.4:.45};BICHOS.push(b);if(MODB[MODB_ARQ[tipo]])vestir(b);}}
 // Modelos 3D com esqueleto e animação (Quaternius, CC0): ovelha, vaca e cavalo; a cabra é a ovelha de pelo escuro.
 // Enquanto não carregam (ou se faltarem), ficam os bichos de formas simples.
 function vestir(b){const g=MODB[MODB_ARQ[b.tipo]],o=THREE.SkeletonUtils.clone(g.scene),raiz=new THREE.Group();raiz.add(o);
  o.scale.setScalar(ALT_B[b.tipo]/g.altura);
  o.traverse(m=>{if(!m.isMesh)return;m.castShadow=!LEVE;m.frustumCulled=false;
   if(b.tipo==='cabra'){m.material=m.material.clone();if(m.material.color.r>.5)m.material.color.setHex(0x7a5a3c);}});
  const mix=new THREE.AnimationMixer(o),ac={};for(const c of g.animations)ac[c.name]=mix.clipAction(c);
  const p=ac.Idle||ac.Walk;if(p){p.play();p.time=Math.random()*p.getClip().duration;}
  scene.remove(b.m);b.m=raiz;b.mix=mix;b.ac=ac;b.cur=p;b.acum=0;scene.add(raiz);}
 if(THREE.GLTFLoader&&THREE.SkeletonUtils)for(const n of['ovelha','vaca','cavalo'])new THREE.GLTFLoader().load('assets/bichos/'+n+'.glb',g=>{
  const bb=new THREE.Box3().setFromObject(g.scene);g.altura=Math.max(.01,bb.max.y-bb.min.y);MODB[n]=g;
  for(const b of BICHOS)if(MODB_ARQ[b.tipo]===n&&!b.mix)vestir(b);},undefined,()=>{for(const b of BICHOS)if(MODB_ARQ[b.tipo]===n)b.m.visible=true;MODB_ARQ_FALHOU[n]=1;});
 for(const R of REG){if(R.camp||R.i===ILION)continue;const t=R.tipo,h=hash(R.x,R.z);
  if(t==='planicie'||t==='santuario'){const tr=R.dono==='t'||R.x>20;rebanho(tr?'cavalo':'ovelha',R.x+4,R.z+3,tr?4:5,4.5);if(!tr||h<.5)rebanho(tr?'cavalo':'vaca',R.x-5,R.z-2,tr?1:2,3);}
  else if(t==='colina'||t==='montanha')rebanho('cabra',R.x-3,R.z+2,4,4);
  else if(t==='rio'&&h<.5)rebanho('ovelha',R.x+3,R.z-3,4,3.5);}
 // Gaivotas: duas asas finas que batem enquanto circulam sobre a costa.
 const asa=new THREE.BufferGeometry();asa.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.55,.12,-.12,0,0,-.25, 0,0,0,.55,.12,-.12,0,0,-.25],3));asa.computeVertexNormals();
 const AVES=[],mAve=new THREE.MeshBasicMaterial({color:0xf2f2ee,side:THREE.DoubleSide});
 for(let i=0;i<16;i++){const c=REG[i%5],g=new THREE.Mesh(asa.clone(),mAve);scene.add(g);AVES.push({g,cx:c.x+(Math.random()-.5)*20,cz:c.z-6+(Math.random()-.5)*10,r:5+Math.random()*7,a:Math.random()*6.3,h:7+Math.random()*5,v:(.25+Math.random()*.2)*(Math.random()<.5?-1:1),ph:Math.random()*6});}
 let tFumo=0;
 function quadro(dt,raw,now){
  // fumaça das fogueiras e altares que estão na tela
  tFumo-=raw;if(tFumo<=0){tFumo=.22;for(const f of FOGOS){const p=f.getWorldPosition(_vf);if(Math.abs(p.x-cam.x)<cam.d*1.2&&Math.abs(p.z-cam.z)<cam.d*1.2)particula('fumaca',p.x,p.y+.5,p.z);}}
  for(let i=PART.length-1;i>=0;i--){const p=PART[i];p.t+=raw;const k=p.t/p.vida;if(k>=1){p.s.visible=false;PART.splice(i,1);LIVRES.push(p);continue;}
   if(p.tipo==='faisca')p.v[1]-=raw*14;p.s.position.x+=p.v[0]*raw;p.s.position.y+=p.v[1]*raw;p.s.position.z+=p.v[2]*raw;
   p.s.scale.setScalar(lerp(p.t0,p.t1,k));p.s.material.opacity=p.op*(1-k)*(p.tipo==='fumaca'?Math.min(1,k*5):1);}
  // bichos: andam até um ponto, pastam, andam de novo
  for(const b of BICHOS){if(dt>0){
    if(b.pausa>0){b.pausa-=dt;}else{if(!b.alvo){const a=Math.random()*6.3,d=Math.random()*b.raio;b.alvo=[b.cx+Math.cos(a)*d,b.cz+Math.sin(a)*d];if(altura(b.alvo[0],b.alvo[1])<.4)b.alvo=null;}
     if(b.alvo){const dx=b.alvo[0]-b.x,dz=b.alvo[1]-b.z,d=Math.hypot(dx,dz);if(d<.3){b.alvo=null;b.pausa=2+Math.random()*6;}else{b.face=angLerp(b.face,Math.atan2(dx,dz),Math.min(1,dt*3));b.x+=dx/d*b.vel*dt;b.z+=dz/d*b.vel*dt;b.ph+=dt*b.vel*8;}}}}
   const anda=b.alvo&&b.pausa<=0,r=regiaoEm(b.x,b.z),vis=(r<0||REG[r].explorado)&&(!!b.mix||!MODB_ARQ[b.tipo]||!!MODB_ARQ_FALHOU[MODB_ARQ[b.tipo]]||!THREE.GLTFLoader);b.m.visible=vis;
   if(b.mix){b.m.position.set(b.x,chao(b.x,b.z),b.z);b.m.rotation.y=b.face;
    const q=anda?(b.ac.Walk||b.cur):(b.ac.Idle||b.cur);if(q&&q!==b.cur){q.reset().play();b.cur&&b.cur.crossFadeTo(q,.35,false);b.cur=q;}
    b.acum+=dt;const perto=vis&&Math.abs(b.x-cam.x)<cam.d*1.3&&Math.abs(b.z-cam.z)<cam.d*1.3;
    if(perto&&b.acum>=(LEVE?1/15:0)){b.mix.update(b.acum*(anda&&b.tipo!=='cavalo'?.8:1));b.acum=0;}else if(!perto)b.acum=Math.min(b.acum,.5);}
   else{b.m.position.set(b.x,chao(b.x,b.z)+(anda?Math.abs(Math.sin(b.ph))*.05:0),b.z);b.m.rotation.y=b.face;b.m.rotation.x=anda?0:.12;}}
  for(const a of AVES){a.a+=a.v*raw;a.ph+=raw*9;const x=a.cx+Math.cos(a.a)*a.r,z=a.cz+Math.sin(a.a)*a.r;a.g.position.set(x,a.h+Math.sin(a.ph*.2)*.4,z);a.g.rotation.y=-a.a+(a.v>0?0:Math.PI);
   const p=a.g.geometry.attributes.position,f=Math.sin(a.ph)*.35;p.setY(1,.12+f);p.setY(4,.12+f);p.needsUpdate=true;}
 }
 const _vf=new THREE.Vector3();
 return{quadro,golpe,particula};
})();

// ---------- Laço
let last=performance.now(),hudT=0;
const tmpV=new THREE.Vector3();
const correndo=()=>S.jogando&&!S.cena&&!S.espera&&!(S.manual&&!DUELO);
function simular(dt){regras(dt);for(const u of U.slice())passo(u,dt);separar(dt);}
function frame(now){
 requestAnimationFrame(frame);
 const passou=Math.max(0,(now-last)/1000),raw=Math.min(.05,passou);last=Math.max(last,now);const dt=correndo()?raw*S.vel:0;if(recSujo){recSujo=false;recolor();}
 // Câmera.
 const pan=cam.d*.9*raw;if(keys.has('w')||keys.has('arrowup'))cam.tz-=pan;if(keys.has('s')||keys.has('arrowdown'))cam.tz+=pan;if(keys.has('a')||keys.has('arrowleft'))cam.tx-=pan;if(keys.has('d')||keys.has('arrowright'))cam.tx+=pan;
 cam.tx=clamp(cam.tx,-104*K,98*K);cam.tz=clamp(cam.tz,-72*K,76*K);
 const k=1-Math.exp(-raw*8);cam.x=lerp(cam.x,cam.tx,k);cam.z=lerp(cam.z,cam.tz,k);cam.d=lerp(cam.d,cam.td,k);
 const pa=inclina(cam.d),hy=Math.max(0,altura(cam.x,cam.z));camera.position.set(cam.x,hy+cam.d*Math.sin(pa),cam.z+cam.d*Math.cos(pa));camera.lookAt(cam.x,hy+(1-pa/.84)*2.2,cam.z);
 sun.position.set(cam.x-40,85,cam.z+30);sun.target.position.set(cam.x,0,cam.z);const sc=clamp(cam.d*1.15,40,110);Object.assign(sun.shadow.camera,{left:-sc,right:sc,top:sc*.8,bottom:-sc*.8});sun.shadow.camera.updateProjectionMatrix();
 scene.fog.near=cam.d*1.25;scene.fog.far=cam.d*3.4;
 // Regras e gente.
 if(dt>0){if(NET==='c')quadroConvidado(dt);else if(NET==='a'){for(let r=Math.min(.3,passou);r>.001&&correndo();r-=.05)simular(Math.min(.05,r));}else simular(dt);}
 quadroN++;for(const u of U)animar(u,dt);
 for(const gd of GUARDAS){gd.ph+=raw;if(gd.fig.mix){gd.fig.mix.update(raw);gd.fig.root.rotation.y=-Math.PI/2+Math.sin(gd.ph*.25)*.5;continue;}gd.fig.armR.rotation.x=-.35;gd.fig.hand.rotation.x=.35;gd.fig.body.rotation.y=Math.sin(gd.ph*.4)*.3;}
 for(const u of U){if(u.f!==S.jog){const r=regiaoEm(u.x,u.z);u.fig.root.visible=u.morto||r<0||REG[r].explorado;}}
 desenharVisao();
 // Luz da estação.
 const L=LUZ[S.est],kl=1-Math.exp(-raw*.8);
 sun.color.lerp(cs.setHex(L.sol),kl);sun.intensity=lerp(sun.intensity,L.i,kl);hemi.color.lerp(ch.setHex(L.ceu),kl);scene.background.lerp(cf.setHex(L.fundo),kl);scene.fog.color.copy(scene.background);
 water.uniforms.luz.value.lerp(cs.setRGB(...L.agua),kl);water.uniforms.t.value=now/1000;
 const chv=inverno()&&!reduced;chuva.material.opacity=lerp(chuva.material.opacity,chv?.5:0,kl);chuva.visible=chuva.material.opacity>.02;
 if(chuva.visible){chuva.position.set(cam.x,0,cam.z);const p=chuva.geometry.attributes.position;for(let i=0;i<p.count;i+=2){let y=p.getY(i)-raw*28;if(y<0)y+=40;p.setY(i,y);p.setY(i+1,y-.9);}p.needsUpdate=true;}
 for(const b of BANDEIRAS)b.rotation.y=Math.sin(now/600+b.position.x)*.25;
 SOM.quadro(now);VIDA.quadro(dt,raw,now);
 for(const f of FOGOS)f.scale.set(1,.8+Math.sin(now/90)*.2+Math.sin(now/37)*.1,1);
 pulsarDivisas(now);desenharTropa(raw);renderer.render(scene,camera);
 // Rótulos.
 REG.forEach((r,i)=>{const el=LBL[i];tmpV.set(r.x,r.y+2.4,r.z).project(camera);
  if(tmpV.z>1||Math.abs(tmpV.x)>1.1||Math.abs(tmpV.y)>1.1){el.hidden=true;return;}el.hidden=false;
  el.style.transform='translate('+((tmpV.x+1)/2*innerWidth)+'px,'+((1-tmpV.y)/2*innerHeight)+'px) translate(-50%,-100%)';
 });
 if(S.jog){
  const ex=exercito(S.jog),ch0=ex.find(heroi)||ex[0];
  if(ch0&&cam.d>62){tmpV.set(ch0.x,chao(ch0.x,ch0.z)+1.2,ch0.z).project(camera);armyTag.hidden=false;armyTag.textContent='Seu exército · '+ex.length;armyTag.style.transform='translate('+((tmpV.x+1)/2*innerWidth)+'px,'+((1-tmpV.y)/2*innerHeight)+'px) translate(22px,-50%)';}else armyTag.hidden=true;
  for(const h in HTAG){const u=vivos(x=>x.tipo===h)[0],t=HTAG[h];if(!u||cam.d>70||!u.fig.root.visible){t.hidden=true;continue;}tmpV.set(u.x,chao(u.x,u.z)+(u.fig.esc?u.fig.esc*2.05:2.4),u.z).project(camera);tmpV.y+=20/innerHeight;t.hidden=false;t.style.transform='translate('+((tmpV.x+1)/2*innerWidth)+'px,'+((1-tmpV.y)/2*innerHeight)+'px) translate(-50%,-100%)';}
 }
 hudT-=raw;if(hudT<=0){hudT=.25;hud();}
}
const hexc=f=>'#'+F[f].cor.toString(16).padStart(6,'0');
function hud(){
 if(!S.jog)return;const jg=J();
 for(const k of['comida','madeira','bronze','gloria']){$('#r-'+k).textContent=Math.floor(jg[k]);const v=(jg.rate&&jg.rate[k])||0,el=$('#d-'+k);el.textContent=(v>=0?'+':'')+v.toFixed(1)+'/s';el.classList.toggle('neg',v<0);}
 $('#r-pop').textContent=pop()+'/'+cap();$('#d-pop').textContent=ociosos().length+' sem trabalho';
 $('#s-name').textContent=ESTACOES[S.est]+', ano '+S.ano;$('#s-bar').style.width=(S.tEst/DUR*100)+'%';
 const at=$('#atena');at.disabled=jg.gloria<40||S.atena>0;at.classList.toggle('on',S.atena>0);at.textContent=S.atena>0?'Atena '+Math.ceil(S.atena)+'s':'Atena';
 REG.forEach((r,i)=>{const el=LBL[i],b=el.firstChild,t=el.lastChild,bs=b.nextSibling;el.classList.toggle('fog',!r.explorado);
  if(r.barr&&(r.explorado||r.dono===S.jog)){const p=Math.round(r.barr.hp/BARR.hp*100);bs.hidden=false;bs.classList.toggle('atk',!!r.barrAtk);
   bs.innerHTML=ICO.barr+'<span>'+(r.barrAtk?'atacada':'barricada')+'</span><u><em style="width:'+p+'%"></em></u>';}else bs.hidden=true;b.textContent=r.explorado?r.nome:'?';t.style.background='';
  const tro=r.explorado?vivos(u=>u.casa===r.i).length:0;
  const T=r.toma;if(T&&(r.explorado||r.dono===S.jog)){const p=T.p*100|0;t.className='tm';t.style.background='linear-gradient(90deg,'+hexc(T.f)+' '+p+'%,#17120de6 '+p+'%)';t.textContent=(r.dono===S.jog?'perdendo para '+F[T.f].n:T.f===S.jog?'tomando':F[T.f].n+' toma')+' '+p+'%';t.hidden=false;}
  else if(r.ocupar>=0&&(r.explorado||r.ocupante===S.jog)){t.className='tm';{const p=r.ocupar*100|0;t.style.background='linear-gradient(90deg,'+hexc(r.ocupante)+' '+p+'%,#17120de6 '+p+'%)';}t.textContent=(r.ocupante===S.jog?'ocupando ':F[r.ocupante].n+' ocupa ')+(r.ocupar*100|0)+'%';t.hidden=false;}
  else if(r.dono==='t'&&r.explorado&&r.i!==ILION){t.className='t';t.textContent='⚔ '+tro;t.hidden=false;}
  else if(r.dono===S.jog){t.className='g';t.style.background=hexc(S.jog)+'dd';{const g=guarnicao(r.i).length;t.innerHTML=(r.ed.map(b=>ICO[ICO_ED[b.t]]).join('')||'sua')+'<em'+(g?'':' class="z"')+'>'+ICO.pop+g+'</em>';}t.hidden=false;}
  else if(r.dono&&r.dono!=='t'&&r.explorado){t.className='g';t.style.background=hexc(r.dono)+'dd';t.textContent=F[r.dono].n+(F[r.dono].estado==='guerra'?' ⚔':'');t.hidden=false;}
  else if(r.explorado&&PRODUZ[r.tipo]&&!r.dono){t.className='f';t.textContent=PRODUZ[r.tipo];t.hidden=false;}
  else t.hidden=true;});
 hudHerois();hudTropa();hudReis();
 objetivo();
 if(S.sel>=0||S.rei||painelSujo){painelSujo=false;painel();}
}

// ---------- Escolha do povo
const ESC=$('#escolha');
ESC.innerHTML=GREGOS.map(f=>{const c=F[f],h=HER[c.heroi];return '<button type="button" class="povo" data-f="'+f+'" style="--c:'+hexc(f)+'"><img src="assets/identidade/card-'+h.av+'.webp" alt=""><span class="pv"><b>'+c.n+'</b><small>'+h.n+'</small><span class="forca">'+c.forca+'</span><span class="fraq">'+c.fraq+'</span></span></button>';}).join('');
ESC.addEventListener('click',e=>{const b=e.target.closest('.povo');if(!b||b.disabled)return;if(salaSt==='escolha'){escolherPovo(b.dataset.f);return;}
 S.jog=b.dataset.f;iniciar();entrarNoJogo();});
function entrarNoJogo(){montarReis();montarHeroi();
 $('#over').hidden=true;$('#reis').hidden=false;$('#base').hidden=false;S.jogando=true;painelSujo=true;hud();
 log('Ano 1 da guerra. '+HER[J().heroi].n+' desembarca com o povo de '+J().n+'.','o');
 SOM.abrir();SOM.tocar('corneta',{vol:.45,dur:4});setTimeout(()=>SOM.tocar('acampamento',{vol:.3,dur:3}),900);}
// ---------- Duelo online: dois jogadores, cada um no seu computador (a ligação está em duelo-rede.js).
// O anfitrião roda a partida e manda, dez vezes por segundo, só o que mudou. O convidado desenha e manda as ordens,
// que o anfitrião confere e executa do ponto de vista dele, com as mesmas funções do jogo de um só.
const FI=['mic','esp','sal','fti','ita','t'],TI=Object.keys(STATS),EI=Object.keys(ED),JI=['','trab','explorar','voltar','treinar','levar'];
const int=v=>Math.round(v),num0=(v,a,b)=>clamp(Number.isFinite(+v)?+v:0,a,b),escT=t=>String(t).slice(0,300).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mandar=o=>REDE.enviar(Object.assign({k:'o'},o));
function comecarDuelo(eu,ele){
 const conv=REDE.papel==='convidado';DUELO={eu,ele,conv};NET=conv?'c':'a';GREGOS.splice(0,GREGOS.length,...(conv?[ele,eu]:[eu,ele]));
 for(const r of REG)if(r.camp&&!GREGOS.includes(r.camp))r.camp=null;
 S.jog=eu;iniciar();for(const f of GREGOS)Object.assign(F[f],{estado:'guerra',rel:-100});
 if(conv){for(const u of U)scene.remove(u.fig.root);U.length=0;}
 $('#speed').hidden=true;velocidade(1);entrarNoJogo();banner(F[eu].n+' contra '+F[ele].n);
 log('Duelo: tome o acampamento de '+HER[F[ele].heroi].n+' ou as Portas Ceias. Há trégua entre vocês no primeiro ano.','t',{r:F[ele].camp,ico:'guerra'});
 if(!conv){relogioEscondido();setInterval(mandarQuadro,100);}
}
// ---- Anfitrião
const ENV={u:new Map(),r:[],t:0};
function serU(u){const j=u.job;return[u.id,TI.indexOf(u.tipo),FI.indexOf(u.f),int(u.x*100),int(u.z*100),int(u.face*50),int(u.hp*100),int(u.max*100),int(u.atk*100),
 (u.mov?1:0)|(u.emLuta?2:0)|(u.defende?4:0)|(u.morto?8:0)|(u.noPosto?16:0)|(u.marcha?32:0)|(u.solto?64:0)|(u.atkT>=0?128:0)|(u.levou>0?256:0)|(u.mira?512:0)|(u.raid&&u.raid.fase!=='volta'?1024:0)|(u.lado>0?2048:0),
 u.foco&&!u.foco.morto?u.foco.id:0,int(u.posto.x*10),int(u.posto.z*10),u.casa,u.raid?u.raid.r:-1,j?JI.indexOf(j.kind):0,j&&j.b?EI.indexOf(j.b.t):-1,u.nome?NOMESH.indexOf(u.nome):-1];}
function serR(r,f){return[r.i,FI.indexOf(r.dono),r.ocupar<0?-1:int(r.ocupar*50),FI.indexOf(r.ocupante),r.toma?[FI.indexOf(r.toma.f),int(r.toma.p*50),r.toma.parado?1:0]:0,
 r.ed.map(b=>[r.slot.indexOf(b.slot),EI.indexOf(b.t),int(b.prog*25),b.pronto?1:0,b.trab&&b.trab.noPosto?1:0]),r.expl[f]?1:0,r.bate[f]?1:0,r.barr?int(r.barr.hp):-1,FI.indexOf(r.barrAtk)];}
function mandarQuadro(){
 if(!DUELO||S.fim||!REDE.aberto||REDE.cheio())return;ENV.t=performance.now();const f=DUELO.ele,c=F[f],us=[],rs=[],x=[],tem=new Set();
 for(const u of U){tem.add(u.id);const a=serU(u),s=a.join();if(ENV.u.get(u.id)!==s){ENV.u.set(u.id,s);us.push(a);}}
 for(const id of ENV.u.keys())if(!tem.has(id)){ENV.u.delete(id);x.push(id);}
 REG.forEach((r,i)=>{const a=serR(r,f),s=JSON.stringify(a);if(ENV.r[i]!==s){ENV.r[i]=s;rs.push(a);}});
 const d1=v=>Math.round(v*100)/100;
 REDE.enviar({k:'q',s:[S.ano,S.est,d1(S.tEst)],j:['comida','madeira','bronze','gloria'].map(k=>[d1(c[k]),d1((c.rate&&c.rate[k])||0)]),x:c.exReg,g:d1(F[DUELO.eu].gloria),p:pod(f),h:[d1(S.cd[c.heroi]||0),d1(S.volta[c.heroi]||0)],fl:[c.filaAq,d1(c.tAq),c.filaHop,precoHop(f)],u:us,m:x,r:rs,e:EVENTOS.splice(0)});
}
// Com a aba escondida ou coberta o navegador quase para de desenhar; um relógio à parte mantém a partida andando para o outro.
function relogioEscondido(){try{const w=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'],{type:'text/javascript'})));
 w.onmessage=()=>{const n=performance.now(),d=(n-last)/1000;if(d<.12)return;last=n;if(!correndo())return;for(let r=Math.min(1,d);r>.001&&correndo();r-=.05)simular(Math.min(.05,r));if(n-ENV.t>=90)mandarQuadro();};}catch(e){}}
// Ordens do convidado: só aceita o que ele poderia fazer na própria tela.
function ordemRecebida(o){if(!correndo())return;const R=Number.isInteger(o.r)&&REG[o.r]||null;para(DUELO.ele,()=>{
 if(Array.isArray(o.u)){const ids=new Set(o.u.slice(0,300));for(const u of U)if(ids.has(u.id)&&!u.morto&&u.f===S.jog&&soldado(u))SELE.add(u);}
 if(o.c==='pt'){if(Number.isFinite(o.x)&&Number.isFinite(o.z))ordemPonto(o.x,o.z);}
 else if(o.c==='al'){const e=U.find(u=>u.id===o.e&&!u.morto&&soldado(u)&&hostis(S.jog,u.f));if(e)ordemAlvo(e);}
 else if(o.c==='cm'){if(['livre','defender','recuar','juntar'].includes(o.q))comandoTropa(o.q);}
 else if(o.c==='po'&&R)colocar(R.i,int(num0(o.n,1,999)));
 else if(o.c==='ti'&&R)retirar(R.i,int(num0(o.n,1,999)));
 else if(o.c==='ex'&&R)ordemExercito(R.i);
 else if(o.c==='pd')poder(J().heroi);
 else if(o.c==='at')pedirAtena();
 else if(o.c==='pn'&&R){
  if(o.a==='explorar'){if(!R.explorado&&!R.batedor&&[...ADJ[R.i]].some(a=>REG[a].explorado))acaoPainel({a:'explorar'},R);}
  else if(o.a==='ocupar'){if(R.explorado&&R.i!==ILION&&adjDe(R.i))acaoPainel({a:'ocupar'},R);}
  else if(['treinar','recrutar','desrecrutar','destreinar'].includes(o.a))acaoPainel({a:o.a},R);
  else if(o.a==='barricada'){if(R.dono===S.jog)acaoPainel({a:'barricada'},R);}
  else if(o.a==='construir'){if(R.dono===S.jog&&edsDe(R).includes(o.t)&&R.slot[o.s]&&(o.t!=='quartel'||!temQuartel()))acaoPainel({a:'construir',t:o.t,s:o.s},R);}}
});}
// ---- Convidado
const PASSO_REDE=115;
function quadroRecebido(q){const agora=performance.now(),c=J();
 S.ano=num0(q.s[0],1,10)|0;S.est=num0(q.s[1],0,3)|0;S.tEst=num0(q.s[2],0,DUR);['comida','madeira','bronze','gloria'].forEach((k,i)=>{c[k]=+q.j[i][0]||0;c.rate[k]=+q.j[i][1]||0;});c.exReg=num0(q.x,0,REG.length-1)|0;F[DUELO.ele].gloria=+q.g||0;
 for(const k in PODER0)pod(S.jog)[k]=+q.p[k]||0;S.cd[c.heroi]=+q.h[0]||0;S.volta[c.heroi]=+q.h[1]||0;if(Array.isArray(q.fl)){c.filaAq=num0(q.fl[0],0,99)|0;c.tAq=num0(q.fl[1],0,AQ_T);c.filaHop=num0(q.fl[2],0,99)|0;c.precoRede=num0(q.fl[3],1,999)|0;}
 let cor=false;for(const a of q.r)cor=terraRecebida(a)||cor;
 const por=new Map(U.map(u=>[u.id,u])),lidos=[];
 for(const a of q.u){const tipo=TI[a[1]],f=FI[a[2]],x=a[3]/100,z=a[4]/100,b=a[9];if(!tipo||!f||!Number.isFinite(x+z))continue;let u=por.get(a[0]);
  if(!u){if(b&8)continue;u=unidade(tipo,x,z,{f});u.id=+a[0];u.nome=NOMESH[a[17]]||u.nome;u.face=u.a1=u.a0=a[5]/50;u.x0=u.x1=x;u.z0=u.z1=z;u.t0=agora;por.set(u.id,u);u.hp=a[6]/100;}
  if(u.morto)continue;
  if(Math.hypot(x-u.x,z-u.z)>8){u.x=x;u.z=z;}u.x0=u.x;u.z0=u.z;u.a0=u.face;u.x1=x;u.z1=z;u.a1=a[5]/50;u.t0=agora;
  const hp=+a[6]/100;u.max=+a[7]/100;u.atk=+a[8]/100;u.mov=!!(b&1);u.emLuta=!!(b&2);u.defende=!!(b&4);u.noPosto=!!(b&16);u.marcha=!!(b&32);u.solto=!!(b&64);if(b&256)u.levou=.3;
  if(b&128){if(!u.bt){u.atkT=0;u.hit=false;}u.bt=true;}else u.bt=false;
  u.posto={x:a[11]/10,z:a[12]/10};u.casa=+a[13];u.raid=b&1024&&REG[a[14]]?{r:a[14],fase:'ida'}:null;const jk=JI[a[15]];u.job=jk?{kind:jk,b:EI[a[16]]?{t:EI[a[16]]}:null}:null;
  if(hp<u.hp-.01)u.perdeu=u.hp-hp;u.hp=hp;lidos.push([u,a[10],b&512]);
  if(u.emLuta&&!u.lutava&&Math.random()<.5)SOM.voz(u,'grito');u.lutava=u.emLuta;
  if(b&8){SOM.voz(u,'morte');u.morto=true;u.tm=0;u.mov=false;u.lado=b&2048?.3:-.3;SOM.tocar('tropa-cai',{x:u.x,z:u.z,vol:.3,int:.45,dur:1.4});VIDA.golpe(u.x,u.z,false);}}
 for(const[u,id,mira]of lidos){u.foco=id?por.get(id)||null:null;u.mira=mira?u.foco:null;}
 for(const[u]of lidos)if(u.perdeu){if(meu(u)||U.some(o=>o.foco===u&&meu(o)&&!o.morto))mostrarDano(u,u.perdeu,true);u.perdeu=0;}
 for(const id of q.m){const u=por.get(id);if(u&&!u.morto){u.morto=true;scene.remove(u.fig.root);const i=U.indexOf(u);if(i>=0)U.splice(i,1);}}
 for(const e of q.e){if(e[0]==='l')log(escT(e[1]),['t','g','o'].includes(e[2])?e[2]:'',{r:REG[e[3]]?e[3]:undefined,ico:typeof ICO[e[4]]==='string'?e[4]:undefined});
  else if(e[0]==='b')banner(String(e[1]).slice(0,120));
  else if(e[0]==='s')SOM.tocar(String(e[1]),{vol:num0(e[2],0,1),dur:e[3]?num0(e[3],.1,10):undefined,int:num0(e[4],0,10)});
  else if(e[0]==='p')SOM.passos();
  else if(e[0]==='v'&&e[1]==='atacados')SOM.aviso('atacados');
  else if(e[0]==='a'&&REG[e[1]])avisoTerra(e[1],String(e[2]).slice(0,6));}
 if(cor)recolor();painelSujo=true;
}
function terraRecebida(a){const r=REG[a[0]];if(!r)return false;const dono=FI[a[1]]||null,ex=!!a[6],trocou=dono!==r.dono,mudou=trocou||ex!==r.explorado;r.dono=dono;r.explorado=ex;r.batedor=!!a[7];r.ocupar=a[2]<0?-1:a[2]/50;r.ocupante=FI[a[3]]||null;r.toma=a[4]&&FI[a[4][0]]?{f:FI[a[4][0]],p:a[4][1]/50,parado:!!a[4][2]}:null;
 r.barr=a[8]>=0?{hp:num0(a[8],0,BARR.hp)}:null;r.barrAtk=FI[a[9]]||null;barrVisual(r);
 const quer=new Map(a[5].map(e=>[e[0],e]));
 r.slot.forEach((s,k)=>{const e=quer.get(k),t=e&&EI[e[1]];if(s.b&&(s.b.t!==t||trocou)){scene.remove(s.b.g);r.ed.splice(r.ed.indexOf(s.b),1);s.b=null;}
  if(!t)return;const b=s.b||construir(r,s,t,!!e[3]);if(!b.pronto)b.g.scale.y=.05+.95*(e[2]/25);b.prog=e[2]/25;b.pronto=!!e[3];b.trab=e[4]?{noPosto:true}:null;});
 return mudou;}
function quadroConvidado(dt){const agora=performance.now();S.tEst=Math.min(DUR,S.tEst+dt);
 for(const u of U.slice()){if(u.morto){passo(u,dt);continue;}const k=Math.min(1,(agora-u.t0)/PASSO_REDE);u.x=lerp(u.x0,u.x1,k);u.z=lerp(u.z0,u.z1,k);u.face=angLerp(u.a0,u.a1,k);u.semLuta=u.emLuta?0:(u.semLuta||0)+dt;
  if(u.atkT>=0){u.atkT+=dt/.55;const a=u.foco;if(!u.hit&&u.atkT>.5){u.hit=true;if(a){SOM.tocar(Math.random()<.5?'espada':u.f==='t'?'escudo':'lanca',{x:u.x,z:u.z,vol:.32,int:.07});VIDA.golpe(a.x,a.z,true);}}if(u.atkT>=1)u.atkT=-1;}}}
// ---- Fim do duelo
const outroDe=f=>GREGOS.find(g=>g!==f);
function vencer(f,motivo){if(S.fim)return;if(NET==='a'){mandarQuadro();REDE.enviar({k:'fim',v:f,m:motivo});}fimDuelo(f,motivo);}
function fimDuelo(v,m){if(S.fim)return;S.fim=true;S.jogando=false;S.espera=false;$('#espera').hidden=true;const eu=EU,ele=DUELO.ele,ganhei=v===eu,q=v&&F[v].n,p=v&&F[outroDe(v)];SOM.tocar(ganhei?'vitoria':'queda',{vol:.6,dur:8});
 const t={campo:()=>q+' tomou o acampamento de '+HER[p.heroi].n+'.',portao:()=>q+' tomou as Portas Ceias no ano '+S.ano+'.',homens:()=>'Não sobrou nenhum homem de '+p.n+' de pé na Tróade.',gloria:()=>v?'O décimo ano passou, e '+q+' tem mais glória.':'O décimo ano passou com a mesma glória para os dois.',saiu:()=>'O outro jogador saiu da partida.'}[m];
 const rank=[eu,ele].map(f=>[f,Math.floor(F[f].gloria)]).sort((a,b)=>(b[0]===v)-(a[0]===v)||b[1]-a[1]);$('#over').hidden=false;
 $('#over').firstElementChild.innerHTML='<h1>'+(!v?'Empate':ganhei?'Vitória':'Derrota')+'</h1><p>'+(t?t():'')+'</p><ol class="rank">'+rank.map(([f,g])=>'<li'+(f===eu?' class="eu"':'')+'><b>'+F[f].n+'</b> · '+HER[F[f].heroi].n+'<span>'+g+' de glória · '+donos(f).length+(donos(f).length===1?' terra':' terras')+'</span></li>').join('')+'</ol><button id="go" type="button">Voltar ao início</button>';
 $('#go').onclick=()=>{location.href=location.pathname;};objetivo();}
// ---- Sala: criar, entrar com o código, cada um escolhe o povo
const SALA=$('#sala'),PK={eu:null,ele:null};let salaSt='';
function sala(st,x){salaSt=st;const ini=st==='',esc=st==='escolha';ESC.hidden=!ini&&!esc;for(const el of document.querySelectorAll('#over .soinicio'))el.hidden=!ini;$('#over h1').textContent=ini?'A Tróade':esc?'Escolha o seu povo':'Duelo online';
 SALA.innerHTML=ini?'<div class="ini"><button type="button" class="dl sec" data-manual>Manual<small>o que é e o que faz cada coisa do jogo</small></button><button type="button" class="dl" data-s="menu">Jogar com um amigo<small>duelo online: crie a sala e mande o link</small></button></div>'
  :st==='menu'?'<p>Cada um joga com um povo, e Troia ataca os dois. No primeiro ano há trégua entre vocês; depois, guerra. Vence quem tomar o acampamento do outro ou as Portas Ceias. No fim do ano 10, vence quem tiver mais glória.</p><div class="ops2"><div><h2>Criar sala</h2><p>Você recebe um código e um link para mandar.</p><button type="button" class="dl" data-s="criar">Criar sala</button></div><form><h2>Entrar numa sala</h2><label>Código<input id="cod" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><button type="submit" class="dl">Entrar</button></form></div><p class="erro" role="alert"></p><button type="button" class="vt" data-s="inicio">← Voltar</button>'
  :st==='abrindo'?'<p role="status">'+x+'</p><button type="button" class="vt" data-s="cancelar">Cancelar</button>'
  :st==='espera'?'<p>Mande o link ou o código para a outra pessoa. A sala vale por 30 minutos.</p><div class="cod">'+escT(x)+'</div><button type="button" class="dl" data-s="copiar">Copiar o link</button><p role="status">Esperando a outra pessoa entrar…</p><button type="button" class="vt" data-s="cancelar">Cancelar</button>'
  :'<p role="status" id="pk"></p><button type="button" class="vt" data-manual>Abrir o manual</button>';
 if(st==='menu'&&x)SALA.querySelector('.erro').textContent=x;textoPovos(esc);if(esc)marcarPovos();else for(const b of ESC.children){b.classList.remove('meu');b.disabled=false;}}
// Sem comércio nem amizade no duelo, estes povos têm outro texto no cartão.
const TXD={mic:['Tesouro: começa com muito mais bronze.','Pouca comida para tanta gente.'],sal:[0,'Pouca comida.'],fti:[0,'Pouca madeira para construir.'],ita:['Astúcia: ocupar terras custa 40% menos.',0]};
function textoPovos(d){for(const b of ESC.querySelectorAll('.povo')){const f=b.dataset.f,t=d&&TXD[f]||[];b.querySelector('.forca').textContent=t[0]||F[f].forca;b.querySelector('.fraq').textContent=t[1]||F[f].fraq;}}
function marcarPovos(m){for(const b of ESC.querySelectorAll('.povo')){const f=b.dataset.f;b.classList.toggle('meu',PK.eu===f);b.disabled=PK.ele===f;}const p=$('#pk');if(p)p.textContent=m||(PK.eu?'Você joga com '+F[PK.eu].n+'. ':'')+(PK.ele?'A outra pessoa escolheu '+F[PK.ele].n+'. ':'')+(!PK.eu?'Escolha o seu povo.':!PK.ele?'Esperando a outra pessoa escolher…':'');}
function escolherPovo(f){if(PK.ele===f)return;PK.eu=f;REDE.enviar({k:'p',f});marcarPovos();talvezComecar();}
function talvezComecar(){if(REDE.papel!=='anfitriao'||DUELO||!PK.eu||!PK.ele||PK.eu===PK.ele)return;REDE.enviar({k:'ini',a:PK.eu,b:PK.ele});comecarDuelo(PK.eu,PK.ele);}
async function entrarSala(c){c=String(c).trim().toUpperCase();if(!/^[A-Z2-9]{5}$/.test(c)){sala('menu','O código tem cinco letras ou números.');return;}sala('abrindo','Entrando na sala '+c+'…');try{await REDE.entrar(c);}catch(e){if(salaSt==='abrindo'){REDE.fechar();sala('menu',e.message);}}}
SALA.addEventListener('submit',e=>{e.preventDefault();entrarSala($('#cod').value);});
SALA.addEventListener('click',async e=>{const b=e.target.closest('[data-s]');if(!b)return;const s=b.dataset.s;
 if(s==='menu')sala('menu');else if(s==='inicio')sala('');else if(s==='cancelar'){REDE.fechar();sala('menu');}
 else if(s==='criar'){sala('abrindo','Abrindo a sala…');try{await REDE.criar(c=>{SALA.dataset.cod=c;sala('espera',c);});}catch(x){if(salaSt==='abrindo'||salaSt==='espera'){REDE.fechar();sala('menu',x.message);}}}
 else if(s==='copiar'){const l=location.origin+location.pathname+'?sala='+SALA.dataset.cod;try{await navigator.clipboard.writeText(l);b.textContent='Link copiado';}catch(x){b.textContent=l;}}});
REDE.aoAbrir=()=>{PK.eu=PK.ele=null;sala('escolha');SOM.tocar('encontro',{vol:.4});};
REDE.aoReceber=d=>{
 if(!DUELO){if(d.k==='p'&&FI.includes(d.f)&&d.f!=='t'){if(d.f===PK.eu){if(REDE.papel==='anfitriao')REDE.enviar({k:'np'});return;}PK.ele=d.f;marcarPovos();talvezComecar();}
  else if(d.k==='np'&&REDE.papel==='convidado'){PK.eu=null;marcarPovos('A outra pessoa pegou esse povo primeiro. Escolha outro.');}
  else if(d.k==='ini'&&REDE.papel==='convidado'&&d.a!==d.b&&[d.a,d.b].every(f=>f!=='t'&&FI.includes(f)))comecarDuelo(d.b,d.a);return;}
 if(NET==='a'){if(d.k==='o')ordemRecebida(d);}
 else if(d.k==='q'&&!S.fim){try{quadroRecebido(d);}catch(e){console.error(e);}}
 else if(d.k==='fim')fimDuelo(GREGOS.includes(d.v)?d.v:null,String(d.m));};
REDE.aoCair=()=>{if(DUELO&&!S.fim){S.espera=true;$('#espera').hidden=false;}};REDE.aoVoltar=()=>{S.espera=false;$('#espera').hidden=true;};
REDE.aoPerder=m=>{if(DUELO){if(!S.fim)fimDuelo(EU,'saiu');}else sala('menu',m);};
addEventListener('beforeunload',e=>{if(DUELO&&!S.fim){e.preventDefault();e.returnValue='';}});addEventListener('pagehide',()=>REDE.fechar());
// O convite vem antes dos reis: clicar num rei já começa a partida sozinho.
sala('');{const c=new URLSearchParams(location.search).get('sala');if(c)entrarSala(c);}
// Manual: abre na tela inicial, no botão do alto ou com H. Sozinho, o jogo pausa; no duelo, a partida segue.
const LIVRO=MANUAL({ED,ICO,TIPO,HER,F,STATS,DEF,txtCusto,NOMES,GREGOS,DUR,POV:['mic','esp','sal','fti','ita'],aoMudar:v=>{S.manual=v;keys.clear();}});
document.addEventListener('click',e=>{if(e.target.closest('[data-manual]'))LIVRO.abrir();});
addEventListener('keydown',e=>{if(e.key.toLowerCase()==='h'&&!S.cena&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.target.closest('input')){e.preventDefault();LIVRO.abrir();}});
recolor();painel();requestAnimationFrame(frame);
window.TERR={regiaoEm,altura,ADJ_:()=>ADJ,recrutar,treinar,erguerBarricada,precoHop,custoHop,BARR,vencer,mandarQuadro,duelo:()=>DUELO,humanos:()=>HUM,simular,pod,guarnicao,colocar,retirar,campanha,terrasTroia,coluna,SELE,naTela,tropaEm,ordemPonto,ordemAlvo,comandoTropa,escolherTropa,ataque,defesa,separar,SOM,construir,PALI,posicionarExercito,S,F,REG,U,ADJ,cam,regras,passo,hud,recolor,poder,gatilho,pensar,declararGuerra,escolher:f=>{ESC.querySelector('[data-f="'+f+'"]').click();}};
})();
