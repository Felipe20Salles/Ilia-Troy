'use strict';
// Motor dos capítulos do 100% digital: caminhada livre no mapa, salas com conversa e combate.
// O capítulo (capitulo-1.js, capitulo-2.js...) define window.CAPITULO antes deste arquivo: lugares, salas e roteiro.
// Regras reais do jogo: Ájax com 6 de vida, 2 ações e ataque 2; batedores com 4 de vida e ataque 2; rebote de 1.
(function(){
 const $=id=>document.getElementById(id);
 const ART='assets/digital/';
 const POSES={'ajax-parado':0,'ajax-ataque':0,'ajax-ferido':0,'batedor-parado':0,'batedor-ataque':0};
 Object.keys(POSES).forEach(n=>{const i=new Image();i.src=ART+n+'.webp';POSES[n]=i;});
 const SCALE={ajax:.52,batedor:.46};
 const MAX_HP=6,ACTIONS=2,FOE_HP=4,FOE_ARMOR=0,DAMAGE=2,REBOUND=1,BLOCK=3;
 const hero={hp:MAX_HP,ap:ACTIONS,guard:0,golpe:true,escudo:true,level:1};
 let currentFight=null,timeScale=1;
 let questDone=false,screen='brief',busy=false,phase='hero',over=null,aiming=false,foes=[],heroFig=null;

 // ---- Tempo e som ----
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 function tween(ms,fn){return new Promise(done=>{const t0=performance.now();const step=now=>{const k=Math.min(1,(now-t0)/ms);fn(k);if(k<1)requestAnimationFrame(step);else done();};requestAnimationFrame(step);});}
 const ease=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
 function sfx(name,volume=.7){try{const a=new Audio('../assets/audio/sfx/'+name+'.mp3');a.volume=volume;a.play().catch(()=>{});}catch(e){}}

 // ---- Interface comum ----
 function pips(el,total,on){el.replaceChildren(...Array.from({length:total},(_,i)=>{const p=document.createElement('i');if(i>=on)p.className='off';return p;}));}
 function armorChip(n){const c=document.createElement('span');c.className='arm';c.title='Armadura';c.setAttribute('aria-label','Armadura '+n);c.append(document.createElement('i'),String(n));return c;}
 function hud(){pips($('apples'),MAX_HP,hero.hp);pips($('actions'),ACTIONS,hero.ap);$('armor').replaceChildren(armorChip(hero.level-1),'Armadura');}
 function banner(text){const b=$('banner');b.textContent=text;b.classList.remove('show');void b.offsetWidth;b.classList.add('show');}
 let ambience=null;
 function setAmbience(name){
  if(ambience&&ambience.key===name)return;
  if(ambience){ambience.el.pause();ambience=null;}
  if(!name)return;
  try{const el=new Audio('../assets/audio/sfx/'+name+'.mp3');el.loop=true;el.volume=.12;el.play().catch(()=>{});ambience={key:name,el};}catch(e){}
 }
 async function show(name){$('curtain').classList.add('on');await wait(460);document.querySelectorAll('.screen').forEach(s=>s.classList.remove('on'));$(name).classList.add('on');screen=name;$('hud').hidden=name==='brief'||name==='room';$('stats').hidden=$('goal').hidden=name!=='map';setAmbience(name==='map'?CAP.ambience:name==='room'?room.def.amb:null);if(name==='map')paintCamera(true);$('curtain').classList.remove('on');await wait(460);}

 // ---- Mapa ----
 const world=$('world'),stage=$('map'),actors=$('actors');
 const CAP=window.CAPITULO,spots=CAP.spots,land=CAP.land;
 const WALK_H=40;
 const walker={x:CAP.start.x,y:CAP.start.y,flip:1,lift:0,tilt:0,to:null,arrive:null};
 // Parado usa a pose calma; andando alterna as duas poses de passo, trocando pela distância para o pé não patinar.
 const IDLE=ART+'ajax-andar-4.webp',STEPS=[1,2,3,4].map(n=>ART+'ajax-andar-'+n+'.webp'),STEP_PX=13;
 STEPS.forEach(src=>{new Image().src=src;});
 const shadow=document.createElement('div');shadow.className='walk-shadow';
 const body=document.createElement('img');body.className='walker';body.src=IDLE;body.alt='Ájax';body.style.height=WALK_H+'px';
 const crate=document.createElement('div');crate.className='crate';crate.hidden=true;
 actors.append(shadow,body,crate);
 // Câmera bem próxima: o território parece grande e os lugares ficam longe uns dos outros.
 const MAP_ZOOM=2;
 const cam={x:walker.x,y:walker.y,s:1};
 function coverScale(){return Math.max(innerWidth/1536,innerHeight/1024,MAP_ZOOM);}
 function paintCamera(snap){
  const s=coverScale(),w=innerWidth,h=innerHeight;cam.s=s;
  const halfW=w/2/s,halfH=h/2/s,gx=Math.max(halfW,Math.min(1536-halfW,walker.x)),gy=Math.max(halfH,Math.min(1024-halfH,walker.y));
  const k=snap?1:.12;cam.x+=(gx-cam.x)*k;cam.y+=(gy-cam.y)*k;
  world.style.transform=`translate(${w/2-cam.x*s}px,${h/2-cam.y*s}px) scale(${s})`;
 }
 function paintWalker(){
  body.style.zIndex=Math.round(walker.y)+2;shadow.style.zIndex=Math.round(walker.y);
  shadow.style.transform=`translate(${walker.x}px,${walker.y}px)`;
  const w=body.offsetWidth||130;
  body.style.transform=`translate(${walker.x-w/2}px,${walker.y-WALK_H-walker.lift}px) rotate(${walker.tilt}deg) scaleX(${walker.flip})`;
  crate.style.zIndex=Math.round(walker.y)+3;crate.style.transform=`translate(${walker.x-9}px,${walker.y-WALK_H-16-walker.lift}px)`;
 }
 // Névoa: abre em volta do herói conforme ele anda.
 const fog=$('fog').getContext('2d');
 (function clouds(){fog.fillStyle='#1b252c';fog.fillRect(0,0,768,512);let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;for(let i=0;i<380;i++){const x=rnd()*768,y=rnd()*512,r=18+rnd()*70,g=fog.createRadialGradient(x,y,0,x,y,r),light=rnd()>.5;g.addColorStop(0,light?'rgba(120,140,150,.16)':'rgba(6,12,16,.2)');g.addColorStop(1,'rgba(0,0,0,0)');fog.fillStyle=g;fog.fillRect(x-r,y-r,r*2,r*2);}})();
 function clearFog(x,y,r,alpha){fog.save();fog.globalCompositeOperation='destination-out';const X=x/2,Y=y/2,g=fog.createRadialGradient(X,Y,r*.25,X,Y,r);g.addColorStop(0,`rgba(0,0,0,${alpha})`);g.addColorStop(1,'rgba(0,0,0,0)');fog.fillStyle=g;fog.fillRect(X-r,Y-r,r*2,r*2);fog.restore();}
 for(const [x,y,r,a] of CAP.reveal)clearFog(x,y,r,a??1);
 function dust(){const e=document.createElement('div');e.className='dust';e.style.left=walker.x+'px';e.style.top=walker.y-4+'px';e.style.zIndex=Math.round(walker.y);actors.append(e);setTimeout(()=>e.remove(),720);}
 const SPEED=72;let lastFrame=0,walked=0,stepNow=-1,puff=0;
 function frame(now){
  const dt=Math.min((now-lastFrame)/1000||0,.05);lastFrame=now;
  if(screen==='map'){
   if(walker.to){
    const dx=walker.to.x-walker.x,dy=walker.to.y-walker.y,d=Math.hypot(dx,dy),step=(ch.carrying?CARRY_SPEED:SPEED)*timeScale*dt;
    if(d<=step){walker.x=walker.to.x;walker.y=walker.to.y;walker.to=null;walker.lift=0;stepNow=-1;body.src=IDLE;clearFog(walker.x,walker.y,62,.6);const go=walker.arrive;walker.arrive=null;if(go)go();}
    else{walker.x+=dx/d*step;walker.y+=dy/d*step;walked+=step;ch.walkTick+=step;const cost=chapter&&chapter.walkCost?chapter.walkCost():ALARM_WALK;if(ch.walkTick>=cost){ch.walkTick-=cost;addAlarm(1);}if(!reduced){const n=Math.floor(walked/STEP_PX)%4;if(n!==stepNow){stepNow=n;body.src=STEPS[n];walker.lift=n%2?2:0;}}puff+=dt;if(puff>.15){puff=0;dust();clearFog(walker.x,walker.y,56,.5);}}
   }
   movePatrols(dt);paintWalker();paintCamera(false);
   if(chapter&&chapter.tick&&!busy)chapter.tick(dt*timeScale);
  }
  requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
 function walkTo(x,y,arrive){const p=land(x,y);walker.to=p;stepNow=-1;walker.arrive=arrive||null;walker.flip=p.x>=walker.x?1:-1;$('hint').style.opacity=0;}
 // ---- Locais marcados no mapa ----
 const pins=new Map();
 function setPin(id,point,cls,text,arrive){
  removePin(id);
  const b=document.createElement('button');b.type='button';b.className='spot '+cls;b.style.left=point.x+'px';b.style.top=point.y+'px';b.style.zIndex=5000;b.dataset.pin=id;
  const s=document.createElement('span');s.textContent=text;b.append(s);
  const pin={id,point,arrive,el:b};
  b.addEventListener('click',e=>{e.stopPropagation();goToPin(pin);});
  actors.append(b);pins.set(id,pin);
 }
 function removePin(id){const p=pins.get(id);if(p){p.el.remove();pins.delete(id);}}
 function goToPin(pin){if(busy)return;walkTo(pin.point.x,pin.point.y,()=>{if(pins.get(pin.id)===pin)pin.arrive();});}
 stage.addEventListener('click',e=>{if(screen!=='map'||busy)return;const r=world.getBoundingClientRect(),s=cam.s,x=(e.clientX-r.left)/s,y=(e.clientY-r.top)/s;
  for(const p of pins.values())if(Math.hypot(x-p.point.x,y-p.point.y)<32)return goToPin(p);
  walkTo(x,y);});

 // ---- Combate: peças ----
 const field=$('field');
 const liveArt=window.PINTURA_ART||{};
 const liveFight=window.PinturaViva&&liveArt.parado?PinturaViva.create('parado',{canvas:document.createElement('canvas'),art:liveArt.parado}):null;
 function unitSize(){const u=Math.min(innerHeight/800,innerWidth/1280);$('fight').style.setProperty('--u',u+'px');return u;}
 function setPose(f,pose,pop){
  const im=POSES[pose];f.pose=pose;f.img.src=im.src;f.img.style.width=im.naturalWidth*f.scale*unitSize()+'px';f.img.style.height=im.naturalHeight*f.scale*unitSize()+'px';
  // Um esticar rápido disfarça a troca seca de uma imagem pela outra.
  if(pop&&!reduced)tween(130,k=>{f.el.style.setProperty('--sx',1.07-.07*k);f.el.style.setProperty('--sy',.94+.06*k);});
  if(f.live)f.live.setActive(pose==='ajax-parado');
 }
 const lean=(f,deg)=>f.el.style.setProperty('--lean',deg+'deg');
 function makeFig(kind,pose,left,bottom,z){
  const el=document.createElement('div');el.className='fig';el.style.left=left+'%';el.style.bottom=bottom+'%';el.style.zIndex=z;
  const floor=document.createElement('div');floor.className='floor';const img=document.createElement('img');img.alt='';el.append(floor,img);field.append(el);
  const f={el,img,scale:SCALE[kind],dx:0,dy:0,left,bottom};setPose(f,pose);return f;
 }
 const place=(f,dx,dy=0)=>{f.dx=dx;f.dy=dy;f.el.style.transform=`translate(${dx}px,${dy}px)`;};
 const center=f=>{const r=f.el.getBoundingClientRect();return {x:r.left,y:r.top};};
 function flash(f){f.el.classList.add('hit');setTimeout(()=>f.el.classList.remove('hit'),190);}
 function spark(x,y){const e=document.createElement('div');e.className='spark';e.style.left=x+'px';e.style.top=y+'px';document.body.append(e);setTimeout(()=>e.remove(),380);}
 function float(text,x,y,kind){const e=document.createElement('b');e.className='float '+kind;e.textContent=text;document.body.append(e);tween(1300,k=>{e.style.transform=`translate(${x}px,${y-k*80}px) translate(-50%,-50%)`;e.style.opacity=k>.7?(1-k)/.3:1;}).then(()=>e.remove());}
 function renderFoe(f){pips(f.hpEl,FOE_HP,Math.max(0,f.hp));f.hpEl.append(armorChip(f.armor));f.stunEl.hidden=!f.stun;}
 function startFight(count){
  field.replaceChildren();unitSize();
  Object.assign(hero,{ap:ACTIONS,guard:0,golpe:true,escudo:true});over=null;phase='hero';
  heroFig=makeFig('ajax','ajax-parado',24,10,10);
  if(liveFight){heroFig.live=liveFight;liveFight.attach(heroFig.el,heroFig.img,'0px');liveFight.setActive(true);}
  const SLOTS=[[58,17,6],[72,25,4],[86,10,8]];
  foes=SLOTS.slice(0,count).map(([l,b,z],i)=>{
   const f=makeFig('batedor','batedor-parado',l,b,z);f.hp=FOE_HP;f.armor=FOE_ARMOR;f.stun=false;
   const hit=document.createElement('button');hit.type='button';hit.className='foe-hit';hit.setAttribute('aria-label','Atacar batedor '+(i+1));hit.addEventListener('click',()=>target(f));
   const hp=document.createElement('div');hp.className='foe-hp';const tag=document.createElement('div');tag.className='stun-tag';tag.textContent='Atordoado';tag.hidden=true;
   f.el.append(hit,hp,tag);f.hit=hit;f.hpEl=hp;f.stunEl=tag;renderFoe(f);return f;
  });
  hud();syncButtons();
 }
 addEventListener('resize',()=>{if(screen!=='fight')return;[heroFig,...foes].forEach(f=>setPose(f,f.pose));});
 const alive=()=>foes.filter(f=>f.hp>0);
 function syncButtons(){
  const can=!busy&&phase==='hero'&&!over&&hero.ap>0;
  $('golpe').disabled=!can||!hero.golpe;$('escudo').disabled=!can||!hero.escudo;$('end').disabled=!can;
  $('golpe').classList.toggle('armed',aiming);
  field.classList.toggle('aim',can);field.classList.toggle('golpe',aiming);
  foes.forEach(f=>{f.hit.disabled=!can||f.hp<=0;});
 }
 function setBusy(v){busy=v;syncButtons();}

 // ---- Combate: ações ----
 function heroGuard(on){heroFig.el.querySelector('.guard-ring')?.remove();if(on){const r=document.createElement('div');r.className='guard-ring';heroFig.el.append(r);}}
 // O golpe em quatro tempos: recua para tomar impulso, salta acelerando, para no impacto e volta com calma.
 async function lunge(f,{x,y,pose,rest,run}){
  const fromX=f.dx,fromY=f.dy,c=center(f),endX=fromX+x-c.x,endY=fromY+y-c.y;
  if(reduced){setPose(f,pose);place(f,endX,endY);await run();if(f.hp>0||f===heroFig){place(f,fromX,fromY);setPose(f,rest);}return;}
  const dir=Math.sign(endX-fromX)||1,u=unitSize(),backX=fromX-dir*34*u;
  await tween(150,k=>{place(f,fromX+(backX-fromX)*ease(k),fromY);lean(f,-dir*5*ease(k));});
  setPose(f,pose,true);
  await tween(150,k=>{const a=k*k;place(f,backX+(endX-backX)*a,fromY+(endY-fromY)*a-Math.sin(Math.PI*k)*26*u);lean(f,dir*(-5+13*k));});
  place(f,endX,endY);
  await run();
  if(f!==heroFig&&f.hp<=0)return;
  let rested=false;
  await tween(340,k=>{const a=ease(k);place(f,endX+(fromX-endX)*a,endY+(fromY-endY)*a);lean(f,dir*8*(1-a));if(k>.4&&!rested){rested=true;setPose(f,rest,true);}});
  place(f,fromX,fromY);lean(f,0);
 }
 async function recoil(f,dir,dist){
  if(reduced)return;
  const x=f.dx,y=f.dy,d=dir*dist*unitSize();
  await tween(90,k=>{place(f,x+d*k,y);lean(f,dir*7*k);});
  await tween(280,k=>{const a=ease(k);place(f,x+d*(1-a),y);lean(f,dir*7*(1-a));});
  place(f,x,y);lean(f,0);
 }
 function shake(power){
  if(reduced)return;
  const el=$('fight'),u=unitSize();
  tween(190,k=>{const p=power*u*(1-k);el.style.transform=`translate(${Math.sin(k*38)*p}px,${Math.cos(k*29)*p*.6}px) scale(1.015)`;}).then(()=>{el.style.transform='';});
 }
 const HIT_STOP=reduced?0:95;
 function killFoe(f){sfx('tropa-cai',.7);f.hit.disabled=true;f.hpEl.hidden=true;f.stunEl.hidden=true;const x=f.dx,y=f.dy,push=44*unitSize();tween(reduced?60:520,k=>{f.el.style.opacity=1-k;place(f,x+push*ease(k),y+k*26);lean(f,14*k);}).then(()=>{f.el.style.visibility='hidden';});}
 function hurtFoe(f,amount,kind,text,push=34){const real=Math.max(0,amount-f.armor);f.hp-=real;flash(f);const c=center(f);float(text+real,c.x,c.y-unitSize()*300,kind);renderFoe(f);if(f.hp<=0)killFoe(f);else recoil(f,1,push);}
 async function target(f){
  if(busy||phase!=='hero'||over||hero.ap<=0||f.hp<=0)return;
  const stunning=aiming;aiming=false;
  setBusy(true);if(stunning)hero.golpe=false;
  f.el.style.zIndex=9;heroFig.el.style.zIndex=20;
  await lunge(heroFig,{x:center(f).x-unitSize()*235,y:center(f).y,pose:'ajax-ataque',rest:'ajax-parado',run:async()=>{
   sfx(stunning?'escudo':'espada');const c=center(f);spark(c.x,c.y-unitSize()*170);shake(stunning?9:6);
   if(stunning)f.armor=0;hurtFoe(f,DAMAGE,'hurt','−',stunning?58:34);if(stunning&&f.hp>0){f.stun=true;renderFoe(f);}
   await wait(HIT_STOP);
  }});
  heroFig.el.style.zIndex=10;f.el.style.zIndex='';
  hero.ap--;hud();await afterAction();
 }
 async function afterAction(){
  if(!alive().length)return win();
  if(hero.ap<=0)return troyPhase();
  setBusy(false);
 }
 async function useShield(){
  if(busy||phase!=='hero'||over||hero.ap<=0||!hero.escudo)return;
  aiming=false;setBusy(true);hero.escudo=false;hero.guard=BLOCK;hero.ap--;hud();
  sfx('escudo');heroGuard(true);const c=center(heroFig);float('Bloqueio '+BLOCK,c.x,c.y-unitSize()*470,'block');
  await wait(650);await afterAction();
 }
 async function foeAttack(f){
  if(f.stun){f.stun=false;renderFoe(f);const c=center(f);float('Atordoado',c.x,c.y-unitSize()*340,'block');await wait(800);return;}
  f.el.style.zIndex=22;f.hpEl.style.visibility='hidden';
  const h=center(heroFig);
  await lunge(f,{x:h.x+unitSize()*330,y:h.y,pose:'batedor-ataque',rest:'batedor-parado',run:async()=>{
   sfx('lanca');const blocked=Math.min(hero.guard,DAMAGE),dmg=Math.max(0,DAMAGE-blocked-(hero.level>1?1:0));hero.guard-=blocked;if(hero.guard<=0)heroGuard(false);
   const c=center(heroFig);
   if(dmg>0){hero.hp=Math.max(0,hero.hp-dmg);flash(heroFig);setPose(heroFig,'ajax-ferido',true);sfx('ferido',.55);spark(c.x+unitSize()*40,c.y-unitSize()*220);float('−'+dmg,c.x,c.y-unitSize()*480,'hurt');hud();shake(8);recoil(heroFig,-1,38);}
   else{sfx('escudo',.5);float('Bloqueado',c.x,c.y-unitSize()*480,'block');shake(3);recoil(heroFig,-1,14);}
   await wait(reduced?100:430);
   if(hero.hp<=0)return;
   // Rebote: quem ataca corpo a corpo um herói que sobrevive leva 1 de volta, ainda colado nele.
   setPose(heroFig,'ajax-ataque',true);
   if(!reduced)await tween(110,k=>place(heroFig,k*48*unitSize(),heroFig.dy));
   sfx('espada',.45);f.hpEl.style.visibility='';hurtFoe(f,REBOUND,'rebound','Rebote −');
   await wait(HIT_STOP);
   if(!reduced)await tween(230,k=>place(heroFig,(1-ease(k))*48*unitSize(),heroFig.dy));
   place(heroFig,0,heroFig.dy);setPose(heroFig,'ajax-parado',true);
   await wait(reduced?100:340);
  }});
  f.el.style.zIndex='';f.hpEl.style.visibility='';
  await wait(160);
 }
 async function troyPhase(){
  if(over)return;
  phase='troy';setBusy(true);banner('Troia ataca');await wait(1100);
  for(const f of foes){
   if(f.hp<=0)continue;
   await foeAttack(f);
   if(hero.hp<=0)return lose();
   if(!alive().length)return win();
   await wait(180);
  }
  hero.guard=0;heroGuard(false);hero.ap=ACTIONS;phase='hero';hud();banner('Sua vez');await wait(700);setBusy(false);
 }
 async function win(){over='won';aiming=false;setBusy(true);sfx('feito');banner('Batedores derrotados');await wait(1700);currentFight.done();}
 function lose(){over='lost';setPose(heroFig,'ajax-ferido');sfx('queda');setBusy(true);$('result-title').textContent='Ájax caiu';$('again').textContent='Tentar de novo';$('restart').hidden=false;$('result').hidden=false;}
 // Abre um combate e só devolve o controle quando ele for vencido.
 // Com mouse e teclado, as lutas são em primeira pessoa, abertas por cima do capítulo; no toque, segue a luta por turnos.
 const FIRST_PERSON=matchMedia('(pointer: fine)').matches&&!new URLSearchParams(location.search).has('turnos');
 function fightFirstPerson(count,title,extra){
  return new Promise(done=>{
   busy=true;walker.to=null;walker.arrive=null;
   const fr=document.createElement('iframe');fr.className='fp-frame';fr.title='Luta em primeira pessoa';fr.allow='autoplay; fullscreen';
   fr.src='primeira-pessoa.html?embed=1&ondas='+encodeURIComponent(count)+'&vida='+hero.hp+'&armadura='+(hero.level-1)+'&escudo='+(chapter&&chapter.shield?chapter.shield():3)+'&titulo='+encodeURIComponent(title)+(extra||'');
   fr.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:50;background:#000';
   const onMsg=e=>{if(e.source!==fr.contentWindow||!e.data||e.data.fp!=='fim')return;removeEventListener('message',onMsg);
    hero.hp=Math.max(1,Math.min(MAX_HP,e.data.hp|0));hud();fr.remove();busy=false;done(e.data);};
   addEventListener('message',onMsg);document.body.append(fr);fr.addEventListener('load',()=>fr.focus(),{once:true});
  });
 }
 if(new URLSearchParams(location.search).has('teste'))window.QA={fight:(c,t)=>fight(c,t),hp:()=>hero.hp,setHp:v=>{hero.hp=v;}};
 // count: número de batedores, ou ondas em letras (b batedor, g guarda, a arqueiro), separadas por vírgula.
 function fight(count,title,extra){
  if(FIRST_PERSON)return fightFirstPerson(count,title,extra);
  if(typeof count==='string')count=Math.max(1,Math.min(3,count.split(',')[0].replace(/[^bga]/g,'').length));
  return new Promise(async done=>{
   currentFight={count,title,done,startHp:hero.hp};
   busy=true;walker.to=null;walker.arrive=null;sfx('tambores-guerra',.45);startFight(count);await show('fight');banner(title);await wait(600);busy=false;syncButtons();
  });
 }

 // ---- Salas: tamanho fixo e chão na mesma altura; só muda o fundo e quem está lá ----
 const roomEl=$('room'),roomBg=$('room-bg'),roomWrap=$('room-npc-wrap'),roomNpc=$('room-npc'),roomHead=$('room-npc-head'),roomNpcHit=$('room-npc-hit'),roomHero=$('room-hero'),roomExit=$('room-exit');
 const bubble=$('talk-say'),bubbleName=$('talk-name'),bubbleText=$('talk-text'),nextBtn=$('talk-next'),choicesEl=$('talk-choices');
 const ID='assets/identidade/';
 // head: recorte da cabeça, que é a única parte que gesticula; o resto do corpo e o trono ficam parados.
 const AGAMEMNON={npc:ART+'agamemnon-sentado.webp',alt:'Agamêmnon',height:54,x:72,head:'polygon(50% 0,80% 0,80% 25%,50% 25%)',pivot:'64% 24%'};
 const OLD_MAN={npc:ART+'velho.webp',alt:'O velho',height:45,x:70,head:'polygon(28% 0,64% 0,64% 28%,28% 28%)',pivot:'46% 27%'};
 const ROOMS={tent:{bg:ART+'tenda.webp',...AGAMEMNON},...CAP.rooms({ART,ID,AGAMEMNON,OLD_MAN})};
 const HERO_IDLE=IDLE,ROOM_SPEED=12,ROOM_STEP=2.6,ROOM_MIN=8;
 const room={def:null,x:-12,face:1,walking:false,goal:0,arrive:null,script:null,talked:false,talking:false,leave:null,final:false,walked:0,step:-1,last:0};
 let advance=null;
 const paintHero=()=>{roomHero.style.left=room.x+'%';roomHero.style.setProperty('--face',room.face);if(liveRoom){liveRoom.canvas.style.left=room.x+'%';liveRoom.canvas.style.setProperty('--face',room.face);}};
 const liveRoom=window.PinturaViva&&liveArt.andar4?PinturaViva.create('andar4',{canvas:$('room-hero-live'),art:liveArt.andar4,mode:()=>roomEl.classList.contains('typing')&&roomEl.dataset.who==='ajax'?'talk':'idle'}):null;
 if(liveRoom)liveRoom.attach(roomEl,roomHero,'var(--floor)');
 const roomIdle=on=>{if(liveRoom)liveRoom.setActive(on&&!room.def?.scene);};
 const stopX=()=>room.def.x-27;
 function roomFrame(now){
  if(!room.walking)return;
  const dt=Math.min((now-room.last)/1000||0,.05);room.last=now;
  const d=room.goal-room.x,move=ROOM_SPEED*(room.leaving?3:1)*timeScale*dt;
  if(Math.abs(d)<=move){room.x=room.goal;room.walking=false;room.step=-1;roomHero.src=HERO_IDLE;paintHero();roomIdle(true);const go=room.arrive;room.arrive=null;if(go)go();return;}
  room.x+=Math.sign(d)*move;room.walked+=move;
  if(!reduced){const n=Math.floor(room.walked/ROOM_STEP)%4;if(n!==room.step){room.step=n;roomHero.src=STEPS[n];}}
  paintHero();requestAnimationFrame(roomFrame);
 }
 function roomWalk(x,arrive){
  room.goal=x;room.arrive=arrive||null;room.face=x>=room.x?1:-1;
  if(!room.walking){room.walking=true;roomIdle(false);room.last=performance.now();requestAnimationFrame(roomFrame);}
 }
 async function startTalk(){
  if(room.talking||room.talked)return;
  room.talking=true;roomNpcHit.hidden=true;room.face=1;paintHero();
  await room.script();
  bubble.hidden=true;nextBtn.hidden=true;choicesEl.hidden=true;roomEl.dataset.who='';roomEl.dataset.mood='';
  room.talking=false;room.talked=true;
  if(room.final){room.leave();return;}
  roomExit.hidden=false;
 }
 function enterRoom(name,script,final){
  return new Promise(async leave=>{
   const def=ROOMS[name];
   Object.assign(room,{def,x:-12,face:1,script,final:!!final||!!def.scene,talked:false,talking:false,leaving:false,leave,arrive:null,walking:false,step:-1});
   roomBg.src=def.bg;roomEl.className='screen';roomEl.dataset.who='';roomEl.dataset.mood='';
   roomWrap.hidden=!def.npc;roomHero.hidden=!!def.scene;roomNpcHit.hidden=true;
   if(def.npc){
    roomNpc.src=roomHead.src=def.npc;roomNpc.alt=def.alt;roomWrap.style.setProperty('--h',def.height);roomWrap.style.left=def.x+'%';
    roomHead.style.clipPath=def.head;roomHead.style.transformOrigin=def.pivot;
    roomNpcHit.style.left=def.x+'%';roomNpcHit.style.setProperty('--h',def.height);
   }
   bubble.hidden=true;nextBtn.hidden=true;choicesEl.hidden=true;roomExit.hidden=true;roomHero.src=HERO_IDLE;paintHero();roomIdle(false);
   await show('room');
   if(def.scene){startTalk();return;}
   roomWalk(16,()=>{roomNpcHit.hidden=false;});
  });
 }
 // Clicar no chão anda; clicar no personagem, ou chegar perto dele, começa a conversa.
 roomEl.addEventListener('click',e=>{
  if(screen!=='room')return;
  if(advance){advance();return;}
  // Depois de Sair, clicar na sala não interrompe a saída.
  if(room.leaving||room.def.scene||room.talking||(!choicesEl.hidden))return;
  const r=roomEl.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*100,limit=stopX();
  const target=Math.max(ROOM_MIN,Math.min(limit,x));
  roomWalk(target,()=>{if(target>=limit&&!room.talked)startTalk();});
 });
 roomNpcHit.addEventListener('click',e=>{e.stopPropagation();if(room.talked||room.talking)return;roomWalk(stopX(),startTalk);});
 roomExit.addEventListener('click',e=>{e.stopPropagation();roomExit.hidden=true;room.leaving=true;roomWalk(-12,()=>room.leave());});

 // ---- Vozes: resmungo sem palavras, com dois formantes como uma vogal e melodia que cai ao longo da frase ----
 const NAMES={velho:'O velho',ajax:'Ájax',zeus:'Zeus',espiao:'Espião troiano',agamemnon:'Agamêmnon',narrador:'',...CAP.names};
 const VOICES={velho:{pitch:112,breath:.62,vib:7},ajax:{pitch:126,breath:.14,vib:3},zeus:{pitch:74,breath:.08,vib:2},espiao:{pitch:128,breath:.5,vib:4},agamemnon:{pitch:96,breath:.12,vib:2.5},narrador:{pitch:118,breath:.3,vib:2},...CAP.voices};
 const MOODS={calm:{ms:32,pause:1,gain:.1,spread:.07,bright:.8,len:.13},intense:{ms:21,pause:.7,gain:.27,spread:.2,bright:1.3,len:.1}};
 const VOWELS=[[700,1150],[480,1750],[340,2150],[600,900],[440,1050]];
 let voiceCtx=null,noiseBuffer=null,voiceBus=null,voiceCount=0;
 function audio(){
  if(!voiceCtx){
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
   voiceCtx=new AC();noiseBuffer=voiceCtx.createBuffer(1,voiceCtx.sampleRate*.3,voiceCtx.sampleRate);
   const d=noiseBuffer.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
   const comp=voiceCtx.createDynamicsCompressor();comp.threshold.value=-20;comp.ratio.value=4;comp.connect(voiceCtx.destination);
   voiceBus=voiceCtx.createBiquadFilter();voiceBus.type='lowpass';voiceBus.frequency.value=3000;voiceBus.connect(comp);
  }
  if(voiceCtx.state==='suspended')voiceCtx.resume();
  return voiceCtx;
 }
 function murmur(who,mood,progress,question){
  const ctx=audio();if(!ctx)return;
  voiceCount++;
  const v=VOICES[who],m=MOODS[mood],now=ctx.currentTime,len=m.len*(.75+Math.random()*.6);
  const out=ctx.createGain();out.gain.setValueAtTime(.0001,now);out.gain.exponentialRampToValueAtTime(m.gain,now+.03);out.gain.setValueAtTime(m.gain,now+len*.55);out.gain.exponentialRampToValueAtTime(.0005,now+len);out.connect(voiceBus);
  const [f1,f2]=VOWELS[Math.floor(Math.random()*VOWELS.length)];
  [[f1,1,6],[f2,.5,9]].forEach(([freq,level,q])=>{const b=ctx.createBiquadFilter(),g=ctx.createGain();b.type='bandpass';b.Q.value=q;b.frequency.value=freq*m.bright;g.gain.value=level;b.connect(g);g.connect(out);murmur.into=(murmur.into||[]);murmur.into.push(b);});
  const targets=murmur.into;murmur.into=[];
  const melody=question&&progress>.72?1+(progress-.72)*.9:1-progress*.16;
  const base=v.pitch*melody*(1+(Math.random()-.5)*2*m.spread);
  const osc=ctx.createOscillator(),tone=ctx.createGain(),wob=ctx.createOscillator(),depth=ctx.createGain();
  osc.type=mood==='intense'?'sawtooth':'triangle';osc.frequency.setValueAtTime(base,now);osc.frequency.linearRampToValueAtTime(base*.93,now+len);
  wob.frequency.value=5.5;depth.gain.value=v.vib;wob.connect(depth);depth.connect(osc.frequency);wob.start(now);wob.stop(now+len);
  tone.gain.value=(1-v.breath)*(mood==='intense'?.9:2);osc.connect(tone);targets.forEach(b=>tone.connect(b));osc.start(now);osc.stop(now+len);
  const air=ctx.createBufferSource(),breath=ctx.createGain();air.buffer=noiseBuffer;breath.gain.value=v.breath*.8;air.connect(breath);targets.forEach(b=>breath.connect(b));air.start(now,Math.random()*.15,len);
 }

 // ---- Conversa: balão sempre na mesma faixa do alto, do lado de quem fala ----
 function placeBubble(who){
  bubble.style.left=bubble.style.right='';
  if(who==='narrador'){bubble.style.left='18%';bubble.style.right='18%';return;}
  if(who==='ajax')bubble.style.left=Math.max(2,room.x-6)+'%';
  else bubble.style.right=Math.max(2,100-(room.def.x||50)-14)+'%';
 }
 function say(who,text,mood='calm'){
  return new Promise(done=>{
   roomEl.dataset.who=who==='ajax'?'ajax':'npc';roomEl.dataset.mood=mood;
   bubble.className='say '+who;bubble.hidden=false;placeBubble(who);bubbleName.textContent=NAMES[who];bubbleName.hidden=!NAMES[who];bubbleText.textContent='';nextBtn.hidden=false;choicesEl.hidden=true;
   roomEl.classList.add('typing');
   const question=text.trim().endsWith('?');let i=0,timer=null,rest=0;
   const finish=()=>{clearInterval(timer);timer=null;bubbleText.textContent=text;roomEl.classList.remove('typing');};
   if(reduced)finish();else timer=setInterval(()=>{
    if(rest>0){rest--;return;}
    i++;bubbleText.textContent=text.slice(0,i);const ch=text[i-1]||'';
    if(i%3===1&&/\p{L}/u.test(ch))murmur(who,mood,i/text.length,question);
    if(/[,;:]/.test(ch))rest=Math.round(5*MOODS[mood].pause);else if(/[.!?]/.test(ch))rest=Math.round(9*MOODS[mood].pause);
    if(i>=text.length)finish();
   },MOODS[mood].ms);
   advance=()=>{if(timer){finish();return;}advance=null;done();};
  });
 }
 function ask(options){
  return new Promise(done=>{
   advance=null;nextBtn.hidden=true;roomEl.classList.remove('typing');
   choicesEl.replaceChildren(...options.map(([id,label])=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',e=>{e.stopPropagation();choicesEl.hidden=true;done(id);});return b;}));
   choicesEl.hidden=false;choicesEl.querySelector('button').focus();
  });
 }
 async function revealFate(kind){
  bubble.hidden=true;nextBtn.hidden=true;roomEl.classList.add(kind);
  sfx(kind==='zeus'?'deus-zeus':'tambores-longe',.7);
  await wait(reduced?100:900);
  banner(kind==='zeus'?'Bênção de Zeus':'Era um espião');
  await wait(reduced?100:1700);
 }

 // ---- Estado comum a todos os capítulos: Alarme, comida, patrulhas; o resto vem do capítulo ----
 const ALARM_MAX=18,ALARM_WALK=CAP.alarmWalk||500,CARRY_SPEED=50,PATROL_SPEED=40;
 const ch=Object.assign({alarm:0,walkTick:0,favor:0,food:3,carrying:false,seen:new Set(),steps:new Set(),patrols:[]},CAP.state());
 let chapter=null;
 function renderStats(){
  $('alarm-fill').style.width=ch.alarm/ALARM_MAX*100+'%';$('alarm-num').textContent=ch.alarm;
  $('stat-food').textContent=ch.food;crate.hidden=!ch.carrying;
  if(chapter)chapter.stats();
 }
 function addAlarm(n,why){
  const before=ch.alarm;ch.alarm=Math.max(0,Math.min(ALARM_MAX,ch.alarm+n));renderStats();
  if(why&&screen==='map')banner((n>0?'Alarme +'+n:'Alarme '+n)+': '+why);
  for(const k of Object.keys(CAP.alarmSteps).map(Number))if(before<k&&ch.alarm>=k&&!ch.steps.has(k)){ch.steps.add(k);const [at,count,title]=CAP.alarmSteps[k];spawnPatrol(at,count,title);sfx('troianos',.45);if(!why&&screen==='map')banner(k>=15?'Troia em peso':'Uma patrulha saiu de Troia');}
  if(chapter&&chapter.alarm)chapter.alarm(before,ch.alarm);
 }
 function spawnPatrol(at,count,title,goal){
  // Nunca nasce colada no herói: afasta até 140 px, para dar tempo de reagir.
  {const dx=at.x-walker.x,dy=at.y-walker.y,d=Math.hypot(dx,dy);if(d<140){const k=d>1?140/d:0;at=d>1?{x:walker.x+dx*k,y:walker.y+dy*k}:{x:walker.x,y:walker.y-140};}}
  const img=document.createElement('img');img.className='walker patrol';img.src=ART+'batedor-parado.webp';img.alt='Patrulha troiana';img.style.height='38px';actors.append(img);
  const p={x:at.x,y:at.y,count,title:title||'Patrulha troiana',img,phase:Math.random()*6,goal:goal||null};ch.patrols.push(p);return p;
 }
 function movePatrols(dt){
  for(const p of [...ch.patrols]){
   const hd=Math.hypot(walker.x-p.x,walker.y-p.y),chase=!p.goal||hd<170,tx=chase?walker.x:p.goal.x,ty=chase?walker.y:p.goal.y;
   const dx=tx-p.x,dy=ty-p.y,d=Math.hypot(dx,dy);
   if(!busy&&!chase&&d<22){p.img.remove();ch.patrols.splice(ch.patrols.indexOf(p),1);if(chapter.patrolGoal)chapter.patrolGoal(p);continue;}
   if(!busy&&d>1){p.x+=dx/d*PATROL_SPEED*timeScale*dt;p.y+=dy/d*PATROL_SPEED*timeScale*dt;p.phase+=dt*10;}
   const w=p.img.offsetWidth||20;p.img.style.zIndex=Math.round(p.y)+2;p.img.style.transform='translate('+(p.x-w/2)+'px,'+(p.y-38-Math.abs(Math.sin(p.phase))*3)+'px) scaleX('+(dx>=0?-1:1)+')';
   if(!busy&&chase&&hd<24){p.img.remove();ch.patrols.splice(ch.patrols.indexOf(p),1);if(chapter.patrolFight)chapter.patrolFight(p);else onBattle(p.count,p.title);return;}
  }
 }
 async function backOnMap(){await show('map');busy=false;refreshPins();}
 async function onBattle(count,title){await fight(count,title);await backOnMap();}
 // Locais: o que ainda não foi visitado aparece como interrogação.
 const label=(id,name)=>ch.seen.has(id)?name:'?';
 function refreshPins(){
  renderStats();
  for(const id of [...pins.keys()])removePin(id);
  chapter.pins();
 }
 async function visitRoom(name,script){busy=true;await enterRoom(name,script);await backOnMap();}
 function fail(title){questDone=true;sfx('queda',.6);$('result-title').textContent=title;$('again').textContent='Recomeçar o capítulo';$('result').hidden=false;}
 function finish(title){questDone=true;sfx('vitoria',.7);$('result-title').textContent=title;$('again').textContent='Jogar de novo';$('result').hidden=false;
  if(CAP.next&&!$('next-chapter')){const n=document.createElement('a');n.id='next-chapter';n.className='next-chapter';n.href=CAP.next;n.textContent='Seguir para o próximo capítulo';$('again').before(n);}}
 chapter=CAP.run({$,ART,ID,ch,hero,spots,walker,MAX_HP,wait,sfx,banner,hud,show,setPin,removePin,label,addAlarm,spawnPatrol,refreshPins,renderStats,enterRoom,visitRoom,backOnMap,onBattle,fight,say,ask,revealFate,clearFog,finish,fail,lock:v=>{busy=v;},isBusy:()=>busy,onMap:()=>screen==='map'});
 const beginQuest=()=>chapter.begin();

 // ---- Abertura e botões ----
 $('golpe').addEventListener('click',()=>{if(busy||phase!=='hero'||!hero.golpe)return;aiming=!aiming;syncButtons();});
 $('escudo').addEventListener('click',useShield);
 $('end').addEventListener('click',()=>{if(busy||phase!=='hero'||over)return;aiming=false;troyPhase();});
 $('again').addEventListener('click',()=>{if(questDone){location.reload();return;}$('result').hidden=true;$('restart').hidden=true;hero.hp=currentFight.startHp;busy=false;startFight(currentFight.count);});
 $('restart').addEventListener('click',()=>location.reload());
 $('go').onclick=()=>{audio();sfx('corneta',.5);busy=true;beginQuest();};
 paintWalker();paintCamera(true);hud();

 // Acesso para o teste automático.
 window.Quest={live:{room:liveRoom,fight:liveFight},ch,hero,spots,speed:v=>{timeScale=v;},screen:()=>screen,busy:()=>busy,phase:()=>phase,over:()=>over,done:()=>questDone,pins:()=>[...pins.keys()],go:id=>{const p=pins.get(id);if(p)goToPin(p);return !!p;},walking:()=>!!walker.to,room:()=>({x:room.x,walking:room.walking,talked:room.talked,talking:room.talking,scene:!!room.def?.scene}),talkNpc:()=>roomNpcHit.click(),leave:()=>roomExit.click(),canLeave:()=>!roomExit.hidden,hitVisible:()=>!roomNpcHit.hidden,next:()=>{if(advance)advance();},choose:i=>choicesEl.querySelectorAll('button')[i].click(),choices:()=>choicesEl.hidden?[]:[...choicesEl.querySelectorAll('button')].map(b=>b.textContent),voices:()=>voiceCount,state:()=>({hp:hero.hp,ap:hero.ap,foes:foes.map(f=>f.hp)}),cheatWin:()=>{$('result').hidden=true;over=null;foes.forEach(f=>{f.hp=0;});win();}};
})();
