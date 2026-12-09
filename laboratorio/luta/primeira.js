'use strict';
// Teste: como seria a luta em primeira pessoa. Mesmas regras da luta em tempo real; distâncias em metros.
(function(){
 const $=id=>document.getElementById(id);
 if(!window.THREE){$('over-p').textContent='Não consegui carregar a biblioteca 3D. Confira a internet e abra de novo.';$('go').hidden=true;return;}
 const MAX_HP=6,FOE_HP=4,FOE_ARMOR=0,DAMAGE=2,REBOUND=1,SHIELD_MAX=3,STUN_S=3,STUN_CD=8,WAVES=[2,3],ARENA=17,EYE=1.72;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function sfx(n,v=.7){try{const a=new Audio('sfx/'+n+'.mp3');a.volume=v;a.play().catch(()=>{});}catch(e){}}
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
 function buildWorld(bg){
  // Céu: as colinas da pintura dão a volta; Troia aparece uma vez só, num ponto do horizonte.
  const W=bg.width,H=bg.height,skyH=Math.round(H*.42),cityFrom=Math.round(W*.58),[pano,g]=canvasOf(cityFrom*4,skyH);
  for(let i=0;i<4;i++){g.save();if(i%2){g.translate((i+1)*cityFrom,0);g.scale(-1,1);g.drawImage(bg,0,0,cityFrom,skyH,0,0,cityFrom,skyH);}else g.drawImage(bg,0,0,cityFrom,skyH,i*cityFrom,0,cityFrom,skyH);g.restore();}
  const [city,cg]=canvasOf(W-cityFrom+240,skyH);cg.drawImage(bg,cityFrom-240,0,W-cityFrom+240,skyH,0,0,W-cityFrom+240,skyH);
  cg.globalCompositeOperation='destination-in';const fade=cg.createLinearGradient(0,0,city.width,0);fade.addColorStop(0,'#0000');fade.addColorStop(.3,'#000');fade.addColorStop(.8,'#000');fade.addColorStop(1,'#0000');cg.fillStyle=fade;cg.fillRect(0,0,city.width,skyH);
  g.drawImage(city,cityFrom*1.1,0);
  const px=g.getImageData(0,1,pano.width,1).data;let cr=0,cg2=0,cb=0;for(let i=0;i<px.length;i+=4){cr+=px[i];cg2+=px[i+1];cb+=px[i+2];}const n=px.length/4,top=`rgb(${cr/n|0},${cg2/n|0},${cb/n|0})`,tf=g.createLinearGradient(0,0,0,skyH*.24);tf.addColorStop(0,top);tf.addColorStop(1,top.replace('rgb','rgba').replace(')',',0)'));g.fillStyle=tf;g.fillRect(0,0,pano.width,skyH*.24);
  const uCity=(cityFrom*1.1+city.width/2)/pano.width;
  const R=150,circ=2*Math.PI*R,skyM=skyH/pano.width*circ,base=EYE-(.42-.37)/.42*skyM;
  const skyTex=tex(pano);skyTex.wrapS=THREE.RepeatWrapping;
  const sky=new THREE.Mesh(new THREE.CylinderGeometry(R,R,skyM,64,1,true),new THREE.MeshBasicMaterial({map:skyTex,side:THREE.BackSide,fog:false}));sky.position.y=base+skyM/2;sky.rotation.y=Math.PI-2*Math.PI*uCity-.3;scene.add(sky);
  scene.background=new THREE.Color(top);
  // Chão: um pedaço da própria terra pintada, repetido.
  const gy=Math.round(H*.6),gh=Math.round(H*.34),[gc,gg]=canvasOf(1024,1024);gg.drawImage(bg,W*.05,gy,W*.9,gh,0,0,1024,1024);
  const gt=tex(gc);gt.wrapS=gt.wrapT=THREE.MirroredRepeatWrapping;gt.repeat.set(32,32);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(2*R+20,2*R+20),new THREE.MeshLambertMaterial({map:gt}));ground.rotation.x=-Math.PI/2;scene.add(ground);
  // Pedras: provisórias, feitas da mesma terra.
  const rt=gt.clone();rt.repeat.set(1,1);rt.needsUpdate=true;const rm=new THREE.MeshLambertMaterial({map:rt,color:0xb8a48e,flatShading:true});let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<46;i++){const a=rnd()*6.283,d=ARENA+1.5+rnd()*46,s=.5+rnd()*2.1,m=new THREE.Mesh(new THREE.DodecahedronGeometry(1,0),rm);m.position.set(Math.cos(a)*d,s*.2,Math.sin(a)*d);m.scale.set(s*(1+rnd()*.6),s*(.45+rnd()*.5),s);m.rotation.y=rnd()*6;scene.add(m);}
 }
 // ---- Estado ----
 const keys={};let yaw=0,pitch=-.03,left=false,rightDown=false,bash=false,foes=[],wave=0,running=false,ended=null,token=0,last=0,bob=0,bobAmt=0,shakeP=0,hitStop=0,locked=false;
 const hero={hp:MAX_HP,shield:SHIELD_MAX,shieldT:0,stunCd:0,act:null,inv:0,blocking:false,guard:0,x:0,z:8};
 const tags=$('tags');
 const shadowTex=(()=>{const [c,g]=canvasOf(128,128),r=g.createRadialGradient(64,64,4,64,64,62);r.addColorStop(0,'#000a');r.addColorStop(1,'#0000');g.fillStyle=r;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);})();
 const warnTex=(()=>{const [c,g]=canvasOf(128,128);g.strokeStyle='#ff4a3a';g.lineWidth=7;g.shadowColor='#ff4a3a';g.shadowBlur=12;g.beginPath();g.arc(64,64,48,0,6.3);g.stroke();return new THREE.CanvasTexture(c);})();
 const planeAt=(t,size)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.y=.03;scene.add(m);return m;};
 function setPoseFoe(f,name){if(f.pose===name)return;f.pose=name;const p=pose[name];f.sprite.material.map=p.tex;f.sprite.material.needsUpdate=true;const h=1.92*p.k;f.sprite.scale.set(h*p.aspect,h,1);}
 function spawn(i){
  const a=yaw+[-.35,.35,0][i%3],d=15+i;
  const m=new THREE.SpriteMaterial({map:pose['batedor-parado'].tex,transparent:true,alphaTest:.25});
  const sprite=new THREE.Sprite(m);sprite.center.set(.5,0);scene.add(sprite);
  const el=document.createElement('div');el.className='tag';const rw=document.createElement('div');rw.className='rowtag';const hp=document.createElement('div');hp.className='pips';rw.append(hp);const st=document.createElement('div');st.className='stun';st.textContent='Atordoado';st.hidden=true;el.append(st,rw);tags.append(el);
  const f={sprite,x:hero.x-Math.sin(a)*d,z:hero.z-Math.cos(a)*d,hp:FOE_HP,armor:FOE_ARMOR,state:'approach',t:0,stun:0,slot:i,dead:false,el,hpEl:hp,rw,st,shadow:planeAt(shadowTex,1.5),warn:planeAt(warnTex,1.9),flash:0,lean:0,angle:[-.75,.75,0][i%3]};
  f.warn.visible=false;setPoseFoe(f,'batedor-parado');renderFoe(f);foes.push(f);
 }
 function renderFoe(f){pips(f.hpEl,FOE_HP,Math.max(0,f.hp));f.hpEl.nextSibling&&f.hpEl.nextSibling.remove();f.rw.append(armorChip(f.armor));f.st.hidden=!(f.stun>0);f.warn.visible=f.state==='telegraph';}
 function removeFoe(f){scene.remove(f.sprite);scene.remove(f.shadow);scene.remove(f.warn);f.el.remove();}
 function hud(){pips($('hp'),MAX_HP,hero.hp);pips($('shield-pips'),SHIELD_MAX,hero.shield);$('cd').firstChild.style.width=(1-hero.stunCd/STUN_CD)*100+'%';$('armor').replaceChildren(armorChip(0));}
 function nextWave(){for(let i=0;i<WAVES[wave];i++)spawn(i);banner(wave===0?'Batedores à vista':'Mais batedores');wave++;}
 function reset(){foes.forEach(removeFoe);foes=[];wave=0;ended=null;token=.8;Object.assign(hero,{hp:MAX_HP,shield:SHIELD_MAX,shieldT:0,stunCd:0,act:null,inv:0,blocking:false,guard:0,x:0,z:8});yaw=0;pitch=-.03;$('pain').style.opacity=0;hud();nextWave();}
 const shake=p=>{if(!reduced)shakeP=Math.max(shakeP,p);};
 const toScreen=(x,y,z)=>{const v=new THREE.Vector3(x,y,z).project(camera);return {x:(v.x+1)/2*innerWidth,y:(1-v.y)/2*innerHeight,vis:v.z<1&&v.z>-1};};

 // ---- Combate ----
 const forward=()=>({x:-Math.sin(yaw),z:-Math.cos(yaw)});
 function inFront(reach,cone){let best=null,bd=1e9;const fw=forward();for(const f of foes){if(f.dead)continue;const dx=f.x-hero.x,dz=f.z-hero.z,d=Math.hypot(dx,dz);if(d>reach)continue;if((dx*fw.x+dz*fw.z)/(d||1)<cone)continue;if(d<bd){bd=d;best=f;}}return best;}
 function pushFoe(f,m){const dx=f.x-hero.x,dz=f.z-hero.z,d=Math.hypot(dx,dz)||1;f.x+=dx/d*m;f.z+=dz/d*m;}
 function hurtFoe(f,amount,text,kind,push){
  const real=Math.max(0,amount-f.armor);f.hp-=real;f.flash=.14;const s=toScreen(f.x,1.45,f.z);if(s.vis)float(text+real,s.x,s.y,kind);pushFoe(f,push);
  if(f.hp<=0){f.dead=true;sfx('tropa-cai',.7);f.el.remove();f.warn.visible=false;f.deadT=0;foes=foes.filter(x=>x!==f);dying.push(f);return;}
  if(f.state==='telegraph'||f.state==='strike'){f.state='recover';f.t=.55;setPoseFoe(f,'batedor-parado');}
  renderFoe(f);
 }
 const dying=[];
 function heroHit(f){
  if(hero.hp<=0||hero.inv>0)return;
  const fw=forward(),dx=f.x-hero.x,dz=f.z-hero.z,d=Math.hypot(dx,dz)||1,front=(dx*fw.x+dz*fw.z)/d>.35;
  if(hero.blocking&&front){hero.shield--;hero.shieldT=0;sfx('escudo',.6);float('Bloqueado',innerWidth/2,innerHeight*.42,'block');shake(.03);hurtFoe(f,REBOUND,'Rebote −','rebound',.7);if(!f.dead){f.state='recover';f.t=.9;}hud();return;}
  hero.hp-=DAMAGE;hero.inv=.55;sfx('ferido',.55);shake(.09);float('−'+DAMAGE,innerWidth/2,innerHeight*.42,'hurt');$('pain').style.opacity=1;hud();
  if(hero.hp<=0)end('lost');
 }
 function end(kind){ended=kind;running=false;if(document.pointerLockElement)document.exitPointerLock();sfx(kind==='lost'?'queda':'vitoria',.6);setTimeout(()=>{$('over-t').textContent=kind==='lost'?'Ájax caiu':'Batedores derrotados';$('over-p').textContent=kind==='lost'?'Tente de novo: erga o escudo quando o círculo vermelho aparecer.':'Você venceu as duas levas.';$('go').textContent='Lutar de novo';$('over').hidden=false;},900);}
 function stepHero(dt){
  let mx=0,mz=0;if(keys.a)mx--;if(keys.d)mx++;if(keys.w)mz--;if(keys.s)mz++;
  hero.blocking=rightDown&&hero.shield>0&&!hero.act;
  hero.guard+=((hero.blocking?1:0)-hero.guard)*Math.min(1,dt*16);
  const moving=!!(mx||mz),speed=(hero.blocking?2.1:5.2)*(hero.act?.45:1);
  if(moving){const n=Math.hypot(mx,mz),s=Math.sin(yaw),c=Math.cos(yaw),wx=(mx*c+mz*s)/n,wz=(-mx*s+mz*c)/n;hero.x+=wx*speed*dt;hero.z+=wz*speed*dt;bob+=dt*(hero.blocking?7:11);}
  bobAmt+=((moving?1:0)-bobAmt)*Math.min(1,dt*10);
  const r=Math.hypot(hero.x,hero.z);if(r>ARENA){hero.x*=ARENA/r;hero.z*=ARENA/r;}
  if(left){left=false;if(!hero.act&&!hero.blocking)hero.act={type:'attack',t:0,dur:.42,hit:false};}
  if(bash){bash=false;if(!hero.act&&hero.stunCd<=0){hero.stunCd=STUN_CD;hero.act={type:'bash',t:0,dur:.4,hit:false};}}
  const a=hero.act;
  if(a){a.t+=dt;const k=a.t/a.dur;
   if(k>=.45&&!a.hit){a.hit=true;
    if(a.type==='attack'){const t=inFront(3.1,.72);if(t){sfx('espada');hurtFoe(t,DAMAGE,'−','hurt',.55);shake(.05);hitStop=reduced?0:.07;}else sfx('espada',.25);}
    else{const t=inFront(2.7,.6);sfx('escudo');if(t){t.armor=0;hurtFoe(t,DAMAGE,'−','hurt',1.1);if(!t.dead){t.stun=STUN_S;t.state='stunned';setPoseFoe(t,'batedor-parado');const s=toScreen(t.x,1.9,t.z);if(s.vis)float('Atordoado',s.x,s.y,'stunned');renderFoe(t);}shake(.08);hitStop=reduced?0:.09;}}
   }
   if(a.t>=a.dur)hero.act=null;
  }
  if(hero.inv>0)hero.inv-=dt;
  if(hero.stunCd>0)hero.stunCd=Math.max(0,hero.stunCd-dt);
  if(!hero.blocking&&hero.shield<SHIELD_MAX){hero.shieldT+=dt;if(hero.shieldT>=4){hero.shieldT=0;hero.shield++;}}
  const p=parseFloat($('pain').style.opacity||0);if(p>0)$('pain').style.opacity=Math.max(0,p-dt*2.2);
  hud();
 }
 function stepFoe(f,dt){
  const dx=hero.x-f.x,dz=hero.z-f.z,d=Math.hypot(dx,dz)||1;
  if(f.stun>0){f.stun-=dt;f.lean=Math.sin(performance.now()/90)*.07;if(f.stun<=0){f.stun=0;f.lean=0;f.state='approach';renderFoe(f);}return;}
  if(f.state==='approach'){
   // Cada um tenta chegar por um lado, para cercar.
   const a=Math.atan2(f.x-hero.x,f.z-hero.z)+Math.sign(f.angle)*.012,side=f.angle*.45,want=2.6;
   const tx=hero.x+Math.sin(a+side*dt)*want,tz=hero.z+Math.cos(a+side*dt)*want,ax=tx-f.x,az=tz-f.z,ad=Math.hypot(ax,az);
   if(ad>.1){f.x+=ax/ad*3.3*dt;f.z+=az/ad*3.3*dt;}
   if(d<3.4&&token<=0){token=1.05;f.state='telegraph';f.t=.62;renderFoe(f);}
  }else if(f.state==='telegraph'){f.t-=dt;f.lean=Math.min(.2,(.62-f.t)*.5)*-1;if(f.t<=0){f.lean=0;f.state='strike';f.t=.2;setPoseFoe(f,'batedor-ataque');renderFoe(f);sfx('lanca',.6);}}
  else if(f.state==='strike'){f.t-=dt;f.x+=dx/d*7.5*dt;f.z+=dz/d*7.5*dt;if(f.t<=0){if(Math.hypot(hero.x-f.x,hero.z-f.z)<2.4)heroHit(f);if(!f.dead&&f.state==='strike'){f.state='recover';f.t=1.05;}setPoseFoe(f,'batedor-parado');}}
  else if(f.state==='recover'){f.t-=dt;f.x-=dx/d*1.7*dt;f.z-=dz/d*1.7*dt;if(f.t<=0)f.state='approach';}
 }
 // ---- Mãos em primeiro plano ----
 const ease=k=>k*k*(3-2*k);
 function paintHands(){
  const W=innerWidth,H=innerHeight,u=H/800,idleY=reduced?0:Math.sin(bob*2)*7*bobAmt,idleX=reduced?0:Math.cos(bob)*9*bobAmt;
  let rot=20,x=W*.77,y=H*.86,scale=1;const a=hero.act;
  if(a&&a.type==='attack'){const k=a.t/a.dur;
   if(k<.28){const e=ease(k/.28);rot=20+32*e;x+=70*u*e;y+=8*u*e;}
   else if(k<.58){const e=ease((k-.28)/.3);rot=52-125*e;x+=70*u-(W*.27+70*u)*e;y+=8*u-40*u*e;scale=1+.1*e;}
   else{const e=ease((k-.58)/.42);rot=-73+93*e;x-=W*.27*(1-e);y-=32*u*(1-e);scale=1.1-.1*e;}
  }
  $('arm').style.transform=`translate(${x+idleX}px,${y+idleY}px) rotate(${rot}deg) scale(${scale*u})`;
  let sx=W*.15,sy=H*.92,ss=1,sr=-8;
  sx+=(W*.3-sx)*hero.guard;sy+=(H*.72-sy)*hero.guard;ss+=.14*hero.guard;sr+=8*hero.guard;
  if(a&&a.type==='bash'){const k=a.t/a.dur,e=k<.4?ease(k/.4):1-ease((k-.4)/.6);sx+=(W*.5-sx)*e;sy+=(H*.54-sy)*e;ss+=.65*e;sr+=8*e;}
  $('shield').style.transform=`translate(${sx-idleX*.7}px,${sy+idleY*.7}px) rotate(${sr}deg) scale(${ss*u})`;
 }
 function placeHands(){
  const fore=$('a-fore'),sword=$('a-sword'),sh=$('s-img');
  // Antebraço de cabeça para baixo: o punho fica em cima, o cotovelo sai pela borda da tela.
  fore.style.cssText='height:520px;left:-105px;top:-100px;transform:rotate(180deg)';
  sword.style.cssText='height:700px;left:-92px;top:-640px;transform:rotate(180deg)';
  sh.style.cssText='height:560px;left:-260px;top:-290px';
 }
 // ---- Laço ----
 function frame(now){
  requestAnimationFrame(frame);
  const raw=Math.min((now-last)/1000||0,.05);last=now;
  if(hitStop>0)hitStop-=raw;
  else if(running){token-=raw;stepHero(raw);if(running)for(const f of foes.slice()){stepFoe(f,raw);if(!running)break;}if(running&&!foes.length&&!dying.length){if(wave<WAVES.length)nextWave();else end('won');}}
  if(!locked&&running&&edge)yaw-=edge*raw*1.6;
  for(const f of dying.slice()){f.deadT+=raw;const k=Math.min(1,f.deadT/.6);f.sprite.material.rotation=k*1.35*(f.x>hero.x?-1:1);f.sprite.material.opacity=1-k*k;f.shadow.material.opacity=1-k;if(k>=1){dying.splice(dying.indexOf(f),1);scene.remove(f.sprite);scene.remove(f.shadow);scene.remove(f.warn);}}
  for(const f of foes){f.flash=Math.max(0,f.flash-raw);f.sprite.position.set(f.x,0,f.z);f.sprite.material.rotation=f.lean;const c=f.sprite.material.color;if(f.flash>0)c.setRGB(1,.42,.3);else if(f.stun>0)c.setRGB(.74,.82,1);else c.setRGB(1,1,1);f.shadow.position.set(f.x,.03,f.z);f.warn.position.set(f.x,.04,f.z);const s=toScreen(f.x,2.1,f.z);f.el.style.display=s.vis?'':'none';f.el.style.transform=`translate(${s.x}px,${s.y}px) translate(-50%,-100%)`;}
  const sh=shakeP>.002?shakeP:0;shakeP*=.86;
  camera.position.set(hero.x+Math.sin(now/19)*sh*.5,EYE+(reduced?0:Math.sin(bob*2)*.035*bobAmt)+Math.cos(now/23)*sh*.4,hero.z);
  camera.rotation.set(pitch,yaw,Math.sin(now/27)*sh*.25);
  paintHands();
  renderer.render(scene,camera);
 }
 function resize(){const w=innerWidth,h=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 addEventListener('resize',resize);
 // ---- Controles ----
 const KEY={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d'};let edge=0;
 addEventListener('keydown',e=>{if(KEY[e.code]){keys[KEY[e.code]]=true;e.preventDefault();}if(e.code==='KeyE'&&running&&!e.repeat)bash=true;});
 addEventListener('keyup',e=>{if(KEY[e.code])keys[KEY[e.code]]=false;});
 addEventListener('blur',()=>{Object.keys(keys).forEach(k=>keys[k]=false);rightDown=false;});
 const look=(dx,dy)=>{yaw-=dx*.0024;pitch=Math.max(-.7,Math.min(.5,pitch-dy*.0022));};
 addEventListener('mousemove',e=>{if(!running)return;look(e.movementX||0,e.movementY||0);if(!locked){const x=e.clientX/innerWidth;edge=x<.06?-1:x>.94?1:0;}else edge=0;});
 addEventListener('mousedown',e=>{if(!running)return;if(!locked)askLock();if(e.button===0)left=true;if(e.button===2)rightDown=true;});
 addEventListener('mouseup',e=>{if(e.button===2)rightDown=false;});
 addEventListener('contextmenu',e=>e.preventDefault());
 document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===document.body;});
 function askLock(){try{const r=document.body.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}}
 $('go').addEventListener('click',()=>{$('over').hidden=true;askLock();reset();running=true;sfx('tambores-guerra',.4);});
 // ---- Carregar ----
 Promise.all([loadImg(FP_ART.combate),loadImg(FP_ART['batedor-parado']),loadImg(FP_ART['batedor-ataque'])]).then(([bg,p,a])=>{
  buildWorld(bg);
  const mk=(n,im,k)=>{const [c,g]=canvasOf(im.width,im.height);g.drawImage(im,0,0);pose[n]={tex:tex(c),aspect:im.width/im.height,k};};
  mk('batedor-parado',p,1);mk('batedor-ataque',a,a.height/p.height);
  placeHands();resize();hud();paintHands();last=performance.now();requestAnimationFrame(frame);window.FP.ready=true;
 });
 window.FP={ready:false,key:(k,v)=>{keys[k]=v;},attack:()=>{left=true;},block:v=>{rightDown=v;},bash:()=>{bash=true;},turn:d=>{yaw+=d;},aim:i=>{const f=foes[i];if(f)yaw=Math.atan2(hero.x-f.x,hero.z-f.z);},god:v=>{hero.hp=v;},
  state:()=>({running,ended,wave,hp:hero.hp,shield:hero.shield,cd:+hero.stunCd.toFixed(1),x:+hero.x.toFixed(1),z:+hero.z.toFixed(1),yaw:+yaw.toFixed(2),guard:+hero.guard.toFixed(2),foes:foes.map(f=>({d:+Math.hypot(f.x-hero.x,f.z-hero.z).toFixed(1),hp:f.hp,s:f.state,stun:+f.stun.toFixed(1)}))})};
})();
