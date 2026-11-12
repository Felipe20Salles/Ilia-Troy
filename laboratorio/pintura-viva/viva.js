'use strict';
// Teste: uma malha fina sobre a pintura inteira. Cada região puxa os pontos da malha; nada é recortado.
// Coordenadas em pixels de Parado.png (1024 x 1536).
(function(){
 const W=1024,H=1536,STEP=5;
 const SHOULDER=[345,470],ELBOW=[262,628],NECK=[530,362],SHIELD=[690,470];
 const POLY={
  head:[[420,118],[622,108],[645,300],[604,352],[590,376],[482,376],[470,345],[412,322]],
  crest:[[225,135],[320,40],[470,0],[655,30],[648,125],[560,130],[470,200],[440,232],[335,292],[240,252]],
  cape:[[252,478],[225,470],[120,690],[40,1090],[18,1210],[120,1425],[292,1312],[272,1185],[300,1062],[240,890],[185,835],[186,795],[215,785],[215,640]],
  arm:[[330,412],[412,425],[414,520],[356,592],[320,625],[318,790],[335,860],[342,892],[276,934],[240,888],[183,838],[184,793],[213,783],[213,640],[238,520],[268,448]],
  fore:[[320,625],[318,790],[335,860],[342,892],[276,934],[240,888],[183,838],[184,793],[213,783],[213,640]],
  shield:[[760,398],[832,438],[902,520],[962,640],[988,800],[978,950],[932,1062],[860,1118],[780,1092],[700,1002],[648,880],[626,740],[638,600],[668,490],[715,424]],
 };
 // Contorno da lâmina, traçado sobre a pintura ampliada.
 const BLADE=[[313,868],[400,974],[421,1002],[484,1097],[529,1174],[473,1138],[410,1074],[340,989],[275,908]];
 const canvas=document.getElementById('c');
 const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:true,depth:true});
 if(!gl){document.getElementById('t1').textContent='Este navegador não abre WebGL 2';return;}

 // ---- Pesos: quanto cada ponto da malha obedece a cada região ----
 const smooth=(a,b,v)=>{const k=Math.max(0,Math.min(1,(v-a)/(b-a)));return k*k*(3-2*k);};
 function maskOf(points){
  const c=document.createElement('canvas');c.width=W/2;c.height=H/2;const g=c.getContext('2d',{willReadFrequently:true});
  g.fillStyle='#fff';g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x/2,y/2):g.moveTo(x/2,y/2));g.closePath();g.fill();
  const a=g.getImageData(0,0,W/2,H/2).data;
  return (x,y)=>{let sum=0,n=0;for(let v=-2;v<=2;v++)for(let u=-2;u<=2;u++){const X=Math.round(x/2)+u,Y=Math.round(y/2)+v;if(X>=0&&Y>=0&&X<W/2&&Y<H/2){sum+=a[4*(Y*(W/2)+X)+3];}n++;}return sum/n/255;};
 }
 const M={};for(const k in POLY)M[k]=maskOf(POLY[k]);
 const dist=(x,y,[a,b])=>Math.hypot(x-a,y-b);
 const cols=Math.floor(W/STEP)+1,rows=Math.floor(H/STEP)+1,FIELDS=11,verts=new Float32Array(cols*rows*FIELDS);
 let o=0;
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  const x=c*STEP,y=r*STEP;
  const head=M.head(x,y)*smooth(374,322,y),crest=M.crest(x,y);
  const arm=M.arm(x,y)*smooth(25,120,dist(x,y,SHOULDER));
  const fore=M.fore(x,y)*smooth(10,75,dist(x,y,ELBOW));
  const shield=M.shield(x,y),cape=Math.max(0,M.cape(x,y)-M.arm(x,y));
  const chest=smooth(300,120,Math.abs(x-520))*smooth(320,430,y)*smooth(690,600,y);
  const depth=Math.max(arm*.9,M.arm(x,y)>.5?.9:0,shield>.5?.7:0,head>.3||crest>.5?.5:0);
  verts.set([x,y,head,crest,cape,arm,fore,chest,shield,depth,0],o);o+=FIELDS;
 }
 const idx=new Uint32Array((cols-1)*(rows-1)*6);o=0;
 for(let r=0;r<rows-1;r++)for(let c=0;c<cols-1;c++){const a=r*cols+c,b=a+1,d=a+cols,e=d+1;idx.set([a,d,b,b,d,e],o);o+=6;}

 // ---- Sombreadores ----
 const VS=`#version 300 es
 in vec2 aP;in vec4 aA;in vec4 aB;
 uniform vec2 uView,uBase;uniform float uScale,uT,uHead,uHeadX,uArm,uFore,uShield,uBreath,uWind,uRigid;
 out vec2 vUv;out vec4 vA;out vec4 vB;
 vec2 rot(vec2 p,vec2 c,float a){float s=sin(a),k=cos(a);p-=c;return c+vec2(p.x*k-p.y*s,p.x*s+p.y*k);}
 void main(){
  float k=1.-uRigid,head=aA.x*k,crest=aA.y*k,cape=aA.z*k,arm=mix(aA.w,1.,uRigid),fore=mix(aB.x,1.,uRigid),chest=aB.y*k,shield=aB.z*k;
  vec2 p=aP;
  p=rot(p,vec2(${ELBOW}),uFore*fore);
  p=rot(p,vec2(${SHOULDER}),uArm*arm);
  float h=max(head,crest);
  p=rot(p,vec2(${NECK}),uHead*h);p.x+=uHeadX*h;
  float tip=clamp((620.-aP.x)/390.,0.,1.)*crest;
  p.x+=tip*(sin(uT*1.3+aP.y*.012)*9.+sin(uT*3.1+aP.y*.03)*3.)*uWind;
  p.y+=tip*sin(uT*1.7+aP.x*.015)*7.*uWind;
  float d=clamp((aP.y-470.)/900.,0.,1.);
  p.x+=cape*d*(sin(uT*1.15-aP.y*.006)*24.+sin(uT*2.4-aP.y*.018)*6.)*uWind;
  p.y+=cape*d*cos(uT*1.15-aP.x*.01)*5.*uWind;
  p=rot(p,vec2(${SHIELD}),uShield*shield);
  p.x=520.+(p.x-520.)*(1.+chest*uBreath*.012);
  p.y-=uBreath*4.*smoothstep(790.,440.,aP.y);
  vec2 s=uBase+(p-vec2(${W/2}.,${H}.))*uScale;
  gl_Position=vec4(s.x/uView.x*2.-1.,1.-s.y/uView.y*2.,-mix(aB.w,.97,uRigid)*.9,1.);
  vUv=aP/vec2(${W}.,${H}.);vA=aA;vB=aB;
 }`;
 const FS=`#version 300 es
 precision highp float;in vec2 vUv;in vec4 vA;in vec4 vB;uniform sampler2D uTex;uniform float uDebug;out vec4 c;
 void main(){vec4 t=texture(uTex,vUv);if(t.a<.02)discard;
  if(uDebug>.5){vec3 m=vec3(0.);m+=vec3(1.,.2,.2)*vA.x;m+=vec3(1.,.9,.2)*vA.y;m+=vec3(.2,1.,.3)*vA.z;m+=vec3(.2,.6,1.)*vA.w;m+=vec3(1.,.2,1.)*vB.x;m+=vec3(.2,1.,1.)*vB.z;t.rgb=mix(t.rgb,m*t.a,.6);}
  c=t;}`;
 function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
 const prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,VS));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
 const U={};['uView','uBase','uScale','uT','uHead','uHeadX','uArm','uFore','uShield','uBreath','uWind','uRigid','uDebug','uTex'].forEach(n=>{U[n]=gl.getUniformLocation(prog,n);});
 const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);
 const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
 const STRIDE=FIELDS*4;
 [['aP',2,0],['aA',4,2],['aB',4,6]].forEach(([n,size,off])=>{const l=gl.getAttribLocation(prog,n);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,size,gl.FLOAT,false,STRIDE,off*4);});
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);

 // ---- Gestos: [momento, valor em graus] ----
 const R=Math.PI/180,ease=k=>k*k*(3-2*k);
 function key(list,t){let i=1;while(i<list.length-1&&t>list[i][0])i++;const [a,x]=list[i-1],[b,y]=list[i];return x+(y-x)*ease(Math.max(0,Math.min(1,(t-a)/(b-a))));}
 const LOOK=[[0,0],[.18,-4],[.42,-4],[.6,3.2],[.82,3.2],[1,0]];
 const UP=[[0,0],[.3,-2.5],[.55,-1.2],[.75,-3.2],[1,0]],FORE=[[0,0],[.3,-6],[.55,-2.5],[.75,-7],[1,0]];
 const MODE={
  respirar:{len:4,pose:()=>({head:0,arm:0,fore:0})},
  olhar:{len:5,pose:k=>({head:key(LOOK,k),arm:0,fore:0})},
  braco:{len:3.2,pose:k=>({head:key(UP,k)*.25,arm:key(UP,k),fore:key(FORE,k)})},
 };
 let mode='respirar',t0=performance.now(),frozen=null,debug=0;
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const buttons=[...document.querySelectorAll('#bar button')];
 function play(a){mode=a;t0=performance.now();frozen=null;buttons.forEach(b=>b.classList.toggle('on',b.dataset.a===a));}
 buttons.forEach(b=>b.addEventListener('click',()=>play(b.dataset.a)));
 const ref=document.getElementById('ref');
 function render(now){
  const dpr=Math.min(devicePixelRatio||1,2),VW=innerWidth,VH=innerHeight,PW=Math.round(VW*dpr),PH=Math.round(VH*dpr);
  if(canvas.width!==PW||canvas.height!==PH){canvas.width=PW;canvas.height=PH;}
  gl.viewport(0,0,PW,PH);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const u=Math.min(VH/800,VW/1000),s=.312*u;
  const secs=(now-t0)/1000,time=frozen?frozen.T:(still?0:now/1000),A=MODE[mode],k=frozen?frozen.k:(still?0:(secs/A.len)%1),p=A.pose(k);
  const breath=Math.sin(time*1.9),wind=still&&!frozen?0:.75+.25*Math.sin(time*.37);
  gl.uniform2f(U.uView,VW,VH);gl.uniform2f(U.uBase,VW*.3,VH*.86);gl.uniform1f(U.uScale,s);gl.uniform1f(U.uT,time);
  gl.uniform1f(U.uHead,p.head*R);gl.uniform1f(U.uHeadX,p.head*1.6);gl.uniform1f(U.uArm,p.arm*R);gl.uniform1f(U.uFore,p.fore*R);
  gl.uniform1f(U.uShield,breath*.5*R+p.arm*.08*R);gl.uniform1f(U.uBreath,breath);gl.uniform1f(U.uWind,wind);gl.uniform1f(U.uDebug,debug);
  gl.uniform1f(U.uRigid,0);gl.bindTexture(gl.TEXTURE_2D,texBase);gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_INT,0);
  gl.uniform1f(U.uRigid,1);gl.uniform1f(U.uDebug,0);gl.bindTexture(gl.TEXTURE_2D,texBlade);gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_INT,0);
  ref.style.width=W*s+'px';ref.style.left=VW*.72-W*s/2+'px';ref.style.top=VH*.86-H*s+'px';
  requestAnimationFrame(render);
 }
 let texBase=null,texBlade=null;
 function split(im){
  const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);
  const path=x=>{x.beginPath();BLADE.forEach(([u,v],i)=>i?x.lineTo(u,v):x.moveTo(u,v));x.closePath();};
  // Camada da lâmina: recorte exato pelo contorno.
  const b=document.createElement('canvas');b.width=W;b.height=H;const bg=b.getContext('2d');
  path(bg);bg.save();bg.clip();bg.drawImage(im,0,0);bg.restore();
  // Buraco um pouco maior que a lâmina, sem invadir a guarda.
  const q=document.createElement('canvas');q.width=W;q.height=H;const qg=q.getContext('2d',{willReadFrequently:true});
  qg.fillStyle=qg.strokeStyle='#fff';qg.lineWidth=12;qg.lineJoin='round';path(qg);qg.fill();qg.stroke();
  const hm=qg.getImageData(0,0,W,H).data,d=g.getImageData(0,0,W,H),p=d.data,x0=250,x1=560,y0=850,y1=1200,at=(x,y)=>y*W+x;
  const beyondGuard=(x,y)=>(x-275)*(868-908)-(y-908)*(313-275)<0;
  const open=new Uint8Array(W*H);let count=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(hm[4*at(x,y)+3]>0&&beyondGuard(x,y)){open[at(x,y)]=1;count++;}
  // Preenche de fora para dentro com as cores vizinhas.
  let left=true,rounds=0;
  while(left&&rounds++<60){left=false;const fill=[];
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=at(x,y);if(!open[i])continue;let n=0,r=0,gr=0,bl=0,al=0;
    for(const k of [i-1,i+1,i-W,i+W,i-W-1,i-W+1,i+W-1,i+W+1]){if(open[k])continue;const j=4*k,w=p[j+3];n++;r+=p[j]*w;gr+=p[j+1]*w;bl+=p[j+2]*w;al+=w;}
    if(n)fill.push([i,al?r/al:0,al?gr/al:0,al?bl/al:0,al/n]);else left=true;}
   for(const [i,r,gr,bl,al] of fill){const j=4*i;p[j]=r;p[j+1]=gr;p[j+2]=bl;p[j+3]=al;open[i]=0;}}
  g.putImageData(d,0,0);
  window.Viva.bladePx=count;
  return {base:c,blade:b};
 }
 function upload(src){const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return tex;}
 const art=new Image();
 window.Viva={ready:false,freeze:(m,k,T,d)=>{mode=m;frozen={k,T};debug=d?1:0;},play};
 art.onload=()=>{
  gl.activeTexture(gl.TEXTURE0);const parts=split(art);texBase=upload(parts.base);texBlade=upload(parts.blade);
  gl.uniform1i(U.uTex,0);ref.src=art.src;window.Viva.ready=true;requestAnimationFrame(render);
 };
 art.src=window.PARADO_ART;
})();
