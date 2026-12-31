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
 // Explorar: dois movimentos feitos a partir dos que já existem. 'sondar' avança agachado, olhando para os lados;
 // 'rastrear' põe um joelho no chão, procura rastros e se levanta. Os pés ficam sempre no chão, porque o quadril desce o quanto falta.
 function explorar(cena,clips){const o=THREE.SkeletonUtils.clone(cena),mx=new THREE.AnimationMixer(o),B=n=>osso(o,n),X=V(1,0,0),Y=V(0,1,0),q1=Q(),q2=Q(),p=V(0,0,0);if(!clips.marchar||!clips.guarda)return;
  const gira=(n,eixo,ang)=>{const b=B(n);b.parent.updateWorldMatrix(true,false);b.getWorldQuaternion(q1);b.parent.getWorldQuaternion(q2).invert();b.quaternion.copy(q2.multiply(new THREE.Quaternion().setFromAxisAngle(eixo,ang)).multiply(q1));b.updateMatrixWorld(true);};
  const alt=n=>p.setFromMatrixPosition(B(n).matrixWorld).y,pes=()=>Math.min(alt('LeftToeBase'),alt('RightToeBase'),alt('LeftFoot')-.05,alt('RightFoot')-.05),sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
  function faz(nome,base,dur,n,pose,joelho){const L=clips.marchar.tracks.map(t=>({t:t.name,b:o.getObjectByName(t.name.split('.')[0]),pos:/position$/.test(t.name),v:[]})).filter(x=>x.b),T=[];mx.stopAllAction();const a=mx.clipAction(clips[base]);a.reset().play();
   for(let i=0;i<=n;i++){const t=dur*i/n;T.push(t);mx.setTime(t%clips[base].duration);o.updateMatrixWorld(true);const y0=pes();pose(i/n,t);let y=pes();if(joelho)y=Math.min(y,alt('RightLeg')-.07);
    const h=B('Hips');h.parent.updateWorldMatrix(true,false);h.getWorldPosition(p);p.y+=y0-y;h.position.copy(h.parent.worldToLocal(p));h.updateMatrixWorld(true);
    for(const x of L)x.v.push(...(x.pos?x.b.position:x.b.quaternion).toArray());}
   clips[nome]=new THREE.AnimationClip(nome,dur,L.map(x=>new(x.pos?THREE.VectorKeyframeTrack:THREE.QuaternionKeyframeTrack)(x.t,T,x.v)));mx.stopAllAction();}
  const passo=clips.marchar.duration;faz('sondar','marchar',passo*3,54,k=>{for(const s of['Left','Right']){gira(s+'UpLeg',X,-.5);gira(s+'Leg',X,.85);gira(s+'Foot',X,-.35);}gira('Spine',X,.34);gira('Neck',X,-.2);gira('Head',Y,.6*Math.sin(k*Math.PI*2));});
  faz('rastrear','guarda',4,60,(k,t)=>{const e=sm(0,.7,t)*(1-sm(2.7,3.4,t)),olha=sm(.6,1.1,t)*(1-sm(2.3,2.8,t))*Math.sin((t-.7)*Math.PI/.95),fim=sm(3,3.3,t)*(1-sm(3.8,4,t));
   gira('LeftUpLeg',X,-1.35*e);gira('LeftLeg',X,1.4*e);gira('RightUpLeg',X,.05*e);gira('RightLeg',X,1.6*e);gira('RightFoot',X,.55*e);gira('Spine',X,.3*e);gira('Spine1',Y,.25*olha);gira('Head',X,.28*e);gira('Head',Y,.6*olha-.7*fim*Math.sin((t-3)*Math.PI*1.6));gira('RightArm',X,-.75*e);},true);
  // Poderes dos heróis: um gesto para cada um. As mãos vão de ponto em ponto, medidos a partir do ombro (x para a esquerda, y para cima, z para a frente).
  const BR={};for(const l of['Left','Right'])BR[l]={a:B(l+'Arm'),b:B(l+'ForeArm'),m:B(l+'Hand'),p:V(0,0,0)};
  function mao(l,t,L){const k=BR[l],O=V(0,0,0).setFromMatrixPosition(k.a.matrixWorld),H=V(0,0,0).setFromMatrixPosition(k.m.matrixWorld).sub(O);let i=0;while(i<L.length-2&&t>=L[i+1][0])i++;const a=L[i],b=L[i+1];if(!a[1]&&!b[1])return;
   const p1=a[1]?V(...a[1]):H,p2=b[1]?V(...b[1]):H;alcancar(k,p1.clone().lerp(p2,sm(a[0],b[0],t)).add(O),V(l==='Left'?1:-1,-.7,-.1));}
  const dobra=(e,le,ri)=>{gira('LeftUpLeg',X,-le*e);gira('LeftLeg',X,le*1.05*e);gira('RightUpLeg',X,-ri*.1*e);gira('RightLeg',X,ri*e);gira('RightFoot',X,.35*ri*e);};
  faz('podOrdem','guarda',PODERES.podOrdem.d,46,(k,t)=>{const alto=sm(.25,.65,t)*(1-sm(1.3,1.55,t)),ap=sm(1.3,1.55,t)*(1-sm(1.95,2.3,t));
   gira('LeftUpLeg',X,-.62*ap);gira('LeftLeg',X,.6*ap);gira('RightUpLeg',X,.42*ap);gira('Spine',X,-.2*alto+.26*ap);gira('Head',X,-.22*alto);
   mao('Right',t,[[0,null],[.3,[-.2,-.12,.12]],[.65,[-.1,.5,.08]],[1.3,[-.1,.5,.08]],[1.55,[-.04,.1,.52]],[1.95,[-.04,.1,.52]],[2.3,null]]);});
  faz('podCura','guarda',PODERES.podCura.d,48,(k,t)=>{const a=sm(.15,.7,t)*(1-sm(1.75,2.4,t));gira('Spine',X,-.24*a);gira('Head',X,-.34*a);
   mao('Right',t,[[0,null],[.7,[-.4,.3,.14]],[1.75,[-.38,.36,.12]],[2.4,null]]);mao('Left',t,[[0,null],[.7,[.4,.24,.16]],[1.75,[.38,.3,.14]],[2.4,null]]);});
  faz('podEscudo','guarda',PODERES.podEscudo.d,44,(k,t)=>{const sobe=sm(.1,.45,t)*(1-sm(.62,.82,t)),e=sm(.62,.82,t)*(1-sm(1.65,2.2,t));dobra(e,1.05,1.05);gira('Spine',X,-.22*sobe+.34*e);gira('Head',X,-.18*e);
   mao('Left',t,[[0,null],[.45,[.02,.4,.3]],[.62,[.02,.42,.3]],[.82,[-.04,-.2,.44]],[1.65,[-.04,-.2,.44]],[2.2,null]]);});
  faz('podFuria','guarda',PODERES.podFuria.d,60,(k,t)=>{const enc=sm(0,.4,t)*(1-sm(.5,.72,t)),s=sm(.5,.72,t)*(1-sm(1.7,2.2,t)),tr=.035*Math.sin(t*46)*s;dobra(enc,.8,.7);gira('LeftUpLeg',X,-.3*s);gira('LeftLeg',X,.22*s);gira('RightUpLeg',X,.26*s);
   gira('Spine',X,.5*enc-.32*s+tr);gira('Head',X,.3*enc-.42*s);gira('Head',Y,tr*2);
   mao('Right',t,[[0,null],[.4,[.06,-.22,.26]],[.5,[.06,-.22,.26]],[.72,[-.26,.44,.06]],[1.7,[-.26,.44,.06]],[2.2,null]]);mao('Left',t,[[0,null],[.4,[-.06,-.24,.28]],[.5,[-.06,-.24,.28]],[.72,[.44,.02,-.04]],[1.7,[.44,.02,-.04]],[2.2,null]]);});
  faz('podBusca','guarda',PODERES.podBusca.d,54,(k,t)=>{const e=sm(0,.5,t)*(1-sm(2.1,2.7,t)),g=varre(t);gira('LeftUpLeg',X,-1.35*e);gira('LeftLeg',X,1.4*e);gira('RightUpLeg',X,.05*e);gira('RightLeg',X,1.6*e);gira('RightFoot',X,.55*e);gira('Spine',X,.2*e);gira('Spine1',Y,.35*g*e);gira('Head',Y,.4*g*e);
   const q=V(-.02+.3*g,.02,.46).toArray();mao('Right',t,[[0,null],[.75,q],[2.1,q],[2.7,null]]);},true);
  // Pescar: lança a linha, espera, dá a fisgada e guarda o peixe; depois joga a rede, puxa com as duas mãos, vira na bolsa e põe a bolsa nas costas.
  // Chamado depois que os braços do repouso são acertados.
  return()=>{faz('pescar','ocioso',PESCA,250,(k,t)=>{const y=ch(t,FISGA),ag=ch(t,[[5.6,0],[6.1,.85],[6.6,.85],[7.1,0],[13.2,0],[13.7,1],[14.3,1],[14.9,0]]),puxao=t>9.8&&t<11.9?Math.sin((t-9.8)*Math.PI/.4)*.5+.5:0,rede=ch(t,[[7,0],[7.8,-1],[8.2,.85],[9.2,.1],[12.2,0],[12.7,.7],[13.2,.7],[13.5,0]]),jo=ch(t,[[7.8,0],[8.2,1],[8.9,1],[9.6,0]]),re=ch(t,[[9.5,0],[9.9,1],[11.7,1],[12.1,0]]);
    dobra(ag,1.1,1.1);gira('LeftUpLeg',X,-.24-.3*y-.32*jo-.3*re);gira('LeftLeg',X,.24+.2*y+.2*jo+.42*re);gira('RightUpLeg',X,.14+.18*y+.2*jo);gira('RightLeg',X,.1+.2*re);
    gira('Spine',X,.1-.4*y+.55*ag+.3*jo-.16*re-.1*puxao);gira('Spine',Y,rede*.55);gira('Spine1',Y,rede*.5);gira('Head',X,.16-.12*y+.1*ag);gira('Head',Y,-rede*.5+.2*Math.sin(t*1.3)*(t<2.3?1:0));
    mao('Right',t,[[0,[-.02,-.25,.33]],[.4,[-.1,.16,.12]],[.75,[.02,-.1,.47]],[1.2,[-.01,-.24,.35]],[3,[-.01,-.24,.35]],[3.16,[-.12,.16,.1]],[3.6,[-.08,.02,.2]],[4.2,[-.08,-.02,.22]],[4.5,[-.1,.16,.14]],[5.4,[.02,-.06,.32]],[6.1,[-.16,-.42,.22]],[6.6,[.04,-.42,.26]],[7.1,[.05,-.2,.36]],[7.8,[-.42,.02,-.04]],[8.15,[.04,.14,.5]],[8.9,[.08,-.08,.48]],
     [9.8,[.08,-.1,.49]],[10.2,[-.02,-.2,.14]],[10.6,[.08,-.1,.49]],[11,[-.02,-.2,.14]],[11.4,[.08,-.1,.49]],[11.8,[.02,-.1,.28]],[12.2,[.08,.08,.38]],[12.7,[.36,.06,.24]],[13.2,[.36,.02,.24]],[13.7,[.26,-.42,.2]],[14.2,[.28,-.44,.18]],[14.8,[.03,.03,.17]],[PESCA,[.03,.03,.17]]]);
    mao('Left',t,[[0,[-.12,-.3,.26]],[5.4,[-.12,-.2,.26]],[6.1,[-.05,-.4,.22]],[6.6,[-.1,-.42,.26]],[7.1,[-.08,-.2,.36]],[7.8,[-.46,-.04,.12]],[8.15,[0,.12,.5]],[8.9,[-.1,-.1,.48]],
     [9.8,[-.02,-.2,.14]],[10.2,[-.1,-.1,.49]],[10.6,[-.02,-.2,.14]],[11,[-.1,-.1,.49]],[11.4,[-.02,-.2,.14]],[11.8,[-.04,-.1,.28]],[12.2,[-.08,.08,.38]],[12.7,[.2,.06,.3]],[13.2,[.2,.02,.3]],[13.7,[.06,-.44,.2]],[14.2,[.08,-.46,.16]],[14.8,[.1,-.46,.02]],[PESCA,[.1,-.46,.02]]]);});
   // Na cabana: agacha e vira a bolsa.
   faz('despejar','ocioso',DESPEJA,40,(k,t)=>{const e=ch(t,[[0,0],[.45,1],[1.35,1],[DESPEJA,0]]);dobra(e,1.05,1.05);gira('Spine',X,.5*e);gira('Head',X,.12*e);const L=x=>[[0,null],[.45,[x,-.36,.34]],[.75,[x,-.2,.38]],[1.35,[x,-.2,.38]],[DESPEJA,null]];mao('Right',t,L(.05));mao('Left',t,L(-.05));});};}
 // Poderes: duração do gesto, momento em que ele acontece de verdade e inclinação da lança (0 em pé, 1,57 deitada para a frente).
 const PODERES={podOrdem:{d:2.3,hora:1.5,lan:[[0,.04],[.65,-.12],[1.3,-.12],[1.55,1.3],[1.95,1.3],[2.3,.04]]},podCura:{d:2.4,hora:.75,lan:[[0,.04],[2.4,.04]]},podEscudo:{d:2.2,hora:.82,lan:[[0,.04],[.45,-.15],[.82,.3],[1.65,.3],[2.2,.04]]},podFuria:{d:2.2,hora:.7},podBusca:{d:2.7,hora:.95,lan:[[0,.04],[.75,1.38],[2.1,1.38],[2.7,.04]]}};
 const varre=t=>Math.sin((sua(.75,1.2,t)-2*sua(1.2,1.8,t)+sua(1.85,2.2,t))*Math.PI/2);
 const _yx=Q();function lancaPoder(f){const p=PODERES[f.cur];if(!p||!p.lan||!f.lan)return;const t=f.acts[f.cur].time,L=p.lan;let i=0;while(i<L.length-2&&t>=L[i+1][0])i++;const a=L[i],b=L[i+1],g=a[1]+(b[1]-a[1])*sua(a[0],b[0],t),m=f.lan.parent;
  m.updateWorldMatrix(true,false);m.getWorldQuaternion(q3).invert();f.root.getWorldQuaternion(q4);if(f.cur==='podBusca')q4.multiply(_yx.setFromAxisAngle(_y,varre(t)*.6));f.lan.quaternion.copy(q3.multiply(q4).multiply(q1.setFromAxisAngle(X1,g)));}
 // Os 15 segundos da pesca. ch: valor no momento t, passando suave de ponto em ponto. FISGA: a força do puxão na vara.
 const PESCA=15,DESPEJA=1.8,sua=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);},ch=(t,L)=>{if(t<=L[0][0])return L[0][1];let i=0;while(i<L.length-2&&t>=L[i+1][0])i++;return L[i][1]+(L[i+1][1]-L[i][1])*sua(L[i][0],L[i+1][0],t);},
  FISGA=[[0,0],[.4,.45],[.75,-.25],[1.2,0],[3,0],[3.16,1],[3.6,.6],[4.2,.65],[4.5,1],[5.3,.2],[5.8,0]];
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
  for(const[n,incl,k]of[['guarda',.04,0],['atento',.1,0],['marchar',.12,.25],['correr',.95,.25],['sondar',.5,.08],['rastrear',.1,.45]]){if(!clips[n])continue;mx.stopAllAction();mx.clipAction(clips[n]).play();mx.setTime(clips[n].duration*k);o.updateMatrixWorld(true);enc.lan[n]=encaixe(o,'RightHand',mao().add(V(0,-.03,0)),Q().setFromEuler(new THREE.Euler(incl,0,0)));}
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
 // Leva a mão do braço k até o ponto T; o cotovelo dobra para o lado de N.
 function alcancar(k,T,N){k.a.updateWorldMatrix(true,true);S.setFromMatrixPosition(k.a.matrixWorld);E.setFromMatrixPosition(k.b.matrixWorld);P.copy(k.p).applyMatrix4(k.m.matrixWorld);
   const a=S.distanceTo(E),b=E.distanceTo(P);D.copy(T).sub(S);const d=Math.min(D.length(),(a+b)*.995);D.normalize();
   N.addScaledVector(D,-N.dot(D)).normalize();const x=(a*a-b*b+d*d)/(2*d),h=Math.sqrt(Math.max(0,a*a-x*x));
   virar(k.a,E.clone().sub(S),D.clone().multiplyScalar(x).addScaledVector(N,h));E.setFromMatrixPosition(k.b.matrixWorld);P.copy(k.p).applyMatrix4(k.m.matrixWorld);virar(k.b,P.clone().sub(E),T.clone().sub(E));}
 // Cotovelos para fora e um pouco para a frente.
 function segurar(f,c){c.updateWorldMatrix(true,false);for(const k of f.br)alcancar(k,T.set(k.s*ALCA,.1,0).applyMatrix4(c.matrixWorld),N.set(k.s,-.1,.45).transformDirection(c.matrixWorld));}
 // Apetrechos do pescador, em medidas do corpo dele: vara, linha, boia, peixe, rede de arremesso, anel na água e a bolsa.
 let gVara,gPeixe,gFio,gBoia,gRede,mRede,gChumbo,gAnel,gBolsa,gAlca;const q3=Q(),q4=Q(),X1=V(1,0,0),PP=V(0,0,0),A1=V(0,0,0),B1=V(0,0,0),FO=V(0,0,0);
 // Cada peixe da bolsa: posição e inclinação, com o rabo para fora.
 const NABOLSA=[[.03,.43,.05,2.7,.2],[-.08,.41,-.02,3.3,-.35],[.09,.4,-.06,3.0,.5],[-.02,.44,-.08,3.5,.1]];
 function apetrechos(f){if(f.vara)return f.vara;const h=[f.pu],mt=matV(),M=(g,m)=>{const o=new THREE.Mesh(g,m||mt);o.castShadow=true;o.visible=false;return o;};
  gVara=gVara||juntar([[cil(.02,.024,.8),CABO,.02],[cil(.013,.02,.9),0xc79a55,.86],[cil(.006,.013,.75),0xdcb878,1.68]]);
  if(!gPeixe){const c=new THREE.SphereGeometry(.1,10,8);c.scale(.5,1.6,1);const r=new THREE.ConeGeometry(.1,.14,4);r.scale(.35,1,1);gPeixe=juntar([[c,0x9cc4cf,-.15],[r,0x4f7f90,-.34]]);
   gFio=new THREE.CylinderGeometry(1,1,1,5).translate(0,-.5,0);gBoia=new THREE.SphereGeometry(.05,8,6);gAnel=new THREE.RingGeometry(.82,1,28).rotateX(-Math.PI/2);
   // Malha da rede: fios cruzados em losangos, do punho (alto) até os chumbos (baixo).
   const fi=[],pt=(n,k)=>{const r=n/6,a=(k+(n%2)/2)/20*Math.PI*2;fi.push(Math.sin(a)*Math.pow(r,.8),-r,Math.cos(a)*Math.pow(r,.8));};for(let n=0;n<6;n++)for(let k=0;k<20;k++)for(const l of[0,1]){pt(n,k);pt(n+1,n%2?k+l:k-l);}
   gRede=new THREE.BufferGeometry();gRede.setAttribute('position',new THREE.Float32BufferAttribute(fi,3));mRede=new THREE.LineBasicMaterial({color:0xfff0c8});
   gChumbo=new THREE.TorusGeometry(1,.022,5,24).rotateX(Math.PI/2);
   const b=new THREE.SphereGeometry(.24,14,10);{const q=b.attributes.position;for(let i=0;i<q.count;i++){const y=q.getY(i),a=Math.atan2(q.getZ(i),q.getX(i)),k=(y>0?1-y*1.1:1+Math.min(.12,-y*.6))*(1+.05*Math.sin(a*5+y*9));q.setXYZ(i,q.getX(i)*k,y<-.17?-.17:y,q.getZ(i)*k*.86);}b.computeVertexNormals();}
   gBolsa=juntar([[b,0xd6bd8c,.17],[cil(.185,.15,.07,12),0xe3cda0,.39],[new THREE.TorusGeometry(.155,.016,5,14).rotateX(Math.PI/2),0x8a5a34,.355]]);gAlca=new THREE.TorusGeometry(.2,.014,5,16,Math.PI).translate(0,.42,0);}
  const v=f.vara={m:M(gVara),chao:M(gVara),fio:M(gFio,new THREE.MeshBasicMaterial({color:0xf3ead2})),corda:M(gFio,new THREE.MeshBasicMaterial({color:0xcaa873})),peixe:M(gPeixe),boia:M(gBoia,toon({color:0xc2543f})),rede:new THREE.Group(),anel:M(gAnel,new THREE.MeshBasicMaterial({color:0xeaf7f4,transparent:true,depthWrite:false})),bolsa:new THREE.Group(),pr:[],pb:[]};
  v.fio.castShadow=v.anel.castShadow=v.boia.castShadow=false;v.m.scale.copy(f.mac.scale);f.mac.parent.add(v.m);if(h[0])v.m.position.fromArray(h[0]);else v.m.position.copy(f.mac.position);
  v.malha=new THREE.LineSegments(gRede,mRede);v.chumbo=new THREE.Mesh(gChumbo,toon({color:0x7a6a55}));v.rede.add(v.malha,v.chumbo);for(let k=0;k<3;k++){const o=new THREE.Mesh(gPeixe,mt);v.pr.push(o);v.rede.add(o);}
  const sc=new THREE.Mesh(gBolsa,mt);sc.castShadow=true;v.saco=sc;v.bolsa.add(sc,new THREE.Mesh(gAlca,toon({color:0x6b4526})));for(const[x,y,z,a,c]of NABOLSA){const o=new THREE.Mesh(gPeixe,mt);o.position.set(x,y,z);o.rotation.set(a,0,c);v.pb.push(o);v.bolsa.add(o);}
  v.rede.visible=v.bolsa.visible=false;f.root.add(v.chao,v.fio,v.corda,v.peixe,v.boia,v.rede,v.anel,v.bolsa);return v;}
 const punho=(f,i,o)=>f.root.worldToLocal(o.copy(f.br[i].p).applyMatrix4(f.br[i].m.matrixWorld));
 function esticar(m,a,b,r){D.copy(a).sub(b);const l=D.length();m.visible=l>.02;m.position.copy(a);m.scale.set(r,l,r);m.quaternion.setFromUnitVectors(_y,D.normalize());}
 function bolsa(v,n,x,y,z,rx,rz){v.bolsa.visible=true;v.bolsa.position.set(x,y,z);v.bolsa.rotation.set(rx||0,0,rz||0);const c=.72+.28*Math.min(1,n/4);v.saco.scale.set(c,1,c);v.pb.forEach((o,k)=>o.visible=k<n);}
 function limpa(f,v){f.mac.visible=f.pic.visible=f.pa.visible=false;v.on=true;for(const k of['m','chao','fio','corda','peixe','boia','rede','anel'])v[k].visible=false;}
 // De costas para a água: a bolsa pendurada no ombro direito, com a mão na alça. n: quantos peixes.
 const COSTAS=(f)=>{f.root.worldToLocal(FO.setFromMatrixPosition(f.br[1].a.matrixWorld));return[FO.x+.1,FO.y-.5,FO.z-.24];};
 function levarBolsa(f,n){const v=apetrechos(f);limpa(f,v);f.root.updateMatrixWorld(true);const b=COSTAS(f);bolsa(v,n,b[0],b[1],b[2],-.16,.05);
  T.set(FO.x+.02,FO.y+.02,FO.z+.16);f.root.localToWorld(T);alcancar(f.br[1],T,N.set(-.8,-.8,.2).transformDirection(f.root.matrixWorld));}
 function despejar(f){const v=apetrechos(f),t=f.acts.despejar.time,n=t<.8?4:t<1.05?2:0;limpa(f,v);const e=ch(t,[[0,0],[.45,1],[1.35,1],[DESPEJA,0]]),vi=ch(t,[[.5,0],[.8,1],[1.2,1],[1.5,0]]);bolsa(v,n,.02,.12+.3*vi+.45*(1-e),.5-.1*(1-e),1.9*vi,0);
  // Os peixes escorregam para o cesto.
  if(t>.75&&t<1.25){v.peixe.visible=true;v.peixe.position.set(.03,.55-1.1*(t-.75),.78);v.peixe.rotation.set(.8,0,t*6);}}
 function pescar(f){const v=apetrechos(f),t=f.acts.pescar.time;limpa(f,v);f.root.updateMatrixWorld(true);const agua=(.03-f.root.position.y)/f.root.scale.y,BX=.62,BZ=.02,boca=.5;
  // ---- Linha e fisgada
  if(t<6.1){v.m.visible=true;const y=ch(t,FISGA),luta=sua(3.2,3.5,t)*(1-sua(4.1,4.3,t)),belisca=t>2.2&&t<3?Math.max(0,Math.sin((t-2.2)*Math.PI*3.75)):0,e=.34+1.02*y+.09*luta*Math.sin(t*17)-.05*belisca-.9*sua(5.7,6.1,t);
   const M=v.m.parent;M.updateWorldMatrix(true,false);M.getWorldQuaternion(q3).invert();f.root.getWorldQuaternion(q4).multiply(q1.setFromAxisAngle(X1,Math.PI/2-e));v.m.quaternion.copy(q3.multiply(q4));v.m.updateMatrixWorld(true);
   if(t<5.6)alcancar(f.br[0],T.set(0,-.3,0).applyMatrix4(v.m.matrixWorld),N.set(1,-.6,.1).transformDirection(f.root.matrixWorld));
   f.root.worldToLocal(PP.set(0,2.05,0).applyMatrix4(v.m.matrixWorld));
   // Ponta da linha: voa para a frente, boia, afunda com o peixe, sai da água e vai para a bolsa.
   const ZA=2.35,chega=sua(.55,1.05,t);A1.set(PP.x,PP.y-.5-.3*(1-chega),PP.z-.2);B1.set(PP.x*.5+.42*luta*Math.sin((t-3.2)*7),agua-.07*belisca-.05*luta,ZA);A1.lerp(B1,chega);
   if(t>4.15){const sai=sua(4.15,4.55,t),vai=sua(4.7,5.3,t),cai=sua(5.25,5.5,t);B1.set(PP.x+.05*Math.sin(t*9),Math.max(agua,PP.y-1.05),PP.z);A1.lerp(B1,sai);B1.set(BX,boca+.75-.55*cai,BZ);A1.lerp(B1,vai);}
   const pego=t>3.05&&t<5.5;v.fio.visible=false;if(t<5.5)esticar(v.fio,PP,A1,.008);v.boia.visible=t<4.2;v.boia.position.set(A1.x,A1.y+(pego?.02:.03*Math.sin(t*3)),A1.z);
   v.peixe.visible=pego&&t>3.9;v.peixe.position.copy(A1);v.peixe.rotation.set(Math.sin(t*24)*.5*(1-sua(4.8,5.3,t)),0,Math.sin(t*19)*.25);
   const an=t>1&&t<1.7?[B1,(t-1)/.7,.35]:t>3&&t<4.4?[A1,((t-3)*2.2)%1,.55]:null;if(an&&t<4.2){v.anel.visible=true;v.anel.position.set(A1.x,agua+.03,ZA);v.anel.scale.setScalar(.1+an[2]*an[1]);v.anel.material.opacity=.85*(1-an[1]);}}
  else{v.chao.visible=true;v.chao.position.set(-.62,.05,-.75);v.chao.rotation.set(Math.PI/2,0,0);}
  // ---- Rede
  if(t>6.5&&t<13.5){punho(f,0,A1);punho(f,1,B1);PP.copy(A1).add(B1).multiplyScalar(.5);const Z=2.55;let s=ch(t,[[6.5,.05],[6.9,.13],[8.15,.16],[8.75,1.2],[9.8,1.15],[11.7,.36],[12.2,.27],[13.2,.2],[13.5,.05]]),h=ch(t,[[6.5,.3],[7,.72],[8.15,.7],[8.8,.4],[9.1,.3],[9.8,.12],[11.7,.55],[12.2,.7],[13.2,.55],[13.5,.2]]);
   const voa=sua(8.12,8.85,t),puxa=ch(t,[[9.8,0],[10.2,.3],[10.6,.33],[11,.62],[11.4,.66],[11.8,.95]]),tira=sua(11.7,12.2,t),bal=sua(12.2,12.7,t);
   T.set(0,agua+h*.95-.03*sua(9,9.8,t),Z);E.copy(PP);E.lerp(T,voa);E.y+=Math.sin(voa*Math.PI)*.75;if(t>9.8){E.z=Z+(.95-Z)*puxa;E.y=agua+.05+h*(.6+.4*puxa);}E.lerp(PP,tira);if(bal){T.set(BX-.02,boca+.62,BZ);E.lerp(T,bal);}
   v.rede.visible=true;v.rede.position.copy(E);v.rede.rotation.set(t<8.15?.5*sua(7.1,7.8,t)*(1-sua(7.8,8.1,t)):0,t*(voa>0&&voa<1?5:.0),bal*Math.sin(t*20)*.12);v.malha.scale.set(s,h,s);v.chumbo.scale.set(s,1,s);v.chumbo.position.y=-h;
   const cheia=t>10.3&&t<13.05;v.pr.forEach((o,k)=>{o.visible=cheia;const a=k*2.1+t*.6,c=Math.min(.5,s*.5);o.position.set(Math.cos(a)*c,-h*(.62+.1*k)+.05*Math.sin(t*15+k*2)+.12,Math.sin(a)*c);o.rotation.set(Math.sin(t*17+k*3)*.6+k,a,Math.sin(t*13+k)*.7);});
   if(t>8.12&&t<11.8){esticar(v.corda,PP,E,.011);}
   if(t>8.8&&t<9.9){const a=(t-8.8)/1.1;v.anel.visible=true;v.anel.position.set(0,agua+.03,Z);v.anel.scale.setScalar(1.1+a*.9);v.anel.material.opacity=.9*(1-a);}
   else if(t>10&&t<11.8){const a=((t-10)*1.4)%1;v.anel.visible=true;v.anel.position.set(0,agua+.03,E.z);v.anel.scale.setScalar(s*(.8+a*.6));v.anel.material.opacity=.6*(1-a);}}
  // ---- Bolsa: no chão ao lado dele e, no fim, nas costas.
  {const n=t<5.45?0:t<13?1:4,sobe=sua(14.2,14.85,t);let x=BX,y=0,z=BZ;if(sobe){const b=COSTAS(f);x+=(b[0]-x)*sobe;y=b[1]*sobe+Math.sin(sobe*Math.PI)*.12;z+=(b[2]-z)*sobe;}bolsa(v,n,x,y,z,-.16*sobe,.05*sobe);if(t>14.6)v.chao.visible=false;}}
 function guardarVara(f){const v=f.vara;limpa(f,v);v.on=false;v.bolsa.visible=false;f.mac.visible=true;}
 function naCabeca(f,c,enc){por(c,enc.cesto);osso(f.rig,'Head').add(c);}
 // Lança nos movimentos de marcha e guarda; espada na luta. Na queda fica como estava.
 function arma(f,n,enc){if(/^cair/.test(n))return;const e=enc.lan[n];f.lan.visible=!!e;f.esp.visible=!e;if(e){if(!f.pu)f.lan.position.copy(e.p);f.lan.quaternion.copy(e.q);}}
 return{limpar,guarda,aprumar,explorar,medir,montar,mirar,cesto,segurar,pescar,despejar,levarBolsa,guardarVara,PESCA,DESPEJA,PODERES,lancaPoder,naCabeca,arma,osso};
};
