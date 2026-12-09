'use strict';
// Teste: a luta pintada em tempo real. Mundo em 1280 de largura; profundidade de 0 (fundo) a 1 (frente).
(function(){
 const $=id=>document.getElementById(id);
 const NAMES={'ajax-ataque':.52,'ajax-ferido':.52,'ajax-andar-1':.97,'ajax-andar-2':.97,'ajax-andar-3':.97,'ajax-andar-4':.97,'batedor-parado':.46,'batedor-ataque':.46};
 const art={};Object.keys(NAMES).forEach(n=>{const i=new Image();i.src='art/'+n+'.webp';art[n]=i;});
 const MAX_HP=6,FOE_HP=4,FOE_ARMOR=0,DAMAGE=2,REBOUND=1,SHIELD_MAX=3,STUN_S=3,STUN_CD=8,WAVES=[2,3];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const field=$('field');
 let u=1,W=1280,H=800;
 function sfx(n,v=.7){try{const a=new Audio('sfx/'+n+'.mp3');a.volume=v;a.play().catch(()=>{});}catch(e){}}
 const sx=x=>x/1280*W,sy=y=>H*(.62+.30*y),depth=y=>.8+.2*y;
 const pips=(el,total,on)=>el.replaceChildren(...Array.from({length:total},(_,i)=>{const p=document.createElement('i');if(i>=on)p.className='off';return p;}));
 const armorChip=n=>{const c=document.createElement('span');c.className='arm';c.title='Armadura';c.setAttribute('aria-label','Armadura '+n);c.append(document.createElement('b'),String(n));return c;};

 function makeFig(pose){
  const el=document.createElement('div');el.className='fig';
  const floor=document.createElement('div');floor.className='floor';
  const inner=document.createElement('div');inner.className='inner';
  const img=document.createElement('img');img.alt='';inner.append(img);el.append(floor,inner);field.append(el);
  const f={el,inner,img,x:0,y:.5,dx:0,flip:1,pose:null};setPose(f,pose);return f;
 }
 function setPose(f,pose){if(f.pose===pose)return;f.pose=pose;sizePose(f);}
 function sizePose(f){const im=art[f.pose],k=NAMES[f.pose]*u;f.img.src=im.src;f.img.style.width=im.naturalWidth*k+'px';f.img.style.height=im.naturalHeight*k+'px';}
 function paint(f){const s=depth(f.y),X=sx(f.x+f.dx),Y=sy(f.y);f.el.style.transform=`translate(${X+shakeX}px,${Y+shakeY}px) scale(${s})`;f.el.style.zIndex=Math.round(f.y*100)+2;f.inner.style.transform=`scaleX(${f.flip})`;}
 function flash(f){f.el.classList.add('hit');setTimeout(()=>f.el.classList.remove('hit'),140);}
 function float(text,x,y,kind){const e=document.createElement('b');e.className='float '+kind;e.textContent=text;document.body.append(e);const t0=performance.now();(function step(now){const k=Math.min(1,(now-t0)/1000);e.style.transform=`translate(${x}px,${y-k*70}px) translate(-50%,-50%)`;e.style.opacity=k>.65?(1-k)/.35:1;if(k<1)requestAnimationFrame(step);else e.remove();})(t0);}
 function spark(x,y){const e=document.createElement('div');e.className='spark';e.style.left=x+'px';e.style.top=y+'px';document.body.append(e);e.animate([{transform:'scale(.3)',opacity:1},{transform:'scale(1.2)',opacity:0}],{duration:260}).onfinish=()=>e.remove();}
 let shakeX=0,shakeY=0,shakeP=0,hitStop=0;
 const shake=p=>{if(!reduced)shakeP=Math.max(shakeP,p);};
 function banner(t,ms=1300){const b=$('banner');b.textContent=t;b.classList.add('on');clearTimeout(banner.t);banner.t=setTimeout(()=>b.classList.remove('on'),ms);}

 // ---- Estado ----
 const keys={};
 let mouseX=800,leftQueued=false,rightDown=false,bashQueued=false;
 let hero=null,live=null,foes=[],wave=0,running=false,attackToken=0,last=0,ended=null;
 const liveCanvas=document.createElement('canvas');
 function fullReset(){
  field.replaceChildren();foes=[];wave=0;ended=null;attackToken=.8;
  hero=Object.assign(makeFig('ajax-andar-4'),{x:300,y:.65,hp:MAX_HP,shield:SHIELD_MAX,shieldT:0,stunCd:0,act:null,hurt:0,inv:0,walked:0,blocking:false,moving:false});
  const g=document.createElement('div');g.className='guard';g.hidden=true;hero.inner.append(g);hero.guardEl=g;
  if(!live&&window.PinturaViva&&window.PINTURA_ART)live=PinturaViva.create('andar4',{canvas:liveCanvas,art:PINTURA_ART.andar4});
  if(live)live.attach(hero.inner,hero.img,'0px');
  hud();nextWave();
 }
 function spawnFoe(i,count){
  const f=Object.assign(makeFig('batedor-parado'),{x:1360+i*80,y:[.35,.85,.1][i%3],hp:FOE_HP,armor:FOE_ARMOR,state:'approach',t:0,stun:0,slot:i,side:1,dead:false,offY:[-.16,.16,0][i%3]});
  const hp=document.createElement('div');hp.className='foe-hp pips';const tag=document.createElement('div');tag.className='stun';tag.textContent='Atordoado';tag.hidden=true;
  const warn=document.createElement('div');warn.className='warn';warn.hidden=true;f.el.append(warn,hp,tag);f.hpEl=hp;f.tagEl=tag;f.warnEl=warn;renderFoe(f);foes.push(f);
 }
 function renderFoe(f){pips(f.hpEl,FOE_HP,Math.max(0,f.hp));f.hpEl.append(armorChip(f.armor));f.tagEl.hidden=!(f.stun>0);f.warnEl.hidden=f.state!=='telegraph';}
 function nextWave(){const n=WAVES[wave];for(let i=0;i<n;i++)spawnFoe(i,n);banner(wave===0?'Batedores à vista':'Mais batedores');wave++;}
 function hud(){pips($('hp'),MAX_HP,hero.hp);pips($('shield-pips'),SHIELD_MAX,hero.shield);$('cd').firstChild.style.width=(1-hero.stunCd/STUN_CD)*100+'%';$('armor').replaceChildren(armorChip(0));}

 // ---- Ações do herói ----
 const facing=()=>hero.flip;
 function nearestInFront(reach){let best=null,d=1e9;for(const f of foes){if(f.dead)continue;const dx=(f.x-hero.x)*facing();if(dx<-30||dx>reach||Math.abs(f.y-hero.y)>.3)continue;if(dx<d){d=dx;best=f;}}return best;}
 function hurtFoe(f,amount,text,kind,push){
  const real=Math.max(0,amount-f.armor);f.hp-=real;flash(f);const s=depth(f.y);float(text+real,sx(f.x),sy(f.y)-300*u*s,kind);spark(sx(f.x),sy(f.y)-190*u*s);
  f.x+=push*Math.sign(f.x-hero.x||1);
  if(f.hp<=0){killFoe(f);return;}
  if(f.state==='telegraph'||f.state==='strike'){f.state='recover';f.t=.55;setPose(f,'batedor-parado');}
  renderFoe(f);
 }
 function killFoe(f){f.dead=true;sfx('tropa-cai',.7);f.hpEl.hidden=true;f.tagEl.hidden=true;f.warnEl.hidden=true;const push=50*Math.sign(f.x-hero.x||1),x0=f.x,t0=performance.now();(function step(now){const k=Math.min(1,(now-t0)/520);f.el.style.opacity=1-k;f.x=x0+push*k;if(k<1)requestAnimationFrame(step);else f.el.remove();})(t0);foes=foes.filter(x=>x!==f);}
 function startAct(type){
  if(hero.act||hero.hurt>0)return false;
  hero.act={type,t:0,dur:type==='attack'?.42:.4,hit:false};return true;
 }
 function stepHero(dt){
  hero.flip=mouseX>=sx(hero.x)?1:-1;
  let mx=0,my=0;if(!hero.act&&hero.hurt<=0||hero.blocking){if(keys.a)mx--;if(keys.d)mx++;if(keys.w)my--;if(keys.s)my++;}
  hero.blocking=rightDown&&hero.shield>0&&!hero.act&&hero.hurt<=0;
  const speed=hero.blocking?.42:1;
  hero.moving=!!(mx||my);
  if(hero.moving){const n=Math.hypot(mx,my);hero.x+=mx/n*330*speed*dt;hero.y+=my/n*.68*speed*dt;hero.walked+=Math.hypot(mx*330,my*210)*speed*dt/Math.max(n,1);}
  hero.x=Math.max(70,Math.min(1210,hero.x));hero.y=Math.max(0,Math.min(1,hero.y));
  hero.guardEl.hidden=!hero.blocking;
  if(leftQueued){leftQueued=false;if(!hero.blocking&&startAct('attack'))hero.dx=0;}
  if(bashQueued){bashQueued=false;if(hero.stunCd<=0&&startAct('bash')){hero.stunCd=STUN_CD;}}
  const a=hero.act;
  if(a){
   a.t+=dt;const k=a.t/a.dur,f=facing();
   if(k<.25)hero.dx=-f*30*(k/.25);
   else if(k<.55){setPose(hero,'ajax-ataque');hero.dx=f*(-30+130*((k-.25)/.3));}
   else hero.dx=f*100*(1-(k-.55)/.45);
   if(k>=.5&&!a.hit){a.hit=true;
    const target=nearestInFront(300);
    if(target){
     if(a.type==='bash'){sfx('escudo');target.armor=0;hurtFoe(target,DAMAGE,'−','hurt',70);if(!target.dead){target.stun=STUN_S;target.state='stunned';setPose(target,'batedor-parado');float('Atordoado',sx(target.x),sy(target.y)-340*u,'stunned');renderFoe(target);}shake(9);}
     else{sfx('espada');hurtFoe(target,DAMAGE,'−','hurt',38);shake(6);}
     hitStop=reduced?0:.07;
    }else sfx('espada',.25);
   }
   if(a.t>=a.dur){hero.act=null;hero.dx=0;}
  }
  if(hero.hurt>0)hero.hurt-=dt;
  if(hero.inv>0)hero.inv-=dt;
  if(hero.stunCd>0)hero.stunCd=Math.max(0,hero.stunCd-dt);
  if(!hero.blocking&&hero.shield<SHIELD_MAX){hero.shieldT+=dt;if(hero.shieldT>=4){hero.shieldT=0;hero.shield++;}}
  if(!a&&hero.act===null){
   if(hero.hurt>0)setPose(hero,'ajax-ferido');
   else if(hero.moving&&!reduced)setPose(hero,'ajax-andar-'+(Math.floor(hero.walked/38)%4+1));
   else setPose(hero,'ajax-andar-4');
  }
  if(live)live.setActive(!hero.act&&hero.hurt<=0&&!hero.moving);
  hud();
 }
 function heroHit(f){
  if(hero.hp<=0||hero.inv>0)return;
  const front=Math.sign(f.x-hero.x)===facing();
  if(hero.blocking&&front){
   hero.shield--;hero.shieldT=0;sfx('escudo',.6);float('Bloqueado',sx(hero.x),sy(hero.y)-430*u,'block');shake(3);
   hurtFoe(f,REBOUND,'Rebote −','rebound',46);if(!f.dead){f.state='recover';f.t=.9;}
   hud();return;
  }
  hero.hp-=DAMAGE;hero.hurt=.32;hero.inv=.55;flash(hero);sfx('ferido',.55);shake(9);float('−'+DAMAGE,sx(hero.x),sy(hero.y)-430*u,'hurt');hero.x-=Math.sign(f.x-hero.x||1)*34;
  hud();
  if(hero.hp<=0){setPose(hero,'ajax-ferido');if(live)live.setActive(false);end('lost');}
 }
 function stepFoe(f,dt){
  if(f.stun>0){f.stun-=dt;f.el.style.opacity=.92;f.dx=Math.sin(performance.now()/70)*3;if(f.stun<=0){f.dx=0;f.state='approach';f.stun=0;f.el.style.opacity=1;renderFoe(f);}return;}
  f.flip=hero.x>f.x?-1:1;
  const side=Math.sign(f.x-hero.x)||f.side,gap=205+f.slot*30,goSide=(hero.x+side*gap<60||hero.x+side*gap>1220)?-side:side,tx=hero.x+goSide*gap,ty=Math.max(0,Math.min(1,hero.y+f.offY));
  if(f.state==='approach'){
   f.side=side;
   const dx=tx-f.x,dy=ty-f.y;
   f.x+=Math.sign(dx)*Math.min(Math.abs(dx),205*dt);f.y+=Math.sign(dy)*Math.min(Math.abs(dy),.42*dt);
   if(Math.abs(f.x-hero.x)<285&&Math.abs(f.y-hero.y)<.3&&attackToken<=0){attackToken=1.05;f.state='telegraph';f.t=.62;renderFoe(f);}
  }else if(f.state==='telegraph'){
   f.t-=dt;f.dx=side*Math.min(26,(.62-f.t)*70);
   if(f.t<=0){f.state='strike';f.t=.2;f.dx=0;setPose(f,'batedor-ataque');renderFoe(f);sfx('lanca',.6);f.lungeFrom=f.x;}
  }else if(f.state==='strike'){
   f.t-=dt;f.x-=side*560*dt;
   if(f.t<=0){const reach=Math.abs(f.x-hero.x)<195&&Math.abs(f.y-hero.y)<.32;if(reach)heroHit(f);if(!f.dead&&f.state==='strike'){f.state='recover';f.t=1.05;}setPose(f,'batedor-parado');}
  }else if(f.state==='recover'){
   f.t-=dt;f.x+=side*120*dt;if(f.t<=0)f.state='approach';
  }
  f.x=Math.max(-100,Math.min(1500,f.x));
 }
 function end(kind){
  ended=kind;running=false;
  if(kind==='lost')sfx('queda');else sfx('vitoria',.6);
  setTimeout(()=>{$('over-t').textContent=kind==='lost'?'Ájax caiu':'Batedores derrotados';$('over-p').textContent=kind==='lost'?'Tente de novo: use o escudo quando o círculo vermelho aparecer.':'Você venceu as duas levas.';$('go').textContent='Lutar de novo';$('over').hidden=false;},kind==='lost'?900:1300);
 }
 function frame(now){
  const raw=Math.min((now-last)/1000||0,.05);last=now;
  if(hitStop>0){hitStop-=raw;}
  else if(running){
   const dt=raw;attackToken-=dt;
   stepHero(dt);if(running)for(const f of foes.slice()){stepFoe(f,dt);if(!running)break;}
   if(running&&!foes.length){if(wave<WAVES.length)nextWave();else end('won');}
  }
  if(shakeP>.3){shakeX=Math.sin(now/21)*shakeP;shakeY=Math.cos(now/17)*shakeP*.6;shakeP*=.86;}else{shakeX=shakeY=shakeP=0;}
  if(hero){paint(hero);for(const f of foes)paint(f);}
  requestAnimationFrame(frame);
 }
 function resize(){W=innerWidth;H=innerHeight;u=Math.min(H/800,W/1280);field.style.setProperty('--u',u+'px');if(hero){sizePose(hero);foes.forEach(sizePose);}}
 addEventListener('resize',resize);resize();

 // ---- Controles ----
 const KEY={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d'};
 addEventListener('keydown',e=>{if(KEY[e.code]){keys[KEY[e.code]]=true;e.preventDefault();}if(e.code==='KeyE'&&running&&!e.repeat)bashQueued=true;});
 addEventListener('keyup',e=>{if(KEY[e.code])keys[KEY[e.code]]=false;});
 addEventListener('blur',()=>{Object.keys(keys).forEach(k=>keys[k]=false);rightDown=false;});
 addEventListener('mousemove',e=>{mouseX=e.clientX;});
 addEventListener('mousedown',e=>{if(!running)return;if(e.button===0)leftQueued=true;if(e.button===2)rightDown=true;});
 addEventListener('mouseup',e=>{if(e.button===2)rightDown=false;});
 addEventListener('contextmenu',e=>e.preventDefault());
 $('go').addEventListener('click',()=>{$('over').hidden=true;fullReset();running=true;last=performance.now();sfx('tambores-guerra',.4);});
 requestAnimationFrame(frame);
 window.Luta={key:(k,v)=>{keys[k]=v;},attack:()=>{leftQueued=true;},block:v=>{rightDown=v;},bash:()=>{bashQueued=true;},mouse:x=>{mouseX=x;},
  state:()=>({running,ended,wave,hp:hero&&hero.hp,shield:hero&&hero.shield,x:hero&&Math.round(hero.x),y:hero&&+hero.y.toFixed(2),pose:hero&&hero.pose,live:live&&live.isLive(),cd:hero&&+hero.stunCd.toFixed(1),foes:foes.map(f=>({x:Math.round(f.x),hp:f.hp,s:f.state,stun:+f.stun.toFixed(1)}))}),foeX:i=>foes[i]&&foes[i].x,god:v=>{if(hero)hero.hp=v;}};
})();
