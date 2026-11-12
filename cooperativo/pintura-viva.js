'use strict';
// Dá movimento a uma pintura inteira: uma malha fina sobre a imagem, puxada por regiões. Nada é recortado, só a lâmina,
// que é fina demais para a malha e vira uma camada própria. Coordenadas sempre em pixels da imagem de cada pose.
window.PinturaViva=(function(){
 const RIGS={
  // Luta: Parado.png inteiro. "box" é a parte da imagem que a versão parada do jogo mostra.
  parado:{W:1024,H:1536,box:[18,5,986,1501],pad:70,bias:.15,step:5,maskScale:2,radius:2,K:1,
   shoulder:[345,470],elbow:[262,628],neck:[530,362],shieldAt:[690,470],
   crestTip:[620,390],capeSpan:[470,900],chestX:520,lift:[790,440],
   head:[[420,118],[622,108],[645,300],[604,352],[590,376],[482,376],[470,345],[412,322]],
   crest:[[225,135],[320,40],[470,0],[655,30],[648,125],[560,130],[470,200],[440,232],[335,292],[240,252]],
   cape:[[252,478],[225,470],[120,690],[40,1090],[18,1210],[120,1425],[292,1312],[272,1185],[300,1062],[240,890],[185,835],[186,795],[215,785],[215,640]],
   arm:[[330,412],[412,425],[414,520],[356,592],[320,625],[318,790],[335,860],[342,892],[276,934],[240,888],[183,838],[184,793],[213,783],[213,640],[238,520],[268,448]],
   fore:[[320,625],[318,790],[335,860],[342,892],[276,934],[240,888],[183,838],[184,793],[213,783],[213,640]],
   shield:[[760,398],[832,438],[902,520],[962,640],[988,800],[978,950],[932,1062],[860,1118],[780,1092],[700,1002],[648,880],[626,740],[638,600],[668,490],[715,424]],
   blade:[[313,868],[400,974],[421,1002],[484,1097],[529,1174],[473,1138],[410,1074],[340,989],[275,908]],guard:[[275,908],[313,868]],holeWidth:12,
   headRamp:[374,322],armRamp:[25,120],foreRamp:[10,75],chest:[300,120,320,430,690,600]},
  // Salas: a pose de caminhada em que ele para.
  andar4:{W:287,H:480,box:[0,0,286,479],pad:26,bias:-.4,step:1.6,maskScale:1,radius:1,K:.3125,
   shoulder:[120,168],elbow:[122,226],neck:[152,132],shieldAt:[200,170],
   crestTip:[190,150],capeSpan:[150,210],chestX:165,lift:[262,140],
   head:[[112,62],[125,46],[172,44],[187,82],[187,118],[178,130],[146,134],[135,118],[104,116]],
   crest:[[42,70],[62,32],[110,8],[160,2],[192,18],[188,40],[172,46],[125,46],[112,62],[104,80],[75,98],[50,92]],
   cape:[[90,118],[70,160],[48,230],[12,312],[18,340],[78,358],[115,352],[120,320],[105,290],[105,230],[112,200],[103,165]],
   arm:[[108,160],[150,152],[152,220],[140,230],[140,280],[146,300],[147,312],[128,322],[110,305],[96,282],[98,268],[105,262],[105,226],[103,190]],
   fore:[[105,226],[140,226],[140,280],[146,300],[147,312],[128,322],[110,305],[96,282],[98,268],[105,262]],
   shield:[[192,152],[225,170],[255,225],[276,240],[272,262],[255,280],[235,312],[215,320],[197,312],[206,290],[196,280],[205,260],[205,235],[195,200]],
   blade:[[142,311],[155,335],[168,364],[178,383],[181,399],[169,389],[159,374],[149,356],[129,321]],guard:[[129,321],[143,311]],holeWidth:6,
   headRamp:[136,114],armRamp:[8,38],foreRamp:[3,24],chest:[60,25,130,165,228,195]},
 };
 const smooth=(a,b,v)=>{const k=Math.max(0,Math.min(1,(v-a)/(b-a)));return k*k*(3-2*k);};
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const live=[];
 function loop(now){for(const f of live)f.tick(now);requestAnimationFrame(loop);}

 function buildMesh(r){
  const ms=r.maskScale,mw=Math.ceil(r.W/ms),mh=Math.ceil(r.H/ms);
  const maskOf=pts=>{
   const c=document.createElement('canvas');c.width=mw;c.height=mh;const g=c.getContext('2d',{willReadFrequently:true});
   g.fillStyle='#fff';g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x/ms,y/ms):g.moveTo(x/ms,y/ms));g.closePath();g.fill();
   const a=g.getImageData(0,0,mw,mh).data,R=r.radius;
   return (x,y)=>{let sum=0,n=0;const X0=Math.round(x/ms),Y0=Math.round(y/ms);for(let v=-R;v<=R;v++)for(let u=-R;u<=R;u++){const X=X0+u,Y=Y0+v;if(X>=0&&Y>=0&&X<mw&&Y<mh)sum+=a[4*(Y*mw+X)+3];n++;}return sum/n/255;};
  };
  const M={};['head','crest','cape','arm','fore','shield'].forEach(k=>{M[k]=maskOf(r[k]);});
  const dist=(x,y,[a,b])=>Math.hypot(x-a,y-b);
  const cols=Math.floor(r.W/r.step)+1,rows=Math.floor(r.H/r.step)+1,F=10,verts=new Float32Array(cols*rows*F);
  let o=0;const [cx0,cx1,cy0,cy1,cy2,cy3]=r.chest;
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const x=i*r.step,y=j*r.step;
   const head=M.head(x,y)*smooth(r.headRamp[0],r.headRamp[1],y),crest=M.crest(x,y);
   const armRaw=M.arm(x,y),arm=armRaw*smooth(r.armRamp[0],r.armRamp[1],dist(x,y,r.shoulder));
   const fore=M.fore(x,y)*smooth(r.foreRamp[0],r.foreRamp[1],dist(x,y,r.elbow));
   const shield=M.shield(x,y),cape=Math.max(0,M.cape(x,y)-armRaw);
   const chest=smooth(cx0,cx1,Math.abs(x-r.chestX))*smooth(cy0,cy1,y)*smooth(cy2,cy3,y);
   const depth=Math.max(arm*.9,armRaw>.5?.9:0,shield>.5?.7:0,head>.3||crest>.5?.5:0);
   verts.set([x,y,head,crest,cape,arm,fore,chest,shield,depth],o);o+=F;
  }
  const idx=new Uint32Array((cols-1)*(rows-1)*6);o=0;
  for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){const a=j*cols+i,b=a+1,d=a+cols,e=d+1;idx.set([a,d,b,b,d,e],o);o+=6;}
  return {verts,idx,stride:F*4};
 }

 // Separa a lâmina e preenche o lugar dela com as cores vizinhas.
 function split(r,im){
  const W=im.naturalWidth,H=im.naturalHeight,S=W/r.W,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);
  const trace=x=>{x.beginPath();r.blade.forEach(([u,v],i)=>i?x.lineTo(u*S,v*S):x.moveTo(u*S,v*S));x.closePath();};
  const b=document.createElement('canvas');b.width=W;b.height=H;const bg=b.getContext('2d');trace(bg);bg.save();bg.clip();bg.drawImage(im,0,0);bg.restore();
  const q=document.createElement('canvas');q.width=W;q.height=H;const qg=q.getContext('2d',{willReadFrequently:true});
  qg.fillStyle=qg.strokeStyle='#fff';qg.lineWidth=r.holeWidth*S;qg.lineJoin='round';trace(qg);qg.fill();qg.stroke();
  const xs=r.blade.map(p=>p[0]*S),ys=r.blade.map(p=>p[1]*S),m=Math.ceil(r.holeWidth*S)+2;
  const x0=Math.max(1,Math.floor(Math.min(...xs))-m),x1=Math.min(W-2,Math.ceil(Math.max(...xs))+m),y0=Math.max(1,Math.floor(Math.min(...ys))-m),y1=Math.min(H-2,Math.ceil(Math.max(...ys))+m);
  const hm=qg.getImageData(0,0,W,H).data,d=g.getImageData(0,0,W,H),p=d.data,at=(x,y)=>y*W+x;
  const [[ax,ay],[bx,by]]=r.guard.map(([u,v])=>[u*S,v*S]),side=(x,y)=>(x-ax)*(by-ay)-(y-ay)*(bx-ax),tip=r.blade[Math.floor(r.blade.length/2)],want=Math.sign(side(tip[0]*S,tip[1]*S));
  const open=new Uint8Array(W*H);
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(hm[4*at(x,y)+3]>0&&Math.sign(side(x,y))===want)open[at(x,y)]=1;
  let left=true,rounds=0;
  while(left&&rounds++<60){left=false;const fill=[];
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=at(x,y);if(!open[i])continue;let n=0,R=0,G=0,B=0,A=0;
    for(const k of [i-1,i+1,i-W,i+W,i-W-1,i-W+1,i+W-1,i+W+1]){if(open[k])continue;const j=4*k,w=p[j+3];n++;R+=p[j]*w;G+=p[j+1]*w;B+=p[j+2]*w;A+=w;}
    if(n)fill.push([i,A?R/A:0,A?G/A:0,A?B/A:0,A/n]);else left=true;}
   for(const [i,R,G,B,A] of fill){const j=4*i;p[j]=R;p[j+1]=G;p[j+2]=B;p[j+3]=A;open[i]=0;}}
  g.putImageData(d,0,0);
  return {base:c,blade:b};
 }

 const VS=`#version 300 es
 in vec2 aP;in vec4 aA;in vec4 aB;
 uniform vec4 uRect;uniform vec2 uShoulder,uElbow,uNeck,uShieldAt,uCrestTip,uCapeSpan,uLift;
 uniform float uK,uChestX,uT,uHead,uHeadX,uArm,uFore,uShield,uBreath,uWind,uRigid;
 out vec2 vUv;
 uniform vec2 uSize;
 vec2 rot(vec2 p,vec2 c,float a){float s=sin(a),k=cos(a);p-=c;return c+vec2(p.x*k-p.y*s,p.x*s+p.y*k);}
 void main(){
  float n=1.-uRigid,head=aA.x*n,crest=aA.y*n,cape=aA.z*n,arm=mix(aA.w,1.,uRigid),fore=mix(aB.x,1.,uRigid),chest=aB.y*n,shield=aB.z*n;
  vec2 p=aP,r=aP/uK;
  p=rot(p,uElbow,uFore*fore);p=rot(p,uShoulder,uArm*arm);
  float h=max(head,crest);p=rot(p,uNeck,uHead*h);p.x+=uHeadX*h;
  float tip=clamp((uCrestTip.x-aP.x)/uCrestTip.y,0.,1.)*crest;
  p.x+=uK*tip*(sin(uT*1.3+r.y*.012)*9.+sin(uT*3.1+r.y*.03)*3.)*uWind;
  p.y+=uK*tip*sin(uT*1.7+r.x*.015)*7.*uWind;
  float d=clamp((aP.y-uCapeSpan.x)/uCapeSpan.y,0.,1.);
  p.x+=uK*cape*d*(sin(uT*1.15-r.y*.006)*24.+sin(uT*2.4-r.y*.018)*6.)*uWind;
  p.y+=uK*cape*d*cos(uT*1.15-r.x*.01)*5.*uWind;
  p=rot(p,uShieldAt,uShield*shield);
  p.x=uChestX+(p.x-uChestX)*(1.+chest*uBreath*.012);
  p.y-=uK*uBreath*4.*smoothstep(uLift.x,uLift.y,aP.y);
  gl_Position=vec4((p.x-uRect.x)/uRect.z*2.-1.,1.-(p.y-uRect.y)/uRect.w*2.,-mix(aB.w,.97,uRigid)*.9,1.);
  vUv=aP/uSize;
 }`;
 const FS=`#version 300 es
 precision highp float;in vec2 vUv;uniform sampler2D uTex;out vec4 c;
 uniform float uBias;void main(){vec4 t=texture(uTex,vUv,uBias);if(t.a<.02)discard;c=t;}`;

 // opts: canvas, art (imagem em data URL), mode() devolve 'idle' ou 'talk'.
 function create(rigName,opts){
  const r=RIGS[rigName],canvas=opts.canvas;
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:true,depth:true});
  if(!gl)return null;
  const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  const prog=gl.createProgram();gl.attachShader(prog,compile(gl.VERTEX_SHADER,VS));gl.attachShader(prog,compile(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const U=n=>gl.getUniformLocation(prog,n);
  const [bx0,by0,bx1,by1]=r.box,boxH=by1-by0+1,boxW=bx1-bx0+1,rectW=boxW+2*r.pad,rectH=boxH+2*r.pad;
  gl.uniform4f(U('uRect'),bx0-r.pad,by0-r.pad,rectW,rectH);gl.uniform2f(U('uSize'),r.W,r.H);
  gl.uniform2f(U('uShoulder'),...r.shoulder);gl.uniform2f(U('uElbow'),...r.elbow);gl.uniform2f(U('uNeck'),...r.neck);gl.uniform2f(U('uShieldAt'),...r.shieldAt);
  gl.uniform2f(U('uCrestTip'),...r.crestTip);gl.uniform2f(U('uCapeSpan'),...r.capeSpan);gl.uniform2f(U('uLift'),...r.lift);gl.uniform1f(U('uK'),r.K);gl.uniform1f(U('uChestX'),r.chestX);gl.uniform1i(U('uTex'),0);gl.uniform1f(U('uBias'),r.bias);
  const mesh=buildMesh(r);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,mesh.verts,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.idx,gl.STATIC_DRAW);
  [['aP',2,0],['aA',4,2],['aB',4,6]].forEach(([n,size,off])=>{const l=gl.getAttribLocation(prog,n);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,size,gl.FLOAT,false,mesh.stride,off*4);});
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);gl.activeTexture(gl.TEXTURE0);
  const upload=src=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;};
  const uni={};['uT','uHead','uHeadX','uArm','uFore','uShield','uBreath','uWind','uRigid'].forEach(n=>{uni[n]=U(n);});
  const DEG=Math.PI/180;
  let ready=false,active=false,target=null,base='0px',texBase=null,texBlade=null,lastH=0,amp=0;
  const self={canvas,frozen:null,
   attach(parent,el,baseExpr){if(canvas.parentNode!==parent)parent.append(canvas);target=el;base=baseExpr;lastH=0;apply();},
   setActive(v){active=v;apply();},
   isLive:()=>active&&ready,
   tick(now){
    if(!active||!ready||!target)return;
    const h=target.offsetHeight;if(!h)return;
    if(h!==lastH){lastH=h;const s=h/boxH,dpr=Math.max(2,Math.min(devicePixelRatio||1,3)),cw=rectW*s,ch=rectH*s;canvas.style.width=cw+'px';canvas.style.height=ch+'px';canvas.style.bottom=`calc(${base} - ${r.pad*s}px)`;canvas.width=Math.round(cw*dpr);canvas.height=Math.round(ch*dpr);gl.viewport(0,0,canvas.width,canvas.height);}
    const T=self.frozen??(reduced?0:now/1000);
    amp+=((opts.mode&&opts.mode()==='talk'&&!reduced?1:0)-amp)*.09;
    const breath=reduced?0:Math.sin(T*1.9),wind=reduced?0:.75+.25*Math.sin(T*.37);
    const head=reduced?0:Math.sin(T*.45)*1.4+amp*Math.sin(T*2.6)*1.6;
    const arm=amp*(-1.5+Math.sin(T*1.9)*1.2),fore=amp*(-4+Math.sin(T*2.7)*3.2);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(uni.uT,T);gl.uniform1f(uni.uHead,head*DEG);gl.uniform1f(uni.uHeadX,head*1.6*r.K);gl.uniform1f(uni.uArm,arm*DEG);gl.uniform1f(uni.uFore,fore*DEG);gl.uniform1f(uni.uShield,breath*.5*DEG);gl.uniform1f(uni.uBreath,breath);gl.uniform1f(uni.uWind,wind);
    gl.uniform1f(uni.uRigid,0);gl.bindTexture(gl.TEXTURE_2D,texBase);gl.drawElements(gl.TRIANGLES,mesh.idx.length,gl.UNSIGNED_INT,0);
    gl.uniform1f(uni.uRigid,1);gl.bindTexture(gl.TEXTURE_2D,texBlade);gl.drawElements(gl.TRIANGLES,mesh.idx.length,gl.UNSIGNED_INT,0);
   },
  };
  function apply(){const on=active&&ready;canvas.hidden=!on;if(target)target.style.visibility=on?'hidden':'';}
  const art=new Image();art.onload=()=>{const parts=split(r,art);texBase=upload(parts.base);texBlade=upload(parts.blade);ready=true;apply();};art.src=opts.art;
  if(!live.length)requestAnimationFrame(loop);
  live.push(self);
  return self;
 }
 return {create};
})();
