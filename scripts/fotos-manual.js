// Fotos do manual da Tróade, tiradas do próprio jogo. Rodar no Playwright (browser_run_code) com `npm run preview` ligado;
// salva os originais em .playwright-mcp/manual-*.png, e scripts/fotos-manual.py os converte para cooperativo/assets/manual.
async (page) => {
 const er=[];page.on('pageerror',e=>er.push(String(e).slice(0,300)));
 await page.setViewportSize({width:1200,height:900});
 await page.addInitScript(()=>localStorage.setItem('ilia-graficos-v1','completo'));
 await page.goto('http://127.0.0.1:4180/cooperativo/territorios.html');await page.waitForTimeout(5000);
 await page.addStyleTag({content:'body>*:not(#gl):not(:has(#gl)){visibility:hidden!important}.lbl,[class*=tag]{visibility:hidden!important}'});
 await page.evaluate(()=>{TERR.escolher('esp');for(const r of TERR.REG)r.explorado=true;});await page.waitForTimeout(3500);
 const alvos=await page.evaluate(()=>{const T=TERR,o=[],R=T.REG,t=x=>R.find(r=>r.tipo===x&&!r.camp&&r.dono!=='t')||R.find(r=>r.tipo===x),c=R.find(r=>r.camp==='esp');T.S.vel=0;
  const poe=(tipo,r)=>{const s=r.slot.filter(q=>!q.b).sort((a,b)=>tipo==='quartel'?b.z-a.z:0)[0];if(!s)return;r.dono='esp';T.construir(r,s,tipo,true);o.push(['ed-'+tipo,s.x,s.z,tipo==='rei'?13:11]);};
  const rei=c.ed.find(b=>b.t==='rei'),sr=rei&&(rei.slot||c.slot.find(s=>s.b===rei));if(sr)o.push(['ed-rei',sr.x,sr.z,13]);
  poe('quartel',c);poe('tenda',c);poe('pesca',t('lago'));poe('fazenda',t('planicie'));poe('lenha',t('bosque'));poe('mina',t('colina'));poe('altar',t('santuario'));
  for(const x of['praia','rio','lago','planicie','bosque','colina','montanha','santuario','portao','cidade']){const q=R.filter(r=>r.tipo===x),r=q[q.length>1?1:0];o.push(['terra-'+x,r.x,r.z,x==='cidade'?46:x==='praia'?40:36]);}
  for(const [n,k] of[['aqueu','aqueu'],['hoplita','hoplita'],['menelau','menelau'],['troiano','troiano'],['heitor','heitor']]){const u=T.U.find(q=>q.tipo===k&&(k==='troiano'||k==='heitor'||q.f==='esp'));u.x=c.x;u.z=c.z+16;o.push(['gente-'+n,c.x,c.z+16.4,6.4,u.id]);}
  T.recolor();return o;});
 for(const [n,x,z,d,id] of alvos){
  await page.evaluate(([x,z,d,id])=>{const T=TERR;for(const u of T.U)if(id!==undefined&&u.id!==id&&Math.hypot(u.x-x,u.z-z)<9){u.x+=40;}
   Object.assign(T.cam,{tx:x,tz:z,td:d,x,z,d});if(id!==undefined)for(const u of T.U)if(u.id===id){u.x=x;u.z=z-.4;u.face=.45;}},[x,z,d,id]);
  await page.waitForTimeout(1500);
  await page.screenshot({path:'C:/Users/costa/OneDrive/Documentos/Ilia-Troy/.playwright-mcp/manual-'+n+'.png',clip:id!==undefined?{x:300,y:80,width:600,height:600}:{x:120,y:90,width:960,height:720}});
 }
 return[er,alvos.length];
}
