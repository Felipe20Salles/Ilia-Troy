'use strict';
// Protótipo descartável do 100% digital sobre a arte pintada: névoa no lugar das peças, câmera seguindo a ação.
(function(){
 const G=window.TroyRecon,T=window.TroyTerritory,$=id=>document.getElementById(id);
 const world=$('world'),actors=$('actors'),stage=$('stage'),TILT=30;
 const at=z=>({x:T[z].x*15.36,y:T[z].y*10.24});
 const links=z=>G.ZONES[z].links.filter(n=>T[n]);

 // ---- Tempo ----
 const ticks=new Set();
 const tween=(s,fn)=>new Promise(done=>{let t=0;const f=dt=>{t+=dt;const k=Math.min(1,t/s);fn(k,dt);if(k>=1){ticks.delete(f);done();}};ticks.add(f);});
 const wait=s=>tween(s,()=>{});
 const ease=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
 let last=0;
 function frame(now){const dt=Math.min((now-last)/1000||0,.05);last=now;for(const f of [...ticks])f(dt);moveCamera(dt);requestAnimationFrame(frame);}
 requestAnimationFrame(frame);

 // ---- Câmera ----
 const view={x:760,y:430,s:.72};let goal=null;
 function paint(){const w=innerWidth,h=innerHeight;world.style.transform=`translate(${w/2}px,${h*.54}px) scale(${view.s}) rotateX(${TILT}deg) translate(${-view.x}px,${-view.y}px)`;}
 function focus(x,y,s=1.5,speed=2.6){goal={x,y,s,speed};}
 function moveCamera(dt){if(!goal)return;const k=Math.min(1,dt*goal.speed);view.x+=(goal.x-view.x)*k;view.y+=(goal.y-view.y)*k;view.s+=(goal.s-view.s)*k;paint();if(Math.abs(goal.x-view.x)+Math.abs(goal.y-view.y)<.3&&Math.abs(goal.s-view.s)<.002)goal=null;}
 addEventListener('resize',paint);paint();
 let drag=null;
 stage.addEventListener('pointerdown',e=>{if(e.target.closest('.spot'))return;drag=[e.clientX,e.clientY];goal=null;});
 addEventListener('pointermove',e=>{if(!drag)return;view.x-=(e.clientX-drag[0])/view.s;view.y-=(e.clientY-drag[1])/view.s/.87;drag=[e.clientX,e.clientY];paint();});
 addEventListener('pointerup',()=>{drag=null;});
 stage.addEventListener('wheel',e=>{e.preventDefault();goal=null;view.s=Math.min(2.1,Math.max(.55,view.s*Math.exp(-e.deltaY*.001)));paint();},{passive:false});

 // ---- Névoa ----
 const fog=$('fog'),f=fog.getContext('2d');
 (function clouds(){f.fillStyle='#1b252c';f.fillRect(0,0,768,512);let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;for(let i=0;i<420;i++){const x=rnd()*768,y=rnd()*512,r=18+rnd()*70,g=f.createRadialGradient(x,y,0,x,y,r),light=rnd()>.5;g.addColorStop(0,light?'rgba(120,140,150,.16)':'rgba(6,12,16,.2)');g.addColorStop(1,'rgba(0,0,0,0)');f.fillStyle=g;f.fillRect(x-r,y-r,r*2,r*2);}})();
 function poly(z){const pts=T[z].polygon.split(' ').map(p=>p.split(',').map(Number));f.beginPath();pts.forEach(([x,y],i)=>{const X=x/100*768,Y=y/100*512;i?f.lineTo(X,Y):f.moveTo(X,Y);});f.closePath();}
 function clearZone(z,alpha){f.save();f.globalCompositeOperation='destination-out';f.filter='blur(11px)';f.globalAlpha=alpha;f.fillStyle='#000';f.strokeStyle='#000';f.lineWidth=20;f.lineJoin='round';poly(z);f.fill();f.stroke();f.restore();}
 function clearCircle(x,y,r,alpha){f.save();f.globalCompositeOperation='destination-out';const X=x/2,Y=y/2,g=f.createRadialGradient(X,Y,r*.2,X,Y,r);g.addColorStop(0,`rgba(0,0,0,${alpha})`);g.addColorStop(1,'rgba(0,0,0,0)');f.fillStyle=g;f.fillRect(X-r,Y-r,r*2,r*2);f.restore();}
 const known=new Set();
 function reveal(zone,instant){if(known.has(zone))return;known.add(zone);if(instant){clearZone(zone,1);return;}let done=0;tween(1.2,k=>{const steps=Math.floor(k*14);while(done<steps){clearZone(zone,.22);done++;}});}

 // ---- Peças ----
 function unit(cls,src,w,h){const s=document.createElement('div');s.className='shadow';s.style.width=w*.82+'px';s.style.height=w*.34+'px';s.style.marginLeft=-w*.41+'px';s.style.marginTop=-w*.17+'px';const u=document.createElement('img');u.className='unit '+cls;u.src=src;u.alt='';u.style.width=w+'px';u.style.height=h+'px';actors.append(s,u);return {el:u,shadow:s,w,h,x:0,y:0,flip:1};}
 function draw(u,x,y,lift=0,tilt=0){u.x=x;u.y=y;const z=Math.round(y);u.el.style.zIndex=z+2;u.shadow.style.zIndex=z;u.shadow.style.transform=`translate(${x}px,${y}px)`;u.el.style.transform=`translate(${x-u.w/2}px,${y-u.h}px) rotateX(${-TILT}deg) translateY(${-lift}px) rotate(${tilt}deg) scaleX(${u.flip})`;}
 function removeUnit(u){u.el.remove();u.shadow.remove();}
 const start=at('A2'),gate=at('M1');
 const hero={...unit('hero','assets/prototipo/ajax-mini.webp',90,116),zone:'A2',hp:6,ap:2};draw(hero,start.x,start.y);
 const squad={zone:'M1',hp:4,x:gate.x,y:gate.y+18,men:[]};
 const SLOTS=[[-25,-18],[25,-18],[-25,10],[25,10],[-25,38],[25,38]];
 function spawn(){const want=Math.max(1,Math.ceil(squad.hp/4*6));while(squad.men.length>want)removeUnit(squad.men.pop());while(squad.men.length<want){const i=squad.men.length,m=unit('troop','assets/tropas/explorador.webp',50,57);m.ox=SLOTS[i][0];m.oy=SLOTS[i][1];m.phase=i*.7;squad.men.push(m);draw(m,squad.x+m.ox,squad.y+m.oy);}}
 spawn();

 // ---- Efeitos ----
 function fx(cls,x,y,ms){const e=document.createElement('div');e.className=cls;e.style.left=x+'px';e.style.top=y+'px';e.style.zIndex=Math.round(y)+6;actors.append(e);setTimeout(()=>e.remove(),ms);}
 function float(text,x,y,kind){const e=document.createElement('b');e.className='float '+kind;e.textContent=text;e.style.zIndex=9999;actors.append(e);tween(1.5,k=>{e.style.transform=`translate(${x}px,${y-k*90}px) translate(-50%,-50%) rotateX(${-TILT}deg)`;e.style.opacity=k>.7?(1-k)/.3:1;if(k>=1)e.remove();});}
 function flash(u){u.el.style.filter='brightness(2.2) sepia(1) hue-rotate(-30deg) saturate(4)';setTimeout(()=>{u.el.style.filter='';},190);}
 function ambient(){const smoke=(z,dx,dy)=>{const p=at(z);for(let i=0;i<4;i++){const e=document.createElement('div');e.className='smoke';e.style.left=p.x+dx+'px';e.style.top=p.y+dy+'px';e.style.zIndex=4;e.style.animationDelay=-i*1.5+'s';actors.append(e);}};smoke('M1',-160,-120);smoke('M1',120,-140);smoke('A1',10,-30);const fire=at('A1');const e=document.createElement('div');e.className='fire';e.style.left=fire.x+10+'px';e.style.top=fire.y-22+'px';e.style.zIndex=4;actors.append(e);for(let i=0;i<3;i++){const b=document.createElement('div');b.className='bird';b.textContent='ᵥ';b.style.setProperty('--y',170+i*46+'px');b.style.animationDelay=-i*7+'s';b.style.zIndex=9000;actors.append(b);}}
 ambient();

 // ---- Interface ----
 function hud(){$('apples').replaceChildren(...Array.from({length:6},(_,i)=>{const p=document.createElement('i');if(i>=hero.hp)p.className='off';return p;}));$('actions').replaceChildren(...Array.from({length:2},(_,i)=>{const p=document.createElement('i');if(i>=hero.ap)p.className='off';return p;}));$('troop').textContent=Math.max(0,squad.hp);}
 function banner(t){const b=$('banner');b.textContent=t;b.classList.remove('show');void b.offsetWidth;b.classList.add('show');}
 let busy=true,spots=[];
 function setBusy(v){busy=v;$('end').disabled=v;clearSpots();if(!v)targets();}
 function clearSpots(){spots.forEach(s=>s.remove());spots=[];}
 function spot(x,y,kind,text,run){const b=document.createElement('button');b.type='button';b.className='spot '+kind;b.style.left=x+'px';b.style.top=y+'px';b.style.zIndex=9500;const s=document.createElement('span');s.textContent=text;b.append(s);b.addEventListener('click',run);actors.append(b);spots.push(b);}
 function targets(){if(hero.ap<=0||hero.hp<=0||squad.hp<=0)return;if(squad.zone===hero.zone)spot(squad.x,squad.y+12,'foe','Atacar · 2',attack);for(const n of links(hero.zone)){const p=at(n);spot(p.x,p.y,'move',n,()=>walk(n));}}

 // ---- Ações ----
 const off=(a,b,by)=>{const dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;return {x:a.x+dx/l*by,y:a.y+dy/l*by};};
 function setFlip(u,right){u.flip=right?1:-1;}
 async function walk(zone){if(busy)return;setBusy(true);const to=at(zone),sx=hero.x,sy=hero.y,time=Math.max(.6,Math.hypot(to.x-sx,to.y-sy)/250);setFlip(hero,to.x>=sx);reveal(zone);
  await tween(time,k=>{const x=sx+(to.x-sx)*k,y=sy+(to.y-sy)*k,w=k*time*11;draw(hero,x,y,Math.abs(Math.sin(w))*11,Math.sin(w)*4.5);focus(x,y,1.5,4);});
  draw(hero,to.x,to.y);hero.zone=zone;hero.ap--;hud();setBusy(false);}
 async function attack(){if(busy)return;setBusy(true);focus((hero.x+squad.x)/2,(hero.y+squad.y)/2-30,1.95,3);await wait(.35);const home={x:hero.x,y:hero.y},a=off(home,squad,70);setFlip(hero,squad.x>=hero.x);
  await tween(.16,k=>draw(hero,home.x+(a.x-home.x)*ease(k),home.y+(a.y-home.y)*ease(k),18*Math.sin(k*Math.PI),12*k));
  fx('spark',squad.x,squad.y-40,380);squad.men.forEach(flash);float('−2',squad.x,squad.y-100,'hurt');squad.hp-=2;hud();
  await tween(.3,k=>draw(hero,a.x+(home.x-a.x)*ease(k),a.y+(home.y-a.y)*ease(k)));spawn();hero.ap--;hud();await wait(.4);if(squad.hp<=0)return finish(true);focus(hero.x,hero.y,1.5);setBusy(false);}
 function next(from,goal){const seen=new Map([[from,null]]),q=[from];while(q.length){const z=q.shift();if(z===goal){let c=z;while(seen.get(c)&&seen.get(c)!==from)c=seen.get(c);return c;}for(const n of links(z))if(!seen.has(n)){seen.set(n,z);q.push(n);}}return from;}
 async function march(zone){const to=at(zone),sx=squad.x,sy=squad.y,tx=to.x,ty=to.y+18,time=Math.max(1,Math.hypot(tx-sx,ty-sy)/170);const right=tx>=sx;squad.men.forEach(m=>{m.flip=right?-1:1;});let puff=0,trail=0;
  await tween(time,(k,dt)=>{const x=sx+(tx-sx)*k,y=sy+(ty-sy)*k;squad.x=x;squad.y=y;focus(x,y,1.6,4);squad.men.forEach(m=>{const w=k*time*11+m.phase;draw(m,x+m.ox,y+m.oy,Math.abs(Math.sin(w))*7,Math.sin(w)*5);});puff+=dt;trail+=dt;if(puff>.13){puff=0;const m=squad.men[Math.floor(Math.random()*squad.men.length)];fx('dust',m.x,m.y-4,760);}if(trail>.09){trail=0;clearCircle(x,y,50,.3);}});
  squad.men.forEach(m=>draw(m,tx+m.ox,ty+m.oy));squad.zone=zone;}
 async function strike(){focus((hero.x+squad.x)/2,(hero.y+squad.y)/2-30,1.95,3);await wait(.45);const homes=squad.men.map(m=>({x:m.x,y:m.y}));squad.men.forEach(m=>{m.flip=hero.x>=squad.x?-1:1;});
  await tween(.2,k=>squad.men.forEach((m,i)=>{const a=off(homes[i],hero,44);draw(m,homes[i].x+(a.x-homes[i].x)*ease(k),homes[i].y+(a.y-homes[i].y)*ease(k),14*Math.sin(k*Math.PI),10*k);}));
  fx('spark',hero.x,hero.y-70,380);flash(hero);float('−2',hero.x,hero.y-170,'hurt');hero.hp-=2;hud();
  await tween(.28,k=>squad.men.forEach((m,i)=>{const a=off(homes[i],hero,44);draw(m,a.x+(homes[i].x-a.x)*ease(k),a.y+(homes[i].y-a.y)*ease(k));}));
  if(hero.hp<=0)return false;
  await wait(.25);const home={x:hero.x,y:hero.y},a=off(home,squad,56);setFlip(hero,squad.x>=hero.x);await tween(.14,k=>draw(hero,home.x+(a.x-home.x)*ease(k),home.y+(a.y-home.y)*ease(k),14*Math.sin(k*Math.PI),10*k));
  fx('spark',squad.x,squad.y-30,300);squad.men.forEach(flash);float('Rebote −1',squad.x,squad.y-110,'rebound');squad.hp-=1;hud();
  await tween(.24,k=>draw(hero,a.x+(home.x-a.x)*ease(k),a.y+(home.y-a.y)*ease(k)));spawn();await wait(.5);return squad.hp>0;}
 async function troy(){if(busy)return;setBusy(true);banner('Troia age');await wait(.9);focus(squad.x,squad.y,1.6);await wait(.8);let on=true;if(squad.zone===hero.zone)on=await strike();else{await march(next(squad.zone,hero.zone));if(squad.zone===hero.zone)on=await strike();}if(!on||hero.hp<=0||squad.hp<=0)return finish(squad.hp<=0);hero.ap=2;hud();await wait(1);focus(hero.x,hero.y,1.5);banner('Sua vez');await wait(.7);setBusy(false);}
 function finish(won){clearSpots();$('end').disabled=true;focus(hero.x,hero.y,1.8,2);$('result-title').textContent=won?'Os batedores caíram':'Ájax caiu';$('result').hidden=false;}
 $('end').addEventListener('click',troy);$('again').addEventListener('click',()=>location.reload());

 // Abertura: mostra o território inteiro sob névoa, vai até Troia, e então desce até o herói.
 ['N1','N2','A1','A2'].forEach(z=>reveal(z,true));clearCircle(squad.x,squad.y,70,1);hud();
 (async()=>{await wait(1.1);banner('Troia sabe que vocês chegaram');focus(gate.x,gate.y,1.25,1.6);await wait(2.6);focus(hero.x,hero.y,1.5,1.7);await wait(2);banner('Sua vez');setBusy(false);})();

 window.Proto={hero,squad,walk,attack,troy,targets:()=>spots.map(s=>s.textContent),isBusy:()=>busy};
})();
