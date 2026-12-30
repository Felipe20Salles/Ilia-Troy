// Figuras da Tróade feitas a partir dos desenhos aprovados: cada uma tem malha, pintura e esqueleto na sua medida (assets/figuras)
// e usa os movimentos capturados da tropa (assets/tropa). Aqui ficam o encaixe das armas e os materiais.
window.MODELOS=function(toon){
 const V=(x,y,z)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),MADEIRA=0x3a241a,OURO=0xc98a35,ESCURO=0x2b1c16;
 const osso=(o,n)=>{let r=null;o.traverse(b=>{if(b.isBone&&b.name.endsWith(n)&&!r)r=b;});return r;};
 // Os movimentos guardam só rotações (e a posição do quadril): assim servem a corpos de qualquer medida.
 const limpar=c=>{c.tracks=c.tracks.filter(t=>/\.quaternion$/.test(t.name)||/Hips\.position$/.test(t.name));return c;};
 // De guarda: tronco e pernas em repouso, com os braços da marcha (lança em pé, escudo à frente).
 function guarda(clips){const g=clips.guarda,m=clips.marchar;for(const t of g.tracks){if(!/(Shoulder|Arm|Hand)\.quaternion$/.test(t.name))continue;const o=m.tracks.find(x=>x.name===t.name);if(!o)continue;const q=o.createInterpolant(new Float32Array(4)).evaluate(m.duration*.25);for(let k=0;k<t.values.length;k+=4)t.values.set(q,k);}}
 // Carregar na cabeça: tronco e pescoço ficam a prumo e quietos (a postura média do andar); as pernas seguem o passo.
 function aprumar(clips){const c=clips.carregar,m=clips.andar;if(!c||!m)return;for(const t of c.tracks){if(!/(Spine\d?|Neck|Head|Shoulder)\.quaternion$/.test(t.name))continue;const o=m.tracks.find(x=>x.name===t.name);if(!o)continue;const v=o.values,s=[0,0,0,0];for(let i=0;i<v.length;i+=4){const g=v[0]*v[i]+v[1]*v[i+1]+v[2]*v[i+2]+v[3]*v[i+3]<0?-1:1;for(let k=0;k<4;k++)s[k]+=g*v[i+k];}const l=Math.hypot(...s);for(let i=0;i<t.values.length;i++)t.values[i]=s[i%4]/l;}}
 // Onde um objeto fica em relação a um osso, na pose atual do modelo 'o'.
 function encaixe(o,no,pos,q){const b=osso(o,no);o.updateMatrixWorld(true);const l=new THREE.Matrix4().copy(b.matrixWorld).invert().multiply(new THREE.Matrix4().compose(pos,q||Q(),V(1,1,1))),r={p:V(0,0,0),q:Q(),s:V(0,0,0)};l.decompose(r.p,r.q,r.s);return r;}
 const por=(m,e)=>{m.position.copy(e.p);m.quaternion.copy(e.q);m.scale.copy(e.s);return m;};
 function juntar(L){const P=[],N=[],C=[],c=new THREE.Color();for(const[g0,cr,y,s]of L){const g=g0.index?g0.toNonIndexed():g0;if(s)g.scale(...s);g.translate(0,y,0);c.setHex(cr);P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);for(let i=0;i<g.attributes.position.count;i++)C.push(c.r,c.g,c.b);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));return g;}
 const cil=(a,b,h,n)=>new THREE.CylinderGeometry(a,b,h,n||8);let gLan,gEsp,mv;const matV=()=>mv||(mv=toon({vertexColors:true}));
 const lanca=()=>new THREE.Mesh(gLan||(gLan=juntar([[cil(.016,.016,2),MADEIRA,.2],[cil(.022,.022,.12),OURO,-.84],[cil(.021,.021,.09),OURO,-.66],[cil(.021,.021,.09),OURO,.86],[cil(.021,.021,.03),OURO,.74],[cil(.024,.02,.12),OURO,1.22],[cil(.05,.02,.07,4),OURO,1.31,[1,1,.4]],[cil(0,.05,.26,4),OURO,1.475,[1,1,.4]]])),matV());
 const espada=()=>new THREE.Mesh(gEsp||(gEsp=juntar([[cil(.017,.017,.13),0x5a321e,0],[new THREE.SphereGeometry(.028,8,6),OURO,-.08],[new THREE.BoxGeometry(.15,.028,.04),OURO,.075],[cil(.03,.024,.4,4),0xe9d9b6,.29,[1,1,.35]],[cil(0,.03,.16,4),0xe9d9b6,.57,[1,1,.35]]])),matV());
 // Ferramentas do trabalhador: machado de um gume, picareta e pá, de bronze com cabo de madeira.
 const chapa=(p,e)=>{const s=new THREE.Shape(p.map(a=>new THREE.Vector2(a[0],a[1])));const g=new THREE.ExtrudeGeometry(s,{depth:e,bevelEnabled:false});g.translate(0,0,-e/2);g.rotateY(-Math.PI/2);return g;},CABO=0x7a4526,LATAO=0xb08a48;let gMac,gPic,gPa;
 const machado=()=>new THREE.Mesh(gMac||(gMac=juntar([[cil(.017,.02,.8),CABO,.2],[new THREE.BoxGeometry(.05,.085,.06),LATAO,.52],[chapa([[.02,.03],[.1,.045],[.175,.105],[.195,.04],[.198,-.03],[.18,-.105],[.1,-.045],[.02,-.03]],.022),LATAO,.52],[chapa([[.17,.1],[.178,.108],[.2,.04],[.204,-.03],[.186,-.11],[.176,-.1],[.19,-.03],[.187,.04]],.012),0xe3bf7a,.52]])),matV());
 const picareta=()=>new THREE.Mesh(gPic||(gPic=juntar([[cil(.017,.02,.8),CABO,.2],[new THREE.BoxGeometry(.05,.08,.06),LATAO,.52],[chapa([[-.26,-.075],[-.15,.005],[0,.035],[.15,.005],[.26,-.075],[.14,-.04],[0,-.02],[-.14,-.04]],.03),LATAO,.52]])),matV());
 const pazinha=()=>new THREE.Mesh(gPa||(gPa=juntar([[cil(.017,.02,1.1),CABO,.4],[cil(.026,.024,.1),LATAO,.92],[chapa([[-.085,-.12],[.085,-.12],[.095,.04],[.06,.13],[0,.17],[-.06,.13],[-.095,.04]],.018),LATAO,1.06]])),matV());
 // Carga do trabalhador: cesto com duas alças, levado na cabeça; por cima, o que ele leva. A origem fica no fundo do cesto.
 const VIME=0xb98a4e,VIMEE=0x8a5d34,gCes={};function cesto(cor,lenha){const k=cor+'|'+!!lenha;if(!gCes[k]){const L=[[cil(.185,.15,.15,14),VIME,.075],[cil(.19,.19,.022,14),VIMEE,.15],[cil(.172,.17,.02,14),VIMEE,.075]];
   for(const s of[-1,1]){const a=new THREE.TorusGeometry(.042,.013,6,12);a.rotateY(Math.PI/2);a.rotateZ(-s*.35);a.translate(s*ALCA,0,0);L.push([a,VIMEE,.1]);}
   if(lenha)for(const[x,y,z,r]of[[0,.17,-.08,.045],[0,.165,.01,.05],[0,.17,.095,.043],[0,.235,-.035,.045],[0,.235,.05,.042]]){const c=new THREE.CylinderGeometry(r,r,.4,8);c.rotateZ(Math.PI/2);c.rotateY(z*.8);c.translate(x,0,z);L.push([c,z>0?cor:0x7a4e2c,y]);}
   else for(const[x,z,r]of[[0,0,.1],[-.08,.05,.07],[.08,.05,.07],[.07,-.07,.07],[-.07,-.07,.07],[0,.1,.06]])L.push([new THREE.IcosahedronGeometry(r,1).translate(x,0,z),cor,.15]);
   gCes[k]=juntar(L);}const m=new THREE.Mesh(gCes[k],matV());m.castShadow=true;return m;}
 const ALCA=.205;
 // Escudo redondo, levemente abaulado, com a pintura do povo.
 function escudo(tex,R){const n=32,P=[],U=[],h=r=>.05*(1-(r/R)**2),g=new THREE.Group();const f=(r,k)=>{const a=k/n*Math.PI*2;P.push(Math.sin(a)*r,Math.cos(a)*r,h(r));U.push(.5+Math.sin(a)*r/R*.492,.5+Math.cos(a)*r/R*.492);};
  for(const[a,b]of[[0,.5],[.5,.82],[.82,1]])for(let k=0;k<n;k++){f(a*R,k);f(b*R,k+1);f(b*R,k);if(a){f(a*R,k);f(a*R,k+1);f(b*R,k+1);}}
  const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(P,3));q.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));q.computeVertexNormals();g.add(new THREE.Mesh(q,toon({map:tex})));
  const t=new THREE.Mesh(new THREE.CylinderGeometry(R,R*.97,.022,n),toon({color:0x6b3d22}));t.rotation.x=Math.PI/2;t.position.z=-.011;g.add(t);return g;}
 // Escudo de torre de Ájax: placa alta, encurvada, de cantos redondos.
 function torre(tex){const W=.42,A=W*tex.image.height/tex.image.width,r=.055,n=16,P=[],U=[],V2=[],g=new THREE.Group();
  const p=(i,s)=>{const x=(i/n-.5)*W,d=Math.max(0,Math.abs(x)-(W/2-r)),y=s*(A/2-(r-Math.sqrt(Math.max(0,r*r-d*d)))-.018*A*(2*x/W)**2);return[x,y,.07*(1-(2*x/W)**2)-.02];};
  for(let i=0;i<n;i++){const a=p(i,-1),b=p(i+1,-1),c=p(i+1,1),d=p(i,1);for(const v of[a,b,c,a,c,d]){P.push(...v);U.push(.5+v[0]/W*.985,.5+v[1]/A*.99);}for(const v of[a,c,b,a,d,c])V2.push(v[0],v[1],v[2]-.018);
   for(const[e,f]of[[a,b],[c,d]])for(const[v,z]of[[e,0],[f,-.018],[f,0],[e,0],[e,-.018],[f,-.018]])V2.push(v[0],v[1],v[2]+z);}
  for(const[a,d]of[[p(0,1),p(0,-1)],[p(n,-1),p(n,1)]])for(const[v,z]of[[a,0],[d,-.018],[d,0],[a,0],[a,-.018],[d,-.018]])V2.push(v[0],v[1],v[2]+z);
  const q=(a,m)=>{const e=new THREE.BufferGeometry();e.setAttribute('position',new THREE.Float32BufferAttribute(a,3));if(m.map)e.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));e.computeVertexNormals();g.add(new THREE.Mesh(e,m));};
  q(P,toon({map:tex,side:THREE.DoubleSide}));q(V2,toon({color:0x6b3d22,side:THREE.DoubleSide}));return g;}
 // Sombra macia só para as figuras: a sombra em degraus do cenário apagava a pintura do rosto e da armadura.
 let macio;function tomMacio(){if(!macio){const n=32,d=new Uint8Array(n);for(let i=0;i<n;i++){const x=Math.min(1,Math.max(0,(i/(n-1)-.3)/.55));d[i]=150+105*x*x*(3-2*x);}macio=new THREE.DataTexture(d,n,1,THREE.LuminanceFormat);macio.minFilter=macio.magFilter=THREE.LinearFilter;macio.needsUpdate=true;}return macio;}
 const MAT=new Map();
 // Nas figuras de tropa, o roxo do desenho (penacho e barras) vira a cor do povo; o resto da pintura fica igual.
 const TINGE='#include <map_fragment>\n{float mr=smoothstep(.03,.09,min(diffuseColor.r,diffuseColor.b)-diffuseColor.g);float lz=dot(diffuseColor.rgb,vec3(.3,.59,.11))/.4;diffuseColor.rgb=mix(diffuseColor.rgb,min(corPovo*lz,vec3(1.)),mr);}';
 function tingir(s){s.uniforms.corPovo=this.userData.corPovo;s.fragmentShader='uniform vec3 corPovo;\n'+s.fragmentShader.replace('#include <map_fragment>',TINGE);}
 function material(m,cor){const k=m.uuid+'|'+(cor??'');if(!MAT.has(k)){const t=m.map;t.encoding=THREE.LinearEncoding;t.anisotropy=8;t.needsUpdate=true;const n=toon({map:t,skinning:true,side:THREE.DoubleSide,gradientMap:tomMacio()});if(cor!=null){n.userData.corPovo={value:new THREE.Color(cor)};n.onBeforeCompile=tingir;}MAT.set(k,n);}return MAT.get(k);}
 // Medidas tiradas uma vez da tropa: punho da espada, escudo no antebraço e lança em pé em cada movimento.
 function medir(cena,clips){const o=THREE.SkeletonUtils.clone(cena),mx=new THREE.AnimationMixer(o),enc={lan:{}};o.updateMatrixWorld(true);const mao=()=>V(0,0,0).setFromMatrixPosition(osso(o,'RightHand').matrixWorld);
  {const y=V(-.271,-.721,.638).normalize(),fz=V(-.36,-.93,.1),z=fz.addScaledVector(y,-fz.dot(y)).normalize(),x=V(0,0,0).crossVectors(y,z);enc.esp=encaixe(o,'RightHand',mao().add(V(-.014,-.037,.004)),Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)));}
  {const z=V(.938,.149,.314).normalize(),y=V(-.073,.968,-.24),x=V(0,0,0).crossVectors(y,z).normalize();y.crossVectors(z,x);enc.esc=encaixe(o,'LeftForeArm',V(.385,.86,-.035),Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)));}
  for(const[n,incl,k]of[['guarda',.04,0],['atento',.1,0],['marchar',.12,.25],['correr',.95,.25]]){mx.stopAllAction();mx.clipAction(clips[n]).play();mx.setTime(clips[n].duration*k);o.updateMatrixWorld(true);enc.lan[n]=encaixe(o,'RightHand',mao().add(V(0,-.03,0)),Q().setFromEuler(new THREE.Euler(incl,0,0)));}
  // Símbolo do escudo em pé quando o guerreiro está de guarda.
  mx.stopAllAction();mx.clipAction(clips.guarda).play();mx.setTime(0);o.updateMatrixWorld(true);{const m=new THREE.Matrix4().compose(enc.esc.p,enc.esc.q,enc.esc.s).premultiply(osso(o,'LeftForeArm').matrixWorld).elements;enc.esc.q.multiply(Q().setFromAxisAngle(V(0,0,1),Math.atan2(-m[1],m[5])));}
  // O escudo de torre fica a prumo na guarda, um pouco afastado do braço.
  {const b=osso(o,'LeftForeArm').matrixWorld,w=new THREE.Matrix4().compose(enc.esc.p,enc.esc.q,enc.esc.s).premultiply(b),p=V(0,0,0),e=V(0,0,0),z=V(0,0,1).transformDirection(w).setY(0).normalize(),y=V(0,1,0),x=V(0,0,0).crossVectors(y,z);w.decompose(p,Q(),e);
   const l=new THREE.Matrix4().makeBasis(x,y,z).scale(e).setPosition(p.addScaledVector(z,.05)).premultiply(b.clone().invert()),t={p:V(0,0,0),q:Q(),s:V(0,0,0)};l.decompose(t.p,t.q,t.s);enc.torre=t;}
  // Cesto a prumo em cima da cabeça, no passo de carregar.
  if(clips.carregar){mx.stopAllAction();mx.clipAction(clips.carregar).play();mx.setTime(clips.carregar.duration*.5);o.updateMatrixWorld(true);enc.cesto=encaixe(o,'Head',V(0,0,0).setFromMatrixPosition(osso(o,'Head').matrixWorld).add(V(0,.195,-.005)));}
  // Pá: sai da mão direita e passa pela esquerda.
  if(clips.cavar){mx.stopAllAction();mx.clipAction(clips.cavar).play();mx.setTime(clips.cavar.duration*.3);o.updateMatrixWorld(true);const y=V(0,0,0).setFromMatrixPosition(osso(o,'LeftHand').matrixWorld).sub(mao()).normalize(),z=V(0,0,0).crossVectors(y,V(0,1,0)).normalize(),x=V(0,0,0).crossVectors(y,z);enc.pa=encaixe(o,'RightHand',mao().add(V(0,-.03,.03)),Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)));}
  return enc;}
 // Sem escudo (tex vazio) é o trabalhador, que leva machado, picareta e pá.
 // op.cor: cor do povo; op.leve: cena da versão simples, que usa o mesmo esqueleto e aparece de longe.
 function montar(cena,enc,tex,R,op={}){const rig=THREE.SkeletonUtils.clone(cena);let boa=null,leve=null;rig.traverse(m=>{if(m.isSkinnedMesh)boa=m;});boa.material=material(boa.material,op.cor);
  if(op.leve){let l;op.leve.traverse(m=>{if(m.isSkinnedMesh)l=m;});leve=new THREE.SkinnedMesh(l.geometry,material(l.material,op.cor));leve.bind(boa.skeleton,boa.bindMatrix);boa.parent.add(leve);boa.visible=false;}
  for(const m of[boa,leve])if(m){m.castShadow=true;m.frustumCulled=false;}
  const perto=v=>{if(leve&&boa.visible!==v){boa.visible=v;leve.visible=!v;}};
  const pu=osso(rig,'RightHand').userData.punho;if(!tex){const mac=por(machado(),enc.esp),pic=por(picareta(),enc.esp),pa=por(pazinha(),enc.pa);osso(rig,'RightHand').add(mac,pic,pa);for(const m of[mac,pic,pa]){m.castShadow=true;if(pu)m.position.fromArray(pu);}pa.visible=pic.visible=false;const mE=osso(rig,'LeftHand'),pe=mE.userData.punho;const br=['Left','Right'].map((n,i)=>{const m=osso(rig,n+'Hand'),p=m.userData.punho;return{s:i?-1:1,a:osso(rig,n+'Arm'),b:osso(rig,n+'ForeArm'),m,p:p?V(...p):V(0,0,0)};});return{rig,mac,pic,pa,mE,br,pe:pe?V(...pe):V(0,0,0),pu,perto};}
  const lan=por(lanca(),enc.lan.guarda),esp=por(espada(),enc.esp),alto=tex.image.height>tex.image.width*1.5,es=por(alto?torre(tex):escudo(tex,R||.36),alto?enc.torre:enc.esc);osso(rig,'RightHand').add(lan,esp);osso(rig,'LeftForeArm').add(es);if(pu){lan.position.fromArray(pu);esp.position.fromArray(pu);}esp.visible=false;for(const m of[lan,esp,...es.children])m.castShadow=true;return{rig,lan,esp,esc:es,pu,perto};}
 // A pá sai da mão direita e passa sempre pela esquerda.
 const _a=V(0,0,0),_y=V(0,1,0);function mirar(f){f.mE.updateWorldMatrix(true,false);f.pa.parent.updateWorldMatrix(true,false);_a.copy(f.pe).applyMatrix4(f.mE.matrixWorld);f.pa.parent.worldToLocal(_a).sub(f.pa.position).normalize();f.pa.quaternion.setFromUnitVectors(_y,_a);}
 // Carregando: os dois braços dobram para as mãos fecharem nas alças do cesto, em qualquer passo.
 const S=V(0,0,0),E=V(0,0,0),P=V(0,0,0),T=V(0,0,0),D=V(0,0,0),N=V(0,0,0),q1=Q(),q2=Q();
 function virar(b,de,para){q1.setFromUnitVectors(de.normalize(),para.normalize());b.getWorldQuaternion(q2);q1.multiply(q2);b.parent.getWorldQuaternion(q2).invert();b.quaternion.copy(q2.multiply(q1));b.updateMatrixWorld(true);}
 function segurar(f,c){c.updateWorldMatrix(true,false);for(const k of f.br){k.a.updateWorldMatrix(true,true);S.setFromMatrixPosition(k.a.matrixWorld);E.setFromMatrixPosition(k.b.matrixWorld);P.copy(k.p).applyMatrix4(k.m.matrixWorld);
   T.set(k.s*ALCA,.1,0).applyMatrix4(c.matrixWorld);const a=S.distanceTo(E),b=E.distanceTo(P);D.copy(T).sub(S);const d=Math.min(D.length(),(a+b)*.995);D.normalize();
   // Cotovelo para fora e um pouco para a frente.
   N.set(k.s,-.1,.45).transformDirection(c.matrixWorld);N.addScaledVector(D,-N.dot(D)).normalize();const x=(a*a-b*b+d*d)/(2*d),h=Math.sqrt(Math.max(0,a*a-x*x));
   virar(k.a,E.clone().sub(S),D.clone().multiplyScalar(x).addScaledVector(N,h));E.setFromMatrixPosition(k.b.matrixWorld);P.copy(k.p).applyMatrix4(k.m.matrixWorld);virar(k.b,P.clone().sub(E),T.clone().sub(E));}}
 function naCabeca(f,c,enc){por(c,enc.cesto);osso(f.rig,'Head').add(c);}
 // Lança nos movimentos de marcha e guarda; espada na luta. Na queda fica como estava.
 function arma(f,n,enc){if(/^cair/.test(n))return;const e=enc.lan[n];f.lan.visible=!!e;f.esp.visible=!e;if(e){if(!f.pu)f.lan.position.copy(e.p);f.lan.quaternion.copy(e.q);}}
 return{limpar,guarda,aprumar,medir,montar,mirar,cesto,segurar,naCabeca,arma,osso};
};
