// Demonstração: a guerra vista de cima, em territórios. Explorar, ocupar, construir, treinar e levar o cavalo até os portões de Troia.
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
const K=1.4,XMIN=-118*K,XMAX=118*K,ZMAX=91*K;
const TX=48*K,TZ=2*K;// Troia
// As Portas Ceias se abrem para a planície a sudoeste, de frente para quem joga. pertoPortao(d): ponto a d do centro da cidade, na saída do portão.
const ANGP=Math.PI*.75,pertoPortao=d=>({x:TX+Math.cos(ANGP)*d,z:TZ+Math.sin(ANGP)*d});
const ESCAMANDRO=[[22,90],[24,62],[16,40],[4,18],[-6,0],[-16,-12],[-30,-30],[-40,-48],[-44,-74]].map(([x,z])=>[x*K,z*K]);
const SIMOENTE=[[124,-4],[92,-12],[66,-15],[44,-19],[22,-26],[0,-24],[-16,-12]].map(([x,z])=>[x*K,z*K]);
function distLinha(L,x,z){let m=1e9;for(let i=0;i<L.length-1;i++){const[ax,az]=L[i],[bx,bz]=L[i+1],dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);m=Math.min(m,Math.hypot(x-ax-dx*t,z-az-dz*t));}return m;}
function distRio(x,z){x+=2*Math.sin(z*.22);z+=1.5*Math.sin(x*.2);return Math.min(distLinha(ESCAMANDRO,x,z),distLinha(SIMOENTE,x,z)*1.15);}
// Travessias: um trecho reto de margem a margem, em volta de um ponto do rio.
function travessia(L,x,z){let m=1e9,o=null;for(let i=0;i<L.length-1;i++){const[ax,az]=L[i],[bx,bz]=L[i+1],dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz),k=clamp(((x-ax)*dx+(z-az)*dz)/(l*l),0,1),px=ax+dx*k,pz=az+dz*k,d=Math.hypot(x-px,z-pz);if(d<m){m=d;o={px,pz,nx:-dz/l,nz:dx/l};}}
 // O leito ondula em volta da linha (ver distRio): acha o meio de verdade.
 let cx=o.px,cz=o.pz;for(let k=0;k<8;k++){const a=o.px-2*Math.sin(cz*.22),b=o.pz-1.5*Math.sin(cx*.2);cx=a;cz=b;}return{x:cx,z:cz,nx:o.nx,nz:o.nz};}
// Três passagens rasas, todas longe dos acampamentos: uma na foz, uma perto das nascentes e uma no alto do Simoente.
const VAUS=[[ESCAMANDRO,-58,-78],[ESCAMANDRO,27,70],[SIMOENTE,112,-19]].map(a=>travessia(...a));
const noVau=(v,x,z)=>{const dx=x-v.x,dz=z-v.z,a=dx*v.nx+dz*v.nz;return Math.abs(a)<7?Math.abs(dx*v.nz-dz*v.nx):99;};
function costa(x,z){x/=K;z/=K;
 const cw=-106+4*Math.sin(z*.06)+5*(fbm(z*.05,3.3)-.5)+7*Math.exp(-(((z+14)/11)**2));// Egeu, com a baía de Besica
 const cn=lerp(-64+3*Math.sin(x*.07)+4*(fbm(x*.05,7.1)-.5),-82+3*Math.sin(x*.16),sm(58,78,x));// Helesponto
 const cs=85+2.6*Math.sin(x*.09+1)+7*(fbm(x*.07,9.4)-.45),ce=111+2.4*Math.sin(z*.1)+7*(fbm(z*.07,5.2)-.45);// Ao sul e a leste, mar também: a Tróade é uma ilha
 return Math.min(x-cw,z-cn,cs-z,ce-x)*K;
}
const gs=(x,z,cx,cz,r,a)=>a*Math.exp(-((x-cx)**2+(z-cz)**2)/(r*r));
// Os montes do Ida e a colina de Batieia; as colinas de cobre de cada terra entram depois, junto com as lagoas.
const MORROS=[[26,-8,7,2.5],[100,10,15,6],[44,60,18,11],[82,58,20,13],[62,82,20,9],[18,84,16,7],[108,46,14,8]].map(([x,z,r,k])=>[x*K,z*K,r*K,k]);
const LAGOS=[],PRAIAS=[];
// Picos do Ida, no canto sudeste: x, z, raio e altura. Longe do centro das terras, para não atrapalhar quem anda.
const PICOS=[[99,71,9.5,15],[91,75,7,10],[104,62,6,8.5],[74,75,7.5,11],[66,72,6.5,9],[81,78,5,6.5],[55,76,7,10],[48,79,5.5,7],[40,77,5,6.5],[96,49,5,6.5]].map(([x,z,r,k])=>[x*K,z*K,r,k]);
// Quanto a costa é penhasco (1) ou praia (0): areia só nos acampamentos, no cabo e na foz dos rios.
function penhasco(x,z){let p=sm(7,13,distRio(x,z));for(const q of PRAIAS){if(p<=0)break;p*=sm(19,27,Math.hypot(x-q.x,z-q.z));}return p;}
function altura(x,z){
 const cd=costa(x,z),pn=cd<16&&cd>-6?penhasco(x,z):0,m=lerp(sm(-5,5,cd),sm(-1.6,.9,cd),pn);
 let h=1+(fbm(x*.05,z*.05)-.5)*2.2;
 for(const[a,b,r,k]of MORROS)h+=gs(x,z,a,b,r,k);
 h+=4.5*sm(15,8,Math.hypot(x-TX,z-TZ));
 if(pn>0)h=lerp(h,Math.max(1.6,Math.min(h,6))+1.1,pn*sm(13,2,cd));
 h=lerp(-4,h,m);
 const dr=distRio(x,z);if(dr<4.4&&h>-.9){h=lerp(h,-.9,sm(4.4,1.4,dr));for(const v of VAUS){const d=noVau(v,x,z);if(d<4)h=Math.max(h,-.46-.44*sm(2.4,4,d));}}
 for(const L of LAGOS){const d=Math.hypot(x-L.x,z-L.z)*(1+(vnoise(x*.35,z*.35)-.5)*.25);if(d<L.r+3)h=lerp(h,-1.3,sm(L.r+3,L.r-.5,d));}
 return h;
}
// Margem de cada lagoa: até onde vai a água, medida no próprio relevo. Ninguém anda por dentro; o caminho dá a volta.
function margem(L){if(!L.R){let m=0;for(let k=0;k<48;k++){const a=k/48*Math.PI*2;let d=1;while(d<11&&altura(L.x+Math.cos(a)*d,L.z+Math.sin(a)*d)<.1)d+=.2;m=Math.max(m,d);}L.R=m+.5;}return L.R;}
// Lugar dentro da lagoa vira o ponto seco mais perto, na margem.
function seco(p){for(const L of LAGOS){const R=margem(L)+.2,dx=p.x-L.x,dz=p.z-L.z,d=Math.hypot(dx,dz);if(d<R){const a=d>.05?Math.atan2(dz,dx):Math.PI/2;return Object.assign({},p,{x:L.x+Math.cos(a)*R,z:L.z+Math.sin(a)*R});}}return agua(p.x,p.z)?Object.assign({},p,enxuto(p.x,p.z)):p;}
// Direção de quem vai de (x,z) a (tx,tz): reta, ou tangente à margem se a reta passar pela água.
function voltaLago(x,z,tx,tz){
 const ex=tx-x,ez=tz-z,e=Math.hypot(ex,ez)||1;
 for(const L of LAGOS){const cx=L.x-x,cz=L.z-z,dc=Math.hypot(cx,cz);if(dc>e+12)continue;
  const R=Math.min(margem(L),Math.hypot(tx-L.x,tz-L.z)-.05),t=(cx*ex+cz*ez)/e;if(R<1||t<=0||t>=e)continue;
  const lado=(ex*cz-ez*cx)/e;if(Math.abs(lado)>=R-.02)continue;
  const a=Math.atan2(cz,cx),g=dc>R?Math.asin(R/dc):Math.PI/2+Math.min(.9,(R-dc)*.8),b=a+(lado>0?-g:g);return[Math.cos(b),Math.sin(b)];}
 return[ex/e,ez/e];
}
const chao=(x,z)=>Math.max(altura(x,z),-.35);

// ---------- Territórios
const TIPO={
 praia:{n:'Praia',cor:[.91,.78,.56],ed:['pesca','tenda','quartel','torre']},
 rio:{n:'Margem do rio',cor:[.64,.65,.38],ed:['pesca','tenda','torre']},
 lago:{n:'Lagoa',cor:[.55,.61,.38],ed:['pesca','tenda','torre']},
 planicie:{n:'Campo fértil',cor:[.87,.67,.29],ed:['fazenda','tenda','quartel','torre']},
 bosque:{n:'Bosque',cor:[.68,.61,.31],ed:['lenha','tenda','torre']},
 colina:{n:'Colina de cobre',cor:[.46,.64,.53],ed:['mina','tenda','torre']},
 montanha:{n:'Montanha',cor:[.71,.52,.33],ed:['mina','lenha','torre']},
 santuario:{n:'Santuário',cor:[.9,.76,.5],ed:['altar','tenda','torre']},
 portao:{n:'Portão de Troia',cor:[.82,.6,.36],ed:['quartel','tenda','torre']},
 cidade:{n:'Cidade',cor:[.86,.71,.48],ed:[]}
};
// Cada povo tem o mesmo conjunto em volta do acampamento: colina de cobre e bosque dos lados, campo fértil e lagoa atrás.
const REG=[
 {nome:'Acampamento de Micenas',x:-100,z:-84,tipo:'praia',camp:'mic',slots:5,desc:'A maior frota da praia. Daqui Agamêmnon dá as ordens.'},
 {nome:'Colinas do Sigeu',x:-72,z:-70,tipo:'colina',desc:'Pedras verdes de cobre afloram na encosta, à vista das naus.'},
 {nome:'Bosque dos Freixos',x:-128,z:-70,tipo:'bosque',desc:'Freixos altos: lanças e lenha.'},
 {nome:'Olival do Sigeu',x:-86,z:-50,tipo:'planicie',desc:'Terra vermelha e funda, boa para trigo entre as oliveiras.'},
 {nome:'Lagoa do Sigeu',x:-110,z:-50,tipo:'lago',lago:[0,-8],desc:'Água parada e cheia de tainhas, entre juncos.'},

 {nome:'Naus de Esparta',x:-22,z:-86,tipo:'praia',camp:'esp',slots:5,desc:'Menelau comanda os melhores hoplitas da Grécia. Eles não recuam.'},
 {nome:'Colina de Reteu',x:6,z:-72,tipo:'colina',desc:'A encosta do cabo esconde veios de cobre.'},
 {nome:'Bosque de Aquileu',x:-50,z:-72,tipo:'bosque',desc:'Pinheiros na margem do Escamandro.'},
 {nome:'Campo dos Aqueus',x:-8,z:-52,tipo:'planicie',desc:'O campo largo entre as naus e o rio. Terra negra de cheia.'},
 {nome:'Estomalimne',x:-34,z:-52,tipo:'lago',lago:[5,6],desc:'A lagoa da foz, onde o Escamandro descansa antes do mar.'},

 {nome:'Reteu, naus de Salamina',x:58,z:-86,tipo:'praia',camp:'sal',slots:5,desc:'No cabo Reteu, a ponta leste, a mais perto de Troia. Ájax segura o flanco.'},
 {nome:'Colinas de Ofrínio',x:84,z:-74,tipo:'colina',desc:'Morros de pedra verde sobre o Helesponto.'},
 {nome:'Bosque de Reteu',x:32,z:-72,tipo:'bosque',desc:'Carvalhos e pinheiros, bons para naus e torres.'},
 {nome:'Planície de Reteu',x:46,z:-54,tipo:'planicie',desc:'Trigo e cevada até onde a vista alcança.'},
 {nome:'Lagoa de Reteu',x:70,z:-58,tipo:'lago',lago:[-5,-6],desc:'Uma lagoa salobra atrás das dunas.'},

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
 {nome:'Encontro dos Rios',x:-12,z:-12,tipo:'rio',desc:'Aqui o Simoente entra no Escamandro. Bom lugar para uma ponte.'},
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
for(const r of REG){if(r.tipo==='colina'&&!r.tro)MORROS.push([r.x,r.z,11,3.2]);if(r.tipo==='praia')PRAIAS.push(r);if(r.lago)LAGOS.push({x:r.x+r.lago[0],z:r.z+r.lago[1],r:4.6});}
const RI=n=>REG.findIndex(r=>r.nome===n);
const PORTAO=RI('Portas Ceias'),ILION=RI('Ílion');
// O acampamento é a base: só tendas e quartel. Comida, madeira e cobre vêm das terras em volta.
const edsDe=r=>r.camp?['tenda','quartel','torre']:TIPO[r.tipo].ed;
const PRODUZ={praia:'comida',rio:'comida',lago:'comida',planicie:'comida',bosque:'madeira',colina:'bronze',montanha:'bronze e madeira',santuario:'glória',portao:'',cidade:''};
REG.forEach((r,i)=>{r.i=i;r.ed=[];r.explorado=false;r.dono=r.tro?'t':null;if(i===ILION)r.dono='t';r.ocupar=-1;r.ocupante=null;r.batedor=false;r.y=chao(r.x,r.z);});

// ---------- Povos: cada herói é o rei de uma cidade, com o que lhe sobra e o que lhe falta.
const GREGOS=['mic','esp','sal','fti','ita'];
const F={
 mic:{n:'Micenas',heroi:'chefe',cor:0x7e4a78,c:[.49,.29,.47],fartura:'bronze',falta:'comida',forca:'Tesouro: começa com mais bronze, e os presentes valem mais.',fraq:'Arrogância: os outros reis começam menos amigos.',desc:'O rei dos reis. Rico em bronze, mas o exército come mais do que Micenas planta aqui.'},
 esp:{n:'Esparta',heroi:'menelau',cor:0x4a74b0,c:[.29,.45,.69],fartura:'comida',falta:'bronze',forca:'Os melhores hoplitas: mais vida e mais força.',fraq:'Pouco bronze para armar tantos homens.',desc:'Trigo da Lacônia não falta. Bronze, sim.'},
 sal:{n:'Salamina',heroi:'ajax',cor:0xe08a3a,c:[.88,.54,.23],fartura:'madeira',falta:'comida',forca:'Escudos: seus homens sofrem menos dano nas próprias terras.',fraq:'Pouca comida: depende de comércio.',desc:'Ilha de marinheiros e carpinteiros. Muita madeira, pouco trigo.'},
 fti:{n:'Ftia',heroi:'aquiles',cor:0x3fa796,c:[.25,.65,.59],fartura:'comida',falta:'madeira',forca:'Mirmidões: todos os seus soldados ferem mais.',fraq:'O gênio de Aquiles: uma ofensa pode tirá-lo da guerra.',desc:'Os mirmidões de Aquiles. Gado farto, mas pouca madeira na praia.'},
 ita:{n:'Ítaca',heroi:'odisseu',cor:0x93a544,c:[.58,.65,.27],fartura:'madeira',falta:'bronze',forca:'Comércio: toda troca e todo carregador rende 50% a mais.',fraq:'Exército pequeno: começa com um hoplita só.',desc:'Ilha pobre e esperta. Madeira de navio para trocar por tudo.'},
 t:{n:'Troia',cor:0xa32d22,c:[.64,.18,.13]}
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
 menelau:{n:'Menelau',f:'esp',av:'menelau',p:'Por Esparta!',d:'Cura todo o exército.',cd:60},
 ajax:{n:'Ájax',f:'sal',av:'ajax',p:'Escudo de sete couros',d:'O exército sofre metade do dano por 10 s.',cd:45},
 aquiles:{n:'Aquiles',f:'fti',av:'aquiles',p:'Fúria',d:'Aquiles fere três vezes mais por 10 s.',cd:40},
 odisseu:{n:'Odisseu',f:'ita',av:'odisseu',p:'Batedores',d:'Revela as terras escondidas perto das suas.',cd:60}
};

// Grade do terreno: 336 x 258 unidades, passo de meia unidade.
const W=336,D=258,STEP=.5,NX=W/STEP+1,NZ=D/STEP+1,NV=NX*NZ;
const EB=new Float32Array(NV),RID=new Int16Array(NV),BD=new Uint8Array(NV),HV=new Float32Array(NV),BASE=new Float32Array(NV*3);
const idx=(ix,iz)=>iz*NX+ix;
function regiaoEm(x,z){const ix=Math.round((x+W/2)/STEP),iz=Math.round((z+D/2)/STEP);if(ix<0||iz<0||ix>=NX||iz>=NZ)return -2;return RID[idx(ix,iz)];}
for(let iz=0;iz<NZ;iz++)for(let ix=0;ix<NX;ix++){
 const x=-W/2+ix*STEP,z=-D/2+iz*STEP,i=idx(ix,iz),h=altura(x,z);HV[i]=h;
 if(costa(x,z)<-1.5||x<XMIN||x>XMAX||Math.abs(z)>ZMAX){RID[i]=-1;continue;}
 // Curva larga e suave, sem tremido: a divisa fica lisa.
 const wx=x+4*(vnoise(x*.022,z*.022)-.5)*2,wz=z+4*(vnoise(x*.022+31,z*.022+17)-.5)*2;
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

// ---------- Água e caminhos: ninguém atravessa rio a nado. Passa-se nos vaus e nas pontes, e o caminho procura a melhor travessia.
const WAT=new Uint8Array(NV),TRV=new Uint8Array(NV),LAB=new Uint8Array(NV);let NAVV=1,RELOG=0;
for(let i=0;i<NV;i++)WAT[i]=HV[i]<.05?1:0;
const fino=(x,z)=>{const ix=Math.round((x+W/2)/STEP),iz=Math.round((z+D/2)/STEP);return ix<0||iz<0||ix>=NX||iz>=NZ?-1:iz*NX+ix;};
const agua=(x,z)=>{const i=fino(x,z);return i>=0&&WAT[i]===1&&!TRV[i];};
// O ponto seco mais perto.
function enxuto(x,z){for(let d=.5;d<16;d+=.5)for(let k=0,n=Math.ceil(d*6);k<n;k++){const a=k/n*6.2832,p=x+Math.cos(a)*d,q=z+Math.sin(a)*d,i=fino(p,q);if(i>=0&&!WAT[i]&&RID[i]>=0)return{x:p,z:q};}return{x,z};}
// Anda do centro até o ponto e para antes da água: assim uma fileira não fica metade em cada margem.
function namargem(cx,cz,x,z){if(agua(cx,cz)){const e=enxuto(cx,cz);cx=e.x;cz=e.z;}const d=Math.hypot(x-cx,z-cz),n=Math.ceil(d/.5);let k=1;for(let i=1;i<=n;i++)if(agua(lerp(cx,x,i/n),lerp(cz,z,i/n))){k=Math.max(0,(i-1.6)/n);break;}return{x:lerp(cx,x,k),z:lerp(cz,z,k)};}
// Margens: pedaços de terra seca separados pela água, numerados do maior para o menor.
{const c=new Int32Array(NV),tam=[0],q=new Int32Array(NV);let n=0;for(let i=0;i<NV;i++){if(c[i]||WAT[i]||RID[i]<0)continue;n++;let a=0,b=0;q[b++]=i;c[i]=n;while(a<b){const j=q[a++];for(const k of[j-1,j+1,j-NX,j+NX])if(k>=0&&k<NV&&!c[k]&&!WAT[k]&&RID[k]>=0){c[k]=n;q[b++]=k;}}tam.push(b);}
 const ord=tam.map((v,k)=>[v,k]).filter(o=>o[0]>900).sort((a,b)=>b[0]-a[0]).slice(0,7),de={};ord.forEach((o,k)=>{de[o[1]]=k+1;});for(let i=0;i<NV;i++)LAB[i]=de[c[i]]||0;}
const lado=(x,z)=>{const i=fino(x,z);if(i<0)return 0;if(LAB[i])return LAB[i];const e=enxuto(x,z),j=fino(e.x,e.z);return j<0?0:LAB[j];};
// Cada terra pode ter um pedaço em cada margem; o caminho por terra liga pedaço a pedaço.
const NOS=REG.map(()=>new Set()),LIGA=new Map(),liga=(a,b)=>{for(const[p,q]of[[a,b],[b,a]]){if(!LIGA.has(p))LIGA.set(p,new Set());LIGA.get(p).add(q);}};
{const cnt=new Map(),area=new Map();for(let iz=0;iz<NZ-1;iz++)for(let ix=0;ix<NX-1;ix++){const i=idx(ix,iz),l=LAB[i],r=RID[i];if(!l||r<0)continue;area.set(r*8+l,(area.get(r*8+l)||0)+1);for(const j of[i+1,i+NX])if(LAB[j]===l&&RID[j]>=0&&RID[j]!==r){const k=Math.min(r,RID[j])*8+l+'_'+(Math.max(r,RID[j])*8+l);cnt.set(k,(cnt.get(k)||0)+1);}}
 for(const[k,v]of area)if(v>60)NOS[k>>3].add(k);for(const[k,v]of cnt)if(v>4){const[a,b]=k.split('_').map(Number);if(NOS[a>>3].has(a)&&NOS[b>>3].has(b))liga(a,b);}}
const noDe=(x,z)=>{let r=regiaoEm(x,z);const l=lado(x,z);if(r<0){const e=enxuto(x,z);r=regiaoEm(e.x,e.z);}return r<0||!l?-1:r*8+l;};
// Margens de uma travessia: o primeiro ponto seco de cada lado.
function margens(v){const f=s=>{let d=1.5;while(d<9&&(p=>p<0||WAT[p])(fino(v.x+v.nx*d*s,v.z+v.nz*d*s)))d+=.25;d+=1.1;return{x:v.x+v.nx*d*s,z:v.z+v.nz*d*s,d};};const a=f(1),b=f(-1);return{...v,a,b,larg:a.d+b.d};}
const TRAV=[];// vaus e pontes que dão passagem agora
function marcarTrav(){TRV.fill(0);TRAV.forEach((c,n)=>{const m=c.ponte?1.5:2.6,dx=c.b.x-c.a.x,dz=c.b.z-c.a.z,l=Math.hypot(dx,dz);
  for(let x=c.x-l/2-3;x<=c.x+l/2+3;x+=STEP)for(let z=c.z-l/2-3;z<=c.z+l/2+3;z+=STEP){const i=fino(x,z);if(i<0||!WAT[i])continue;const px=-W/2+(i%NX)*STEP,pz=-D/2+((i/NX)|0)*STEP,k=((px-c.a.x)*dx+(pz-c.a.z)*dz)/(l*l);if(k>-.05&&k<1.05&&Math.abs((px-c.a.x)*dz-(pz-c.a.z)*dx)/l<=m)TRV[i]=n+1;}});
 for(let j=0;j<NAH;j++)for(let i=0;i<NAW;i++){const k=j*4*NX+i*4;LIVR[j*NAW+i]=RID[k]<0?0:!WAT[k]?1:TRV[k]?(TRAV[TRV[k]-1].ponte?1:2):0;}ROTAS.clear();NAVV++;}
const NAW=(W/2|0)+1,NAH=(D/2|0)+1,LIVR=new Uint8Array(NAW*NAH),ROTAS=new Map();
for(const v of VAUS){const c=margens(v);c.no=[noDe(c.a.x,c.a.z),noDe(c.b.x,c.b.z)];TRAV.push(c);}marcarTrav();
// Pedras de pisar mostram onde o rio dá pé.
function pedrasVau(){const pc=[];for(const c of TRAV){if(c.ponte)continue;const dx=c.b.x-c.a.x,dz=c.b.z-c.a.z,l=Math.hypot(dx,dz),n=Math.round(l/1.15);for(let i=0;i<=n;i++)for(const o of[-1.1,.9]){const k=i/n,j=o+(hash(i+o,c.x)-.5)*.9,x=c.a.x+dx*k-dz/l*j,z=c.a.z+dz*k+dx/l*j,e=.75+hash(c.z,i-o)*.6;pc.push([Gb.sph,[0xd9b98a,0xc79a68,0xe6cfa3][(i+(o>0))%3],x,Math.max(altura(x,z),-.02)+.02,z,0,hash(i,o)*6,0,e*1.25,.34,e]);
  }}const m=new THREE.Mesh(mesclar(pc),toon({vertexColors:true},true));m.receiveShadow=true;m.castShadow=!LEVE;scene.add(m);}
// Lugar de ponte de cada terra que encosta num rio: o trecho mais perto do centro dela.
const PONTES=REG.map(()=>null),SITIO=REG.map(()=>null);
{const c=[];for(const L of[ESCAMANDRO,SIMOENTE])for(let i=0;i<L.length-1;i++)for(let k=0;k<1;k+=.06){const v=margens(travessia(L,lerp(L[i][0],L[i+1][0],k),lerp(L[i][1],L[i+1][1],k)));if(v.larg>13||VAUS.some(o=>Math.hypot(o.x-v.x,o.z-v.z)<13))continue;const na=noDe(v.a.x,v.a.z),nb=noDe(v.b.x,v.b.z);if(na<0||nb<0||(na&7)===(nb&7)||agua(v.a.x,v.a.z)||agua(v.b.x,v.b.z))continue;if(Math.hypot(v.x-TX,v.z-TZ)<16)continue;v.no=[na,nb];c.push(v);}
 for(const r of REG){if(r.i===ILION||r.camp)continue;let m=1e9;for(const v of c){if(!v.no.some(n=>n>>3===r.i))continue;const d=Math.hypot(v.x-r.x,v.z-r.z)+v.larg;if(d<m){m=d;SITIO[r.i]=v;}}
  // Duas terras de frente uma para a outra dividem o mesmo lugar.
  if(SITIO[r.i])for(let o=0;o<r.i;o++)if(SITIO[o]&&Math.hypot(SITIO[o].x-SITIO[r.i].x,SITIO[o].z-SITIO[r.i].z)<9&&SITIO[r.i].no.some(n=>n>>3===o)){SITIO[r.i]=SITIO[o];break;}}}
// Terras barradas para um povo (as inimigas).
const BARR_F={};function barradas(f){let b=BARR_F[f];if(b&&b.v===NAVV)return b.s;b=BARR_F[f]={v:NAVV,s:new Uint8Array(REG.length)};for(const r of REG)b.s[r.i]=barra(r.i,f)?1:0;return b.s;}
let assin='',assT=0;function vigiaMapa(dt){RELOG+=dt;if((assT-=dt)>0)return;assT=.4;let a=tregua()?'t':'';for(const r of REG)a+=(r.dono||'-')+',';for(const g of GREGOS)a+=F[g].estado;if(a!==assin){assin=a;ROTAS.clear();NAVV++;}}
// Dá para ir reto? (sem água e sem terra inimiga no meio). Quem já está com o pé na água pode sair dela.
function reto(x,z,tx,tz,B,ra,rb){const d=Math.hypot(tx-x,tz-z),n=Math.ceil(d/.8);let sai=true;for(let i=0;i<=n;i++){const k=fino(x+(tx-x)*i/(n||1),z+(tz-z)*i/(n||1));if(k<0)return false;if(WAT[k]&&!TRV[k]){if(!sai||i*.8>3)return false;}else sai=false;if(B){const r=RID[k];if(r>=0&&r!==ra&&r!==rb&&B[r])return false;}}return true;}
// Menor caminho numa grade de dois em dois metros.
const _g=new Float32Array(NAW*NAH),_de=new Int32Array(NAW*NAH),_vz=new Int32Array(NAW*NAH);let _n=0;
function celula(x,z){const i0=clamp(Math.round((x+W/2)/2),0,NAW-1),j0=clamp(Math.round((z+D/2)/2),0,NAH-1);if(LIVR[j0*NAW+i0])return j0*NAW+i0;let m=1e9,o=-1;for(let r=1;r<9&&o<0;r++)for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){const i=i0+a,j=j0+b;if(i<0||j<0||i>=NAW||j>=NAH||!LIVR[j*NAW+i])continue;const d=Math.hypot(i*2-W/2-x,j*2-D/2-z);if(d<m){m=d;o=j*NAW+i;}}return o;}
function caminho(x,z,tx,tz,B,ra,rb){const s=celula(x,z),g=celula(tx,tz);if(s<0||g<0)return null;const ch=s+'_'+g+'_'+(B?B.join(''):''),ja=ROTAS.get(ch);if(ja!==undefined)return ja&&ja.slice();
 _n++;const gi=g%NAW,gj=(g/NAW)|0,h=c=>{const a=Math.abs(c%NAW-gi),b=Math.abs(((c/NAW)|0)-gj);return Math.max(a,b)+.414*Math.min(a,b);},hp=[],hf=[];
 const poeH=(c,f)=>{let i=hp.length;hp.push(c);hf.push(f);while(i){const p=(i-1)>>1;if(hf[p]<=f)break;hp[i]=hp[p];hf[i]=hf[p];i=p;}hp[i]=c;hf[i]=f;},tira=()=>{const r=hp[0],c=hp.pop(),f=hf.pop(),n=hp.length;if(n){let i=0;for(;;){let k=2*i+1;if(k>=n)break;if(k+1<n&&hf[k+1]<hf[k])k++;if(hf[k]>=f)break;hp[i]=hp[k];hf[i]=hf[k];i=k;}hp[i]=c;hf[i]=f;}return r;};
 _g[s]=0;_vz[s]=_n;_de[s]=-1;poeH(s,h(s));let ok=false;while(hp.length){const f0=hf[0],c=tira();if(c===g){ok=true;break;}if(f0>_g[c]+h(c)+1e-3)continue;const ci=c%NAW,cj=(c/NAW)|0;
  for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){if(!a&&!b)continue;const i=ci+a,j=cj+b;if(i<0||j<0||i>=NAW||j>=NAH)continue;const k=j*NAW+i,l=LIVR[k];if(!l)continue;if(B){const r=RID[j*4*NX+i*4];if(r>=0&&r!==ra&&r!==rb&&B[r])continue;}
   const v=_g[c]+(a&&b?1.414:1)*(l===2?1.7:1);if(_vz[k]!==_n||v<_g[k]-1e-4){_g[k]=v;_vz[k]=_n;_de[k]=c;poeH(k,v+h(k));}}}
 let r=null;if(ok){const p=[];for(let c=g;c>=0;c=_de[c])p.unshift({x:(c%NAW)*2-W/2,z:((c/NAW)|0)*2-D/2});
  // Na ponte e no vau, entra por uma cabeceira e sai pela outra.
  r=[];let em=0;for(const q of p){const n=TRV[fino(q.x,q.z)];if(n){if(n!==em){em=n;const c=TRAV[n-1],l=r[r.length-1]||{x,z},da=Math.hypot(c.a.x-l.x,c.a.z-l.z),db=Math.hypot(c.b.x-l.x,c.b.z-l.z);r.push(...(da<db?[c.a,c.b]:[c.b,c.a]).map(e=>({x:e.x,z:e.z})));}}else{if(em){const l=r[r.length-1];if(Math.hypot(l.x-q.x,l.z-q.z)<3)continue;}em=0;r.push(q);}}
  r.push({x:tx,z:tz});}
 if(ROTAS.size>500)ROTAS.clear();ROTAS.set(ch,r);return r&&r.slice();}
// Próximo ponto a seguir para chegar lá, ou nada quando é só ir reto.
function trilha(u,tx,tz){let o=u.tr;
 if(!o||o.v!==NAVV||Math.hypot(o.tx-tx,o.tz-tz)>1.2||o.p&&RELOG>o.ate||!o.p&&--o.n<0){
  const B=u.f&&u.f!=='t'&&soldado(u)&&!batedor(u)&&u.fig?barradas(u.f):null,ra=regiaoEm(u.x,u.z),rb=regiaoEm(tx,tz);let q={x:tx,z:tz};if(agua(tx,tz))q=enxuto(tx,tz);
  o=u.tr={tx,tz,v:NAVV,n:12,ate:RELOG+8,B,ra,rb,q:q.x!==tx||q.z!==tz?q:null,p:null,k:0};if(!reto(u.x,u.z,q.x,q.z,B,ra,rb))o.p=caminho(u.x,u.z,q.x,q.z,B,ra,rb)||(B?caminho(u.x,u.z,q.x,q.z,null):null);}
 if(!o.p)return o.q;const p=o.p;
 while(p.length>1&&Math.hypot(p[0].x-u.x,p[0].z-u.z)<1.1)p.shift();
 if(p.length>1&&(o.k=(o.k+1)%5)===0&&reto(u.x,u.z,p[1].x,p[1].z,o.B,o.ra,o.rb))p.shift();
 if(p.length<2){o.p=null;o.n=12;return o.q;}return{x:p[0].x,z:p[0].z,meio:true};}
// Altura onde se pisa: a tábua da ponte, ou o chão.
function piso(x,z){const i=fino(x,z),n=i<0?0:TRV[i];const c=n?TRAV[n-1]:PERTOP(x,z);if(!c||!c.ponte)return chao(x,z);return Math.max(chao(x,z),altPonte(c,x,z));}
const PERTOP=(x,z)=>{for(const c of TRAV)if(c.ponte){const dx=c.b.x-c.a.x,dz=c.b.z-c.a.z,l=Math.hypot(dx,dz),k=((x-c.a.x)*dx+(z-c.a.z)*dz)/(l*l);if(k>-.08&&k<1.08&&Math.abs((x-c.a.x)*dz-(z-c.a.z)*dx)/l<1.5)return c;}return null;};
function altPonte(c,x,z){const dx=c.b.x-c.a.x,dz=c.b.z-c.a.z,k=clamp(((x-c.a.x)*dx+(z-c.a.z)*dz)/(dx*dx+dz*dz),0,1);return lerp(chao(c.a.x,c.a.z),chao(c.b.x,c.b.z),k)+.12+.55*Math.sin(k*Math.PI);}

// Lugares de construção: pontos secos, longe da borda e do rio, todos na mesma margem.
for(const r of REG){
 const n=r.slots||(r.i===ILION?0:r.tipo==='praia'||r.tipo==='planicie'?4:3),cand=[];
 for(let k=0;k<NV;k+=3){if(RID[k]!==r.i||BD[k]<6||HV[k]<.5)continue;const ix=k%NX,iz=(k-ix)/NX,x=-W/2+ix*STEP,z=-D/2+iz*STEP,d=Math.hypot(x-r.x,z-r.z);if(d<2.5||d>13||distRio(x,z)<5.5)continue;cand.push([x,z,d]);}
 {const l=r.camp||r.i===ILION?0:lado(r.x,r.z);if(l)for(let k=cand.length-1;k>=0;k--)if(lado(cand[k][0],cand[k][1])!==l)cand.splice(k,1);}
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
const scene=new THREE.Scene();scene.background=new THREE.Color(0x274652);scene.fog=new THREE.Fog(0x274652,60,160);
const camera=new THREE.PerspectiveCamera(40,1,1,900);
const hemi=new THREE.HemisphereLight(0xfaf0dc,0xb98a66,.47);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff4de,.52);sun.position.set(-45,80,35);sun.castShadow=true;
sun.shadow.mapSize.set(4096,4096);Object.assign(sun.shadow.camera,{left:-60,right:60,top:50,bottom:-50,near:10,far:240});sun.shadow.bias=-.0008;sun.shadow.normalBias=.03;
scene.add(sun,sun.target);
const MATS={};
// Pintura chapada: cada superfície tem no máximo três valores (sombra, meio-tom e luz), como na cerâmica e no guache da direção de arte.
const TOM=(()=>{const v=[120,120,120,140,190,255,255,255],t=new THREE.DataTexture(new Uint8Array(v),8,1,THREE.LuminanceFormat);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t;})();
function toon(o,facetas){const m=new THREE.MeshToonMaterial(Object.assign({gradientMap:TOM},o));if(facetas)m.flatShading=true;return m;}
function mat(c,o){const k=c+(o?JSON.stringify(o):'');return MATS[k]||(MATS[k]=toon(Object.assign({color:c},o||{}),true));}
// Terra ainda não vista: barro escuro, sem cor.
const NEVOA=[.27,.215,.195],corNevoa=new THREE.Color(...NEVOA);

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
 const c=r===-2?[.16,.12,.105]:tp?TIPO[tp].cor:TIPO.praia.cor;
 let wd=0,wt=0,ws=0,wr=0;
 if(r>=0&&tp!=='praia'){wd=sm(.48,.7,n3)*(tp==='bosque'?.35:.85);wt=sm(.6,.74,fbm(x*.33+3,z*.33-5))*.75;}
 if(tp==='praia')wd=sm(.45,.7,n3)*.5;
 if(h>5)wr=sm(5,9,h)*(.55+n2*.45);
 if(tp==='colina'||tp==='montanha'){const R=REG[r],dc=Math.hypot(x-R.x,z-R.z);wr=Math.max(wr,sm(13,5,dc+(n-.5)*4)*.75);}
 if(tp==='colina')wr=Math.min(wr,.5);
 const cd=costa(x,z),pn=cd<16?penhasco(x,z):0;ws=Math.max(1-sm(2.5+n2*2,7+n*3,cd),1-sm(-.15,.95,h));if(pn>0){ws*=1-pn;if(cd<.7+n2*1.4)wr=Math.max(wr,pn);}
 if(h<-.1)wt=Math.max(wt,sm(-.1,-1.2,h)*.9);
 if(r>=0&&REG[r].camp)wt=Math.max(wt,1-sm(11,13,Math.hypot(x-REG[r].x,z-REG[r].z)));
 PESO[i*4]=wd;PESO[i*4+1]=wt;PESO[i*4+2]=ws;PESO[i*4+3]=wr;
 BASE[i*3]=c[0];BASE[i*3+1]=c[1];BASE[i*3+2]=c[2];
}
// Terra batida em volta de cada lugar de construir.
for(const[px,pz,pr]of PADS){const e=pr+1;for(let iz=Math.ceil((pz-e+D/2)/STEP);iz<=(pz+e+D/2)/STEP;iz++)for(let ix=Math.ceil((px-e+W/2)/STEP);ix<=(px+e+W/2)/STEP;ix++){if(ix<0||iz<0||ix>=NX||iz>=NZ)continue;const i=iz*NX+ix;if(RID[i]<0)continue;const x=-W/2+ix*STEP,z=-D/2+iz*STEP,d=Math.hypot(x-px,z-pz);if(d<e)PESO[i*4+1]=Math.max(PESO[i*4+1],(1-sm(pr-.8,e,d+(vnoise(x*1.1,z*1.1)-.5)*1.2))*.95);}}
terrGeo.setAttribute('peso',new THREE.BufferAttribute(PESO,4));
// Dono, seleção e névoa entram como uma tinta por cima da cor da terra (rgb + força).
const TINTA=new Float32Array(NV*4);terrGeo.setAttribute('tinta',new THREE.BufferAttribute(TINTA,4));
terrGeo.attributes.color.array.set(BASE);
// Ruído pequeno que recorta as manchas de cor; nada de foto no chão.
const ruido=(()=>{const d=new Uint8Array(64*64);for(let i=0;i<d.length;i++)d[i]=hash(i%64,(i/64)|0)*255;const t=new THREE.DataTexture(d,64,64,THREE.LuminanceFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;})();
const terrMat=toon({vertexColors:true});
terrMat.onBeforeCompile=sh=>{
 sh.uniforms.tRui={value:ruido};
 sh.vertexShader='attribute vec4 peso,tinta;varying vec4 vPeso,vTin;varying vec2 vXZ;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPeso=peso;vTin=tinta;vXZ=position.xz;');
 sh.fragmentShader='uniform sampler2D tRui;varying vec4 vPeso,vTin;varying vec2 vXZ;\nfloat rui(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(tRui,(i+f+.5)/64.).r;}\n'+
  sh.fragmentShader.replace('#include <color_fragment>','').replace('#include <map_fragment>',[
  'float n1=rui(vXZ*.13)*.68+rui(vXZ*.42+9.3)*.32,n2=rui(vXZ*.8+31.7)-.5;vec3 cc=vColor;',
  'cc=mix(cc,cc*vec3(1.05,1.,.9),smoothstep(.45,.5,vPeso.x+n2*.2));',
  'cc=mix(cc,vec3(.775,.465,.28),smoothstep(.47,.53,vPeso.y+n2*.3));',
  'cc=mix(cc,vec3(.72,.4,.235),smoothstep(.5,.55,vPeso.w+n2*.35));',
  'cc=mix(cc,vec3(.925,.805,.6),smoothstep(.47,.53,vPeso.z+n2*.25));',
  'cc*=mix(.925,1.,smoothstep(.4,.425,n1))*mix(1.,1.06,smoothstep(.62,.645,n1));',
  'cc=mix(cc,vTin.rgb,vTin.a);diffuseColor.rgb*=cc;'].join('\n'));
};
// Mesma geometria com outra esfera de contorno (ou outro pedaço da malha): o que está fora da câmera nem é desenhado.
function pedaco(geo,cx,cy,cz,raio,ind){const g=new THREE.BufferGeometry();for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);g.setIndex(ind||geo.index);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(cx,cy,cz),raio);return g;}
{const PX=8,PZ=6,lx=(NX-1)/PX,lz=(NZ-1)/PZ;
 for(let a=0;a<PX;a++)for(let b=0;b<PZ;b++){const x0=Math.floor(a*lx),x1=Math.floor((a+1)*lx),z0=Math.floor(b*lz),z1=Math.floor((b+1)*lz),I=new Uint32Array((x1-x0)*(z1-z0)*6);let k=0;
  for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){const i=z*NX+x;I[k++]=i;I[k++]=i+NX;I[k++]=i+1;I[k++]=i+NX;I[k++]=i+NX+1;I[k++]=i+1;}
  const t=new THREE.Mesh(pedaco(terrGeo,-W/2+(x0+x1)/2*STEP,4,-D/2+(z0+z1)/2*STEP,Math.hypot(lx,lz)*STEP/2+12,new THREE.BufferAttribute(I,1)),terrMat);t.receiveShadow=true;scene.add(t);}}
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
 for(let i=0;i<NV;i++){const r=RID[i],o=i*4;let a=0,t=NEVOA;
  if(r>=0){const R=REG[r];
   if(!R.explorado)a=.88;else if(R.dono){a=(1-sm(1,1.35,EB[i]))*(R.dono===S.jog?.38:.32);t=F[R.dono].c;}
   TINTA[o]=t[0];TINTA[o+1]=t[1];TINTA[o+2]=t[2];
   const s=r===S.sel?.2:r===S.hover?.1:0;
   if(s){const n=s+a*(1-s);TINTA[o]=(1*s+t[0]*a*(1-s))/n;TINTA[o+1]=(.94*s+t[1]*a*(1-s))/n;TINTA[o+2]=(.8*s+t[2]*a*(1-s))/n;a=n;}
  }
  TINTA[o+3]=a;
 }
 terrGeo.attributes.tinta.needsUpdate=true;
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
  const b=RID[idx(ix+1,iz)];if(a!==b&&a>=0&&b>=0)add(chave(a,b),(2*ix+1)+','+(2*iz-1),(2*ix+1)+','+(2*iz+1));
  const c=RID[idx(ix,iz+1)];if(a!==c&&a>=0&&c>=0)add(chave(a,c),(2*ix-1)+','+(2*iz+1),(2*ix+1)+','+(2*iz+1));}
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
   // Com os pontos espaçados por igual, a média com os vizinhos desfaz a escadinha da grade; as pontas ficam presas.
   for(let it=0;it<150;it++){const q=pts.map(p=>[p[0],p[1]]);for(let j=1;j<pts.length-1;j++)for(const c of[0,1])q[j][c]=(pts[j-1][c]+pts[j][c]*2+pts[j+1][c])/4;pts=q;}
   const n=pts.length,pos=new Float32Array(n*2*3),uv=new Float32Array(n*2*2),ind=[];let acc=0;const w=.21;
   for(let j=0;j<n;j++){const[a,b]=pts[j],p0=pts[Math.max(0,j-1)],p1=pts[Math.min(n-1,j+1)];let tx=p1[0]-p0[0],tz=p1[1]-p0[1];const tl=Math.hypot(tx,tz)||1;tx/=tl;tz/=tl;
    if(j)acc+=Math.hypot(a-pts[j-1][0],b-pts[j-1][1]);
    for(const sd of[-1,1]){const x=a-tz*w*sd,z=b+tx*w*sd,y=Math.max(altura(x,z),-.3)+.12;const o=(j*2+(sd>0))*3;pos[o]=x;pos[o+1]=y;pos[o+2]=z;uv[(j*2+(sd>0))*2]=acc;uv[(j*2+(sd>0))*2+1]=sd>0?1:0;}
    if(j<n-1){const v=j*2;ind.push(v,v+1,v+2,v+1,v+3,v+2);}}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(ind);
   const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
    uniforms:{cor:{value:new THREE.Color(1,1,1)},op:{value:1},traco:{value:0}},
    vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 cor;uniform float op,traco;varying vec2 vU;void main(){float e=1.-abs(vU.y*2.-1.);float a=smoothstep(0.,.18,e);if(traco>.5&&fract(vU.x*.55)>.55)discard;gl_FragColor=vec4(cor,a*op);}'});
   const mesh=new THREE.Mesh(g,m);mesh.renderOrder=3;scene.add(mesh);
   const[ra,rb]=k.split('|').map(Number);BORDAS.push({a:ra,b:rb,mesh,m});
  }
 }
}
function pintarBordas(){
 const ouro=new THREE.Color(0xffe08a),branco=new THREE.Color(0xf6e9cb);
 for(const B of BORDAS){
  const A=REG[B.b],Z=B.a>=0?REG[B.a]:null;// b é sempre >= a; a pode ser o mar (-1)
  const ex=A.explorado||(Z&&Z.explorado),da=A.dono,dz=Z?Z.dono:null;
  let vis=!!ex,cor=branco,op=.9,tr=0;
  if(!Z){vis=A.explorado&&!!da&&da!=='t'||A.explorado&&da==='t'&&A.i!==ILION;cor=da?branco.clone().lerp(new THREE.Color(F[da].cor),.5):branco;op=.9;tr=0;}
  else if(da!==dz&&(da||dz)){const f=S.jog&&(da===S.jog||dz===S.jog)?S.jog:(da&&da!=='t'?da:(dz||da));cor=branco.clone().lerp(new THREE.Color(F[f].cor),.5);op=.9;tr=0;if(!(A.explorado&&Z.explorado))op=.5;}
  else if(!A.explorado||!Z.explorado){op=.3;tr=1;}
  if(S.sel>=0&&(B.b===S.sel||B.a===S.sel)){cor=ouro;op=1;tr=0;vis=true;}
  B.mesh.visible=vis;B.m.uniforms.cor.value.copy(cor);B.m.uniforms.op.value=op;B.m.uniforms.traco.value=tr;
 }
}

// ---------- Minimapa: o mapa inteiro num canto, com a área que a câmera vê; clique para ir até lá.
const MINI=$('#mini'),mctx=MINI.getContext('2d'),MW=216,MD=162,MXW=XMAX-XMIN,MZD=2*ZMAX;MINI.width=MW*2;MINI.height=MD*2;mctx.scale(2,2);
const MIDX=new Int16Array(MW*MD),MH=new Float32Array(MW*MD);
for(let j=0;j<MD;j++)for(let i=0;i<MW;i++){const x=XMIN+i/MW*MXW,z=-ZMAX+j/MD*MZD;MIDX[j*MW+i]=regiaoEm(x,z);MH[j*MW+i]=altura(x,z);}
const miniBase=document.createElement('canvas');miniBase.width=MW;miniBase.height=MD;
function desenharMini(){
 const c=miniBase.getContext('2d'),im=c.createImageData(MW,MD);
 for(let k=0;k<MW*MD;k++){const r=MIDX[k];let col;
  if(r===-2)col=[28,19,17];else if(r<0)col=[47,85,102];
  else{const R=REG[r];if(!R.explorado)col=[74,58,51];else if(R.dono){const t=F[R.dono].c;col=[t[0]*230,t[1]*230,t[2]*230];}else{const t=TIPO[R.tipo].cor;col=[t[0]*245,t[1]*245,t[2]*245];}
   if(r===S.sel)col=col.map(v=>Math.min(255,v*1.35+30));const h=MH[k];if(h>5)col=col.map(v=>v*(1+Math.min(.25,(h-5)*.03)));}
  im.data[k*4]=col[0];im.data[k*4+1]=col[1];im.data[k*4+2]=col[2];im.data[k*4+3]=255;}
 c.putImageData(im,0,0);
}
const plano=new THREE.Plane(new THREE.Vector3(0,1,0),0),raio=new THREE.Raycaster(),cantos=[[-1,-1],[1,-1],[1,1],[-1,1]],pv=new THREE.Vector3(),v2=new THREE.Vector2();
const toMini=(x,z)=>[(x-XMIN)/MXW*MW,(z+ZMAX)/MZD*MD];
function desenharVisao(){
 mctx.imageSmoothingEnabled=false;mctx.drawImage(miniBase,0,0);
 mctx.strokeStyle='#fff6d8';mctx.lineWidth=1.5;mctx.beginPath();
 cantos.forEach(([a,b],k)=>{v2.set(a,b);raio.setFromCamera(v2,camera);if(!raio.ray.intersectPlane(plano,pv))pv.set(cam.x+a*60,0,cam.z-60);const[x,y]=toMini(pv.x,pv.z);k?mctx.lineTo(x,y):mctx.moveTo(x,y);});
 mctx.closePath();mctx.stroke();
 if(S.jog){
  // Barricadas: contorno claro na terra fechada.
  for(const r of REG)if(r.barr&&(r.explorado||r.dono===S.jog)){mctx.strokeStyle=r.barrAtk?'#ff6a52':'#f0d9a0';mctx.lineWidth=1.4;mctx.setLineDash([2,1.6]);mctx.beginPath();contorno(r).forEach((p,k)=>{const[x,y]=toMini(p.x,p.z);k?mctx.lineTo(x,y):mctx.moveTo(x,y);});mctx.closePath();mctx.stroke();mctx.setLineDash([]);}
  // Vaus e pontes: por onde se passa o rio.
  for(const c of TRAV){const[x,y]=toMini(c.a.x,c.a.z),[p,q]=toMini(c.b.x,c.b.z);mctx.lineCap='round';mctx.strokeStyle='#1c1311';mctx.lineWidth=4.4;mctx.beginPath();mctx.moveTo(x,y);mctx.lineTo(p,q);mctx.stroke();mctx.strokeStyle=c.ponte?'#e0a050':'#f1e2c3';mctx.lineWidth=2.4;if(!c.ponte)mctx.setLineDash([.4,3.2]);mctx.stroke();mctx.setLineDash([]);}
  // Para onde vão os escolhidos.
  mctx.strokeStyle='#f0d9a0cc';mctx.lineWidth=1;for(const u of SELE){if(u.morto||!u.mov)continue;const[x,y]=toMini(u.x,u.z),[p,q]=toMini(u.mira?u.mira.x:u.posto.x,u.mira?u.mira.z:u.posto.z);if(Math.hypot(p-x,q-y)<4)continue;mctx.beginPath();mctx.moveTo(x,y);mctx.lineTo(p,q);mctx.stroke();}
  // Gente: aldeões em pontinhos, soldados na cor do povo, heróis em losango. Os seus têm borda clara; coluna troiana pisca.
  const pisca=Math.sin(performance.now()/160)>0;
  for(const cam of[0,1,2])for(const u of U){if(u.morto||!u.fig.root.visible)continue;const sd=soldado(u),eu=u.f===S.jog,k=!sd?0:eu?2:1;if(k!==cam||!sd&&!eu)continue;const[x,y]=toMini(u.x,u.z);
   if(!sd){mctx.fillStyle='#f1e2c3';mctx.fillRect(x-.6,y-.6,1.2,1.2);continue;}
   const h=heroi(u)||u.tipo==='heitor',r=h?4.6:2.7,ataca=u.raid&&u.raid.fase!=='volta';
   mctx.fillStyle=eu?(SELE.has(u)?'#ffd24a':'#fff'):u.f==='t'?(ataca&&pisca?'#ffc9b8':'#ff5a42'):hexc(u.f);mctx.strokeStyle='#1c1311';mctx.lineWidth=1;mctx.beginPath();
   if(h){mctx.moveTo(x,y-r);mctx.lineTo(x+r,y);mctx.lineTo(x,y+r);mctx.lineTo(x-r,y);mctx.closePath();}else mctx.arc(x,y,r,0,7);mctx.fill();mctx.stroke();}
  // Quantos guerreiros há em cada terra: os seus em branco, os inimigos em vermelho.
  const Q={};for(const u of U){if(u.morto||!u.fig.root.visible||!soldado(u))continue;const eu=u.f===S.jog;if(!eu&&!hostis(S.jog,u.f))continue;const k=regiaoEm(u.x,u.z)+(eu?'a':'b'),q=Q[k]||(Q[k]={n:0,x:0,z:0,eu});q.n++;q.x+=u.x;q.z+=u.z;}
  mctx.font='700 10px "DM Sans",sans-serif';mctx.textAlign='center';mctx.lineJoin='round';for(const k in Q){const q=Q[k];if(q.n<2)continue;const[x,y]=toMini(q.x/q.n,q.z/q.n),yy=q.eu?y-6:y+13;mctx.lineWidth=2.6;mctx.strokeStyle='#1c1311';mctx.strokeText(q.n,x,yy);mctx.fillStyle=q.eu?'#fff':'#ff8a74';mctx.fillText(q.n,x,yy);}
  for(const r of REG)if(r.dono===S.jog&&(r.toma||U.some(u=>u.raid&&!u.morto&&u.raid.r===r.i&&u.raid.fase!=='volta'))){const[x,y]=toMini(r.x,r.z);mctx.strokeStyle='#ff6a52';mctx.lineWidth=2;mctx.beginPath();mctx.arc(x,y,5+3*Math.sin(performance.now()/180),0,7);mctx.stroke();}}
}
MINI.addEventListener('contextmenu',e=>e.preventDefault());
MINI.addEventListener('pointerdown',e=>{const b=MINI.getBoundingClientRect(),x=XMIN+(e.clientX-b.left)/b.width*MXW,z=-ZMAX+(e.clientY-b.top)/b.height*MZD;if(e.button===2){if(!S.jogando)return;if(sele().length)ordemPonto(x,z);else{const ri=regiaoEm(x,z);if(ri>=0)ordemExercito(ri);}return;}cam.tx=x;cam.tz=z-cam.td*Math.cos(PITCH)*.1;});

// Rochedos soltos no mar, em volta da ilha: x, z e raio.
const ILHOTAS=[[-124,-117,3.4],[-119,-121,2],[-70,-113,2.6],[-65,-116,1.5],[20,-114,4],[26,-117,2.4],[60,-118,1.8],[88,-112,2.2],[-163,-52,2.2],[-161,30,2.8],[-164,36,1.6],[-162,58,1.8],[-163,104,2],[-120,126,2.2],[-36,126,2.6],[-31,127,1.5],[52,126.5,2],[163,-60,2],[163,28,2.4],[164,64,1.7],[161,112,2.4]].filter(q=>costa(q[0],q[1])<-q[2]-.6);
// Mar e rio: um plano de água com espuma junto à margem.
const water=(()=>{
 const g=new THREE.PlaneGeometry(420*K,320*K,98,74);g.rotateX(-Math.PI/2);
 const p=g.attributes.position,prof=new Float32Array(p.count);for(let i=0;i<p.count;i++)prof[i]=-altura(p.getX(i),p.getZ(i));
 g.setAttribute('prof',new THREE.BufferAttribute(prof,1));
 // A margem sai da altura do terreno, ponto a ponto, numa textura: a malha da água é grossa demais para um contorno limpo.
 const alt=new Uint8Array(NV*2);for(let i=0;i<NV;i++){const x=-W/2+(i%NX)*STEP,z=-D/2+((i/NX)|0)*STEP;let d=Math.max(0,-costa(x,z));if(d>0)for(const q of ILHOTAS)d=Math.min(d,Math.max(.05,Math.hypot(x-q[0],z-q[1])-q[2]*.95));alt[i*2]=clamp((1-HV[i])*51,0,255);alt[i*2+1]=clamp(d*20,0,255);}const tAlt=new THREE.DataTexture(alt,NX,NZ,THREE.LuminanceAlphaFormat);tAlt.minFilter=tAlt.magFilter=THREE.LinearFilter;tAlt.needsUpdate=true;
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tAlt:{value:tAlt},t:{value:0},raso:{value:new THREE.Color(0x4a7a86)},fundo:{value:new THREE.Color(0x2f5566)},luz:{value:new THREE.Color(1,1,1)}},
  vertexShader:'attribute float prof;uniform float t;varying float vP;varying vec2 vW;void main(){vP=prof;vec3 p=position;vW=p.xz;p.y+=sin(p.x*.5+t*1.3)*.04+cos(p.z*.6+t)*.04;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
  fragmentShader:'uniform sampler2D tAlt;uniform float t;uniform vec3 raso,fundo,luz;varying float vP;varying vec2 vW;void main(){vec2 ua=((vW+vec2('+(W/2).toFixed(1)+','+(D/2).toFixed(1)+'))/'+STEP.toFixed(2)+'+.5)/vec2('+NX.toFixed(1)+','+NZ.toFixed(1)+');vec2 d0=abs(ua-.5);float dn=max(d0.x,d0.y);vec4 tx=texture2D(tAlt,ua);float pr=dn<.497?tx.r*5.-1.:vP,mr=dn<.497?tx.a*12.75:12.;float o=sin(vW.x*.9+vW.y*.4+t*.9)*sin(vW.y*.7-t*.6);vec3 c=mix(raso,fundo,smoothstep(.95,1.05,pr+o*.12));c*=1.+.07*smoothstep(.72,.76,o*sin(vW.x*.21-vW.y*.33));float m=.26+.1*sin(t*1.1+vW.x*.5+vW.y*.4)+o*.06;float e=1.-smoothstep(m,m+.05,pr);float ma=mr+o*.35+sin(vW.x*.7)*sin(vW.y*.8)*.3;c=mix(c,raso*1.16,(1.-smoothstep(3.6,3.75,ma))*step(.02,mr)*.75);float q=1.6+.25*sin(t*.9+vW.x*.15);e=max(e,step(.02,mr)*max(1.-smoothstep(.75,.85,ma),smoothstep(q-.02,q+.05,ma)*(1.-smoothstep(q+.28,q+.36,ma))*smoothstep(-.35,-.25,sin(vW.x*.55+vW.y*.4))));c=mix(c,vec3(.965,.91,.79),e);gl_FragColor=vec4(c*luz,mix(.93,1.,e)*smoothstep(-.02,.03,pr));}'});
 const w=new THREE.Mesh(g,m);w.renderOrder=2;scene.add(w);return m;
})();

// Vegetação e pedras em instâncias; ficam escuras sob a névoa.
const FLORA=[];
// Onde ficam os canteiros de cada campo fértil (a vegetação não nasce em cima deles).
const CAMPOS=[];
for(const R of REG){if(R.tipo!=='planicie')continue;let n=0;
 for(let k=0;k<16&&n<9;k++){const a=k/9*6.283+hash(R.x,R.z+k)*.6,d=4.5+hash(R.x+k,R.z)*7+(k>8?4:0),x=R.x+Math.sin(a)*d,z=R.z+Math.cos(a)*d;
  if(regiaoEm(x,z)!==R.i||altura(x,z)<.4||distRio(x,z)<5.5||R.slot.some(s=>Math.hypot(s.x-x,s.z-z)<4)||CAMPOS.some(c=>Math.hypot(c.x-x,c.z-z)<4.2))continue;
  CAMPOS.push({x,z,w:3.6+hash(x,z)*1.8,d:2.6+hash(z,x)*1.2,rot:a+(hash(x+1,z)-.5)*.6,k:k+R.i,reg:R.i});n++;}}
// Obstáculos que a gente contorna (troncos, pedras, construções, torres), guardados em quadrículas.
const OBST=new Map(),PALI=[],chaveO=(x,z)=>Math.floor(x/4)+','+Math.floor(z/4);
function obstaculo(x,z,r,slot){const k=chaveO(x,z);if(!OBST.has(k))OBST.set(k,[]);OBST.get(k).push({x,z,r,slot});}
function emVolta(x,z,fn){for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const l=OBST.get(chaveO(x+a*4,z+b*4));if(l)for(const o of l)if(!o.slot||o.slot.b)fn(o,o.slot?(o.slot.b.t==='rei'?2.1:1.35):o.r);}}
for(const r of REG)for(const s of r.slot)obstaculo(s.x,s.z,1.35,s);
// Plantas e pedras em grupos por quadra do mapa, para a câmera pular as quadras que não vê.
function flora(geo,cor,lista,sombra){
 const mt=toon({color:0xffffff}),Q=40,grupos=new Map(),o=new THREE.Object3D(),c=new THREE.Color();
 for(const t of lista){const k=Math.floor(t.x/Q)+','+Math.floor(t.z/Q);if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(t);}
 for(const [k,l] of grupos){const [a,b]=k.split(',').map(Number),m=new THREE.InstancedMesh(pedaco(geo,(a+.5)*Q,5,(b+.5)*Q,Q*.71+9),mt,l.length);
  m.castShadow=sombra;m.receiveShadow=true;
  l.forEach((t,k)=>{o.position.set(t.x,t.y,t.z);o.rotation.set(0,t.r,0);o.scale.set(t.s,t.s*(t.sy||1),t.s);o.updateMatrix();m.setMatrixAt(k,o.matrix);});
  scene.add(m);
  FLORA.push({paint(){l.forEach((t,k)=>{const R=REG[t.reg];c.setHex(cor);c.multiplyScalar(t.v);if(!R||!R.explorado)c.lerp(corNevoa,.86).multiplyScalar(1.12);m.setColorAt(k,c);});m.instanceColor.needsUpdate=true;}});}
}
{
 const pines=[],olives=[],cyp=[],rocks=[],reeds=[],cobre=[],pepitas=[],moitas=[],trigo=[];
 const lagoPerto=(x,z)=>{let m=1e9;for(const L of LAGOS)m=Math.min(m,Math.hypot(x-L.x,z-L.z)-L.r);return m;};
 const livre=(x,z)=>{const r=regiaoEm(x,z);if(r<0)return false;for(const c of[...TRAV,...SITIO])if(c&&(Math.hypot(c.x-x,c.z-z)<5||Math.hypot(c.a.x-x,c.a.z-z)<3.4||Math.hypot(c.b.x-x,c.b.z-z)<3.4))return false;if(PICOS.some(q=>Math.hypot(q[0]-x,q[1]-z)<q[2]*.95))return false;if(CAMPOS.some(c=>Math.abs(c.x-x)<3.4&&Math.abs(c.z-z)<3.4))return false;return REG[r].slot.every(s=>Math.hypot(s.x-x,s.z-z)>2.8)&&Math.hypot(REG[r].x-x,REG[r].z-z)>2.2;};
 for(let z=-ZMAX;z<=ZMAX;z+=1.25)for(let x=XMIN;x<=XMAX;x+=1.25){
  const jx=x+(hash(x,z)-.5)*1.3,jz=z+(hash(z,x)-.5)*1.3,r=regiaoEm(jx,jz);if(r<0)continue;
  const h=altura(jx,jz),t=REG[r].tipo,p=hash(jx*3.1,jz*1.7),dr=distRio(jx,jz);
  if(r===ILION&&Math.hypot(jx-TX,jz-TZ)<13||Math.hypot(jx-pertoPortao(19).x,jz-pertoPortao(19).z)<7)continue;
  const dl=lagoPerto(jx,jz);if(dl>.2&&dl<2.8&&h>-.4&&p<.45){reeds.push({x:jx,y:h,z:jz,r:p*9,s:.7+p,reg:r,v:.9+p*.3});continue;}
  if(dr<4.2&&dr>2.4&&h>-.3&&p<.28){reeds.push({x:jx,y:h,z:jz,r:p*9,s:.6+p,reg:r,v:.9+p*.3});continue;}
  if(h<.4||!livre(jx,jz))continue;
  const base={x:jx,y:h-.1,z:jz,r:p*20,reg:r,v:.85+hash(jx,jz*2)*.3};
  // A câmera olha do sul: nenhuma copa nasce logo à frente de um lugar de construir, para não esconder o que se ergue ali.
  const tapa=REG[r].slot.some(s=>Math.abs(s.x-jx)<3.2&&jz>s.z-2.6&&jz-s.z<6.5);
  if(tapa&&t!=='praia'){if(p>.9)moitas.push(Object.assign(base,{s:.6+hash(jz,jx)*.5}));continue;}
  if(t==='bosque'&&p<.42)(p<.24?pines:olives).push(Object.assign(base,{s:1.05+hash(jz,jx)*.5}));
  else if(t==='montanha'&&p<(h>9?.045:.2))(h>9?rocks:pines).push(Object.assign(base,{s:h>9?1.3+p*8:1+p*1.4}));
  else if((t==='planicie'||t==='rio'||t==='santuario')&&p<.06)(p<.035?olives:cyp).push(Object.assign(base,{s:1+p*6}));
  else if(t==='colina'&&p<.025)cyp.push(Object.assign(base,{s:1+p*12}));
  else if(t==='portao'&&p<.14)(p<.06?cyp:p<.1?pines:rocks).push(Object.assign(base,{s:1+p*5}));
  else if(t==='praia'&&p<.025)rocks.push(Object.assign(base,{s:.5+p*10}));
  else if(p>.985)cyp.push(Object.assign(base,{s:.9}));
  else if(p>.955)moitas.push(Object.assign(base,{s:.7+hash(jz,jx)*.8}));
 }
 for(const R of REG){if(R.tipo!=='colina'&&R.tipo!=='montanha')continue;const n=R.tipo==='colina'?9:5;
  for(let k=0;k<n;k++){const a=k/n*6.283+hash(R.x+k,R.z)*.7,d=4.5+hash(R.z+k,R.x)*6.5,x=R.x+Math.sin(a)*d,z=R.z+Math.cos(a)*d,h=altura(x,z);
   if(h<.4||!livre(x,z)||regiaoEm(x,z)!==R.i)continue;const s=2+hash(x,z)*1.6;cobre.push({x,y:h-.15,z,r:a*3,s,reg:R.i,v:.9+hash(z,x)*.25});
   for(let j=0;j<3;j++){const b=a+j*2.1,e=.55*s;pepitas.push({x:x+Math.sin(b)*e,y:h+.05,z:z+Math.cos(b)*e,r:b,s:.5+hash(x+j,z)*.4,reg:R.i,v:1});}}}
 for(const t of[...pines,...olives,...cyp])obstaculo(t.x,t.z,.16*t.s+.1);for(const t of rocks)obstaculo(t.x,t.z,.5*t.s);
 // Copas em bolas lisas e largas, pedras em facetas grandes: a mesma família de formas da imagem-alvo.
 const torto=(g,a)=>{const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=hash(x*7.3+y*3.1,z*5.7-y*2.3)-.5;p.setXYZ(i,x+k*a,y+k*a*.6,z+(hash(z*6.1,x*4.3+y)-.5)*a);}g.computeVertexNormals();return g;};
 const juntar=gs=>{const P=[],N=[];for(const g0 of gs){const g=g0.index?g0.toNonIndexed():g0;P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));return g;};
 const bola=(r,x,y,z,ay)=>{const b=new THREE.SphereGeometry(r,7,4);b.scale(1,ay||.8,1);b.translate(x,y,z);return b;};
 const pau=(r0,r1,h,x,y,z,rz,rx)=>{const c=new THREE.CylinderGeometry(r0,r1,h,5);c.translate(0,h/2,0);c.rotateZ(rz||0);c.rotateX(rx||0);c.translate(x,y,z);return c;};
 const troncoO=juntar([pau(.09,.16,.75,0,0,0),pau(.05,.09,.75,0,.65,0,.6),pau(.05,.09,.75,0,.65,0,-.6),pau(.04,.08,.7,0,.65,0,0,.45)]);
 const troncoP=pau(.07,.14,2.4,0,0,0),troncoC=pau(.07,.1,.7,0,0,0);
 const olive=juntar([bola(.58,0,1.6,0,.72),bola(.46,.52,1.38,.1,.72),bola(.46,-.52,1.4,-.08,.72),bola(.4,.05,1.36,.45,.7)]);
 // Pinheiro-manso, de copa em guarda-chuva, comum na costa do Egeu.
 const pine=juntar([bola(.82,0,2.5,0,.42),bola(.5,.5,2.36,.2,.45),bola(.5,-.48,2.4,-.15,.45),bola(.45,.02,2.72,.05,.5)]);
 const cypG=juntar([(()=>{const b=new THREE.SphereGeometry(.36,7,6);const p=b.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i)/.36,k=y>0?1-.45*y*y:1;p.setXYZ(i,p.getX(i)*k,y*1.55,p.getZ(i)*k);}b.computeVertexNormals();b.translate(0,1.95,0);return b;})()]);
 const moita=juntar([bola(.42,0,.2,0,.75),bola(.32,.38,.14,.08,.75),bola(.3,-.34,.14,.05,.75)]);
 const pedra=(k,a)=>{const g=torto(new THREE.DodecahedronGeometry(.55,0),a);g.scale(1.1,k,1);g.translate(0,.12,0);return g;};
 const rock=pedra(.72,.3),rochaC=pedra(1,.34),reed=juntar([[0,0,0],[.16,.05,.25],[-.14,.1,-.28]].map(([x,z,t])=>{const c=new THREE.ConeGeometry(.07,1.1,3);c.translate(0,.5,0);c.rotateZ(-t);c.translate(x,0,z);return c;}));
 flora(troncoO,0x3a251b,olives,true);flora(troncoP,0x4a2c1c,pines,true);flora(troncoC,0x3a251b,cyp,true);
 flora(pine,0x5c6a3a,pines,true);flora(olive,0x7d8246,olives,true);flora(cypG,0x4a5a35,cyp,true);flora(moita,0x6f7440,moitas,true);
 flora(rock,0xc98d58,rocks,true);
 // Penhascos: blocos em pé ao longo da costa, mais altos onde a terra é alta; e os rochedos do mar.
 {const pe=[],pc=[],perto=(x,z)=>{let m=1e9,b=0;for(const r of REG){const d=(r.x-x)**2+(r.z-z)**2;if(d<m){m=d;b=r.i;}}return b;};
  for(let z=-ZMAX;z<=ZMAX;z+=1.2)for(let x=XMIN;x<=XMAX;x+=1.2){const jx=x+(hash(x,z)-.5)*1.1,jz=z+(hash(z,x)-.5)*1.1,cd=costa(jx,jz);if(cd<-1.7||cd>.35)continue;const p=penhasco(jx,jz);if(p<.35)continue;
   const q=hash(jx*1.7,jz*2.3),e=.0,topo=Math.max(.4,altura(jx,jz)),fora=cd<-.9;(q<.5?pe:pc).push({x:jx,y:-1,z:jz,r:q*20,s:1.7+q*.9,sy:(fora?1.5+q*1.3:clamp(topo+1.15+q*.5,2.4,6.5))*p/(1.7+q*.9),reg:perto(jx,jz),v:.86+hash(jz,jx)*.26});}
  for(const[x,z,r]of ILHOTAS){const g=perto(x,z);for(let k=0;k<Math.round(r*2.4);k++){const a=k*2.4,d=r*.8*Math.sqrt(k/(r*2.4)),q=hash(x+k,z);(k%2?pe:pc).push({x:x+Math.cos(a)*d,y:-.7,z:z+Math.sin(a)*d,r:a,s:r*(.75-.3*d/r)+q*.5,sy:.75+q*.55-.3*d/r,reg:g,v:.95+q*.2});}}
  // Montes do Ida: cones de pedra em facetas, com cristas; juntos formam a serra.
  const mo=[];for(const[x,z,r,k]of PICOS){const g=perto(x,z),c=Math.max(0,altura(x,z)-1.5);mo.push({x,y:c,z,r:hash(x,z)*6,s:r,sy:k/r,reg:g,v:1});for(let a=0;a<3;a++){const b=a*2.1+hash(z,x)*6,d=r*.8;mo.push({x:x+Math.cos(b)*d,y:Math.max(0,altura(x+Math.cos(b)*d,z+Math.sin(b)*d)-1),z:z+Math.sin(b)*d,r:b,s:r*.5,sy:k*.42/(r*.5),reg:g,v:.94+a*.04});}
   for(let a=-r;a<=r;a+=2.2)for(let b=-r;b<=r;b+=2.2)if(Math.hypot(a,b)<r*.85)obstaculo(x+a,z+b,1.5);}
  const serra=()=>{const N=11,A=[[0,1],[.3,.66],[.62,.32],[1.02,-.12]],P=[],v=(i,k)=>{const n=i%N,q=hash(n*3.7,k*1.9),cr=n%2?1:.72,[r0,y]=A[k];if(!k)return[.03,1,.02];const a=n/N*6.2832+(q-.5)*.28,r=r0*(k===3?.92+.16*q:cr+.2*q);return[Math.cos(a)*r,y+(n%2?.05:-.05)*(k<3?1:0)+(q-.5)*.05,Math.sin(a)*r];};
   for(let k=0;k<3;k++)for(let i=0;i<N;i++){const a=v(i,k),b=v(i+1,k),c=v(i,k+1),d=v(i+1,k+1);if(k)P.push(...a,...b,...c);P.push(...b,...d,...c);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.computeVertexNormals();return g;};
  flora(serra(),0xcf8d5a,mo,true);
  const bl=k=>{const g=torto(new THREE.DodecahedronGeometry(.62,0),.22);g.scale(1,.95,1);g.rotateY(k);g.translate(0,.5,0);return g;};flora(bl(0),0xb98458,pe,true);flora(bl(1.3),0x9a6848,pc,true);}
 // Cobre: rocha de barro com pedras de minério esverdeado na base.
 for(const t of cobre)obstaculo(t.x,t.z,.5*t.s);
 flora(rochaC,0xbf6a3e,cobre,true);
 const pep=torto(new THREE.DodecahedronGeometry(.4,0),.12);flora(pep,0x8cc0a4,pepitas,true);flora(reed,0x7f8a45,reeds,false);
 // Espigas em pé nos canteiros maduros.
 for(const c of CAMPOS){if(c.k%3)continue;const co=Math.cos(c.rot),se=Math.sin(c.rot);
  for(let a=-c.w/2+.35;a<c.w/2-.2;a+=.55)for(let b=-c.d/2+.3;b<c.d/2-.15;b+=.62){const x=c.x+a*co+b*se,z=c.z-a*se+b*co;trigo.push({x,y:chao(x,z)+.05,z,r:c.rot,s:1.25+hash(x,z)*.3,reg:c.reg,v:.94+hash(z,x)*.12});}}
 const espiga=juntar([pau(.02,.02,.5,0,0,0),...[0,1,2].flatMap(k=>[-1,1].map(l=>{const g=new THREE.SphereGeometry(.09,4,2);g.scale(.75,1.7,.6);g.rotateZ(-l*.5);g.translate(l*.075,.52+k*.15,0);return g;})),(()=>{const g=new THREE.SphereGeometry(.075,4,2);g.scale(.8,2,.7);g.translate(0,1.02,0);return g;})()]);
 flora(espiga,0xf0c569,trigo,false);
}

// Campos férteis: canteiros riscados em volta do centro de cada planície, para se ver de longe onde plantar.
function texSulcos(fundo,risco,n){const cv=document.createElement('canvas');cv.width=cv.height=128;const x=cv.getContext('2d');x.fillStyle=fundo;x.fillRect(0,0,128,128);x.fillStyle=risco;const p=128/n;
 for(let i=0;i<n;i++){x.beginPath();x.moveTo(0,i*p+p*.3);for(let k=0;k<=8;k++)x.lineTo(k*16,i*p+p*.3+Math.sin(k*1.3+i)*1.2);for(let k=8;k>=0;k--)x.lineTo(k*16,i*p+p*.72+Math.sin(k*1.1+i*2)*1.2);x.fill();}
 const t=new THREE.CanvasTexture(cv);t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t;}
const TXS=[texSulcos('#cf8a3e','#b56a30',6),texSulcos('#b9622f','#96481f',7),texSulcos('#c07a3c','#7d8246',6)];
{
 for(const c of CAMPOS){const R=REG[c.reg],g=new THREE.PlaneGeometry(c.w,c.d,6,5);g.rotateX(-Math.PI/2);g.rotateY(c.rot);const p=g.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,chao(c.x+p.getX(i),c.z+p.getZ(i))+.07);g.computeVertexNormals();
  const m=new THREE.Mesh(g,toon({map:TXS[c.k%3],polygonOffset:true,polygonOffsetFactor:-2}));m.position.set(c.x,0,c.z);m.receiveShadow=true;scene.add(m);
  FLORA.push({paint(){m.material.color.setHex(0xffffff);if(!R.explorado)m.material.color.setRGB(.34,.36,.5);}});}}

// ---------- Construções
function caixa(w,h,d,c,x,y,z,par){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;par&&par.add(m);return m;}
function cilindro(rt,rb,h,c,x,y,z,par,seg){const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||7),mat(c));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;par&&par.add(m);return m;}
function cone(r,h,c,x,y,z,par,seg,rot){const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,seg||4),mat(c));m.position.set(x,y,z);m.rotation.y=rot||Math.PI/4;m.castShadow=m.receiveShadow=true;par&&par.add(m);return m;}
function bandeira(c,x,y,z,par){cilindro(.04,.04,2.4,0x5a3e24,x,y+1.2,z,par,4);const f=new THREE.Mesh(new THREE.PlaneGeometry(.8,.5),mat(c,{side:THREE.DoubleSide}));f.position.set(x+.42,y+2.15,z);par.add(f);return f;}
const BANDEIRAS=[],FOGOS=[],PECAS=PECAS3D(toon);
function cabana(par,x,z,rot){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot||0;caixa(1.4,.9,1.1,0x9a6a3e,0,.45,0,g);const t=cone(1.15,.7,0xc8673a,0,1.25,0,g);t.scale.set(1,1,.85);par.add(g);return g;}
function campo(par,cx,cz,y0){
 const g=new THREE.PlaneGeometry(3.4,2.6,6,5);g.rotateX(-Math.PI/2);const p=g.attributes.position;
 for(let i=0;i<p.count;i++)p.setY(i,chao(cx+p.getX(i)+1.6,cz+p.getZ(i))-y0+.07);
 g.computeVertexNormals();const m=new THREE.Mesh(g,toon({map:TXS[0]}));m.position.x=1.6;m.receiveShadow=true;par.add(m);return m;
}
// Troia: muralha em anel no alto da colina, torres, portão a oeste, casas e palácio.
const GUARDAS=[];
{
 const cx=TX,cz=TZ,R=10.5,N=36,g=new THREE.Group(),muro=new THREE.Group(),casas=new THREE.Group(),pal=new THREE.Group();scene.add(g);g.add(muro,casas,pal);
 for(let k=0;k<N;k++){
  const a=k/N*Math.PI*2,b=(k+1)/N*Math.PI*2,m=(a+b)/2;if(Math.abs(m-ANGP)<.2)continue;
  const x=cx+Math.cos(m)*R,z=cz+Math.sin(m)*R,y=altura(x,z);const w=caixa(2*Math.PI*R/N*1.06,2.6,1,0xe2bd84,x,y+.9,z,muro);w.rotation.y=-m-Math.PI/2;
  if(k%3===0&&Math.abs(a-ANGP)>.35){const tx=cx+Math.cos(a)*R,tz=cz+Math.sin(a)*R,ty=altura(tx,tz);cilindro(1,1.1,3.6,0xd6a566,tx,ty+1.4,tz,muro,8);cilindro(1.15,1.15,.35,0xc8673a,tx,ty+3.3,tz,muro,8);}
 }
 const pt=new THREE.Group();g.add(pt);const gu=[];
 for(const s of[-1,1]){const a=ANGP+s*.24,tx=cx+Math.cos(a)*R,tz=cz+Math.sin(a)*R,ty=altura(tx,tz);caixa(1.9,4.4,1.9,0xd6a566,tx,ty+1.8,tz,pt);caixa(2.1,.35,2.1,0xc8673a,tx,ty+4.1,tz,pt);
  const gd={x:tx,y:ty+4.28,z:tz,ph:rnd()*6};GUARDAS.push(gd);gu.push([gd,s]);}
 const pp=pertoPortao(R),py0=altura(pp.x,pp.z),porta=caixa(.3,2.3,2.4,0x5a3a20,pp.x,py0+1,pp.z,pt);porta.rotation.y=-ANGP;
 // Os guardas sobem para o alto das torres.
 PECAS.por(pt,'portao',{larg:8.2,giro:Math.PI/2-ANGP,feito:(m,h)=>{m.position.set(pp.x,py0-.35,pp.z);for(const[q,s]of gu){q.x=pp.x-Math.sin(ANGP)*s*3.05;q.z=pp.z+Math.cos(ANGP)*s*3.05;q.y=m.position.y+h*.88;if(q.fig)q.fig.root.position.set(q.x,q.y,q.z);}}});
 for(let k=0;k<60;k++){const a=rnd()*Math.PI*2,d=2.2+rnd()*(R-3.4),x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d,y=altura(x,z),w=.9+rnd()*.8,h=.7+rnd()*.5,dd=.9+rnd()*.7;
  const c=caixa(w,h,dd,[0xf1e2c3,0xe6cd9f,0xf4e8cf][k%3],x,y+h/2,z,casas);c.rotation.y=a;const t=cone(Math.max(w,dd)*.75,.55,0xc8673a,x,y+h+.27,z,casas,4,a+Math.PI/4);t.scale.set(1,1,.8);}
 const py=altura(cx,cz);caixa(5,.5,3.6,0xd8cbaa,cx,py+.25,cz,pal);caixa(3.6,1.8,2.6,0xeae0c6,cx,py+1.4,cz,pal);
 for(let k=0;k<6;k++)cilindro(.13,.15,1.8,0xf2ead6,cx-1.9,py+1.4,cz-1.25+k*.5,pal,8);
 const tel=new THREE.Mesh(new THREE.CylinderGeometry(.01,1.9,.8,4,1),mat(0xc8673a));tel.rotation.set(0,Math.PI/4,0);tel.scale.set(1,1,.9);tel.position.set(cx,py+2.7,cz);tel.castShadow=true;pal.add(tel);
 BANDEIRAS.push(bandeira(0xa32d22,cx,py+3,cz+1,pal));
 // Muralha em oito trechos retos, de um lado ao outro do portão, com a torre de cada trecho para fora.
 const trechos=[],vao=.37,ar=(Math.PI*2-vao*2)/8;for(let k=0;k<8;k++){const m=ANGP+vao+(k+.5)*ar,d=R*Math.cos(ar/2)+.25,x=cx+Math.cos(m)*d,z=cz+Math.sin(m)*d;trechos.push({x,y:altura(x,z)-.45,z,giro:Math.PI/2-m,larg:2*R*Math.sin(ar/2)*1.07});}
 PECAS.varias(muro,'muralha',trechos);
 // Casas em duas voltas em torno do palácio, com a rua do portão livre.
 const ruas=[];for(const[r0,n,f]of[[5.1,10,.2],[7.5,17,0]])for(let k=0;k<n;k++){const a=(k+f)/n*Math.PI*2,h=hash(k*7.3+r0,r0*3.1),da=Math.abs(Math.atan2(Math.sin(a-ANGP),Math.cos(a-ANGP)));if(da<(r0>6?.3:.42))continue;const x=cx+Math.cos(a)*r0,z=cz+Math.sin(a)*r0;ruas.push({x,y:altura(x,z)-.06,z,giro:(h-.5)*1.5,larg:1.85+h*.35});}
 PECAS.varias(casas,'casa',ruas);
 PECAS.por(pal,'palacio',{larg:5.6,giro:-Math.PI/6,feito:m=>m.position.set(cx,py-.05,cz)});

}

// ---------- Gente: bonecos no estilo da folha de referência (Ájax e o batedor troiano).
// Cada parte que se mexe (corpo, pernas, braços, arma) é uma malha só, com as cores nos vértices; capa e escudo levam textura.
const MATV=toon({vertexColors:true});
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
const PELE=0xc47a4e,BRONZE=0xb9803f,COURO=0x5a321e,ESCURO=0x2a1b16,OURO=0xdda743;
// Como cada tipo se veste. f = cor do povo.
function traje(tp,f){
 const fc=F[f]&&f!=='t'?F[f].cor:0xa32d22;
 const base={tun:fc,pele:PELE,peito:BRONZE,saia:COURO,franja:BRONZE,grev:BRONZE,elmo:BRONZE,crista:fc,capa:null,borda:OURO,esc:fc,cabelo:ESCURO,barba:ESCURO,arma:'lanca',k:1};
 if(tp==='aqueu')return Object.assign(base,{peito:new THREE.Color(fc).lerp(new THREE.Color(0xd9c9a2),.55).getHex(),saia:0xd9c9a2,franja:new THREE.Color(fc).lerp(new THREE.Color(0xd9c9a2),.3).getHex(),grev:COURO,elmo:null,crista:null,esc:null,arma:'machado'});
 if(tp==='hoplita')return Object.assign(base,{peito:0xa9803f,franja:fc,capa:new THREE.Color(fc).multiplyScalar(.85).getHex(),borda:0xd9b25a});
 if(tp==='troiano')return Object.assign(base,{tun:0xa32d22,peito:0x7a5433,saia:0xe6dcc6,franja:0xa32d22,grev:0x5a3a22,crista:0xb3261e,capa:0xa32d22,borda:0xd2a24e,esc:0x7a1d17,aljava:true});
 if(tp==='heitor')return Object.assign(base,{tun:0x8e1d16,franja:0x8e1d16,peito:OURO,crista:0xb3261e,capa:0x5e1410,borda:OURO,esc:0x7a1712,k:1.3});
 if(tp==='ajax')return Object.assign(base,{tun:fc,franja:fc,elmo:null,crista:null,capa:fc,borda:OURO,esc:0x3a2c22,arma:'espada',k:1.5,cachos:true});
 if(tp==='chefe')return Object.assign(base,{tun:fc,franja:fc,peito:OURO,elmo:null,crista:null,coroa:true,capa:fc,borda:OURO,esc:fc,k:1.3,cachos:true});
 if(tp==='aquiles')return Object.assign(base,{tun:fc,franja:fc,peito:0xf0c75e,elmo:0xf0c75e,crista:0xf3eee0,capa:fc,borda:OURO,esc:fc,k:1.32});
 if(tp==='odisseu')return Object.assign(base,{tun:fc,franja:fc,peito:0x8a6a3c,elmo:null,crista:null,pilos:true,capa:fc,borda:0xc8a35a,esc:fc,k:1.25,cachos:true});
 if(tp==='menelau')return Object.assign(base,{tun:fc,franja:fc,peito:OURO,crista:0xe7b43a,capa:fc,borda:0xe2c070,esc:fc,k:1.3});
 return base;
}
// ---------- Tropa: modelo com esqueleto e movimento capturado (assets/tropa). Um corpo só para todos os povos; o pano e a armadura mudam de cor.
// Se o modelo não carregar, ficam os bonecos simples de antes.
const TROPA=(()=>{
 let mod=null,clips={},enc={};const ESC=1.22,FG=FIGURAS(toon),MD=MODELOS(toon),HEROIS3D={aquiles:'aquiles',chefe:'agamemnon',menelau:'menelau',ajax:'ajax',odisseu:'odisseu',heitor:'heitor'},FEITAS={...HEROIS3D,hoplita:'guerreiro',troiano:'guerreiro',aqueu:'trabalhador'},HEROI_ESC={aquiles:'fti',chefe:'mic',menelau:'esp',ajax:'torre',odisseu:'ita'},fei={},escs={};let encM=null;
 const osso=(o,n)=>{let r=null;o.traverse(b=>{if(b.isBone&&b.name.endsWith(n)&&!r)r=b;});return r;};
 // Prende um objeto num osso de modo que, na pose medida, ele fique em pé e na posição dada (medidas do modelo).
 function prender(fig,no,geo,mt,e){const b=osso(fig.body,no);if(!b||!e)return;const m=new THREE.Mesh(geo,mt);m.castShadow=true;m.position.copy(e.p);m.quaternion.copy(e.q);m.scale.copy(e.s);b.add(m);return m;}
 function encaixe(o,no,desloc,quat){const b=osso(o,no);o.updateMatrixWorld(true);const alvo=new THREE.Matrix4().compose(new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).add(desloc),quat||new THREE.Quaternion(),new THREE.Vector3(1,1,1));
  const l=new THREE.Matrix4().copy(b.matrixWorld).invert().multiply(alvo),r={p:new THREE.Vector3(),q:new THREE.Quaternion(),s:new THREE.Vector3()};l.decompose(r.p,r.q,r.s);return r;}
 let gMac=null,gPa=null,gLan=null,gEsp=null;
 function montar(tp,f){if(!mod)return null;const t=traje(tp,f),povo=F[f]&&f!=='t'?f:'t',cp=povo==='t'?0xa32d22:F[f].cor,ff=fei[FEITAS[tp]],tx=ff&&(escs[tp]||escs[povo]),fe=(tx||ff&&tp==='aqueu')&&MD.montar(ff.cena,encM,tp==='aqueu'?null:tx,0,ff.leve?{cor:cp,leve:ff.leve}:{}),rig=fe?fe.rig:THREE.SkeletonUtils.clone(mod),root=new THREE.Group(),body=new THREE.Group();body.add(rig);root.add(body);
  if(!fe)rig.traverse(m=>{if(m.isSkinnedMesh){m.geometry=FG.geometria(tp,povo,cp,m.skeleton);m.material=FG.material(povo,cp);m.castShadow=true;}});
  const fig={root,body,rig,mix:new THREE.AnimationMixer(rig),acts:{},cur:null};
  if(tp==='aqueu'&&fe){fig.mac=fe.mac;fig.pic=fe.pic;fig.pa=fe.pa;fig.mE=fe.mE;fig.pe=fe.pe;fig.br=fe.br;}
  else if(tp==='aqueu'){gMac=gMac||mesclar([[Gb.cyl,COURO,0,.2,0,0,0,0,.035,.75,.035],[Gb.box,0x9a9a98,0,.52,.07,0,0,0,.035,.13,.19]]);gPa=gPa||mesclar([[Gb.cyl,COURO,0,.42,0,0,0,0,.035,1.15,.035],[Gb.box,0x9a9a98,0,1.08,0,0,0,0,.17,.26,.03]]);
   fig.mac=prender(fig,'RightHand',gMac,MATV,enc.mao);fig.pa=prender(fig,'RightHand',gPa,MATV,enc.pa);if(fig.pa)fig.pa.visible=false;}
  // Lança em pé na marcha e na guarda; na luta ela dá lugar à espada.
  if(fe){fig.lan=fe.lan;fig.esp=fe.esp;fig.pu=fe.pu;fig.perto=fe.perto;}
  else if(tp!=='aqueu'){gLan=gLan||mesclar([[Gb.cyl,0x6b3d22,0,.22,0,0,0,0,.032,2.1,.032],[Gb.cone,OURO,0,1.38,0,0,0,0,.085,.26,.05],[Gb.cyl,OURO,0,1.24,0,0,0,0,.045,.05,.045],[Gb.cone,OURO,0,-.88,0,Math.PI,0,0,.045,.12,.045]]);
   gEsp=gEsp||mesclar([[Gb.cyl,COURO,0,0,0,0,0,0,.035,.13,.035],[Gb.box,OURO,0,.075,0,0,0,0,.15,.03,.045],[Gb.box,0xf1e2c3,0,.33,0,0,0,0,.05,.5,.014],[Gb.cone,0xf1e2c3,0,.62,0,0,0,0,.055,.1,.016],[Gb.sph,OURO,0,-.075,0,0,0,0,.05,.05,.05]]);
   fig.lan=prender(fig,'RightHand',gLan,MATV,enc.lan.guarda);fig.esp=prender(fig,'RightHand',gEsp,MATV,enc.esp);if(fig.esp)fig.esp.visible=false;}
  const h={ajax:1.22,chefe:1.12,aquiles:1.14,odisseu:1.1,menelau:1.12,heitor:1.14}[tp]||(.96+Math.random()*.08);root.scale.setScalar(ESC*h);fig.esc=ESC*h;
  tocar(fig,tp==='aqueu'?'ocioso':'guarda',{fade:0});fig.mix.setTime(Math.random()*2);return fig;}
 // Troca de animação com transição; 'uma' toca uma vez e segura o fim, ajustada à duração pedida.
 function tocar(fig,n,o={}){if(!clips[n])return;const a=fig.acts[n]||(fig.acts[n]=fig.mix.clipAction(clips[n]));
  if(fig.lan){const e=enc.lan[n],cai=/^cair/.test(n);if(!cai){fig.lan.visible=!!e;fig.esp.visible=!e;}if(e){if(!fig.pu)fig.lan.position.copy(e.p);fig.lan.quaternion.copy(e.q);}}
  if(fig.cur===n&&!o.uma){a.setEffectiveTimeScale(o.ts||1);return;}
  const ant=fig.cur&&fig.acts[fig.cur];a.reset();a.setLoop(o.uma?THREE.LoopOnce:THREE.LoopRepeat,o.uma?1:Infinity);a.clampWhenFinished=!!o.uma;a.setEffectiveWeight(1).setEffectiveTimeScale(o.dur?clips[n].duration/o.dur:o.ts||1);
  // Passos trocados entre si continuam no mesmo ponto da passada.
  if(ant&&ant!==a&&PASSOS[n]&&PASSOS[fig.cur])a.time=ant.time/ant.getClip().duration*clips[n].duration;else if(!o.uma)a.time=Math.random()*clips[n].duration;
  a.play();if(ant&&ant!==a)ant.crossFadeTo(a,o.fade??.22,false);fig.cur=n;}
 // Velocidade natural de cada passada, em medidas do modelo por segundo: o pé apoiado fica parado no chão.
 const PASSOS={andar:.95,marchar:1.31,sondar:1.31,carregar:1.08,correr:3.52};
 const pronto=[];
 if(THREE.GLTFLoader&&THREE.SkeletonUtils)new THREE.GLTFLoader().load('assets/tropa/tropa.glb',g=>{
  for(const a of g.animations)clips[a.name]=MD.limpar(a);MD.guarda(clips);MD.aprumar(clips);const dePesca=MD.explorar(g.scene,clips);encM=MD.medir(g.scene,clips);FG.soltarBracos(clips.ocioso,clips.andar);if(dePesca)dePesca();
  // Medidas para prender a ferramenta e a coroa.
  const o=THREE.SkeletonUtils.clone(g.scene),mx=new THREE.AnimationMixer(o),V=(x,y,z)=>new THREE.Vector3(x,y,z);
  // Espada e machado: na pose de repouso do modelo o punho fecha em volta deste eixo; a lâmina do machado continua o antebraço.
  {const y=V(-.271,-.721,.638).normalize(),fz=V(-.36,-.93,.1),z=fz.clone().addScaledVector(y,-fz.dot(y)).normalize(),x=new THREE.Vector3().crossVectors(y,z);const q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
   enc.esp=encaixe(o,'RightHand',V(-.014,-.037,.004),q);enc.mao=enc.esp;}
  // Pá: sai da mão direita e passa pela esquerda.
  mx.clipAction(clips.cavar).play();mx.setTime(clips.cavar.duration*.3);o.updateMatrixWorld(true);{const m=n=>V(0,0,0).setFromMatrixPosition(osso(o,n).matrixWorld);enc.pa=encaixe(o,'RightHand',V(0,-.03,.03),new THREE.Quaternion().setFromUnitVectors(V(0,1,0),m('LeftHand').sub(m('RightHand')).normalize()));}
  enc.lan={};for(const[n,incl,k]of[['guarda',.04,0],['atento',.1,0],['marchar',.12,.25],['correr',.95,.25],['sondar',.5,.08],['rastrear',.1,.45]]){mx.stopAllAction();mx.clipAction(clips[n]).play();mx.setTime(clips[n].duration*k);enc.lan[n]=encaixe(o,'RightHand',V(0,-.03,0),new THREE.Quaternion().setFromEuler(new THREE.Euler(incl,0,0)));}
  for(const n in MD.PODERES)if(MD.PODERES[n].lan)enc.lan[n]=enc.lan.guarda;
  mx.stopAllAction();mx.clipAction(clips.ocioso).play();mx.setTime(0);enc.cabeca=encaixe(o,'Head',new THREE.Vector3(0,.175,.0));enc.carga=encaixe(o,'Head',V(0,.4,.02));
  const md=THREE.SkeletonUtils.clone(g.scene),fora=[];md.traverse(m=>{if(m.isMesh&&m.name!=='guerreiro')fora.push(m);});fora.forEach(m=>m.parent.remove(m));
  // Figuras feitas a partir dos desenhos; a que não carregar fica com o corpo comum.
  const glb=n=>new Promise((ok,no)=>new THREE.GLTFLoader().load('assets/figuras/'+n+'.glb',g=>ok(g.scene),undefined,no)),img=n=>new Promise((ok,no)=>new THREE.TextureLoader().load('assets/figuras/'+n+'.jpg',ok,undefined,no)),tenta=p=>p.catch(()=>{});
  Promise.all([...Object.values(HEROIS3D).map(n=>tenta(glb(n).then(cena=>{fei[n]={cena};}))),...['guerreiro','trabalhador'].map(n=>tenta(Promise.all([glb(n),glb(n+'-leve')]).then(([cena,leve])=>{fei[n]={cena,leve};}))),
   ...Object.keys(HEROI_ESC).map(k=>tenta(img('escudo-'+HEROI_ESC[k]).then(t=>{escs[k]=t;}))),...['mic','esp','sal','fti','ita','t'].map(p=>tenta(img('escudo-soldado-'+p).then(t=>{escs[p]=t;})))]).then(()=>{mod=md;pronto.forEach(fn=>fn());});},undefined,()=>{});
 // A carga acompanha a cabeça a cada passo.
 function naCabeca(fig,m){if(fig.br){MD.naCabeca(fig,m,encM);return;}const b=osso(fig.body,'Head'),e=enc.carga;m.position.copy(e.p);m.quaternion.copy(e.q);m.scale.copy(e.s).multiplyScalar(1.35);b.add(m);}
 const _qa=new THREE.Quaternion(),_qb=new THREE.Quaternion();function aPrumo(f){const m=f.lan.parent;m.updateWorldMatrix(true,false);m.getWorldQuaternion(_qa).invert();f.root.getWorldQuaternion(_qb);f.lan.quaternion.copy(_qa.multiply(_qb));}
 return{montar,tocar,aPrumo,temLanca:n=>!!enc.lan[n],naCabeca,mirar:MD.mirar,cesto:MD.cesto,segurar:MD.segurar,pescar:MD.pescar,despejar:MD.despejar,levarBolsa:MD.levarBolsa,guardarVara:MD.guardarVara,PESCA:MD.PESCA,DESPEJA:MD.DESPEJA,PODERES:MD.PODERES,lancaPoder:MD.lancaPoder,tem:n=>!!clips[n],PASSOS,IMPACTO:.4,dura:n=>clips[n]?clips[n].duration:0,quandoPronto:fn=>mod?fn():pronto.push(fn)};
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
  const fm=MATS['esc'+t.esc]||(MATS['esc'+t.esc]=toon({map:texEscudo(t.esc,0xdda743)}));m(P.face,sh,0,0,.012,fm);
  armL.rotation.x=-.6;armL.rotation.z=-.15;sh.rotation.x=.6;}
 if(P.capa){const cm=MATS['capa'+t.capa]||(MATS['capa'+t.capa]=toon({map:texCapa(t.capa,t.borda),side:THREE.DoubleSide}));const c=m(P.capa,body,0,1.08,-.2,cm);c.rotation.x=.04;}
 root.scale.setScalar(t.k*1.6);
 return{root,body,legL,legR,armL,armR,hand};
}

for(const gd of GUARDAS){gd.fig=figura('troiano');gd.fig.root.position.set(gd.x,gd.y,gd.z);gd.fig.root.rotation.y=-Math.PI/4;scene.add(gd.fig.root);}
TROPA.quandoPronto(()=>{const troca=(o,tp,f)=>{const v=o.fig,n=figura(tp,f);n.root.position.copy(v.root.position);n.root.rotation.copy(v.root.rotation);n.root.visible=v.root.visible;scene.remove(v.root);scene.add(n.root);o.fig=n;};
 for(const gd of GUARDAS)troca(gd,'troiano');for(const u of U)if(!u.morto){troca(u,u.tipo,u.f);if(u.carga)porCarga(u);}});
// ---------- Acampamento grego no estilo da imagem de referência: linho com faixa na cor do povo, palha, troncos, naus com olho.
const hex=c=>'#'+new THREE.Color(c).getHexString();
function texCanvas(k,w,h,fn,rep){if(TEXC[k])return TEXC[k];const cv=document.createElement('canvas');cv.width=w;cv.height=h;fn(cv.getContext('2d'),w,h);const t=new THREE.CanvasTexture(cv);if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;}return TEXC[k]=t;}
// Linho claro com uma faixa só, na cor do povo.
const texLinho=(faixa,teto)=>texCanvas('lin'+faixa+teto,128,128,(x,w,h)=>{
 x.fillStyle='#f1e2c3';x.fillRect(0,0,w,h);x.fillStyle=hex(faixa);
 if(teto){x.fillRect(0,h*.56,w,h*.2);x.fillStyle='#3a251b';x.fillRect(0,h-5,w,5);}else x.fillRect(0,h-16,w,16);
});
const texRede=()=>texCanvas('rede',64,64,(x,w,h)=>{x.clearRect(0,0,w,h);x.strokeStyle='#5a321e';x.lineWidth=1.8;for(let i=-64;i<128;i+=8){x.beginPath();x.moveTo(i,0);x.lineTo(i+64,64);x.stroke();x.beginPath();x.moveTo(i+64,0);x.lineTo(i,64);x.stroke();}},true);
// Estandarte do povo com o elmo de crista, como os da imagem.
const texEstandarte=(c)=>texCanvas('est'+c,64,96,(x,w,h)=>{x.fillStyle=hex(c);x.fillRect(0,0,w,h);x.fillStyle='#00000030';x.fillRect(0,0,w,6);
 x.fillStyle='#e6d3a0';x.strokeStyle='#e6d3a0';x.lineWidth=3;x.strokeRect(5,8,w-10,h-20);
 x.beginPath();x.arc(32,50,13,Math.PI,0);x.lineTo(45,66);x.lineTo(36,66);x.lineTo(36,56);x.lineTo(28,56);x.lineTo(28,66);x.lineTo(19,66);x.closePath();x.fill();
 x.beginPath();x.moveTo(18,40);x.quadraticCurveTo(32,22,48,38);x.lineTo(46,42);x.quadraticCurveTo(32,30,20,44);x.fill();
 x.fillStyle=hex(c);for(let i=0;i<w;i+=12){x.beginPath();x.moveTo(i,h-10);x.lineTo(i+6,h);x.lineTo(i+12,h-10);x.fill();}});
const MT={};
const mtex=(k,mk)=>MT[k]||(MT[k]=mk());
const matLinho=(c,teto)=>mtex('l'+c+teto,()=>toon({map:texLinho(c,teto)},true));
const matPalha=()=>mtex('palha',()=>toon({color:0xc8673a},true));
const matRede=()=>mtex('rede',()=>toon({map:texRede(),transparent:true,alphaTest:.3,side:THREE.DoubleSide}));
const matEst=c=>mtex('e'+c,()=>toon({map:texEstandarte(c),side:THREE.DoubleSide}));
const MAD=0x8a4f2a,MAD2=0x5a321e,MADC=0xb0703a,PEDRA=0xc79a68;
function malha(geo,mt,par,x=0,y=0,z=0,ry=0){const m=new THREE.Mesh(geo,mt);m.position.set(x,y,z);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;par.add(m);return m;}
const MATM=toon({vertexColors:true});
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
function cestos(par,lista){unir(lista.flatMap(([x,z,peixe])=>[[Gb.cylT,0xc98d58,x,.2,z,0,0,0,.42,.4,.42],[Gb.cyl,0x8a4f2a,x,.39,z,0,0,0,.44,.05,.44]].concat(peixe?[[Gb.sph,0x4a7a86,x,.42,z,0,0,0,.34,.1,.34]]:[])),par);}
function pilhaToras(par,x,z,n,ry){const p=[];let k=0;for(let l=0;l<n;l++)for(let i=0;i<n-l;i++){const c=k++%2?0xa9713a:0x8a4f2a;p.push([Gb.cyl,c,x+(i-(n-l-1)/2)*.36,.18+l*.31,z,Math.PI/2,0,0,.34,1.7,.34],[Gb.cyl,0xecc98c,x+(i-(n-l-1)/2)*.36,.18+l*.31,z+.86,Math.PI/2,0,0,.28,.02,.28]);}
 const m=unir(p,par);m.rotation.y=ry||0;return m;}

function predio(tipo,x,z,f){
 const g=new THREE.Group(),y=chao(x,z),fc=F[f]?F[f].cor:0x2f5fa8;g.position.set(x,y,z);
 const rot=Math.atan2(-x,-z)*.3;
 if(tipo==='rei'){tendaG(g,0,0,3.2,2.5,3.1,fc,0,true);tendaG(g,-1.6,-.9,1.6,1.4,1.9,fc,.3);
  BANDEIRAS.push(bandeira(fc,1.9,0,-1,g));PECAS.por(g,'tenda-rei',{cor:fc,larg:3.9,feito:m=>{if(f!=='ita'&&F[f])m.add(PECAS.escudo('assets/figuras/escudo-'+(f==='sal'?'soldado-sal':f)+'.jpg',.4,[1.1,1.22,1.09],[.734,.03,.675]));}});}
 else if(tipo==='tenda'){tendaG(g,-.7,.1,1.7,1.5,2,fc,.15,true);tendaG(g,1,-.5,1.3,1.2,1.7,fc,-.2);PECAS.por(g,'tenda',{cor:fc,larg:2.3,giro:-1,feito:m=>{m.position.set(-.85,0,.35);const c=m.clone();c.scale.multiplyScalar(.82);c.position.set(1.15,0,-.55);c.rotation.y-=.5;g.add(c);}});unir([[Gb.box,0xb0703a,1.1,.22,.75,0,.3,0,.45,.44,.45],[Gb.cyl,0x8a4f2a,.6,.26,.95,0,0,0,.36,.52,.36]],g);}
 else if(tipo==='pesca'){const gp=galpao(g,2.4,1.7,1.4);
  const r=malha(new THREE.PlaneGeometry(1.5,1.1),matRede(),g,-1.55,.75,.3,Math.PI/2);unir([[Gb.cyl,MAD,-1.55,.7,-.5,0,0,0,.1,1.4,.1],[Gb.cyl,MAD,-1.55,.7,1.1,0,0,0,.1,1.4,.1],[Gb.cyl,MAD2,-1.55,1.35,.3,Math.PI/2,0,0,.06,1.7,.06]],g);
  cestos(g,[[.4,1.3,1],[1.1,1.15,1],[-.3,.2,1],[.5,-.1,0]]);const b=unir([[Gb.box,0x4f3a28,0,.18,0,0,0,0,2.3,.35,.75],[Gb.box,0x7a4526,0,.36,0,0,0,0,2.1,.05,.6]],g);b.position.set(.6,0,2.1);b.rotation.y=.35;PECAS.por(g,'pescaria',{cor:fc,larg:4});}
 else if(tipo==='lenha'){galpao(g,2,1.5,1.3);pilhaToras(g,.1,-.4,4,0);pilhaToras(g,1.7,.9,3,1.3);
  unir([[Gb.cyl,0x8a4f2a,-1.2,.25,1.1,0,0,0,.6,.5,.6],[Gb.cyl,0xecc98c,-1.2,.51,1.1,0,0,0,.52,.02,.52],[Gb.cyl,MAD2,-1.05,.75,1.1,0,0,.5,.06,.6,.06],[Gb.box,0x8d8d8d,-1.18,.53,1.1,0,0,.5,.05,.2,.25],
   [Gb.cyl,0xa07a50,-.6,.1,1.5,0,.5,Math.PI/2,.18,.6,.18],[Gb.cyl,0xa07a50,-1.7,.1,1.6,0,-.3,Math.PI/2,.18,.5,.18]],g);
  PECAS.por(g,'lenhadores',{larg:3.4,feito:()=>{pilhaToras(g,-.2,0,3,Math.PI/2);pilhaToras(g,1.9,-.7,3,.2);}});}
 else if(tipo==='fazenda'){campo(g,x,z,y);const c=galpao(g,1.4,1.2,1);c.position.set(-1.5,0,-.4);cestos(g,[[-1.4,.9,0],[-1,1.1,0]]);PECAS.por(g,'fazenda',{cor:fc,larg:3});}
 else if(tipo==='mina'){const r=new THREE.Mesh(new THREE.DodecahedronGeometry(1.2,0),mat(0xbf6a3e));r.scale.set(1.3,.8,1);r.position.set(0,.5,-.3);r.castShadow=true;g.add(r);
  unir([[Gb.box,0x1c1511,0,.45,.72,0,0,0,.7,.85,.2],[Gb.box,MAD,-.42,.5,.78,0,0,0,.14,1,.14],[Gb.box,MAD,.42,.5,.78,0,0,0,.14,1,.14],[Gb.box,MAD,0,1,.78,0,0,0,1.05,.14,.16],
   [Gb.box,0x5a4130,1.2,.25,.9,0,.3,0,.6,.35,.45],[Gb.sph,0x8cc0a4,1.2,.45,.9,0,0,0,.45,.2,.35],[Gb.box,MAD2,.6,.03,1.6,0,0,0,.08,.06,1.6]],g);PECAS.por(g,'mina',{larg:3.6}).then(()=>{
   // O cesto grande do lado de fora, onde os mineiros despejam o bronze.
   const c=new THREE.Group();unir([[Gb.cylT,0xc98d58,0,.3,0,0,0,0,.62,.6,.62],[Gb.cyl,0x8a4f2a,0,.58,0,0,0,0,.66,.07,.66],[Gb.sph,0xd39a48,0,.6,0,0,0,0,.52,.3,.52],[Gb.sph,0xe0ac5a,.14,.72,.08,0,0,0,.2,.16,.2],[Gb.sph,0x8cc0a4,-.15,.7,-.06,0,0,0,.18,.15,.18]],c);c.position.set(CESTO_MINA[0],0,CESTO_MINA[1]);c.scale.setScalar(.8);g.add(c);});}
 else if(tipo==='torre'){const p=[];for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]])p.push([Gb.box,MAD,a*.7,1.6,b*.7,0,0,0,.18,3.2,.18]);p.push([Gb.box,MAD2,0,3.2,0,0,0,0,1.9,.14,1.9],[Gb.cone,0xc8673a,0,4.5,0,0,Math.PI/4,0,2.4,1,2.4]);unir(p,g);PECAS.por(g,'torre',{cor:fc,alt:5});}
 else if(tipo==='altar'){caixa(2.2,.3,2.2,0xf1e2c3,0,.15,0,g);for(const[a,b]of[[-.8,-.8],[.8,-.8],[-.8,.8],[.8,.8]])cilindro(.12,.14,1.4,0xf4e8cf,a,1,b,g,8);caixa(2.1,.2,2.1,0xf1e2c3,0,1.8,0,g);caixa(.6,.5,.6,0xc8673a,0,.55,0,g);const f=cone(.22,.55,0xffa53a,0,1.05,0,g,5);f.material=new THREE.MeshBasicMaterial({color:0xffb347});f.castShadow=false;FOGOS.push(f);PECAS.por(g,'altar',{larg:3.2,feito:(m,h)=>{f.visible=true;f.position.set(.5,h*.75,.05);}});}
 else if(tipo==='quartel'){const p=[];for(let i=0;i<9;i++)for(const s of[-1,1]){p.push([Gb.cyl,MAD,-1.6+i*.4,.35,s*1.4,0,0,0,.1,.7,.1],[Gb.cyl,MAD,s*1.6,.35,-1.4+i*.35,0,0,0,.1,.7,.1]);}
  p.push([Gb.box,MAD2,0,.55,-1.4,0,0,0,3.3,.07,.07],[Gb.box,MAD2,-1.6,.55,0,0,0,0,.07,.07,2.9],[Gb.box,MAD2,1.6,.55,0,0,0,0,.07,.07,2.9],[Gb.box,MAD2,.9,.55,1.4,0,0,0,1.4,.07,.07],[Gb.box,MAD2,-1,.55,1.4,0,0,0,1.1,.07,.07]);
  p.push([Gb.box,MAD2,.6,1,-.9,0,0,0,1.4,.08,.08]);for(let k=0;k<5;k++)p.push([Gb.cyl,0x6b4a2a,.05+k*.28,.95,-.82,.15,0,0,.04,1.9,.04],[Gb.cone,0xd8b060,.05+k*.28,1.9,-.68,.15,0,0,.08,.18,.08]);
  for(let k=0;k<3;k++)p.push([Gb.cyl,fc,-.9+k*.55,.45,.6,Math.PI/2-.25,0,0,.62,.06,.62],[Gb.cyl,OURO,-.9+k*.55,.45,.64,Math.PI/2-.25,0,0,.68,.03,.68]);
  p.push([Gb.cyl,0x7a4526,-.9,.6,-.6,0,0,0,.14,1.2,.14],[Gb.box,0x7a4526,-.9,.95,-.6,0,0,0,.6,.1,.1]);unir(p,g);BANDEIRAS.push(bandeira(fc,1.2,0,-1,g));PECAS.por(g,'quartel',{cor:fc,larg:3.5});}
 g.rotation.y+=tipo==='fazenda'?0:rot;g.scale.setScalar(1.35);
 scene.add(g);return g;
}

// Naus: casco de tábuas, popa curva, olho pintado na proa, remos recolhidos, vela enrolada na verga.
function nau(x,z,rot,fc){
 const g=new THREE.Group(),s=new THREE.Shape();s.moveTo(-2.6,1.05);s.quadraticCurveTo(-2.2,0,-1.4,0);s.lineTo(1.6,0);s.quadraticCurveTo(2.4,.1,2.7,1.1);s.lineTo(2.45,1.15);s.quadraticCurveTo(2.2,.62,1.7,.62);s.lineTo(-1.8,.62);s.quadraticCurveTo(-2.25,.66,-2.38,1.1);
 const geo=new THREE.ExtrudeGeometry(s,{depth:1.05,bevelEnabled:true,bevelSize:.06,bevelThickness:.08,bevelSegments:1,curveSegments:8});geo.translate(0,0,-.52);
 // Casco de verniz preto com uma faixa de ondas de barro, como nas naus dos vasos.
 const tx=texCanvas('casco',128,128,(c,w,h)=>{c.fillStyle='#241812';c.fillRect(0,0,w,h);c.fillStyle='#c8673a';c.fillRect(0,56,w,4);c.fillRect(0,88,w,4);c.strokeStyle='#c8673a';c.lineWidth=5;for(let i=0;i<w;i+=32){c.beginPath();c.arc(i+16,76,8,Math.PI,Math.PI*2.4);c.stroke();}},true);tx.repeat.set(.7,.9);
 const h=malha(geo,mtex('casco',()=>toon({map:tx})),g);
 const p=[[Gb.box,0xa9713a,0,.66,0,0,0,0,3.7,.08,.95],[Gb.box,0x2a1b16,0,.74,.53,0,0,0,3.6,.1,.06],[Gb.box,0x2a1b16,0,.74,-.53,0,0,0,3.6,.1,.06]];
 // popa em espiral e proa com o olho
 for(let i=0;i<7;i++){const a=i/6*Math.PI*1.1;p.push([Gb.box,0x2a1b16,-2.45-Math.sin(a)*.32,1.1+(1-Math.cos(a))*.32,0,0,0,a,.13,.2,.14]);}
 for(const sz of[-1,1])p.push([Gb.sph,0xf1e2c3,1.98,.4,sz*.6,0,0,0,.5,.3,.05],[Gb.sph,0x1c1311,2,.4,sz*.625,0,0,0,.2,.2,.05]);
 for(let i=0;i<7;i++)for(const sz of[-1,1])p.push([Gb.box,0x7a4526,-1.3+i*.42,.55,sz*.75,0,0,sz*.0+(-.35*sz),.05,.05,.6]);
 p.push([Gb.cyl,0x8a4f2a,0,2.1,0,0,0,0,.1,3.1,.1],[Gb.box,0x8a4f2a,0,3.35,0,0,0,0,.08,.08,2.4]);
 // cordas
 for(const[a,b]of[[2.45,1.1],[-2.3,1.2]]){const dx=a,dy=b-3.55,l=Math.hypot(dx,dy);p.push([Gb.cyl,0x3a3028,a/2,(3.55+b)/2,0,0,0,Math.atan2(-dx,dy),.025,l,.025]);}
 unir(p,g);
 // vela de linho aberta, com a faixa do povo
 const vg=new THREE.PlaneGeometry(2.3,2,6,5),vp=vg.attributes.position;for(let i=0;i<vp.count;i++){const a=vp.getX(i)/1.15,b=vp.getY(i);vp.setXYZ(i,vp.getX(i)*(1-.12*(1-b)*.5),b,.5*(1-a*a)*(1-b*b*.7));}vg.rotateY(Math.PI/2);vg.computeVertexNormals();
 malha(vg,mtex('vela'+fc,()=>toon({map:texCanvas('vela'+fc,64,64,(c,w,h)=>{c.fillStyle='#f1e2c3';c.fillRect(0,0,w,h);c.fillStyle=hex(fc);c.fillRect(0,h*.42,w,h*.17);}),side:THREE.DoubleSide})),g,.08,2.32,0);
 const f=malha(new THREE.PlaneGeometry(.7,.42),mat(fc,{side:THREE.DoubleSide}),g,.35,4.05,0);unir([[Gb.cyl,0x4a3526,0,3.85,0,0,0,0,.04,.7,.04]],g);BANDEIRAS.push(f);
 g.position.set(x,Math.max(altura(x,z),-.5)-.12,z);g.rotation.y=rot;g.rotation.z=-.05;g.scale.setScalar(1.1);scene.add(g);PECAS.por(g,'nau',{cor:fc,larg:7.4,giro:Math.PI});
}
// Naus puxadas na areia diante de cada acampamento, de proa para o mar.
const ladoMar=R=>{let best=0,bh=1e9;for(let k=0;k<24;k++){const a=k/24*Math.PI*2,h=altura(R.x+Math.cos(a)*14,R.z+Math.sin(a)*14);if(h<bh){bh=h;best=a;}}return best;};
for(const R of REG){if(!R.camp)continue;const a=ladoMar(R),sx=Math.cos(a),sz=Math.sin(a);let d=4;while(d<30&&altura(R.x+sx*d,R.z+sz*d)>.35)d+=.5;
 const n=R.camp==='mic'?4:3;for(let k=0;k<n;k++){const o=(k-(n-1)/2)*4.6,x=R.x+sx*(d+.6)-sz*o,z=R.z+sz*(d+.6)+sx*o;nau(x,z,Math.atan2(-sz,sx)+(k%2?.06:-.05),F[R.camp].cor);}}

// Em cada acampamento: torre de vigia, fogueira com caldeirão, caixas e pedras.
for(const R of REG){if(!R.camp)continue;const fc=F[R.camp].cor,cx=R.x,cz=R.z,RA=11.5,giro=ladoMar(R)+Math.PI-Math.PI/2,gc=Math.cos(giro),gs=Math.sin(giro),rx=(dx,dz)=>cx+dx*gc-dz*gs,rz=(dx,dz)=>cz+dx*gs+dz*gc;
 const livre=(x,z,m)=>R.slot.every(s=>Math.hypot(s.x-x,s.z-z)>m);
 // Praça do acampamento, virada para a planície: é onde o exército se junta.
 PALI.push({x:cx,z:cz,R:RA,giro,gx:rx(0,RA+1.7),gz:rz(0,RA+1.7),ix:rx(0,RA-1.7),iz:rz(0,RA-1.7)});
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
 const gt=new THREE.Group();scene.add(gt);malha(mesclar(T),MATM,gt);
 const tt=new THREE.ConeGeometry(1,1,4,1);tt.rotateY(Math.PI/4);const tm=malha(tt,matPalha(),gt,tx,ty+H+2.25,tz);tm.scale.set(L*2.1,1.1,L*2.1);
 malha(new THREE.PlaneGeometry(.9,1.3),matEst(fc),gt,tx,ty+H-.7,tz+L*.95);
 const fl=malha(new THREE.PlaneGeometry(1.1,.5),mat(fc,{side:THREE.DoubleSide}),gt,tx+.55,ty+H+3.1,tz);BANDEIRAS.push(fl);
 PECAS.por(gt,'torre',{cor:fc,alt:7.6,feito:m=>m.position.set(tx,ty-.05,tz)});
 // fogueira com caldeirão
 let fx=cx,fz=cz+3.2;for(let t=0;t<40;t++){const a=t*2.4,d=2+t*.18,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;if(livre(x,z,3.2)&&altura(x,z)>.1&&Math.hypot(x-tx,z-tz)>3){fx=x;fz=z;break;}}
 R.fogueira={x:fx,z:fz};obstaculo(fx,fz,1.1);const fy=chao(fx,fz),Fp=[];
 for(let i=0;i<9;i++){const a=i/9*Math.PI*2;Fp.push([Gb.sph,PEDRA,fx+Math.cos(a)*.6,fy+.08,fz+Math.sin(a)*.6,0,a,0,.3,.2,.26]);}
 for(let i=0;i<3;i++){const a=i/3*Math.PI*2;Fp.push([Gb.cyl,0x5a3a22,fx+Math.cos(a)*.15,fy+.12,fz+Math.sin(a)*.15,Math.PI/2,a,0,.14,.8,.14],[Gb.cyl,MAD2,fx+Math.cos(a)*.55,fy+.8,fz+Math.sin(a)*.55,Math.cos(a)*.3,0,-Math.sin(a)*.3*0+(-.0),.05,1.7,.05]);}
 Fp.push([Gb.sph,0x2a2622,fx,fy+.95,fz,0,0,0,.5,.42,.5]);
 for(const[a,b,c]of[[1.6,.4,0],[1.9,-.3,1],[-1.5,.7,0]]){const x=fx+a,z=fz+b;if(c)Fp.push([Gb.cyl,0x8a4f2a,x,fy+.3,z,0,0,0,.5,.6,.5],[Gb.cyl,0x4a3526,x,fy+.45,z,0,0,0,.52,.05,.52]);else Fp.push([Gb.box,0xb0703a,x,fy+.25,z,0,a,0,.55,.5,.55],[Gb.box,0x7a4526,x,fy+.25,z,0,a,0,.57,.06,.57]);}
 const gf=new THREE.Group();gf.position.set(fx,fy,fz);scene.add(gf);malha(mesclar(Fp),MATV,gf,-fx,-fy,-fz);PECAS.por(gf,'fogueira',{larg:2.5,feito:()=>fo.scale.set(.8,.7,.8)});
 const fo=cone(.32,.7,0xffa53a,fx,fy+.4,fz,scene,5);fo.material=new THREE.MeshBasicMaterial({color:0xffa53a});fo.castShadow=false;FOGOS.push(fo);
 // pedras soltas e arbustos baixos
 const P=[];for(let i=0;i<14;i++){const a=i*2.1,d=4+((i*53)%60)/10,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*Math.min(d,7);if(!livre(x,z,2.8)||altura(x,z)<.1)continue;const y=chao(x,z);
  P.push(i%3?[Gb.sph,PEDRA,x,y+.08,z,0,a,0,.45,.28,.38]:[Gb.sph,0x6f7440,x,y+.15,z,0,0,0,.7,.45,.7]);}
 if(P.length)malha(mesclar(P),MATV,scene);
}

// ---------- Fogo nas tendas: quem invade um acampamento põe fogo nelas, e quem está escondido dentro tem de sair.
const ARDEM=new Set(),abrigo=b=>(b.t==='rei'||b.t==='tenda')&&b.pronto&&!(b.brasa>0)&&!!b.g.parent;
const tendasDe=f=>REG.filter(r=>r.dono===f).flatMap(r=>r.ed).filter(abrigo);
// Tenda inimiga que um soldado parado num acampamento inimigo pode incendiar.
function tendaAlvo(u){if(u.defende||u.raid&&u.raid.fase!=='cerco')return null;const q=regiaoEm(u.x,u.z),r=q>=0&&REG[q];if(!r||!r.camp||!r.dono||!hostis(u.f,r.dono))return null;return pertoDe(r.ed.filter(b=>abrigo(b)&&(b.nT||0)<3).map(b=>({b,x:b.slot.x,z:b.slot.z})),u);}
// Quem incendeia pega fogo na fogueira do próprio acampamento invadido, corre até a tenda e joga a tocha. Três de cada vez; os outros dão cobertura.
const TOCHAS=[];
function tochaAlvo(u){const a=tendaAlvo(u);if(!a)return null;const r=a.b.r;if(!r.fogueira)return null;if(!u.tocha&&u.vaiT!==r.i+1&&U.filter(o=>o!==u&&!o.morto&&o.f===u.f&&o.vaiT===r.i+1).length>=3)return null;return a;}
function incendiar(u,a,dt){const b=a.b,r=b.r,q=r.fogueira;u.vaiT=r.i+1;
 if(!u.tocha){if(Math.hypot(q.x-u.x,q.z-u.z)>2.1){u.noPosto=false;u.pegaT=0;mover(u,q.x,q.z,dt);}
  else{u.mov=false;u.noPosto=true;girar(u,Math.atan2(q.x-u.x,q.z-u.z),dt,10);u.pegaT=(u.pegaT||0)+dt;if(u.pegaT>1.7){u.noPosto=false;u.pegaT=0;u.tocha=true;}}return;}
 u.noPosto=false;if(Math.hypot(a.x-u.x,a.z-u.z)>6&&u.atkT<0){mover(u,a.x,a.z,dt);return;}
 u.mov=false;const gi=girar(u,Math.atan2(a.x-u.x,a.z-u.z),dt,12);if(u.atkT<0&&u.cd<=0&&gi<.5){u.atkT=0;u.hit=false;u.alvo=null;u.toc=b;}}
function atear(b,u){u.tocha=false;u.vaiT=0;TOCHAS.push({b,f:u.f,t:.6});cada(()=>{if(b.r.explorado||b.r.dono===S.jog)pedrada(u.x,u.z,b.slot.x,b.slot.z,true);});}
function pegarFogo(b,f){if(!abrigo(b))return;const r=b.r;if(!(b.fogo>0)&&humano(r.dono))para(r.dono,()=>{SOM.aviso('atacados');log(F[f].n+' põe fogo '+(b.t==='rei'?'na tenda do rei!':'nas suas tendas!'),'t',{r:r.i,ico:'guerra'});SOM.tocar('corneta',{vol:.3,dur:2,int:6});});
 b.fogo=Math.max(.12,(b.fogo||0)+.06);b.nT=Math.min(3,(b.nT||0)+1);b.fogoF=f;ARDEM.add(b);}
function queimou(b){const r=b.r,sai=vivos(o=>o.dentro===b);for(const o of sai){o.dentro=null;o.hp=Math.max(.4,o.hp*.5);}
 cada(()=>{const teu=r.dono===S.jog;if(teu||r.explorado)log((b.t==='rei'?'A tenda do rei queimou por dentro':'As tendas de '+r.nome+' viraram cinza')+(sai.length?', e '+sai.length+(sai.length===1?' aldeão saiu correndo':' aldeões saíram correndo'):'')+'.',teu?'t':'g',{r:r.i,ico:'guerra'});});
 b.nT=0;if(b.t==='rei'){b.fogo=0;b.brasa=30;b.g.scale.y=1;}else{cinza(b.slot.x,b.slot.z);apagar(b);scene.remove(b.g);r.ed.splice(r.ed.indexOf(b),1);b.slot.b=null;}
 painelSujo=true;}
// Chão queimado onde havia uma tenda; some aos poucos.
const CINZAS=[],GCZ=new THREE.CircleGeometry(1.9,18).rotateX(-Math.PI/2);
function cinza(x,z){const m=new THREE.Mesh(GCZ,new THREE.MeshBasicMaterial({color:0x2a1d18,transparent:true,opacity:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));m.position.set(x,chao(x,z)+.08,z);m.renderOrder=1;scene.add(m);CINZAS.push({m,t:0,f:0});}
function cinzas(raw){for(let i=CINZAS.length-1;i>=0;i--){const c=CINZAS[i];c.t+=raw;c.f-=raw;if(c.f<0&&c.t<14){c.f=.45;VIDA.particula('fumaca',c.m.position.x+(Math.random()-.5)*2,c.m.position.y+.2,c.m.position.z+(Math.random()-.5)*2);}c.m.material.opacity=.8*Math.min(1,(40-c.t)/12);if(c.t>40){scene.remove(c.m);c.m.material.dispose();CINZAS.splice(i,1);}}}
// Quem está escondido se defende: joga pedras em quem chega perto e segura o fogo. Mais gente dentro, mais pedras.
const PEDRAS=[],GPD=new THREE.IcosahedronGeometry(.17,0);
function pedrada(x,z,x2,z2,toc){if(DEST){EVENTOS.push([toc?'f':'h',+x.toFixed(1),+z.toFixed(1),+x2.toFixed(1),+z2.toFixed(1)]);return;}const m=toc?tochaNova():new THREE.Mesh(GPD,mat(0xc79a68));scene.add(m);PEDRAS.push({m,x,z,x2,z2,t:0,toc});}
function pedras(raw){for(let i=PEDRAS.length-1;i>=0;i--){const p=PEDRAS[i];p.t+=raw/(p.toc?.6:.4);if(p.t>=1){scene.remove(p.m);PEDRAS.splice(i,1);if(p.toc)for(let k=0;k<8;k++)VIDA.particula('faisca',p.x2,chao(p.x2,p.z2)+2,p.z2);else VIDA.golpe(p.x2,p.z2,false);continue;}const x=lerp(p.x,p.x2,p.t),z=lerp(p.z,p.z2,p.t);p.m.position.set(x,chao(x,z)+lerp(2,1.2,p.t)+Math.sin(p.t*Math.PI)*(p.toc?2.4:1.6),z);p.m.rotation.x=p.t*9;if(p.toc)VIDA.particula('faisca',p.m.position.x,p.m.position.y,p.m.position.z);}}
function defenderTendas(dt){const D=new Map();for(const u of U)if(u.dentro&&!u.morto)D.set(u.dentro,(D.get(u.dentro)||0)+1);
 for(const[b,n]of D){b.tiro=Math.min(1.6,(b.tiro||0)+dt*n);if(b.tiro<1.6)continue;const e=pertoDe(vivos(e=>soldado(e)&&hostis(e.f,b.r.dono)&&Math.hypot(e.x-b.slot.x,e.z-b.slot.z)<9),b.slot);if(!e)continue;b.tiro=0;
  cada(()=>{if(b.r.explorado||b.r.dono===S.jog)pedrada(b.slot.x,b.slot.z,e.x,e.z);});ferir(e,.25);}}
// Aceso, o fogo cresce sozinho, mais depressa com mais tochas e mais devagar com gente dentro. Expulsos os invasores, o povo apaga.
function fogos(dt){for(let i=TOCHAS.length-1;i>=0;i--){const o=TOCHAS[i];if((o.t-=dt)<=0){TOCHAS.splice(i,1);pegarFogo(o.b,o.f);}}
 for(const b of[...ARDEM]){if(b.brasa>0)b.brasa-=dt;
  if(b.fogo>0){const cerco=U.some(o=>!o.morto&&soldado(o)&&hostis(o.f,b.r.dono)&&Math.hypot(o.x-b.slot.x,o.z-b.slot.z)<16);
   if(cerco)b.fogo+=dt*.03*(.6+.4*(b.nT||1))/(1+.15*vivos(o=>o.dentro===b).length);else b.fogo=Math.max(0,b.fogo-dt*.07);if(b.fogo>=1){queimou(b);continue;}}
  if(!(b.fogo>0)&&!(b.brasa>0)||!b.g.parent)apagar(b);}}
function apagar(b){if(b.fogo>0||b.brasa>0||b.nT)b.g.scale.y=b.pronto?1:b.g.scale.y;ARDEM.delete(b);b.fogo=b.brasa=b.nT=0;if(b.chama){scene.remove(b.chama);b.chama=null;}}
const MCH=[0xe8472f,0xffa53a,0xffdf8a].map(c=>new THREE.MeshBasicMaterial({color:c})),GCH=new THREE.ConeGeometry(.5,1,6).translate(0,.5,0);
function chamar(b,now){if(!b.chama){const g=b.chama=new THREE.Group();for(let i=0;i<12;i++){const a=i*2.4,d=i?.75+.55*((i*.37)%1):0;for(let k=0;k<3;k++){const m=new THREE.Mesh(GCH,MCH[k]);m.position.set(Math.cos(a)*d*1.25,(i?1.2+((i*.53)%1)*.8:2.7),Math.sin(a)*d*1.1+.3+k*.4);m.userData={i,k};g.add(m);}}g.position.set(b.slot.x,chao(b.slot.x,b.slot.z),b.slot.z);scene.add(g);}
 const f=b.brasa>0?.16:Math.min(1,.12+(b.fogo||0)*1.05);b.g.scale.y=b.fogo>.7?1-(b.fogo-.7)*1.4:1;
 if(now-(b.fumo||0)>(b.fogo>.4?130:300)){b.fumo=now;const x=b.slot.x+(Math.random()-.5)*2,z=b.slot.z+(Math.random()-.5)*2,y=chao(x,z)+2.4;VIDA.particula('fumaca',x,y,z);if(b.fogo>.3)VIDA.particula('faisca',x,y,z);}
for(const m of b.chama.children){const{i,k}=m.userData,on=i/12<=f,q=(1-k*.27)*(.42+.5*f)*(.75+.5*((i*.61)%1));m.visible=on;m.scale.set(q*(.9+.15*Math.sin(now/110+i)),q*(1.7+.5*Math.sin(now/75+i*2+k)),q*(.9+.15*Math.cos(now/120+i)));}}
// Tocha na mão: cabo escuro e chama. Fica no lugar da lança e da espada.
pedrasVau();
const GTC=new THREE.CylinderGeometry(.028,.022,.75,6).translate(0,.2,0),MTC=new THREE.MeshBasicMaterial({color:0x4a2c1c});
function tochaNova(){const g=new THREE.Group();g.add(new THREE.Mesh(GTC,MTC));for(let k=0;k<3;k++){const m=new THREE.Mesh(GCH,MCH[k]);m.position.y=.52;m.scale.set(.3-k*.08,.55-k*.14,.3-k*.08);g.add(m);}return g;}
// Martelo de obra no lugar da espada.
let GMAR=null;function martelo(u,on){const f=u.fig;if(!f.esp||!f.lan)return;if(!on){if(f.mar.visible){f.mar.visible=false;const l=TROPA.temLanca(f.cur);f.lan.visible=l;f.esp.visible=!l;}return;}
 if(!f.mar){GMAR=GMAR||mesclar([[Gb.cyl,0x7a4526,0,.16,0,0,0,0,.035,.52,.035],[Gb.box,0x8d8d8d,0,.42,.02,0,0,0,.09,.1,.24]]);f.mar=new THREE.Mesh(GMAR,MATV);f.mar.castShadow=true;f.esp.parent.add(f.mar);}
 f.mar.position.copy(f.esp.position);f.mar.quaternion.copy(f.esp.quaternion);f.mar.scale.copy(f.esp.scale);f.mar.visible=true;f.lan.visible=f.esp.visible=false;}
function naMao(u,now){const f=u.fig;if(!f.esp||!f.lan)return;if(!u.tocha){if(f.toc&&f.toc.visible){f.toc.visible=false;const l=TROPA.temLanca(f.cur);f.lan.visible=l;f.esp.visible=!l;}return;}
 if(!f.toc){f.toc=tochaNova();f.esp.parent.add(f.toc);}const l=TROPA.temLanca(f.cur),m=l?f.lan:f.esp;f.toc.visible=true;f.toc.position.copy(m.position);f.toc.quaternion.copy(m.quaternion);f.toc.scale.copy(m.scale);f.lan.visible=f.esp.visible=false;
 for(let k=1;k<4;k++)f.toc.children[k].scale.y=(.62-k*.14)*(1+.25*Math.sin(now/60+k*2));if(Math.random()<.12)VIDA.particula('faisca',u.x,chao(u.x,u.z)+2.2,u.z);}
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
 u.id=++idU;u.def=DEF[tipo]||0;if(tipo==='hoplita'){const l=NOMESH.filter(n=>!U.some(o=>o!==u&&!o.morto&&o.f===u.f&&o.nome===n)),L=l.length?l:NOMESH;u.nome=L[(rnd()*L.length)|0];}vida(u,st.hp);if(tipo==='hoplita'&&f==='esp'){vida(u,8);u.atk=1.3;}
 u.vel*=soldado(u)?1.65:1.45;
 u.fig.root.position.set(x,chao(x,z),z);scene.add(u.fig.root);U.push(u);return u;
}
const soldado=u=>u.tipo!=='aqueu';
const heroi=u=>!!HER[u.tipo];
// Duração de um golpe, em segundos; o dano entra na metade.
const GOLPE=.42;
// Ritmo da guerra: pausa entre golpes (s), força de cada golpe e descanso de um rei do jogo depois de tomar uma terra (s).
const RITMO={pausa:.75,vario:.45,forca:.85,descanso:60};
// Uma ordem nova corta o golpe no meio: a pessoa responde na hora.
function cortarGolpe(u){u.atkT=-1;u.gT=u.rT=0;u.gA=false;u.bar=u.toc=null;}
const vivos=(f)=>U.filter(u=>!u.morto&&f(u));
// Quem vai para o cavalo de Troia sai das fileiras até descer dele.
const noCavalo=u=>!!u.job&&u.job.kind==='cavalo';
const exercito=f=>vivos(u=>u.f===f&&soldado(u)&&!noCavalo(u));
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
function girar(u,ang,dt,v){let d=((ang-u.face+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;const m=(v||6)*dt;u.face+=Math.max(-m,Math.min(m,d*Math.min(1,dt*18)));return Math.abs(d);}
function mover(u,tx,tz,dt,vel){
 const w=trilha(u,tx,tz);let meio=false;if(w){tx=w.x;tz=w.z;meio=!!w.meio;}
 const d=Math.hypot(tx-u.x,tz-u.z);
 if(d<.25&&!meio){u.mov=false;u.vx=u.vz=0;return true;}
 const vm=(vel||u.vel)*(pod(u.f).ordem>0?1.6:1),livre=u.fura>0,[ex,ez]=voltaLago(u.x,u.z,tx,tz);
 // Arranca e freia aos poucos.
 const i0=fino(u.x,u.z),vau=i0>=0&&TRV[i0]&&!TRAV[TRV[i0]-1].ponte,v=Math.min(vau?vm*.55:vm,meio?99:1.2+d*4),k=1-Math.exp(-dt*(soldado(u)?16:8));u.vx=lerp(u.vx||0,ex*v,k);u.vz=lerp(u.vz||0,ez*v,k);
 if(livre)u.fura-=dt;else emVolta(u.x,u.z,(o,r)=>{const R=r+.35,ox=u.x-o.x,oz=u.z-o.z,dd=Math.hypot(ox,oz)||.01;if(dd>R+.5||Math.hypot(tx-o.x,tz-o.z)<R+.1)return;
  const nx=ox/dd,nz=oz/dd,vn=u.vx*nx+u.vz*nz;if(vn<0){const f=dd<R?1:1-(dd-R)/.5,vt=-u.vx*nz+u.vz*nx,sg=Math.sign(vt)||1;u.vx-=nx*vn*f;u.vz-=nz*vn*f;u.vx+=-nz*sg*-vn*f*.8;u.vz+=nx*sg*-vn*f*.8;}
  if(dd<R){const p=(R-dd)*Math.min(1,dt*8);u.x+=nx*p;u.z+=nz*p;}});
 const sp=Math.hypot(u.vx,u.vz),s=sp>1e-4?Math.min(d,sp*dt)/sp:0,x0=u.x,z0=u.z;u.x+=u.vx*s;u.z+=u.vz*s;u.mov=true;
 // A margem segura: perto da água, escorrega ao longo dela.
 if(agua(u.x,u.z)&&!agua(x0,z0)){if(!agua(u.x,z0))u.z=z0;else if(!agua(x0,u.z))u.x=x0;else{u.x=x0;u.z=z0;}if(u.tr&&!u.tr.p)u.tr.n=0;}
 if(sp>.15)girar(u,Math.atan2(u.vx,u.vz),dt,soldado(u)?15:7);
 // Emperrou? Passa reto por um instante.
 u.tPr=(u.tPr||0)+dt;if(u.tPr>1.5){if(u.pX!==undefined&&Math.hypot(u.x-u.pX,u.z-u.pZ)<.6&&d>.8)u.fura=1.5;u.tPr=0;u.pX=u.x;u.pZ=u.z;}
 return false;
}
// O mais perto, mas evita quem já está cercado e não troca de adversário à toa.
// Batedor anda escondido: não foge no caminho e ninguém o ataca, na ida nem na volta.
const batedor=u=>!!u.job&&(u.job.kind==='explorar'||u.job.kind==='voltar');
// ---------- Explorar é trabalho de guerreiro: corre até a terra escura, avança agachado, procura rastros e olha em volta.
const BUSCA=4,vizinhaVista=ri=>[...ADJ[ri]].some(a=>REG[a].explorado);
// Vai quem está livre e mais perto; o herói só se for bem mais perto que os outros.
function quemExplora(r){const c=u=>Math.hypot(u.x-r.x,u.z-r.z)+(heroi(u)?25:0);return exercito(S.jog).filter(u=>!u.emLuta&&!u.mira&&!batedor(u)&&!(u.job&&u.job.kind==='obra'&&U.some(o=>o!==u&&!o.morto&&o.f===u.f&&soldado(o)&&!o.job))).sort((a,b)=>c(a)-c(b))[0]||null;}
function explorarCom(l,ri){const r=REG[ri];l=l.filter(u=>!u.morto);if(!l.length)return;r.batedor=true;SOM.voz(porta(l),'explorar');SOM.passos();marcar(r.x,r.z,0xf0d9a0);
 l.forEach((u,i)=>{const volta=batedor(u)||u.job&&u.job.kind==='obra'?u.job.solto:!!u.solto;if(u.job&&u.job.kind==='obra')u.job=null;largarBusca(u);cortarGolpe(u);const a=i*2.4,d=i?1.7*Math.sqrt(i):0,p=seco(namargem(r.x,r.z,r.x+Math.cos(a)*d,r.z+Math.sin(a)*d));u.solto=true;u.mira=u.foco=null;u.defende=u.marcha=false;u.posto={...u.posto};u.job={kind:'explorar',r:ri,x:p.x,z:p.z,casa:u.posto,solto:volta,t:-1};});
 r.batedor=true;log((l.length>1?'Seus guerreiros saem':nomeU(l[0])+' sai')+' para explorar.','o');painelSujo=true;hudTropa();}
function largarBusca(u){const j=u.job;if(!batedor(u)||!soldado(u))return;u.job=null;u.noPosto=false;if(j.kind==='explorar'&&!U.some(o=>o!==u&&!o.morto&&o.f===u.f&&o.job&&o.job.kind==='explorar'&&o.job.r===j.r))REG[j.r].bate[u.f]=false;}
// Devolve falso quando uma ordem nova tirou o guerreiro da busca.
function buscar(u,dt){const j=u.job;if(!j.casa||u.posto!==j.casa||u.mira||u.defende){largarBusca(u);return false;}
 const r=REG[j.r];u.foco=null;u.emLuta=u.lutava=false;u.semLuta=(u.semLuta||0)+dt;
 if(j.kind==='voltar'){u.noPosto=false;if(mover(u,j.casa.x,j.casa.z,dt)||Math.hypot(j.casa.x-u.x,j.casa.z-u.z)<1.2){u.job=null;u.solto=j.solto;}return true;}
 para(u.f,()=>{
  if(j.t>=0){u.mov=false;u.noPosto=true;j.t+=dt;}
  else{const la=regiaoEm(u.x,u.z)===r.i;if(mover(u,j.x,j.z,dt,la?2.3:0)||Math.hypot(j.x-u.x,j.z-u.z)<1.2)j.t=0;}
  if(j.t<BUSCA&&!(r.explorado&&j.t<0))return;
  const novo=!r.explorado;r.explorado=true;u.noPosto=false;
  // Terra livre: fica por ali. Terra inimiga: volta calado para onde estava.
  if((!r.dono||!hostis(u.f,r.dono))&&alcanca(r.i)){largarBusca(u);u.posto={x:u.x,z:u.z};}else{largarBusca(u);u.job={kind:'voltar',r:r.i,casa:j.casa,solto:j.solto};}
  if(novo){r.batedor=false;log(r.nome+' explorada.','o');SOM.tocar('descoberta',{vol:.5});recolor();painelSujo=true;gatilho('explorar',r.i);}
 });return true;}
function inimigo(u,raio){
 if(u.mira){const q=regiaoEm(u.mira.x,u.mira.z);if(!u.mira.morto&&hostis(u.f,u.mira.f)&&u.mira.fig.root.visible&&(q<0||alcanca(q,u.f)))return u.foco=u.mira;u.mira=null;u.posto={x:u.x,z:u.z,dir:u.face};}
 let best=null,bd=1e9;
 for(const e of U){if(e.morto||!hostis(u.f,e.f))continue;if(e.dentro||e.naMina||e.job&&e.job.kind==='treinar'||batedor(e))continue;
  if(u.f!=='t'){const q=regiaoEm(e.x,e.z);if(q>=0&&q!==regiaoEm(u.x,u.z)&&Math.hypot(e.x-u.x,e.z-u.z)>3&&!alcanca(q,u.f))continue;}
  if(u.casa>=0&&Math.hypot(e.x-u.posto.x,e.z-u.posto.z)>(u.casa===PORTAO?6:11))continue;
  if(u.raid&&u.raid.fase!=='volta'&&Math.hypot(e.x-REG[u.raid.r].x,e.z-REG[u.raid.r].z)>10&&Math.hypot(e.x-u.x,e.z-u.z)>3)continue;
  let d=Math.hypot(e.x-u.x,e.z-u.z);if(d>=raio)continue;if(d>2.6&&!reto(u.x,u.z,e.x,e.z))continue;if(e===u.foco)d-=1;else for(const o of U)if(o.foco===e&&o!==u&&!o.morto)d+=1.1;if(d<bd){bd=d;best=e;}}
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
 if(e.job&&e.job.kind==='trab')tirarAldeao(e.job.b,e);if(e.job&&e.job.kind==='explorar')REG[e.job.r].bate[e.f]=false;if(e.job&&e.job.kind==='obra')e.job=null;
 if(HER[e.tipo]){S.volta[e.tipo]=20;cada(()=>{if(e.f===S.jog||DUELO||F[e.f].estado!=='guerra')log(HER[e.tipo].n+' caiu ferido. Os escudeiros o levam às naus.',e.f===S.jog?'t':DUELO?'g':'');});}
 if(e.tipo==='heitor')cada(()=>log('Heitor recua para dentro das muralhas, ferido.','g'));
 if(humano(e.f)&&!HER[e.tipo]){const v=vivos(u=>u.f===e.f&&!HER[u.tipo]).length;if(v===0){if(DUELO)vencer(outroDe(e.f),'homens');else fim(false,'Não sobrou nenhum homem seu de pé na Tróade.');}}
}

// ---------- Construções: custos e produção
const ED={
 rei:{n:'Tenda do rei',desc:'Abriga 10. Guarda 150 de comida, 120 de madeira e 100 de bronze.'},
 tenda:{n:'Tendas',pr:'prontas',custo:{madeira:20},desc:'+4 de população.'},
 pesca:{n:'Pescaria',custo:{madeira:15},desc:'+0,55 de comida por segundo. Guarda mais 50.',prod:{comida:.55}},
 fazenda:{n:'Fazenda',custo:{madeira:15},desc:'+0,8 de comida por segundo; metade no inverno. Guarda mais 50.',prod:{comida:.8}},
 lenha:{n:'Lenhadores',pr:'prontos',custo:{madeira:10},desc:'+0,45 de madeira por segundo. Guarda mais 50.',prod:{madeira:.45}},
 mina:{n:'Mina de cobre',custo:{madeira:25},desc:'+0,22 de bronze por segundo. Guarda mais 40.',prod:{bronze:.22}},
 altar:{n:'Altar',pr:'pronto',custo:{madeira:25,bronze:10},desc:'+0,15 de glória por segundo.',prod:{gloria:.15}},
 torre:{n:'Torre de vigia',custo:{madeira:25},desc:'Mostra as terras vizinhas e avisa quando o inimigo chega perto.'},
 quartel:{n:'Quartel',pr:'pronto',custo:{madeira:30},desc:'Treina hoplitas com bronze e um aldeão; o preço sobe com o exército.'}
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
// Quem ergue são os guerreiros: a obra (r.obBarr) começa pelo lado de Troia e dá a volta. Só protege depois de pronta. 'ja' ergue na hora.
function erguerBarricada(r,f,ja){if(r.dono!==f||r.barr||r.obBarr||r.i===ILION||!pode(BARR.custo,f))return false;pagar(BARR.custo,f);if(ja){barrPronta(r);return true;}
 const b=r.obBarr=novaBarr(r,f);barrVisual(r);chamarObreiro(b,f);return true;}
function barrPronta(r){r.obBarr=null;r.barr={hp:BARR.hp};r.barrAtk=null;r.barrAng=undefined;barrVisual(r);painelSujo=true;}
function largarBarr(r){r.obBarr=null;barrVisual(r);painelSujo=true;}
// Pontos firmes da divisa, na mesma margem do centro da terra; os três lugares de trabalho ficam lado a lado.
function novaBarr(r,f){const n=NOC[r.i],P=contorno(r).filter(p=>altura(p.x,p.z)>=.25&&distRio(p.x,p.z)>=2.6&&noDe(p.x,p.z)===n),at=Math.atan2(TX-r.x,TZ-r.z),l=P.sort((a,b)=>difA(a.a,at)-difA(b.a,at)),m=l[0]||{a:at,x:r.x,z:r.z+4},pos=[m];
 for(const q of l)if(pos.length<3&&pos.every(o=>Math.hypot(o.x-q.x,o.z-q.z)>2))pos.push(q);while(pos.length<3)pos.push(m);
 const dentro=q=>{const dx=r.x-q.x,dz=r.z-q.z,d=Math.hypot(dx,dz)||1,k=Math.min(1.5,d*.5);return[q.x+dx/d*k,q.z+dz/d*k,Math.atan2(-dx,-dz)];};
 return{barr:true,t:'barricada',r,f,ang:m.a,pos:pos.map(dentro),slot:{x:m.x,z:m.z},prog:0,pronto:false,tr:[]};}
// Contorno da terra, um pouco para dentro da divisa: pontos em volta do centro, por ângulo.
function contorno(r){if(r.cont)return r.cont;const P=[];for(let k=0;k<96;k++){const a=k/96*Math.PI*2,s=Math.sin(a),c=Math.cos(a);let d=3;while(d<60&&regiaoEm(r.x+s*(d+.5),r.z+c*(d+.5))===r.i)d+=.5;d-=.9;P.push({a,x:r.x+s*d,z:r.z+c*d});}return r.cont=P;}
const difA=(a,b)=>Math.abs(((a-b+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI);
// Estacas em toda a volta. Conforme apanham, abre-se uma brecha no lado do ataque.
function barrVisual(r){
 const ob=r.obBarr,n=r.barr?Math.max(1,Math.ceil(r.barr.hp/BARR.hp*8)):0,ang=r.barrAng||0,feito=ob&&!r.barr?Math.floor(ob.prog*16)/16:1,ch=n+'|'+(n<8?ang.toFixed(1):'')+(ob&&!r.barr?'o'+feito:''),falta=(x,z)=>{const a=Math.atan2(x-r.x,z-r.z);return ob&&!r.barr?difA(a,ob.ang)>(.04+.96*feito)*Math.PI:n<8&&difA(a,ang)<br;};if(r.barrG&&r.barrG.userData.ch===ch)return;
 if(r.barrG){scene.remove(r.barrG);r.barrG.traverse(o=>{if(o.isInstancedMesh)o.dispose();else if(o.geometry)o.geometry.dispose();});r.barrG=null;}if(!n&&!ob)return;
 const g=new THREE.Group(),C=contorno(r),pc=[],br=(8-n)/8*1.1;g.userData.ch=ch;let sobra=0;
 for(let k=0;k<C.length;k++){const A=C[k],B=C[(k+1)%C.length],L=Math.hypot(B.x-A.x,B.z-A.z);if(L<.01)continue;const dx=(B.x-A.x)/L,dz=(B.z-A.z)/L,ry=-Math.atan2(dz,dx);
  for(;sobra<L;sobra+=1.05){const x=A.x+dx*sobra,z=A.z+dz*sobra;if(altura(x,z)<.25||distRio(x,z)<2.6||falta(x,z))continue;const y=chao(x,z),j=pc.length;
   // Duas estacas em X no sentido da divisa: pé, meio e ponta na mesma linha.
   for(const l of[-1,1]){const th=l*.6,p=d=>[x+dx*(l*.5-Math.sin(th)*d)-dz*l*.07,y-.1+Math.cos(th)*d,z+dz*(l*.5-Math.sin(th)*d)+dx*l*.07];
    pc.push([Gb.cyl,l>0?0x2f1e17:0x3d281d,...p(.85),0,ry,th,.17,1.7,.17],[Gb.cone,0xdda743,...p(1.86),0,ry,th,.17,.34,.17]);}
   if(j%8===0)pc.push([Gb.cyl,0x8a5a30,x+dx*1.8,y+.66,z+dz*1.8,0,ry,Math.PI/2,.14,4.4,.14]);}
  sobra-=L;}
 if(pc.length){const m=new THREE.Mesh(mesclar(pc),MATV);m.castShadow=!LEVE;m.receiveShadow=true;g.add(m);}
 r.barrG=g;scene.add(g);
 // As estacas desenhadas: um trecho inteiro a cada 4,2 m da divisa, deitado conforme o terreno.
 const LB=4.2,trs=[];let ini=null;for(let k=0;k<=C.length;k++){const p=C[k%C.length];if(!ini){ini=p;continue;}const d=Math.hypot(p.x-ini.x,p.z-ini.z);if(d<LB&&k<C.length)continue;
   const x=(p.x+ini.x)/2,z=(p.z+ini.z)/2,ya=chao(ini.x,ini.z),yb=chao(p.x,p.z);const ok=q=>altura(q.x,q.z)>=.25&&distRio(q.x,q.z)>=2.6;
   if(d>1.2&&ok(ini)&&ok(p)&&ok({x,z})&&!falta(x,z))trs.push({x,y:(ya+yb+chao(x,z)*2)/4-.12,z,giro:-Math.atan2(p.z-ini.z,p.x-ini.x),tomba:Math.atan2(yb-ya,d),larg:Math.min(d,LB*1.7)*1.05});ini=p;}
 PECAS.varias(g,'barricada',trs);
}
// Quem vem de fora bate nas estacas até abrir passagem.
function baterBarr(r,u){if(!r.barr)return;if(!r.barrAtk&&humano(r.dono))para(r.dono,()=>{SOM.aviso('atacados');log(F[u.f].n+' está derrubando a barricada de '+r.nome+'.','t',{r:r.i});SOM.tocar('corneta',{vol:.25,dur:2,int:6});});
 r.barrAtk=u.f;r.barrT=performance.now();if(r.barrAng===undefined||r.barr.hp>=BARR.hp)r.barrAng=Math.atan2(u.x-r.x,u.z-r.z);r.barr.hp-=ataque(u);ferir(u,BARR.fere*2);
 VIDA.golpe(u.x+Math.sin(u.face)*.9,u.z+Math.cos(u.face)*.9,true);SOM.tocar('escudo',{x:u.x,z:u.z,vol:.25,int:.2});
 if(r.barr.hp<=0){r.barr=null;r.barrAtk=null;r.barrAng=undefined;cada(()=>{if(r.dono===S.jog||r.explorado)log('A barricada de '+r.nome+' caiu.',r.dono===S.jog?'t':'g',{r:r.i});});}
 barrVisual(r);painelSujo=true;}
// Segura na divisa quem é inimigo do dono de uma terra com barricada.
function cercar(){for(const u of U){if(u.morto||!soldado(u))continue;const q=regiaoEm(u.x,u.z);if(u.zona===undefined||q<0){if(q>=0)u.zona=q;u.ox=u.x;u.oz=u.z;continue;}
 if(q!==u.zona){const r=REG[q];if(r.barr&&r.dono&&hostis(u.f,r.dono)){if(Math.hypot(u.x-u.ox,u.z-u.oz)>3){u.zona=q;u.ox=u.x;u.oz=u.z;continue;}
   u.x=u.ox;u.z=u.oz;u.vx=u.vz=u.kx=u.kz=0;if(u.mov&&u.atkT<0){u.mov=false;if(u.cd<=0){u.face=Math.atan2(r.x-u.x,r.z-u.z);u.atkT=0;u.hit=false;u.alvo=null;u.bar=r;}}continue;}u.zona=q;}
 u.ox=u.x;u.oz=u.z;}}
function destreinar(f){const c=F[f];if(c.filaHop<1)return false;c.filaHop--;c.bronze+=custoHop(hopsPagos(f)+1);return true;}
const NOMES={comida:'comida',madeira:'madeira',bronze:'bronze',gloria:'glória'};
// ---------- Ícones: medalhões de figura negra (scripts/arte-ceramica.py); os menores são SVG em cores lisas.
const ICO=(()=>{
 const med=n=>`<img class="ico med" src="assets/ceramica/${n}.webp" alt="" draggable="false">`;
 const I={barr:med('barricada'),lenha:med('machado'),troia:med('povo-t'),deus:med('atena')};
 for(const n of['comida','madeira','bronze','gloria','pop','tenda','pesca','fazenda','mina','altar','quartel','guerra','paz','troca','terra','explorar','inverno','fome','heroi'])I[n]=med(n);
 return I;
})();
// Ícone de cada construção.
const ICO_ED={rei:'tenda',tenda:'tenda',pesca:'pesca',fazenda:'fazenda',lenha:'lenha',mina:'mina',altar:'altar',quartel:'quartel',torre:'explorar'};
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
// Até onde o exército de um povo pode ir. Terra neutra, dele, de aliado ou de rei em paz é caminho livre; terra inimiga barra a passagem.
// Só se entra na inimiga que encosta nesse caminho: para chegar atrás dela, primeiro se toma a da frente. Troia avança terra a terra.
const barra=(ri,f)=>{const d=REG[ri].dono;return ri===ILION||!!d&&d!==f&&hostis(f,d);};
const ALC={};
function alcanceDe(f){let c=ALC[f];
 if(c&&c.jog===S.jog&&c.v===NAVV&&c.t>RELOG-1&&c.t<=RELOG&&c.tr===tregua()){let ok=true;for(let i=0;i<REG.length;i++)if(c.d[i]!==REG[i].dono){ok=false;break;}if(ok)for(let i=0;i<GREGOS.length;i++)if(c.e[i]!==F[GREGOS[i]].estado){ok=false;break;}if(ok)return c;}
 // Começa no acampamento e onde há guerreiros; anda de terra em terra pela mesma margem, e muda de margem só nas travessias.
 const nos=new Set(),fila=[],poe=n=>{if(n>=0&&!nos.has(n)){nos.add(n);fila.push(n);}},trav=new Map();for(const x of TRAV){const[a,b]=x.no;for(const[p,q]of[[a,b],[b,a]]){if(!trav.has(p))trav.set(p,[]);trav.get(p).push(q);}}
 const C=REG[F[f].camp];poe(noDe(C.x,C.z));for(const u of exercito(f)){const n=noDe(u.x,u.z);if(n>=0&&!barra(n>>3,f))poe(n);}
 const alc=new Set();while(fila.length){const a=fila.shift();alc.add(a);for(const n of[...(LIGA.get(a)||[]),...(trav.get(a)||[])]){alc.add(n);if(!barra(n>>3,f))poe(n);}}
 return ALC[f]={jog:S.jog,tr:tregua(),v:NAVV,t:RELOG,d:REG.map(r=>r.dono),e:GREGOS.map(g=>F[g].estado),s:new Set([...nos].map(n=>n>>3)),alc};}
const livresDe=f=>alcanceDe(f).s;
// Vale a margem onde está o centro da terra ou, num clique, a margem do ponto clicado: ter um pedaço dela do lado de cá não basta.
const NOC=REG.map(r=>noDe(r.x,r.z));
const alcanca=(ri,f,x,z)=>{f=f||S.jog;if(f==='t')return REG[ri].dono===f||adjDe(ri,f);let n=NOC[ri];if(x!==undefined){const m=noDe(x,z);if(m>>3===ri)n=m;}return alcanceDe(f).alc.has(n);};
// Diz qual terra inimiga está barrando o caminho até ali.
function avisoFrente(ri){const v=new Set([ri]),fila=[ri];while(fila.length){const a=fila.shift(),r=REG[a];if(a!==ri&&a!==ILION&&r.explorado&&barra(a,S.jog)&&alcanca(a)){banner(!barra(ri,S.jog)||[...ADJ[ri]].some(n=>livresDe(S.jog).has(n))?'O rio separa: faça uma ponte ou domine '+r.nome:'Domine antes '+r.nome);return;}for(const n of ADJ[a])if(!v.has(n)){v.add(n);fila.push(n);}}banner(barra(ri,S.jog)?'Domine antes a terra da frente':'O rio separa: faça uma ponte ou ache uma passagem rasa');}
// Terras livres que você pode ocupar agora.
const livresPerto=()=>REG.filter(r=>!r.dono&&r.i!==ILION&&r.ocupar<0&&adjDe(r.i)&&alcanca(r.i));
const ociosos=f=>vivos(u=>u.f===(f||S.jog)&&u.tipo==='aqueu'&&!u.job);
const pop=f=>vivos(u=>u.f===(f||S.jog)&&(u.tipo==='aqueu'||u.tipo==='hoplita')&&!(u.job&&u.job.kind==='levar')).length;
const cap=f=>10+REG.reduce((n,r)=>n+(r.dono===(f||S.jog)?r.ed.filter(b=>b.t==='tenda'&&b.pronto).length*4:0),0);
// Aldeões: cada construção que produz tem três lugares. O primeiro rende inteiro, os outros um pouco menos.
const VAGAS=3,RENDE=[0,1,1.6,2],vagasDe=b=>b.pronto&&ED[b.t].prod?VAGAS:0;
const trabZona=r=>r.ed.reduce((n,b)=>n+b.tr.length,0),vagasZona=r=>r.ed.reduce((n,b)=>n+vagasDe(b),0);
const pertoDe=(l,s)=>l.sort((p,q)=>Math.hypot(p.x-s.x,p.z-s.z)-Math.hypot(q.x-s.x,q.z-s.z))[0];
function porAldeao(b,u){u.job={kind:'trab',b,k:[0,1,2].find(k=>!b.tr.some(o=>o.job&&o.job.k===k))||0};b.tr.push(u);u.noPosto=false;}
function tirarAldeao(b,u){u=u||b.tr[b.tr.length-1];if(!u)return;b.tr.splice(b.tr.indexOf(u),1);if(u.job&&u.job.b===b)u.job=null;u.noPosto=false;}
// + e −: numa construção, ou na zona toda (aí vai para onde há menos gente e sai de onde há mais).
function maisAldeao(r,b){b=b||r.ed.filter(e=>e.tr.length<vagasDe(e)).sort((x,y)=>x.tr.length-y.tr.length)[0];if(!b||b.tr.length>=vagasDe(b))return false;const u=pertoDe(ociosos(),b.slot);if(!u)return false;porAldeao(b,u);b.quer=b.tr.length;return true;}
function menosAldeao(r,b){b=b||r.ed.filter(e=>e.tr.length).sort((x,y)=>y.tr.length-x.tr.length)[0];if(!b||!b.tr.length)return false;tirarAldeao(b);b.quer=b.tr.length;return true;}
// Onde cada um trabalha: do lado de fora da construção; na fazenda, dentro do campo.
const CESTO_MINA=[1.9,2.5],LUGT={fazenda:[[1.3,1.2],[2.9,-.6],[3.4,1.3]],outro:[[1.6,2.2],[-1.5,2.4],[2.5,.4]]},lugarT=u=>{const s=u.job.b.slot;if(u.job.b.t==='pesca'){const p=pesqueiros(u.job.b)[u.job.k||0];if(p)return[p.x,p.z,p.a];}const [a,c]=(LUGT[u.job.b.t]||LUGT.outro)[u.job.k||0];return[s.x+a,s.z+c];};
// Pescadores ficam na beira da água mais perto da pescaria, virados para ela. Sem água por perto, ficam junto da cabana.
function pesqueiros(b){const s=b.slot;if(s.peixe)return s.peixe;const L=[],m=lado(s.x,s.z);
 for(let i=-40;i<=40;i++)for(let j=-40;j<=40;j++){const x=s.x+i*.5,z=s.z+j*.5,d=Math.hypot(i,j)*.5;if(d<3.8||d>20||altura(x,z)<.05||agua(x,z)||lado(x,z)!==m)continue;
  const q=seco({x,z});if(q.x!==x||q.z!==z)continue;const outra=regiaoEm(x,z)!==b.r.i;if(outra&&![...ADJ[b.r.i]].includes(regiaoEm(x,z)))continue;
  let mx=0,mz=0,n=0;for(let k=0;k<16;k++){const c=k/16*Math.PI*2,sx=Math.sin(c),cz=Math.cos(c);if(altura(x+sx*2.1,z+cz*2.1)<-.1){mx+=sx;mz+=cz;n++;}}if(n<3||Math.hypot(mx,mz)<1.5)continue;
  const l=Math.hypot(mx,mz);if(altura(x+mx/l*2.1,z+mz/l*2.1)>=-.1)continue;let ok=true;emVolta(x,z,(o,R)=>{if(Math.hypot(x-o.x,z-o.z)<R+.5)ok=false;});if(ok&&b.r.slot.every(o=>o===s||Math.hypot(o.x-x,o.z-z)>2.1))L.push({x,z,a:Math.atan2(mx,mz),d:d+(outra?6:0)});}
 L.sort((p,q)=>p.d-q.d);const o=[];for(const p of L)if(o.length<3&&o.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>1.6))o.push(p);return s.peixe=o;}
// O lugar dele na beira da água, se houver.
function pontoPesca(u){const j=u.job;if(!j||j.kind!=='trab'||!j.b||j.b.t!=='pesca')return null;if(j.b.slot)return pesqueiros(j.b)[j.k||0]||null;
 // No duelo, o convidado só recebe que a pessoa pesca: vale a cabana e o lugar mais perto dela.
 let m=null,d=30;for(const r of REG)if(r.dono===u.f)for(const s of r.slot)if(s.b&&s.b.t==='pesca'&&s.b.slot){const q=Math.hypot(s.x-u.x,s.z-u.z);if(q<d){d=q;m=s.b;}}
 if(!m)return null;let o=null,e=1e9;for(const p of pesqueiros(m)){const q=Math.hypot(p.x-u.x,p.z-u.z);if(q<e){e=q;o=p;}}return o;}
// Pesca, põe a bolsa cheia nas costas, leva até a cabana, esvazia e volta. A comida rende igual o tempo todo (noPosto continua valendo).
function pescaria(u,p,dt){const b=u.job.b,s=b.slot;if(u.pesB!==b){u.pesB=b;u.entrega=0;u.pesT=(u.job.k||0)*4.2;}
 if(u.entrega===1||u.entrega===2){const dx=p.x-s.x,dz=p.z-s.z,d=Math.hypot(dx,dz)||1,o=((u.job.k||0)-1)*.95,x=s.x+dx/d*2.7-dz/d*o,z=s.z+dz/d*2.7+dx/d*o;
  if(u.entrega===1){if(mover(u,x,z,dt,1.9)||Math.hypot(u.x-x,u.z-z)<.8){u.mov=false;u.entrega=2;u.pesT=0;}}
  else{u.mov=false;girar(u,Math.atan2(s.x-u.x,s.z-u.z),dt,8);u.pesT+=dt;if(u.pesT>TROPA.DESPEJA+.15){u.entrega=3;u.pesT=0;}}
  return;}
 if(!u.entrega&&u.noPosto&&Math.hypot(u.x-p.x,u.z-p.z)<.9||mover(u,p.x,p.z,dt,u.entrega?2.1:3.6)||Math.hypot(u.x-p.x,u.z-p.z)<.45){u.mov=false;u.noPosto=true;u.entrega=0;girar(u,p.a,dt,5);u.pesT+=dt;if(u.pesT>=TROPA.PESCA){u.entrega=1;u.pesT=0;}}
 else if(!u.entrega)u.noPosto=false;}
// Mineiro: entra pela boca da mina, cava lá dentro, sai com o cesto na cabeça e despeja no cesto de fora.
// Como na pesca, o bronze rende igual o tempo todo (noPosto continua valendo). Os pontos giram junto com a mina.
function sairMina(u){u.naMina=u.leva=false;u.minB=null;}
function mineirar(u,dt){const b=u.job.b,s=b.slot,q=b.g.rotation.y,k=u.job.k||0,lugar=(a,c)=>[s.x+a*Math.cos(q)+c*Math.sin(q),s.z-a*Math.sin(q)+c*Math.cos(q)],
  vai=(a,c,v,perto)=>{const[x,z]=lugar(a,c);return mover(u,x,z,dt,v)||Math.hypot(u.x-x,u.z-z)<perto;};
 if(u.minB!==b){sairMina(u);u.minB=b;u.minF='vem';u.noPosto=false;}
 if(u.minF==='vem'){if(vai(0,2.5,u.noPosto?2.1:3.6,.7)){u.noPosto=true;u.minF='entra';}}
 // Na boca da mina ninguém desvia da pedra: passa reto.
 else if(u.minF==='entra'){u.fura=.2;if(vai(0,-.8,1.7,.4)){u.mov=false;u.naMina=true;u.minT=4.5+k*1.6;u.minF='cava';}}
 else if(u.minF==='cava'){u.mov=false;u.minT-=dt;if(u.minT<=0){u.naMina=false;u.leva=true;u.face=q;u.minF='sai';}}
 else if(u.minF==='sai'){u.fura=.2;if(vai(0,2.1,1.6,.5)){u.fura=0;u.minF='leva';}}
 else if(u.minF==='leva'){const[a,c]=[[-.75,.35],[-.1,.85],[.75,.5]][k]||[0,1];if(vai(CESTO_MINA[0]+a,CESTO_MINA[1]+c,1.7,.45)){u.mov=false;u.minT=1.3;u.minF='despeja';}}
 else{u.mov=false;const[x,z]=lugar(...CESTO_MINA);girar(u,Math.atan2(x-u.x,z-u.z),dt,8);u.minT-=dt;if(u.minT<.8)u.leva=false;if(u.minT<=0)u.minF='vem';}}
const temQuartel=f=>REG.some(r=>r.dono===(f||S.jog)&&r.ed.some(b=>b.t==='quartel'));
const quartelPronto=f=>REG.filter(r=>r.dono===(f||S.jog)).flatMap(r=>r.ed).find(b=>b.t==='quartel'&&b.pronto);
const ESTACOES=['Primavera','Verão','Outono','Inverno'],DUR=45;
const inverno=()=>S.est===3;
// No inverno o acampamento queima lenha. Sem madeira, o povo trabalha mais devagar (menos os lenhadores) até ela voltar ou a primavera chegar.
const QUEIMA=.06,FRIO=.7;

function construir(r,slot,tipo,pronto){
 const g=predio(tipo,slot.x,slot.z,r.dono),b={t:tipo,slot,r,g,prog:pronto?1:0,pronto:!!pronto,tr:[],quer:1};slot.b=b;r.ed.push(b);if(!pronto){g.scale.set(1,.05,1);}return b;
}
// ---------- Obras: quem constrói é o guerreiro. A obra só anda com alguém martelando; até três juntos vão mais depressa.
const OBRA_T={tenda:8,pesca:8,fazenda:8,lenha:7,mina:10,altar:12,torre:12,quartel:12,ponte:70,barricada:18,cavalo:45},FORCA_O=[0,1,1.7,2.3],PONTE={custo:{madeira:80}};
const naObra=b=>NET==='c'?Array(b.nO||0).fill({f:S.jog}):U.filter(u=>!u.morto&&u.job&&u.job.kind==='obra'&&u.job.b===b);
const obraViva=b=>b.cav?CAV[b.f]===b&&b.fase==='obra':b.barr?b.r.obBarr===b:b.ponte?PONTES.includes(b):b.r.ed.includes(b);
// Vai o guerreiro livre mais perto; o herói só se for bem mais perto que os outros.
function chamarObreiro(b,f,max){const p=b.slot,c=u=>Math.hypot(u.x-p.x,u.z-p.z)+(heroi(u)?18:0);if(naObra(b).length>=3)return null;
 const u=exercito(f).filter(u=>!u.emLuta&&!u.mira&&!batedor(u)&&!u.defende&&!(u.job&&u.job.kind==='obra')&&(!max||!u.mov&&c(u)<max&&(u.semLuta||0)>4)).sort((a,q)=>c(a)-c(q))[0];if(!u)return null;
 const k=[0,1,2].find(k=>!naObra(b).some(o=>o.job.k===k))||0;u.marcha=false;u.posto={...u.posto};u.job={kind:'obra',b,k,casa:u.posto,solto:!!u.solto};u.solto=true;u.noPosto=false;return u;}
function largarObra(u,volta){const j=u.job;if(!j||j.kind!=='obra')return;u.job=null;u.noPosto=false;if(volta){u.solto=j.solto;if(!u.solto&&regiaoEm(u.posto.x,u.posto.z)!==F[u.f].exReg)posicionarExercito(u.f,F[u.f].exReg,false);}}
function lugarObra(u){const b=u.job.b,k=u.job.k;if(b.barr||b.cav)return b.pos[k];if(!b.ponte)return[b.slot.x+[1.7,-1.7,0][k],b.slot.z+[2.2,2.2,2.9][k]];
 // Na ponte, cada um trabalha na sua margem, perto da cabeceira.
 if(!u.job.m){const s=b.s,l=lado(u.x,u.z);u.job.m=(s.no[0]&7)===l?s.a:(s.no[1]&7)===l?s.b:Math.hypot(s.a.x-u.x,s.a.z-u.z)<Math.hypot(s.b.x-u.x,s.b.z-u.z)?s.a:s.b;}
 const m=u.job.m,o=(k-1)*1.2;return[m.x+b.s.nz*o,m.z-b.s.nx*o];}
// Devolve falso se uma ordem nova tirou o guerreiro da obra.
function obrar(u,dt){const j=u.job,b=j.b;if(u.posto!==j.casa||u.mira||u.defende){largarObra(u);return false;}
 if(!obraViva(b)||(j.queima?!b.pronto||b.fogo>0:b.pronto)||!b.ponte&&b.r.dono!==u.f){largarObra(u,true);return false;}
 const[x,z]=lugarObra(u);if(!(mover(u,x,z,dt)||Math.hypot(u.x-x,u.z-z)<1)){u.noPosto=false;return true;}
 u.mov=false;u.noPosto=true;const cx=b.ponte?b.s.x:b.slot.x,cz=b.ponte?b.s.z:b.slot.z;girar(u,b.barr||b.cav?b.pos[j.k][2]:Math.atan2(cx-u.x,cz-u.z),dt,8);
 if(j.queima){j.t=(j.t||0)+dt;if(j.t>3){b.fogo=.05;largarObra(u,true);para(u.f,()=>log('Fogo na ponte de '+b.r.nome+'!','t',{r:b.r.i,ico:'guerra'}));painelSujo=true;}}
 else if((u.toque=(u.toque||0)-dt)<0){u.toque=1.3;SOM.tocar('martelo',{x:u.x,z:u.z,vol:.22,int:.25,dur:.5});}
 return true;}
const _ob={t:0};
function obras(dt){_ob.t-=dt;const vez=_ob.t<=0;if(vez)_ob.t=1;
 const uma=(b,f)=>{const g=naObra(b).filter(u=>!u.job.queima),n=g.filter(u=>u.noPosto).length;if(n){b.prog=Math.min(1,b.prog+dt/OBRA_T[b.ponte?'ponte':b.t]*FORCA_O[n]);if(b.ponte)verPonte(b);else if(b.barr)barrVisual(b.r);else if(b.cav)verCavalo(b);else b.g.scale.y=.05+.95*b.prog;}
  // Sem ninguém: chama um guerreiro parado por perto. Troianos não constroem.
  else if(!g.length&&vez&&f&&f!=='t')chamarObreiro(b,f,humano(f)?55:0);
  if(b.prog<1)return;if(b.cav){etapaCavalo(b);return;}b.pronto=true;painelSujo=true;for(const u of g)largarObra(u,true);
  if(b.barr){barrPronta(b.r);if(humano(f))para(f,()=>log('Barricada pronta em '+b.r.nome+'.','g',{r:b.r.i}));return;}
  if(b.ponte){abrirPonte();cada(()=>{if(b.r.explorado)log('A ponte de '+b.r.nome+' está pronta. Todos podem passar.','g',{r:b.r.i});});return;}
  if(b.t==='torre'&&humano(f))para(f,()=>{for(const a of ADJ[b.r.i])REG[a].explorado=true;recSujo=true;});if(humano(f))para(f,()=>log(ED[b.t].n+' '+(ED[b.t].pr||'pronta')+': '+b.r.nome+'.','g'));};
 for(const r of REG){for(const b of r.ed)if(!b.pronto)uma(b,r.dono);if(r.obBarr){if(r.obBarr.f!==r.dono)largarBarr(r);else uma(r.obBarr,r.dono);}}
 for(const f in CAV)if(CAV[f])cavaloAnda(CAV[f],dt,uma);
 for(const p of PONTES)if(p){if(!p.pronto){if(p.r.dono===p.f)uma(p,p.f);}else if(p.fogo>0){p.fogo+=dt/9;if(p.fogo>=1)cairPonte(p);}}}
// ---------- O cavalo de Troia: é ele que vence a guerra. Três etapas de 100 de madeira, numa terra sua encostada nas Portas Ceias.
// Nos portões ele fica à espera por duas estações (fase 'cerco'): é a contagem da vitória, que para enquanto houver inimigo nas Portas Ceias.
// Pronto, de três a seis guerreiros o empurram até os portões. Com inimigo por perto ele para e quem empurra luta; sem ninguém para defendê-lo, os troianos o quebram.
const CAVALO={custo:{madeira:100},etapas:3,cabe:6,min:3,vida:100},CAV={},CFASE=['obra','espera','pronto','vai','cerco'],EMPURRA=[[-.72,-2.9],[.72,-2.9],[-1.8,-1],[1.8,-1],[-1.8,.9],[1.8,.9]];
const lugarCavalo=(f,r)=>r.dono===f&&!r.camp&&ADJ[r.i].has(PORTAO);
function novoCavalo(r,f){const P=pertoPortao(17),n=NOC[r.i];let m=null,bd=1e9;
 for(let i=-14;i<=14;i++)for(let j=-14;j<=14;j++){const x=r.x+i,z=r.z+j;if(regiaoEm(x,z)!==r.i||noDe(x,z)!==n||altura(x,z)<.3||r.slot.some(o=>Math.hypot(o.x-x,o.z-z)<5.4))continue;let borda=false;for(let k=0;k<8;k++)if(regiaoEm(x+Math.sin(k*.785)*3.4,z+Math.cos(k*.785)*3.4)!==r.i)borda=true;
  let ok=true;emVolta(x,z,(o,R)=>{if(Math.hypot(x-o.x,z-o.z)<R+2.2)ok=false;});const d=Math.hypot(x-r.x,z-r.z)+Math.hypot(x-P.x,z-P.z)*.25+(ok?0:30)+(borda?20:0);if(d<bd){bd=d;m={x,z};}}
 m=m||{x:r.x,z:r.z};const face=Math.atan2(P.x-m.x,P.z-m.z),pos=[[1.9,.3],[-1.9,.3],[1.8,-1.5]].map(([a,b])=>{const x=m.x+Math.cos(face)*a+Math.sin(face)*b,z=m.z-Math.sin(face)*a+Math.cos(face)*b;return[x,z,Math.atan2(m.x-x,m.z-z)];});
 return CAV[f]={cav:true,t:'cavalo',r,f,x:m.x,z:m.z,slot:{x:m.x,z:m.z},face,pos,prog:0,etapa:1,fase:'obra',pronto:false,gente:[],hp:CAVALO.vida,estado:0,tr:[]};}
const pagarCavalo=f=>{if(!pode(CAVALO.custo,f))return false;pagar(CAVALO.custo,f);return true;};
function fazerCavalo(r,f){let c=CAV[f];if(c){if(c.r!==r||c.fase!=='espera'||!pagarCavalo(f))return false;c.etapa++;c.prog=0;c.fase='obra';}
 else{if(!lugarCavalo(f,r)||!pagarCavalo(f))return false;c=novoCavalo(r,f);cada(()=>{if(f!==S.jog)log(F[f].n+' ergue um cavalo de madeira em '+r.nome+'.'+(DUELO?' Tome a terra para queimá-lo!':''),'t',{r:r.i,ico:'troia'});});}
 verCavalo(c);chamarObreiro(c,f);campanha(r,c.etapa);return true;}
function etapaCavalo(c){for(const u of naObra(c))largarObra(u,true);painelSujo=true;const fim=c.etapa>=CAVALO.etapas;c.fase=fim?'pronto':'espera';c.pronto=fim;verCavalo(c);
 if(humano(c.f))para(c.f,()=>{log(fim?'O cavalo está pronto! Escolha quem vai empurrar e leve-o até os portões de Troia.':'Cavalo de Troia: etapa '+c.etapa+' de '+CAVALO.etapas+' pronta.','g',{r:c.r.i,ico:'troia'});if(fim){banner('O cavalo de madeira está pronto');SOM.tocar('feito',{vol:.6});}});}
function porNoCavalo(c,raio=1e9){if(c.fase!=='pronto'&&c.fase!=='vai'||c.gente.length>=CAVALO.cabe)return false;const u=exercito(c.f).filter(u=>!u.emLuta&&!batedor(u)&&!(u.job&&u.job.kind==='obra')&&Math.hypot(u.x-c.x,u.z-c.z)<raio).sort((a,b)=>heroi(a)-heroi(b)||Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z))[0];if(!u)return false;
 u.mira=null;u.defende=u.marcha=false;u.tocha=u.noPosto=u.naCav=false;u.vaiT=0;u.job={kind:'cavalo',c};SELE.delete(u);c.gente.push(u);return true;}
function sairCavalo(c,u){c.gente.splice(c.gente.indexOf(u),1);u.job=null;u.naCav=false;u.solto=true;u.posto={x:u.x,z:u.z,dir:u.face};}
const lugarEmpurra=(c,k)=>{const[a,b]=EMPURRA[k%EMPURRA.length],s=Math.sin(c.face),o=Math.cos(c.face);return[c.x+o*a+s*b,c.z-s*a+o*b];};
// Vai para o seu lugar no cavalo e acompanha a passada dele. Com inimigo por perto devolve false: larga e luta como qualquer guerreiro.
function empurrar(u,dt){const c=u.job.c;if(!c||CAV[c.f]!==c){u.job=null;u.naCav=false;return false;}const[x,z]=lugarEmpurra(c,c.gente.indexOf(u));u.posto={x,z,dir:c.face};
 if(c.estado===1){u.naCav=false;return false;}u.emLuta=false;u.foco=null;
 const d=Math.hypot(u.x-x,u.z-z);if(u.naCav&&d<1.6){u.x=x;u.z=z;u.mov=c.anda;u.vx=u.vz=0;girar(u,c.face,dt,6);}
 else{u.naCav=false;if(mover(u,x,z,dt,u.vel*1.1)||d<.9){u.naCav=true;u.mov=false;}}return true;}
const cavaloPode=c=>c.fase==='pronto'&&c.gente.length>=CAVALO.min;
// Troia manda gente contra o cavalo, saindo do portão da cidade.
function sairContra(c,n,txt){for(let k=0;k<n;k++){const q=pertoPortao(12.6+(k/4|0)*1.3),o=(k%4-1.5)*1.3,u=unidade('troiano',q.x-Math.sin(ANGP)*o,q.z+Math.cos(ANGP)*o,{});u.casa=-1;u.caca=c.f;u.vel=2.9;u.posto={x:u.x,z:u.z};}
 cada(()=>{if(c.f===S.jog){log(n+' troianos '+txt,'t',{r:PORTAO,ico:'troia'});banner('Troia ataca o cavalo!');SOM.tocar('troianos',{vol:.5,dur:3.5});}});}
function cacar(u,dt){const c=CAV[u.caca];if(!c||c.fase!=='vai'&&c.fase!=='cerco'){u.caca=null;u.raid={r:PORTAO,fase:'volta',t:0,n:1,lug:0};return;}
 const a=u.id*2.4,x=c.x+Math.sin(a)*2.3,z=c.z+Math.cos(a)*2.3,d=Math.hypot(u.x-c.x,u.z-c.z);if(d>2.9){mover(u,x,z,dt);return;}
 u.mov=false;girar(u,Math.atan2(c.x-u.x,c.z-u.z),dt,10);if(u.atkT<0&&u.cd<=0){u.atkT=0;u.hit=false;u.alvo=null;}}
function levarCavalo(c){if(!cavaloPode(c))return false;const P=pertoPortao(13.6),G=REG[PORTAO];c.fase='vai';c.tv=0;c.rota=[];let x=c.x,z=c.z;
 for(const q of[seco({x:G.x,z:G.z}),P]){c.rota.push(...(caminho(x,z,q.x,q.z,null)||[]).slice(1).map(p=>({x:p.x,z:p.z})),{x:q.x,z:q.z});x=q.x;z=q.z;}
 // Desvia das rochas e das construções, com folga para o corpo dele.
 for(let v=0;v<4;v++)c.rota.forEach((q,k)=>{if(k===c.rota.length-1)return;emVolta(q.x,q.z,(o,R)=>{const dx=q.x-o.x,dz=q.z-o.z,d=Math.hypot(dx,dz)||.01;if(d<R+2){const nx=o.x+dx/d*(R+2),nz=o.z+dz/d*(R+2);if(!agua(nx,nz)){q.x=nx;q.z=nz;}}});});
 for(let v=0;v<2;v++)for(let k=1;k<c.rota.length-1;k++){const a=c.rota[k-1],b=c.rota[k],d=c.rota[k+1],m={x:(a.x+2*b.x+d.x)/4,z:(a.z+2*b.z+d.z)/4};let ok=!agua(m.x,m.z);emVolta(m.x,m.z,(o,R)=>{if(Math.hypot(m.x-o.x,m.z-o.z)<R+1.7)ok=false;});if(ok){b.x=m.x;b.z=m.z;}}
 verCavalo(c);c.total=0;let a=c;for(const q of c.rota){c.total+=Math.hypot(q.x-a.x,q.z-a.z);a=q;}c.resta=c.total;painelSujo=true;
 cada(()=>{const teu=c.f===S.jog;log(teu?'O cavalo parte para os portões de Troia. Proteja-o no caminho!':F[c.f].n+' leva um cavalo de madeira para os portões de Troia.'+(DUELO?' Quebre-o antes que chegue!':''),teu?'g':'t',{r:PORTAO,ico:'troia'});if(teu)banner('Leve o cavalo até os portões');else if(DUELO){banner('O cavalo do rival partiu!');SOM.tocar('corneta',{vol:.35,dur:2.5});}SOM.tocar('tambores-longe',{vol:.5,dur:6});});
 sairContra(c,2+Math.floor(terrasTroia()*.15),'saem de Troia para quebrar o cavalo.');return true;}
function perderCavalo(c,porque){for(const u of c.gente.slice())if(!u.morto)sairCavalo(c,u);for(const u of naObra(c))largarObra(u,true);tirarCavalo(c);SOM.tocar('quebra',{x:c.x,z:c.z,vol:.6,dur:1.5});for(let i=0;i<14;i++){VIDA.particula('fumaca',c.x+rnd()*3-1.5,piso(c.x,c.z)+1+rnd()*2,c.z+rnd()*3-1.5);VIDA.particula('faisca',c.x,piso(c.x,c.z)+2,c.z);}
 cada(()=>{const teu=c.f===S.jog;log(teu?porque:'O cavalo de '+F[c.f].n+' se perdeu.',teu?'t':'g',{r:c.r.i,ico:'troia'});if(teu)banner('Você perdeu o cavalo');});painelSujo=true;}
function tirarCavalo(c){if(c.g){scene.remove(c.g);c.g.traverse(o=>{if(o.geometry&&!Object.values(Gb).includes(o.geometry))o.geometry.dispose();});c.g=null;}if(CAV[c.f]===c)CAV[c.f]=null;}
const relogio=s=>{s=Math.max(0,Math.ceil(s));return(s/60|0)+':'+String(s%60).padStart(2,'0');};
// Chegou: quem empurrava fica de guarda e a contagem começa.
function deixarCavalo(c){c.fase='cerco';c.anda=false;c.estado=0;c.total=c.resta=2*DUR;c.ondas=[1.5*DUR,.75*DUR];c.hp=Math.max(c.hp,CAVALO.vida*.5);for(const u of c.gente.slice())sairCavalo(c,u);painelSujo=true;
 cada(()=>{const teu=c.f===S.jog;log(teu?'O cavalo está nos portões. Segure as Portas Ceias por duas estações para vencer!':F[c.f].n+' deixou o cavalo nos portões e vence em duas estações.'+(DUELO?' Ataque as Portas Ceias para parar a contagem!':''),teu?'g':'t',{r:PORTAO,ico:'troia'});banner(teu?'Segure os portões por duas estações':'O cavalo de '+F[c.f].n+' chegou aos portões');SOM.tocar(teu?'feito':'corneta',{vol:teu?.6:.4});});}
// 0: contando; 1: há inimigo na zona; 2: as Portas Ceias ainda são do inimigo.
function cercoEstado(c){for(const e of U)if(!e.morto&&soldado(e)&&!batedor(e)&&hostis(e.f,c.f)&&(regiaoEm(e.x,e.z)===PORTAO||Math.hypot(e.x-c.x,e.z-c.z)<7))return 1;const d=REG[PORTAO].dono;return d&&hostis(d,c.f)?2:0;}
function cercoAnda(c,dt){const antes=c.estado;if((c.te=(c.te||0)-dt)<0){c.te=.25;c.estado=cercoEstado(c);}
 if(antes!==c.estado){painelSujo=true;if(c.estado===1&&S.tEst+S.est*DUR+S.ano*4*DUR>(c.avisoZ||0)){c.avisoZ=S.tEst+S.est*DUR+S.ano*4*DUR+12;if(humano(c.f))para(c.f,()=>{log('As Portas Ceias estão sob ataque: a contagem parou. Expulse os inimigos!','t',{r:PORTAO,ico:'troia'});SOM.aviso('atacados');});}}
 if(c.estado)return;c.resta-=dt;if(c.ondas.length&&c.resta<c.ondas[0]){c.ondas.shift();sairContra(c,3+Math.floor(terrasTroia()*.25),'saem dos portões para quebrar o cavalo.');}
 if(c.resta<=0&&!S.fim){c.resta=0;F[c.f].gloria+=50;if(DUELO)vencer(c.f,'cavalo');else fim(true,c.f);}}
function cavaloAnda(c,dt,uma){c.gente=c.gente.filter(u=>!u.morto);
 if(c.fase!=='vai'&&c.fase!=='cerco'){if(c.r.dono!==c.f){perderCavalo(c,'Você perdeu '+c.r.nome+', e o cavalo foi queimado.');return;}c.estado=U.some(e=>!e.morto&&soldado(e)&&hostis(e.f,c.f)&&!batedor(e)&&Math.hypot(e.x-c.x,e.z-c.z)<8)?1:0;if(c.fase==='obra')uma(c,c.f);return;}
 // Inimigos junto dele, sem luta, quebram a madeira.
 let perto=false,bate=0;for(const e of U){if(e.morto||!soldado(e)||batedor(e)||!hostis(e.f,c.f))continue;const d=Math.hypot(e.x-c.x,e.z-c.z);if(d<5||d<8&&e.emLuta)perto=true;if(d<3.4&&!e.emLuta)bate++;}
 if(bate){c.hp-=bate*1.6*dt;if((c.tb=(c.tb||0)-dt)<0){c.tb=.8;SOM.tocar('quebra',{x:c.x,z:c.z,vol:.3,dur:.6,int:.5});VIDA.golpe(c.x+rnd()*2-1,c.z+rnd()*2-1,false);if(!c.avisou){c.avisou=true;if(humano(c.f))para(c.f,()=>{log('Estão quebrando o cavalo! Mande tropas até ele.','t',{r:Math.max(0,regiaoEm(c.x,c.z)),ico:'troia'});SOM.aviso('atacados');});}}
  if(c.hp<=0){perderCavalo(c,'Os troianos quebraram o cavalo.');return;}}else if(!perto)c.avisou=false;
 if(c.fase==='cerco'){cercoAnda(c,dt);return;}
 // Quem cai é substituído por quem estiver por perto.
 if(!perto&&c.gente.length<CAVALO.min&&(c.tr2=(c.tr2||0)-dt)<0){c.tr2=.5;if(porNoCavalo(c,14))painelSujo=true;}
 const n=c.gente.filter(u=>u.naCav).length,antes=c.estado;c.estado=perto?1:n<CAVALO.min?2:0;if(antes!==c.estado)painelSujo=true;c.anda=!c.estado;if(!c.anda)return;
 const q=c.rota[0],dx=q.x-c.x,dz=q.z-c.z,d=Math.hypot(dx,dz),v=(.75+.12*n)*dt;c.rod=(c.rod||0)+v;c.resta-=v;
 if(d>.05){const g=((Math.atan2(dx,dz)-c.face+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;c.face+=clamp(g,-.9*dt,.9*dt);}
 if(d<=v){c.x=q.x;c.z=q.z;c.rota.shift();}else{c.x+=dx/d*v;c.z+=dz/d*v;}
 if((c.tv-=dt)<0){c.tv=1.3;SOM.tocar('caixa',{x:c.x,z:c.z,vol:.18,dur:.7,int:.5});VIDA.particula('poeira',c.x,piso(c.x,c.z)+.2,c.z);}
 if(!c.reforco&&regiaoEm(c.x,c.z)===PORTAO){c.reforco=true;sairContra(c,2+Math.floor(terrasTroia()*.25),'correm dos portões contra o cavalo.');}
 if(!c.rota.length)deixarCavalo(c);}
// Peça provisória, de tábuas: primeiro o carro e as pernas, depois o corpo, por fim o pescoço e a cabeça.
function pecasCavalo(cor){const L=[],T=[0xb57c43,0xa9713a,0x9a6233],D=0x5a321e,CO=0xd9c08a,b=(...a)=>L.push([Gb.box,...a]),y=(...a)=>L.push([Gb.cyl,...a]);
 for(let i=0;i<8;i++)b(T[i%3],0,.72,-1.75+i*.5,0,0,0,1.9,.16,.46);for(const x of[-.8,.8])b(D,x,.56,0,0,0,0,.18,.22,4);for(const z of[-1.3,1.3])y(D,0,.45,z,0,0,Math.PI/2,.14,2.3,.14);
 for(const z of[-1.05,1.05])for(const x of[-.52,.52]){b(D,x,.95,z,0,0,0,.42,.3,.5);b(T[(x>0)+(z>0)],x,1.75,z+(z>0?.05:-.08),z>0?-.05:.1,0,0,.34,1.5,.4);y(CO,x,1.3,z,0,0,0,.44,.07,.48);}
 for(let k=0;k<14;k++){const a=(k+.5)/14*Math.PI*2;b(T[k%3],Math.sin(a)*.78,3+Math.cos(a)*.74,-.05+(k%2)*.08,0,0,-a,.37,.12,3);}
 L.push([Gb.sph,T[1],0,3,1.4,0,0,0,1.5,1.42,.9],[Gb.sph,T[2],0,3,-1.5,0,0,0,1.5,1.42,.9]);for(const z of[-.95,.05,1])y(D,0,3,z,Math.PI/2,0,0,1.72,.1,1.64);
 b(D,.82,2.85,-.45,0,0,0,.12,.95,.8);b(0xc79a68,.86,2.85,-.45,0,0,0,.1,.8,.64);
 for(let k=0;k<6;k++){const q=k/5;b(T[k%3],0,3.35+q*1.75,1.35+q*.85,.42,0,0,.82-q*.26,.42,1.15-q*.4);b(cor,0,3.72+q*1.72,.82+q*.87,.42,0,0,.16,.42,.3);}
 b(T[0],0,5.25,2.5,.5,0,0,.56,.62,1.05);b(T[1],0,4.95,3.02,.62,0,0,.44,.46,.75);b(D,0,4.78,3.32,.62,0,0,.46,.4,.16);for(const x of[-.2,.2]){L.push([Gb.cone,T[2],x,5.75,2.2,-.2,0,0,.2,.45,.2],[Gb.sph,0xf3e8cf,x*1.45,5.36,2.55,0,0,0,.1,.16,.2]);}
 y(OURO,0,5.05,2.85,1.1,0,0,.62,.08,.66);b(cor,0,2.9,-1.98,-.35,0,0,.2,1.5,.22);return L;}
function verCavalo(c){const L=c.L||(c.L=pecasCavalo(F[c.f].cor)),k=c.fase==='obra'?(c.etapa-1+c.prog)/3:c.fase==='espera'?c.etapa/3:1,n=Math.max(4,Math.floor(L.length*k));
 if(c.g&&c.g.userData.n===n)return;if(c.g){scene.remove(c.g);c.g.traverse(o=>{if(o.geometry&&!Object.values(Gb).includes(o.geometry))o.geometry.dispose();});}
 const g=c.g=new THREE.Group();g.userData.n=n;const m=new THREE.Mesh(mesclar(L.slice(0,n)),MATV);m.castShadow=!LEVE;m.receiveShadow=true;g.add(m);
 const rd=mesclar([[Gb.cyl,0x7a4526,0,0,0,0,0,Math.PI/2,.9,.2,.9],[Gb.cyl,0x5a321e,0,0,0,0,0,Math.PI/2,.28,.28,.28],[Gb.box,0x5a321e,0,0,0,0,0,0,.24,.84,.12],[Gb.box,0x5a321e,0,0,0,0,0,0,.24,.12,.84]]);g.userData.rd=[];for(const z of[-1.3,1.3])for(const x of[-1.12,1.12]){const r=new THREE.Mesh(rd,MATV);r.position.set(x,.45,z);r.castShadow=!LEVE;g.add(r);g.userData.rd.push(r);}
 // Madeira empilhada enquanto a obra não acaba.
 if(k<1){const q=[];for(let i=0;i<5;i++)q.push([Gb.box,[0xb57c43,0xa9713a][i%2],-2.9,.1+i*.17,-.4,0,(i%2)*.14,0,.5,.14,2.3]);g.add(new THREE.Mesh(mesclar(q),MATV));}
 scene.add(g);}
function cavalosQuadro(){for(const f in CAV){const c=CAV[f];if(!c||!c.g)continue;const y=piso(c.x,c.z);c.g.position.set(c.x,y,c.z);c.g.rotation.y=c.face;const q=regiaoEm(c.x,c.z);c.g.visible=f===S.jog||q<0||REG[q].explorado;if(c.fase==='cerco')c.g.rotation.z=0;if(c.fase==='vai'){c.g.rotation.z=Math.sin((c.rod||0)*2.2)*.018;for(const r of c.g.userData.rd)r.rotation.x=(c.rod||0)/.45;}}contagem();}
// A contagem da vitória, no alto da tela, para todos os jogadores.
let contTxt='';const CERCO_T=['','parada: Portas Ceias sob ataque','parada: domine as Portas Ceias'];
function contagem(){let c=null;for(const f in CAV)if(CAV[f]&&CAV[f].fase==='cerco'&&(!c||CAV[f].resta<c.resta))c=CAV[f];const el=$('#contagem');if(!c||S.fim){if(contTxt){contTxt='';el.hidden=true;}return;}
 const teu=c.f===S.jog,tx=(teu?'Vitória em ':F[c.f].n+' vence em ')+relogio(c.resta)+'|'+(CERCO_T[c.estado]||'segure os portões')+'|'+teu;if(tx===contTxt)return;contTxt=tx;el.hidden=false;el.className=(c.estado?'parada':'')+(teu?'':' rival');
 const k=1-c.resta/c.total;el.innerHTML='<strong>'+tx.split('|')[0]+'</strong><div>'+[0,1].map(i=>'<i><b style="width:'+Math.round(clamp(k*2-i,0,1)*100)+'%"></b></i>').join('')+'</div><small>'+(c.estado?'Contagem '+CERCO_T[c.estado]:teu?'Defenda o cavalo por duas estações':'Ataque as Portas Ceias para parar a contagem')+'</small>';}
// O bloco do cavalo no painel da terra.
function blocoCavalo(r){const f=S.jog,c=CAV[f];if(c&&c.r!==r&&!(c.fase==='cerco'&&r.i===PORTAO)||!c&&!lugarCavalo(f,r))return'';const bt=(a,ok,n,m,tit,cl)=>'<button '+(cl?'class="'+cl+'" ':'')+'data-a="'+a+'" '+(ok?'':'disabled')+' title="'+tit+'">'+n+'<small>'+m+'</small></button>';let d='';
 if(!c)d='<small>É ele que vence a guerra: construa em 3 etapas, leve-o até os portões e segure o lugar por duas estações. Os troianos vão atacar a obra.</small><div class="pe">'+bt('cavalo',pode(CAVALO.custo),'Começar o cavalo',precoV(CAVALO.custo),'Etapa 1 de 3: o carro e as pernas')+'</div>';
 else if(c.fase==='obra'){const n=naObra(c).length;d='<div class="prog"><i style="width:'+((c.etapa-1+c.prog)/3*100|0)+'%"></i></div><div class="pe">'+'<button class="sec" data-a="obmais" data-s="-3" '+(n<3?'':'disabled')+' title="Clique para mandar mais um guerreiro (até três)">Etapa '+c.etapa+' de 3: '+(c.prog*100|0)+'%<small>'+(n?n+(n===1?' guerreiro':' guerreiros'):'parada: mande um')+'</small></button></div>';}
 else if(c.fase==='espera')d='<div class="prog"><i style="width:'+(c.etapa/3*100|0)+'%"></i></div><div class="pe">'+bt('cavalo',pode(CAVALO.custo),'Etapa '+(c.etapa+1)+' de 3',precoV(CAVALO.custo),c.etapa===1?'O corpo do cavalo':'O pescoço e a cabeça')+'</div>';
 else if(c.fase==='cerco')d='<div class="prog" title="Duas estações"><i style="width:'+Math.round((1-c.resta/c.total)*100)+'%"></i></div><small>O cavalo está nos portões. '+['Vitória em '+relogio(c.resta)+'.','Contagem parada: afaste os inimigos das Portas Ceias.','Contagem parada: domine as Portas Ceias.'][c.estado]+' Vida do cavalo: '+Math.ceil(c.hp)+'%.</small>';
 else{const n=c.gente.length,vai=c.fase==='vai';d=(vai?'<div class="prog" title="Caminho até os portões"><i style="width:'+Math.round((1-c.resta/c.total)*100)+'%"></i></div><small>'+['A caminho dos portões.','Parado: afaste os inimigos.','Parado: faltam guerreiros para empurrar.'][c.estado]+' Vida do cavalo: '+Math.ceil(c.hp)+'%.</small>':'')+'<div class="guarn ald"><span>Empurram o cavalo</span><button class="sec" data-a="cavmenos" '+(n?'':'disabled')+' aria-label="Tirar um guerreiro">−</button><b>'+n+'/'+CAVALO.cabe+'</b><button data-a="cavmais" '+(n<CAVALO.cabe&&exercito(f).length?'':'disabled')+' aria-label="Pôr um guerreiro" title="Quanto mais gente, mais rápido ele anda">+</button></div>'+(vai?'':'<div class="pe">'+bt('cavvai',cavaloPode(c),'Levar a Troia',n<CAVALO.min?'precisa de pelo menos '+CAVALO.min:'proteja-o no caminho','Seus guerreiros empurram o cavalo até os portões')+'</div>');}
 return'<div class="det cavt"><strong>Cavalo de Troia</strong>'+d+'</div>';}
// ---------- Pontes: 80 de madeira, obra longa. Prontas, servem a qualquer um; qualquer guerreiro pode pôr fogo nelas.
const abrirPonte=()=>{TRAV.length=VAUS.length;for(const p of PONTES)if(p&&p.pronto)TRAV.push(Object.assign({},p.s,{ponte:p}));marcarTrav();};
const ponteEm=r=>{const s=SITIO[r.i];return s?PONTES.find(p=>p&&p.s===s)||null:null;};
function fazerPonte(r,f){const s=SITIO[r.i];if(!s||r.dono!==f||ponteEm(r)||!pode(PONTE.custo,f))return false;pagar(PONTE.custo,f);const p=novaPonte(r,f);chamarObreiro(p,f);return true;}
function novaPonte(r,f){const s=SITIO[r.i],p=PONTES[r.i]={ponte:true,t:'ponte',r,f,s,slot:{x:s.x,z:s.z},prog:0,pronto:false,fogo:0,tr:[]};verPonte(p);return p;}
function tirarPonte(p){if(p.g){scene.remove(p.g);p.g.traverse(o=>{if(o.geometry)o.geometry.dispose();});p.g=null;}if(p.chamas){scene.remove(p.chamas);p.chamas=null;}PONTES[PONTES.indexOf(p)]=null;abrirPonte();}
function cairPonte(p){for(const u of U)if(!u.morto&&agua(u.x,u.z)===false&&WAT[fino(u.x,u.z)]&&Math.hypot(u.x-p.s.x,u.z-p.s.z)<p.s.larg/2+1){const e=enxuto(u.x,u.z);u.x=e.x;u.z=e.z;}
 tirarPonte(p);SOM.tocar('quebra',{x:p.s.x,z:p.s.z,vol:.5,dur:1.5});cada(()=>{if(p.r.explorado)log('A ponte de '+p.r.nome+' queimou e caiu no rio.','t',{r:p.r.i});});painelSujo=true;}
// A ponte cresce tábua a tábua: primeiro as estacas, depois o piso, por fim o corrimão.
function verPonte(p){const N=20,n=p.pronto?N+1:Math.floor(p.prog*N);if(p.g&&p.g.userData.n===n)return;if(p.g){scene.remove(p.g);p.g.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
 const c=p.s,dx=c.b.x-c.a.x,dz=c.b.z-c.a.z,l=Math.hypot(dx,dz),ry=-Math.atan2(dz,dx),px=-dz/l,pz=dx/l,pc=[],g=p.g=new THREE.Group();g.userData.n=n;
 const em=(k,o,y)=>[c.a.x+dx*k+px*o,altPonte(c,c.a.x+dx*k,c.a.z+dz*k)+y,c.a.z+dz*k+pz*o],T=Math.round(l/.42);
 for(const k of[.2,.5,.8])for(const o of[-1.25,1.25]){const[x,y,z]=em(k,o,-1.05);pc.push([Gb.cyl,0x4a2c1c,x,y,z,0,0,0,.26,2.5,.26]);}
 for(const k of[0,1])for(const o of[-1.3,1.3]){const[x,y,z]=em(k,o,.35);pc.push([Gb.box,0xc79a68,x,y-.4,z,0,ry,0,.75,1.1,.6]);}
 for(let i=0;i<=T;i++){if(i/T>n/N*1.15)break;const k=i/T,[x,y,z]=em(k,0,-.07),in_=Math.atan2(em(Math.min(1,k+.02),0,0)[1]-em(Math.max(0,k-.02),0,0)[1],l*.04);pc.push([Gb.box,[0xa9713a,0x9a6233,0xb57c43][i%3],x,y,z,0,ry,in_,.38,.12,2.7+hash(i,c.x)*.25]);}
 if(n>=N*.8)for(const o of[-1.25,1.25]){let a=null;for(let i=0;i<=6;i++){const q=em(i/6,o,.55);pc.push([Gb.cyl,0x5a321e,q[0],q[1]-.2,q[2],0,0,0,.13,.95,.13]);if(a){const L=Math.hypot(q[0]-a[0],q[1]-a[1],q[2]-a[2]);pc.push([Gb.box,0x7a4526,(q[0]+a[0])/2,(q[1]+a[1])/2+.2,(q[2]+a[2])/2,0,ry,Math.atan2(q[1]-a[1],Math.hypot(q[0]-a[0],q[2]-a[2])),L,.09,.1]);}a=q;}}
 // Madeira empilhada na margem enquanto a obra não acaba.
 if(!p.pronto)for(let i=0;i<4;i++)pc.push([Gb.box,0xb57c43,c.a.x+px*2.6,chao(c.a.x+px*2.6,c.a.z+pz*2.6)+.12+i*.16,c.a.z+pz*2.6,0,ry+(i%2)*.15,0,2.2,.13,.5]);
 const m=new THREE.Mesh(mesclar(pc),MATV);m.castShadow=!LEVE;m.receiveShadow=true;g.add(m);scene.add(g);}
function pontesQuadro(now){for(const p of PONTES){if(!p)continue;if(p.g)p.g.visible=p.r.explorado||p.f===S.jog;if(!(p.fogo>0)){continue;}
  if(!p.chamas){p.chamas=new THREE.Group();for(let i=0;i<9;i++)for(let k=0;k<3;k++){const m=new THREE.Mesh(GCH,MCH[k]),q=(i+.5)/9,x=lerp(p.s.a.x,p.s.b.x,q),z=lerp(p.s.a.z,p.s.b.z,q);m.position.set(x+(hash(i,3)-.5)*1.6,altPonte(p.s,x,z),z+(hash(3,i)-.5)*1.6+k*.2);m.userData={i,k};p.chamas.add(m);}scene.add(p.chamas);}
  for(const m of p.chamas.children){const{i,k}=m.userData,q=(1-k*.27)*(.5+.6*p.fogo);m.visible=i/9<=p.fogo*1.6;m.scale.set(q,q*(1.7+.5*Math.sin(now/75+i*2+k)),q);}
  if(now-(p.fumo||0)>140){p.fumo=now;const q=Math.random(),x=lerp(p.s.a.x,p.s.b.x,q),z=lerp(p.s.a.z,p.s.b.z,q);VIDA.particula('fumaca',x,altPonte(p.s,x,z)+1.2,z);}}}
// ---------- Estoque: cada construção que produz também guarda. Cheio, o que sobra se perde.
const GUARDA={rei:{comida:150,madeira:120,bronze:100},pesca:{comida:50},fazenda:{comida:50},lenha:{madeira:50},mina:{bronze:40}};
function limites(f){const l={comida:0,madeira:0,bronze:0};for(const r of REG)if(r.dono===f)for(const b of r.ed)if(b.pronto&&GUARDA[b.t])for(const k in GUARDA[b.t])l[k]+=GUARDA[b.t][k];return l;}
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
  {const m=namargem(cx,cz,x,z);x=m.x;z=m.z;}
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
  for(let k=0;k<5;k++)unidade('aqueu',c.rei.x+2.6+rnd()*2,c.rei.z+2.8+rnd()*2,{f});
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
let objetivoHTML='',objetivoTT='',objetivoT=0;
function objetivo(){
 const p=$('#goal-p');if(!S.jog){p.innerHTML=objetivoHTML='';return;}
 let tt='Leve o cavalo a Troia',ops=[];
 const c=J(),g=donos().length,ex=exercito(S.jog).length,camp=REG[c.camp].nome;
 let t;
 if(S.fim){tt=DUELO?'O duelo acabou':'Fim da demonstração';t='';}
 else if(CAV[S.jog]&&CAV[S.jog].fase==='cerco'){tt='Segure os portões';t='Proteja o cavalo por duas estações. Com inimigo nas Portas Ceias, a contagem para.';}
 else if(g<2){tt='Ocupe uma terra vizinha';t='Clique nela e em Ocupar.';ops=[['comida','Lagoa ou campo'],['madeira','Bosque'],['bronze','Colina']];}
 else if(!REG.some(r=>r.dono===S.jog&&r.ed.some(b=>b.t==='pesca'||b.t==='fazenda'))){tt='Produza comida';t='Clique na sua terra e construa.';ops=[['pesca','Pescaria na lagoa'],['fazenda','Fazenda no campo']];}
 else if(!REG.some(r=>r.dono===S.jog&&r.ed.some(b=>b.t==='lenha'))){tt='Produza madeira';t='Ocupe o bosque e construa Lenhadores.';ops=[['lenha','Lenhadores'],['madeira','Madeira']];}
 else if(!DUELO&&!GREGOS.some(f=>f!==S.jog&&F[f].acordo)){tt='Comercie com um rei';t='Clique num rei do placar e faça um acordo.';ops=[[c.fartura,'Você tem '+NOMES[c.fartura]],[c.falta,'Falta '+NOMES[c.falta]]];}
 else if(!temQuartel()){tt='Treine hoplitas';t='Construa um Quartel e pague com bronze.';ops=[['quartel','Quartel'],['bronze','Bronze'],['pop','Hoplita']];}
 else if(CAV[S.jog]||REG.some(r=>lugarCavalo(S.jog,r))){const c=CAV[S.jog],q=(c?c.r:REG.find(r=>lugarCavalo(S.jog,r))).nome,g=REG[PORTAO].dono==='t'?' Vença os guardas das Portas Ceias para abrir o caminho.':'';t=!c?'Clique em '+q+' e construa o cavalo de Troia.'+g:c.fase==='pronto'?'Clique em '+q+', escolha quem empurra e leve o cavalo até os portões.'+g:c.fase==='vai'?'Proteja o cavalo até os portões. Se ele parar, afaste os inimigos.':'Termine o cavalo em '+q+' e defenda essa terra.'+g;}
 else t='Para vencer, tome uma terra encostada nas Portas Ceias, construa nela o cavalo de Troia, leve-o até os portões e segure o lugar por duas estações. As '+terrasTroia()+' terras de Troia dão +'+Math.round(apoioPortao()*100)+'% de defesa aos guardas do portão.';
 if(DUELO&&temQuartel()&&!S.fim)tt='Vença '+F[DUELO.ele].n,t=(tregua()?'Arme-se: a trégua acaba no ano 2. ':'')+'Vença '+F[DUELO.ele].n+': tome o acampamento de '+HER[F[DUELO.ele].heroi].n+' ou leve o cavalo até os portões de Troia e segure o lugar por duas estações. No fim do ano 10, vence quem tiver mais glória (você '+Math.floor(c.gloria)+', rival '+Math.floor(F[DUELO.ele].gloria)+').';
 const pd=REG.find(r=>r.dono===S.jog&&r.toma);if(pd&&!S.fim)ops=[],tt='Defenda '+pd.nome+'!',t='Ponha o mouse sobre ela e aperte E para mandar tropas.';
 if(!S.fim&&!DUELO&&g>=1&&!livresPerto().length&&REG.some(r=>!r.dono&&r.i!==ILION))ops=[],tt='Você está cercado',t='Não há terra livre na sua divisa. Saídas: faça aliança com um rei vizinho (as terras dele viram passagem para você), tome terras de Troia com o exército, ou explore além das terras dos outros.';
 const h='<h2>'+tt+'</h2>'+(ops.length?'<div class="ops">'+ops.map(([k,n])=>'<div>'+ICO[k]+n+'</div>').join('')+'</div>':'')+(t?'<p>'+t+'</p>':'')+'<div class="anos">'+Array.from({length:10},(_,i)=>'<i'+(i<S.ano?' class="on"':'')+'></i>').join('')+'<span>Ano '+Math.min(10,S.ano)+' de 10</span></div>';
 if(h!==objetivoHTML)p.innerHTML=objetivoHTML=h;
 // Objetivo novo abre sozinho por uns segundos; depois fica só o título.
 if(tt!==objetivoTT){objetivoTT=tt;const g=$('#goal');g.classList.add('novo');clearTimeout(objetivoT);objetivoT=setTimeout(()=>g.classList.remove('novo'),9000);}
}
let painelSujo=true,painelHTML='';
const relTxt=v=>v<=-50?'Hostil':v<-15?'Frio':v<25?'Neutro':v<60?'Amigo':'Leal';
const estTxt=c=>DUELO?(tregua()?'Trégua até o ano 2':'Em guerra'):c.estado==='guerra'?'Em guerra':c.estado==='alianca'?'Aliado':c.acordo?'Comércio':'Paz';
function painelRei(f){
 const c=F[f],h=f==='t'?{n:'Príamo'}:HER[c.heroi],jg=J(),h2=[];
 h2.push('<div class="rei-top">'+'<img src="assets/ceramica/'+(h.av?'rosto-'+h.av:'povo-t')+'.webp" alt="">'+'<div><h2>'+h.n+'</h2><div class="kind">'+(f==='t'?'Rei de Troia':'Rei de '+c.n)+'</div></div></div>');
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
// ---------- Menu de uma terra sua: os lugares em quadrinhos, o que cabe em cada um, gente e ações. Cabe inteiro na tela.
const FOTO={rei:'tenda-rei',tenda:'tenda',quartel:'quartel',torre:'torre',pesca:'pescaria',fazenda:'fazenda',lenha:'lenhadores',mina:'mina',altar:'altar'};
const fotoEd=t=>'<img src="assets/construcoes/fotos/'+FOTO[t]+'.webp" alt="">';
// O preço; em vermelho o que falta.
const precoV=(c,f)=>Object.entries(c).map(([k,v])=>{const f0=v-Math.floor(J()[k]);return'<span class="cu'+(f0>0?' falta" title="Faltam '+f0:'')+'">'+ICO[k]+(f0>0?'faltam '+f0:v)+'</span>';}).join(' ');
const volta=t=>Object.entries(ED[t].custo||{}).map(([k,v])=>[k,Math.floor(v/2)]).filter(x=>x[1]>0);
let LUG={r:-1,k:0,dem:false};
const blocoObra=(n,k)=>'<div class="guarn ald"><span>Guerreiros</span><button class="sec" data-a="obmenos" data-s="'+k+'" '+(n?'':'disabled')+' aria-label="Tirar um guerreiro da obra" title="Tirar um da obra">−</button><b>'+n+'/3</b><button data-a="obmais" data-s="'+k+'" '+(n<3&&exercito(S.jog).length>n?'':'disabled')+' aria-label="Pôr um guerreiro na obra" title="Mais guerreiros, obra mais rápida">+</button></div>';
function botaoPonte(r){const s=SITIO[r.i];if(!s)return'';const p=ponteEm(r);
 if(!p)return r.dono===S.jog?'<button class="sec" data-a="ponte" '+(pode(PONTE.custo)?'':'disabled')+' title="Atravessa o rio aqui. Serve a todos, até ao inimigo, e pode ser queimada. A obra é longa: mande mais guerreiros.">Ponte<small>'+precoV(PONTE.custo)+'</small></button>':'';
 if(!p.pronto){const n=naObra(p).length;return r.dono===S.jog&&p.f===S.jog?'<button class="sec" data-a="obmais" data-s="-1" '+(n<3?'':'disabled')+' title="Clique para mandar mais um guerreiro (até três)">Ponte '+(p.prog*100|0)+'%<small>'+(n?n+(n===1?' guerreiro':' guerreiros'):'parada: mande um')+'</small></button>':'';}
 const c=S.confPonte&&S.confPonte.r===r.i&&performance.now()-S.confPonte.t<5000;return p.fogo>0?'<button class="sec" disabled>Ponte<small>em chamas</small></button>':naObra(p).some(u=>u.f===S.jog)?'<button class="sec" disabled>Ponte<small>vão pôr fogo</small></button>':'<button class="'+(c?'perigo':'sec')+'" data-a="queimaponte" title="Um guerreiro põe fogo na ponte. Ninguém mais passa por ela.">'+(c?'Queimar mesmo?':'Queimar ponte')+'<small>'+(c?'não dá para desfazer':'fecha a passagem')+'</small></button>';}
function menuTerra(r){
 if(LUG.r!==r.i){const v=r.slot.findIndex(s=>!s.b);LUG={r:r.i,k:v<0?0:v,dem:false};}
 const jg=J(),h=[],n=guarnicao(r.i).length,tot=exercito(S.jog).length,fixo=r.camp&&jg.exReg===r.i&&r.i===jg.camp,liv=ociosos().length,s=r.slot[LUG.k],b=s&&s.b;if(!b||b.t==='rei')LUG.dem=false;
 h.push('<h2 title="'+r.desc+'">'+r.nome+'</h2><div class="kind">'+TIPO[r.tipo].n+(!r.camp&&PRODUZ[r.tipo]?', dá '+PRODUZ[r.tipo]:'')+'</div>');
 h.push('<div class="mt2"><div class="guarda" title="Guerreiros nesta terra">'+ICO.pop+'<button class="sec" data-a="tira" '+(n&&!fixo?'':'disabled')+' aria-label="Tirar um guerreiro" title="Tirar um (tecla C)">−</button><b>'+n+'</b><button class="sec" data-a="poe" '+(n<tot?'':'disabled')+' aria-label="Pôr um guerreiro" title="Pôr um (tecla E)">+</button><button class="sec" data-a="poetodos" '+(n<tot?'':'disabled')+' title="Trazer todo o exército">Todos</button></div><div class="livres" title="Aldeões sem trabalho no seu povo">'+ICO.tenda+'<span><b>'+liv+'</b> '+(liv===1?'livre':'livres')+'</span></div></div>');
 h.push('<div class="lugs">'+r.slot.map((x,k)=>{const q=x.b,vg=q?vagasDe(q):0;return'<button class="lug'+(q?q.fogo>0?' fogo':'':' vazio')+'" data-a="lugar" data-s="'+k+'" aria-pressed="'+(k===LUG.k)+'" aria-label="'+(q?ED[q.t].n:'Lugar vazio')+'" title="'+(q?ED[q.t].n:'Lugar vazio: clique para construir')+'">'+(q?fotoEd(q.t)+(vg?'<span'+(q.tr.length?'':' class="z"')+'>'+q.tr.length+'/'+vg+'</span>':'')+(q.pronto?'':'<i style="width:'+(q.prog*100|0)+'%"></i>'):'+')+'</button>';}).join('')+'</div>');
 let d='';
 if(b&&LUG.dem){const v=volta(b.t);d='<strong>Demolir '+(b.t==='tenda'?'estas tendas':b.t==='lenha'?'os lenhadores':(/^(quartel|altar)$/.test(b.t)?'o ':'a ')+ED[b.t].n.toLowerCase())+'?</strong><small>Não dá para desfazer.'+(v.length?' Você recebe de volta '+v.map(([k,x])=>x+' de '+NOMES[k]).join(' e ')+'.':'')+'</small><div class="conf"><button class="perigo" data-a="demolir" data-s="'+LUG.k+'">Demolir</button><button class="sec" data-a="ficar">Cancelar</button></div>';}
 else if(b){const e=ED[b.t],vg=vagasDe(b),x=b.tr.length,nO=b.pronto?0:naObra(b).length,st=!b.pronto?(nO?'Construindo: '+(b.prog*100|0)+'%':'Obra parada: falta um guerreiro.'):b.fogo>0?'Em chamas! Expulse os invasores.':e.prod?(x?RENDE[x]===1?e.desc:'Rende '+String(RENDE[x]).replace('.',',')+' vezes.':'Parada, sem ninguém.'):e.desc;
  d='<div class="cab"><strong>'+(b.t==='rei'?'Tenda de '+HER[jg.heroi].n:e.n)+'</strong>'+(b.t==='rei'?'':'<button class="sec dem" data-a="pedirdem" '+(b.fogo>0?'disabled':'')+'>Demolir</button>')+'</div><small>'+st+'</small>'+(vg?blocoAld(x,vg,LUG.k):'')+(b.pronto?'':blocoObra(nO,LUG.k));}
 else if(s){const ops=edsDe(r).filter(t=>(t!=='quartel'||!temQuartel())&&(t!=='torre'||!r.ed.some(q=>q.t==='torre')));
  d='<strong>O que construir aqui?</strong><div class="ops'+(ops.length>3?' q4':'')+'">'+ops.map(t=>'<button data-a="construir" data-t="'+t+'" data-s="'+LUG.k+'" '+(pode(ED[t].custo)?'':'disabled')+' title="'+ED[t].desc+'">'+fotoEd(t)+'<b>'+(t==='torre'?'Torre':t==='mina'?'Mina':ED[t].n)+'</b>'+precoV(ED[t].custo)+'</button>').join('')+'</div>';}
 h.push('<div class="det">'+d+'</div>');
 if(r.camp){const cheio=pop()+jg.filaAq>=cap(),q=quartelPronto(S.jog),p=precoHop(S.jog),tr=vivos(u=>u.f===S.jog&&u.job&&u.job.kind==='treinar'),esp=jg.filaAq&&pop()>=cap();
  const rec=(a,m,foto,nome,ok,sub,fila,prog,tit)=>'<div class="rec"><button data-a="'+a+'" '+(ok?'':'disabled')+' title="'+tit+'"><span class="foto"><img src="assets/manual/'+foto+'.webp" alt=""></span><b>'+nome+'</b>'+sub+(fila?'<i style="width:'+prog+'%"></i>':'')+'</button>'+(fila?'<button class="nf" data-a="'+m+'" title="Tirar um da fila e receber de volta" aria-label="'+fila+' na fila. Tirar um">'+fila+'</button>':'')+'</div>';
  h.push('<div class="recs">'+rec('recrutar','desrecrutar','gente-aldeao','Aldeão',jg.comida>=AQ_CUSTO&&!cheio,cheio?'<small>'+(esp?'espera tendas':'faltam tendas')+'</small>':precoV({comida:AQ_CUSTO}),jg.filaAq,jg.tAq/AQ_T*100|0,'Um a cada '+AQ_T+' segundos. Clique de novo para pôr mais na fila.')
   +rec('treinar','destreinar','gente-hoplita','Hoplita',!!q&&jg.bronze>=p,q?jg.filaHop&&!liv?'<small>espera aldeão</small>':precoV({bronze:p}):'<small>faça o Quartel</small>',jg.filaHop,tr.length?60:5,'Um aldeão livre vira hoplita. O próximo custa '+proxPreco(p)+'.')+'</div>');}
 const ac=[];if(vagasZona(r)||r.camp)ac.push('<button class="'+(r.abrigo?'':'sec')+'" data-a="abrigo" title="'+(r.camp?'Os aldeões livres se escondem nas tendas':'Os aldeões desta terra largam tudo e se escondem')+'">'+(r.abrigo?'Voltar ao trabalho':'Recolher')+'<small>'+(r.abrigo?'estão nas tendas':'aldeões às tendas')+'</small></button>');
 if(r.obBarr){const n=naObra(r.obBarr).length;ac.push('<button class="sec" data-a="obmais" data-s="-2" '+(n<3?'':'disabled')+' title="Clique para mandar mais um guerreiro (até três)">Barricada '+(r.obBarr.prog*100|0)+'%<small>'+(n?n+(n===1?' guerreiro':' guerreiros'):'parada: mande um')+'</small></button>');}
 else if(!r.barr)ac.push('<button class="sec" data-a="barricada" '+(pode(BARR.custo)?'':'disabled')+' title="Seus guerreiros erguem estacas em toda a volta. O inimigo para na divisa até abrir uma brecha, e se fere um pouco.">Barricada<small>'+precoV(BARR.custo)+'</small></button>');
 {const p=botaoPonte(r);if(p)ac.push(p);}
 h.push(blocoCavalo(r));
 if(ac.length)h.push('<div class="pe">'+ac.join('')+'</div>');
 return h.join('');}
// Demolir: devolve metade do que custou e solta quem trabalhava ali.
function demolir(r,k){const s=r.slot[k],b=s&&s.b;if(!b||b.t==='rei'||b.fogo>0||r.dono!==S.jog)return;const f=S.jog;
 if(b.t==='quartel'){while(destreinar(f));for(const u of U)if(!u.morto&&u.f===f&&u.job&&u.job.kind==='treinar'){F[f].bronze+=custoHop(hopsPagos(f));u.job=null;}}
 while(b.tr.length)tirarAldeao(b);for(const u of U)if(u.dentro===b)u.dentro=null;for(const u of naObra(b))largarObra(u,true);for(const[c,v]of volta(b.t))F[f][c]+=v;
 apagar(b);scene.remove(b.g);r.ed.splice(r.ed.indexOf(b),1);s.b=null;for(let i=0;i<5;i++)VIDA.golpe(s.x+(Math.random()-.5)*3,s.z+(Math.random()-.5)*3,false);SOM.tocar('quebra',{vol:.4,dur:1.5});log(ED[b.t].n+' de '+r.nome+': demolição feita.','o');}
$('#panel').addEventListener('contextmenu',e=>{const b=e.target.closest('.rec');if(!b)return;e.preventDefault();const q=b.querySelector('.nf');if(q)q.click();});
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
  if(r.batedor)h.push('<div class="state">Seus guerreiros estão explorando.</div>');
  else{const q=viz&&quemExplora(r);h.push('<div class="acts"><button data-a="explorar" '+(q?'':'disabled')+'>Explorar<small>'+(!viz?'fica longe do que você conhece':q?'vai '+nomeU(q)+', o mais perto':'nenhum guerreiro livre')+'</small></button></div>');}
 }else if(r.i===ILION){
  h.push('<div class="state">As muralhas de Ílion não caem pela força. Um presente as abre: tome uma terra encostada nas Portas Ceias, construa nela o cavalo de Troia e leve-o até os portões.</div>');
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
  else{const c=custoOcupar(),viz=adjDe(r.i),ok=viz&&alcanca(r.i);h.push('<div class="state">Terra livre.</div><div class="acts"><button data-a="ocupar" '+(ok&&J().comida>=c?'':'disabled')+'>Ocupar<small>'+(ok?c+' de comida':viz?'o rio separa: faça uma ponte ou ache uma passagem rasa':'precisa fazer divisa com uma terra sua ou de um aliado')+'</small></button>'+'</div>');}
 }else{
  h.length=0;h.push(menuTerra(r));
 }
 if(r.explorado&&r.i!==ILION){const T=r.toma,bl=(T?'<div class="state">'+(r.dono===S.jog?'<b>Você está perdendo esta terra.</b> ':'')+(T.f===S.jog?'Seu exército toma a terra':F[T.f].n+' toma a terra')+(T.parado?' (parado pela luta)':'')+'<div class="prog"><i style="width:'+(T.p*100|0)+'%;background:'+hexc(T.f)+'"></i></div></div>':'')+(r.barr?'<div class="state">Barricada'+(r.barrAtk?' <b>sendo derrubada'+(r.barrAtk!==S.jog?' por '+F[r.barrAtk].n:'')+'</b>':'')+'<div class="prog"><i style="width:'+(r.barr.hp/BARR.hp*100|0)+'%;background:#a8783e"></i></div></div>':'')+(r.dono===S.jog?'':blocoTropa(r)+(p=>p?'<div class="pe" style="margin-bottom:9px">'+p+'</div>':'')(botaoPonte(r)));h.splice(r.dono===S.jog?1:r.explorado?2:1,0,bl);}
 html=h.join('');}}
 html='<button type="button" class="fechar" data-a="fechar" aria-label="Fechar" title="Fechar (Esc)">✕</button>'+html;
 if(html!==painelHTML){painelHTML=html;el.innerHTML=html;}
}
function fecharPainel(){S.sel=-1;S.rei=null;recolor();painelSujo=true;painel();hudReis();}
addEventListener('keydown',e=>{if(e.key==='Escape'&&!S.cena){if(SELE.size||INSP)largarTropa();else fecharPainel();}});
function treinar(f){if(!quartelPronto(f))return false;const p=precoHop(f);if(F[f].bronze<p)return false;F[f].bronze-=p;F[f].filaHop++;return true;}
function ocupar(r,f){const c=custoOcupar(f);if(F[f].comida<c||r.ocupar>=0||r.dono)return false;F[f].comida-=c;r.ocupar=0;r.ocupante=f;return true;}
// Preço de uma terra: caro de propósito, mais caro com construções e se o dono tem poucas terras.
function precoTerra(r){const d=F[r.dono],n=REG.filter(q=>q.dono===r.dono).length;return Math.round((55+r.ed.length*15)*(n<=3?1.3:1)*(d.rel>=40?.85:1)/5)*5;}
function amizade(f,v){const c=F[f];c.rel=clamp(c.rel+v,-100,100);painelSujo=true;}
$('#panel').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;SOM.tocar('clique');acaoPainel(b.dataset,REG[S.sel]);
});
function acaoPainel(d0,r){const a=d0.a,f=d0.f,c=f&&F[f],jg=J();
 if(a==='lugar'||a==='pedirdem'||a==='ficar'){if(a==='lugar')LUG.k=+d0.s;LUG.dem=a==='pedirdem';painelSujo=true;painel();return;}
 if(a==='demolir')LUG.dem=false;
 if(a==='queimaponte'&&!DEST){const c0=S.confPonte;if(!(c0&&c0.r===r.i&&performance.now()-c0.t<5000)){S.confPonte={r:r.i,t:performance.now()};painelSujo=true;painel();setTimeout(()=>{painelSujo=true;painel();},5100);return;}S.confPonte=null;}
 if(NET==='c'&&['cavalo','cavmais','cavmenos','cavvai','obmais','obmenos','ponte','queimaponte','explorar','ocupar','construir','treinar','recrutar','desrecrutar','destreinar','barricada','aldmais','aldmenos','abrigo','demolir'].includes(a)){mandar({c:'pn',a,r:r.i,t:d0.t,s:+d0.s});return;}
 if(a==='fechar'){fecharPainel();return;}
 if(a==='demolir')demolir(r,+d0.s);
 if(a==='explorar'){const u=quemExplora(r);if(u)explorarCom([u],r.i);}
 else if(a==='ocupar'){if(ocupar(r,S.jog))for(const g of GREGOS)if(g!==S.jog&&adjDe(r.i,g)){amizade(g,-4);}}
 else if(a==='poe')colocar(r.i,1);else if(a==='tira')retirar(r.i,1);else if(a==='poetodos')colocar(r.i,999);
 else if(a==='mover')ordemExercito(r.i);
 else if(a==='comprar'){const d=F[f],p=precoTerra(r),k=d.falta;if(jg[k]<p||d.rel<0||r.camp)return;jg[k]-=p;d[k]+=p;r.dono=S.jog;r.explorado=true;amizade(f,-3);
  SOM.tocar('caixa',{vol:.55,dur:2});setTimeout(()=>SOM.tocar('acampamento',{vol:.3,dur:2.5}),500);
  log(HER[d.heroi].n+' vende '+r.nome+' por '+p+' de '+NOMES[k]+'.','g');banner(r.nome+' é sua');recolor();}
 else if(a==='construir'){const t=d0.t,s=r.slot[+d0.s];if(!pode(ED[t].custo)||s.b)return;pagar(ED[t].custo);{const b=construir(r,s,t,false);if(!chamarObreiro(b,S.jog))log('Sem guerreiro livre para a obra em '+r.nome+'.','t',{r:r.i});}}
 else if(a==='obmais'||a==='obmenos'){const b=+d0.s===-3?(c=>c&&c.r===r&&c.fase==='obra'?c:null)(CAV[S.jog]):+d0.s===-2?r.obBarr:+d0.s<0?ponteEm(r):r.slot[+d0.s]&&r.slot[+d0.s].b;if(!b||b.pronto||r.dono!==S.jog)return;if(a==='obmais')chamarObreiro(b,S.jog);else{const g=naObra(b);if(g.length)largarObra(g[g.length-1],true);}}
 else if(a==='ponte'){if(fazerPonte(r,S.jog)){SOM.tocar('caixa',{vol:.45,dur:1.5});log('Seus guerreiros começam uma ponte em '+r.nome+'.','g',{r:r.i});}}
 else if(a==='queimaponte'){const p=ponteEm(r);if(!p||!p.pronto||p.fogo>0||naObra(p).some(u=>u.f===S.jog))return;const u=chamarObreiro(p,S.jog);if(u){u.job.queima=true;log(nomeU(u)+' vai pôr fogo na ponte de '+r.nome+'.','o',{r:r.i});}else log('Nenhum guerreiro livre.','t');}
 else if(a==='cavalo'){if(fazerCavalo(r,S.jog)){SOM.tocar('caixa',{vol:.45,dur:1.5});const n=naObra(CAV[S.jog]).length;log(n?'Seus guerreiros trabalham no cavalo de Troia em '+r.nome+'.':'Sem guerreiro livre para o cavalo em '+r.nome+'.',n?'g':'t',{r:r.i,ico:'troia'});}}
 else if(a==='cavmais'||a==='cavmenos'||a==='cavvai'){const c=CAV[S.jog];if(!c||c.r!==r||c.fase!=='pronto'&&c.fase!=='vai'||a==='cavvai'&&c.fase!=='pronto')return;if(a==='cavmais'){if(!porNoCavalo(c))log('Nenhum guerreiro livre para empurrar o cavalo.','t');}else if(a==='cavmenos'){if(c.gente.length)sairCavalo(c,c.gente[c.gente.length-1]);}else levarCavalo(c);hudTropa();}
 else if(a==='abrigo'){if(r.dono!==S.jog)return;r.abrigo=!r.abrigo;}
 else if(a==='aldmais'||a==='aldmenos'){if(r.dono!==S.jog)return;const b=+d0.s>=0?r.slot[+d0.s]&&r.slot[+d0.s].b:null;if(+d0.s>=0&&!b)return;(a==='aldmais'?maisAldeao:menosAldeao)(r,b);}
 else if(a==='treinar'){if(treinar(S.jog))SOM.tocar('escudo',{vol:.45});}
 else if(a==='recrutar'){if(recrutar(S.jog))SOM.tocar('acampamento',{vol:.25,dur:1.5});}
 else if(a==='desrecrutar')desrecrutar(S.jog);
 else if(a==='destreinar')destreinar(S.jog);
 else if(a==='barricada'){if(erguerBarricada(r,S.jog)){SOM.tocar('caixa',{vol:.45,dur:1.5});log(naObra(r.obBarr).length?'Seus guerreiros começam uma barricada em '+r.nome+'.':'Sem guerreiro livre para a barricada em '+r.nome+'.',naObra(r.obBarr).length?'g':'t',{r:r.i});}}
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
 if(!REG[ri].explorado){if(!vizinhaVista(ri))banner('Explore antes uma terra mais perto');else if(NET==='c')mandar({c:'pn',a:'explorar',r:ri});else explorarCom(exercito(S.jog),ri);return;}if(!alcanca(ri)){avisoFrente(ri);return;}
 {const ex=exercito(S.jog);if(ex.length)SOM.voz(porta(ex),REG[ri].dono&&hostis(S.jog,REG[ri].dono)?'atacar':'mover');}
 if(NET==='c'){mandar({c:'ex',r:ri});return;}
 for(const u of exercito(S.jog)){u.solto=u.defende=u.marcha=false;u.mira=null;}
 posicionarExercito(S.jog,ri,false);SOM.passos();log('O exército marcha para '+REG[ri].nome+'.','g');aliadosJuntos(ri);
}
document.querySelectorAll('#speed button').forEach(b=>b.addEventListener('click',()=>velocidade(+b.dataset.v)));
function velocidade(v){if(DUELO)v=1;S.vel=v;document.querySelectorAll('#speed button').forEach(x=>x.classList.toggle('on',+x.dataset.v===v));}
{const b=$('#graf');if(b){b.setAttribute('aria-label',LEVE?'Gráficos: leves':'Gráficos: bonitos');b.classList.toggle('on',!LEVE);b.title=LEVE?'Modo leve, para PC sem placa de vídeo. Clique para o modo bonito (sombras e relevo).':'Modo bonito. Clique para o modo leve, se o jogo estiver travando.';
 b.addEventListener('click',()=>{if(S.jogando&&!DUELO&&!confirm('Trocar os gráficos recarrega a página e a partida recomeça. Trocar?'))return;if(DUELO&&S.jogando){alert('No duelo, troque os gráficos antes de começar a partida.');return;}
  try{localStorage.setItem(GRAF_KEY,LEVE?'bonito':'leve');}catch(e){}location.reload();});}}
$('#atena').addEventListener('click',()=>pedirAtena());
function pedirAtena(){if(NET==='c'){mandar({c:'at'});return;}const jg=J();if(jg.gloria<40||S.atena>0)return;jg.gloria-=40;S.atena=DUR;SOM.tocar('deus-atena',{vol:.6});banner('Atena luta ao seu lado');log('Bênção de Atena: seu exército fere 50% mais por uma estação.','o');}

// Lista dos reis à esquerda.
const REIS=$('#reis');
// Placar: todos os reis em ordem de glória, você incluído; Troia fica por último, sem pontos.
let LIDER=null;
function montarReis(){LIDER=null;
 REIS.innerHTML='<button type="button" id="placar"><span>Glória</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4l8 8-8 8z"/></svg></button>'+[...GREGOS,'t'].map(f=>{const c=F[f],h=f==='t'?{n:'Príamo',av:null}:HER[c.heroi],eu=f===S.jog;
  return '<button type="button" class="rei'+(eu?' eu':'')+'" data-f="'+f+'"'+(eu?' title="Ir ao seu acampamento"':'')+' style="--c:#'+c.cor.toString(16).padStart(6,'0')+'">'+'<img src="assets/ceramica/povo-'+f+'.webp" alt="">'+'<span class="nm"><b>'+c.n+'</b><small>'+(eu?'você':h.n)+'</small></span>'+(f==='t'?'':'<span class="gl">'+ICO.gloria+'<b></b></span>')+'<span class="st"></span>'+(f==='t'?'':'<i class="bg"></i>')+'</button>';}).join('');placar(placarAberto());
}
// Placar minimizado: só emblema e glória. A escolha fica guardada neste navegador.
function placar(aberto){REIS.classList.toggle('aberto',aberto);const b=$('#placar'),t=aberto?'Minimizar o placar':'Abrir o placar';b.title=t;b.setAttribute('aria-label',t);b.setAttribute('aria-expanded',aberto);}
const placarAberto=()=>{try{return localStorage.getItem('ilia-placar-v1')==='aberto';}catch(e){return false;}};
REIS.addEventListener('click',e=>{if(e.target.closest('#placar')){const a=!REIS.classList.contains('aberto');placar(a);try{localStorage.setItem('ilia-placar-v1',a?'aberto':'min');}catch(e){}return;}
 const b=e.target.closest('.rei');if(!b)return;const f=b.dataset.f;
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
  if(f==='t'){st.textContent='Em guerra · '+terrasTroia()+' terras';st.className='st guerra';b.title=c.n+': '+st.textContent;continue;}
  b.querySelector('.gl b').textContent=g(f);b.querySelector('.gl').title=g(f)+' de glória';b.querySelector('.bg').style.width=g(f)/max*100+'%';
  const n=donos(f).length,terras=n+(n===1?' terra':' terras');
  if(f===S.jog){const p=1+GREGOS.filter(q=>g(q)>g(f)).length;st.textContent=(g(ord[0])?p+'º lugar · ':'')+terras;st.className='st';continue;}
  if(DUELO){st.textContent=estTxt(c)+(tregua()?'':' · '+terras);st.className='st '+(tregua()?'':'guerra');continue;}
  st.textContent=estTxt(c)+' · '+relTxt(c.rel);st.className='st '+(c.estado==='guerra'?'guerra':c.estado==='alianca'?'alianca':c.rel<-15?'frio':c.rel>=25?'amigo':'');b.title=c.n+': '+st.textContent;}
}

// ---------- Controle das tropas: escolher guerreiros, dar ordens, ver vida, ataque e defesa.
// Os números na tela são dez vezes os internos, para não mostrar casas decimais.
let INSP=null,caixaSel=null,alvoMouse=null;
const N10=v=>Math.max(1,Math.round(v*10)),nomeU=u=>HER[u.tipo]?HER[u.tipo].n:u.tipo==='heitor'?'Heitor':u.tipo==='troiano'?'Troiano':u.nome||'Hoplita';
const sele=()=>{for(const u of SELE)if(u.morto)SELE.delete(u);return[...SELE];};
const TELA=document.createElement('canvas');TELA.id='barras';$('#labels').before(TELA);const tcx=TELA.getContext('2d');
const _t=new THREE.Vector3();
function naTela(u,h){_t.set(u.x,piso(u.x,u.z)+(h||0),u.z).project(camera);return _t.z>1?null:{x:(_t.x+1)/2*innerWidth,y:(1-_t.y)/2*innerHeight};}
// Guerreiro embaixo do ponteiro (mede na tela, com folga para ser fácil de acertar).
function tropaEm(px,py){let best=null,bd=1e9;for(const u of U){if(u.morto||!soldado(u)||!u.fig.root.visible)continue;const a=naTela(u,0),b=naTela(u,2.1);if(!a||!b)continue;
 const alt=Math.max(16,a.y-b.y),cy=(a.y+b.y)/2,dx=Math.abs(px-a.x)/(alt*.36),dy=Math.abs(py-cy)/(alt*.6);if(dx>1||dy>1)continue;const d=dx*dx+dy*dy-(meu(u)?.15:0);if(d<bd){bd=d;best=u;}}return best;}
const porta=l=>{l=[...l].filter(u=>!u.morto);const h=l.find(heroi),g=l.filter(u=>!heroi(u));return h&&(SOM.temVoz(h)||!g.length)?h:g[(Math.random()*g.length)|0];};
function escolherTropa(l,junta){const antes=SELE.size;if(!junta)SELE.clear();INSP=null;for(const u of l)if(!u.morto&&meu(u)&&soldado(u)&&!noCavalo(u))SELE.add(u);
 if(SELE.size&&SELE.size!==antes||SELE.size&&!junta)SOM.voz(porta(SELE),'escolher');
 if(S.sel>=0||S.rei)fecharPainel();hudTropa();}
// Tecla T: passa de um guerreiro ao outro; a câmera só anda se ele estiver fora da tela.
function proximaTropa(d){const l=exercito(S.jog);if(!l.length)return;const s=sele(),i=s.length===1?l.indexOf(s[0]):-1,u=l[i<0?(d<0?l.length-1:0):(i+d+l.length)%l.length];escolherTropa([u]);const p=naTela(u,1);if(!p||p.x<110||p.x>innerWidth-60||p.y<90||p.y>innerHeight-110){cam.tx=u.x;cam.tz=u.z;}}
function largarTropa(){SELE.clear();INSP=null;hudTropa();}
// Inimigo perto do ponteiro, com folga bem maior: é nele que o botão direito manda atacar.
function inimigoEm(px,py){let best=null,bd=1e9;for(const u of U){if(u.morto||!soldado(u)||!hostis(S.jog,u.f)||!u.fig.root.visible)continue;const a=naTela(u,0),b=naTela(u,2.1);if(!a||!b)continue;
 const alt=Math.max(20,a.y-b.y),dx=Math.abs(px-a.x)/(alt*.62+6),dy=Math.abs(py-(a.y+b.y)/2)/(alt*.75+6);if(dx>1||dy>1)continue;const d=dx*dx+dy*dy;if(d<bd){bd=d;best=u;}}return best;}
// Marca no chão onde a ordem foi dada.
const anelG=new THREE.RingGeometry(.62,.74,32).rotateX(-Math.PI/2),ANEIS=[],MARCAS=[];
function anel(i){if(!ANEIS[i]){const m=new THREE.Mesh(anelG,new THREE.MeshBasicMaterial({color:0xf0d9a0,transparent:true,opacity:.85,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));m.renderOrder=2;scene.add(m);ANEIS[i]=m;}return ANEIS[i];}
function marcar(x,z,cor){if(DEST)return;MARCAS.push({x,z,cor,t:0});}
function aliadosJuntos(ri){if(REG[ri].dono==='t')for(const f of GREGOS)if(F[f].estado==='alianca'&&!F[f].recolhido&&exercito(f).length){posicionarExercito(f,ri,false);log(F[f].n+' marcha junto.','g');}}
function ordemPonto(x,z){const l=sele();if(!l.length)return;const ri=regiaoEm(x,z);SOM.voz(porta(l),ri>=0&&REG[ri].dono&&hostis(S.jog,REG[ri].dono)?'atacar':'mover');
 if(ri<0)return;if(ri===ILION){banner('As muralhas não caem pela força');return;}if(!REG[ri].explorado){if(!vizinhaVista(ri)){banner('Explore antes uma terra mais perto');return;}if(NET!=='c'){explorarCom(l,ri);return;}}else if(!alcanca(ri,null,x,z)){avisoFrente(ri);return;}
 if(NET==='c'){mandar({c:'pt',x:+x.toFixed(2),z:+z.toFixed(2),u:l.map(u=>u.id)});marcar(x,z,0xf0d9a0);return;}
 let mx=0,mz=0;for(const u of l){mx+=u.x/l.length;mz+=u.z/l.length;cortarGolpe(u);u.solto=true;u.mira=null;u.marcha=true;u.foco=null;}
 const d=Math.hypot(x-mx,z-mz);formar(l,x,z,d>1.5?Math.atan2(x-mx,z-mz):l[0].face,ri);SOM.passos();marcar(x,z,0xf0d9a0);
 if(l.length===exercito(S.jog).length)aliadosJuntos(ri);}
function ordemAlvo(e){const l=sele();if(!l.length)return;{const ri=regiaoEm(e.x,e.z);if(ri>=0&&!alcanca(ri,null,e.x,e.z)){avisoFrente(ri);return;}}SOM.voz(porta(l),'atacar');if(NET==='c'){mandar({c:'al',e:e.id,u:l.map(u=>u.id)});marcar(e.x,e.z,0xd9604a);return;}for(const u of l){if(u.mira!==e&&u.alvo!==e)cortarGolpe(u);u.solto=true;u.mira=u.foco=e;u.marcha=false;u.defende=false;u.ritmo=0;}SOM.passos();marcar(e.x,e.z,0xd9604a);hudTropa();}
function comandoTropa(c){
 if(c==='todos'){escolherTropa(exercito(S.jog));return;}
 const l=sele();if(!l.length)return;if(NET==='c'){mandar({c:'cm',q:c,u:l.map(u=>u.id)});return;}
 if(c==='livre')for(const u of l){u.defende=false;u.marcha=false;}
 else if(c==='defender')for(const u of l){u.defende=true;u.mira=null;u.marcha=false;u.solto=true;u.posto={x:u.x,z:u.z,dir:u.face};}
 else if(c==='recuar'){const r=REG[J().camp],pl=PALI.find(p=>p.x===r.x&&p.z===r.z),x=pl?lerp(r.x,pl.ix,.62):r.x,z=pl?lerp(r.z,pl.iz,.62):r.z;for(const u of l){cortarGolpe(u);u.solto=true;u.mira=null;u.defende=false;u.marcha=true;}formar(l,x,z,pl?Math.atan2(pl.gx-r.x,pl.gz-r.z):0,J().camp);SOM.passos();}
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
 let n=0;const por=(x,z,c,e,o)=>{const m=anel(n++);m.visible=true;m.position.set(x,piso(x,z)+.09,z);m.scale.setScalar(e);m.material.color.setHex(c);m.material.opacity=o;};
 for(const u of sele()){const c=u.defende?0x9fc0d8:0xffd24a,e=u.fig.esc?u.fig.esc*.85:1;por(u.x,u.z,c,e,1);por(u.x,u.z,c,e*1.16,.95);}
 {const c=S.escudo>0?CORP.ajax:S.ordem>0?CORP.chefe:0;if(c&&cam.d<70)for(const u of exercito(S.jog))por(u.x,u.z,c,(u.fig.esc?u.fig.esc*.62:.75),.45+.25*Math.sin(performance.now()/160));}
 if(INSP){if(INSP.morto)INSP=null;else por(INSP.x,INSP.z,hostis(S.jog,INSP.f)?0xd9604a:0xb9c4c9,1.1,.9);}
 if(alvoMouse&&!alvoMouse.morto&&!SELE.has(alvoMouse)&&alvoMouse!==INSP)por(alvoMouse.x,alvoMouse.z,meu(alvoMouse)?0xf0d9a0:hostis(S.jog,alvoMouse.f)?0xd9604a:0xb9c4c9,hostis(S.jog,alvoMouse.f)&&SELE.size?1.35:1,hostis(S.jog,alvoMouse.f)&&SELE.size?.95:.45);
 const miras=new Set(sele().map(u=>u.mira).filter(m=>m&&!m.morto&&m!==INSP));for(const m of miras){const q=.5+.5*Math.sin(performance.now()/130);por(m.x,m.z,0xe8472f,1.3+q*.25,.95);por(m.x,m.z,0xe8472f,.75,.8);}
 for(let i=MARCAS.length-1;i>=0;i--){const m=MARCAS[i];m.t+=raw*1.6;if(m.t>=1){MARCAS.splice(i,1);continue;}por(m.x,m.z,m.cor,1.7-m.t,1-m.t);}
 for(let i=n;i<ANEIS.length;i++)ANEIS[i].visible=false;
 // Barra de vida: em quem luta, está ferido ou foi escolhido.
 if(cam.d<80)for(const u of U){if(u.morto||!soldado(u)||!u.fig.root.visible)continue;const es=SELE.has(u)||u===INSP||u===alvoMouse;if(!es&&!u.emLuta&&u.hp>=u.max-.01)continue;
  const p=naTela(u,u.fig.esc?u.fig.esc*2.05:2.3);if(!p||p.x<-40||p.x>innerWidth+40||p.y<-20||p.y>innerHeight+20)continue;
  const L=Math.round(clamp(1150/cam.d,14,40)*(heroi(u)||u.tipo==='heitor'?1.35:1)),A=cam.d<40?5:4,x=Math.round(p.x-L/2),y=Math.round(p.y-A);
  tcx.fillStyle=es?'#f0d9a0':'#17110ccc';tcx.fillRect(x-1,y-1,L+2,A+2);tcx.fillStyle='#2b221a';tcx.fillRect(x,y,L,A);tcx.fillStyle=corVida(u);tcx.fillRect(x,y,Math.max(1,L*clamp(u.hp/u.max,0,1)),A);
  if(u.defende){tcx.fillStyle='#9fc0d8';tcx.beginPath();tcx.arc(x-6,y+A/2,3.2,0,7);tcx.fill();}}
 // Cavalo em marcha: a vida dele e, quando para, o motivo.
 for(const f in CAV){const c=CAV[f];if(!c||c.fase!=='vai'&&c.fase!=='cerco'||!c.g||!c.g.visible)continue;const p=naTela(c,7.2);if(!p)continue;p.y=Math.max(p.y,c.fase==='cerco'?262:140);const L=110,k=Math.max(0,c.hp/CAVALO.vida),tx=(c.fase==='cerco'?[relogio(c.resta),'Contagem parada: inimigos','Domine as Portas Ceias']:['Rumo aos portões','Parado: inimigos perto','Parado: faltam guerreiros'])[c.estado];tcx.fillStyle='#17110ce6';tcx.fillRect(p.x-L/2-3,p.y-11,L+6,14);tcx.fillStyle=k>.4?hexc(f):'#c8452f';tcx.fillRect(p.x-L/2,p.y-8,L*k,8);tcx.textAlign='center';tcx.font='700 13px "DM Sans",sans-serif';tcx.lineWidth=3;tcx.strokeStyle='#140d08';tcx.fillStyle=c.estado?'#ffb39a':'#f0d9a0';tcx.strokeText(tx,p.x,p.y-17);tcx.fillText(tx,p.x,p.y-17);}
 // Um só escolhido: o nome e uma seta em cima dele, para não se perder no meio do grupo.
 if(SELE.size===1&&cam.d<95){const u=[...SELE][0],p=!u.morto&&naTela(u,u.fig.esc?u.fig.esc*2.05:2.3);if(p){const y=p.y-9;tcx.fillStyle='#ffd24a';tcx.strokeStyle='#140d08';tcx.lineWidth=3;tcx.lineJoin='round';tcx.beginPath();tcx.moveTo(p.x-7,y-9);tcx.lineTo(p.x+7,y-9);tcx.lineTo(p.x,y);tcx.closePath();tcx.stroke();tcx.fill();tcx.font='700 14px "DM Sans",sans-serif';tcx.textAlign='center';tcx.strokeText(nomeU(u),p.x,y-14);tcx.fillText(nomeU(u),p.x,y-14);}}
 // Linha vermelha de quem ataca até o alvo escolhido, e a marca de espadas em cima dele.
 {tcx.strokeStyle='#e8472fb0';tcx.lineWidth=1.6;tcx.setLineDash([5,5]);for(const u of sele()){if(!u.mira||u.mira.morto||Math.hypot(u.x-u.mira.x,u.z-u.mira.z)<2.6)continue;const a=naTela(u,.6),b=naTela(u.mira,.6);if(a&&b){tcx.beginPath();tcx.moveTo(a.x,a.y);tcx.lineTo(b.x,b.y);tcx.stroke();}}tcx.setLineDash([]);
  for(const m of miras){const p=naTela(m,3);if(p)espadas(p.x,p.y-12,9);}}
 tcx.textAlign='center';tcx.font='600 13px "DM Sans",sans-serif';tcx.lineWidth=3;tcx.lineJoin='round';
 for(let i=DANOS.length-1;i>=0;i--){const d=DANOS[i];d.t+=raw/.9;if(d.t>=1){DANOS.splice(i,1);continue;}const p=naTela(d,2.2);if(!p)continue;if(d.txt){tcx.font='700 20px "DM Sans",sans-serif';tcx.strokeStyle='#140d08';tcx.fillStyle='#f0d9a0';tcx.globalAlpha=Math.min(1,(1-d.t)*2);tcx.strokeText(d.txt,p.x,p.y+26-d.t*22);tcx.fillText(d.txt,p.x,p.y+26-d.t*22);tcx.font='600 13px "DM Sans",sans-serif';continue;}tcx.globalAlpha=Math.min(1,(1-d.t)*2);tcx.strokeStyle='#140d08';tcx.fillStyle=d.cura?'#b9ee8a':d.meu?'#e89a86':'#f3e8cf';const y=p.y-10-d.t*24,v=(d.cura?'+':'−')+d.v;tcx.strokeText(v,p.x+d.o,y);tcx.fillText(v,p.x+d.o,y);}
 tcx.globalAlpha=1;desenharArrasto();
 if(caixaSel){const c=caixaSel,x=Math.min(c.x0,c.x1),y=Math.min(c.y0,c.y1);tcx.fillStyle='#f0d9a022';tcx.strokeStyle='#f0d9a0';tcx.lineWidth=1.5;tcx.fillRect(x,y,Math.abs(c.x1-c.x0),Math.abs(c.y1-c.y0));tcx.strokeRect(x,y,Math.abs(c.x1-c.x0),Math.abs(c.y1-c.y0));}
}
function espadas(x,y,r){for(const[c,l]of[['#17110c',5],['#ff7a5c',2.4]]){tcx.strokeStyle=c;tcx.lineWidth=l;tcx.lineCap='round';tcx.beginPath();for(const k of[-1,1]){tcx.moveTo(x-k*r,y+r);tcx.lineTo(x+k*r,y-r);tcx.moveTo(x-k*r*.95,y+r*.25);tcx.lineTo(x-k*r*.25,y+r*.95);}tcx.stroke();}}
function fecharCaixa(junta){const c=caixaSel;caixaSel=null;if(!c)return;const x0=Math.min(c.x0,c.x1),x1=Math.max(c.x0,c.x1),y0=Math.min(c.y0,c.y1),y1=Math.max(c.y0,c.y1);
 escolherTropa(exercito(S.jog).filter(u=>{const p=naTela(u,1);return p&&p.x>=x0&&p.x<=x1&&p.y>=y0&&p.y<=y1;}),junta);}
// Fichas dos guerreiros embaixo e o quadro de quem está escolhido.
const FICHAS=$('#tropas'),QUADRO=$('#quadro');let fichasK='',quadroH='';
const ORD_IC=Object.fromEntries(Object.entries({livre:'M20 2l-1 5-9 9-2-2 9-9zM5 13l6 6-1.500 1.500-2.200-2.200L4 21.500 2.500 20l3.200-3.300-2.200-2.200z',defender:'M12 2l8 3v7c0 5-3.500 8-8 10-4.500-2-8-5-8-10V5zM12 5L7 7v5c0 3 2 5.200 5 6.800z',recuar:'M10 4v5h4a7 7 0 0 1 0 14H8v-3h6a4 4 0 0 0 0-8h-4v5L2 10.500z',juntar:'M12 9a3 3 0 1 0 .01 0zM2 4l2-2 4 4V3h2v7H3V8h3zM22 4l-2-2-4 4V3h-2v7h7V8h-3zM2 20l2 2 4-4v3h2v-7H3v2h3zM22 20l-2 2-4-4v3h-2v-7h7v2h-3z'}).map(([k,d])=>[k,'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="'+d+'"/></svg>']));
const fazendo=u=>u.atkT>=0||u.emLuta?'lutando':u.job&&u.job.kind==='obra'?(u.noPosto?(u.job.b&&u.job.b.barr?'erguendo a barricada':'construindo'):'indo para a obra'):u.marcha&&u.mov?'a caminho':u.mov?'marchando':u.defende?'defendendo':u.hp<u.max-.01&&descansa(u)?'descansando, recupera vida':'de prontidão';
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
   +'<div class="ord">'+[['livre','Atacar','','Persegue quem chegar perto'],['defender','Defender','F','Segura a posição: defesa maior, ataque menor, não persegue'],['recuar','Recuar','R','Volta ao acampamento sem parar para lutar'],['juntar','Juntar','G','Volta para junto do exército']].map(([c,n,t,d])=>'<button type="button" data-c="'+c+'" aria-label="'+n+'" title="'+d+(t?' ('+t+')':'')+'" class="'+((c==='defender'&&l.every(x=>x.defende))||(c==='livre'&&l.every(x=>!x.defende&&!x.marcha))?'on':'')+'">'+ORD_IC[c]+(t?'<kbd>'+t+'</kbd>':'')+'</button>').join('')+'</div>';}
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
addEventListener('keydown',e=>{if(!S.jogando||S.cena||e.ctrlKey||e.altKey||e.metaKey)return;if(e.key.toLowerCase()==='t'){proximaTropa(e.shiftKey?-1:1);return;}const c={q:'todos',f:'defender',r:'recuar',g:'juntar'}[e.key.toLowerCase()];if(c)comandoTropa(c);});

// ---------- Colocar e tirar tropas de uma terra, uma a uma: botões do painel, teclas E e C sobre o mapa, ou arrastando.
const guarnicao=ri=>exercito(S.jog).filter(u=>!u.mira&&regiaoEm(u.posto.x,u.posto.z)===ri);
function vaga(ri){const r=REG[ri],pl=PALI.find(p=>p.x===r.x&&p.z===r.z),cx=pl?lerp(r.x,pl.ix,.62):r.x+1.5,cz=pl?lerp(r.z,pl.iz,.62):r.z+1.5,oc=exercito(S.jog).map(u=>u.posto);
 for(let k=0;k<60;k++){const a=k*2.4,d=1.15*Math.sqrt(k),x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;let ok=regiaoEm(x,z)===ri&&!oc.some(p=>Math.hypot(p.x-x,p.z-z)<1.5);if(ok)emVolta(x,z,(o,R)=>{if(Math.hypot(x-o.x,z-o.z)<R+.5)ok=false;});if(ok)return{x,z,dir:Math.atan2(TX-x,TZ-z)};}
 return{x:cx,z:cz,dir:Math.atan2(TX-cx,TZ-cz)};}
function avisoTerra(ri,t){if(DEST){EVENTOS.push(['a',ri,t]);return;}const r=REG[ri];DANOS.push({x:r.x,z:r.z,txt:t,t:-.2,o:0});}
function podeIr(ri){if(ri===ILION){banner('As muralhas não caem pela força');return false;}if(!REG[ri].explorado){if(!vizinhaVista(ri))banner('Explore antes uma terra mais perto');else if(!REG[ri].batedor)acaoPainel({a:'explorar'},REG[ri]);return false;}if(!alcanca(ri)){avisoFrente(ri);return false;}return true;}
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
// Aldeões da zona (k = -1) ou de uma construção, com − e +.
function blocoAld(n,max,k){const l=ociosos().length;return '<div class="guarn ald'+(k<0?' zona':'')+'"><span>'+(k<0?'Aldeões na zona':'Aldeões')+(k<0?'<small>'+(l===1?'1 livre':l+' livres')+' no seu povo</small>':'')+'</span><button class="sec" data-a="aldmenos" data-s="'+k+'" '+(n?'':'disabled')+' aria-label="Tirar um aldeão" title="Tirar um: ele volta a ficar livre">−</button><b>'+n+'/'+max+'</b><button data-a="aldmais" data-s="'+k+'" '+(n<max&&l?'':'disabled')+' aria-label="Pôr um aldeão" title="'+(n>=max?'Todos os lugares ocupados':l?'Mandar um aldeão livre':'Nenhum aldeão livre: recrute ou tire de outro lugar')+'">+</button></div>';}
function blocoTropa(r){const n=guarnicao(r.i).length,tot=exercito(S.jog).length,fixo=r.i===J().camp&&J().exReg===r.i,ca=REG.filter(q=>q.i===r.i).length&&guarnicao(r.i).filter(u=>Math.hypot(u.x-u.posto.x,u.z-u.posto.z)>6).length;
 return '<div class="guarn"><span>Tropas<small>'+(ca?ca+' a caminho':n?'no lugar':'nenhuma')+'</small></span><button class="sec" data-a="tira" '+(n&&!fixo?'':'disabled')+' title="Tirar uma (C com o mouse sobre a terra)" aria-label="Tirar uma">−</button><b>'+n+'</b><button data-a="poe" '+(n<tot?'':'disabled')+' title="Colocar uma (E com o mouse sobre a terra)" aria-label="Colocar uma">+</button><button class="sec" data-a="poetodos" '+(n<tot?'':'disabled')+'>Todas</button></div>';}
addEventListener('keydown',e=>{if(!S.jogando||S.cena||e.ctrlKey||e.altKey||e.metaKey)return;const k=e.key.toLowerCase();if(k!=='e'&&k!=='c')return;const ri=S.hover>=0?S.hover:S.sel;if(ri>=0)(k==='e'?colocar:retirar)(ri,e.shiftKey?3:1);});
// Arrastar: pega o guerreiro (ou os escolhidos) e solta no lugar, no inimigo ou no minimapa.
let arrasto=null;
function soltarTropa(px,py){const a=arrasto;arrasto=null;if(!a)return;const l=a.l.filter(u=>!u.morto);if(!l.length)return;const el=document.elementFromPoint(px,py);escolherTropa(l);
 if(el===MINI){const b=MINI.getBoundingClientRect();ordemPonto(XMIN+(px-b.left)/b.width*MXW,-ZMAX+(py-b.top)/b.height*MZD);return;}
 if(el!==canvas)return;const t=inimigoEm(px,py);if(t){ordemAlvo(t);return;}pick({clientX:px,clientY:py});if(pontoP)ordemPonto(pontoP.x,pontoP.z);}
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
const CURSOR_ATQ="url(\"data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><g stroke-linecap="round" fill="none"><path d="M4 4L24 24M18 28L28 18M25 25l4 4" stroke="#1c1311" stroke-width="7"/><path d="M4 4L24 24" stroke="#f1e2c3" stroke-width="3.5"/><path d="M18 28L28 18M25 25l4 4" stroke="#e8472f" stroke-width="3.5"/></g></svg>')+"\") 4 4,crosshair";
// O botão direito vale já ao apertar, sem esperar soltar.
function botaoDireito(px,py,r){const t=inimigoEm(px,py);if(t){if(!sele().length)escolherTropa(exercito(S.jog));ordemAlvo(t);return;}
 if(sele().length){if(pontoP)ordemPonto(pontoP.x,pontoP.z);}else if(r>=0)ordemExercito(r);}
let drag=null;
canvas.addEventListener('pointercancel',()=>{drag=null;caixaSel=null;arrasto=null;});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{if(e.button===2){if(S.jogando&&!drag)botaoDireito(e.clientX,e.clientY,pick(e));return;}drag={x:e.clientX,y:e.clientY,b:e.button,moved:false,tr:e.button===0&&!e.shiftKey&&S.jogando?(t=>t&&meu(t)?t:null)(tropaEm(e.clientX,e.clientY)):null,cx:e.shiftKey&&e.button===0&&S.jogando};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{
 if(drag&&drag.cx){if(drag.moved||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6){drag.moved=true;caixaSel={x0:drag.x,y0:drag.y,x1:e.clientX,y1:e.clientY};}}
 else if(drag&&drag.tr){if(drag.moved||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8){if(!drag.moved){drag.moved=true;arrasto={l:SELE.has(drag.tr)?sele():[drag.tr],vai:true};}arrasto.x=e.clientX;arrasto.y=e.clientY;arrasto.ri=pick(e);if(arrasto.ri!==S.hover){S.hover=arrasto.ri;recolor();}}}
 else if(drag&&drag.b===0){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(drag.moved||Math.hypot(dx,dy)>6){drag.moved=true;const k=cam.d*.0019;cam.tx-=dx*k;cam.tz-=dy*k/Math.sin(PITCH)*.85;drag.x=e.clientX;drag.y=e.clientY;}}
 else if(!drag){alvoMouse=S.jogando?SELE.size&&inimigoEm(e.clientX,e.clientY)||tropaEm(e.clientX,e.clientY):null;const r=pick(e);canvas.style.cursor=alvoMouse&&SELE.size&&hostis(S.jog,alvoMouse.f)?CURSOR_ATQ:r>=0||alvoMouse?'pointer':'default';if(r!==S.hover){S.hover=r;recolor();}}
});
canvas.addEventListener('pointerup',e=>{
 if(!drag)return;const d=drag;drag=null;if(caixaSel){fecharCaixa(e.ctrlKey);return;}if(d.tr&&d.moved){soltarTropa(e.clientX,e.clientY);return;}if(d.moved||!S.jogando)return;
 const r=pick(e),t=tropaEm(e.clientX,e.clientY);
 if(d.b===0&&t&&meu(t)){if(e.shiftKey&&SELE.has(t)){SELE.delete(t);hudTropa();}else escolherTropa([t],e.shiftKey);return;}
 if(d.b===0&&t){largarTropa();INSP=t;if(S.sel>=0||S.rei)fecharPainel();hudTropa();return;}
 if(d.b===0&&e.shiftKey)return;
 if(d.b===0){largarTropa();S.sel=r>=0?r:-1;S.rei=null;recolor();painelSujo=true;painel();}
});
canvas.addEventListener('wheel',e=>{e.preventDefault();cam.td=clamp(cam.td*(e.deltaY>0?1.12:.89),20,185);},{passive:false});
const keys=new Set();
addEventListener('keydown',e=>{if(e.target.closest&&e.target.closest('button')&&e.key===' ')return;keys.add(e.key.toLowerCase());if(e.key===' '){e.preventDefault();velocidade(S.vel?0:1);}if(e.key==='1')velocidade(1);if(e.key==='3')velocidade(3);});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));

// ---------- Estações e luz
const LUZ=[
 {sol:0xfff4de,i:.52,ceu:0xf8f0e0,fundo:0x274652,agua:[1,1,1]},
 {sol:0xffeec8,i:.54,ceu:0xfbf0da,fundo:0x2a4b57,agua:[1.05,1.05,1]},
 {sol:0xffdcb0,i:.52,ceu:0xf7e2c4,fundo:0x2c4147,agua:[1,.95,.88]},
 {sol:0xdbe4ee,i:.4,ceu:0xd3dae0,fundo:0x22353f,agua:[.8,.85,.92]}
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
 if(S.est===3){cada(()=>log('Chega o inverno: as fazendas rendem metade, todos comem mais e o acampamento queima lenha.','o'));gatilho('inverno',-1);}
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
 const div=REG.filter(r=>r.dono&&r.dono!=='t'&&!(r.camp&&!r.ed.some(abrigo))&&[...ADJ[r.i]].some(a=>REG[a].dono==='t')&&!coluna(r.i).length);
 const nota=r=>Math.hypot(r.x-(de?de.x:TX),r.z-(de?de.z:TZ))*.5+vivos(u=>u.f===r.dono&&soldado(u)&&Math.hypot(u.x-r.x,u.z-r.z)<12).length*4-donos(r.dono).length*2.2+rnd()*8;
 // Ninguém na divisa ainda: a mesma regra vale para Troia, que avança pela terra livre que a deixa mais perto dos gregos.
 if(!div.length&&!de){const g=REG.filter(r=>r.dono&&r.dono!=='t');return REG.filter(r=>!r.dono&&!r.camp&&r.ocupar<0&&[...ADJ[r.i]].some(a=>REG[a].dono==='t')&&!coluna(r.i).length).map(r=>[Math.min(...g.map(q=>Math.hypot(q.x-r.x,q.z-r.z))),r]).sort((a,b)=>a[0]-b[0]).map(x=>x[1])[0];}
 return div.map(r=>[nota(r),r]).sort((a,b)=>a[0]-b[0]).map(x=>x[1])[0];
}
function campanha(aonde,mais=0){
 const alvo=aonde||alvoTroia();if(!alvo)return;
 // Quanto mais terras Troia tem para guardar, menor a coluna.
 const n=Math.max(3,2+S.ano+(alvo.dono?Math.floor(donos(alvo.dono).length/5):0)-Math.floor(Math.max(0,terrasTroia()-13)*.8))+mais;
 // Com muita gente em campo, a coluna sai das guardas das outras terras em vez de gente nova.
 const raid=k=>({r:alvo.i,fase:'ida',t:0,n:0,lug:k}),velhos=[];
 if(vivos(u=>u.f==='t').length+n>80)for(const r of REG)if(r.dono==='t'&&r.i!==PORTAO&&!r.toma)velhos.push(...vivos(u=>u.casa===r.i&&!u.emLuta).slice(2));
 velhos.sort((a,b)=>Math.hypot(a.x-alvo.x,a.z-alvo.z)-Math.hypot(b.x-alvo.x,b.z-alvo.z));const cheio=velhos.length>=n;
 for(let k=0;k<n;k++){if(cheio){velhos[k].casa=-1;velhos[k].raid=raid(k);continue;}const u=unidade('troiano',pertoPortao(13).x-1+rnd()*2,pertoPortao(13).z-1+rnd()*2,{raid:raid(k)});u.vel=2.9;}
 cada(()=>{const teu=alvo.dono===S.jog;if(teu||alvo.explorado)log(n+' troianos marcham para '+(alvo.camp?'incendiar ':'tomar ')+alvo.nome+(teu||!alvo.dono?'.':', terra de '+F[alvo.dono].n+'.'),'t',{r:alvo.i});
 if(teu){banner('Troia marcha contra '+alvo.nome);SOM.tocar('troianos',{vol:.45,dur:3.5});const j=S.jog;setTimeout(()=>para(j,()=>SOM.tocar('corneta',{vol:.35,dur:3})),700);}});
}
function queimar(r){const ed=r.ed.filter(b=>b.t!=='rei');if(!ed.length)return'';const b=ed[(rnd()*ed.length)|0];scene.remove(b.g);r.ed.splice(r.ed.indexOf(b),1);b.slot.b=null;return' e queimam '+({tenda:'as tendas',lenha:'os lenhadores',altar:'o altar',quartel:'o quartel'}[b.t]||'a '+ED[b.t].n.toLowerCase());}
function soltarTrabalho(r){for(const b of r.ed){while(b.tr.length)tirarAldeao(b);b.quer=1;}r.abrigo=false;}
// Troia fica com a terra: parte da coluna vira guarda; se sobrar gente, o resto segue para a próxima.
function troiaToma(r){
 const de=r.dono;soltarTrabalho(r);const fogo=queimar(r);r.dono='t';r.tro=r.tro||2;r.ocupar=-1;
 cada(()=>{const teu=de===S.jog;if(teu||r.explorado)log('Os troianos tomam '+r.nome+(teu||!de?'':' de '+F[de].n)+fogo+'.',teu?'t':'',{r:r.i});if(teu){banner('Você perdeu '+r.nome);SOM.tocar('queda',{vol:.35,dur:4});}});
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
 if(best&&bs>1){pagar(ED[best.t].custo,f);chamarObreiro(construir(best.r,best.s,best.t,false),f);}
 // Ponte: quando sobra madeira e há uma terra dele na beira do rio do lado de cá, sem passagem perto.
 if(c.madeira>=105&&rnd()<.2&&!PONTES.some(p=>p&&p.f===f)){const l=lado(REG[c.camp].x,REG[c.camp].z),b=mine.filter(r=>SITIO[r.i]&&!ponteEm(r)&&SITIO[r.i].no.some(n=>(n&7)===l)&&SITIO[r.i].no.some(n=>(n&7)===lado(TX,TZ))).sort((a,b)=>Math.hypot(SITIO[a.i].x-TX,SITIO[a.i].z-TZ)-Math.hypot(SITIO[b.i].x-TX,SITIO[b.i].z-TZ))[0];if(b&&fazerPonte(b,f)&&b.explorado)log(c.n+' começa uma ponte em '+b.nome+'.','o',{r:b.i});}
 if(c.madeira>=55&&rnd()<.25&&mine.filter(r=>r.barr||r.obBarr).length<3&&!mine.some(r=>r.obBarr)){const b=mine.find(r=>!r.barr&&!r.camp&&[...ADJ[r.i]].some(a=>REG[a].dono==='t'));if(b)erguerBarricada(b,f);}
 // Ocupar a terra livre mais perto do acampamento.
 if(!REG.some(r=>r.ocupar>=0&&r.ocupante===f)&&c.comida>=custoOcupar(f)+15){
  const nMeu=REG.filter(q=>q.dono===S.jog).length,nDele=REG.filter(q=>q.dono===f).length;
  // Rei em paz respeita a divisa do jogador enquanto o jogador tiver menos terras, nos primeiros anos.
  const respeita=r=>S.jog&&F[f].estado!=='guerra'&&S.ano<=4&&nMeu<=nDele&&[...ADJ[r.i]].some(a=>REG[a].dono===S.jog);
  // Escolhe pelo que falta: primeiro comida, depois madeira, depois cobre; entre iguais, a mais perto do acampamento.
  const temT=ts=>mine.some(r=>ts.includes(r.tipo)&&!r.camp),COM=['lago','planicie','rio','praia'],
   falta=!temT(COM)||rate.comida<.2?COM:!temT(['bosque','montanha'])?['bosque','montanha']:!temT(['colina','montanha'])?['colina','montanha']:null,
   nota=r=>Math.hypot(r.x-REG[c.camp].x,r.z-REG[c.camp].z)-(falta&&falta.includes(r.tipo)?60:0);
  const cand=REG.filter(r=>!r.dono&&r.i!==ILION&&r.ocupar<0&&adjDe(r.i,f)&&alcanca(r.i,f)&&!respeita(r)).sort((a,b)=>nota(a)-nota(b));
  if(cand[0]){ocupar(cand[0],f);if(cand[0].explorado&&adjDe(cand[0].i,S.jog))log(c.n+' ocupa '+cand[0].nome+'.','');}
 }
 // Os reis trocam entre si o que sobra pelo que falta.
 c.trocaT=(c.trocaT||0)-3;if(c.trocaT<=0){c.trocaT=15;const g=GREGOS.find(g=>g!==f&&g!==S.jog&&F[g].fartura===c.falta&&F[g][c.falta]>35);if(g&&c[c.fartura]>=(c.fartura==='comida'?custoOcupar(f)+80:60)){c[c.fartura]-=15;F[g][c.fartura]+=15;F[g][c.falta]-=15;c[c.falta]+=15;}else if(c[c.falta]<15&&c.bronze<20)c.bronze+=6;}
 // Treinar.
 const nAq=vivos(u=>u.f===f&&u.tipo==='aqueu').length;
 if(!c.filaHop&&ociosos(f).length>=1&&nAq>=5&&rate.comida>0&&exercito(f).length<14&&c.bronze>=precoHop(f))treinar(f);
 // Recruta quando falta mão de obra, sem gastar a comida guardada para ocupar a próxima terra.
 const vagas=mine.reduce((n,r)=>n+r.ed.filter(b=>b.pronto&&ED[b.t].prod&&!b.tr.length).length,0),livreP=REG.some(r=>!r.dono&&r.i!==ILION&&r.ocupar<0&&adjDe(r.i,f)&&alcanca(r.i,f));
 const querSoldado=temQuartel(f)&&economia&&exercito(f).length<12&&c.bronze>=precoHop(f)+5;
 if(!c.filaAq&&(vagas>ociosos(f).length?c.comida>=AQ_CUSTO+4:ociosos(f).length<1&&c.comida>=AQ_CUSTO+(livreP&&!querSoldado?custoOcupar(f)+15:8)))recrutar(f);
 // Exército.
 const ex=exercito(f),alvoAtual=REG[c.exReg];
 if(c.recolhido>0){if(c.exReg!==c.camp)posicionarExercito(f,c.camp,false);return;}
 if(alvoAtual.dono==='t'&&vivos(u=>u.casa===alvoAtual.i).length)return;// já está atacando
 const emPerigo=REG.filter(r=>(r.dono===f||r.dono===S.jog&&c.estado==='alianca')&&(r.toma&&r.toma.f==='t'||coluna(r.i).length)).sort((a,b)=>(b.dono===f)-(a.dono===f))[0];
 if(emPerigo&&ex.length+1>=coluna(emPerigo.i).length){if(c.exReg!==emPerigo.i){posicionarExercito(f,emPerigo.i,false);if(emPerigo.dono===S.jog)log(c.n+' vem defender '+emPerigo.nome+'.','g');}return;}
 if(c.estado==='guerra'){
  const meus=donos(S.jog).filter(r=>!r.camp&&alcanca(r.i,f)).sort((a,b)=>Math.hypot(a.x-REG[c.camp].x,a.z-REG[c.camp].z)-Math.hypot(b.x-REG[c.camp].x,b.z-REG[c.camp].z));
  if(meus[0]&&ex.length>=exercito(S.jog).length){if(c.exReg!==meus[0].i){posicionarExercito(f,meus[0].i,false);log('O exército de '+c.n+' marcha contra '+meus[0].nome+'!','t');}return;}
 }
 const alvos=REG.filter(r=>r.dono==='t'&&r.i!==ILION&&(r.i!==PORTAO||S.ano>=6&&terrasTroia()<=8)&&alcanca(r.i,f)).map(r=>({r,n:vivos(u=>u.casa===r.i).length*(r.i===PORTAO?1.6:1)+(r.heitor?3:0)})).sort((a,b)=>a.n-b.n);
 const a=alvos[0];
 if(c.descansa>S.tEst+S.ano*4*DUR+S.est*DUR){if(c.exReg!==c.camp&&REG[c.exReg].dono!==f)posicionarExercito(f,c.camp,false);return;}
 if(a&&ex.length>=a.n*1.6+4){if(c.exReg!==a.r.i){posicionarExercito(f,a.r.i,false);if(a.r.explorado)log(c.n+' ataca '+a.r.nome+'.','');}}
 else if(c.exReg!==c.camp&&REG[c.exReg].dono!==f)posicionarExercito(f,c.camp,false);
}
let capT=0;
function regras(dt){
 S.tEst+=dt;if(S.tEst>=DUR){S.tEst-=DUR;novaEstacao();}
 for(const f in S.pod){const p=S.pod[f];for(const k in PODER0)if(p[k]>0)p[k]=Math.max(0,p[k]-dt);}
 for(const h in S.cd)if(S.cd[h]>0)S.cd[h]=Math.max(0,S.cd[h]-dt);
 // Produção e consumo de cada povo.
 for(const f of GREGOS){const c=F[f],rate={comida:.25,madeira:0,bronze:0,gloria:0};rate[c.fartura]+=.2;c.rate=rate;}
 for(const r of REG){const c=F[r.dono];if(!c||r.dono==='t')continue;for(const b of r.ed){const nt=b.pronto&&ED[b.t].prod?b.tr.filter(u=>u.noPosto).length:0;if(!nt)continue;for(const k in ED[b.t].prod)c.rate[k]+=ED[b.t].prod[k]*RENDE[nt]*(b.t==='fazenda'&&inverno()?.5:1)*(b.t==='mina'&&r.veio?2:1)*(k===c.falta?.6:1)*(c.frio&&b.t!=='lenha'?FRIO:1);}}
 for(const f of GREGOS){const c=F[f],rate=c.rate;
  rate.comida-=pop(f)*.08*(inverno()?1.5:1)*(pod(f).peste>0?1.7:1);
  if(inverno())rate.madeira-=pop(f)*QUEIMA;
  for(const k in rate)c[k]+=rate[k]*dt;
  if(c.madeira<0)c.madeira=0;
  {const era=c.frio;c.frio=inverno()&&(c.madeira<=0||!!era&&c.madeira<4);if(c.frio!==!!era&&humano(f))para(f,()=>{if(c.frio){log('Estamos sem lenha: no frio, todos trabalham mais devagar. Ponha gente nos Lenhadores.','t',{ico:'madeira'});banner('Frio no acampamento');SOM.aviso('frio');}else log(inverno()?'A lenha voltou: o acampamento se aquece.':'A primavera chegou: o frio passou.','g',{ico:'madeira'});});}
  // O que passa do estoque se perde.
  {const l=c.lim=limites(f);for(const k in l)if(c[k]>=l[k]){c[k]=l[k];if(humano(f)&&!(c.cheio&&c.cheio[k])){(c.cheio=c.cheio||{})[k]=true;para(f,()=>log('Estoque de '+NOMES[k]+' cheio ('+l[k]+'). Gaste ou construa mais '+{comida:'pescarias e fazendas',madeira:'lenhadores',bronze:'minas'}[k]+'.','o',{ico:k}));}}else if(c.cheio&&c[k]<l[k]*.85)c.cheio[k]=false;}
  // Avisa quando faltam uns 25 segundos para a comida acabar; só volta a avisar depois que a despensa se recupera.
  {const q=rate.comida<0?c.comida/-rate.comida:1e9;if(q<25&&c.comida>0&&!c.poucaComida){c.poucaComida=true;if(humano(f))para(f,()=>{log('A comida está acabando! Ponha gente nas pescarias e fazendas.','t',{ico:'comida'});SOM.aviso('comida');});}else if(q>70&&c.comida>12)c.poucaComida=false;}
  if(c.comida<0){c.comida=0;if(!c.semComida){c.semComida=true;if(humano(f))para(f,()=>{log('A comida acabou! Ponha gente nas pescarias e fazendas, antes que alguém morra de fome.','t',{ico:'comida'});SOM.aviso('fome');});}c.fome+=dt;if(c.fome>8){c.fome=0;const v=vivos(u=>u.f===f&&u.tipo==='aqueu');if(v.length){morrer(v[0]);v[0].hp=0;if(humano(f))para(f,()=>{log('Um aldeão morreu de fome.','t');banner('Fome no acampamento');});}}}else{c.fome=0;if(c.comida>6)c.semComida=false;}
  if(c.filaAq>0&&pop(f)<cap(f)){c.tAq+=dt;if(c.tAq>=AQ_T){c.tAq=0;c.filaAq--;const n=unidade('aqueu',c.rei.x+2.6,c.rei.z+3,{f});if(f===S.jog)SOM.voz(n,'pronto',{vol:.6});painelSujo=true;}}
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
 for(const h in S.volta)if(S.volta[h]>0){S.volta[h]-=dt;if(S.volta[h]<=0){const f=HER[h].f,c=F[f];unidade(h,c.rei.x+2.6,c.rei.z+3);posicionarExercito(f,c.exReg,false);if(humano(f))para(f,()=>log(HER[h].n+' volta à luta.','g'));}}
 // Obras.
 obras(dt);
 // Trabalhadores do mesmo povo.
 // Quem joga escolhe quantos vão a cada lugar (b.quer); os outros reis enchem primeiro um por construção e guardam um para o quartel.
 for(const r of REG)if(r.dono&&r.dono!=='t')for(const b of r.ed)if(b.tr.length<Math.min(vagasDe(b),humano(r.dono)?b.quer:1)){const u=pertoDe(ociosos(r.dono),b.slot);if(u)porAldeao(b,u);}
 for(const f of GREGOS)if(!humano(f)&&ociosos(f).length>1){let v=null;for(const r of REG)if(r.dono===f)for(const b of r.ed)if(b.tr.length&&b.tr.length<vagasDe(b)&&(!v||F[f].rate[Object.keys(ED[b.t].prod)[0]]<F[f].rate[Object.keys(ED[v.t].prod)[0]]))v=b;if(v)porAldeao(v,pertoDe(ociosos(f),v.slot));}
 // Ocupação.
 for(const r of REG)if(r.ocupar>=0){if(r.dono){r.ocupar=-1;continue;}r.ocupar+=dt/5;if(r.ocupar>=1){r.ocupar=-1;r.dono=r.ocupante;if(humano(r.dono))para(r.dono,()=>{r.explorado=true;log(r.nome+' agora é sua.','g');SOM.tocar('acampamento',{vol:.3,dur:2.5});gatilho('ocupar',r.i);});recolor();painelSujo=true;}}
 fogos(dt);defenderTendas(dt);vigiar(dt);
 capT+=dt;if(capT>.5){capT=0;tomadas();}
}
// Tomar uma terra leva tempo e aparece no mapa, como a ocupação. Só avança sem defensor por perto; se o invasor sai, o dono se recupera.
const TOMA_S={t:14,g:11,k:13,c:22};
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
  if(!f||defende){if(T){T.parado=!!f;if(!f){T.p-=.06;if(T.p<=0)r.toma=null;}}if(r.barrAtk&&performance.now()-(r.barrT||0)>2500){r.barrAtk=null;painelSujo=true;}continue;}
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
  else if(troia){const c=F[f],pri=!r.gloriaDada;c.descansa=S.tEst+S.ano*4*DUR+S.est*DUR+RITMO.descanso;r.gloriaDada=true;r.dono=f;const gl=pri?15:5;c.gloria+=gl;c.bronze+=pri?10:4;
   cada(()=>{if(f===S.jog){r.explorado=true;log(r.nome+' foi tomada: +'+gl+' de glória e '+(pri?10:4)+' de bronze saqueado.','g');SOM.tocar('feito',{vol:.55});banner(r.nome+' é sua');gatilho('tomar',r.i);}
   else{log(c.n+' toma '+r.nome+' e fica com a glória.','o');if(r.explorado)banner(r.nome+' cai para '+c.n);}});
   for(const g of GREGOS)if(F[g].exReg===r.i&&!humano(g))posicionarExercito(g,F[g].camp,false);}
  else{const de=r.dono;soltarTrabalho(r);r.dono=f;cada(()=>{log(F[f].n+' toma '+r.nome+' de '+F[de].n+'.',de===S.jog?'t':'g');if(f===S.jog)r.explorado=true;});}
  recolor();painelSujo=true;if(r.i===PORTAO&&f!=='t')cada(()=>{if(f===S.jog)log('O caminho até os portões está livre. Leve o cavalo de Troia até lá e segure o lugar por duas estações!','g',{r:PORTAO,ico:'troia'});});
 }
}
// Terra em disputa: a divisa pulsa na cor de quem está tomando (ou ocupando).
let pulsou=false;
function pulsarDivisas(now){const d=new Map();for(const r of REG)if(r.explorado||r.dono===S.jog){if(r.toma)d.set(r.i,r.toma.f);else if(r.ocupar>=0)d.set(r.i,r.ocupante);}
 if(!d.size){if(pulsou){pulsou=false;pintarBordas();}return;}
 if(!pulsou||now-pulsou>500){pintarBordas();pulsou=now;}const k=.5+.5*Math.sin(now/220);
 for(const B of BORDAS){const f=d.get(B.b)||d.get(B.a);if(!f)continue;B.mesh.visible=true;B.m.uniforms.traco.value=0;B.m.uniforms.op.value=.55+.45*k;B.m.uniforms.cor.value.setHex(F[f].cor).multiplyScalar(1+.5*k);}}
function porCarga(u){const res=u.cargaRes,cr=res==='comida'?0xd9b45a:res==='madeira'?0x8a5d34:res==='bronze'?0xd39a48:0xeeeeaa;if(u.carga&&u.carga.parent)u.carga.parent.remove(u.carga);u.carga=u.fig.br?TROPA.cesto(cr,res==='madeira'):new THREE.Mesh(new THREE.BoxGeometry(.32,.26,.26),mat(cr));
 if(u.fig.mix){for(const k of['mac','pic','pa'])if(u.fig[k])u.fig[k].visible=false;TROPA.naCabeca(u.fig,u.carga);return;}else u.carga.position.set(0,1.45,-.05);u.fig.body.add(u.carga);}
function carregador(de,para,res){
 const c=F[de];if(!ociosos(de).length&&pop(de)>3){}
 const u=unidade('aqueu',c.rei.x+2.6,c.rei.z+3,{f:de,job:{kind:'levar',para,res,n:Math.round(10*((de===S.jog?para:de)==='ita'||S.jog==='ita'?1.5:1))}});
 u.cargaRes=res;porCarga(u);
}

function passo(u,dt){
 const f=u.fig;
 if(u.morto&&f.mix){if(!u.caiu){u.caiu=true;{const n=u.lado>0?'cairTras':'cairFrente';TROPA.tocar(f,n,{uma:true,ts:n==='cairTras'?1.25:1.6,fade:.12});}}u.tm+=dt;if(u.tm>6)f.root.position.y-=dt*.3;if(u.tm>9){scene.remove(f.root);U.splice(U.indexOf(u),1);}return;}
 if(u.morto){u.tm+=dt;const qk=Math.min(1,u.tm/.5);f.body.rotation.x=-qk*Math.PI/2*.95;f.body.rotation.z=qk*(u.lado||0);f.body.position.y=Math.min(1,u.tm/.5)*.18;if(u.tm>4)f.root.position.y-=dt*.25;if(u.tm>7){scene.remove(f.root);U.splice(U.indexOf(u),1);}return;}
 u.cd-=dt;
 let alvo=null,alvoT=null;
 // Com ordem de ir a um lugar, vai até lá antes de voltar a lutar.
 if(u.marcha&&Math.hypot(u.x-u.posto.x,u.z-u.posto.z)<2.5)u.marcha=false;
 if(noCavalo(u)&&empurrar(u,dt))return;
 // Durante o gesto do poder, o herói fica parado no lugar.
 if(u.preso>0){u.preso-=dt;u.mov=false;u.vx=u.vz=0;u.emLuta=false;return;}
 if(soldado(u)&&batedor(u)&&buscar(u,dt)){u.tocha=false;u.vaiT=0;if(!u.mov)u.vx=u.vz=0;return;}
 if(soldado(u)&&!u.marcha)alvo=inimigo(u,u.defende?2.6:u.raid?8:7.5);else u.foco=null;
 if(soldado(u)&&(alvo||u.marcha||u.vaiT&&!tendaAlvo(u))){u.tocha=u.noPosto=false;u.vaiT=u.pegaT=0;}
 u.emLuta=!!alvo&&Math.hypot(alvo.x-u.x,alvo.z-u.z)<9;if(u.emLuta&&!u.lutava&&Math.random()<.5)SOM.voz(u,'grito');u.lutava=u.emLuta;
 if(soldado(u)){u.semLuta=u.emLuta?0:(u.semLuta||0)+dt;if(u.hp<u.max&&descansa(u))u.hp=Math.min(u.max,u.hp+u.max*.02*dt);}
 if(u.kx||u.kz){if(!agua(u.x+u.kx*dt,u.z+u.kz*dt)){u.x+=u.kx*dt;u.z+=u.kz*dt;}const q=Math.exp(-dt*9);u.kx*=q;u.kz*=q;if(Math.abs(u.kx)+Math.abs(u.kz)<.05)u.kx=u.kz=0;}
 if(alvo){
  const d=Math.hypot(alvo.x-u.x,alvo.z-u.z);
  if(d>(u.defende?2.65:u.mov?1.75:2.1)&&u.atkT<0){mover(u,alvo.x,alvo.z,dt,alvo===u.mira?u.vel*1.15:0);}
  else{u.mov=false;const gi=girar(u,Math.atan2(alvo.x-u.x,alvo.z-u.z),dt,16);if(u.atkT<0&&u.cd<=0&&gi<.8){u.atkT=0;u.hit=false;u.alvo=alvo;}}
 }else if(u.tipo==='aqueu'){
  let lx,lz,la;const casa=F[u.f].rei,p=vivos(e=>soldado(e)&&hostis(e.f,u.f)).find(e=>Math.hypot(e.x-u.x,e.z-u.z)<(u.dentro?11:6.5));
  // Com medo, ou recolhido por ordem na zona, corre para a tenda mais perto e se esconde dentro.
  if(p)u.medo=5;else if(u.medo>0)u.medo-=dt;
  const foge=!(u.job&&['levar','treinar'].includes(u.job.kind))&&(u.medo>0||(u.job?u.job.b&&u.job.b.r.abrigo:REG[F[u.f].camp].abrigo));
  if(u.dentro&&(!foge||!abrigo(u.dentro)))u.dentro=null;
  if(u.minB&&(foge||!u.job||u.job.b!==u.minB))sairMina(u);
  if(foge){u.noPosto=false;u.pesB=null;if(u.dentro){u.mov=false;return;}
   const b=pertoDe(tendasDe(u.f).map(b=>({b,x:b.slot.x,z:b.slot.z})),u);
   if(b){if(mover(u,b.x,b.z+2.6,dt,5.6)||Math.hypot(u.x-b.x,u.z-b.z-2.6)<1){u.mov=false;u.dentro=b.b;}}
   else if(p){const fx=u.x-p.x,fz=u.z-p.z,fd=Math.hypot(fx,fz)||1;mover(u,u.x+fx/fd*6,u.z+fz/fd*6,dt,5.6);}else u.mov=false;}
  else if(u.job&&u.job.kind==='levar'){const d=F[u.job.para].rei;if(F[u.f].estado==='guerra'&&u.f!==S.jog||F[u.job.para].estado==='guerra'&&u.job.para!==S.jog){morrerSem(u);return;}
   if(mover(u,d.x+2.6,d.z+3,dt,2.9)||Math.hypot(u.x-d.x-2.6,u.z-d.z-3)<1.2){F[u.job.para][u.job.res]+=u.job.n;
    const outro=u.f===S.jog?u.job.para:u.f;if(outro!==S.jog&&(u.f===S.jog||u.job.para===S.jog)){amizade(outro,1);}
    if(u.job.para===S.jog)log('Chegam '+u.job.n+' de '+NOMES[u.job.res]+' de '+F[u.f].n+'.','g');
    morrerSem(u);return;}}
  else if(u.job&&u.job.kind==='trab'){const b=u.job.b;if(!b.g.parent||b.r.dono!==u.f){if(b.tr.includes(u))tirarAldeao(b,u);u.job=null;u.noPosto=false;}else if(b.t==='mina')mineirar(u,dt);else if(la=pontoPesca(u))pescaria(u,la,dt);else if(([lx,lz,la]=lugarT(u),u.noPosto&&Math.hypot(u.x-lx,u.z-lz)<.9||mover(u,lx,lz,dt,3.6)||Math.hypot(u.x-lx,u.z-lz)<.7)){u.mov=false;u.noPosto=true;girar(u,la??Math.atan2(b.slot.x-u.x,b.slot.z-u.z),dt,4);}else u.noPosto=false;}
  else if(u.job&&u.job.kind==='treinar'){const b=u.job.b;if(mover(u,b.slot.x,b.slot.z+1.4,dt)||Math.hypot(u.x-b.slot.x,u.z-b.slot.z-1.4)<1.2){u.mov=false;u.job.t+=dt;if(u.job.t>2.5){morrerSem(u);unidade('hoplita',u.x,u.z,{f:u.f,comprado:true});posicionarExercito(u.f,F[u.f].exReg,false);if(humano(u.f)){para(u.f,()=>log('Um novo hoplita se junta ao exército.','g'));painelSujo=true;}return;}}}
  else{u.vagar-=dt;if(!u.dest||u.vagar<0){u.vagar=3+rnd()*5;const a=rnd()*6.3,d=3.4+rnd()*4;let x=casa.x+Math.cos(a)*d,z=casa.z+Math.sin(a)*d;if(altura(x,z)<.3){x=casa.x*2-x;z=casa.z*2-z;}const rc=REG[F[u.f].camp];for(const s of rc.slot){const sx=x-s.x,sz=z-s.z,sd=Math.hypot(sx,sz)||.1;if(s.b&&sd<3.2){x=s.x+sx/sd*3.4;z=s.z+sz/sd*3.4;}}u.dest={x,z};u.vagar=4+rnd()*9;}if(mover(u,u.dest.x,u.dest.z,dt,1.4))u.mov=false;}
 }else if(u.job&&u.job.kind==='obra'&&obrar(u,dt)){
 }else if(!u.marcha&&(alvoT=tochaAlvo(u))){
  // Sem ninguém para enfrentar, vai buscar fogo e joga na tenda.
  incendiar(u,alvoT,dt);
 }else if(u.caca){cacar(u,dt);
 }else if(u.raid){
  const R=u.raid,r=REG[R.r];
  if(R.fase!=='volta'&&r.dono==='t'&&!r.toma){if(vivos(o=>o.casa===r.i).length<4){const a=R.lug*2.4,d=1.6*Math.sqrt(R.lug);u.raid=null;u.casa=r.i;u.posto={x:r.x+Math.cos(a)*d,z:r.z+Math.sin(a)*d};}else R.fase='volta';}
  else if(R.fase==='ida'||R.fase==='cerco'){const a=R.lug*2.4,d=1.5*Math.sqrt(R.lug),{x:lx,z:lz}=seco(namargem(r.x,r.z,r.x+Math.cos(a)*d,r.z+Math.sin(a)*d));if(mover(u,lx,lz,dt)||Math.hypot(u.x-lx,u.z-lz)<1){u.mov=false;R.fase='cerco';}
   if(R.fase==='cerco'){R.t+=dt;if(!r.dono&&r.ocupar<0&&R.t>4){troiaToma(r);recolor();painelSujo=true;}else if(R.t>60)R.fase='volta';}}
  else if(mover(u,pertoPortao(12.5).x,pertoPortao(12.5).z,dt)||Math.hypot(u.x-pertoPortao(12.5).x,u.z-pertoPortao(12.5).z)<3){morrerSem(u);return;}
 }else{if(u.posto!==u.pSeco){if(u.casa>=0){const r=REG[u.casa];u.posto={...u.posto,...namargem(r.x,r.z,u.posto.x,u.posto.z)};}u.pSeco=u.posto=seco(u.posto);}const d=Math.hypot(u.x-u.posto.x,u.z-u.posto.z);if(d>(u.indo?.3:.9)){u.indo=true;mover(u,u.posto.x,u.posto.z,dt,u.ritmo);}else{u.indo=false;u.mov=false;if(u.posto.dir!==undefined)girar(u,u.posto.dir,dt,2.5);}}
 if(!u.mov)u.vx=u.vz=0;
 // Golpe de lança: recua, estoca, volta. O dano entra no meio.
 if(u.atkT>=0){u.atkT+=dt/GOLPE;if(!u.hit&&u.atkT>.5){u.hit=true;if(u.bar){baterBarr(u.bar,u);u.bar=null;}if(u.toc){atear(u.toc,u);u.toc=null;}const a=u.alvo;if(a&&!a.morto&&Math.hypot(a.x-u.x,a.z-u.z)<(u.defende?2.8:2.6)){SOM.tocar(u.f==='t'?(rnd()<.5?'espada':'escudo'):(rnd()<.55?'lanca':'espada'),{x:u.x,z:u.z,vol:.32,int:.07});VIDA.golpe(a.x,a.z,soldado(u));{const dx=a.x-u.x,dz=a.z-u.z,d=Math.hypot(dx,dz)||1;const kb=a.defende?.6:1.9;a.kx=dx/d*kb;a.kz=dz/d*kb;a.flash=.18;a.levou=.4;}ferir(a,ataque(u)*RITMO.forca*(.8+rnd()*.4));}}if(u.atkT>=1){u.atkT=-1;u.cd=(RITMO.pausa+rnd()*RITMO.vario)*(pod(u.f).ordem>0?.6:1);}}
}
// Torres de vigia: o sentinela toca a corneta quando um inimigo de fora chega às terras vizinhas.
let vigT=0;
function vigiar(dt){vigT-=dt;if(vigT>0)return;vigT=1;for(const r of REG){if(!r.dono||!humano(r.dono))continue;const b=r.ed.find(b=>b.t==='torre'&&b.pronto);if(!b)continue;b.calado=(b.calado||0)-1;if(b.calado>0)continue;
  const e=U.find(u=>!u.morto&&soldado(u)&&!batedor(u)&&hostis(u.f,r.dono)&&(u.f!=='t'||u.raid&&u.raid.fase!=='volta')&&(q=>q===r.i||q>=0&&ADJ[r.i].has(q))(regiaoEm(u.x,u.z)));if(!e)continue;b.calado=45;
  const q=REG[regiaoEm(e.x,e.z)];para(r.dono,()=>{log('Da torre de '+r.nome+': '+(e.f==='t'?'troianos':'homens de '+F[e.f].n)+' em '+q.nome+'!','t',{r:q.i,ico:'guerra'});SOM.tocar('corneta',{vol:.35,dur:2.5});avisoTerra(r.i,'Inimigo à vista');});}}
// Sai do mapa sem animação de morte (treino, entrega, volta para Troia).
function morrerSem(u){u.morto=true;scene.remove(u.fig.root);U.splice(U.indexOf(u),1);}
// Afasta quem se amontoa.
function separar(dt){const kS=Math.min(1,dt*9);for(let a=0;a<U.length;a++){const p=U[a];if(p.morto||p.dentro||p.naMina)continue;const sp=soldado(p);for(let b=a+1;b<U.length;b++){const q=U[b];if(q.morto||q.dentro||q.naMina)continue;const dx=q.x-p.x,dz=q.z-p.z;if(Math.abs(dx)>1.4||Math.abs(dz)>1.4)continue;
 const D=sp&&soldado(q)?1.4:1,d=Math.hypot(dx,dz);if(d>0&&d<D){const k=(D-d)/2/d*kS;if(!agua(p.x-dx*k,p.z-dz*k)){p.x-=dx*k;p.z-=dz*k;}if(!agua(q.x+dx*k,q.z+dz*k)){q.x+=dx*k;q.z+=dz*k;}}}}}

// Escolhe a animação pelo que a pessoa faz de fato; a passada segue a distância andada.
let quadroN=0;
function animarTropa(u,dt){
 const f=u.fig;if(!u.morto)f.root.position.set(u.x,piso(u.x,u.z),u.z),f.root.rotation.y=u.face;
 if(dt<=0)return;
 const v=Math.hypot(u.x-(u.ax??u.x),u.z-(u.az??u.z))/dt;u.ax=u.x;u.az=u.z;u.sp=lerp(u.sp||0,v,Math.min(1,dt*10));if(u.levou>0)u.levou-=dt;
 // Cesto de bronze do mineiro na cabeça, só enquanto ele leva.
 if(u.leva&&!u.morto&&!u.carga){u.cargaRes='bronze';porCarga(u);u.cestoMina=true;}else if(u.cestoMina&&(!u.leva||u.morto)){if(u.carga&&u.carga.parent)u.carga.parent.remove(u.carga);u.carga=null;u.cestoMina=false;if(f.pic)f.pic.visible=!u.morto;}
 let pesc=null;
 if(!u.morto){const T=TROPA.tocar,tr=u.tipo==='aqueu',n=u.sp/f.esc;
  // Golpe inteiro: o preparo se ajusta para a lâmina chegar junto com o dano; depois o corpo se recompõe no ritmo natural, enquanto não houver outra coisa a fazer.
  const anda=u.mov&&n>.25,rt=u.rt||(u.rt=.92+Math.random()*.16);if(u.gT>0)u.gT-=dt;if(u.rT>0)u.rT-=dt;
  if(u.atkT>=0&&!u.gA){u.gA=true;u.gS=false;u.rT=0;let g=tr?'machado':['golpeA','golpeB','golpeC','golpeA','golpeB','golpeD'][(Math.random()*6)|0];if(g===u.gU)g=g==='golpeA'?'golpeB':'golpeA';u.gU=g;
   u.gT=GOLPE/2+TROPA.dura(g)-TROPA.IMPACTO;T(f,g,{uma:true,ts:TROPA.IMPACTO/(GOLPE/2),fade:.09});}
  if(u.gA&&!u.gS&&(u.atkT<0||u.atkT>=.5)){u.gS=true;if(f.acts[u.gU])f.acts[u.gU].setEffectiveTimeScale(1);}
  if(u.atkT<0)u.gA=false;
  const novo=u.levou>0&&!(u.lA>0);u.lA=u.levou;
  // Pescador no trabalho: na água, na cabana ou no caminho entre as duas.
  pesc=tr&&f.br&&u.noPosto&&!u.carga?pontoPesca(u):null;
  if(u.gP>0){u.gP-=dt;u.gT=u.rT=0;}
  else if(u.atkT>=0||(u.gT>0&&!anda&&!novo));
  else{u.gT=0;
   if(anda){u.rT=0;u.corre=n>(u.corre?2.1:2.7);const c=u.carga?'carregar':u.corre?'correr':tr?'andar':u.job&&u.job.kind==='explorar'?'sondar':'marchar';T(f,c,{ts:Math.max(.5,Math.min(2,n/TROPA.PASSOS[c])),fade:.25});}
   else if(novo&&!tr){const r=u.defende?'bloqueio':Math.random()<.5?'impactoA':'impactoB';u.rT=TROPA.dura(r)/1.35;T(f,r,{uma:true,ts:1.35,fade:.07});}
   else if(u.rT>0);
   else if(!tr&&u.noPosto&&u.job&&u.job.kind==='obra')T(f,'machado',{ts:rt*1.1,fade:.25});
   else if(!tr&&u.noPosto){const c=u.job&&u.job.kind==='explorar';T(f,'rastrear',{uma:f.cur!=='rastrear',ts:c?1:1.9,fade:.25});}
   else if(u.emLuta||u.defende)T(f,'parado',{ts:rt,fade:.2});
   else if(pesc&&!u.mov){const c=Math.hypot(u.x-pesc.x,u.z-pesc.z)<1.2?'pescar':'despejar';if(f.cur!==c){T(f,c,{uma:true,fade:.35});f.acts[c].time=Math.min(u.pesT||0,TROPA.dura(c)-.1);}if(c==='despejar')f.peixes=0;else f.peixes=4;}
   else if(tr&&u.noPosto&&u.job&&u.job.b&&u.job.b.t==='mina'){if(f.pa)f.pa.visible=f.mac.visible=false;T(f,u.leva?'parado':'cavar',{ts:rt*1.2,fade:.25});}
   else if(tr&&u.noPosto&&u.job&&u.job.b&&!['pesca','altar'].includes(u.job.b.t)){const lenha=u.job.b.t==='lenha',mina=!!f.pic&&u.job.b.t==='mina',bate=lenha||mina;if(f.pa){f.pa.visible=!bate;f.mac.visible=lenha;if(f.pic)f.pic.visible=mina;}T(f,bate?'machado':'cavar',{ts:rt*(bate?1:1.25),fade:.3});}
   else if(!u.mov){
    // Em paz, de vez em quando o soldado se põe atento e olha em volta.
    if(!tr){u.pT=(u.pT??4+Math.random()*20)-dt;if(u.pT<0){u.at=!u.at;u.pT=u.at?TROPA.dura('atento')/rt:9+Math.random()*22;}}
    T(f,tr?'ocioso':u.at?'atento':'guarda',{ts:rt,fade:.4});}}}
 if(f.vara&&f.vara.on&&!(pesc&&!u.morto))TROPA.guardarVara(f);
 // Fora da tela não gasta; de muito longe, atualiza um quadro sim, outro não.
 u.mdt=(u.mdt||0)+dt;const longe=Math.abs(u.x-cam.x)>cam.d*1.5||Math.abs(u.z-cam.z)>cam.d*1.7;if(!f.root.visible||longe){if(u.mdt>.5){f.mix.update(u.mdt);u.mdt=0;}return;}
 // De perto, a versão caprichada; de longe, a simples.
 if(f.perto)f.perto(cam.d<(LEVE?16:24)&&Math.hypot(u.x-cam.x,u.z-cam.z)<(LEVE?7:14));
 if(cam.d>60&&((u.nq=u.nq??(Math.random()*2|0))+quadroN)%2)return;f.mix.update(u.mdt);u.mdt=0;if(f.mE&&f.pa.visible)TROPA.mirar(f);if(pesc&&!u.morto){if(f.cur==='pescar')TROPA.pescar(f);else if(f.cur==='despejar')TROPA.despejar(f);else TROPA.levarBolsa(f,f.peixes||0);}if(f.br&&u.carga&&u.carga.parent)TROPA.segurar(f,u.carga);if(f.cur==='rastrear'&&f.lan)TROPA.aPrumo(f);else if(u.gP>0)TROPA.lancaPoder(f);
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
 const y=piso(u.x,u.z);f.root.position.set(u.x,y,u.z);f.root.rotation.y=u.face;
 if(u.flash>0){u.flash-=dt;f.body.position.y+=.06;f.body.rotation.x-=.25;}
}

// ---------- Herói do jogador: retrato e poder
const BAR=$('#herois'),HTAG={};
for(const h in HER){const t=document.createElement('div');t.className='htag';t.textContent=HER[h].n;t.hidden=true;$('#labels').append(t);HTAG[h]=t;}
function montarHeroi(){
 const h=J().heroi;BAR.innerHTML='';const d=document.createElement('div');d.className='heroi';d.dataset.h=h;
 d.innerHTML='<button class="rosto" type="button" title="Escolher '+HER[h].n+' (dois cliques: ver no mapa)"><img src="assets/ceramica/rosto-'+HER[h].av+'.webp" alt=""><span class="vida"><i></i></span></button><b>'+HER[h].n+'</b><button class="poder" type="button" title="'+HER[h].d+'">'+HER[h].p+'<small></small></button>';
 BAR.append(d);
 for(const k in HTAG)HTAG[k].style.background='#'+F[HER[k].f].cor.toString(16).padStart(6,'0')+'dd';
}
BAR.addEventListener('click',e=>{const d=e.target.closest('.heroi');if(!d)return;const h=d.dataset.h,u=vivos(x=>x.tipo===h)[0];
 if(e.target.closest('.rosto')){if(u){const t=performance.now();if(t-(d._t||0)<350){cam.tx=u.x;cam.tz=u.z;cam.td=Math.min(cam.td,34);}d._t=t;escolherTropa([u],e.shiftKey);}return;}
 if(e.target.closest('.poder'))poder(h);});
// ---------- O que se vê e ouve quando um herói usa o poder: o gesto dele e, na hora certa, a onda no chão e a luz em quem recebe.
const GESTO={chefe:'podOrdem',menelau:'podCura',ajax:'podEscudo',aquiles:'podFuria',odisseu:'podBusca'},CORP={chefe:0xffc24a,menelau:0xa8e07a,ajax:0x7fc4e8,aquiles:0xff5a30,odisseu:0xf3ead2},ONDAS=[],AGENDA=[];let treme=0;
function onda(x,z,cor,R,dur,at,larg){ONDAS.push({x,z,cor,R,dur,t:-(at||0),larg:larg||1.1});}
function ondas(dt){for(let i=AGENDA.length-1;i>=0;i--)if((AGENDA[i].t-=dt)<=0){const a=AGENDA.splice(i,1)[0];a.fn();}
 for(let i=ONDAS.length-1;i>=0;i--){const o=ONDAS[i];o.t+=dt;if(o.t<0)continue;const k=o.t/o.dur,N=56;if(k>=1){if(o.m){scene.remove(o.m);o.m.geometry.dispose();o.m.material.dispose();}ONDAS.splice(i,1);continue;}
  if(!o.m){const g=new THREE.BufferGeometry(),I=[];g.setAttribute('position',new THREE.BufferAttribute(new Float32Array((N+1)*6),3));for(let j=0;j<N;j++)I.push(j*2,j*2+1,j*2+2,j*2+1,j*2+3,j*2+2);g.setIndex(I);o.m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:o.cor,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}));o.m.frustumCulled=false;o.m.renderOrder=3;scene.add(o.m);}
  // O anel acompanha o relevo.
  const q=1-(1-k)*(1-k),r1=o.R*q,r0=Math.max(0,r1-o.larg*(1.15-k)),p=o.m.geometry.attributes.position;for(let j=0;j<=N;j++){const a=j/N*Math.PI*2,s=Math.sin(a),c=Math.cos(a);for(const[e,r]of[[0,r0],[1,r1]]){const x=o.x+s*r,z=o.z+c*r;p.setXYZ(j*2+e,x,piso(x,z)+.16,z);}}p.needsUpdate=true;o.m.material.opacity=.85*(1-k);}}
const luzes=(u,cor,n,alto)=>{for(let i=0;i<n;i++){const a=Math.random()*6.28,d=.25+Math.random()*.5;VIDA.particula('luz',u.x+Math.cos(a)*d,piso(u.x,u.z)+Math.random()*(alto||1.6),u.z+Math.sin(a)*d,cor);}};
function efeitoPoder(id,h,regs){if(DEST){EVENTOS.push(['w',id,h,regs]);return;}const u=U.find(x=>x.id===id);if(!u||u.morto||!u.fig.root.visible&&u.f!==S.jog)return;const g=TROPA.PODERES[GESTO[h]],cor=CORP[h],som=(n,o)=>SOM.tocar(n,{x:u.x,z:u.z,...o});
 if(u.fig.acts&&TROPA.tem(GESTO[h])){TROPA.tocar(u.fig,GESTO[h],{uma:true,fade:.14});u.gP=g.d;}
 const hora=(t,fn)=>AGENDA.push({t,fn:()=>{if(!u.morto)fn();}}),tropa=()=>exercito(u.f).filter(x=>x!==u&&x.fig.root.visible);
 if(h==='chefe'){hora(.55,()=>{som('comando',{vol:.5,dur:2.5});luzes(u,cor,8,3.2);});hora(g.hora,()=>{onda(u.x,u.z,cor,13,.9);som('corneta',{vol:.4,dur:2.5});for(const x of tropa()){luzes(x,cor,4);VIDA.golpe(x.x,x.z,false);}});}
 else if(h==='menelau'){hora(.25,()=>som('cura',{vol:.65,dur:4}));hora(g.hora,()=>{onda(u.x,u.z,cor,15,1.3);onda(u.x,u.z,0xfff0b0,15,1.3,.22,.6);for(const x of[u,...tropa()]){const at=Math.hypot(x.x-u.x,x.z-u.z)*.05;AGENDA.push({t:Math.min(at,1.2),fn:()=>{if(x.morto)return;luzes(x,cor,9,2.2);if(x.curou>.05&&meu(x))DANOS.push({x:x.x,z:x.z,v:N10(x.curou),b:0,cura:true,t:0,o:0});x.curou=0;}});}});}
 else if(h==='ajax'){hora(g.hora,()=>{som('escudo',{vol:.8,dur:2,int:0});som('tropa-cai',{vol:.5,dur:1.2,int:0});onda(u.x,u.z,0xd9b27a,7,.6,0,1.6);onda(u.x,u.z,cor,14,1,.08);for(let i=0;i<14;i++){const a=i/14*6.28;VIDA.particula('poeira',u.x+Math.cos(a)*1.3,piso(u.x,u.z)+.2,u.z+Math.sin(a)*1.3);}if(!reduced&&Math.hypot(u.x-cam.x,u.z-cam.z)<cam.d)treme=.35;for(const x of tropa())luzes(x,cor,5);});}
 else if(h==='aquiles'){hora(.45,()=>{SOM.voz(u,'grito');som('provocacao',{vol:.5,dur:2.2});});hora(g.hora,()=>{som('espada',{vol:.6,dur:1.5,int:0});onda(u.x,u.z,cor,9,.7,0,1.5);onda(u.x,u.z,0xffc24a,6,.6,.1,.7);luzes(u,cor,18,2.4);for(let i=0;i<10;i++)VIDA.particula('faisca',u.x,piso(u.x,u.z)+2,u.z);});}
 else if(h==='odisseu'){hora(g.hora,()=>{som('revelar',{vol:.65,dur:3.5});onda(u.x,u.z,cor,18,1.6,0,.8);luzes(u,cor,8,2);regs.forEach((i,k)=>{const r=REG[i];if(r)for(const a of[0,.45])onda(r.x,r.z,0xffe9a8,11,1.7,.35+k*.18+a,1.4);});});}}
// Enquanto o poder dura: fogo em volta de Aquiles e brilho nos pés de quem está sob a ordem ou o escudo.
let tAura=0;function auras(dt){tAura-=dt;if(tAura>0||dt<=0)return;tAura=.09;for(const f of GREGOS){const p=pod(f);if(p.furia>0){const u=vivos(x=>x.tipo==='aquiles'&&x.f===f)[0];if(u&&u.fig.root.visible&&!(u.preso>1.4)){luzes(u,0xff5a30,2,1.4);if(Math.random()<.5)luzes(u,0xffc24a,1,1.8);}}
  if(p.ordem>0)for(const x of exercito(f))if(x.mov&&x.fig.root.visible&&Math.random()<.25)VIDA.particula('poeira',x.x,piso(x.x,x.z)+.15,x.z);}}
function poder(h){if(HER[h].f!==S.jog)return;if(NET==='c'){mandar({c:'pd'});return;}
 const u=vivos(x=>x.tipo===h)[0];if(!u||S.cd[h]>0||!S.jogando||S.cena)return;
 // Tempo do gesto por conta da casa: o efeito dura os 10 segundos inteiros depois dele.
 const GP=TROPA.PODERES[GESTO[h]],vistas=[];u.preso=GP.d*.92;u.atkT=-1;u.kx=u.kz=0;
 if(h==='chefe'){S.ordem=10+GP.hora;banner('Agamêmnon: avante!');}
 else if(h==='ajax'){S.escudo=10+GP.hora;banner('Ájax ergue o escudo de sete couros');}
 else if(h==='aquiles'){S.furia=10+GP.d;banner('A fúria de Aquiles');}
 else if(h==='odisseu'){// Só o anel de terras escondidas mais perto das suas.
  const viu=new Set(donos().map(r=>r.i));let anel=[...viu];while(anel.length&&!vistas.length){const prox=[];for(const i of anel)for(const a of ADJ[i])if(!viu.has(a)){viu.add(a);prox.push(a);if(!REG[a].explorado)vistas.push(a);}anel=prox;}
  const n=vistas.length;for(const i of vistas)REG[i].explorado=true;recolor();painelSujo=true;banner(n?'Os batedores de Odisseu voltam':'Não há mais terras escondidas por perto');if(n)log('Odisseu revela '+n+' terra'+(n>1?'s':'')+'.','o');}
 else if(h==='menelau'){exercito(S.jog).forEach(x=>{x.curou=x.max-x.hp;x.hp=x.max;});banner('Por Esparta!');log('Menelau reanima o exército: todos curados.','g');}
 S.cd[h]=HER[h].cd;hudHerois();cada(()=>efeitoPoder(u.id,h,vistas));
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
  {n:'Recolher os homens',d:'+3 aldeões, −20 de comida',f:()=>{J().comida=Math.max(0,J().comida-20);const rb=REG[RI('Cabo Sigeu')];for(let k=0;k<3;k++)unidade('aqueu',rb.x+rnd()*2,rb.z+rnd()*2,{f:S.jog});return'Os náufragos se juntam ao seu povo.';}},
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
 const qm=el.querySelector('.quem');qm.querySelector('img').src='assets/ceramica/rosto-'+q.av+'.webp';qm.querySelector('span').textContent='Você é '+q.n+', rei de '+J().n;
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
 $('#over').firstElementChild.innerHTML=vitoria?'<h1>Troia caiu</h1><p>No ano '+S.ano+', '+(quem===S.jog?'seus guerreiros levaram':'os guerreiros de '+F[quem].n+' levaram')+' o cavalo de madeira até os portões e seguraram o lugar por duas estações. O que o cerco não fez, um truque fez.</p><p>O cavalo vale +50 de glória. '+(rank[0][0]===S.jog?'Você é o rei mais glorioso diante de Troia.':'O rei mais glorioso é '+HER[F[rank[0][0]].heroi].n+', de '+F[rank[0][0]].n+'.')+'</p>'+lista+'<button id="go" type="button">Continuar olhando o mapa</button>':'<h1>Derrota</h1><p>'+quem+'</p>'+lista+'<button id="go" type="button" onclick="location.reload()">Tentar de novo</button>';
 if(vitoria)$('#go').onclick=()=>{$('#over').hidden=true;};
 objetivo();
}


// ---------- Sons: os arquivos da biblioteca do jogo (assets/audio/sfx, Pixabay) e alguns sintetizados na hora (machado, martelo, vento).
// O volume cai com a distância até o ponto que a câmera olha; cada som tem um intervalo mínimo para não virar ruído.
const SOM=(()=>{
 const KEY='ilia-audio-enabled-v1';let ligado=true;try{const v=localStorage.getItem(KEY);if(v!==null)ligado=JSON.parse(v);}catch(e){}
 // Volumes de 0 a 100, guardados no navegador: geral, golpes e avisos, vozes, mar e vento.
 const VKEY='ilia-volume-v1',VOL={geral:70,efeitos:100,vozes:100,ambiente:100};try{const v=JSON.parse(localStorage.getItem(VKEY)||'{}');for(const k in VOL)if(Number.isFinite(v[k]))VOL[k]=Math.min(100,Math.max(0,v[k]));}catch(e){}
 const ganho=k=>(VOL[k]/100)**1.6;let falas=null;
 function acertar(){if(!ctx)return;const n=ctx.currentTime;mestre.gain.setTargetAtTime(ligado?ganho('geral'):0,n,.05);efeitos.gain.setTargetAtTime(.8*ganho('efeitos'),n,.05);falas.gain.setTargetAtTime(.8*ganho('vozes'),n,.05);amb.gain.setTargetAtTime(ganho('ambiente'),n,.05);}
 function volume(k,v){VOL[k]=v;if(k==='geral'&&v>0&&!ligado){ligado=true;try{localStorage.setItem(KEY,'true');}catch(e){}botao();}try{localStorage.setItem(VKEY,JSON.stringify(VOL));}catch(e){}abrir();acertar();}
 let ctx=null,mestre=null,efeitos=null,amb=null,musica=null;const buf={},carregando={},ultimo={};
 const BASE='../assets/audio/sfx/';
 // Sons próprios da Tróade, escolhidos por ele; os outros modos seguem com os de sfx.
 const PROPRIO=new Set(['marcha','feito','caixa','favor','queda','acampamento','descoberta']);
 function abrir(){if(ctx)return ctx;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;ctx=new AC();setTimeout(()=>vozesCarregar(),0);
  mestre=ctx.createGain();mestre.gain.value=ligado?ganho('geral'):0;mestre.connect(ctx.destination);
  efeitos=ctx.createGain();efeitos.gain.value=.8*ganho('efeitos');efeitos.connect(mestre);falas=ctx.createGain();falas.gain.value=.8*ganho('vozes');falas.connect(mestre);amb=ctx.createGain();amb.gain.value=ganho('ambiente');amb.connect(mestre);
  for(const n of['espada','lanca','escudo','flecha','tropa-cai','comando','marcha','descoberta','acampamento','feito','cronica','encontro','caixa','favor','corneta','troianos','tambores-guerra','revelar','deus-atena','peste','vitoria','queda','tambores-longe'])carregar(n);
  ambiente();return ctx;}
 function carregar(n){if(buf[n]||carregando[n])return;carregando[n]=1;fetch((PROPRIO.has(n)?'../assets/audio/troade/':BASE)+n+'.mp3').then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(a=>ctx.decodeAudioData(a)).then(b=>{buf[n]=b;}).catch(()=>{});}
 // Volume pela distância até o centro da tela (e um pouco pelo zoom).
 const _p=new THREE.Vector3();
 function perto(x,z){if(x===undefined)return 1;_p.set(x,Math.max(0,altura(x,z)),z).project(camera);const m=Math.max(Math.abs(_p.x),Math.abs(_p.y));if(_p.z>1||m>1.05)return 0;
  return (1-.45*m*m)*Math.max(.35,Math.min(1,46/cam.d));}
 function tocar(n,o={}){if(DEST){if(o.x===undefined)EVENTOS.push(['s',n,o.vol??.6,o.dur,o.int??.15]);return;}try{tocar0(n,o);}catch(e){}}
 // Sons que ele pediu mais baixos (31/12).
 const BAIXO={corneta:.55,troianos:.55,vitoria:.55};
 function tocar0(n,o){if(!ctx||!ligado)return;const g0=(o.vol??.6)*(BAIXO[n]||1)*perto(o.x,o.z);if(g0<.03)return;
  const agora=ctx.currentTime;if(ultimo[n]&&agora-ultimo[n]<(o.int??.15))return;ultimo[n]=agora;
  if(SINT[n])return SINT[n](g0);const b=buf[n];if(!b)return;
  const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;s.playbackRate.value=o.tom??(PROPRIO.has(n)&&n!=='marcha'?1:.94+Math.random()*.12);g.gain.value=g0;if(o.corte){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=o.corte;s.connect(f);f.connect(g);}else s.connect(g);g.connect(efeitos);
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
  if(t>proxLenha){const l=[];for(const r of REG)if(r.explorado)for(const b of r.ed)if(b.pronto&&b.t==='lenha'&&b.tr.some(u=>u&&u.noPosto)&&perto(b.slot.x,b.slot.z)>0)l.push(b);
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
  // Madeira que racha e desaba.
  quebra:g=>{const t=ctx.currentTime+.01;for(let i=0;i<7;i++)madeira(g*(1-i*.1)*(.7+Math.random()*.4),t+[0,.05,.13,.26,.34,.55,.72][i]+Math.random()*.03,[120+Math.random()*90,310+Math.random()*120,620+Math.random()*200],.16,1500);pancada(g*.5,420,.8,.5,70);},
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
  if(gMar){const dc=Math.abs(costa(cam.x,cam.z));gMar.gain.value+=((.3*(1-Math.min(1,Math.max(0,(dc-4)/45)))*(1-Math.min(.6,(cam.d-30)/150)))-gMar.gain.value)*.05;}
  if(gVento){const alvo=.018+Math.min(.05,cam.d/2600)+(inverno()?.05:0)+Math.sin(t/3100)*.008;gVento.gain.value+=(alvo-gVento.gain.value)*.03;fVento.frequency.value=380+Math.sin(t/1700)*120+(inverno()?160:0);}}
 function alternar(){ligado=!ligado;try{localStorage.setItem(KEY,JSON.stringify(ligado));}catch(e){}abrir();acertar();botao();}
 function botao(){const b=$('#som');if(b){b.setAttribute('aria-label',ligado?'Som ligado':'Som desligado');b.setAttribute('aria-pressed',String(ligado));b.classList.toggle('on',ligado);}for(const v of document.querySelectorAll('.vsom'))v.classList.toggle('on',ligado);}
 // O navegador só libera áudio depois de um gesto do jogador.
 addEventListener('pointerdown',()=>abrir(),{once:true});addEventListener('keydown',()=>abrir(),{once:true});
 // Ordem de andar: só passos na terra.
 const passos=()=>DEST?DUELO&&EVENTOS.push(['p']):tocar('marcha',{vol:.5,int:2.5});
 // ---- Vozes dos bonecos: gravações em ../assets/audio/vozes/<grupo>/<fala>-<n>.mp3, listadas em vozes.json.
 // Sem o arquivo, a fala simplesmente não toca. Uma fala por vez; gritos e mortes com intervalo próprio.
 const VDIR='../assets/audio/vozes/',GRUPO={chefe:'agamemnon'},vbuf={},vult={};let VMAN=null,falaAte=0,falando=null,perigoAte=0;
 const VINT={atacados:25,comida:25,fome:25,frio:25,escolher:3,mover:6,atacar:6,pronto:2,explorar:1.5,grito:1.6,dor:1.2,morte:.5};
 function vozesCarregar(){if(VMAN)return;VMAN={};fetch(VDIR+'vozes.json').then(r=>r.ok?r.json():{}).then(m=>{VMAN=m||{};
  for(const k in VMAN){const L=Array.isArray(VMAN[k])?VMAN[k].map(a=>k.split('/')[0]+'/'+a):Array.from({length:+VMAN[k]||0},(_,i)=>k+'-'+(i+1)+'.mp3');VMAN[k]=L.length;
   L.forEach((arq,i)=>{const n=k+'-'+(i+1);fetch(VDIR+arq).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(a=>ctx.decodeAudioData(a)).then(b=>{vbuf[n]=aparar(b);}).catch(()=>{});});}}).catch(()=>{});}
 // Gravação caseira: corta o silêncio do começo e do fim e leva o pico a 90%.
 function aparar(b){let pk=0;const C=[];for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);C.push(d);for(let i=0;i<d.length;i++)pk=Math.max(pk,Math.abs(d[i]));}
  if(pk<.001)return b;const th=pk*.06,sr=b.sampleRate,d0=C[0];let i0=0,i1=d0.length-1;while(i0<i1&&C.every(d=>Math.abs(d[i0])<th))i0++;while(i1>i0&&C.every(d=>Math.abs(d[i1])<th))i1--;
  i0=Math.max(0,i0-(sr*.04|0));i1=Math.min(d0.length-1,i1+(sr*.18|0));const n=i1-i0+1,o=ctx.createBuffer(b.numberOfChannels,n,sr),k=.9/pk,fi=sr*.12|0;
  C.forEach((d,c)=>{const q=o.getChannelData(c);for(let i=0;i<n;i++)q[i]=d[i0+i]*k*Math.min(1,(n-i)/fi);});return o;}
 function voz(u,fala,o={}){if(!ctx||!ligado||!u||DEST)return;const perigo=u.tipo==='aviso',g=GRUPO[u.tipo]||u.tipo,k=g+'/'+fala,n=VMAN&&VMAN[k];if(!n)return;
  const t=ctx.currentTime,fala1=!['grito','dor','morte'].includes(fala);if(fala1&&t<falaAte&&(!perigo||t<perigoAte)){if(perigo&&!o.dep)setTimeout(()=>voz(u,fala,{...o,dep:1}),(falaAte-t)*1000+350);return;}if(vult[fala]&&t-vult[fala]<VINT[fala])return;
  const g0=(o.vol??.85)*(fala1?1:perto(u.x,u.z));if(g0<.05)return;
  const b=vbuf[k+'-'+(1+(Math.random()*n|0))];if(!b)return;vult[fala]=t;if(fala1){falaAte=t+b.duration;if(perigo){perigoAte=falaAte;if(falando)try{falando.stop();}catch(e){}}}
  const s=ctx.createBufferSource(),gn=ctx.createGain();s.buffer=b;s.playbackRate.value=fala1?1:.95+Math.random()*.1;gn.gain.value=g0;s.connect(gn);gn.connect(falas);s.start(t);if(fala1)falando=s;return true;}
 // Aviso ao jogador, sem distância: "Estamos sendo atacados". No duelo, vai para a tela de quem é avisado.
 const aviso=k=>{if(DEST){if(DUELO)EVENTOS.push(['v',k]);return;}voz({tipo:'aviso'},k,{vol:.95});};
 return{VOL,volume,falando:()=>!!ctx&&ctx.currentTime<falaAte,perigoHa:()=>ctx&&perigoAte?ctx.currentTime-perigoAte:1e9,temVoz:u=>!!(VMAN&&VMAN[(GRUPO[u.tipo]||u.tipo)+'/escolher']),ligado:()=>ligado,niveis:()=>ctx&&[mestre,efeitos,falas,amb].map(g=>+g.gain.value.toFixed(3)),tocar,passos,quadro,alternar,botao,abrir,voz,vozesCarregar,aviso,vozes:()=>Object.fromEntries(Object.entries(vbuf).map(([k,b])=>[k,+b.duration.toFixed(2)]))};
})();
SOM.botao();
// ---------- Sugestões do herói: a mesma frase para todos, na voz de quem o jogador escolheu. Uma de cada vez, com intervalo, e nunca por cima de um aviso de perigo.
const CONSELHO=(()=>{const KEY='ilia-sugestoes-v1',GERAL=28,IGUAL=100,FIRME=4;let on=true,espera=22;try{on=localStorage.getItem(KEY)!=='nao';}catch(e){}
 const taxa=k=>(J().rate&&J().rate[k])||0,erguendo=(...t)=>REG.some(r=>r.dono===S.jog&&r.ed.some(b=>t.includes(b.t)&&!b.pronto)),gastaLenha=()=>pop()*QUEIMA*(S.est===3?DUR-S.tEst:DUR);
 const L=[
  {k:'comida',t:'Precisamos de mais comida!',ico:'comida',se:()=>taxa('comida')<0&&J().comida<30-taxa('comida')*20&&!erguendo('pesca','fazenda')},
  {k:'lenha',t:'Vamos juntar lenha!',ico:'madeira',se:()=>(S.est===2&&S.tEst>DUR*.35||S.est===3)&&J().madeira+Math.max(0,taxa('madeira')+(S.est===3?pop()*QUEIMA:0))*DUR*.5<gastaLenha()&&!erguendo('lenha')},
  {k:'ociosos',t:'Tem gente sem trabalho!',ico:'pop',se:()=>ociosos().length>=3},
  {k:'tendas',t:'Faltam tendas!',ico:'pop',se:()=>pop()>=cap()&&!erguendo('tenda')},
  {k:'bronze',t:'Precisamos de bronze!',ico:'bronze',se:()=>temQuartel()&&J().bronze<precoHop(S.jog)&&taxa('bronze')<.1&&!erguendo('mina')},
  {k:'soldados',t:'Vamos treinar soldados!',ico:'guerra',se:()=>quartelPronto(S.jog)&&exercito(S.jog).length<5+S.ano&&J().bronze>=precoHop(S.jog)+4&&!J().filaHop&&pop()<cap()},
  {k:'terras',t:'Vamos tomar mais terras!',ico:'terra',se:()=>donos().length<4+S.ano&&J().comida>=custoOcupar(S.jog)+25&&!REG.some(r=>r.ocupar>=0&&r.ocupante===S.jog)&&REG.some(r=>!r.dono&&r.explorado&&r.i!==ILION&&adjDe(r.i)&&alcanca(r.i))}];
 const E={};
 function ver(dt){if(!dt||!on||!S.jogando||S.fim||S.cena||!S.jog)return;espera-=dt;for(const d of L){const e=E[d.k]||(E[d.k]={firme:0,ate:0});e.ate-=dt;e.firme=d.se()?e.firme+dt:0;}
  if(espera>0||SOM.falando()||SOM.perigoHa()<7)return;const h=vivos(u=>u.f===S.jog&&heroi(u))[0];if(!h)return;
  const d=L.find(d=>E[d.k].firme>=FIRME&&E[d.k].ate<=0);if(!d)return;E[d.k].ate=IGUAL;espera=GERAL;SOM.voz(h,'dica-'+d.k,{vol:.8});log(HER[J().heroi].n+': “'+d.t+'”','o',{ico:d.ico});}
 return{ver,ligado:()=>on,ligar:v=>{on=v;try{localStorage.setItem(KEY,v?'sim':'nao');}catch(e){}},L,E,pressa:v=>{espera=v;}};})();
// Botão do som: abre os volumes. Soltar um controle toca uma amostra dele.
{const b=$('#som'),el=document.createElement('div');el.id='volumes';el.hidden=true;el.setAttribute('role','group');el.setAttribute('aria-label','Volume do som');
 const L=[['geral','Volume geral'],['efeitos','Batalhas e avisos'],['vozes','Vozes'],['ambiente','Mar, vento e fogueira']];
 el.innerHTML=L.map(([k,n])=>'<label><span>'+n+'<output>'+SOM.VOL[k]+'</output></span><input type="range" min="0" max="100" step="5" value="'+SOM.VOL[k]+'" data-v="'+k+'"></label>').join('')+'<label class="lig"><input type="checkbox" id="dicas"'+(CONSELHO.ligado()?' checked':'')+'>Sugestões do herói</label><button type="button"></button>';document.body.append(el);
 const mudo=el.querySelector('button'),diz=()=>{mudo.textContent=SOM.ligado()?'Desligar todo o som':'Ligar o som';},abre=(v,de=b)=>{el.hidden=!v;b.setAttribute('aria-expanded',String(v));if(v){diz();const r=de.getBoundingClientRect();el.style.top=r.bottom+12+'px';el.style.right=Math.max(8,innerWidth-r.right-60)+'px';}};
 b.title='Som e volume';b.setAttribute('aria-expanded','false');b.addEventListener('click',()=>abre(el.hidden));
 // O mesmo botão na janela inicial, antes de a partida começar.
 for(const v of document.querySelectorAll('.vsom'))v.addEventListener('click',()=>abre(el.hidden,v));
 el.addEventListener('input',e=>{if(e.target.id==='dicas'){CONSELHO.ligar(e.target.checked);return;}const k=e.target.dataset.v;SOM.volume(k,+e.target.value);e.target.previousElementSibling.querySelector('output').textContent=e.target.value;diz();});
 el.addEventListener('change',e=>{if(e.target.id==='dicas'){e.target.blur();return;}const k=e.target.dataset.v;if(k==='geral'||k==='efeitos')SOM.tocar('espada',{vol:.5});else if(k==='vozes')SOM.aviso('atacados');e.target.blur();});
 mudo.addEventListener('click',()=>{SOM.alternar();diz();});
 addEventListener('pointerdown',e=>{if(!el.hidden&&!el.contains(e.target)&&!b.contains(e.target)&&!e.target.closest('.vsom'))abre(false);});addEventListener('keydown',e=>{if(e.key==='Escape'&&!el.hidden){abre(false);e.stopImmediatePropagation();}},true);}

// ---------- Vida no mapa: gaivotas na costa, fumaça das fogueiras, poeira e faíscas no combate.
const VIDA=(()=>{
 // Partículas: sprites com textura macia, num grupo só.
 const texMacia=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,30);g.addColorStop(0,'#fff');g.addColorStop(.5,'#ffffff88');g.addColorStop(1,'#fff0');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
 const PART=[],LIVRES=[];
 function particula(tipo,x,y,z,cor){
  let p=LIVRES.pop();if(!p){p={s:new THREE.Sprite(new THREE.SpriteMaterial({map:texMacia,transparent:true,depthWrite:false}))};scene.add(p.s);}
  p.tipo=tipo;p.t=0;p.s.visible=true;p.s.position.set(x,y,z);const m=p.s.material;
  if(tipo==='fumaca'){m.color.setHex(0x8c8a86);p.vida=4+Math.random()*2;p.v=[(Math.random()-.5)*.25+.25,.9+Math.random()*.3,(Math.random()-.5)*.25];p.t0=.5;p.t1=2.6;p.op=.42;}
  else if(tipo==='poeira'){m.color.setHex(0xb59a72);p.vida=.9;p.v=[(Math.random()-.5)*1.6,.6+Math.random()*.5,(Math.random()-.5)*1.6];p.t0=.3;p.t1=1.2;p.op=.55;}
  // Luz dos poderes: sobe devagar e soma brilho.
  else if(tipo==='luz'){m.color.setHex(cor);p.vida=.7+Math.random()*.5;p.v=[(Math.random()-.5)*.4,1.3+Math.random()*1.2,(Math.random()-.5)*.4];p.t0=.42;p.t1=.1;p.op=.9;}
  else{m.color.setHex(0xffd27a);p.vida=.35;p.v=[(Math.random()-.5)*7,2+Math.random()*3,(Math.random()-.5)*7];p.t0=.12;p.t1=.05;p.op=1;}
  m.blending=tipo==='luz'?THREE.AdditiveBlending:THREE.NormalBlending;m.opacity=p.op;PART.push(p);}
 function golpe(x,z,metal){const y=chao(x,z);for(let i=0;i<3;i++)particula('poeira',x+(Math.random()-.5)*.6,y+.15,z+(Math.random()-.5)*.6);if(metal)for(let i=0;i<5;i++)particula('faisca',x,y+1.3,z);}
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
function simular(dt){vigiaMapa(dt);regras(dt);for(const u of U.slice())passo(u,dt);separar(dt);cercar();}
function frame(now){
 requestAnimationFrame(frame);
 const passou=Math.max(0,(now-last)/1000),raw=Math.min(.05,passou);last=Math.max(last,now);const dt=correndo()?raw*S.vel:0;if(recSujo){recSujo=false;recolor();}
 // Câmera.
 const pan=cam.d*.9*raw;if(keys.has('w')||keys.has('arrowup'))cam.tz-=pan;if(keys.has('s')||keys.has('arrowdown'))cam.tz+=pan;if(keys.has('a')||keys.has('arrowleft'))cam.tx-=pan;if(keys.has('d')||keys.has('arrowright'))cam.tx+=pan;
 cam.tx=clamp(cam.tx,-104*K,98*K);cam.tz=clamp(cam.tz,-74*K,80*K);
 const k=1-Math.exp(-raw*8);cam.x=lerp(cam.x,cam.tx,k);cam.z=lerp(cam.z,cam.tz,k);cam.d=lerp(cam.d,cam.td,k);
 const pa=inclina(cam.d),hy=Math.max(0,altura(cam.x,cam.z));camera.position.set(cam.x,hy+cam.d*Math.sin(pa),cam.z+cam.d*Math.cos(pa));camera.lookAt(cam.x,hy+(1-pa/.84)*2.2,cam.z);if(treme>0){treme=Math.max(0,treme-raw);camera.position.y+=Math.sin(now/17)*treme*.5;camera.position.x+=Math.sin(now/23)*treme*.35;}
 sun.position.set(cam.x-40,85,cam.z+30);sun.target.position.set(cam.x,0,cam.z);const sc=clamp(cam.d*1.15,40,110);Object.assign(sun.shadow.camera,{left:-sc,right:sc,top:sc*.8,bottom:-sc*.8});sun.shadow.camera.updateProjectionMatrix();
 scene.fog.near=cam.d*1.25;scene.fog.far=cam.d*3.4;
 // Regras e gente.
 if(dt>0){if(NET==='c')quadroConvidado(dt);else if(NET==='a'){for(let r=Math.min(.3,passou);r>.001&&correndo();r-=.05)simular(Math.min(.05,r));}else simular(dt);}
 quadroN++;for(const u of U){animar(u,dt);if(u.tocha||u.fig.toc)naMao(u,now);const m=u.noPosto&&!u.morto&&u.job&&u.job.kind==='obra'&&!(u.gP>0);if(m||u.fig.mar)martelo(u,m);}
 pontesQuadro(now);cavalosQuadro();
 for(const gd of GUARDAS){gd.ph+=raw;if(gd.fig.mix){gd.fig.mix.update(raw);gd.fig.root.rotation.y=-Math.PI/4+Math.sin(gd.ph*.25)*.5;continue;}gd.fig.armR.rotation.x=-.35;gd.fig.hand.rotation.x=.35;gd.fig.body.rotation.y=Math.sin(gd.ph*.4)*.3;}
 for(const u of U){const r=u.f===S.jog?-1:regiaoEm(u.x,u.z);u.fig.root.visible=!u.dentro&&!(u.naMina&&!u.morto)&&(u.morto||r<0||REG[r].explorado);}
 for(const b of ARDEM)chamar(b,now);pedras(raw);cinzas(raw);ondas(dt);auras(dt);
 if(quadroN%5===0)desenharVisao();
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
 hudT-=raw;if(hudT<=0){hudT=.25;hud();CONSELHO.ver(dt>0?.25:0);}
}
const hexc=f=>'#'+F[f].cor.toString(16).padStart(6,'0');
function hud(){
 if(!S.jog)return;const jg=J();
 for(const k of['comida','madeira','bronze','gloria']){{const l=NET==='c'?limites(S.jog):jg.lim||limites(S.jog),el=$('#r-'+k),n=Math.floor(jg[k]),h=k==='gloria'?''+n:n+'<i>/'+l[k]+'</i>';if(el._h!==h){el._h=h;el.innerHTML=h;el.parentNode.parentNode.classList.toggle('cheio',k!=='gloria'&&n>=l[k]);}}const v=(jg.rate&&jg.rate[k])||0,el=$('#d-'+k);el.textContent=(v>=0?'+':'')+v.toFixed(1)+'/s';el.classList.toggle('neg',v<0);}
 $('#r-pop').textContent=pop()+'/'+cap();$('#d-pop').textContent=ociosos().length+' sem trabalho';
 $('#s-name').textContent=ESTACOES[S.est]+', ano '+S.ano;$('#s-bar').style.width=(S.tEst/DUR*100)+'%';
 const at=$('#atena');at.disabled=jg.gloria<40||S.atena>0;at.classList.toggle('on',S.atena>0);{const x=S.atena>0?Math.ceil(S.atena)+'s':'',e=$('#at-t');if(e.textContent!==x)e.textContent=x;}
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
ESC.innerHTML=GREGOS.map(f=>{const c=F[f],h=HER[c.heroi];return '<button type="button" class="povo" data-f="'+f+'" style="--c:'+hexc(f)+'" aria-label="'+h.n+', '+c.n+'"><img src="assets/ceramica/rosto-'+h.av+'.webp" alt=""><span>'+h.n+'<small>'+c.n+'</small></span></button>';}).join('');
// Clicar num rosto só mostra o líder; quem confirma é o botão. Sozinho, a partida começa; no duelo, avisa a outra pessoa.
const ICO_FORCA={mic:'bronze',esp:'pop',sal:'barricada',fti:'guerra',ita:'troca'};let VISTO='fti';
function verLider(f){VISTO=f;const c=F[f],h=HER[c.heroi],duelo=salaSt==='escolha',t=duelo&&TXD[f]||[],img=n=>'<img src="assets/ceramica/'+n+'.webp" alt="">',li=(ico,b,x,k)=>'<div class="ldl'+(k||'')+'">'+img(ico)+'<div><b>'+b+'</b>'+x+'</div></div>',dele=duelo&&PK.ele===f,seu=duelo&&PK.eu===f,box=$('#lider');
 box.style.setProperty('--c',hexc(f));
 box.innerHTML=img('rei-'+h.av)+'<div class="ldt"><h2>'+h.n+'</h2><div class="de">'+img('povo-'+f)+(f==='fti'?'Príncipe de ':'Rei de ')+c.n+'</div>'+li(duelo&&f==='ita'?'explorar':ICO_FORCA[f],'Força',t[0]||c.forca)+li('fome','Fraqueza',t[1]||c.fraq,' fraca')+li('rosto-'+h.av,'Poder: '+h.p,h.d)
  +'<button type="button" id="jogar"'+(dele||seu?' disabled':'')+'>'+(dele?'O outro jogador escolheu este':seu?'Pronto. Esperando o outro jogador…':duelo?'Estou pronto':'Jogar com '+h.n)+'</button></div>';
 for(const b of ESC.children){b.setAttribute('aria-pressed',b.dataset.f===f);b.disabled=duelo&&PK.ele===b.dataset.f;}}
ESC.addEventListener('click',e=>{const b=e.target.closest('.povo');if(b&&!b.disabled)verLider(b.dataset.f);});
$('#lider').addEventListener('click',e=>{if(!e.target.closest('#jogar'))return;if(salaSt==='escolha'){escolherPovo(VISTO);return;}
 if(S.jogando)return;S.jog=VISTO;iniciar();entrarNoJogo();});
function entrarNoJogo(){document.documentElement.classList.remove('inicio');montarReis();montarHeroi();
 $('#over').hidden=true;$('#reis').hidden=false;$('#base').hidden=false;S.jogando=true;painelSujo=true;hud();
 log('Ano 1 da guerra. '+HER[J().heroi].n+' desembarca com o povo de '+J().n+'.','o');
 SOM.abrir();SOM.tocar('corneta',{vol:.45,dur:4});setTimeout(()=>SOM.tocar('acampamento',{vol:.3,dur:3}),900);}
// ---------- Duelo online: dois jogadores, cada um no seu computador (a ligação está em duelo-rede.js).
// O anfitrião roda a partida e manda, dez vezes por segundo, só o que mudou. O convidado desenha e manda as ordens,
// que o anfitrião confere e executa do ponto de vista dele, com as mesmas funções do jogo de um só.
const FI=['mic','esp','sal','fti','ita','t'],TI=Object.keys(STATS),EI=Object.keys(ED),JI=['','trab','explorar','voltar','treinar','levar','obra','cavalo'];
const int=v=>Math.round(v),num0=(v,a,b)=>clamp(Number.isFinite(+v)?+v:0,a,b),escT=t=>String(t).slice(0,300).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mandar=o=>REDE.enviar(Object.assign({k:'o'},o));
function comecarDuelo(eu,ele){
 const conv=REDE.papel==='convidado';DUELO={eu,ele,conv};NET=conv?'c':'a';GREGOS.splice(0,GREGOS.length,...(conv?[ele,eu]:[eu,ele]));
 for(const r of REG)if(r.camp&&!GREGOS.includes(r.camp))r.camp=null;
 S.jog=eu;iniciar();for(const f of GREGOS)Object.assign(F[f],{estado:'guerra',rel:-100});
 if(conv){for(const u of U)scene.remove(u.fig.root);U.length=0;}
 $('#speed').hidden=true;velocidade(1);entrarNoJogo();banner(F[eu].n+' contra '+F[ele].n);
 log('Duelo: tome o acampamento de '+HER[F[ele].heroi].n+' ou leve o cavalo até os portões de Troia. Há trégua entre vocês no primeiro ano.','t',{r:F[ele].camp,ico:'guerra'});
 if(!conv){relogioEscondido();setInterval(mandarQuadro,100);}
}
// ---- Anfitrião
const ENV={u:new Map(),r:[],t:0};
function serU(u){const j=u.job;return[u.id,TI.indexOf(u.tipo),FI.indexOf(u.f),int(u.x*100),int(u.z*100),int(u.face*50),int(u.hp*100),int(u.max*100),int(u.atk*100),
 (u.mov?1:0)|(u.emLuta?2:0)|(u.defende?4:0)|(u.morto?8:0)|(u.noPosto?16:0)|(u.marcha?32:0)|(u.solto?64:0)|(u.atkT>=0?128:0)|(u.levou>0?256:0)|(u.mira?512:0)|(u.raid&&u.raid.fase!=='volta'?1024:0)|(u.lado>0?2048:0)|(u.dentro?4096:0)|(u.tocha?8192:0)|(u.naMina?16384:0)|(u.leva?32768:0),
 u.foco&&!u.foco.morto?u.foco.id:0,int(u.posto.x*10),int(u.posto.z*10),u.casa,u.raid?u.raid.r:-1,j?JI.indexOf(j.kind):0,j&&j.b?EI.indexOf(j.b.t):-1,u.nome?NOMESH.indexOf(u.nome):-1];}
function serR(r,f){return[r.i,FI.indexOf(r.dono),r.ocupar<0?-1:int(r.ocupar*50),FI.indexOf(r.ocupante),r.toma?[FI.indexOf(r.toma.f),int(r.toma.p*50),r.toma.parado?1:0]:0,
 r.ed.map(b=>[r.slot.indexOf(b.slot),EI.indexOf(b.t),int(b.prog*25),b.pronto?1:0,b.pronto?b.tr.length:naObra(b).length,int((b.fogo||0)*20),b.brasa>0?1:0]),r.expl[f]?1:0,r.bate[f]?1:0,r.barr?int(r.barr.hp):-1,FI.indexOf(r.barrAtk),int((r.barrAng||0)*10),r.abrigo?1:0,(p=>p?[int(p.prog*50),p.pronto?1:0,p.fogo?Math.max(1,int(p.fogo*20)):0,FI.indexOf(p.f),naObra(p).length]:0)(PONTES[r.i]),r.obBarr?[int(r.obBarr.prog*25),naObra(r.obBarr).length]:0];}
function mandarQuadro(){
 if(!DUELO||S.fim||!REDE.aberto||REDE.cheio())return;ENV.t=performance.now();const f=DUELO.ele,c=F[f],us=[],rs=[],x=[],tem=new Set();
 for(const u of U){tem.add(u.id);const a=serU(u),s=a.join();if(ENV.u.get(u.id)!==s){ENV.u.set(u.id,s);us.push(a);}}
 for(const id of ENV.u.keys())if(!tem.has(id)){ENV.u.delete(id);x.push(id);}
 REG.forEach((r,i)=>{const a=serR(r,f),s=JSON.stringify(a);if(ENV.r[i]!==s){ENV.r[i]=s;rs.push(a);}});
 const d1=v=>Math.round(v*100)/100;
 REDE.enviar({k:'q',s:[S.ano,S.est,d1(S.tEst)],j:['comida','madeira','bronze','gloria'].map(k=>[d1(c[k]),d1((c.rate&&c.rate[k])||0)]),x:c.exReg,g:d1(F[DUELO.eu].gloria),p:pod(f),h:[d1(S.cd[c.heroi]||0),d1(S.volta[c.heroi]||0)],cv:GREGOS.filter(g=>CAV[g]).map(g=>{const c=CAV[g];return[FI.indexOf(g),c.r.i,c.etapa,int(c.prog*50),CFASE.indexOf(c.fase),int(c.x*20),int(c.z*20),int(c.face*50),c.gente.length,c.gente.filter(u=>u.naCav).length,int(Math.max(0,c.hp)*100),naObra(c).length,c.estado,int((c.resta||0)*10),int((c.total||1)*10)];}),fl:[c.filaAq,d1(c.tAq),c.filaHop,precoHop(f)],u:us,m:x,r:rs,e:EVENTOS.splice(0)});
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
  else if(o.a==='ocupar'){if(R.explorado&&R.i!==ILION&&adjDe(R.i)&&alcanca(R.i))acaoPainel({a:'ocupar'},R);}
  else if(['treinar','recrutar','desrecrutar','destreinar'].includes(o.a))acaoPainel({a:o.a},R);
  else if(['cavalo','cavmais','cavmenos','cavvai','abrigo'].includes(o.a)){if(R.dono===S.jog)acaoPainel({a:o.a},R);}
  else if(o.a==='aldmais'||o.a==='aldmenos'){if(R.dono===S.jog&&Number.isInteger(o.s))acaoPainel({a:o.a,s:o.s},R);}
  else if(o.a==='demolir'){if(R.dono===S.jog&&Number.isInteger(o.s))demolir(R,o.s);}
  else if(o.a==='ponte'||o.a==='obmais'||o.a==='obmenos'){if(R.dono===S.jog&&(o.a==='ponte'||Number.isInteger(o.s)))acaoPainel({a:o.a,s:o.s},R);}
  else if(o.a==='queimaponte'){if(R.explorado)acaoPainel({a:o.a},R);}
  else if(o.a==='barricada'){if(R.dono===S.jog)acaoPainel({a:'barricada'},R);}
  else if(o.a==='construir'){if(R.dono===S.jog&&edsDe(R).includes(o.t)&&R.slot[o.s]&&(o.t!=='quartel'||!temQuartel())&&(o.t!=='torre'||!R.ed.some(q=>q.t==='torre')))acaoPainel({a:'construir',t:o.t,s:o.s},R);}}
});}
// ---- Convidado
const PASSO_REDE=115;
function quadroRecebido(q){const agora=performance.now(),c=J();
 S.ano=num0(q.s[0],1,10)|0;S.est=num0(q.s[1],0,3)|0;S.tEst=num0(q.s[2],0,DUR);['comida','madeira','bronze','gloria'].forEach((k,i)=>{c[k]=+q.j[i][0]||0;c.rate[k]=+q.j[i][1]||0;});c.exReg=num0(q.x,0,REG.length-1)|0;F[DUELO.ele].gloria=+q.g||0;
 cavalosRecebidos(q.cv);for(const k in PODER0)pod(S.jog)[k]=+q.p[k]||0;S.cd[c.heroi]=+q.h[0]||0;S.volta[c.heroi]=+q.h[1]||0;if(Array.isArray(q.fl)){c.filaAq=num0(q.fl[0],0,99)|0;c.tAq=num0(q.fl[1],0,AQ_T);c.filaHop=num0(q.fl[2],0,99)|0;c.precoRede=num0(q.fl[3],1,999)|0;}
 let cor=false;for(const a of q.r)cor=terraRecebida(a)||cor;
 const por=new Map(U.map(u=>[u.id,u])),lidos=[];
 for(const a of q.u){const tipo=TI[a[1]],f=FI[a[2]],x=a[3]/100,z=a[4]/100,b=a[9];if(!tipo||!f||!Number.isFinite(x+z))continue;let u=por.get(a[0]);
  if(!u){if(b&8)continue;u=unidade(tipo,x,z,{f});u.id=+a[0];u.nome=NOMESH[a[17]]||u.nome;u.face=u.a1=u.a0=a[5]/50;u.x0=u.x1=x;u.z0=u.z1=z;u.t0=agora;por.set(u.id,u);u.hp=a[6]/100;}
  if(u.morto)continue;
  if(Math.hypot(x-u.x,z-u.z)>8){u.x=x;u.z=z;}u.x0=u.x;u.z0=u.z;u.a0=u.face;u.x1=x;u.z1=z;u.a1=a[5]/50;u.t0=agora;
  const hp=+a[6]/100;u.max=+a[7]/100;u.atk=+a[8]/100;u.mov=!!(b&1);u.emLuta=!!(b&2);u.defende=!!(b&4);u.noPosto=!!(b&16);u.marcha=!!(b&32);u.solto=!!(b&64);u.dentro=!!(b&4096);u.tocha=!!(b&8192);u.naMina=!!(b&16384);u.leva=!!(b&32768);if(b&256)u.levou=.3;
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
  else if((e[0]==='h'||e[0]==='f')&&e.slice(1,5).every(Number.isFinite))pedrada(e[1],e[2],e[3],e[4],e[0]==='f');
  else if(e[0]==='w'&&GESTO[e[2]]&&Array.isArray(e[3]))efeitoPoder(e[1],e[2],e[3].filter(i=>REG[i]).slice(0,30));
  else if(e[0]==='v'&&['atacados','comida','fome','frio'].includes(e[1]))SOM.aviso(e[1]);
  else if(e[0]==='a'&&REG[e[1]])avisoTerra(e[1],String(e[2]).slice(0,6));}
 if(cor)recolor();painelSujo=true;
}
function cavalosRecebidos(l){const tem=new Set();for(const a of Array.isArray(l)?l:[]){const f=FI[a[0]],r=REG[a[1]];if(!F[f]||!r)continue;tem.add(f);const c=CAV[f]&&CAV[f].r===r?CAV[f]:(CAV[f]&&tirarCavalo(CAV[f]),novoCavalo(r,f)),x=num0(a[5],-W*20,W*20)/20,z=num0(a[6],-D*20,D*20)/20;
  c.rod=(c.rod||0)+Math.hypot(x-c.x,z-c.z);c.x=x;c.z=z;c.face=num0(a[7],-1e4,1e4)/50;c.etapa=num0(a[2],1,3)|0;c.prog=num0(a[3],0,50)/50;c.fase=CFASE[a[4]]||'obra';c.gente=Array.from({length:num0(a[8],0,CAVALO.cabe)|0},(_,i)=>({naCav:i<a[9]}));c.hp=num0(a[10],0,1e4)/100;c.nO=num0(a[11],0,3)|0;c.estado=num0(a[12],0,2)|0;c.resta=num0(a[13],0,1e5)/10;c.total=num0(a[14],1,1e5)/10;verCavalo(c);}
 for(const f in CAV)if(CAV[f]&&!tem.has(f))tirarCavalo(CAV[f]);}
function terraRecebida(a){const r=REG[a[0]];if(!r)return false;const dono=FI[a[1]]||null,ex=!!a[6],trocou=dono!==r.dono,mudou=trocou||ex!==r.explorado;r.dono=dono;r.explorado=ex;r.batedor=!!a[7];r.ocupar=a[2]<0?-1:a[2]/50;r.ocupante=FI[a[3]]||null;r.toma=a[4]&&FI[a[4][0]]?{f:FI[a[4][0]],p:a[4][1]/50,parado:!!a[4][2]}:null;
 r.barr=a[8]>=0?{hp:num0(a[8],0,BARR.hp)}:null;r.barrAtk=FI[a[9]]||null;r.barrAng=num0(a[10],-40,40)/10;r.abrigo=!!a[11];if(a[13]&&dono&&!r.barr){const o=r.obBarr||(r.obBarr=novaBarr(r,dono));o.f=dono;o.prog=num0(a[13][0],0,25)/25;o.nO=num0(a[13][1],0,3)|0;}else r.obBarr=null;barrVisual(r);
 {const q=a[12];let p=PONTES[r.i];if(!q&&p)tirarPonte(p);else if(q&&SITIO[r.i]){if(!p)p=novaPonte(r,FI[q[3]]);const era=p.pronto;p.prog=num0(q[0],0,50)/50;p.pronto=!!q[1];p.fogo=num0(q[2],0,20)/20;p.nO=num0(q[4],0,3)|0;verPonte(p);if(p.pronto!==era)abrirPonte();}}
 const quer=new Map(a[5].map(e=>[e[0],e]));
 r.slot.forEach((s,k)=>{const e=quer.get(k),t=e&&EI[e[1]];if(s.b&&(s.b.t!==t||trocou)){if(s.b.fogo>.6&&!t)cinza(s.x,s.z);apagar(s.b);scene.remove(s.b.g);r.ed.splice(r.ed.indexOf(s.b),1);s.b=null;}
  if(!t)return;const b=s.b||construir(r,s,t,!!e[3]);if(!b.pronto)b.g.scale.y=.05+.95*(e[2]/25);b.prog=e[2]/25;b.pronto=!!e[3];b.nO=b.pronto?0:num0(e[4],0,3)|0;b.tr=Array(b.pronto?num0(e[4],0,VAGAS)|0:0).fill(0);b.fogo=num0(e[5],0,20)/20;b.brasa=e[6]?1:0;if(b.fogo||b.brasa)ARDEM.add(b);else apagar(b);});
 return mudou;}
function quadroConvidado(dt){RELOG+=dt;const agora=performance.now();S.tEst=Math.min(DUR,S.tEst+dt);
 for(const u of U.slice()){if(u.morto){passo(u,dt);continue;}const k=Math.min(1,(agora-u.t0)/PASSO_REDE);u.x=lerp(u.x0,u.x1,k);u.z=lerp(u.z0,u.z1,k);u.face=angLerp(u.a0,u.a1,k);u.semLuta=u.emLuta?0:(u.semLuta||0)+dt;
  if(u.atkT>=0){u.atkT+=dt/GOLPE;const a=u.foco;if(!u.hit&&u.atkT>.5){u.hit=true;if(a){SOM.tocar(Math.random()<.5?'espada':u.f==='t'?'escudo':'lanca',{x:u.x,z:u.z,vol:.32,int:.07});VIDA.golpe(a.x,a.z,true);}}if(u.atkT>=1)u.atkT=-1;}}}
// ---- Fim do duelo
const outroDe=f=>GREGOS.find(g=>g!==f);
function vencer(f,motivo){if(S.fim)return;if(NET==='a'){mandarQuadro();REDE.enviar({k:'fim',v:f,m:motivo});}fimDuelo(f,motivo);}
function fimDuelo(v,m){if(S.fim)return;S.fim=true;S.jogando=false;S.espera=false;$('#espera').hidden=true;const eu=EU,ele=DUELO.ele,ganhei=v===eu,q=v&&F[v].n,p=v&&F[outroDe(v)];SOM.tocar(ganhei?'vitoria':'queda',{vol:.6,dur:8});
 const t={campo:()=>q+' tomou o acampamento de '+HER[p.heroi].n+'.',cavalo:()=>q+' deixou o cavalo de madeira nos portões de Troia e segurou o lugar por duas estações, no ano '+S.ano+'.',homens:()=>'Não sobrou nenhum homem de '+p.n+' de pé na Tróade.',gloria:()=>v?'O décimo ano passou, e '+q+' tem mais glória.':'O décimo ano passou com a mesma glória para os dois.',saiu:()=>'O outro jogador saiu da partida.'}[m];
 const rank=[eu,ele].map(f=>[f,Math.floor(F[f].gloria)]).sort((a,b)=>(b[0]===v)-(a[0]===v)||b[1]-a[1]);$('#over').hidden=false;
 $('#over').firstElementChild.innerHTML='<h1>'+(!v?'Empate':ganhei?'Vitória':'Derrota')+'</h1><p>'+(t?t():'')+'</p><ol class="rank">'+rank.map(([f,g])=>'<li'+(f===eu?' class="eu"':'')+'><b>'+F[f].n+'</b> · '+HER[F[f].heroi].n+'<span>'+g+' de glória · '+donos(f).length+(donos(f).length===1?' terra':' terras')+'</span></li>').join('')+'</ol><button id="go" type="button">Voltar ao início</button>';
 $('#go').onclick=()=>{location.href=location.pathname+'?modo=multi';};objetivo();}
// ---- Sala: criar, entrar com o código, cada um escolhe o povo
const SALA=$('#sala'),PK={eu:null,ele:null};let salaSt='';
// O menu de modos abre a tela já no lugar certo: ?modo=solo mostra só os reis; ?modo=multi, só a sala.
const MODO=new URLSearchParams(location.search).get('modo');
const ROSTO=n=>'<img class="drosto" src="assets/ceramica/rei-'+n+'.webp" alt="">';
function sala(st,x){salaSt=st;const ini=st==='',esc=st==='escolha';ESC.hidden=$('#lider').hidden=!ini&&!esc;$('#carrega').hidden=true;$('#over h1').textContent=ini||esc?'Escolha seu líder':st==='espera'?'Chame o outro jogador':'Duelo online';
 SALA.innerHTML=ini?(MODO==='solo'?'':'<div class="ini"><button type="button" class="dl" data-s="menu">Jogar com outra pessoa<small>duelo online: crie a sala e mande o link</small></button></div>')
  :st==='menu'?'<div class="due"><div class="dl1">'+ROSTO('aquiles')+'<div class="dtx"><h2>Chamar outro jogador</h2><p>Você recebe um código para mandar.</p><button type="button" class="dl" data-s="criar">Criar sala</button></div></div><img class="dmeio" src="assets/ceramica/guerra.webp" alt=""><div class="dl1 dir">'+ROSTO('ajax')+'<form class="dtx"><h2>Fui chamado</h2><label>Código da sala<input id="cod" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><button type="submit" class="dl">Entrar</button></form></div></div><p class="erro" role="alert"></p>'
   +'<div class="regras">'+[['paz','Primeiro ano: trégua entre vocês'],['guerra','Tome o acampamento do outro e vença'],['povo-t','Ou segure o cavalo nos portões de Troia por duas estações'],['gloria','No fim do ano 10, vence a maior glória']].map(r=>'<div><img src="assets/ceramica/'+r[0]+'.webp" alt="">'+r[1]+'</div>').join('')+'</div>'+(MODO==='multi'?'':'<button type="button" class="vt" data-s="inicio">← Voltar</button>')
  :st==='abrindo'?'<div class="abr"><img src="assets/ceramica/guerra.webp" alt=""><p role="status">'+escT(x)+'</p><button type="button" class="vt" data-s="cancelar">Cancelar</button></div>'
  :st==='espera'?'<div class="due"><div class="dl1">'+ROSTO('aquiles')+'<div class="dtx"><p>Código da sala</p><div class="cod">'+escT(x)+'</div><button type="button" class="dl" data-s="copiar">Copiar o link</button></div></div><div class="dvazio"><svg viewBox="0 0 100 110" aria-hidden="true"><path d="M50 4C25 4 14 24 14 48v40l20 16V64l-12-8 22-4 6 14 6-14 22 4-12 8v40l20-16V48C86 24 75 4 50 4z"/></svg><p class="esp" role="status">Esperando o outro jogador…</p><p>A sala vale por 30 minutos.</p><button type="button" class="vt" data-s="cancelar">Cancelar a sala</button></div></div>'
  :'<p role="status" id="pk"></p>';
 if(st==='menu'&&x)SALA.querySelector('.erro').textContent=x;if(esc)marcarPovos();else if(ini)verLider(VISTO);}
// Sem comércio nem amizade no duelo, estes povos têm outro texto no cartão.
const TXD={mic:['Tesouro: começa com muito mais bronze.','Pouca comida para tanta gente.'],sal:[0,'Pouca comida.'],fti:[0,'Pouca madeira para construir.'],ita:['Astúcia: ocupar terras custa 40% menos.',0]};
function marcarPovos(m){verLider(VISTO);const p=$('#pk');if(p)p.textContent=m||(PK.eu?'Você joga com '+F[PK.eu].n+'. ':'')+(PK.ele?'A outra pessoa escolheu '+F[PK.ele].n+'. ':'')+(!PK.eu?'Veja os líderes e clique em Estou pronto.':!PK.ele?'Esperando a outra pessoa escolher…':'');}
function escolherPovo(f){if(PK.ele===f)return;PK.eu=f;REDE.enviar({k:'p',f});marcarPovos();talvezComecar();}
function talvezComecar(){if(REDE.papel!=='anfitriao'||DUELO||!PK.eu||!PK.ele||PK.eu===PK.ele)return;REDE.enviar({k:'ini',a:PK.eu,b:PK.ele});comecarDuelo(PK.eu,PK.ele);}
async function entrarSala(c){c=String(c).trim().toUpperCase();if(!/^[A-Z2-9]{5}$/.test(c)){sala('menu','O código tem cinco letras ou números.');return;}sala('abrindo','Entrando na sala '+c+'…');try{await REDE.entrar(c);}catch(e){if(salaSt==='abrindo'){REDE.fechar();sala('menu',e.message);}}}
SALA.addEventListener('submit',e=>{e.preventDefault();entrarSala($('#cod').value);});
SALA.addEventListener('click',async e=>{const b=e.target.closest('[data-s]');if(!b)return;const s=b.dataset.s;
 if(s==='menu')sala('menu');else if(s==='inicio'){if(MODO==='multi')location.href='../troia.html';else sala('');}else if(s==='cancelar'){REDE.fechar();sala('menu');}
 else if(s==='criar'){sala('abrindo','Abrindo a sala…');try{await REDE.criar(c=>{SALA.dataset.cod=c;sala('espera',c);});}catch(x){if(salaSt==='abrindo'||salaSt==='espera'){REDE.fechar();sala('menu',x.message);}}}
 else if(s==='copiar'){const l=location.origin+location.pathname+'?sala='+SALA.dataset.cod;try{await navigator.clipboard.writeText(l);b.textContent='Link copiado';}catch(x){b.textContent=l;}}});
REDE.aoAbrir=()=>{PK.eu=PK.ele=null;sala('escolha');SOM.tocar('encontro',{vol:.4});};
REDE.aoReceber=d=>{
 if(!DUELO){if(d.k==='p'&&FI.includes(d.f)&&d.f!=='t'){if(d.f===PK.eu){if(REDE.papel==='anfitriao')REDE.enviar({k:'np'});return;}PK.ele=d.f;marcarPovos();talvezComecar();}
  else if(d.k==='np'&&REDE.papel==='convidado'){PK.eu=null;marcarPovos('A outra pessoa pegou esse líder primeiro. Escolha outro.');}
  else if(d.k==='ini'&&REDE.papel==='convidado'&&d.a!==d.b&&[d.a,d.b].every(f=>f!=='t'&&FI.includes(f)))comecarDuelo(d.b,d.a);return;}
 if(NET==='a'){if(d.k==='o')ordemRecebida(d);}
 else if(d.k==='q'&&!S.fim){try{quadroRecebido(d);}catch(e){console.error(e);}}
 else if(d.k==='fim')fimDuelo(GREGOS.includes(d.v)?d.v:null,String(d.m));};
REDE.aoCair=()=>{if(DUELO&&!S.fim){S.espera=true;$('#espera').hidden=false;}};REDE.aoVoltar=()=>{S.espera=false;$('#espera').hidden=true;};
REDE.aoPerder=m=>{if(DUELO){if(!S.fim)fimDuelo(EU,'saiu');}else sala('menu',m);};
addEventListener('beforeunload',e=>{if(DUELO&&!S.fim){e.preventDefault();e.returnValue='';}});addEventListener('pagehide',()=>REDE.fechar());
// O convite vem antes dos reis: clicar num rei já começa a partida sozinho.
sala(MODO==='multi'?'menu':'');{const c=new URLSearchParams(location.search).get('sala');if(c)entrarSala(c);}
// Manual: abre na tela inicial, no botão do alto ou com H. Sozinho, o jogo pausa; no duelo, a partida segue.
const LIVRO=MANUAL({ED,ICO,TIPO,HER,F,STATS,DEF,txtCusto,NOMES,GREGOS,DUR,POV:['mic','esp','sal','fti','ita'],aoMudar:v=>{S.manual=v;keys.clear();}});
document.addEventListener('click',e=>{if(e.target.closest('[data-manual]'))LIVRO.abrir();});
addEventListener('keydown',e=>{if(e.key.toLowerCase()==='h'&&!S.cena&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.target.closest('input')){e.preventDefault();LIVRO.abrir();}});
recolor();painel();requestAnimationFrame(frame);
window.TERR={CONSELHO,inverno,CAV,CAVALO,fazerCavalo,porNoCavalo,levarCavalo,lugarCavalo,pertoPortao,PORTAO,efeitoPoder,ONDAS,pesqueiros,proximaTropa,obras,naObra,chamarObreiro,fazerPonte,ponteEm,limites,GUARDA,trilha,caminho,reto,agua,lado,TRAV,VAUS,SITIO,PONTES,NOS,noDe,vigiaMapa,piso,demolir,vigiar,unidade,explorarCom,quemExplora,batedor,LAGOS,margem,seco,mover,alcanca,livresDe,barra,campo:contorno,ociosos,maisAldeao,menosAldeao,trabZona,vagasZona,alvoTroia,troiaToma,abrigo,ARDEM,inimigoEm,botaoDireito,porCarga,regiaoEm,altura,ADJ_:()=>ADJ,recrutar,treinar,erguerBarricada,precoHop,custoHop,BARR,vencer,mandarQuadro,duelo:()=>DUELO,humanos:()=>HUM,simular,pod,guarnicao,colocar,retirar,campanha,terrasTroia,coluna,SELE,naTela,tropaEm,ordemPonto,ordemAlvo,comandoTropa,escolherTropa,ataque,defesa,separar,SOM,construir,PALI,posicionarExercito,S,F,REG,U,ADJ,cam,regras,passo,hud,recolor,poder,gatilho,pensar,declararGuerra,escolher:f=>{ESC.querySelector('[data-f="'+f+'"]').click();}};
})();
