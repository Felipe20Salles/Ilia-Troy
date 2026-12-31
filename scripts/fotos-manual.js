// Fotos do manual da Tróade, tiradas do próprio jogo. Rodar no Playwright (browser_run_code) com `npm run preview` ligado;
// salva os originais em .playwright-mcp/manual-*.png, e scripts/fotos-manual.py os converte para cooperativo/assets/manual.
async (page) => {
 const er=[];page.on('pageerror',e=>er.push(String(e).slice(0,300)));
 await page.setViewportSize({width:1200,height:900});
 await page.addInitScript(()=>localStorage.setItem('ilia-graficos-v1','bonito'));
 await page.goto('http://127.0.0.1:4180/cooperativo/territorios.html');await page.waitForTimeout(5000);
 await page.addStyleTag({content:'body>*:not(#gl):not(:has(#gl)){visibility:hidden!important}.lbl,[class*=tag]{visibility:hidden!important}'});
 await page.evaluate(()=>{TERR.escolher('esp');for(const r of TERR.REG)r.explorado=true;});await page.waitForTimeout(3500);
 const alvos=await page.evaluate(()=>{const T=TERR,o=[],R=T.REG,t=x=>R.find(r=>r.tipo===x&&!r.camp&&r.dono!=='t')||R.find(r=>r.tipo===x),c=R.find(r=>r.camp==='esp');T.S.vel=0;
  const poe=(tipo,r)=>{const s=r.slot.filter(q=>!q.b).sort((a,b)=>tipo==='quartel'?b.z-a.z:0)[0];if(!s)return;r.dono='esp';T.construir(r,s,tipo,true);o.push(['ed-'+tipo,s.x,s.z,tipo==='rei'?13:tipo==='torre'?17:11]);};
  const rei=c.ed.find(b=>b.t==='rei'),sr=rei&&(rei.slot||c.slot.find(s=>s.b===rei));if(sr)o.push(['ed-rei',sr.x,sr.z,13]);
  poe('quartel',c);poe('tenda',c);poe('pesca',t('lago'));poe('fazenda',t('planicie'));poe('lenha',t('bosque'));poe('mina',t('colina'));poe('altar',t('santuario'));poe('torre',t('rio'));
  for(const x of['praia','rio','lago','planicie','bosque','colina','montanha','santuario','portao','cidade']){const q=R.filter(r=>r.tipo===x),r=q[q.length>1?1:0];o.push(['terra-'+x,r.x,r.z,x==='cidade'?46:x==='praia'?40:36]);}
  for(const [n,k] of[['aldeao','aqueu'],['hoplita','hoplita'],['menelau','menelau'],['agamemnon','chefe'],['ajax','ajax'],['aquiles','aquiles'],['odisseu','odisseu'],['troiano','troiano'],['heitor','heitor']]){const u=T.U.find(q=>q.tipo===k&&(!['aqueu','hoplita'].includes(k)||q.f==='esp'));u.x=c.x;u.z=c.z+16;o.push(['gente-'+n,c.x,c.z+16.4,k==='aqueu'||k==='hoplita'||k==='troiano'?6.4:7.2,u.id]);}
  T.recolor();return o;});
 for(const [n,x,z,d,id] of alvos){
  await page.evaluate(([x,z,d,id])=>{const T=TERR;for(const u of T.U)if(id!==undefined&&u.id!==id&&Math.hypot(u.x-x,u.z-z)<9){u.x+=40;}
   Object.assign(T.cam,{tx:x,tz:z,td:d,x,z,d});if(id!==undefined)for(const u of T.U)if(u.id===id){u.x=x;u.z=z-.4;u.face=.45;}},[x,z,d,id]);
  await page.waitForTimeout(1500);
  await page.screenshot({path:'C:/Users/costa/OneDrive/Documentos/Ilia-Troy/.playwright-mcp/manual-'+n+'.png',clip:id!==undefined?{x:300,y:80,width:600,height:600}:{x:120,y:90,width:960,height:720}});
 }
 // O rio: uma passagem rasa e uma ponte em obra, com três guerreiros.
 const cena=async(n,x,z,d)=>{await page.evaluate(([x,z,d])=>Object.assign(TERR.cam,{tx:x,tz:z,td:d,x,z,d}),[x,z,d]);await page.waitForTimeout(1500);await page.screenshot({path:'C:/Users/costa/OneDrive/Documentos/Ilia-Troy/.playwright-mcp/manual-'+n+'.png',clip:{x:120,y:90,width:960,height:720}});};
 let v=await page.evaluate(()=>[TERR.TRAV[2].x,TERR.TRAV[2].z]);await cena('acao-vau',v[0],v[1]+1,24);
 v=await page.evaluate(()=>{const T=TERR,r=T.REG.find(r=>r.nome==='Campo dos Aqueus');r.dono='esp';T.F.esp.madeira=99;T.recolor();T.fazerPonte(r,'esp');const p=T.ponteEm(r);T.chamarObreiro(p,'esp');T.chamarObreiro(p,'esp');let k=0;while(p.prog<.6&&k<9000){T.simular(.02);k++;}T.S.vel=1;return[p.s.x,p.s.z];});await cena('acao-ponte',v[0]-1,v[1]-2,13);
 await page.evaluate(()=>{const T=TERR;T.S.vel=0;const p=T.ponteEm(T.REG.find(r=>r.nome==='Campo dos Aqueus'));for(const u of T.naObra(p))u.job=null;});
 // Cenas de ação: um guerreiro procurando rastros, uma barricada e uma tenda em chamas.
 const tira=async(n,ms)=>{await page.waitForTimeout(ms);await page.screenshot({path:'C:/Users/costa/OneDrive/Documentos/Ilia-Troy/.playwright-mcp/manual-'+n+'.png',clip:{x:120,y:90,width:960,height:720}});};
 const olha=(x,z,d)=>page.evaluate(([x,z,d])=>Object.assign(TERR.cam,{tx:x,tz:z,td:d,x,z,d}),[x,z,d]);
 let q=await page.evaluate(()=>{const T=TERR,c=T.REG.find(r=>r.camp==='esp'),r=T.REG[[...T.ADJ[c.i]].find(a=>T.REG[a].tipo==='planicie')??[...T.ADJ[c.i]][0]],u=T.U.find(u=>u.f==='esp'&&u.tipo==='hoplita');r.explorado=false;T.explorarCom([u],r.i);u.x=u.job.x;u.z=u.job.z;u.face=.9;u.job.t=0;r.explorado=true;r.dono='esp';T.recolor();T.S.vel=1;return[u.x,u.z,r.i];});
 await olha(q[0],q[1]-.3,8);await tira('acao-explorar',1500);
 q=await page.evaluate(i=>{const T=TERR,r=T.REG[i];T.S.vel=0;T.F.esp.madeira=99;T.erguerBarricada(r,'esp',true);const S=T.SITIO[r.i]||r,p=T.campo(r).slice().sort((a,b)=>Math.hypot(b.x-S.x,b.z-S.z)-Math.hypot(a.x-S.x,a.z-S.z))[0];return[p.x,p.z];},q[2]);await olha(q[0],q[1],17);await tira('acao-barricada',1800);
 q=await page.evaluate(()=>{const T=TERR,c=T.REG.find(r=>r.camp==='esp'),b=c.ed.find(b=>b.t==='tenda'),G=T.U.filter(u=>u.tipo==='troiano'&&!u.morto).slice(0,3);for(const u of T.U)if(u.f==='esp'&&u.tipo!=='aqueu'){u.hp=0;u.morto=true;}c.ed.find(b=>b.t==='rei').brasa=99;
  G.forEach((u,i)=>{u.casa=-1;u.raid={r:c.i,fase:'cerco',t:0,n:0,lug:i+1};u.x=c.fogueira.x+1.5;u.z=c.fogueira.z+i;});let k=0;while(!(b.fogo>.55)&&k<4000&&c.ed.includes(b)){T.simular(.02);k++;}T.S.vel=1;return[b.slot.x,b.slot.z];});
 await olha(q[0],q[1],15);await tira('acao-fogo',900);
 return[er,alvos.length];
}
