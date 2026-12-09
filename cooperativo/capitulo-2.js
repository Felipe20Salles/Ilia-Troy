'use strict';
// Capítulo 2 · Diante das muralhas (Missão 2, docs/CENARIO-MISSAO-2.md), para uma pessoa só, com o Ájax.
// Reconhecer o portão de Troia e voltar de pé ao acampamento. Exploração por pistas, Alarme, Criseida no santuário.
(function(){
 // O que veio do Capítulo 1 (DILEMAS.md): náufragos, o velho, o mirante, nível e comida.
 let antes={};try{antes=JSON.parse(localStorage.getItem('ilia-digital-cap1')||'{}')||{};}catch(e){}
 const ART='assets/digital/cap2/';
 // Muralhas no alto do mapa: ninguém sobe nelas.
 const TOP=[[0,60],[420,60],[440,190],[1130,190],[1160,235],[1536,235]];
 const topAt=x=>{for(let i=1;i<TOP.length;i++){const [a,b]=TOP[i-1],[c,d]=TOP[i];if(x<=c)return b+(d-b)*(x-a)/(c-a);}return 235;};
 window.CAPITULO={
  id:2,
  next:'capitulo-3.html',
  spots:{camp:{x:790,y:975},campo:{x:330,y:430},trilha:{x:470,y:255},rebanho:{x:990,y:300},bosque:{x:1235,y:610},torre:{x:1250,y:245},santuario:{x:720,y:550},portao:{x:780,y:205}},
  land:(x,y)=>({x:Math.max(30,Math.min(1506,x)),y:Math.max(topAt(x),Math.min(1000,y))}),
  start:{x:790,y:960},
  // O acampamento aberto e, ao longe, as muralhas meio vistas entre a névoa.
  reveal:[[790,975,120,1],[780,90,190,.55],[1250,140,120,.45],[720,550,70,.5]],
  ambience:'tambores-longe',
  names:{criseida:'Criseida',pastor:'Pastor',heitor:'Heitor'},
  voices:{criseida:{pitch:205,breath:.3,vib:4},pastor:{pitch:104,breath:.5,vib:5},heitor:{pitch:86,breath:.1,vib:2}},
  rooms:({ID})=>({
   campo:{bg:ART+'campo.webp',scene:true},
   trilha:{bg:ART+'trilha.webp',scene:true},
   rebanho:{bg:ART+'rebanho.webp',scene:true},
   torre:{bg:ART+'torre.webp',scene:true},
   portao:{bg:ART+'portao.webp',scene:true},
   bosque:{bg:ID+'cena-sinal-fumaca.webp',scene:true},
   santuario:{bg:ID+'cena-criseida.webp',scene:true},
   fogueiras:{bg:ID+'cena-fogueiras.webp',scene:true}
  }),
  state:()=>({food:(antes.food??3)+(antes.castaways==='saved'?1:0),favor:antes.favor||0,alarm:antes.oldman==='spy'?2:0,
   clues:new Set(antes.lookout?['torre']:[]),done:new Set(),recon:false,criseida:null,pastores:false,torre:null,escudo:3}),
  // Patamares do Alarme (reconhecimento.js): batedores, lanceiros, guardas do portão, os lícios de Sarpédon e Troia em peso.
  alarmSteps:{4:[{x:990,y:300},'b','Batedores troianos'],7:[{x:470,y:255},'bb','Lanceiros na trilha'],11:[{x:780,y:100},'gb','Guardas do portão'],15:[{x:780,y:100},'gg','Os lícios de Sarpédon'],18:[{x:780,y:100},'bga,gga','Troia em peso']},
  run(E){
   const {$,ch,hero,spots,MAX_HP,sfx,banner,hud,setPin,label,addAlarm,spawnPatrol,refreshPins,renderStats,enterRoom,visitRoom,backOnMap,fight,say,ask,lock,finish}=E;
   const FOOD_HEAL=2;
   if(antes.level)hero.level=antes.level;
   const fogos=antes.oldman==='spy';

   function stats(){
    $('stat-relato').textContent=ch.recon?'com Ájax':'ainda não';
    $('goal').textContent=!ch.recon?(ch.clues.has('portao')?'Reconheça o portão de Troia':'Encontre o caminho até as muralhas'):'Volte vivo ao acampamento';
   }
   const seen=id=>ch.clues.has(id)||ch.done.has(id);
   function pins(){
    setPin('camp',spots.camp,'home',ch.recon?'Acampamento':'Agamêmnon',arriveCamp);
    if(!ch.done.has('campo'))setPin('campo',spots.campo,'talk',label('campo','Campo aberto'),visitCampo);
    if(!ch.done.has('santuario'))setPin('santuario',spots.santuario,'talk','Santuário de Apolo',visitSantuario);
    if(seen('trilha')&&!ch.done.has('trilha'))setPin('trilha',spots.trilha,'talk',label('trilha','Trilha'),visitTrilha);
    if(seen('rebanho')&&!ch.done.has('rebanho'))setPin('rebanho',spots.rebanho,'talk',label('rebanho','Balidos'),visitRebanho);
    if(seen('bosque')&&!ch.done.has('bosque'))setPin('bosque',spots.bosque,'talk',label('bosque','Fumaça'),visitBosque);
    if(seen('torre')&&ch.torre===null)setPin('torre',spots.torre,'foe','Torre de vigia',visitTorre);
    if(seen('portao')&&!ch.recon)setPin('portao',spots.portao,'foe','Portão de Troia',visitPortao);
   }
   const reveal=(...ids)=>{for(const id of ids)ch.clues.add(id);};

   async function visitCampo(){
    ch.seen.add('campo');lock(true);
    await enterRoom('campo',async()=>{
     await say('narrador','Um campo aberto sobe até as muralhas. Não há onde se esconder: das torres, tudo aqui é visto.');
     await say('narrador','Do meio do campo, Ájax conta as torres de Troia. Uma delas, colada à muralha, tem arqueiros. À esquerda, uma trilha de pastores some entre os pinheiros.');
    });
    ch.done.add('campo');reveal('torre','trilha');
    await backOnMap();addAlarm(1,'as torres viram Ájax no campo');
   }
   async function visitTrilha(){
    ch.seen.add('trilha');lock(true);
    await enterRoom('trilha',async()=>{
     await say('narrador','Uma trilha estreita de pastores, coberta de agulhas de pinheiro. Pinhões, e uma lebre que não correu a tempo.');
     await say('narrador','Do alto da trilha aparece a planície diante das muralhas e, no fundo, o portão de Troia.');
    });
    ch.done.add('trilha');ch.food++;reveal('rebanho','portao');
    await backOnMap();banner('+1 comida · o portão está à vista');
   }
   async function visitRebanho(){
    ch.seen.add('rebanho');lock(true);
    await enterRoom('rebanho',async()=>{
     await say('narrador','Um rebanho de Troia pasta sem pastor à sombra das muralhas. Ájax leva o que consegue carregar.');
     await say('narrador','Atrás das oliveiras, um bosque fechado solta fumaça de lenha: alguém vive ali.');
    });
    ch.done.add('rebanho');ch.food+=2;reveal('bosque');
    await backOnMap();banner('+2 comida');
   }
   async function visitBosque(){
    ch.seen.add('bosque');lock(true);
    await enterRoom('bosque',async()=>{
     await say('narrador','Os homens de Ájax apontam: fumaça de lenha subindo do bosque. Lá embaixo, um pastor espera com o cajado na mão.');
     await say('pastor','Grego. Esse bosque é nosso, e Troia nunca nos deu nada além de impostos.');
     await say('pastor','Um pouco de comida, e eu mostro por onde os pastores passam sem que as torres vejam.');
     const op=[...(ch.food>0?[['pay','Dar comida · 1 comida']]:[]),['no','Seguir sozinho']];
     if(await ask(op)==='pay'){ch.food--;ch.pastores=true;renderStats();
      await say('pastor','Pelas ravinas, junto ao riacho. Ninguém olha para baixo lá de cima.');
      await say('narrador','Os pastores apagam as pegadas do caminho de Ájax. Troia perde o rastro.');
     }else await say('ajax','Não preciso de guia para andar em campo aberto.','intense');
    });
    ch.done.add('bosque');
    await backOnMap();if(ch.pastores)addAlarm(-2,'os pastores escondem o caminho');
   }
   async function visitSantuario(){
    ch.seen.add('santuario');lock(true);
    await enterRoom('santuario',async()=>{
     await say('narrador','O círculo de pedras agora é um santuário de Apolo. Uma mulher cuida do altar, e as oferendas estão empilhadas.');
     await say('criseida','Sou Criseida, filha de Crises, sacerdote de Apolo. Este lugar é do deus. Nada aqui é de vocês.');
     if(await ask([['take','Levar Criseida e as oferendas'],['respect','Respeitar o santuário']])==='take'){
      ch.criseida='tomada';ch.food+=2;renderStats();
      await say('ajax','Agamêmnon vai querer ver o que Troia guarda para os seus deuses.','intense');
      await say('criseida','Meu pai vai rezar por isso. E Apolo escuta o meu pai.','intense');
     }else{
      ch.criseida='respeitada';
      await say('ajax','Fique com o seu deus. Não vim roubar altares.');
      await say('criseida','Então vá em paz, grego. Que o arco de Apolo não o encontre.');
     }
    });
    ch.done.add('santuario');
    await backOnMap();if(ch.criseida==='tomada')banner('+2 comida · Criseida segue para o acampamento');
   }
   async function visitTorre(){
    ch.seen.add('torre');lock(true);let go=false;
    await enterRoom('torre',async()=>{
     await say('narrador','A torre de vigia, colada à muralha. Arqueiros andam lá em cima. Quem a tomar vê o plano das muralhas.');
     go=await ask([['go','Tomar a torre · faz barulho'],['leave','Deixar para depois']])==='go';
     if(go)await say('ajax','Desçam daí, arqueiros!','intense');
    });
    if(!go){await backOnMap();return;}
    addAlarm(2);
    await fight('aa,ab','A torre de vigia');
    let pick='';
    await enterRoom('torre',async()=>{
     await say('narrador','Do alto da torre se vê o portão, as ruas e os homens de Troia. Há tempo para uma coisa só.');
     pick=await ask([['shield','Reforçar o escudo · +1 carga'],['plan','Copiar a planta das muralhas']]);
     if(pick==='shield'){ch.escudo=4;await say('narrador','Ájax prende ao escudo as placas de bronze dos arqueiros. Agora ele aguenta um golpe a mais antes de baixar.');}
     else await say('narrador','Ájax risca numa tabuinha as torres, as portas e os caminhos de ronda. Isso vale mais adiante.');
    });
    ch.torre=pick;
    await backOnMap();
   }
   async function visitPortao(){
    ch.seen.add('portao');lock(true);
    await fight(ch.alarm>=11?'gb,g':'gb','O portão de Troia');
    await enterRoom('portao',async()=>{
     await say('narrador','O portão de Troia. Bronze, madeira escura, e agora nenhum guarda de pé. Ájax mede as torres, a rampa, a altura dos muros.');
     await say('narrador','Do alto do portão, um guerreiro de elmo de crina observa.');
     await say('heitor','Volte para os seus navios, filho de Telamon. Hoje eu deixo. Amanhã, não.','intense');
     await say('ajax','Amanhã eu volto, Heitor. E não venho sozinho.','intense');
     await say('narrador','Trompas na cidade. O portão range. Corra para o acampamento.','intense');
    });
    ch.recon=true;
    spawnPatrol({x:780,y:100},'bb','Perseguidores');
    await backOnMap();addAlarm(2,'Troia inteira acordou');
   }
   async function arriveCamp(){
    ch.seen.add('camp');
    if(ch.recon){await endChapter();return;}
    if(hero.hp<MAX_HP&&ch.food>0){ch.food--;hero.hp=Math.min(MAX_HP,hero.hp+FOOD_HEAL);hud();sfx('cura',.5);banner('Ájax comeu e recuperou vida');renderStats();}
    await visitRoom('tent',talkTent);
   }
   async function talkTent(){
    await say('agamemnon',ch.clues.has('portao')?'Você já viu o portão de longe. Vá até ele, e volte para me contar.':'Ainda não sabemos nem por onde se chega às muralhas. Ande, Ájax.');
   }
   async function talkOrder(){
    await say('agamemnon','As tendas estão de pé. Agora preciso saber o que nos espera em Troia.');
    if(fogos)await say('agamemnon','E graças ao seu velho espião, Troia já sabe que viemos.','intense');
    await say('agamemnon','Suba a planície, veja o portão de perto e volte vivo. Um homem morto não me conta nada.','intense');
    if(await ask([['go','Entendido'],['how','E por onde eu vou?']])==='how')await say('agamemnon','Comece pelo campo aberto. De lá se vê a cidade inteira. Cuidado: de lá a cidade também vê você.');
   }
   async function endChapter(){
    lock(true);
    await enterRoom('fogueiras',async()=>{
     await say('narrador','A noite cai. Do outro lado da baía, Troia acende as suas fogueiras. Ájax está de volta, inteiro.');
    });
    await enterRoom('tent',async()=>{
     await say('agamemnon','Então? O que você viu?');
     await say('ajax','Muros altos demais para escada, e um portão de bronze. E Heitor, olhando lá de cima.','intense');
     if(ch.torre==='plan')await say('agamemnon','E esta tabuinha… torres, portas, rondas. Isso vale um exército.');
     if(ch.criseida==='tomada')await say('agamemnon','E trouxe a filha do sacerdote. Ela fica comigo.','intense');
     else if(ch.criseida==='respeitada')await say('agamemnon','Deixou as oferendas no altar? Você é mais piedoso do que eu.');
     if(ch.pastores)await say('agamemnon','Os pastores do bosque ajudaram? Bom. Quem odeia Troia é amigo nosso.');
     await say('agamemnon','Descanse. Heitor não vai esperar muito para responder.','intense');
    },true);
    try{localStorage.setItem('ilia-digital-cap2',JSON.stringify({recon:true,criseida:ch.criseida,pastores:ch.pastores,torre:ch.torre,food:ch.food,favor:ch.favor,alarm:ch.alarm,level:hero.level,hp:hero.hp}));}catch(e){}
    finish('Diante das muralhas concluído');
   }
   async function begin(){
    hud();renderStats();
    await enterRoom('tent',talkOrder);
    await backOnMap();
   }
   return {stats,pins,begin,shield:()=>ch.escudo,walkCost:()=>ch.recon?250:500};
  }
 };
})();
