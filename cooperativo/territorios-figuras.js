// Figuras negras da Tróade: corpos simples, como nos vasos, desenhados direto sobre o esqueleto animado (assets/tropa).
// Guerreiros são figuras negras com linhas de barro; heróis e trabalhadores têm pele de barro, como nos retratos dos reis.
// A cor do povo aparece na crista, no escudo, na barra da saia e no manto. Cada herói tem corpo próprio (HEROIS).
window.FIGURAS=function(toon){
 const NEGRO=0x2b1c16,BARRO=0xc8673a,OCRE=0xdda743,COURO=0x5a321e,CAB=0x3a241a,LINHO=0xf1e2c3,BRONZE=0xa9713a,BARROC=0xc47a4e,V=(x,y,z)=>new THREE.Vector3(x,y,z);
 const GEO={},MTR={},UV0=[.998,.002],sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
 // Escudo: o medalhão do povo num canto da textura; o resto dela é branco, para o corpo usar só a cor do vértice.
 function material(povo,cor){if(MTR[povo])return MTR[povo];
  const cv=document.createElement('canvas');cv.width=cv.height=512;const x=cv.getContext('2d'),disco=()=>{x.beginPath();x.arc(116,116,112,0,7);};x.fillStyle='#fff';x.fillRect(0,0,512,512);x.fillStyle='#'+new THREE.Color(cor).getHexString();disco();x.fill();
  // Couro de boi do escudo de Ájax.
  x.fillStyle='#f1e2c3';x.fillRect(250,4,232,240);x.fillStyle='#2b1c16';for(const[a,b,r]of[[285,40,38],[320,70,30],[440,50,34],[465,90,30],[365,125,30],[395,150,34],[275,170,36],[300,205,30],[450,195,38],[420,225,26],[262,110,20]]){x.beginPath();x.ellipse(a,b,r,r*.8,a,0,7);x.fill();}x.clearRect(484,0,28,250);x.fillStyle='#fff';x.fillRect(482,0,30,512);x.fillRect(0,244,512,268);
  // Barra dos mantos: grega, ondas ou palmetas, conforme o povo.
  x.fillStyle='#dda743';x.fillRect(0,300,512,64);x.fillStyle=x.strokeStyle='#2b1c16';x.fillRect(0,304,512,4);x.fillRect(0,356,512,4);x.lineWidth=6;
  for(let i=0;i<512;i+=64){x.beginPath();if(povo==='fti'){x.arc(i+34,336,12,Math.PI*.2,Math.PI*1.9,true);x.moveTo(i,350);x.quadraticCurveTo(i+18,350,i+22,332);}else if(povo==='sal'||povo==='ita'){for(let k=-2;k<3;k++){x.moveTo(i+32,350);x.lineTo(i+32+Math.sin(k*.55)*30,350-Math.cos(k*.55)*32);}}else{x.moveTo(i,348);x.lineTo(i+50,348);x.lineTo(i+50,318);x.lineTo(i+14,318);x.lineTo(i+14,335);x.lineTo(i+34,335);}x.stroke();}
  const t=new THREE.CanvasTexture(cv);t.anisotropy=4;const im=new Image();im.onload=()=>{x.save();disco();x.clip();x.drawImage(im,0,0,232,232);x.restore();t.needsUpdate=true;};im.src='assets/ceramica/povo-'+povo+'.webp';
  return MTR[povo]=toon({map:t,vertexColors:true,skinning:true,side:THREE.DoubleSide});}
 // cab: cabelo; cor: cor do cabelo; barba: tamanho; couro: peito de bronze ou pano; manto: túnica drapeada; longo: saia até as canelas.
 const HEROIS={
  chefe:{cor:0x40353a,cab:'longo',barba:1.5,peito:'pano',faixa:1,saia:'longa',capa:1},
  menelau:{cor:0xa8592a,cab:'curto',barba:.95,peito:'bronze',saia:'tiras',capa:1},
  ajax:{cor:0x2b1c16,cab:'cacho',barba:1.15,peito:'ombro',faixa:1,saia:'pano',torre:1,largo:1.16},
  aquiles:{cor:0xdda743,cab:'solto',barba:0,peito:'bronze',saia:'pano',capa:1,ouro:1},
  odisseu:{cor:0x4a2c1c,cab:'cacho',barba:1,peito:'pano',faixa:1,saia:'pano',capa:.62,gorro:1},
  heitor:{cor:0x2b1c16,elmo:1,peito:'bronze',saia:'tiras',capa:1}};
 function desenhar(tp,cor,esq){
  const P=[],N=[],C=[],U=[],SI=[],SW=[],ix=n=>esq.bones.findIndex(b=>b.name.endsWith(n)),pos={},c=new THREE.Color();
  esq.bones.forEach((b,i)=>{pos[b.name.replace(/^.*?mixamorig:?/,'')]=new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(esq.boneInverses[i]).invert());});
  const O=n=>pos[n].clone(),IX={};for(const n in pos)IX[n]=ix(n);
  // Põe uma geometria na malha. 'osso' é um nome, ou uma função do ponto que devolve [[osso, peso], ...].
  function por(g0,cr,osso,m){const g=g0.index?g0.toNonIndexed():g0;if(m)g.applyMatrix4(m);const p=g.attributes.position,n=g.attributes.normal,uv=g.userData.uv;c.setHex(cr);
   for(let i=0;i<p.count;i++){const v=V(p.getX(i),p.getY(i),p.getZ(i));P.push(v.x,v.y,v.z);N.push(n.getX(i),n.getY(i),n.getZ(i));C.push(c.r,c.g,c.b);if(uv)U.push(uv[i*2],uv[i*2+1]);else U.push(...UV0);
    const w=typeof osso==='string'?[[osso,1]]:osso(v);for(let k=0;k<4;k++){SI.push(w[k]?IX[w[k][0]]:0);SW.push(w[k]?w[k][1]:0);}}}
  const M=(p,q,s)=>new THREE.Matrix4().compose(p,q||new THREE.Quaternion(),s||V(1,1,1)),EIXO=V(0,1,0);
  const seg=(a,b,r0,r1,cr,osso,n)=>{const d=b.clone().sub(a);por(new THREE.CylinderGeometry(r1,r0,d.length(),n||8,1),cr,osso,M(a.clone().add(b).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(EIXO,d.normalize())));};
  const bola=(p,r,cr,osso,s)=>por(new THREE.SphereGeometry(r,9,7),cr,osso,M(p,null,s));
  const tira=(a,b)=>[a*.93,1-(301+62*b)/512];
  // Volume por anéis [y, centro z, raio x, raio z]; entre dois anéis pode mudar a cor.
  function aneis(L,cores,osso,cx,n,barra){n=n||12;for(let j=0;j<L.length-1;j++){const q=[];for(let i=0;i<n;i++){const pt=(l,k)=>{const a=k/n*Math.PI*2;return[cx+Math.sin(a)*l[2],l[0],l[1]+Math.cos(a)*l[3]];};const A=pt(L[j],i),B=pt(L[j],i+1),D=pt(L[j+1],i),E=pt(L[j+1],i+1);q.push(...A,...B,...E,...A,...E,...D);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(q,3));const nr=[];for(let i=0;i<q.length;i+=3){const v=V((q[i]-cx),0,q[i+2]-L[j][1]).normalize();nr.push(v.x,.15,v.z);}g.setAttribute('normal',new THREE.Float32BufferAttribute(nr,3));if(barra===j){const u=[];for(let i=0;i<n;i++)u.push(...tira(i/n,0),...tira((i+1)/n,0),...tira((i+1)/n,1),...tira(i/n,0),...tira((i+1)/n,1),...tira(i/n,1));g.userData.uv=u;}por(g,Array.isArray(cores)?cores[j]:cores,osso);}}
  const H=HEROIS[tp],heroi=!!H,povo=tp==='aqueu',X=O('Hips').x,cab=O('Head'),cy=cab.y+.125,cz=cab.z+.035,PELE=heroi||povo?BARROC:NEGRO,lg=H&&H.largo||1,bronze=H&&H.ouro?OCRE:BRONZE;
  // Pernas: caneleiras de metal nos heróis, filete de barro nos guerreiros, sandálias escuras em todos.
  for(const s of['Left','Right']){const q=O(s+'UpLeg'),j=O(s+'Leg'),t=O(s+'Foot'),d=O(s+'ToeBase'),cn=heroi&&H.saia!=='longa'&&!H.torre&&!H.gorro?bronze:PELE;
   const qa=q.clone().lerp(j,.42);seg(qa,j,.074*lg,.06*lg,PELE,s+'UpLeg');bola(qa,.074*lg,PELE,s+'UpLeg');bola(j,.062*lg,cn,s+'Leg');const m=j.clone().lerp(t,.35);seg(j,m,.058*lg,.068*lg,cn,s+'Leg');seg(m,t,.068*lg,.042,cn,s+'Leg');
   if(!povo&&(cn!==PELE||!heroi))seg(j.clone().lerp(t,.1),j.clone().lerp(t,.16),.071,.074,heroi?NEGRO:BARRO,s+'Leg');else seg(j.clone().lerp(t,.72),j.clone().lerp(t,.8),.056,.054,COURO,s+'Leg');
   const f=d.clone().sub(t).setY(0).normalize();por(new THREE.SphereGeometry(1,8,6),povo||heroi?COURO:NEGRO,s+'Foot',M(V(t.x,.05,t.z).add(f.clone().multiplyScalar(.075)),new THREE.Quaternion().setFromUnitVectors(V(0,0,1),f),V(.055,.05,.135)));}
  // Braços. Ájax luta com o ombro direito nu.
  const peito=povo?LINHO:!heroi?(tp==='troiano'?cor:NEGRO):H.peito==='bronze'?bronze:cor;
  for(const s of['Left','Right']){const o=O(s+'Shoulder'),a=O(s+'Arm'),e=O(s+'ForeArm'),h=O(s+'Hand'),nu=H&&H.peito==='ombro'&&s==='Right',om=nu?PELE:povo||heroi?peito:NEGRO,mg=povo||heroi&&H.peito==='pano'?peito:PELE;
   seg(o,a,.07*lg,.075*lg,om,s+'Shoulder');bola(a,.082*lg,om,s+'Arm');seg(a,e,(mg===PELE?.066:.076)*lg,.054*lg,mg,s+'Arm');bola(e,.053*lg,PELE,s+'ForeArm');seg(e,h,.052*lg,.038*lg,PELE,s+'ForeArm');
   if(!povo)seg(e.clone().lerp(h,.6),e.clone().lerp(h,.86),.05*lg,.046*lg,heroi?(H.gorro||H.torre?COURO:bronze):BARRO,s+'ForeArm');const k=h.clone().sub(e).normalize();bola(h.clone().add(k.multiplyScalar(.04)),.05*lg,PELE,s+'Hand',V(.85,1.1,1));}
  // Tronco: passa macio de um osso da coluna para o outro.
  const CO=['Hips','Spine','Spine1','Spine2'],YC=CO.map(n=>pos[n].y),tr=v=>{if(v.y<=YC[0])return[[CO[0],1]];for(let i=0;i<3;i++)if(v.y<YC[i+1]){const t=sm(YC[i],YC[i+1],v.y);return[[CO[i],1-t],[CO[i+1],t]];}return[[CO[3],1]];};
  const Z0=O('Hips').z+.005,Z2=O('Spine2').z+.01,filete=heroi?(H.peito==='bronze'?NEGRO:peito):BARRO,cinto=povo?cor:heroi?(H.peito==='bronze'?OCRE:COURO):BARRO,gola=povo?LINHO:heroi?(H.peito==='bronze'?OCRE:peito):BARRO,ab=PELE;
  aneis([[.935,Z0,.13,.095],[.95,Z0,.148,.11],[.985,Z0,.155,.117],[1.0,Z0,.146,.11],[1.09,Z2,.17,.12],[1.105,Z2,.172,.121],[1.19,Z2,.196,.125],[1.255,Z2,.19,.115],[1.31,Z2,.1,.085],[1.33,Z2,.062,.062]].map(l=>[l[0],l[1],l[2]*lg,l[3]*lg]),[peito,cinto,peito,peito,povo?LINHO:filete,peito,peito,peito===cor&&heroi&&H.peito==='ombro'?ab:peito,gola],tr,X);
  seg(V(X,1.28,Z2),V(X,cab.y+.06,cab.z+.01),.058*lg,.052*lg,PELE,'Neck');
  // Músculos da couraça, em duas linhas, e o broche que prende o manto.
  if(heroi&&H.peito==='bronze'){for(const k of[-1,1])por(new THREE.TorusGeometry(.062,.007,4,10,Math.PI),NEGRO,tr,M(V(X+k*.068,1.17,Z2+.121),new THREE.Quaternion().setFromEuler(new THREE.Euler(.05,k*.3,Math.PI)),V(1,.6,1)));por(new THREE.BoxGeometry(.008,.13,.01),NEGRO,tr,M(V(X,1.07,Z2+.122)));}
  if(heroi&&H.capa)por(new THREE.CylinderGeometry(.036,.036,.02,12),OCRE,'Spine2',M(V(X-.1,1.262,Z2+.1),new THREE.Quaternion().setFromEuler(new THREE.Euler(1.2,0,0))));
  // Faixa bordada atravessada no peito, do ombro esquerdo ao quadril direito.
  if(heroi&&H.faixa){const n=20,q=[],nr=[],u=[],pt=(k,b)=>{const a=k/n*Math.PI*2,y=1.12+Math.sin(a)*.115+b*.075,l=1+sm(.95,1.15,y)*.22;return V(X+Math.sin(a)*.166*l*lg,y,Z2+Math.cos(a)*.128*lg);};for(let k=0;k<n;k++){for(const[a,b]of[[k,0],[k+1,0],[k+1,1],[k,0],[k+1,1],[k,1]]){const v=pt(a,b);q.push(v.x,v.y,v.z);nr.push(Math.sin(a/n*6.283),0,Math.cos(a/n*6.283));u.push(...tira(a/n*.5,1-b));}}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(q,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nr,3));g.userData.uv=u;por(g,0xffffff,tr);}
  // Saia: a barra acompanha as pernas.
  const saia=v=>{const t=.95*sm(.95,.78,v.y),e=sm(-.1,.1,v.x-X);return t<.01?[['Hips',1]]:[['Hips',1-t],['LeftUpLeg',t*e],['RightUpLeg',t*(1-e)]];};
  const SA=[[.965,Z0,.158*lg,.122*lg],[.86,Z0,.215*lg,.178*lg],[.72,Z0,.238*lg,.205*lg],[.665,Z0,.25*lg,.218*lg],[.64,Z0,.254*lg,.222*lg]];
  if(!heroi)aneis(SA,[povo?LINHO:NEGRO,povo?LINHO:NEGRO,cor,povo?LINHO:OCRE],saia,X,14);
  else if(H.saia==='tiras'){aneis(SA.slice(0,3),[cor,cor],saia,X,14);for(let i=0;i<16;i++){const a=i/16*Math.PI*2,y0=.93,y1=.655,p=(y,r)=>V(X+Math.sin(a)*r,y,Z0+Math.cos(a)*r*.86),A=p(y0,.178),B=p(y1,.262);const g=new THREE.BoxGeometry(.058,A.distanceTo(B),.012);por(g,i%2?COURO:LINHO,saia,M(A.clone().add(B).multiplyScalar(.5),new THREE.Quaternion().setFromAxisAngle(EIXO,a).multiply(new THREE.Quaternion().setFromAxisAngle(V(1,0,0),-.3))));}}
  else if(H.saia==='longa')aneis([SA[0],SA[1],[.7,Z0,.235,.21],[.5,Z0,.262,.24],[.42,Z0,.272,.25]],[cor,cor,cor,0xffffff],saia,X,16,3);
  else aneis([SA[0],SA[1],[.7,Z0,.243*lg,.21*lg],[.61,Z0,.256*lg,.226*lg]],[cor,cor,0xffffff],saia,X,16,2);
  // Cabeça.
  const elip=(x,y,z,a,b,c,cr,n)=>por(new THREE.SphereGeometry(1,n||9,n?n-2:7),cr,'Head',M(V(cab.x+x,cy+y,cz+z),null,V(a,b,c))),em=(g,x,y,z,cr,q)=>por(g,cr,'Head',M(V(cab.x+x,cy+y,cz+z),q&&new THREE.Quaternion().setFromEuler(new THREE.Euler(...q))));
  if(!povo&&!heroi||heroi&&H.elmo){const met=heroi?bronze:NEGRO;
   elip(0,.025,-.005,.112,.135,.135,met,12);por(new THREE.CylinderGeometry(.104,.082,.15,10,1),met,'Head',M(V(cab.x,cy-.07,cz+.012),null,V(1,1,1.2)));
   // Abertura do elmo coríntio em T e o filete da testa.
   for(const k of[-1,1])em(new THREE.BoxGeometry(.044,.022,.02),k*.042,-.002,.112,heroi?NEGRO:BARROC,[0,k*.38,k*.15]);em(new THREE.BoxGeometry(.02,.1,.03),0,-.08,.112,heroi?NEGRO:BARROC);em(new THREE.BoxGeometry(.14,.013,.03),0,.05,.122,heroi?OCRE:BARRO);
   // Crista em arco, da testa à nuca; a de Heitor é mais alta e cai pelas costas.
   const arco=(ri,re,cr,l,fim)=>{const z=new THREE.Shape();z.absarc(0,0,re,.35,fim,false);z.absarc(0,0,ri,fim,.35,true);const g=new THREE.ExtrudeGeometry(z,{depth:l,bevelEnabled:false,curveSegments:10});g.translate(0,0,-l/2);g.rotateY(-Math.PI/2);em(g,0,.02,-.005,cr);};
   const r=.13,re=heroi?.315:.25;arco(r,.156,OCRE,.05,3.5);arco(.156,re,cor,.062,heroi?3.75:3.5);
   if(heroi)seg(V(cab.x,cy-.06,cz-.24),V(cab.x,cy-.36,cz-.27),.055,.018,cor,'Head',6);
  }else if(povo){
   elip(0,0,0,.092,.122,.112,PELE,12);elip(0,.035,-.03,.1,.108,.11,CAB);elip(0,-.075,.05,.066,.056,.066,CAB);for(const k of[-1,1])em(new THREE.BoxGeometry(.022,.012,.012),k*.036,.012,.106,NEGRO);em(new THREE.ConeGeometry(.018,.05,5),0,-.012,.115,PELE);
   em(new THREE.CylinderGeometry(.2,.232,.02,16),0,.082,-.015,OCRE);em(new THREE.CylinderGeometry(.075,.114,.09,12),0,.13,-.015,OCRE);em(new THREE.CylinderGeometry(.117,.119,.024,12),0,.1,-.015,cor);
  }else{const C2=H.cor,cachos=(L,r)=>L.forEach(([x,y,z])=>elip(x,y,z,r,r,r,C2,6));
   elip(0,0,0,.094,.124,.114,PELE,12);em(new THREE.ConeGeometry(.02,.055,5),0,-.012,.118,PELE);for(const k of[-1,1]){em(new THREE.BoxGeometry(.024,.012,.012),k*.037,.01,.108,NEGRO);em(new THREE.BoxGeometry(.04,.012,.02),k*.038,.036,.106,C2,[0,k*.3,-k*.12]);}
   elip(0,.045,-.035,.106,.105,.112,C2,12);
   if(H.barba){const b=H.barba;elip(0,-.09,.05,.078,.05+.022*b,.07,C2);if(b>1.3){elip(0,-.16,.07,.062,.085,.052,C2);elip(0,-.22,.07,.036,.06,.034,C2);}for(const k of[-1,1])elip(k*.072,-.055,.02,.03,.06,.05,C2);}
   if(H.cab==='longo'||H.cab==='solto'){const f=H.cab==='solto'?1:.75;elip(0,-.06,-.095,.105,.14,.06,C2);elip(0,-.2*f,-.115,.095*f+.01,.13,.045,C2);for(const k of[-1,1]){elip(k*.088,-.05,-.03,.034,.12,.05,C2);if(f===1){elip(k*.1,-.17,.0,.03,.1,.035,C2);elip(k*.062,.085,.055,.05,.032,.05,C2);}}}
   else if(H.cab==='cacho'){const L=[];for(let i=0;i<9;i++){const a=(i/8-.5)*4.2+Math.PI;L.push([Math.sin(a)*.1,-.035,Math.cos(a)*.1-.02]);if(!H.gorro)L.push([Math.sin(a+.2)*.092,.065,Math.cos(a+.2)*.09-.02]);}for(let i=0;i<5;i++)L.push([(i-2)*.038,H.gorro?.062:.1,.078-Math.abs(i-2)*.012]);if(!H.gorro)L.push([0,.15,-.02],[.045,.14,.01],[-.045,.14,-.03]);cachos(L,.034);const B=[];for(let i=0;i<7;i++)B.push([(i-3)*.026,-.115-.012*(3-Math.abs(i-3)),.09-Math.abs(i-3)*.014]);cachos(B,.027);}
   else{elip(0,-.05,-.08,.1,.09,.06,C2);for(const k of[-1,1])elip(k*.05,.1,.045,.055,.035,.055,C2);}
   if(tp==='chefe'){em(new THREE.CylinderGeometry(.124,.118,.05,18,1,true),0,.07,-.022,OCRE,[-.12,0,0]);for(let i=0;i<9;i++){const a=(i-4)*.42;em(new THREE.ConeGeometry(.02,.055,4),Math.sin(a)*.12,.118-Math.cos(a)*-.012,Math.cos(a)*.12-.022,OCRE);}}
   if(tp==='aquiles'||tp==='menelau')em(new THREE.CylinderGeometry(.117,.115,.018,18,1,true),0,.062,-.022,OCRE,[-.12,0,0]);
   if(H.gorro){const g=new THREE.SphereGeometry(1,12,8,0,Math.PI*2,0,Math.PI*.55);g.scale(.124,.15,.128);em(g,0,.055,-.03,0x8a4a24,[-.15,0,0]);elip(0,.19,-.05,.06,.055,.07,0x8a4a24);elip(0,.2,-.1,.036,.036,.05,0x8a4a24);}
  }
  // Manto preso nos ombros, com a barra bordada do povo.
  if(heroi&&H.capa){const la=8,al=8,co=.98*H.capa,pt=(i,j)=>{const u=i/la*2-1,v=j/al;return V(X+u*(.17+.13*v),1.27-v*co,Z2-.115-.1*v-.05*Math.sin(v*3)+Math.abs(u)**3*.09+.018*Math.cos(u*9)*v);},w=v=>{const t=sm(1.2,.75,v.y),l=.35*sm(.8,.3,v.y),e=sm(-.12,.12,v.x-X);return[['Spine2',1-t],['Hips',t*(1-l)],['LeftUpLeg',t*l*e],['RightUpLeg',t*l*(1-e)]];};
   for(let j=0;j<al;j++){const q=[],u=[];for(let i=0;i<la;i++)for(const[a,b]of[[i,j],[i,j+1],[i+1,j+1],[i,j],[i+1,j+1],[i+1,j]]){const k=pt(a,b);q.push(k.x,k.y,k.z);u.push(...tira(a/la,b-j));}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(q,3));g.computeVertexNormals();if(j===al-1)g.userData.uv=u;por(g,j===al-1?0xffffff:cor,w);}}
  // Escudo redondo no antebraço esquerdo.
  if(H&&H.torre){const n=V(.938,.149,.314).normalize(),vy=V(-.073,.968,-.24).normalize(),vx=new THREE.Vector3().crossVectors(vy,n).normalize(),ce=V(.39,.8,-.035),A=.29,B=.52,nx=8,ny=10;
   const pt=(i,j,o)=>{const u=i/nx*2-1,v=j/ny*2-1,k=v>.55?Math.sqrt(1-((v-.55)/.45)**2*.8):1;return ce.clone().addScaledVector(vx,u*A*k).addScaledVector(vy,v*B).addScaledVector(n,.07-.12*u*u+o);};
   for(const[o,emb]of[[0,1],[-.018,0]]){const q=[],uv=[],nr=[];for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(const[a,b]of[[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]){const p=pt(a,b,o);q.push(p.x,p.y,p.z);uv.push((252+228*a/nx)/512,1-(8+232*(1-b/ny))/512);const m=n.clone().addScaledVector(vx,(a/nx*2-1)*.7);nr.push(m.x,m.y,m.z);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(q,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nr,3));if(emb)g.userData.uv=uv;por(g,emb?0xffffff:COURO,'LeftForeArm');}
   const bd=[];for(let i=0;i<=nx;i++)bd.push([i,0]);for(let j=1;j<=ny;j++)bd.push([nx,j]);for(let i=nx-1;i>=0;i--)bd.push([i,ny]);for(let j=ny-1;j>=0;j--)bd.push([0,j]);for(let i=0;i<bd.length-1;i++)seg(pt(...bd[i],0),pt(...bd[i+1],0),.017,.017,OCRE,'LeftForeArm',5);
  }else if(!povo){const n=V(.938,.149,.314).normalize(),vy=V(-.073,.968,-.24).normalize(),vx=new THREE.Vector3().crossVectors(vy,n).normalize(),ce=V(.372,.86,-.035),R=H&&H.gorro?.29:heroi?.36:.335,Q=28,disco=(r0,r1,h0,h1,cr,emb)=>{const q=[],uv=[];for(let i=0;i<Q;i++){const f=(r,h,k)=>{const a=k/Q*Math.PI*2,p=ce.clone().addScaledVector(vx,Math.sin(a)*r).addScaledVector(vy,Math.cos(a)*r).addScaledVector(n,h);q.push(p.x,p.y,p.z);const g=.21875*r/(R*.86);uv.push(.2266+Math.sin(a)*g,.7734+Math.cos(a)*g);};f(r0,h0,i);f(r1,h1,i);f(r1,h1,i+1);f(r0,h0,i);f(r1,h1,i+1);f(r0,h0,i+1);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(q,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(q.map((_,i)=>n.getComponent(i%3)),3));if(emb)g.userData.uv=uv;por(g,cr,'LeftForeArm');};
   disco(0,R*.86,.05,.03,0xffffff,true);disco(R*.86,R*.9,.034,.036,OCRE);disco(R*.9,R,.036,.012,NEGRO);disco(R,0,.012,-.004,NEGRO);}
  const g=new THREE.BufferGeometry(),F=(k,a,n)=>g.setAttribute(k,new THREE.Float32BufferAttribute(a,n));F('position',P,3);F('normal',N,3);F('color',C,3);F('uv',U,2);g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(SI,4));F('skinWeight',SW,4);g.boundingSphere=new THREE.Sphere(V(0,.9,0),1.9);return g;}
 // Repouso do trabalhador: braços soltos ao lado do corpo, no ponto médio do balanço da caminhada.
 function soltarBracos(ocioso,andar){for(const t of ocioso.tracks){if(!/(Shoulder|Arm|Hand)\.quaternion$/.test(t.name))continue;const a=andar.tracks.find(x=>x.name===t.name);if(!a)continue;
   const i=a.createInterpolant(new Float32Array(4)),q=new THREE.Quaternion().fromArray(i.evaluate(0)),r=new THREE.Quaternion().fromArray(i.evaluate(andar.duration/2));q.slerp(r,.5);for(let k=0;k<t.values.length;k+=4)q.toArray(t.values,k);}}
 return{soltarBracos,material,geometria:(tp,povo,cor,esq)=>GEO[tp+povo]||(GEO[tp+povo]=desenhar(tp,cor,esq)),NEGRO,BARRO,OCRE,LINHO,BRONZE};
};
