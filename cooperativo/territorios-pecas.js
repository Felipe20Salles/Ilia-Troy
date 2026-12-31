// Construções da Tróade feitas a partir dos desenhos aprovados (assets/construcoes). Cada arquivo é aberto uma vez e repetido no mapa.
// Se um arquivo não carregar, fica a construção simples de antes.
window.PECAS3D=function(toon){
 const arq={},mats={};let tom;
 // Sombra macia, a mesma ideia das figuras: a sombra em degraus apagaria a pintura.
 function macio(){if(!tom){const n=32,d=new Uint8Array(n);for(let i=0;i<n;i++){const x=Math.min(1,Math.max(0,(i/(n-1)-.25)/.6));d[i]=140+115*x*x*(3-2*x);}tom=new THREE.DataTexture(d,n,1,THREE.LuminanceFormat);tom.minFilter=tom.magFilter=THREE.LinearFilter;tom.needsUpdate=true;}return tom;}
 const abrir=n=>arq[n]||(arq[n]=new Promise((ok,no)=>{if(!THREE.GLTFLoader)return no();new THREE.GLTFLoader().load('assets/construcoes/'+n+'.glb',g=>{let m=null;g.scene.updateMatrixWorld(true);g.scene.traverse(o=>{if(o.isMesh)m=o;});if(!m)return no();
  m.geometry.applyMatrix4(m.matrixWorld);m.geometry.computeBoundingBox();const t=m.material.map;t.encoding=THREE.LinearEncoding;t.anisotropy=4;t.needsUpdate=true;ok({geo:m.geometry,map:t,cx:m.geometry.boundingBox});},undefined,no);}));
 // O roxo da pintura vira a cor do povo; o resto fica igual.
 const TINGE='#include <map_fragment>\n{float mr=smoothstep(.03,.09,min(diffuseColor.r,diffuseColor.b)-diffuseColor.g);float lz=dot(diffuseColor.rgb,vec3(.3,.59,.11))/.4;diffuseColor.rgb=mix(diffuseColor.rgb,min(corPovo*lz,vec3(1.)),mr);}';
 function material(n,p,cor){const k=n+'|'+(cor??'');if(!mats[k]){const m=mats[k]=toon({map:p.map,side:THREE.DoubleSide,gradientMap:macio()});if(cor!=null){const c={value:new THREE.Color(cor)};m.onBeforeCompile=s=>{s.uniforms.corPovo=c;s.fragmentShader='uniform vec3 corPovo;\n'+s.fragmentShader.replace('#include <map_fragment>',TINGE);};}}return mats[k];}
 // Troca o conteúdo do grupo pela peça. o: cor, larg (tamanho no eixo x), giro, y, feito(caixa).
 function por(g,n,o={}){return abrir(n).then(p=>{for(const c of g.children)c.visible=false;const m=new THREE.Mesh(p.geo,material(n,p,o.cor)),e=o.alt?o.alt/(p.cx.max.y-p.cx.min.y):(o.larg||1)/(p.cx.max.x-p.cx.min.x);m.scale.setScalar(e);m.rotation.y=o.giro||0;m.position.y=o.y||0;m.castShadow=m.receiveShadow=true;g.add(m);if(o.feito)o.feito(m,(p.cx.max.y-p.cx.min.y)*e);return m;}).catch(()=>{});}
 // A mesma peça repetida muitas vezes num desenho só (casas e trechos de muralha). lista: {x,y,z,giro,larg}.
 function varias(g,n,lista){return abrir(n).then(p=>{for(const c of g.children)c.visible=false;const m=new THREE.InstancedMesh(p.geo,material(n,p),lista.length),o=new THREE.Object3D();o.rotation.order='YXZ';const w=p.cx.max.x-p.cx.min.x;lista.forEach((l,i)=>{o.position.set(l.x,l.y,l.z);o.rotation.set(0,l.giro||0,l.tomba||0);o.scale.setScalar(l.larg/w);o.updateMatrix();m.setMatrixAt(i,o.matrix);});m.castShadow=m.receiveShadow=true;m.frustumCulled=false;g.add(m);}).catch(()=>{});}
 // Escudo do rei, pendurado na porta da tenda por cima do que veio pintado (a nau é o símbolo de Ítaca).
 const discos={};function escudo(arquivo,raio,pos,nor){const mt=discos[arquivo]||(discos[arquivo]=toon({map:new THREE.TextureLoader().load(arquivo),gradientMap:macio()})),m=new THREE.Mesh(new THREE.CircleGeometry(raio,28),mt);m.position.set(...pos);m.lookAt(pos[0]+nor[0],pos[1]+nor[1],pos[2]+nor[2]);return m;}
 return{por,varias,escudo};
};
