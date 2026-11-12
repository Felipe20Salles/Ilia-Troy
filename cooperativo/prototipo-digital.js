'use strict';
// Protótipo descartável do 100% digital: uma cena no mapa 3D, com regras simplificadas só para sentir o jogo.
(function(){
 const C=window.TroiaCena,T=C.THREE,G=window.TroyRecon,cvEl=C.renderer.domElement;
 const $=id=>document.getElementById(id);
 const point=z=>{const p=C.pontoDaPeca(z);return {x:p.x,y:p.y??.3,z:p.z};};
 const ground=(x,z,fallback)=>C.alturaEm(x,z)??fallback??.3;
 const links=z=>G.ZONES[z].links.filter(n=>C.pontoDaPeca(n));

 // ---- Tempo ----
 const ticks=new Set();
 const tween=(seconds,fn)=>new Promise(done=>{let t=0;const tick=dt=>{t+=dt;const k=Math.min(1,t/seconds);fn(k,dt);if(k>=1){ticks.delete(tick);done();}};ticks.add(tick);});
 const wait=s=>tween(s,()=>{});
 const ease=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;

 // ---- Câmera ----
 let cam=null;
 function focus(x,z,r=15,p=.92,speed=2.6){cam={x,z,r,p,speed};}
 function moveCamera(dt){if(!cam)return;const k=Math.min(1,dt*cam.speed);target.x+=(cam.x-target.x)*k;target.z+=(cam.z-target.z)*k;target.y+=(ground(cam.x,cam.z,target.y)-target.y)*k;rad+=(cam.r-rad)*k;pol+=(cam.p-pol)*k;updateCamera();if(Math.abs(cam.x-target.x)+Math.abs(cam.z-target.z)+Math.abs(cam.r-rad)<.02)cam=null;}

 // ---- Peças em cena ----
 const loader=new T.TextureLoader();
 function art(url){const t=loader.load(url);t.encoding=T.sRGBEncoding;return t;}
 function figure(texture,height,ratio){
  const material=new T.SpriteMaterial({map:texture,transparent:true,depthTest:false,toneMapped:false});
  const s=new T.Sprite(material);s.center.set(.5,0);s.scale.set(height*ratio,height,1);s.renderOrder=30;C.scene.add(s);
  const shadow=new T.Mesh(new T.CircleGeometry(height*.32,20),new T.MeshBasicMaterial({color:0,transparent:true,opacity:.42,depthTest:false}));
  shadow.rotation.x=-Math.PI/2;shadow.scale.y=.55;shadow.renderOrder=12;C.scene.add(shadow);
  return {s,shadow,x:0,z:0,y:0,remove(){C.scene.remove(s);C.scene.remove(shadow);}};
 }
 function place(u,x,z,lift=0,tilt=0){u.x=x;u.z=z;u.y=ground(x,z,u.y);u.s.position.set(x,u.y+.05+lift,z);u.s.material.rotation=tilt;u.shadow.position.set(x,u.y+.05,z);}
 function face(texture,left){texture.repeat.x=left?-1:1;texture.offset.x=left?1:0;}

 const heroArt=art('assets/prototipo/ajax-mini.webp'),troopArt=art('assets/tropas/explorador.webp');
 const start=point('A2'),gate=point('M1');
 const hero={...figure(heroArt,2.05,.78),zone:'A2',hp:6,ap:2};
 place(hero,start.x,start.z);
 const squad={zone:'M1',hp:4,x:gate.x,z:gate.z,men:[]};
 const SLOTS=[[-.55,-.65],[.55,-.65],[-.55,0],[.55,0],[-.55,.65],[.55,.65]];
 function spawnMen(){
  const want=Math.max(1,Math.ceil(squad.hp/4*6));
  while(squad.men.length>want)squad.men.pop().remove();
  while(squad.men.length<want){const i=squad.men.length,m=figure(troopArt,1.15,.88);m.ox=SLOTS[i][0];m.oz=SLOTS[i][1];m.phase=i*.7;squad.men.push(m);placeMan(m,squad.x,squad.z);}
 }
 function placeMan(m,x,z,lift=0,tilt=0){place(m,x+m.ox,z+m.oz,lift,tilt);}
 spawnMen();

 // ---- Efeitos ----
 const sparkTexture=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'#fff');r.addColorStop(.3,'#ffd98a');r.addColorStop(1,'rgba(255,160,60,0)');g.fillStyle=r;g.fillRect(0,0,128,128);return new T.CanvasTexture(c);})();
 const dustTexture=(()=>{const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),r=g.createRadialGradient(48,48,0,48,48,48);r.addColorStop(0,'rgba(226,205,160,.8)');r.addColorStop(1,'rgba(226,205,160,0)');g.fillStyle=r;g.fillRect(0,0,96,96);return new T.CanvasTexture(c);})();
 function burst(texture,x,y,z,from,to,seconds,opacity=1){const s=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthTest:false,toneMapped:false,opacity}));s.renderOrder=40;s.position.set(x,y,z);C.scene.add(s);tween(seconds,k=>{const v=from+(to-from)*k;s.scale.set(v,v,1);s.material.opacity=opacity*(1-k);if(k>=1)C.scene.remove(s);});}
 const layer=$('labels');
 function float(text,x,y,z,kind){const e=document.createElement('b');e.className='float '+kind;e.textContent=text;layer.append(e);const p=new T.Vector3(x,y,z);tween(1.5,k=>{p.y=y+k*1.3;project(e,p);e.style.opacity=k>.7?(1-k)/.3:1;if(k>=1)e.remove();});}
 function project(e,p){const v=p.clone().project(C.camera);e.style.transform=`translate(-50%,-50%) translate(${(v.x+1)/2*innerWidth}px,${(1-v.y)/2*innerHeight}px)`;e.style.display=v.z>1?'none':'';}
 function flash(sprite){const m=sprite.material;m.color.set(0xff6a4d);tween(.32,k=>{m.color.setRGB(1,.42+.58*k,.3+.7*k);if(k>=1)m.color.set(0xffffff);});}

 // ---- Interface ----
 function hud(){$('apples').innerHTML='<i></i>'.repeat(Math.max(0,hero.hp))+'<i class="off"></i>'.repeat(6-Math.max(0,hero.hp));$('actions').innerHTML='<i></i>'.repeat(hero.ap)+'<i class="off"></i>'.repeat(2-hero.ap);$('troop').textContent=squad.hp>0?squad.hp:'0';}
 function banner(text){$('banner').textContent=text;$('banner').classList.remove('show');void $('banner').offsetWidth;$('banner').classList.add('show');}
 let busy=true;
 function setBusy(v){busy=v;$('end').disabled=v;if(v)clearTargets();else targets();}

 // ---- Alvos clicáveis no terreno ----
 let spots=[];
 function clearTargets(){for(const s of spots){C.scene.remove(s.ring);C.scene.remove(s.hit);s.tag.remove();}spots=[];}
 function spot(x,y,z,color,text,kind,run,size=1.15){
  const ring=new T.Mesh(new T.RingGeometry(size*.82,size,48),new T.MeshBasicMaterial({color,transparent:true,opacity:.95,depthTest:false,side:T.DoubleSide,toneMapped:false}));ring.rotation.x=-Math.PI/2;ring.position.set(x,y+.08,z);ring.renderOrder=14;C.scene.add(ring);
  const hit=new T.Mesh(new T.CircleGeometry(size*1.25,20),new T.MeshBasicMaterial({transparent:true,opacity:0,depthTest:false}));hit.rotation.x=-Math.PI/2;hit.position.copy(ring.position);C.scene.add(hit);
  const tag=document.createElement('span');tag.className='tag '+kind;tag.textContent=text;layer.append(tag);
  spots.push({ring,hit,tag,run,at:new T.Vector3(x,y+1.25,z)});
 }
 function targets(){
  clearTargets();if(hero.ap<=0||hero.hp<=0||squad.hp<=0)return;
  if(squad.zone===hero.zone){spot(squad.x,ground(squad.x,squad.z),squad.z,0xff7a5c,'Atacar · 2','foe',attack,1.7);}
  for(const n of links(hero.zone)){const p=point(n);spot(p.x,p.y,p.z,0xe4bd77,n,'move',()=>walk(n));}
 }
 const ray=new T.Raycaster();let press=null;
 cvEl.addEventListener('pointerdown',e=>{press=[e.clientX,e.clientY];});
 cvEl.addEventListener('pointerup',e=>{if(!press||busy||Math.hypot(e.clientX-press[0],e.clientY-press[1])>=6)return;ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),C.camera);const got=ray.intersectObjects(spots.map(s=>s.hit))[0];if(got)spots.find(s=>s.hit===got.object).run();});

 // ---- Ações ----
 function offset(from,to,by){const dx=to.x-from.x,dz=to.z-from.z,l=Math.hypot(dx,dz)||1;return {x:from.x+dx/l*by,z:from.z+dz/l*by};}
 async function stride(u,to,speed,drawn){const sx=u.x,sz=u.z,dist=Math.hypot(to.x-sx,to.z-sz),time=Math.max(.5,dist/speed);await tween(time,k=>{const x=sx+(to.x-sx)*k,z=sz+(to.z-sz)*k,w=k*time*7;drawn(x,z,Math.abs(Math.sin(w))*.16,Math.sin(w)*.08,w);});}
 async function walk(zone){if(busy)return;setBusy(true);const to=point(zone);face(heroArt,to.x<hero.x);await stride(hero,to,4.2,(x,z,l,t)=>{place(hero,x,z,l,t);focus(x,z,15,.92,4);});place(hero,to.x,to.z);hero.zone=zone;hero.ap--;hud();setBusy(false);}
 async function attack(){if(busy)return;setBusy(true);focus((hero.x+squad.x)/2,(hero.z+squad.z)/2,10.5,1.05,3);const home={x:hero.x,z:hero.z},at=offset(home,squad,1.1);face(heroArt,squad.x<hero.x);await tween(.16,k=>place(hero,home.x+(at.x-home.x)*ease(k),home.z+(at.z-home.z)*ease(k),.25*Math.sin(k*Math.PI),.18*k));
  const y=ground(squad.x,squad.z)+.8;burst(sparkTexture,squad.x,y,squad.z,.6,3.2,.32);squad.men.forEach(m=>flash(m.s));float('−2',squad.x,y+.8,squad.z,'hurt');squad.hp-=2;hud();
  await tween(.3,k=>place(hero,at.x+(home.x-at.x)*ease(k),at.z+(home.z-at.z)*ease(k)));spawnMen();hero.ap--;hud();await wait(.35);if(squad.hp<=0)return finish(true);focus(hero.x,hero.z,15,.92);setBusy(false);}

 function nextZone(from,goal){const seen=new Map([[from,null]]),queue=[from];while(queue.length){const z=queue.shift();if(z===goal){let c=z;while(seen.get(c)&&seen.get(c)!==from)c=seen.get(c);return c;}for(const n of links(z))if(!seen.has(n)){seen.set(n,z);queue.push(n);}}return from;}
 async function march(zone){const to=point(zone),sx=squad.x,sz=squad.z,dist=Math.hypot(to.x-sx,to.z-sz),time=Math.max(.9,dist/2.8);face(troopArt,to.x>sx);let puff=0;
  await tween(time,(k,dt)=>{const x=sx+(to.x-sx)*k,z=sz+(to.z-sz)*k;squad.x=x;squad.z=z;focus(x,z,13.5,.95,4);squad.men.forEach(m=>{const w=k*time*8+m.phase;placeMan(m,x,z,Math.abs(Math.sin(w))*.13,Math.sin(w)*.09);});puff+=dt;if(puff>.16){puff=0;const m=squad.men[Math.floor(Math.random()*squad.men.length)];burst(dustTexture,m.x,m.y+.12,m.z,.3,1.05,.6,.8);}});
  squad.x=to.x;squad.z=to.z;squad.men.forEach(m=>placeMan(m,to.x,to.z));squad.zone=zone;}
 async function strike(){focus((hero.x+squad.x)/2,(hero.z+squad.z)/2,10.5,1.05,3);await wait(.4);const homes=squad.men.map(m=>({x:m.x,z:m.z}));face(troopArt,hero.x>squad.x);
  await tween(.2,k=>squad.men.forEach((m,i)=>{const a=offset(homes[i],hero,.75);place(m,homes[i].x+(a.x-homes[i].x)*ease(k),homes[i].z+(a.z-homes[i].z)*ease(k),.2*Math.sin(k*Math.PI),.14*k);}));
  const y=ground(hero.x,hero.z)+1;burst(sparkTexture,hero.x,y,hero.z,.6,2.8,.3);flash(hero.s);float('−2',hero.x,y+1.2,hero.z,'hurt');hero.hp-=2;hud();
  await tween(.28,k=>squad.men.forEach((m,i)=>{const a=offset(homes[i],hero,.75);place(m,a.x+(homes[i].x-a.x)*ease(k),a.z+(homes[i].z-a.z)*ease(k));}));
  if(hero.hp<=0)return false;
  await wait(.25);const home={x:hero.x,z:hero.z},at=offset(home,squad,.8);await tween(.14,k=>place(hero,home.x+(at.x-home.x)*ease(k),home.z+(at.z-home.z)*ease(k),.18*Math.sin(k*Math.PI),.14*k));
  const sy=ground(squad.x,squad.z)+.7;burst(sparkTexture,squad.x,sy,squad.z,.4,2,.26);squad.men.forEach(m=>flash(m.s));float('Rebote −1',squad.x,sy+.9,squad.z,'rebound');squad.hp-=1;hud();
  await tween(.24,k=>place(hero,at.x+(home.x-at.x)*ease(k),at.z+(home.z-at.z)*ease(k)));spawnMen();await wait(.5);return squad.hp>0;}
 async function troyTurn(){if(busy)return;setBusy(true);banner('Troia age');await wait(.9);focus(squad.x,squad.z,13.5,.95);await wait(.8);let goOn=true;
  if(squad.zone===hero.zone)goOn=await strike();
  else{await march(nextZone(squad.zone,hero.zone));if(squad.zone===hero.zone)goOn=await strike();}
  if(!goOn||hero.hp<=0||squad.hp<=0)return finish(squad.hp<=0);
  hero.ap=2;hud();focus(hero.x,hero.z,15,.92);banner('Sua vez');await wait(.7);setBusy(false);}
 function finish(won){clearTargets();$('end').disabled=true;focus(hero.x,hero.z,11,1.05,2);$('result-title').textContent=won?'Os batedores caíram':'Ájax caiu';$('result').hidden=false;}

 $('end').addEventListener('click',troyTurn);
 $('again').addEventListener('click',()=>location.reload());

 C.aoAtualizar((time,dt)=>{for(const f of [...ticks])f(dt);moveCamera(dt);spots.forEach((s,i)=>{const v=1+.08*Math.sin(time*4+i);s.ring.scale.set(v,v,1);project(s.tag,s.at);});});

 // Abertura: o portão se abre e os batedores aparecem; depois a câmera vai até o herói.
 (async()=>{hud();focus(gate.x,gate.z,14,.98,3);await wait(.9);banner('As portas de Troia se abrem');C.portasCeias.abrir();await wait(2.1);focus(hero.x,hero.z,15,.92,2.2);await wait(1.5);banner('Sua vez');setBusy(false);})();

 window.Proto={hero,squad,walk,attack,troyTurn,targets:()=>spots.map(s=>s.tag.textContent),isBusy:()=>busy};
})();
