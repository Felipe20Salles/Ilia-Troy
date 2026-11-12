'use strict';
// Teste descartável: o Ájax montado em peças e movido por esqueleto. Tudo em pixels da folha original.
(function(){
 const NAMES=['cabeca','tronco','saiote','capa','braco','antebraco','espada','escudo','braco-esq','coxa','canela'];
 const img={};
 const loads=NAMES.map(n=>new Promise(ok=>{const i=new Image();i.onload=ok;i.src='pecas/'+n+'.webp';img[n]=i;}));
 const extra={bg:'../../cooperativo/assets/digital/combate.webp',ref:'../../cooperativo/assets/digital/ajax-parado.webp'};
 Object.keys(extra).forEach(k=>{const i=new Image();loads.push(new Promise(ok=>{i.onload=ok;}));i.src=extra[k];img[k]=i;});

 // Membros: a = junta de cima, b = junta de baixo, dentro da imagem da peça.
 const LIMB={
  braco:{a:[142,57],b:[52,287]},
  antebraco:{a:[53,41],b:[91,211]},
  'braco-esq':{a:[56,50],b:[156,303]},
  coxa:{a:[82,52],b:[92,325]},
  canela:{a:[84,42],b:[69,321]},
 };
 for(const k in LIMB){const l=LIMB[k];const dx=l.b[0]-l.a[0],dy=l.b[1]-l.a[1];l.len=Math.hypot(dx,dy);l.rest=Math.atan2(dx,dy);}
 const R=Math.PI/180;
 const BODY={waist:[128,238],neck:[125,34],sh1:[34,72],sh2:[214,72]};
 const canvas=document.getElementById('c'),g=canvas.getContext('2d');

 // ---- Poses ----
 const REST={x:0,y:0,lean:0,head:0,sh1:16,el1:-30,sw:-22,sh2:-34,th1:9,kn1:3,th2:-11,kn2:5,cape:0};
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const smooth=k=>k*k*(3-2*k);
 function keys(list,t){ // [[tempo, pose parcial], ...]: interpola entre as chaves
  let i=1;while(i<list.length-1&&t>list[i][0])i++;
  const [t0,p0]=list[i-1],[t1,p1]=list[i],k=smooth(clamp((t-t0)/(t1-t0||1),0,1)),o={...REST};
  for(const n in REST){const a=n in p0?p0[n]:REST[n],b=n in p1?p1[n]:REST[n];o[n]=a+(b-a)*k;}
  return o;
 }
 const ATTACK=[
  [0,{}],
  [.22,{x:-34,y:6,lean:-9,sh1:52,el1:-80,sw:-130,th1:16,th2:-4,kn2:16,sh2:-18,head:-3,cape:.5}],
  [.34,{x:40,y:2,lean:9,sh1:-132,el1:-18,sw:-70,th1:20,kn1:12,th2:-22,kn2:12,sh2:-14,head:4,cape:-.9}],
  [.44,{x:92,y:6,lean:12,sh1:-74,el1:-16,sw:-62,th1:26,kn1:16,th2:-26,kn2:20,sh2:-6,head:5,cape:-1}],
  [.6,{x:88,y:6,lean:11,sh1:-68,el1:-20,sw:-62,th1:25,kn1:14,th2:-25,kn2:18,sh2:-8,head:5,cape:-.5}],
  [1,{}],
 ];
 const TALK=[
  [0,{}],
  [.25,{sh1:-34,el1:-82,sw:-30,head:-5,lean:-2}],
  [.5,{sh1:-44,el1:-64,sw:-30,head:3,lean:2}],
  [.75,{sh1:-30,el1:-88,sw:-30,head:-3,lean:0}],
  [1,{}],
 ];
 const ANIM={
  parado:{len:3.2,loop:true,pose(t){const s=Math.sin(t*2*Math.PI);return {...REST,y:s*3,lean:s*.8,head:Math.sin(t*2*Math.PI+1)*1.2,sh1:REST.sh1+s*1.5,sh2:REST.sh2-s*1.2,cape:s*.25};}},
  andar:{len:.95,loop:true,pose(t){const a=t*2*Math.PI,s=Math.sin(a),c=Math.cos(a);return {...REST,y:Math.abs(c)*-9+4,lean:5,head:-2+s*1,sh1:12-s*16,el1:-30-Math.max(0,s)*14,sw:-22,sh2:-34+s*4,th1:s*25-3,kn1:8+Math.max(0,-c)*34,th2:-s*25-3,kn2:8+Math.max(0,c)*34,cape:.45+s*.25};}},
  atacar:{len:1.05,loop:false,pose:t=>keys(ATTACK,t)},
  falar:{len:1.7,loop:true,pose:t=>keys(TALK,t)},
 };

 // ---- Desenho: calcula as matrizes e pinta na ordem das camadas ----
 function capa(m,p,time){
  const im=img.capa,W=im.width,H=im.height,SX=1.28,SY=2.75,strips=70;
  g.save();g.setTransform(m);g.translate(-224*SX,-39*SY);
  for(let i=0;i<strips;i++){const k=i/strips,sy=H*k,sh=H/strips+1,push=(k*k)*(-70-90*p.cape)+Math.sin(time*2.2+k*5)*k*9;
   g.drawImage(im,0,sy,W,sh,push,sy*SY,W*SX,sh*SY);}
  g.restore();
 }
 function limb(M,name,ang,S){
  const l=LIMB[name],m=DOMMatrix.fromMatrix(M).rotate(ang);
  const draw=DOMMatrix.fromMatrix(m).scale(S,S).rotate(l.rest/R).translate(-l.a[0],-l.a[1]);
  return {draw,name,end:DOMMatrix.fromMatrix(m).translate(0,l.len*S).rotate(-ang)};
 }
 const put=(M,name)=>{g.setTransform(M);g.drawImage(img[name],0,0);};
 function figure(baseX,baseY,scale,p,time,dpr){
  const LEG=1.05,L1=LIMB.coxa.len*LEG,L2=LIMB.canela.len*LEG,reach=(th,kn)=>Math.cos(th*R)*L1+Math.cos((th+kn)*R)*L2;
  const hipY=-Math.max(reach(p.th1,p.kn1),reach(p.th2,p.kn2)*.97)-34; // o pé mais baixo sempre toca o chão
  const root=new DOMMatrix().scale(dpr,dpr).translate(baseX,baseY).scale(scale,scale).translate(p.x,p.y+hipY);
  const waist=DOMMatrix.fromMatrix(root).translate(0,-30).rotate(p.lean);
  const T=1.12,torso=DOMMatrix.fromMatrix(waist).scale(T,T).translate(-BODY.waist[0],-BODY.waist[1]);
  const at=(M,[x,y])=>DOMMatrix.fromMatrix(M).translate(x,y);
  const head=at(torso,BODY.neck).rotate(p.head).scale(1.08,1.08).translate(-214,-312);
  const skirt=DOMMatrix.fromMatrix(root).translate(0,-56).rotate(p.lean*.35).scale(.98,.98).translate(-156,-22);
  const capeAt=at(torso,[125,30]);
  const sh1=at(torso,BODY.sh1),sh2=at(torso,BODY.sh2);
  const hipA=at(root,[-44,0]),hipB=at(root,[46,0]);
  const th1=limb(hipA,'coxa',p.th1,LEG),sh_1=limb(th1.end,'canela',p.kn1+p.th1,LEG);
  const th2=limb(hipB,'coxa',p.th2,LEG*.97),sh_2=limb(th2.end,'canela',p.kn2+p.th2,LEG*.97);
  const a1=limb(sh1,'braco',p.sh1,.88),f1=limb(a1.end,'antebraco',p.sh1+p.el1,.92);
  const sword=DOMMatrix.fromMatrix(f1.end).rotate(p.sh1+p.el1+p.sw).translate(0,40).scale(1.05,1.05).translate(-67,-76);
  const a2=limb(sh2,'braco-esq',p.sh2,.88);
  const shield=DOMMatrix.fromMatrix(a2.end).translate(70,-40).scale(.82,1.5).translate(-186,-202);

  capa(capeAt,p,time);
  g.setTransform(th2.draw);g.filter='brightness(.72)';g.drawImage(img.coxa,0,0);g.setTransform(sh_2.draw);g.drawImage(img.canela,0,0);g.filter='none';
  put(th1.draw,'coxa');put(sh_1.draw,'canela');
  put(skirt,'saiote');
  put(a2.draw,'braco-esq');
  put(head,'cabeca');put(torso,'tronco');
  put(shield,'escudo');
  put(sword,'espada');
  put(a1.draw,'braco');put(f1.draw,'antebraco');
  g.setTransform(1,0,0,1,0,0);
 }

 // ---- Laço ----
 let anim='parado',t0=performance.now(),frozen=null;
 const buttons=[...document.querySelectorAll('#bar button')];
 function play(a){anim=a;t0=performance.now();frozen=null;buttons.forEach(b=>b.classList.toggle('on',b.dataset.a===a));}
 buttons.forEach(b=>b.addEventListener('click',()=>play(b.dataset.a)));
 function render(now){
  const dpr=Math.min(devicePixelRatio||1,2),W=innerWidth,H=innerHeight;
  if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);}
  g.setTransform(dpr,0,0,dpr,0,0);
  const bg=img.bg,cover=Math.max(W/bg.width,H/bg.height);g.drawImage(bg,(W-bg.width*cover)/2,(H-bg.height*cover)/2,bg.width*cover,bg.height*cover);
  const A=ANIM[anim],time=(now-t0)/1000;let k=time/A.len;
  if(frozen!==null)k=frozen;else if(A.loop)k%=1;else if(k>=1){play('parado');k=0;}
  const u=H/800;
  figure(W*.3,H*.86,u*.37,A.pose(k),time,dpr);
  const ref=img.ref,s=u*.52;g.setTransform(dpr,0,0,dpr,0,0);g.drawImage(ref,W*.72-ref.width*s/2,H*.86-ref.height*s,ref.width*s,ref.height*s);
  requestAnimationFrame(render);
 }
 window.Boneco={ready:false,freeze:(a,k)=>{anim=a;frozen=k;},play};
 Promise.all(loads).then(()=>{window.Boneco.ready=true;requestAnimationFrame(render);});
})();
