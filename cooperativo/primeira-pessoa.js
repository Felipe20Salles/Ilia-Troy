'use strict';
// Luta em primeira pessoa do modo digital. Distâncias em metros.
(function(){
 const $=id=>document.getElementById(id);
 if(!window.THREE){$('over-p').textContent='Não consegui carregar a biblioteca 3D. Confira se a pasta vendor está completa.';$('go').hidden=true;return;}
 const MAX_HP=6,FOE_HP=4,FOE_ARMOR=0,DAMAGE=2,REBOUND=1,SHIELD_MAX=Math.max(1,Math.min(5,Number(new URLSearchParams(location.search).get('escudo'))||3)),STUN_S=3,STUN_CD=8,ARENA=new URLSearchParams(location.search).has('batalha')?30:17,EYE=1.72;
 // Dentro do capítulo: ?embed=1&ondas=2,3&vida=4&titulo=... ; sozinha, duas levas com vida cheia.
 const Q=new URLSearchParams(location.search),EMBED=Q.has('embed'),MUNDO=Q.has('mundo'),BATALHA=Q.has('batalha');
 // Mundo contínuo: um corredor de planície do acampamento (z 10) até o portão de Troia (z -230).
 const GATE_Z=-228,CAMP_Z=10,BOUNDS={x0:-44,x1:44,z0:GATE_Z+2.5,z1:14};
 const WAVES=(Q.get('ondas')||'2,3').split(',').map(w=>/^\d+$/.test(w)?'b'.repeat(Math.min(4,+w)):w.replace(/[^bgaHP]/g,'').slice(0,5)).filter(w=>w.length),START_HP=Math.max(1,Math.min(MAX_HP,Number(Q.get('vida'))||MAX_HP)),TITLE=Q.get('titulo')||'',HERO_ARMOR=Math.max(0,Math.min(3,Number(Q.get('armadura'))||0));
 // Tipos de inimigo. Até chegarem as artes próprias, guarda e arqueiro usam a pintura do batedor com outra cor e tamanho.
 const TYPES={b:{nome:'batedor',plural:'batedores',hp:4,armor:0,dmg:2,scale:1,tint:[1,1,1]},
  g:{nome:'guarda',plural:'guardas',hp:4,armor:1,dmg:2,scale:1.08,tint:[.8,.84,1],guard:true},
  a:{nome:'arqueiro',plural:'arqueiros',hp:3,armor:0,dmg:2,scale:.96,tint:[1,.93,.74],ranged:true},
  // Heróis de Troia: vida e ataque da regra do jogo. Heitor recua depois de 4 de dano (Missão 3); Páris atira de longe.
  H:{nome:'Heitor',hp:10,armor:Q.has('heitor-sem-armadura')?0:1,dmg:3,scale:1.16,tint:[1,.86,.8],hero:true,retreat:6},
  P:{nome:'Páris',hp:6,armor:0,dmg:3,scale:1.03,tint:[.95,1,.86],hero:true,ranged:true}};
 function contar(w){const n={};for(const c of w)n[c]=(n[c]||0)+1;const p=Object.entries(n).map(([c,k])=>TYPES[c].hero?TYPES[c].nome:k===1?'um '+TYPES[c].nome:k+' '+TYPES[c].plural);return p.length>1?p.slice(0,-1).join(', ')+' e '+p[p.length-1]:p[0];}
 const Maiusc=t=>t[0].toUpperCase()+t.slice(1);
 if(EMBED){$('over-t').textContent=TITLE||'Batedores';$('over-p').textContent=Maiusc(WAVES.map(w=>contar(w)).join(', depois '))+'. Clique em Lutar e o mouse move a visão; Esc solta o mouse.';$('go').textContent='Lutar';}
 if(BATALHA){$('over-t').textContent='Batalha no acampamento';$('over-p').textContent='Teste de batalha: trinta troianos atacam o acampamento, e dez gregos (em azul) lutam ao lado do Ájax. WASD anda, mouse olha, Esc solta o mouse.';$('go').textContent='Começar';}
 if(MUNDO){$('over-t').textContent='A planície de Troia';$('over-p').textContent='Teste de mundo contínuo: ande do acampamento até o portão e volte com o relato. No caminho, o santuário (F para falar) e uma patrulha. WASD anda, mouse olha, Esc solta o mouse.';$('go').textContent='Começar';}
 // No mundo, a vista é em terceira pessoa: o Agamemnon aparece, as mãos da primeira pessoa somem.
 const HERO_NAME=MUNDO?'Agamemnon':'Ájax';
 if(MUNDO){$('credito').hidden=false;$('vm').hidden=true;document.querySelector('#hud h1').textContent=HERO_NAME;$('hud').setAttribute('aria-label',HERO_NAME);$('gl').setAttribute('aria-label','Planície de Troia em terceira pessoa');$('over-p').textContent=$('over-p').textContent.replace('ande do acampamento','leve o Agamemnon do acampamento');}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 // Sons gravados: cada golpe varia um pouco, e os arquivos longos são cortados no fim do impacto.
 function sfx(n,v=.7,o={}){try{const a=new Audio('../assets/audio/sfx/'+n+'.mp3');a.volume=v;a.preservesPitch=false;a.playbackRate=o.rate||.93+Math.random()*.14;if(o.from)a.currentTime=o.from;a.play().catch(()=>{});if(o.cut)setTimeout(()=>{const t=setInterval(()=>{a.volume=Math.max(0,a.volume-v/5);if(a.volume<=.001){clearInterval(t);a.pause();}},24);},o.cut);}catch(e){}}
 // Sons sintetizados: o corte do ar e o baque grave que dá peso ao impacto.
 let ac=null,noiseBuf=null,bus=null,muffle=null;const BUF={};
 function actx(){try{if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ac=new C();noiseBuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
   muffle=ac.createBiquadFilter();muffle.type='lowpass';muffle.frequency.value=20000;bus=ac.createGain();bus.connect(muffle);muffle.connect(ac.destination);
   for(const [n,u] of Object.entries(window.FP_SFX||{})){const b=atob(u.slice(u.indexOf(',')+1)),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);ac.decodeAudioData(a.buffer).then(x=>{BUF[n]=x;},()=>{});}}
  if(ac.state==='suspended')ac.resume().catch(()=>{});return ac;}catch(e){return null;}}
 // Saída com posição no mundo: o som chega pelo lado de onde vem, e mais baixo quando longe.
 function out(c,pos,ref){if(!pos)return bus;const p=c.createPanner();p.panningModel='HRTF';p.distanceModel='inverse';p.refDistance=ref||2.5;p.rolloffFactor=1;p.maxDistance=400;const y=pos.y==null?1.4:pos.y;if(p.positionX){p.positionX.value=pos.x;p.positionY.value=y;p.positionZ.value=pos.z;}else p.setPosition(pos.x,y,pos.z);p.connect(bus);return p;}
 function play(n,o={}){const c=actx(),b=BUF[n];if(!c||!b){if(!o.loop)sfx(n,o.vol||.7,o);return null;}const t=c.currentTime,s=c.createBufferSource(),g=c.createGain(),v=o.vol||.7;s.buffer=b;s.loop=!!o.loop;s.playbackRate.value=o.rate||.93+Math.random()*.14;g.gain.value=v;s.connect(g);g.connect(out(c,o.pos,o.ref));s.start(t,o.from||0);if(o.cut){const e=t+o.cut/1000;g.gain.setValueAtTime(v,e);g.gain.linearRampToValueAtTime(0,e+.12);s.stop(e+.14);}return {s,g};}
 function whoosh(dur,from,to,vol,pos){const c=actx();if(!c)return;const t=c.currentTime,s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain();s.buffer=noiseBuf;s.loop=true;b.type='bandpass';b.Q.value=1.2;b.frequency.setValueAtTime(from,t);b.frequency.exponentialRampToValueAtTime(to,t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+dur*.45);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(b);b.connect(g);g.connect(out(c,pos));s.start(t,Math.random()*.8);s.stop(t+dur+.02);}
 function thump(vol,pos){const c=actx();if(!c)return;const t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.setValueAtTime(125,t);o.frequency.exponentialRampToValueAtTime(42,t+.14);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+.17);o.connect(g);g.connect(out(c,pos));o.start(t);o.stop(t+.18);}
 // Passo na terra: um sopro curto e abafado; às vezes o bronze da armadura tilinta junto.
 function step(vol,pos,clink){const c=actx();if(!c)return;const t=c.currentTime,s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain(),o=out(c,pos);s.buffer=noiseBuf;b.type='bandpass';b.frequency.value=480+Math.random()*320;b.Q.value=.9;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+.11);s.connect(b);b.connect(g);g.connect(o);s.start(t,Math.random()*.9);s.stop(t+.13);
  if(clink)for(const f of [2380,3710,5230]){const k=c.createOscillator(),kg=c.createGain();k.frequency.value=f*(.97+Math.random()*.06);kg.gain.setValueAtTime(.0001,t);kg.gain.exponentialRampToValueAtTime(vol*.05,t+.012);kg.gain.exponentialRampToValueAtTime(.0001,t+.17);k.connect(kg);kg.connect(o);k.start(t);k.stop(t+.19);}}
 // Vento: ruído grave que sobe e desce junto com as rajadas de poeira.
 let wind=null,drums=null,heart=null;
 function startWind(){const c=actx();if(!c||wind)return;const s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain();s.buffer=noiseBuf;s.loop=true;b.type='lowpass';b.frequency.value=420;b.Q.value=.6;g.gain.value=.02;s.connect(b);b.connect(g);g.connect(bus);s.start();wind={b,g};}
 function setWind(k){if(!wind)return;const t=ac.currentTime;wind.g.gain.setTargetAtTime(.016+.05*k,t,.4);wind.b.frequency.setTargetAtTime(280+520*k,t,.4);}
 // Tambores ao longe, vindos de Troia.
 function startDrums(){if(drums)return;if(!BUF['tambores-longe']){setTimeout(startDrums,400);return;}drums=play('tambores-longe',{loop:true,vol:.55,rate:1,pos:{x:0,y:4,z:-140},ref:60});}
 // Vida baixa: coração batendo e o mundo abafado.
 function setLowHp(on){const c=actx();if(!c)return;if(on&&!heart)heart=play('batimento',{loop:true,vol:.6,rate:1});if(!on&&heart){try{heart.s.stop();}catch(e){}heart=null;}muffle.frequency.setTargetAtTime(on?1500:20000,c.currentTime,.25);}
 function listen(){if(!ac)return;const L=ac.listener,fx_=-Math.sin(yaw),fz=-Math.cos(yaw),y=EYE+hAt(hero.x,hero.z);if(L.positionX){L.positionX.value=hero.x;L.positionY.value=y;L.positionZ.value=hero.z;L.forwardX.value=fx_;L.forwardY.value=0;L.forwardZ.value=fz;L.upX.value=0;L.upY.value=1;L.upZ.value=0;}else{L.setPosition(hero.x,y,hero.z);L.setOrientation(fx_,0,fz,0,1,0);}}
 const hitSound=t=>{play('espada',{vol:.75,from:.08,cut:620,pos:{x:t.x,z:t.z}});thump(.5);};
 const blockSound=f=>{play('escudo',{vol:.62,cut:520,pos:f?{x:(f.x+hero.x)/2,z:(f.z+hero.z)/2}:null});thump(.6);};
 // Chão: quase plano na arena, colinas suaves mais longe.
 function hAt(x,z){if(MUNDO){const amp=.15+Math.min(2.6,Math.max(0,Math.abs(x)-13)*.07)+(z>CAMP_Z+4?Math.min(2,(z-CAMP_Z-4)*.12):0);return amp*(Math.sin(x*.11+1.3)*Math.cos(z*.09-.4)+.5*Math.sin(x*.23-z*.17));}if(BATALHA&&z>24){const k=Math.min(1,(z-24)/12);return hBase(x,z)*(1-k)-1.1*k;}return hBase(x,z);}
 function hBase(x,z){const r=Math.hypot(x,z),amp=r<ARENA+2?.1:.1+Math.min(2.6,(r-ARENA-2)*.045);return amp*(Math.sin(x*.11+1.3)*Math.cos(z*.09-.4)+.5*Math.sin(x*.23-z*.17));}
 const pips=(el,total,on)=>el.replaceChildren(...Array.from({length:total},(_,i)=>{const p=document.createElement('i');if(i>=on)p.className='off';return p;}));
 const armorChip=n=>{const c=document.createElement('span');c.className='arm';c.title='Armadura';c.setAttribute('aria-label','Armadura '+n);c.append(document.createElement('b'),String(n));return c;};
 function banner(t,ms=1300){const b=$('banner');b.textContent=t;b.classList.add('on');clearTimeout(banner.t);banner.t=setTimeout(()=>b.classList.remove('on'),ms);}
 function float(text,x,y,kind){const e=document.createElement('b');e.className='float '+kind;e.textContent=text;document.body.append(e);const t0=performance.now();(function step(now){const k=Math.min(1,(now-t0)/950);e.style.transform=`translate(${x}px,${y-k*70}px) translate(-50%,-50%)`;e.style.opacity=k>.65?(1-k)/.35:1;if(k<1)requestAnimationFrame(step);else e.remove();})(t0);}

 // ---- Cena ----
 const canvas=$('gl'),renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.outputEncoding=THREE.sRGBEncoding;
 const scene=new THREE.Scene();const FOG=0xb97a4a;scene.fog=new THREE.Fog(FOG,28,135);scene.background=new THREE.Color(FOG);
 const camera=new THREE.PerspectiveCamera(70,1,.1,500);camera.rotation.order='YXZ';camera.position.set(0,EYE,8);
 scene.add(new THREE.HemisphereLight(0xffe2bd,0x7a4a26,1.0));const sun=new THREE.DirectionalLight(0xffc98a,.9);sun.position.set(-30,30,-40);scene.add(sun);
 const loadImg=src=>new Promise(ok=>{const i=new Image();i.onload=()=>ok(i);i.src=src;});
 const tex=src=>{const t=new THREE.CanvasTexture(src);t.encoding=THREE.sRGBEncoding;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t;};
 const pose={};
 function canvasOf(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')];}
 let skyMesh=null,hillMesh=null,seaTex=null;const solids=[];const fires=[];let fireClock=0;
 const SANCT={x:15,z:-82};
 function buildWorld(A){
  const M=FP_META,sw=A.ceu.width,sh=A.ceu.height,[pano,g]=canvasOf(sw,sh);g.drawImage(A.ceu,0,0);
  const y0=M.colinas.y0,[hc,hg]=canvasOf(sw,A.colinas.height);hg.drawImage(A.colinas,0,0);
  const rowColor=(ctx,y)=>{const d=ctx.getImageData(0,y,sw,1).data;let r=0,gr=0,b=0,n=0;for(let i=0;i<d.length;i+=4){if(d[i+3]<200)continue;r+=d[i];gr+=d[i+1];b+=d[i+2];n++;}n=n||1;return 'rgb('+(r/n|0)+','+(gr/n|0)+','+(b/n|0)+')';};
  const HOR=Math.round(sh*640/724),top=rowColor(g,1),nums=c=>c.slice(4,-1).split(',').map(Number),low=nums(rowColor(hg,HOR-y0)),glow=nums(rowColor(g,Math.round(sh*.76))),far='rgb('+low.map((v,i)=>(v+glow[i])>>1).join(',')+')';
  const tf=g.createLinearGradient(0,0,0,sh*.2);tf.addColorStop(0,top);tf.addColorStop(1,top.replace('rgb','rgba').replace(')',',0)'));g.fillStyle=tf;g.fillRect(0,0,sw,sh*.2);
  // O pé das colinas se desfaz na cor do chão distante.
  hg.globalCompositeOperation='source-atop';const mist=hg.createLinearGradient(0,HOR-70-y0,0,HOR-y0);mist.addColorStop(0,far.replace('rgb','rgba').replace(')',',0)'));mist.addColorStop(1,far);hg.fillStyle=mist;hg.fillRect(0,HOR-70-y0,sw,sh-HOR+70);hg.globalCompositeOperation='source-over';
  // A pintura dá duas voltas no horizonte. O céu gira devagar com o vento; as colinas ficam paradas na frente.
  const R=150,skyM=Math.PI*R*sh/sw,base=-(1-HOR/sh)*skyM;
  const skyTex=tex(pano);skyTex.wrapS=THREE.RepeatWrapping;skyTex.repeat.set(2,1);skyScroll=skyTex;
  const sky=skyMesh=new THREE.Mesh(new THREE.CylinderGeometry(R,R,skyM,72,1,true),new THREE.MeshBasicMaterial({map:skyTex,side:THREE.BackSide,fog:false,depthWrite:false}));sky.position.y=base+skyM/2;sky.renderOrder=-1;scene.add(sky);
  const hillTex=tex(hc);hillTex.wrapS=THREE.RepeatWrapping;hillTex.repeat.set(2,1);const hm=skyM*A.colinas.height/sh;
  const hills=hillMesh=new THREE.Mesh(new THREE.CylinderGeometry(R-2,R-2,hm,72,1,true),new THREE.MeshBasicMaterial({map:hillTex,side:THREE.BackSide,fog:false,transparent:true,depthWrite:false}));hills.position.y=base+hm/2;hills.renderOrder=1;scene.add(hills);
  scene.background=new THREE.Color(top);
  scene.fog=new THREE.Fog(new THREE.Color(far).convertSRGBToLinear().getHex(),22,MUNDO?150:105);
  // Troia fica num ponto fixo do horizonte, à frente de quem começa a luta.
  const [cc,cg]=canvasOf(A.cidade.width,A.cidade.height);cg.drawImage(A.cidade,0,0);
  const cityW=MUNDO?240:132,cityH=cityW*M.cidade.h/M.cidade.w,city=new THREE.Mesh(new THREE.PlaneGeometry(cityW,cityH),new THREE.MeshBasicMaterial({map:tex(cc),transparent:true,depthWrite:false,fog:false}));city.position.set(0,cityH/2-(MUNDO?1:1.5),MUNDO?GATE_Z-48:-142);city.renderOrder=2;scene.add(city);
  // Chão: a terra vista de cima, repetida.
  const [gc,gg]=canvasOf(1024,1024);gg.drawImage(A.chao,0,0);
  const gt=tex(gc);gt.wrapS=gt.wrapT=THREE.RepeatWrapping;gt.repeat.set(24,24);
  const GZ=MUNDO?-110:0,gGeo=MUNDO?new THREE.PlaneGeometry(260,420,110,180):new THREE.PlaneGeometry(2*R+20,2*R+20,140,140),gp=gGeo.attributes.position;for(let i=0;i<gp.count;i++)gp.setZ(i,hAt(gp.getX(i),GZ-gp.getY(i)));gGeo.computeBoundingSphere();
  if(MUNDO)gt.repeat.set(20,32);
  const ground=new THREE.Mesh(gGeo,new THREE.MeshBasicMaterial({map:gt}));ground.rotation.x=-Math.PI/2;ground.position.z=GZ;scene.add(ground);
  // Pedras e restos de carros de guerra, sempre fora da área de luta.
  const propTex={};for(const n of ['pedra-1','pedra-2','pedra-3','destrocos-1','destrocos-2','arvore-pinheiro','arvore-oliveira','arvore-cipreste','arbusto-1','arbusto-2','arbusto-3','capim-1','capim-2','capim-3','tenda-1','tenda-2','tenda-grande','fogueira','navio-1','navio-2','navio-3','muralha','torre','portao']){const [c,x]=canvasOf(A[n].width,A[n].height);x.drawImage(A[n],0,0);propTex[n]=tex(c);}
  const SOLIDO={'tenda-1':.4,'tenda-2':.4,'tenda-grande':.42,'fogueira':.3,'pedra-1':.36,'pedra-2':.36,'pedra-3':.36,'destrocos-1':.34,'destrocos-2':.34};
  const prop=(n,x,z,w)=>{if(SOLIDO[n])solids.push({x,z,r:w*SOLIDO[n]});else if(n.startsWith('arvore'))solids.push({x,z,r:.5});const s=new THREE.Sprite(new THREE.SpriteMaterial({map:propTex[n],transparent:true,alphaTest:.35}));s.center.set(.5,.05);s.scale.set(w,w/M[n].aspect,1);s.position.set(x,hAt(x,z)-.08,z);scene.add(s);const p=planeAt(shadowTex,w*1.2);p.position.set(x,hAt(x,z)+.03,z);};
  let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const ALT={'arvore-pinheiro':[8,11],'arvore-oliveira':[5,6.5],'arvore-cipreste':[9,12],'arbusto-1':[1.1,1.6],'arbusto-2':[1.4,2],'arbusto-3':[.8,1.2],'capim-1':[.7,1],'capim-2':[.6,.9],'capim-3':[.5,.8],'tenda-1':[2.6,2.9],'tenda-2':[2.6,2.9],'tenda-grande':[4.6,5],'fogueira':[1.7,1.8],'navio-1':[9,10],'navio-2':[9,10],'navio-3':[6,6.6]};
  const propH=(n,x,z)=>{const [a,b]=ALT[n];prop(n,x,z,(a+rnd()*(b-a))*M[n].aspect);};
  const ARV=['arvore-pinheiro','arvore-oliveira','arvore-cipreste'],ARB=['arbusto-1','arbusto-2','arbusto-3','capim-1','capim-2','capim-3'];
  // Fogueiras soltam faíscas (o laço chama fireAt).
  const fogo=(x,z)=>{propH('fogueira',x,z);fires.push({x,z});};
  // Acampamento grego: duas fileiras de tendas, a tenda do comandante e fogueiras.
  const camp=(cx,cz,dir)=>{for(let i=0;i<7;i++){const x=cx-15+i*5+(rnd()-.5),z=cz+dir*(2+(i%2)*4.5);propH(i%3?'tenda-1':'tenda-2',x,z);}propH('tenda-grande',cx+1,cz+dir*10);fogo(cx-6,cz+dir*5.5);fogo(cx+7,cz+dir*6.5);};
  if(BATALHA){camp(0,12,1);
   // Mar com ondas pintadas que andam, e os navios puxados para a areia.
   const [wc,wg]=canvasOf(256,256);const grd=wg.createLinearGradient(0,0,0,256);grd.addColorStop(0,'#2d6f7a');grd.addColorStop(1,'#1f5560');wg.fillStyle=grd;wg.fillRect(0,0,256,256);
   for(let i=0;i<90;i++){const x=rnd()*256,y=rnd()*256,w=20+rnd()*50;wg.strokeStyle='rgba(220,240,235,'+(.08+rnd()*.18)+')';wg.lineWidth=1+rnd()*1.5;wg.beginPath();wg.moveTo(x,y);wg.quadraticCurveTo(x+w/2,y-3,x+w,y);wg.stroke();}
   const wt=tex(wc);wt.wrapS=wt.wrapT=THREE.RepeatWrapping;wt.repeat.set(30,12);seaTex=wt;
   const sea=new THREE.Mesh(new THREE.PlaneGeometry(500,220),new THREE.MeshBasicMaterial({map:wt}));sea.rotation.x=-Math.PI/2;sea.position.set(0,-.55,37+110);scene.add(sea);
   const [fc,fg]=canvasOf(256,32);const fgr=fg.createLinearGradient(0,0,0,32);fgr.addColorStop(0,'rgba(240,245,240,0)');fgr.addColorStop(.6,'rgba(240,245,240,.75)');fgr.addColorStop(1,'rgba(240,245,240,0)');fg.fillStyle=fgr;fg.fillRect(0,0,256,32);
   const foam=new THREE.Mesh(new THREE.PlaneGeometry(500,2.4),new THREE.MeshBasicMaterial({map:tex(fc),transparent:true,depthWrite:false}));foam.rotation.x=-Math.PI/2;foam.position.set(0,-.5,37.4);foam.renderOrder=1;scene.add(foam);
   [['navio-1',-26,33.5],['navio-3',-6,35],['navio-2',14,33],['navio-1',34,34.5]].forEach(([n,x,z])=>propH(n,x,z));
  }
  if(MUNDO){
   // Muralha de Troia de pé: o portão no meio, torres e trechos de muro dos dois lados, todos de frente para a planície.
   const wallZ=GATE_Z-3,piece=(n,x,h)=>{const w=h*M[n].aspect,m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:propTex[n],transparent:true,alphaTest:.4,side:THREE.DoubleSide}));m.position.set(x,hAt(x,wallZ)+h/2-.4,wallZ);scene.add(m);return w;};
   const gw=piece('portao',0,15);let xr=gw/2,xl=-gw/2;
   for(let i=0;i<9;i++){const n=i%2?'torre':'muralha',h=n==='torre'?16:11.5,w=h*M[n].aspect;piece(n,xr+w/2-.6,h);piece(n,xl-w/2+.6,h);xr+=w-1.2;xl-=w-1.2;}
  }
  if(MUNDO)camp(0,CAMP_Z+8,1);
  const RW={'pedra-1':[1.8,3.6],'pedra-2':[1.5,3.2],'pedra-3':[2.2,5]},RN=Object.keys(RW);
  const offCity=a=>Math.abs(Math.atan2(Math.sin(a+Math.PI/2),Math.cos(a+Math.PI/2)))<.42?a+.9:a;
  if(MUNDO){
   // Pedras dos dois lados do caminho, restos de carros pela planície e o círculo de pedras do santuário.
   for(let i=0;i<90;i++){const side=i%2?1:-1,x=side*(9+rnd()*34),z=CAMP_Z-6-rnd()*(CAMP_Z-GATE_Z-14),n=RN[i%3],[w0,w1]=RW[n];if(Math.hypot(x-SANCT.x,z-SANCT.z)<9)continue;prop(n,x,z,w0+rnd()*(w1-w0));}
   for(let i=0;i<10;i++){const side=i%2?1:-1,n=i%2?'destrocos-2':'destrocos-1';prop(n,side*(12+rnd()*20),-30-i*19-rnd()*8,n==='destrocos-1'?6+rnd()*1.5:4.5+rnd()*1.2);}
   for(let i=0;i<8;i++){const a=i/8*6.283;prop('pedra-'+(1+i%3),SANCT.x+Math.cos(a)*5.2,SANCT.z+Math.sin(a)*5.2,1.6+(i%3)*.4);}
   for(let i=0;i<70;i++){const side=i%2?1:-1,x=side*(14+rnd()*30),z=CAMP_Z-10-rnd()*(CAMP_Z-GATE_Z-30);if(Math.hypot(x-SANCT.x,z-SANCT.z)<10)continue;propH(ARV[i%3],x,z);}
   propH('arvore-cipreste',SANCT.x+7,SANCT.z-2);propH('arvore-oliveira',SANCT.x-8,SANCT.z+3);
   for(let i=0;i<160;i++){const side=i%2?1:-1,x=side*(4+rnd()*36),z=CAMP_Z-4-rnd()*(CAMP_Z-GATE_Z-10);if(Math.hypot(x-SANCT.x,z-SANCT.z)<6)continue;propH(ARB[i%6],x,z);}
   return;
  }
  for(let i=0;i<40;i++){const a=offCity(rnd()*6.283),d=ARENA+2.5+rnd()*52,n=RN[i%3],[w0,w1]=RW[n];prop(n,Math.cos(a)*d,Math.sin(a)*d,w0+rnd()*(w1-w0));}
  for(let i=0;i<22;i++){const a=offCity(rnd()*6.283),d=ARENA+14+rnd()*45;propH(ARV[i%3],Math.cos(a)*d,Math.sin(a)*d);}
  for(let i=0;i<70;i++){const a=rnd()*6.283,d=ARENA+1+rnd()*30;if(BATALHA&&Math.sin(a)>.2&&d<ARENA+18)continue;propH(ARB[i%6],Math.cos(a)*d,Math.sin(a)*d);}
  for(let i=0;i<9;i++){const a=offCity(i*.698+rnd()*.35),d=ARENA+3.5+rnd()*20,n=i%2?'destrocos-2':'destrocos-1';prop(n,Math.cos(a)*d,Math.sin(a)*d,n==='destrocos-1'?6.5+rnd()*1.5:4.5+rnd()*1.2);}
 }
 // ---- Estado ----
 const keys={};let yaw=0,pitch=-.03,left=false,rightDown=false,bash=false,foes=[],wave=0,running=false,ended=null,token=0,last=0,bob=0,bobAmt=0,shakeP=0,hitStop=0,locked=false;
 let kickP=0,kickR=0,fovPunch=0,slowT=0,swayX=0,swayY=0,hudKey='';
 const hero={hp:START_HP,shield:SHIELD_MAX,shieldT:0,stunCd:0,act:null,inv:0,blocking:false,guard:0,x:0,z:8,vx:0,vz:0,queued:0,swing:-1,sinceSwing:9,shieldKick:0};
 const tags=$('tags');
 const shadowTex=(()=>{const [c,g]=canvasOf(128,128),r=g.createRadialGradient(64,64,4,64,64,62);r.addColorStop(0,'#000a');r.addColorStop(1,'#0000');g.fillStyle=r;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);})();
 const warnTex=(()=>{const [c,g]=canvasOf(128,128);g.strokeStyle='#ff4a3a';g.lineWidth=7;g.shadowColor='#ff4a3a';g.shadowBlur=12;g.beginPath();g.arc(64,64,48,0,6.3);g.stroke();return new THREE.CanvasTexture(c);})();
 const planeAt=(t,size)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.y=.03;scene.add(m);return m;};
 // ---- Agamemnon em terceira pessoa (só no mundo) ----
 // O modelo tem esqueleto do Mixamo e animações: parado, correr, três golpes, empurrão de escudo e bloqueio.
 // Espada e escudo estão presos nos ossos da mão e do antebraço, então acompanham a animação.
 const TP={model:null,shadow:null,mixer:null,acts:{},cur:null,lastAct:null,n:0,face:Math.PI,lean:0,dist:3.7,side:.5,height:1.6,P:new THREE.Vector3(),F:new THREE.Vector3(),R:new THREE.Vector3()};
 const TP_TURN=0;
 const GOLPES=['golpeA','golpeB','golpeC'],UMA_VEZ={golpeA:1,golpeB:1,golpeC:1,empurrao:1,bloqueio:1};
 function playTP(name,dur,restart){
  const next=TP.acts[name];if(!next||(TP.cur===name&&!restart))return;
  const prev=TP.acts[TP.cur];TP.cur=name;
  next.reset();next.enabled=true;next.setEffectiveWeight(1);
  if(UMA_VEZ[name]){next.setLoop(THREE.LoopOnce,1);next.clampWhenFinished=true;}else next.setLoop(THREE.LoopRepeat,Infinity);
  next.timeScale=dur?next.getClip().duration/dur:1;
  next.play();if(prev&&prev!==next)prev.crossFadeTo(next,UMA_VEZ[name]?.08:.18,false);
 }
 const angLerp=(a,b,k)=>{const d=Math.atan2(Math.sin(b-a),Math.cos(b-a));return a+d*k;};
 // Os trechos recortados guardam o tempo da animação original (um golpe começa em 0,47 s): cada um passa a começar em zero.
 // As trilhas de um trecho dividem a mesma lista de tempos; cada lista é deslocada uma vez só.
 function prepClips(clips){for(const clip of clips){let t0=Infinity;for(const tr of clip.tracks)t0=Math.min(t0,tr.times[0]);const shifted=new Set();for(const tr of clip.tracks){if(shifted.has(tr.times))continue;shifted.add(tr.times);for(let i=0;i<tr.times.length;i++)tr.times[i]-=t0;}clip.resetDuration();}}
 // Com esqueleto, a caixa da malha não diz a altura real: mede pelos ossos, do dedo do pé ao topo da cabeça (o penacho passa um pouco).
 function fitByBones(root,height){const top=root.getObjectByName('mixamorigHeadTop_End'),toe=root.getObjectByName('mixamorigLeftToe_End');if(!top||!toe)return;root.scale.setScalar(1);root.position.set(0,0,0);root.updateMatrixWorld(true);const ty=new THREE.Vector3().setFromMatrixPosition(top.matrixWorld).y,fy=new THREE.Vector3().setFromMatrixPosition(toe.matrixWorld).y,k=height/(ty-fy);root.scale.setScalar(k);root.position.set(0,-fy*k,0);}
 if(MUNDO&&THREE.GLTFLoader)new THREE.GLTFLoader().load('assets/digital/agamemnon.glb',g=>{
  const root=g.scene,box=new THREE.Box3().setFromObject(root),size=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3()),k=1.85/size.y;
  root.scale.setScalar(k);root.position.set(-c.x*k,-box.min.y*k,-c.z*k);
  // As texturas vêm em 4096 px; em 1024 px a figura fica igual a esta distância e ocupa 16 vezes menos memória de vídeo.
  const small=new Set(),shrink=t=>{const im=t&&t.image;if(!im||small.has(t)||!(im.width>1024))return;const [cv,cg]=canvasOf(1024,1024);cg.drawImage(im,0,0,1024,1024);if(im.close)im.close();t.image=cv;t.anisotropy=renderer.capabilities.getMaxAnisotropy();t.needsUpdate=true;small.add(t);};
  root.traverse(o=>{if(!o.isMesh)return;const m=o.material;for(const p of ['map','normalMap','roughnessMap','metalnessMap','clearcoatMap','clearcoatRoughnessMap','clearcoatNormalMap'])shrink(m[p]);});
  // Malha com esqueleto: a caixa de recorte não acompanha a pose, então ela é sempre desenhada.
  root.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false;});
  if(g.animations.length){prepClips(g.animations);TP.mixer=new THREE.AnimationMixer(root);for(const clip of g.animations)TP.acts[clip.name]=TP.mixer.clipAction(clip);playTP('parado');}
  fitByBones(root,1.8);
  // O GLB montado no Blender já vem com a frente do herói em +Z, o eixo que o jogo gira.
  const turn=new THREE.Group();turn.rotation.y=TP_TURN;turn.add(root);
  const holder=new THREE.Group();holder.rotation.order='YXZ';holder.add(turn);scene.add(holder);TP.model=holder;TP.shadow=planeAt(shadowTex,1.5);
 },undefined,e=>console.warn('O Agamemnon 3D não carregou.',e));
 function stepThird(raw){
  const gh=hAt(hero.x,hero.z),sp=Math.hypot(hero.vx,hero.vz),run=Math.min(1,sp/5.2),a=hero.act,atk=a&&a.type==='attack'?Math.sin(Math.min(1,a.t/a.dur)*Math.PI):0;
  if(TP.model){
   // Corre para onde anda; parado ou golpeando, vira para onde a câmera olha.
   if(sp>.4&&!atk)TP.face=angLerp(TP.face,Math.atan2(hero.vx,hero.vz),1-Math.exp(-raw*10));else if(atk||hero.blocking)TP.face=angLerp(TP.face,yaw+Math.PI,1-Math.exp(-raw*14));
   if(TP.mixer){
    // Cada ataque novo toca o próximo dos três golpes, no tempo exato do ataque do jogo; o E toca o empurrão de escudo.
    if(a&&a!==TP.lastAct){TP.lastAct=a;if(a.type==='attack')playTP(GOLPES[TP.n++%GOLPES.length],a.dur*1.25,true);else if(a.type==='bash')playTP('empurrao',a.dur*1.25,true);}
    const busy=a||(UMA_VEZ[TP.cur]&&TP.cur!=='bloqueio'&&TP.acts[TP.cur].isRunning());
    if(!busy){if(hero.blocking)playTP('bloqueio',.25);else if(sp>.6)playTP('correr');else playTP('parado');}
    if(TP.cur==='correr')TP.acts.correr.timeScale=Math.max(.6,Math.min(1.4,sp/4.6));
    TP.mixer.update(raw);
    TP.model.position.set(hero.x,gh,hero.z);TP.model.rotation.set(0,TP.face,0);TP.shadow.position.set(hero.x,gh+.03,hero.z);
   }else{
    TP.lean+=(run*.16-TP.lean)*Math.min(1,raw*8);
    const hop=reduced?0:Math.abs(Math.sin(bob))*.08*run,roll=reduced?0:Math.sin(bob)*.06*run;
    TP.model.position.set(hero.x,gh+hop,hero.z);TP.model.rotation.set(TP.lean+atk*.3-(hero.blocking?.06:0),TP.face,roll);
    TP.shadow.position.set(hero.x,gh+.03,hero.z);TP.shadow.scale.setScalar(1-hop*1.5);
   }
  }
  // Câmera atrás e um pouco à direita do ombro, girando em volta do herói com o mouse.
  const cp=Math.cos(pitch);TP.P.set(hero.x,gh+TP.height,hero.z);TP.F.set(-Math.sin(yaw)*cp,Math.sin(pitch),-Math.cos(yaw)*cp);TP.R.set(Math.cos(yaw),0,-Math.sin(yaw));
  camera.position.copy(TP.P).addScaledVector(TP.F,-TP.dist).addScaledVector(TP.R,TP.side);
  camera.position.y=Math.max(camera.position.y,hAt(camera.position.x,camera.position.z)+.35);
 }
 // ---- Troianos 3D (só no mundo) ----
 // Provisório: o mesmo corpo animado do Agamemnon, com o azul trocado por carmim. O sprite pintado fica escondido;
 // a lógica de combate continua a mesma, só o desenho muda. O círculo vermelho do aviso e as barras de vida seguem iguais.
 const TRO={tpl:null,clips:[]};
 if(MUNDO&&THREE.GLTFLoader&&THREE.SkeletonUtils)new THREE.GLTFLoader().load('assets/digital/troiano.glb',g=>{
  prepClips(g.animations);fitByBones(g.scene,1.78);g.scene.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false;});TRO.tpl=g.scene;TRO.clips=g.animations;
 },undefined,e=>console.warn('O troiano 3D não carregou.',e));
 function foePlay(f,name,opts){
  const act=f.acts[name]||(f.acts[name]=f.mix.clipAction(THREE.AnimationClip.findByName(TRO.clips,name)));
  if(f.cur===name&&!(opts&&opts.restart)){if(opts&&opts.ts!=null)act.timeScale=opts.ts;return act;}
  const prev=f.acts[f.cur];f.cur=name;act.reset();act.enabled=true;act.setEffectiveWeight(1);
  if(opts&&opts.once){act.setLoop(THREE.LoopOnce,1);act.clampWhenFinished=true;}else act.setLoop(THREE.LoopRepeat,Infinity);
  act.timeScale=opts&&opts.ts!=null?opts.ts:1;act.play();if(prev&&prev!==act)prev.crossFadeTo(act,.15,false);return act;
 }
 function foe3D(f,raw){
  if(!TRO.tpl)return;
  if(!f.m3){
   const r=THREE.SkeletonUtils.clone(TRO.tpl),s=(f.T&&f.T.scale)||1;r.scale.multiplyScalar(s);r.position.multiplyScalar(s);
   const h=new THREE.Group();h.rotation.order='YXZ';h.add(r);scene.add(h);
   Object.assign(f,{m3:h,mix:new THREE.AnimationMixer(r),acts:{},cur:null,px:f.x,pz:f.z,face:Math.atan2(hero.x-f.x,hero.z-f.z),golpe:GOLPES[f.slot%GOLPES.length]});foePlay(f,'parado',{ts:.8+Math.random()*.4});
  }
  f.sprite.visible=false;
  const gh=hAt(f.x,f.z),sp=Math.hypot(f.x-f.px,f.z-f.pz)/Math.max(raw,1e-3);f.px=f.x;f.pz=f.z;
  // Encara o Ájax/Agamemnon; quem foge olha para onde corre.
  const want=f.retreating?Math.atan2(f.x-hero.x,f.z-hero.z):Math.atan2(hero.x-f.x,hero.z-f.z);f.face=angLerp(f.face,want,1-Math.exp(-raw*8));
  f.m3.position.set(f.x,gh,f.z);f.m3.rotation.set(0,f.face,f.flinch>0?Math.sin(f.flinch/.22*Math.PI)*.12*f.fdir:0);
  // Estado do combate -> animação: o aviso arma o golpe devagar; o golpe completa rápido.
  const swinging=f.cur===f.golpe&&f.acts[f.golpe].isRunning();
  if(f.state==='telegraph'){if(!f.armed){f.armed=true;f.golpe=GOLPES[(GOLPES.indexOf(f.golpe)+1)%GOLPES.length];foePlay(f,f.golpe,{once:true,ts:.22,restart:true});}}
  else if(f.state==='strike'){if(f.cur===f.golpe){const a=f.acts[f.golpe];a.timeScale=Math.max(1,(a.getClip().duration-a.time)/.25);}else foePlay(f,f.golpe,{once:true,ts:2.2,restart:true});}
  else{f.armed=false;if(f.state==='recover'&&swinging){}else if(f.state==='stunned')foePlay(f,'parado',{ts:.25});else if(sp>.6)foePlay(f,'correr',{ts:Math.max(.6,Math.min(1.4,sp/4.6))});else foePlay(f,'parado',{ts:1});}
  f.mix.update(raw);
 }
 function setPoseFoe(f,name){if(f.skin&&f.skin!=='batedor')name=name.replace('batedor-',f.skin+'-');if(f.pose===name)return;f.pose=name;showTex(f,name,false);}
 function showTex(f,name,flip){if(f.shown===name&&f.flip===flip)return;f.shown=name;f.flip=flip;const p=pose[name],k=f.T?f.T.scale:1,m=f.sprite.material;m.map=p.tex;m.needsUpdate=true;if(m.userData.flip)m.userData.flip.value=flip?1:0;f.bh=p.h*k;f.bw=p.h*p.aspect*k;f.sprite.scale.set(f.bw,f.bh,1);}
 // Giro: com a folha de ângulos, a vista sai do lado para onde o soldado olha, visto de onde o Ájax está.
 // Vistas 0 frente, 1 três quartos, 2 perfil, 3 três quartos de costas, 4 costas; as pintadas olham para a direita da tela, o lado esquerdo é espelhado.
 function faceView(f){
  const sk=f.skin||'batedor';if(!pose[sk+'-giro-0'])return;
  const t=f.vs&&!f.vs.dead?f.vs:f.ally?null:hero;let fx,fz;
  if(t){fx=t.x-f.x;fz=t.z-f.z;}else if(f.stride>.3&&f.mvx!==undefined){fx=f.mvx;fz=f.mvz;}else{fx=0;fz=-1;}
  const fn=Math.hypot(fx,fz)||1;fx/=fn;fz/=fn;f.fx=f.fx===undefined?fx:f.fx+(fx-f.fx)*.2;f.fz=f.fz===undefined?fz:f.fz+(fz-f.fz)*.2;
  let cx=hero.x-f.x,cz=hero.z-f.z;const cn=Math.hypot(cx,cz)||1;cx/=cn;cz/=cn;
  const front=f.fx*cx+f.fz*cz,side=f.fx*cz-f.fz*cx,ang=Math.abs(Math.atan2(side,front)),Q=Math.PI/4;
  let v=Math.min(4,Math.round(ang/Q));if(f.view!==undefined&&Math.abs(ang-f.view*Q)<Q/2+.12)v=f.view;f.view=v;
  if(Math.abs(side)>.12||f.side===undefined)f.side=side<0;
  const act=/-(preparando|ataque)$/.test(f.pose),par=/-parado$/.test(f.pose);
  if(v>0&&(par||(act&&v>=2)))showTex(f,sk+'-giro-'+v,v<4&&f.side);else showTex(f,f.pose,false);
 }
 // Na pose parada, a perna que avança encolhe para cima (joelho vindo para a frente) e os olhos piscam com a pele da pálpebra.
 function walkMat(m,skin){
  const A=FP_META[(skin||'batedor')+'-parado'].anda,u={uFlip:{value:0},uWalk:{value:new THREE.Vector3()},uLeg:{value:new THREE.Vector2(A.meio,A.quadril)},uEye:{value:new THREE.Vector4(...A.olho)},uSkin:{value:A.pele}};
  m.userData.walk=u.uWalk.value;m.userData.flip=u.uFlip;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    vec2 wv=vUv;if(uFlip>0.5)wv.x=1.0-wv.x;
    if(uWalk.z>0.5){
     if(wv.y<uLeg.y){float lift=mix(uWalk.x,uWalk.y,smoothstep(uLeg.x-.05,uLeg.x+.05,wv.x));wv.y=uLeg.y-(uLeg.y-wv.y)/(1.0-lift);}
     if(wv.x>uEye.x&&wv.x<uEye.y&&wv.y>uEye.z&&wv.y<uEye.w)wv.y=mix(wv.y,uSkin,uWalk.z-1.0);
    }
    vec4 texelColor=texture2D(map,wv);if(wv.y<0.0)texelColor.a=0.0;
    texelColor=mapTexelToLinear(texelColor);diffuseColor*=texelColor;`).replace('void main() {','uniform float uFlip;uniform vec3 uWalk;uniform vec2 uLeg;uniform vec4 uEye;uniform float uSkin;\nvoid main() {');};
  m.customProgramCacheKey=()=>'passo';
  return m;
 }
 function spawn(i,code,skin){
  const T=TYPES[code]||TYPES.b,a=yaw+[-.35,.35,0,-.7,.7][i%5],d=(T.ranged?18:15)+i;
  skin=skin||'batedor';const m=walkMat(new THREE.SpriteMaterial({map:pose[skin+'-parado'].tex,transparent:true,alphaTest:.25}),skin);
  const sprite=new THREE.Sprite(m);sprite.center.set(.5,0);scene.add(sprite);
  const el=document.createElement('div');el.className='tag';const rw=document.createElement('div');rw.className='rowtag';const hp=document.createElement('div');hp.className='pips';rw.append(hp);const st=document.createElement('div');st.className='stun';st.textContent='Atordoado';st.hidden=true;el.append(st,rw);if(T.hero){const nm=document.createElement('div');nm.className='foe-name';nm.textContent=T.nome;el.prepend(nm);}tags.append(el);const arrow=document.createElement('i');arrow.className='threat';arrow.hidden=true;$('threats').append(arrow);
  const f={sprite,x:hero.x-Math.sin(a)*d,z:hero.z-Math.cos(a)*d,T,hp:T.hp,armor:T.armor,state:'approach',shotT:2+Math.random()*2,t:0,stun:0,slot:i,dead:false,el,hpEl:hp,rw,st,shadow:planeAt(shadowTex,1.5),warn:planeAt(warnTex,1.9),flash:0,lean:0,arrow,kx:0,kz:0,flinch:0,fdir:1,gait:Math.random()*3,stride:0,orbit:i%2?1:-1,orbitT:1+Math.random()*2,role:null,cool:0,skin};
  f.warn.visible=false;setPoseFoe(f,'batedor-parado');renderFoe(f);foes.push(f);
 }
 function renderFoe(f){pips(f.hpEl,f.T.hp,Math.max(0,f.hp));f.hpEl.nextSibling&&f.hpEl.nextSibling.remove();f.rw.append(armorChip(f.armor));f.st.hidden=!(f.stun>0);f.warn.visible=f.state==='telegraph';}
 function removeFoe(f){if(f.m3)scene.remove(f.m3);scene.remove(f.sprite);scene.remove(f.shadow);scene.remove(f.warn);f.el.remove();f.arrow.remove();}
 function hud(){$('cd').firstChild.style.width=(1-hero.stunCd/STUN_CD)*100+'%';const k=hero.hp+'/'+hero.shield;if(k===hudKey)return;hudKey=k;setLowHp(hero.hp>0&&hero.hp<=2);pips($('hp'),MAX_HP,hero.hp);pips($('shield-pips'),SHIELD_MAX,hero.shield);$('armor').replaceChildren(armorChip(HERO_ARMOR));}
 function nextWave(){[...WAVES[wave]].forEach((c,i)=>spawn(i,c));{let sx=0,sz=0;for(const f of foes){sx+=f.x;sz+=f.z;}if(foes.length)play('troianos',{vol:.55,cut:2600,rate:1,ref:8,pos:{x:sx/foes.length,z:sz/foes.length}});}banner(wave===0?(TITLE||Maiusc(contar(WAVES[0]))):Maiusc(contar(WAVES[wave])));wave++;}
 function reset(){foes.forEach(removeFoe);foes=[];retreated=null;dying.splice(0).concat(corpses.splice(0)).forEach(f=>{if(f.m3)scene.remove(f.m3);scene.remove(f.sprite);if(f.body)scene.remove(f.body);scene.remove(f.shadow);scene.remove(f.warn);});arrows.splice(0).forEach(r=>scene.remove(r.m));wave=0;ended=null;token=.8;Object.assign(hero,{hp:START_HP,shield:SHIELD_MAX,shieldT:0,stunCd:0,act:null,inv:0,blocking:false,guard:0,x:0,z:8,vx:0,vz:0,queued:0,swing:-1,sinceSwing:9,shieldKick:0});yaw=0;pitch=-.03;kickP=kickR=fovPunch=slowT=swayX=swayY=0;fx.splice(0).forEach(p=>{scene.remove(p.sp);p.sp.material.dispose();});for(const id of EDGES)$(id).style.opacity=0;hudKey='';hud();if(MUNDO)resetWorld();else if(BATALHA)resetBattle();else nextWave();}
 const shake=p=>{if(!reduced)shakeP=Math.max(shakeP,p);};
 const kick=(p,r)=>{if(reduced)return;kickP+=p;kickR+=r;};
 const EDGES=['pain','hit-l','hit-r'];
 const toScreen=(x,y,z)=>{const v=new THREE.Vector3(x,y,z).project(camera);return {x:(v.x+1)/2*innerWidth,y:(1-v.y)/2*innerHeight,vis:v.z<1&&v.z>-1};};

 // ---- Faíscas e poeira ----
 const softTex=(inner,outer)=>{const [c,g]=canvasOf(64,64),r=g.createRadialGradient(32,32,1,32,32,31);r.addColorStop(0,inner);r.addColorStop(1,outer);g.fillStyle=r;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);};
 const sparkTex=softTex('#fff6d8','#ffb04a00'),dustTex=softTex('#c79a6a70','#c79a6a00'),fx=[];
 function burst(x,y,z,kind,n){
  const spark=kind==='spark';if(reduced)n=Math.ceil(n/2);
  for(let i=0;i<n;i++){
   const m=new THREE.SpriteMaterial({map:spark?sparkTex:dustTex,transparent:true,depthWrite:false,fog:false,blending:spark?THREE.AdditiveBlending:THREE.NormalBlending});
   const sp=new THREE.Sprite(m),a=Math.random()*6.283,up=Math.random(),v=spark?2.5+Math.random()*4.5:.5+Math.random()*1.2;
   sp.position.set(x,y+hAt(x,z),z);sp.renderOrder=3;scene.add(sp);
   fx.push({sp,vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:spark?up*5:.25+up*.7,grav:spark?13:-.2,t:0,floor:hAt(x,z)+.04,spark,len:spark?.16+Math.random()*.2:0,life:spark?.16+Math.random()*.2:.55+Math.random()*.45,s0:spark?.022:.3,s1:spark?.008:.8});
  }
 }
 function stepFx(dt){for(const p of fx.slice()){p.t+=dt;const k=p.t/p.life;if(k>=1){scene.remove(p.sp);p.sp.material.dispose();fx.splice(fx.indexOf(p),1);continue;}p.vy-=p.grav*dt;p.sp.position.x+=p.vx*dt;p.sp.position.y=Math.max(p.floor,p.sp.position.y+p.vy*dt);p.sp.position.z+=p.vz*dt;const s=p.s0+(p.s1-p.s0)*k;if(p.spark){p.sp.material.rotation=Math.atan2(p.vy,p.vx*Math.cos(yaw)-p.vz*Math.sin(yaw));p.sp.scale.set(p.len*(1-k*.6),s,1);}else p.sp.scale.set(s,s,1);p.sp.material.opacity=1-k*k;}}

 // ---- Poeira levada pelo vento, mais forte nas rajadas ----
 const drift=[];let gust=0,skyScroll=null;
 function makeDrift(){for(let i=0;i<30;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:dustTex,transparent:true,depthWrite:false,opacity:0}));s.renderOrder=3;scene.add(s);drift.push({s,x:(Math.random()-.5)*50,z:(Math.random()-.5)*50,y:.2+Math.random()*.9,w:3+Math.random()*4,h:.7+Math.random()*.8,o:.18+Math.random()*.3,ph:Math.random()*6});}}
 function stepDrift(dt,now){const t=now/1000;gust=.2+.8*Math.max(0,Math.sin(t*.31)*Math.sin(t*.17+1));setWind(gust);if(skyScroll)skyScroll.offset.x=(t*.0012)%1;if(seaTex){seaTex.offset.x=(t*.004)%1;seaTex.offset.y=(t*.012)%1;}
  const wx=1.5+2.6*gust,wz=.5*wx;
  for(const d of drift){d.x+=wx*dt;d.z+=wz*dt;let rx=d.x-hero.x,rz=d.z-hero.z;if(rx>25)d.x-=50;if(rx<-25)d.x+=50;if(rz>25)d.z-=50;if(rz<-25)d.z+=50;rx=d.x-hero.x;rz=d.z-hero.z;
   const edge=Math.max(0,Math.min(1,(25-Math.max(Math.abs(rx),Math.abs(rz)))/6));d.s.position.set(d.x,d.y+hAt(d.x,d.z),d.z);d.s.scale.set(d.w,d.h,1);d.s.material.opacity=edge*d.o*(.3+.7*gust)*(.6+.4*Math.sin(t*.8+d.ph));}}

 // ---- Combate ----
 const forward=()=>({x:-Math.sin(yaw),z:-Math.cos(yaw)});
 function inFront(reach,cone){let best=null,bd=1e9;const fw=forward();for(const f of foes){if(f.dead)continue;const dx=f.x-hero.x,dz=f.z-hero.z,d=Math.hypot(dx,dz);if(d>reach)continue;if((dx*fw.x+dz*fw.z)/(d||1)<cone)continue;if(d<bd){bd=d;best=f;}}return best;}
 // O empurrão vira velocidade: o inimigo desliza para trás em vez de pular de lugar.
 function pushFoe(f,m){const dx=f.x-hero.x,dz=f.z-hero.z,d=Math.hypot(dx,dz)||1;f.kx=dx/d*m*7;f.kz=dz/d*m*7;}
 function hurtFoe(f,amount,text,kind,push){
  if(f.T.guard&&kind==='hurt'&&f.state==='approach'&&f.stun<=0&&f.armor>0){f.flinch=.12;f.fdir=hero.act&&hero.act.side<0?1:-1;pushFoe(f,push*.5);play('escudo',{vol:.6,rate:.9+Math.random()*.15,pos:{x:f.x,z:f.z}});const dd=Math.hypot(f.x-hero.x,f.z-hero.z)||1;burst(f.x+(hero.x-f.x)/dd*.45,1.25,f.z+(hero.z-f.z)/dd*.45,'spark',10);const s=toScreen(f.x,1.45,f.z);if(s.vis)float('Defendeu',s.x,s.y,'block');return 'parry';}
  const real=Math.max(0,amount-f.armor);f.hp-=real;f.flash=.14;f.flinch=.22;f.fdir=hero.act&&hero.act.side<0?1:-1;const s=toScreen(f.x,1.45,f.z);if(s.vis&&(kind!=='aliado'||Math.hypot(f.x-hero.x,f.z-hero.z)<9))float(text+real,s.x,s.y,kind==='aliado'?'hurt':kind);if(push)pushFoe(f,push);
  if(f.T.retreat&&f.hp<=f.T.retreat&&f.hp>0){retreatFoe(f);return;}
  if(f.hp<=0){f.dead=true;f.role=null;play('tropa-cai',{vol:.7,pos:{x:f.x,z:f.z}});f.el.remove();f.arrow.remove();f.warn.visible=false;f.deadT=0;f.lean=0;setPoseFoe(f,'batedor-caindo');f.sprite.material.rotation=0;f.sprite.material.color.setRGB(1,1,1);foes=foes.filter(x=>x!==f);dying.push(f);burst(f.x,.12,f.z,'dust',6);if(kind!=='aliado')hitStop=reduced?0:Math.max(hitStop,.12);if(!foes.length&&!reduced)slowT=.42;return;}
  if(f.state==='telegraph'||f.state==='strike'){f.state='recover';f.t=.55;f.role=null;setPoseFoe(f,'batedor-parado');}
  renderFoe(f);
 }
 const dying=[],corpses=[],MAX_CORPOS=70;let retreated=null;
 function retreatFoe(f){
  f.dead=true;f.role=null;f.el.remove();f.arrow.remove();f.warn.visible=false;f.deadT=0;f.lean=0;f.retreating=true;retreated=f.T.nome;
  setPoseFoe(f,'batedor-atordoado');foes=foes.filter(x=>x!==f);dying.push(f);
  banner(f.T.nome+' recua',1800);play('troianos',{vol:.5,rate:.9,pos:{x:f.x,z:f.z}});hitStop=reduced?0:Math.max(hitStop,.14);if(!foes.length&&!reduced)slowT=.42;
 }
 function heroHit(f){
  if(hero.hp<=0||hero.inv>0)return;
  const fw=forward(),dx=f.x-hero.x,dz=f.z-hero.z,d=Math.hypot(dx,dz)||1,front=(dx*fw.x+dz*fw.z)/d>.35,side=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/d;
  if(f.T.ranged&&d>3)return;
  if(hero.blocking&&front){hero.shield--;hero.shieldT=0;hero.shieldKick=1;blockSound(f);float('Bloqueado',innerWidth/2,innerHeight*.42,'block');shake(.03);kick(.018,side*.02);burst(hero.x+dx/d*1.5,1.3,hero.z+dz/d*1.5,'spark',14);hurtFoe(f,REBOUND,'Rebote −','rebound',.7);if(!f.dead){f.state='recover';f.t=.9;f.role=null;}hud();return;}
  hurtHero(f.T.dmg,side);
 }
 function hurtHero(dmg,side){
  dmg=Math.max(0,dmg-HERO_ARMOR);hero.hp-=dmg;hero.inv=.55;sfx('ferido',.55,{rate:1});thump(.45);shake(.09);kick(.045,side*.06);float('−'+dmg,innerWidth/2,innerHeight*.42,'hurt');$('pain').style.opacity=1;if(side<-.3)$('hit-l').style.opacity=1;else if(side>.3)$('hit-r').style.opacity=1;hud();
  if(hero.hp<=0)end('lost');
 }
 function end(kind){ended=kind;running=false;setLowHp(false);if(document.pointerLockElement)document.exitPointerLock();sfx(kind==='lost'?'queda':'vitoria',.6,{rate:1});setTimeout(()=>{$('over-t').textContent=kind==='lost'?HERO_NAME+' caiu':MUNDO?'Relato entregue':BATALHA?'Troia recuou':WAVES.join('').replace(/b/g,'')?'Troianos derrotados':'Batedores derrotados';$('over-p').textContent=kind==='lost'?'Tente de novo: erga o escudo quando o círculo vermelho aparecer.':WAVES.length>1?'Você venceu as '+WAVES.length+' levas.':'Você venceu.';$('go').textContent=kind==='lost'?'Tentar de novo':'Lutar de novo';
  // No capítulo, a vitória volta para o mapa com a vida que sobrou; a derrota recomeça a luta com a vida com que ela começou.
  if(EMBED&&kind==='won'){$('go').hidden=true;setTimeout(()=>parent.postMessage({fp:'fim',kind,hp:hero.hp,recuou:retreated},'*'),1300);}
  $('over').hidden=false;},900);}
 function startSwing(){hero.swing=hero.sinceSwing<.5?-hero.swing:1;hero.queued=0;hero.act={type:'attack',t:0,dur:.42,hit:false,side:hero.swing,air:false};}
 function stepHero(dt){
  let mx=0,mz=0;if(keys.a)mx--;if(keys.d)mx++;if(keys.w)mz--;if(keys.s)mz++;
  hero.blocking=rightDown&&hero.shield>0&&!hero.act;
  hero.guard+=((hero.blocking?1:0)-hero.guard)*Math.min(1,dt*16);
  // Acelera e freia, em vez de ligar e desligar a velocidade.
  const moving=!!(mx||mz),speed=(hero.blocking?2.1:5.2)*(hero.act?.45:1);let tvx=0,tvz=0;
  if(moving){const n=Math.hypot(mx,mz),s=Math.sin(yaw),c=Math.cos(yaw);tvx=(mx*c+mz*s)/n*speed;tvz=(-mx*s+mz*c)/n*speed;}
  const ka=1-Math.exp(-dt*(moving?13:17));hero.vx+=(tvx-hero.vx)*ka;hero.vz+=(tvz-hero.vz)*ka;hero.x+=hero.vx*dt;hero.z+=hero.vz*dt;
  const pace=Math.min(1,Math.hypot(hero.vx,hero.vz)/5.2);bob+=dt*(hero.blocking?7:11)*Math.min(1,pace*2);bobAmt+=(pace-bobAmt)*Math.min(1,dt*10);
  const st=Math.floor(bob/(Math.PI/2));if(st!==hero.step){hero.step=st;if(pace>.25){hero.steps=(hero.steps||0)+1;step(.2*pace,null,hero.steps%3===0);}}
  solidOut(hero,.6);
  if(MUNDO){hero.x=Math.max(BOUNDS.x0,Math.min(BOUNDS.x1,hero.x));hero.z=Math.max(BOUNDS.z0,Math.min(BOUNDS.z1,hero.z));}else{const r=Math.hypot(hero.x,hero.z);if(r>ARENA){hero.x*=ARENA/r;hero.z*=ARENA/r;}}
  // Clique durante um golpe fica guardado e sai no golpe seguinte, no sentido contrário.
  if(left){left=false;if(hero.act)hero.queued=.34;else if(!hero.blocking)startSwing();}
  if(hero.queued>0){hero.queued-=dt;if(!hero.act&&!hero.blocking)startSwing();}
  if(bash){bash=false;if(!hero.act&&hero.stunCd<=0){hero.stunCd=STUN_CD;hero.act={type:'bash',t:0,dur:.4,hit:false,side:1};whoosh(.26,260,900,.3);}}
  const a=hero.act;
  if(a){a.t+=dt;const k=a.t/a.dur;
   if(a.type==='attack'&&!a.air&&k>=.2){a.air=true;whoosh(.2,500,2300,.3);}
   if(k>.12&&k<.5){const t=inFront(4.6,.72);if(t){const dd=Math.hypot(t.x-hero.x,t.z-hero.z);if(dd>2.2){const fw=forward();hero.x+=fw.x*3.2*dt;hero.z+=fw.z*3.2*dt;}}}
   if(k>=.45&&!a.hit){a.hit=true;
    if(a.type==='attack'){const t=inFront(3.1,.72);if(t){const dd=Math.hypot(t.x-hero.x,t.z-hero.z)||1,px=t.x+(hero.x-t.x)/dd*.4,pz=t.z+(hero.z-t.z)/dd*.4;if(hurtFoe(t,DAMAGE,'−','hurt',.75)!=='parry')hitSound(t);burst(px,1.38,pz,'spark',14);shake(.05);kick(.02,-a.side*.025);fovPunch=reduced?0:-1.6;hitStop=reduced?0:Math.max(hitStop,.07);}}
    else{const t=inFront(2.7,.6);blockSound(t);if(t){const dd=Math.hypot(t.x-hero.x,t.z-hero.z)||1;t.armor=0;hurtFoe(t,DAMAGE,'−','hurt',1.3);burst(t.x+(hero.x-t.x)/dd*.4,1.3,t.z+(hero.z-t.z)/dd*.4,'spark',16);if(!t.dead){t.stun=STUN_S;t.state='stunned';t.role=null;setPoseFoe(t,'batedor-atordoado');renderFoe(t);}shake(.08);kick(.03,0);fovPunch=reduced?0:-2.4;hitStop=reduced?0:Math.max(hitStop,.09);}}
   }
   if(a.t>=a.dur){hero.act=null;hero.sinceSwing=0;}
  }
  hero.sinceSwing+=dt;hero.shieldKick*=Math.exp(-dt*9);
  if(hero.inv>0)hero.inv-=dt;
  if(hero.stunCd>0)hero.stunCd=Math.max(0,hero.stunCd-dt);
  if(!hero.blocking&&hero.shield<SHIELD_MAX){hero.shieldT+=dt;if(hero.shieldT>=4){hero.shieldT=0;hero.shield++;}}
  for(const id of EDGES){const el=$(id).style,p=parseFloat(el.opacity||0);if(p>0)el.opacity=Math.max(0,p-dt*2.2);}
  hud();
 }
 const wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a));
 // Só um ataca por vez. A preferência é de quem está à vista; quem acabou de atacar espera.
 function pickAttacker(){
  if(token>0||foes.some(f=>f.role==='attack'||f.state==='telegraph'||f.state==='strike'))return;
  const fw=forward();let best=null,score=1e9;
  for(const f of foes){if(f.state!=='approach'||f.stun>0||f.T.ranged||(BATALHA&&f.vs))continue;const dx=f.x-hero.x,dz=f.z-hero.z,d=Math.hypot(dx,dz)||1,s=d+((dx*fw.x+dz*fw.z)/d>.55?0:3.5)+f.cool;if(s<score){score=s;best=f;}}
  if(best)best.role='attack';
 }
 // Arqueiro: fica longe, recua quando o herói chega perto, mira e solta a flecha.
 const arrows=[],arrowGeo=new THREE.CylinderGeometry(.013,.013,.85,5),arrowMat=new THREE.MeshBasicMaterial({color:0x4a3220}),UP=new THREE.Vector3(0,1,0);
 function stepArcher(f,dt,d,dx,dz){
  const want=11;
  if(f.state==='approach'){
   const a=Math.atan2(f.x-hero.x,f.z-hero.z);f.orbitT-=dt;if(f.orbitT<=0){f.orbitT=2+Math.random()*2.5;f.orbit=Math.random()<.5?-1:1;}
   const tx=hero.x+Math.sin(a+f.orbit*.25)*want,tz=hero.z+Math.cos(a+f.orbit*.25)*want,ax=tx-f.x,az=tz-f.z,ad=Math.hypot(ax,az),sp=d<want-2?2.6:1.5;
   if(ad>.3){f.x+=ax/ad*sp*dt;f.z+=az/ad*sp*dt;}
   // Fica dentro da arena: encurralado na borda, pode ser alcançado.
   const rr=Math.hypot(f.x,f.z);if(rr>ARENA-.5){f.x*=(ARENA-.5)/rr;f.z*=(ARENA-.5)/rr;}
   f.shotT-=dt;
   if(f.shotT<=0&&d<20&&d>3.2&&!foes.some(o=>o!==f&&o.state==='aim')){f.state='aim';f.t=inView(f).on?1.05:1.4;f.t0=f.t;setPoseFoe(f,'batedor-preparando');renderFoe(f);whoosh(.5,180,520,.1,{x:f.x,z:f.z});}
  }else if(f.state==='aim'){f.t-=dt;f.lean=-Math.min(.05,(f.t0-f.t)*.12);if(f.t<=0){f.lean=0;shoot(f);f.state='loose';f.t=.3;setPoseFoe(f,'batedor-ataque');renderFoe(f);}}
  else if(f.state==='loose'){f.t-=dt;if(f.t<=0){f.state='approach';f.shotT=2.6+Math.random()*1.8;setPoseFoe(f,'batedor-parado');renderFoe(f);}}
  else if(f.state==='recover'){f.t-=dt;f.x-=dx/d*1.7*dt;f.z-=dz/d*1.7*dt;if(f.t<=0){f.state='approach';setPoseFoe(f,'batedor-parado');}}
  else f.state='approach';
 }
 function shoot(f){
  const y0=hAt(f.x,f.z)+1.5,tx=hero.x+hero.vx*.25,tz=hero.z+hero.vz*.25,ty=hAt(hero.x,hero.z)+1.25,dx=tx-f.x,dz=tz-f.z,dy=ty-y0,dist=Math.hypot(dx,dz)||1,v=24,tt=dist/v;
  const m=new THREE.Mesh(arrowGeo,arrowMat);scene.add(m);
  arrows.push({m,x:f.x,y:y0,z:f.z,vx:dx/tt,vz:dz/tt,vy:dy/tt+9.8*tt/2,t:0,from:f,stuck:0});
  play('flecha',{vol:.55,rate:.95+Math.random()*.1,pos:{x:f.x,z:f.z}});
 }
 function stepArrows(dt){
  for(const r of arrows.slice()){
   if(r.stuck){r.stuck-=dt;if(r.stuck<=0){scene.remove(r.m);arrows.splice(arrows.indexOf(r),1);}continue;}
   r.t+=dt;r.vy-=9.8*dt;r.x+=r.vx*dt;r.y+=r.vy*dt;r.z+=r.vz*dt;
   const dir=new THREE.Vector3(r.vx,r.vy,r.vz).normalize();r.m.position.set(r.x,r.y,r.z);r.m.quaternion.setFromUnitVectors(UP,dir);
   const hx=r.x-hero.x,hz=r.z-hero.z,hy=r.y-hAt(hero.x,hero.z);
   if(Math.hypot(hx,hz)<.75&&hy>.3&&hy<2.1&&running){
    const fw=forward(),hd=Math.hypot(r.vx,r.vz)||1,front=-(r.vx*fw.x+r.vz*fw.z)/hd>.35,side=(-r.vx*Math.cos(yaw)+r.vz*Math.sin(yaw))/hd;
    scene.remove(r.m);arrows.splice(arrows.indexOf(r),1);
    if(hero.blocking&&front){hero.shieldKick=Math.max(hero.shieldKick,.7);play('escudo',{vol:.5,rate:1.25,pos:{x:hero.x+fw.x,z:hero.z+fw.z}});float('Flecha no escudo',innerWidth/2,innerHeight*.42,'block');kick(.012,side*.015);burst(hero.x+fw.x*1.2,1.3,hero.z+fw.z*1.2,'spark',8);}
    else if(hero.inv<=0&&hero.hp>0){hurtHero(r.from.T.dmg,side);}
    continue;
   }
   if(r.y<=hAt(r.x,r.z)+.05){r.y=hAt(r.x,r.z)+.2;r.m.position.y=r.y;r.stuck=4;burst(r.x,.05,r.z,'dust',2);continue;}
   if(r.t>3){scene.remove(r.m);arrows.splice(arrows.indexOf(r),1);}
  }
 }
 // ---- Mundo contínuo: lugares, objetivo e conversa no próprio lugar ----
 const W={stage:'ida',talked:false,choice:null,talking:false};
 function spawnAt(code,x,z,grp,wake){spawn(foes.length,code);const f=foes[foes.length-1];f.x=x;f.z=z;f.state='idle';f.grp=grp;f.wake=wake;return f;}
 function resetWorld(){
  Object.assign(W,{stage:'ida',talked:false,choice:null,talking:false});hero.x=0;hero.z=CAMP_Z-2;yaw=0;
  spawnAt('b',-7,-138,'patrulha',24);spawnAt('b',-3,-141,'patrulha',24);
  spawnAt('g',-2.5,GATE_Z+5,'portao',28);spawnAt('b',3,GATE_Z+6,'portao',28);
  $('goal-w').hidden=false;banner('Acampamento grego',1800);goal();
 }
 const PLACES={santuario:{...SANCT,nome:'Santuário de Apolo'},portao:{x:0,z:GATE_Z+6,nome:'Portão de Troia'},camp:{x:0,z:CAMP_Z,nome:'Acampamento'}};
 function goal(){
  const t=W.stage==='ida'?PLACES.portao:PLACES.camp,el=$('goal-w');if(!el)return;
  const dx=t.x-hero.x,dz=t.z-hero.z,d=Math.hypot(dx,dz),fw=forward(),rel=Math.atan2(dx*Math.cos(yaw)-dz*Math.sin(yaw),dx*fw.x+dz*fw.z);
  el.querySelector('b').textContent=(W.stage==='ida'?'Reconheça o portão de Troia':'Volte ao acampamento com o relato')+' · '+Math.round(d)+' m';
  el.querySelector('i').style.transform='rotate('+rel+'rad)';
  const near=!W.talked&&Math.hypot(SANCT.x-hero.x,SANCT.z-hero.z)<7;$('talk-hint').hidden=!near||W.talking;
 }
 let fireT=0;
 function stepWorld(dt){
  goal();
  // Fogo do altar: faíscas subindo no meio do círculo de pedras.
  fireT-=dt;if(fireT<=0){fireT=.12;burst(SANCT.x,.5,SANCT.z,'spark',1);}
  if(W.stage==='ida'&&!foes.some(f=>f.grp==='portao')&&!dying.length){
   W.stage='volta';banner('Portão reconhecido. Volte ao acampamento!',2600);play('troianos',{vol:.7,rate:.95,ref:10,pos:{x:0,z:GATE_Z-8}});
   const a=spawnAt('b',-2,GATE_Z-2,'perseguidores',99),b=spawnAt('b',2.5,GATE_Z-3,'perseguidores',99);a.state=b.state='approach';
  }
  if(W.stage==='volta'&&hero.z>CAMP_Z-4){W.stage='fim';end('won');}
 }
 // Conversa no lugar: a pintura da cena aparece ao lado, com as falas e as escolhas.
 const LINES=[['narrador','O círculo de pedras é um santuário de Apolo. Uma mulher cuida do altar.'],['Criseida','Sou Criseida, filha de Crises, sacerdote de Apolo. Este lugar é do deus. Nada aqui é de vocês.']];
 function talk(){
  if(W.talked||W.talking)return;W.talking=true;keys.w=keys.a=keys.s=keys.d=false;if(document.pointerLockElement)document.exitPointerLock();
  const box=$('talk-w'),who=box.querySelector('h3'),txt=box.querySelector('p'),ch=box.querySelector('.ch');box.hidden=false;let i=0;
  const show=()=>{const [w,t]=LINES[i];who.textContent=w==='narrador'?'':w;txt.textContent=t;ch.replaceChildren();
   if(i<LINES.length-1){const b=document.createElement('button');b.textContent='Continuar';b.onclick=()=>{i++;show();};ch.append(b);}
   else for(const [id,label] of [['take','Levar Criseida e as oferendas'],['respect','Respeitar o santuário']]){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{W.choice=id;who.textContent=id==='take'?'Criseida':'Criseida';txt.textContent=id==='take'?'Meu pai vai rezar por isso. E Apolo escuta o meu pai.':'Então vá em paz, grego. Que o arco de Apolo não o encontre.';ch.replaceChildren();const c=document.createElement('button');c.textContent='Seguir caminho';c.onclick=()=>{box.hidden=true;W.talking=false;W.talked=true;askLock();};ch.append(c);};ch.append(b);}
  };show();
 }
 // ---- Batalha: dezenas de troianos contra o Ájax e aliados gregos ----
 // Até chegar a arte dos gregos, eles usam a pintura do batedor em azul.
 const allies=[],B={total:30,sent:0,next:0,aiT:0};
 const ALLY={nome:'grego',plural:'gregos',hp:5,armor:0,dmg:1,scale:1,tint:[1,1,1],ally:true};
 const MIX='bbgbabbgbbabgbb';
 function resetBattle(){
  allies.splice(0).forEach(a=>{scene.remove(a.sprite);scene.remove(a.shadow);scene.remove(a.warn);});Object.assign(B,{sent:0,next:1.2,aiT:0});
  for(let i=0;i<10;i++){spawn(foes.length,'b','grego');const a=foes.pop();a.el.remove();a.arrow.remove();Object.assign(a,{T:ALLY,hp:ALLY.hp,armor:0,ally:true,vs:null,duelT:1+Math.random(),slot:i,x:-13.5+i*3+(Math.random()-.5),z:3+Math.random()*1.5});a.pose=null;setPoseFoe(a,'batedor-parado');allies.push(a);}
  $('goal-w').hidden=false;banner('Troia ataca o acampamento!',2000);
 }
 function stepBattle(dt){
  B.next-=dt;
  if(B.sent<B.total&&B.next<=0&&foes.length<14){
   const n=Math.min(5,B.total-B.sent),cx=(Math.random()-.5)*24;
   for(let i=0;i<n;i++){const code=MIX[(B.sent+i)%MIX.length];spawn(foes.length,code);const f=foes[foes.length-1];f.x=cx+(i-2)*2.2+(Math.random()-.5);f.z=-ARENA+1.5+Math.random()*3;f.state='approach';f.vs=null;}
   B.sent+=n;B.next=6.5;play('troianos',{vol:.65,cut:2600,rate:.95+Math.random()*.1,ref:9,pos:{x:cx,z:-ARENA}});if(B.sent>n)banner('Mais troianos!');
  }
  B.aiT-=dt;if(B.aiT<=0){B.aiT=.35;assign();}
  for(const a of allies.slice())stepAlly(a,dt);
  const caidos=B.sent-foes.length,el=$('goal-w');el.querySelector('i').textContent='⚔';el.querySelector('b').textContent='Troianos caídos '+caidos+' de '+B.total+' · Gregos de pé '+allies.length;
  if(B.sent>=B.total&&!foes.length)end('won');
 }
 // Cada grego escolhe um troiano (no máximo dois gregos no mesmo); o troiano perto do Ájax ataca o Ájax, até quatro.
 function assign(){
  for(const a of allies){if(a.vs&&(a.vs.dead||!foes.includes(a.vs)))a.vs=null;
   if(!a.vs){let best=null,bd=1e9;for(const f of foes){const n=allies.filter(o=>o.vs===f).length;if(n>=2)continue;const d=Math.hypot(f.x-a.x,f.z-a.z)+n*5+(Math.hypot(f.x-hero.x,f.z-hero.z)<3?6:0);if(d<bd){bd=d;best=f;}}a.vs=best;}}
  let onHero=0;
  const byHero=foes.slice().sort((p,q)=>Math.hypot(p.x-hero.x,p.z-hero.z)-Math.hypot(q.x-hero.x,q.z-hero.z));
  for(const f of byHero){
   if(f.T.ranged){f.vs=null;continue;}
   const dh=Math.hypot(f.x-hero.x,f.z-hero.z),busyOnHero=f.state==='telegraph'||f.state==='strike'||f.state==='recover'||f.role==='attack';
   const mine=allies.filter(a=>a.vs===f).sort((p,q)=>Math.hypot(p.x-f.x,p.z-f.z)-Math.hypot(q.x-f.x,q.z-f.z))[0];
   if(busyOnHero||(dh<7&&onHero<4)||!allies.length){f.vs=null;onHero++;continue;}
   if(mine){f.vs=mine;continue;}
   if(onHero<4){f.vs=null;onHero++;continue;}
   let best=null,bd=1e9;for(const a of allies){const d=Math.hypot(a.x-f.x,a.z-f.z);if(d<bd){bd=d;best=a;}}f.vs=best;
  }
 }
 // Duelo entre dois soldados: chegam perto, trocam golpes; metade acerta, metade bate no escudo.
 function duel(u,v,dt){
  const dx=v.x-u.x,dz=v.z-u.z,d=Math.hypot(dx,dz)||1;
  if(u.poseT>0){u.poseT-=dt;if(u.poseT<=0)setPoseFoe(u,'batedor-parado');}
  if(d>1.75){const sp=u.ally?3.3:3.1;u.x+=dx/d*sp*dt;u.z+=dz/d*sp*dt;}
  u.duelT=(u.duelT??1)-dt;
  if(d<=2.2&&u.duelT<=0){
   u.duelT=1.2+Math.random()*1.4;setPoseFoe(u,'batedor-ataque');u.poseT=.3;const pos={x:u.x,z:u.z};
   if(Math.random()<.5){play(Math.random()<.5?'espada':'lanca',{vol:.32,cut:480,rate:.9+Math.random()*.2,pos});if(v.ally)hurtAlly(v,u.T.dmg);else hurtFoe(v,u.T.dmg,'−','aliado',0);}
   else play('escudo',{vol:.26,rate:1+Math.random()*.2,pos});
  }
 }
 function hurtAlly(a,dmg){
  a.hp-=Math.max(0,dmg-a.armor);a.flash=.14;a.flinch=.22;
  if(a.hp>0)return;
  a.dead=true;play('tropa-cai',{vol:.5,pos:{x:a.x,z:a.z}});allies.splice(allies.indexOf(a),1);for(const f of foes)if(f.vs===a)f.vs=null;
  a.deadT=0;a.lean=0;a.kx=a.kz=0;setPoseFoe(a,'batedor-caindo');a.sprite.material.rotation=0;dying.push(a);burst(a.x,.12,a.z,'dust',5);
  if(Math.hypot(a.x-hero.x,a.z-hero.z)<14)banner('Um grego caiu');
 }
 function stepAlly(a,dt){
  const ox=a.x,oz=a.z;a.flinch=Math.max(0,a.flinch-dt);
  if(a.vs&&!a.vs.dead)duel(a,a.vs,dt);
  else{if(a.poseT>0){a.poseT-=dt;if(a.poseT<=0)setPoseFoe(a,'batedor-parado');}const tx=hero.x-13.5+a.slot*3,tz=hero.z-4,dx=tx-a.x,dz=tz-a.z,d=Math.hypot(dx,dz);if(d>1.5){a.x+=dx/d*2.4*dt;a.z+=dz/d*2.4*dt;}}
  const hd=Math.hypot(a.x-hero.x,a.z-hero.z)||1;if(hd<2.4){const m=Math.min(2.4-hd,4*dt);a.x+=(a.x-hero.x)/hd*m;a.z+=(a.z-hero.z)/hd*m;}
  separate(a);
  const r=Math.hypot(a.x,a.z);if(r>ARENA){a.x*=ARENA/r;a.z*=ARENA/r;}
  const mv=Math.hypot(a.x-ox,a.z-oz);if(dt>0&&mv/dt>.4){a.mvx=a.x-ox;a.mvz=a.z-oz;}a.gait+=mv*3.4;if(dt>0)a.stride+=((mv/dt>.4?1:0)-a.stride)*Math.min(1,dt*10);
 }
 // Cada soldado ocupa um círculo de 0,56 m; o Ájax, 0,7 m. Inimigo cede inteiro ao Ájax; aliado divide o empurrão, então o Ájax não passa por dentro dele.
 const BODY=.56;
 function separate(f){
  const hd=Math.hypot(f.x-hero.x,f.z-hero.z)||1,hm=BODY+.7;
  if(hd<hm){const m=hm-hd,nx=(f.x-hero.x)/hd,nz=(f.z-hero.z)/hd;if(f.ally){f.x+=nx*m*.5;f.z+=nz*m*.5;hero.x-=nx*m*.5;hero.z-=nz*m*.5;}else{f.x+=nx*m;f.z+=nz*m;}}
  for(const o of BATALHA?foes.concat(allies):foes){if(o===f)continue;const ex=f.x-o.x,ez=f.z-o.z,e=Math.hypot(ex,ez)||1;if(e<2*BODY){const m=(2*BODY-e)/2;f.x+=ex/e*m;f.z+=ez/e*m;o.x-=ex/e*m;o.z-=ez/e*m;}}
  solidOut(f,BODY);
 }
 function solidOut(b,r){for(const o of solids){const ex=b.x-o.x,ez=b.z-o.z,e=Math.hypot(ex,ez)||1e-4,m=o.r+r;if(e<m){const nx=ex/e,nz=ez/e;b.x=o.x+nx*m;b.z=o.z+nz*m;if(b.vx!==undefined){const vn=b.vx*nx+b.vz*nz;if(vn<0){b.vx-=vn*nx;b.vz-=vn*nz;}}}}}
 function inView(f){const fw=forward(),dx=f.x-hero.x,dz=f.z-hero.z,c=Math.cos(yaw),s=Math.sin(yaw),rel=Math.atan2(dx*c-dz*s,dx*fw.x+dz*fw.z),half=Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect);return {rel,on:Math.abs(rel)<half*.92};}
 function stepFoe(f,dt){
  const ox=f.x,oz=f.z;
  f.x+=f.kx*dt;f.z+=f.kz*dt;const dk=Math.exp(-7*dt);f.kx*=dk;f.kz*=dk;f.flinch=Math.max(0,f.flinch-dt);f.cool=Math.max(0,f.cool-dt);
  const dx=hero.x-f.x,dz=hero.z-f.z,d=Math.hypot(dx,dz)||1;
  if(f.state==='idle'){if(Math.hypot(hero.x-f.x,hero.z-f.z)<f.wake){for(const o of foes)if(o.grp===f.grp&&o.state==='idle')o.state='approach';play('troianos',{vol:.5,cut:2200,rate:1.05,ref:8,pos:{x:f.x,z:f.z}});banner(f.grp==='portao'?'Os guardas do portão':'Patrulha troiana');}return;}
  if(BATALHA&&f.vs&&!f.vs.dead&&f.stun<=0&&f.state==='approach'&&!f.T.ranged)duel(f,f.vs,dt);
  else if(f.stun>0){f.stun-=dt;f.lean=Math.sin(performance.now()/90)*.07;if(f.stun<=0){f.stun=0;f.lean=0;f.state='approach';setPoseFoe(f,'batedor-parado');renderFoe(f);}}
  else if(f.T.ranged)stepArcher(f,dt,d,dx,dz);
  else if(f.state==='approach'){
   // Quem espera a vez circula e se afasta dos outros, fechando o cerco; quem vai atacar entra.
   const a=Math.atan2(f.x-hero.x,f.z-hero.z),SEP=foes.length>2?1.75:1.3;let spread=0;
   for(const o of foes){if(o===f)continue;const da=wrapA(a-Math.atan2(o.x-hero.x,o.z-hero.z));if(Math.abs(da)<SEP)spread+=(da>=0?1:-1)*(SEP-Math.abs(da));}
   f.orbitT-=dt;if(f.orbitT<=0){f.orbitT=1.6+Math.random()*2.4;f.orbit=Math.random()<.5?-1:1;}
   const attacking=f.role==='attack',want=attacking?2.7:4.6+(f.slot%2)*.5,lead=Math.max(-.9,Math.min(.9,attacking?spread*.2:spread*.9+f.orbit*.3));
   const tx=hero.x+Math.sin(a+lead)*want,tz=hero.z+Math.cos(a+lead)*want,ax=tx-f.x,az=tz-f.z,ad=Math.hypot(ax,az),sp=d>want+1.2?3.3:attacking?3.6:1.7;
   if(ad>.12){f.x+=ax/ad*sp*dt;f.z+=az/ad*sp*dt;}
   if(attacking&&d<3.4&&token<=0){token=1.05;f.role=null;f.state='telegraph';f.t=inView(f).on?.62:.9;f.t0=f.t;setPoseFoe(f,'batedor-preparando');renderFoe(f);whoosh(.46,260,1050,.16,{x:f.x,z:f.z});}
  }else if(f.state==='telegraph'){f.t-=dt;f.lean=-Math.min(.07,(f.t0-f.t)*.2);if(f.t<=0){f.lean=0;f.cool=2.2;f.state='strike';f.t=.2;setPoseFoe(f,'batedor-ataque');renderFoe(f);play('lanca',{vol:.6,cut:520,pos:{x:f.x,z:f.z}});}}
  else if(f.state==='strike'){f.t-=dt;f.x+=dx/d*7.5*dt;f.z+=dz/d*7.5*dt;if(f.t<=0){if(Math.hypot(hero.x-f.x,hero.z-f.z)<2.4)heroHit(f);if(!f.dead&&f.state==='strike'){f.state='recover';f.t=1.05;}if(!f.dead)setPoseFoe(f,'batedor-parado');}}
  else if(f.state==='recover'){f.t-=dt;f.x-=dx/d*1.7*dt;f.z-=dz/d*1.7*dt;if(f.t<=0)f.state='approach';}
  // Ninguém atravessa o herói, outro soldado, tenda, árvore ou pedra.
  separate(f);
  const mv=Math.hypot(f.x-ox,f.z-oz);f.gait+=mv*3.4;const fs_=Math.floor(f.gait/Math.PI);if(fs_!==f.step){f.step=fs_;if(dt>0&&mv/dt>.6){step(.32,{x:f.x,y:.1,z:f.z},Math.random()<.3);burst(f.x,.04,f.z,'dust',1);}}if(dt>0)f.stride+=((mv/dt>.4?1:0)-f.stride)*Math.min(1,dt*10);
 }
 // ---- Mãos em primeiro plano ----
 const ease=k=>k*k*(3-2*k);
 // Sequência de quadros pintados de cada golpe, com o giro do braço ligando um quadro ao outro.
 // O braço inteiro corre num arco pela tela (x, y em unidades da tela, giro em graus); o quadro troca no meio do trecho rápido.
 // Golpe 1: arma para trás à direita, corta para a esquerda e para baixo. Golpe -1: volta de revés, da esquerda para a direita.
 const SWING={1:[[0,'guarda',0,0,0],[.26,'direita',55,-30,10],[.42,'alto',-170,-70,-6],[.58,'baixo',-430,40,-14],[.72,'baixo',-400,70,-10],[1,'guarda',0,0,0]],
  '-1':[[0,'guarda',0,0,0],[.24,'baixo',-380,50,-12],[.4,'baixo',-250,-10,-4],[.56,'direita',40,-40,16],[.7,'direita',110,10,22],[1,'guarda',0,0,0]]};
 let shownFrame='';
 function showFrame(n){if(n===shownFrame)return;shownFrame=n;for(const i of $('arm').children)i.classList.toggle('on',i.dataset.f===n);}
 function paintHands(){
  const W=innerWidth,H=innerHeight,u=H/800,idleY=reduced?0:Math.sin(bob*2)*7*bobAmt,idleX=reduced?0:Math.cos(bob)*9*bobAmt;
  let frame='guarda',rot=0,scale=1,ox=0,oy=0;const a=hero.act;
  if(a&&a.type==='attack'){const k=Math.min(1,a.t/a.dur),K=SWING[a.side];let i=0;while(i<K.length-2&&k>K[i+1][0])i++;const A=K[i],B=K[i+1],p=Math.min(1,(k-A[0])/(B[0]-A[0])),e=ease(p);
   frame=p<.5?A[1]:B[1];ox=A[2]+(B[2]-A[2])*e;oy=A[3]+(B[3]-A[3])*e;rot=A[4]+(B[4]-A[4])*e;
   scale=1+.06*Math.sin(k*Math.PI);
  }
  showFrame(frame);
  // O ponto fixo é o meio do braço na borda de baixo do quadro, sempre fora da tela.
  $('arm').style.transform='translate('+(W-81*u+idleX+swayX*u+ox*u)+'px,'+(H+84*u+idleY+swayY*u+oy*u)+'px) rotate('+rot+'deg) scale('+scale*u+')';
  let ss=.46+.38*hero.guard,sr=0;
  if(a&&a.type==='bash'){const k=a.t/a.dur,e=k<.4?ease(k/.4):1-ease((k-.4)/.6);ss+=.3*e;sr+=2*e;}
  ss-=.02*hero.shieldKick;sr-=2*hero.shieldKick;
  const sx=Math.min(-24*u,-60*u-idleX*.7+swayX*.75*u-14*u*hero.shieldKick),sy=H+44*u+idleY*.7+Math.max(0,swayY*.75*u)+34*u*hero.shieldKick;
  $('shield').style.transform='translate('+sx+'px,'+sy+'px) rotate('+sr+'deg) scale('+ss*u+')';
 }
 function placeHands(){
  for(const i of $('arm').children)i.style.cssText='width:740px;height:740px;left:-659px;top:-740px';
  $('s-img').style.cssText='height:800px;width:auto;left:0;top:-800px';
  showFrame('guarda');
 }
 // ---- Laço ----
 function frame(now){
  requestAnimationFrame(frame);
  const raw=Math.min((now-last)/1000||0,.05);last=now;
  const dt=slowT>0?raw*.3:raw;slowT=Math.max(0,slowT-raw);
  if(hitStop>0)hitStop-=raw;
  else if(running){token-=dt;pickAttacker();stepHero(dt);if(running)for(const f of foes.slice()){stepFoe(f,dt);if(!running)break;}if(BATALHA&&running)stepBattle(dt);if(!MUNDO&&!BATALHA&&running&&!foes.length&&!dying.length){if(wave<WAVES.length)nextWave();else end('won');}if(MUNDO&&running)stepWorld(dt);}
  stepFx(raw);stepDrift(raw,now);fireClock-=raw;if(fireClock<=0&&fires.length){fireClock=.09;const f=fires[Math.floor(Math.random()*fires.length)];if(Math.hypot(f.x-hero.x,f.z-hero.z)<45)burst(f.x,.7,f.z,'spark',1);}if(hitStop<=0)stepArrows(dt);listen();
  if(!locked&&running&&edge)yaw-=edge*raw*1.6;
  for(const f of dying.slice()){f.deadT+=dt;if(f.retreating){const dx=f.x-hero.x,dz=f.z-hero.z,d=Math.hypot(dx,dz)||1,k=Math.min(1,f.deadT/1.8);f.x+=dx/d*2.6*dt;f.z+=dz/d*2.6*dt;f.gait+=2.6*dt*3.4;const gh=hAt(f.x,f.z);f.sprite.position.set(f.x,gh,f.z);f.shadow.position.set(f.x,gh+.03,f.z);if(f.m3){f.m3.position.set(f.x,gh,f.z);f.m3.rotation.y=Math.atan2(dx,dz);f.m3.visible=k<.75;foePlay(f,'correr',{ts:.7});f.mix.update(raw);}if(f.deadT>.5)setPoseFoe(f,'batedor-parado');f.sprite.material.opacity=k<.6?1:1-(k-.6)/.4;f.shadow.material.opacity=1-k;if(k>=1){dying.splice(dying.indexOf(f),1);scene.remove(f.sprite);scene.remove(f.shadow);scene.remove(f.warn);if(f.m3)scene.remove(f.m3);}continue;}f.x+=f.kx*dt;f.z+=f.kz*dt;const dk=Math.exp(-7*dt);f.kx*=dk;f.kz*=dk;const k=Math.min(1,f.deadT/1.15),gh=hAt(f.x,f.z);
   if(!f.body&&f.m3){f.body=f.m3;f.tomba=f.x>hero.x?-1:1;scene.remove(f.sprite);}
   if(!f.body){if(f.shown!==f.pose)showTex(f,f.pose,false);const g=new THREE.PlaneGeometry(f.bw,f.bh);g.translate(0,f.bh/2,0);f.body=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:f.sprite.material.map,transparent:true,alphaTest:.25,side:THREE.DoubleSide}));f.body.rotation.order='YXZ';scene.add(f.body);scene.remove(f.sprite);f.tomba=f.x>hero.x?-1:1;}
   const k1=Math.min(1,k/.4),k2=Math.max(0,(k-.45)/.55),e2=k2*k2;
   f.body.position.set(f.x,gh+Math.sin(k1*Math.PI)*.22-.1*e2,f.z);f.body.rotation.y=Math.atan2(hero.x-f.x,hero.z-f.z);f.body.rotation.z=f.tomba*(.22*k1+1.18*e2);f.shadow.position.set(f.x,gh+.03,f.z);f.shadow.material.opacity=1-.4*k2;
   if(k>=1){dying.splice(dying.indexOf(f),1);scene.remove(f.warn);if(f.body.material)f.body.material.color.setRGB(.8,.76,.72);corpses.push(f);if(corpses.length>MAX_CORPOS){const o=corpses.shift();scene.remove(o.body);scene.remove(o.shadow);}}}
  for(const c of corpses)c.body.rotation.y=Math.atan2(hero.x-c.x,hero.z-c.z);
  for(const f of BATALHA?foes.concat(allies):foes){
   f.flash=Math.max(0,f.flash-raw);if(MUNDO)foe3D(f,raw);
   const hop=reduced?0:Math.abs(Math.sin(f.gait))*.012*f.stride,sway=reduced?0:Math.sin(f.gait)*.012*f.stride,fl=f.flinch>0?Math.sin(f.flinch/.22*Math.PI)*.17*f.fdir:0,breath=reduced?0:Math.sin(now/430+f.slot*1.7)*.008,sq=f.flash/.14;
   faceView(f);const wk=f.sprite.material.userData.walk;
   if(wk){if(f.shown===f.pose&&/-parado$/.test(f.pose)){const s=Math.sin(f.gait),a=reduced?0:.17*f.stride;f.blink=(f.blink??1+Math.random()*3)-raw;if(f.blink<-.14)f.blink=1.8+Math.random()*3.5;
     wk.set(Math.max(0,s)*a,Math.max(0,-s)*a,1+(f.blink<0&&f.stun<=0?Math.sin(-f.blink/.14*Math.PI):0));}else wk.z=0;}
   const gh=hAt(f.x,f.z);f.sprite.position.set(f.x,gh+hop,f.z);f.sprite.material.rotation=f.lean+sway+fl;f.sprite.scale.set(f.bw*(1+sq*.06),f.bh*(1+breath-sq*.04+(f.shown!==f.pose?Math.abs(Math.sin(f.gait))*.025*f.stride:0)),1);
   const c=f.sprite.material.color;if(f.flash>0)c.setRGB(1,.42,.3);else if(f.stun>0)c.setRGB(.74,.82,1);else if(f.state==='telegraph'){const p=.5+.5*Math.sin(now/45);c.setRGB(1,.78+.12*p,.68+.14*p);}else c.setRGB(...f.T.tint);
   f.shadow.position.set(f.x,gh+.04,f.z);f.warn.position.set(f.x,gh+.05,f.z);
   const s=toScreen(f.x,2.22,f.z);f.el.style.display=s.vis&&(f.state!=='idle'||Math.hypot(f.x-hero.x,f.z-hero.z)<30)&&!(BATALHA&&Math.hypot(f.x-hero.x,f.z-hero.z)>14)?'':'none';f.el.style.transform='translate('+s.x+'px,'+s.y+'px) translate(-50%,-100%)';
   // Ataque vindo de fora da tela: uma seta vermelha na borda, apontando o lado.
   const v=inView(f),off=f.state==='telegraph'&&!v.on;f.arrow.hidden=!off;if(off){const px=innerWidth/2+Math.sin(v.rel)*innerWidth*.42,py=innerHeight/2-Math.cos(v.rel)*innerHeight*(Math.cos(v.rel)<0?.3:.4),pulse=1+Math.sin(now/60)*.12;f.arrow.style.transform='translate('+px+'px,'+py+'px) rotate('+v.rel+'rad) scale('+pulse+')';}
  }
  const sh=shakeP>.002?shakeP:0;shakeP*=.86;
  if(skyMesh){skyMesh.position.x=hillMesh.position.x=hero.x;skyMesh.position.z=hillMesh.position.z=hero.z;}
  camera.position.set(hero.x+Math.sin(now/19)*sh*.5,EYE+hAt(hero.x,hero.z)+(reduced?0:Math.sin(bob*2)*.035*bobAmt)+Math.cos(now/23)*sh*.4,hero.z);
  const decay=Math.exp(-raw*13);kickP*=decay;kickR*=decay;fovPunch*=Math.exp(-raw*10);swayX*=Math.exp(-raw*9);swayY*=Math.exp(-raw*9);
  const act=hero.act,swingRoll=!reduced&&act&&act.type==='attack'?Math.sin(Math.min(1,act.t/act.dur)*Math.PI)*.018*act.side:0;
  const fov=70+(reduced?0:2.4*Math.min(1,Math.hypot(hero.vx,hero.vz)/5.2))+fovPunch;if(Math.abs(fov-camera.fov)>.02){camera.fov=fov;camera.updateProjectionMatrix();}
  camera.rotation.set(pitch+kickP,yaw,Math.sin(now/27)*sh*.25+kickR+swingRoll);
  if(MUNDO){stepThird(raw);camera.position.x+=Math.sin(now/19)*sh*.5;camera.position.y+=Math.cos(now/23)*sh*.4;}else paintHands();
  renderer.render(scene,camera);
 }
 function resize(){const w=innerWidth,h=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 addEventListener('resize',resize);
 // ---- Controles ----
 const KEY={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d'};let edge=0;
 addEventListener('keydown',e=>{if(KEY[e.code]){keys[KEY[e.code]]=true;e.preventDefault();}if(e.code==='KeyE'&&running&&!e.repeat)bash=true;if(MUNDO&&e.code==='KeyF'&&running&&!e.repeat&&!$('talk-hint').hidden)talk();});
 addEventListener('keyup',e=>{if(KEY[e.code])keys[KEY[e.code]]=false;});
 addEventListener('blur',()=>{Object.keys(keys).forEach(k=>keys[k]=false);rightDown=false;});
 const look=(dx,dy)=>{yaw-=dx*.0024;pitch=Math.max(-.7,Math.min(.5,pitch-dy*.0022));if(!reduced){swayX=Math.max(-46,Math.min(46,swayX-dx*.22));swayY=Math.max(-30,Math.min(30,swayY-dy*.16));}};
 addEventListener('mousemove',e=>{if(!running)return;look(e.movementX||0,e.movementY||0);if(!locked){const x=e.clientX/innerWidth;edge=x<.06?-1:x>.94?1:0;}else edge=0;});
 addEventListener('mousedown',e=>{if(!running||(MUNDO&&W.talking))return;if(!locked)askLock();if(e.button===0)left=true;if(e.button===2){rightDown=true;if(hero.shield<=0)float('Sem escudo',innerWidth/2,innerHeight*.42,'hurt');}});
 addEventListener('mouseup',e=>{if(e.button===2)rightDown=false;});
 addEventListener('contextmenu',e=>e.preventDefault());
 document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===document.body;});
 function askLock(){try{const r=document.body.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}}
 $('go').addEventListener('click',()=>{$('over').hidden=true;askLock();reset();running=true;sfx('tambores-guerra',.4,{rate:1});actx();startWind();startDrums();});
 // ---- Carregar ----
 const POSES=['batedor-parado','batedor-preparando','batedor-ataque','batedor-atordoado','batedor-caindo','grego-parado','grego-preparando','grego-ataque','grego-atordoado','grego-caindo','grego-giro-0','grego-giro-1','grego-giro-2','grego-giro-3','grego-giro-4','batedor-giro-0','batedor-giro-1','batedor-giro-2','batedor-giro-3','batedor-giro-4'],WORLD=['ceu','colinas','cidade','chao','pedra-1','pedra-2','pedra-3','destrocos-1','destrocos-2','arvore-pinheiro','arvore-oliveira','arvore-cipreste','arbusto-1','arbusto-2','arbusto-3','capim-1','capim-2','capim-3','tenda-1','tenda-2','tenda-grande','fogueira','navio-1','navio-2','navio-3','muralha','torre','portao'],ALL=POSES.concat(WORLD);
 Promise.all(ALL.map(n=>loadImg(FP_ART[n]))).then(list=>{
  const A={};ALL.forEach((n,i)=>{A[n]=list[i];});
  buildWorld(A);makeDrift();actx();
  for(const n of POSES){const [c,g]=canvasOf(A[n].width,A[n].height);g.drawImage(A[n],0,0);pose[n]={tex:tex(c),aspect:FP_META[n].aspect,h:FP_META[n].h};}
  placeHands();resize();hud();paintHands();last=performance.now();requestAnimationFrame(frame);window.FP.ready=true;
 });
 window.FP={ready:false,key:(k,v)=>{keys[k]=v;},attack:()=>{left=true;},block:v=>{rightDown=v;},bash:()=>{bash=true;},turn:d=>{yaw+=d;},lookAt:(x,z)=>{yaw=Math.atan2(hero.x-x,hero.z-z);},aim:i=>{const f=foes[i];if(f)yaw=Math.atan2(hero.x-f.x,hero.z-f.z);},god:v=>{hero.hp=v;},pitch:v=>{pitch=v;},setAt:(x,z,y)=>{hero.x=x;hero.z=z;yaw=y;},freeze:()=>{hitStop=1e9;},walkAt:(g,b)=>{const f=foes[0];if(!f)return;const fw=forward();f.x=hero.x+fw.x*2.6;f.z=hero.z+fw.z*2.6;setPoseFoe(f,"batedor-parado");f.state="approach";f.gait=g;f.stride=1;f.blink=b;f.flash=0;f.stun=0;hitStop=1e9;},swingAt:(side,k)=>{hero.act={type:'attack',t:k*.42,dur:.42,hit:true,air:true,side};},look,
  state:()=>({running,ended,wave,hp:hero.hp,shield:hero.shield,cd:+hero.stunCd.toFixed(1),x:+hero.x.toFixed(1),z:+hero.z.toFixed(1),yaw:+yaw.toFixed(2),guard:+hero.guard.toFixed(2),slow:slowT,fx:fx.length,audio:ac?ac.state:null,sons:Object.keys(BUF).length,coracao:!!heart,vento:!!wind,tambores:!!drums,rajada:+gust.toFixed(2),ceu:skyScroll?+skyScroll.offset.x.toFixed(4):null,chao:+hAt(hero.x,hero.z).toFixed(3),swing:hero.swing,act:hero.act&&hero.act.type,foes:foes.map(f=>({d:+Math.hypot(f.x-hero.x,f.z-hero.z).toFixed(1),hp:f.hp,s:f.state,stun:+f.stun.toFixed(1),x:+f.x.toFixed(2),z:+f.z.toFixed(2),r:f.role,arrow:!f.arrow.hidden,tipo:f.T.nome})),flechas:arrows.filter(r=>!r.stuck).length,aliados:allies.length,cravadas:arrows.filter(r=>r.stuck).length,_x:(0)})};
})();
