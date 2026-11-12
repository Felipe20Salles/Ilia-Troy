'use strict';
// Capítulo 3 · Segurar a linha (Missão 3, docs/CENARIO-MISSAO-3.md), para uma pessoa só, com o Ájax.
// Troia marcha para as tendas. Vence quem ferir Heitor (4 de dano) até ele recuar; as tendas aguentam 3 golpes.
(function(){
 let c1={},c2={};
 try{c1=JSON.parse(localStorage.getItem('ilia-digital-cap1')||'{}')||{};c2=JSON.parse(localStorage.getItem('ilia-digital-cap2')||'{}')||{};}catch(e){}
 const CAMP={x:285,y:490},TROIA=[{x:712,y:70},{x:900,y:70},{x:560,y:70}];
 const COAST=[[0,600],[400,690],[700,760],[900,800],[1200,740],[1536,710]];
 const coastAt=x=>{for(let i=1;i<COAST.length;i++){const [a,b]=COAST[i-1],[c,d]=COAST[i];if(x<=c)return b+(d-b)*(x-a)/(c-a);}return 710;};
 window.CAPITULO={
  id:3,
  spots:{camp:{x:285,y:490},ships:{x:150,y:622},peixe:{x:1040,y:760},colmeias:{x:190,y:190}},
  land:(x,y)=>({x:Math.max(30,Math.min(1506,x)),y:Math.max(60,Math.min(coastAt(x),y))}),
  start:{x:300,y:510},
  // A costa da Missão 1 é conhecida; o caminho de Troia, no alto, também.
  reveal:[[285,490,200,1],[150,622,140,1],[620,395,160,.8],[712,135,160,.7],[470,660,150,.8]],
  ambience:'tambores-longe',
  names:{crises:'Crises',heitor:'Heitor'},
  voices:{crises:{pitch:100,breath:.55,vib:6},heitor:{pitch:86,breath:.1,vib:2}},
  rooms:({ID})=>({
   build:{bg:ID+'cena-acampamento-erguido.webp',scene:true},
   fogueiras:{bg:ID+'cena-fogueiras.webp',scene:true}
  }),
  state:()=>({food:(c2.food??3)+(c2.pastores?1:0),favor:c2.favor||0,alarm:0,tendas:0,clock:0,peste:false,criseida:c2.criseida||null,heitorFora:false,achados:new Set()}),
  // Patamares (Missão 3): lanceiros, Páris com arqueiros, Heitor, mais lanceiros e Troia em peso. Todos marcham para as tendas.
  alarmSteps:{},
  run(E){
   const {$,ch,hero,spots,MAX_HP,sfx,banner,hud,setPin,label,addAlarm,spawnPatrol,refreshPins,renderStats,enterRoom,visitRoom,backOnMap,fight,say,ask,lock,finish,fail}=E;
   if(c2.level||c1.level)hero.level=c2.level||c1.level;
   const ONDAS={4:['bb','Lanceiros'],7:['Pa','Páris e os arqueiros'],11:['Hb','Heitor'],15:['bbg','Lanceiros'],18:['bbg,gga','Troia em peso']};
   const TICK=12,TENDAS=3;
   const semArmadura=c2.torre==='plan';

   function stats(){
    $('stat-tendas').textContent=(TENDAS-ch.tendas)+'/'+TENDAS;
    $('goal').textContent=ch.heitorFora?'Heitor recuou':ch.alarm<11?'Segure a linha: Troia marcha para as tendas':'Fira Heitor até ele recuar';
   }
   function pins(){
    setPin('camp',spots.camp,'home','Acampamento',arriveCamp);
    if(!ch.achados.has('peixe'))setPin('peixe',spots.peixe,'talk',label('peixe','Maré'),()=>achado('peixe','Peixe na maré: +2 comida'));
    if(!ch.achados.has('colmeias'))setPin('colmeias',spots.colmeias,'talk',label('colmeias','Colina'),()=>achado('colmeias','Colmeias na colina: +2 comida'));
   }
   function achado(id,text){ch.seen.add(id);ch.achados.add(id);ch.food+=2;sfx('descoberta',.6);banner(text);refreshPins();}
   // O Alarme sobe com o tempo: cada patamar solta uma tropa no alto do mapa, marchando para as tendas.
   function alarm(before,now){
    for(const k of Object.keys(ONDAS).map(Number))if(before<k&&now>=k&&!ch.steps.has(k)){
     ch.steps.add(k);
     if(k===4&&ch.criseida==='mantida'){banner('Com Criseida no acampamento, Troia hesita');continue;}
     const [codes,title]=ONDAS[k],at=TROIA[k%TROIA.length];
     const p=spawnPatrol(at,codes,title,CAMP);if(codes.includes('H')){p.heitor=true;p.img.style.height='46px';}
     sfx('troianos',.5);banner(title+' sai de Troia');
    }
   }
   function tick(dt){if(!E.onMap()||ch.heitorFora)return;ch.clock+=dt;if(ch.clock>=TICK){ch.clock-=TICK;addAlarm(1);}}
   // Tropa que chega às tendas: tenda derrubada. Heitor fica e passa a caçar o Ájax.
   function patrolGoal(p){
    ch.tendas++;sfx('queda',.5);banner(ch.tendas>=TENDAS?'As tendas caíram':'Troia derrubou uma tenda ('+(TENDAS-ch.tendas)+' de pé)');renderStats();
    if(ch.tendas>=TENDAS){lock(true);setTimeout(()=>fail('As tendas caíram'),900);return;}
    if(p.heitor){const h=spawnPatrol({x:CAMP.x+60,y:CAMP.y-90},p.count,p.title);h.heitor=true;h.img.style.height='46px';}
   }
   async function patrolFight(p){
    lock(true);
    if(p.heitor){await duelHeitor(p);return;}
    await fight(p.count,p.title);
    await backOnMap();
   }
   async function duelHeitor(p){
    banner('Heitor encontrou Ájax');
    const r=await fight(p.count,'Heitor',semArmadura?'&heitor-sem-armadura=1':'');
    // Na luta por turnos não há Heitor: vencer conta como fazê-lo recuar.
    if(!r||r.recuou==='Heitor'){ch.heitorFora=true;await endChapter();return;}
    await backOnMap();
   }
   async function arriveCamp(){
    ch.seen.add('camp');
    if(hero.hp<MAX_HP&&ch.food>0){ch.food--;const cura=ch.peste?1:2;hero.hp=Math.min(MAX_HP,hero.hp+cura);hud();sfx('cura',.5);banner(ch.peste?'A peste: a comida cura menos':'Ájax comeu e recuperou vida');renderStats();}
    else banner('O acampamento resiste');
   }
   async function talkOrder(){
    await say('agamemnon','Heitor viu você diante do portão, Ájax. Agora Troia vem até nós.','intense');
    await say('agamemnon','Segure a linha. Se as tendas caírem, a frota volta para casa. Fira Heitor e Troia recua com ele.','intense');
    if(semArmadura)await say('agamemnon','E com a planta que você copiou na torre, sabemos onde a armadura dele não cobre.');
    if(ch.criseida==='tomada'){
     await say('narrador','Um velho de fita sagrada atravessa o acampamento com presentes nas mãos.');
     await say('crises','Sou Crises, sacerdote de Apolo. Devolvam a minha filha, e aceitem o resgate.');
     await say('agamemnon','Ela fica comigo, velho. Volte para o seu templo.','intense');
     if(await ask([['devolver','Convencer Agamêmnon a devolver Criseida'],['manter','Deixar como está']])==='devolver'){
      ch.criseida='devolvida';ch.favor++;
      await say('ajax','Devolva a moça, Agamêmnon. Não precisamos de Apolo contra nós agora.');
      await say('crises','Que o deus lembre de você, Ájax.');
     }else{
      ch.criseida='mantida';ch.peste=true;
      await say('crises','Então que Apolo escute. Que as flechas dele caiam sobre este acampamento.','intense');
      await say('narrador','Ao cair da tarde, os primeiros homens adoecem. Comer no acampamento vai curar menos.','intense');
     }
    }
    if(await ask([['go','Entendido'],['how','E como seguro a linha sozinho?']])==='how')await say('agamemnon','Eles vêm de Troia, no alto. Corte o caminho antes das tendas. E coma quando puder: a maré e a colina têm comida.');
   }
   async function endChapter(){
    await enterRoom('fogueiras',async()=>{
     await say('narrador','Ferido, Heitor recua para trás das muralhas, e Troia recua com ele. As tendas gregas continuam de pé.');
    });
    await enterRoom('tent',async()=>{
     await say('agamemnon','Heitor sangrou, e todo o exército viu. Hoje a linha segurou por sua causa, Ájax.','intense');
     if(ch.tendas>0)await say('agamemnon','Perdemos '+(ch.tendas===1?'uma tenda':ch.tendas+' tendas')+'. Reconstruímos.');
     if(ch.criseida==='mantida')await say('agamemnon','E a peste… Os sacerdotes dizem que é Apolo. Que digam.','intense');
     if(ch.criseida==='devolvida')await say('agamemnon','Devolvi a moça, e os homens pararam de adoecer. Não gosto de admitir que você tinha razão.');
    },true);
    try{localStorage.setItem('ilia-digital-cap3',JSON.stringify({heitorFerido:true,tendas:ch.tendas,criseida:ch.criseida,food:ch.food,favor:ch.favor,level:hero.level,hp:hero.hp}));}catch(e){}
    finish('Segurar a linha concluído');
   }
   async function begin(){
    hud();renderStats();
    await enterRoom('tent',talkOrder);
    await backOnMap();
   }
   return {stats,pins,begin,alarm,tick,patrolGoal,patrolFight,shield:()=>c2.torre==='shield'?4:3};
  }
 };
})();
