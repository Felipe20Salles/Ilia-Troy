'use strict';
// Capítulo 1 · O Desembarque. Lugares, salas e roteiro; o motor (mapa, salas, falas, lutas) fica em quest-ajax.js.
// Regras da Missão 1 para uma pessoa só: 3 caixas, comida vale 2 de vida.
window.CAPITULO={
 id:1,
 next:'capitulo-2.html',
 spots:{ships:{x:150,y:622},camp:{x:285,y:490},high:{x:470,y:660},rocky:{x:820,y:770},castaway:{x:1040,y:760},wreck:{x:1290,y:720},trail:{x:620,y:395},lookout:{x:190,y:190},circle:{x:712,y:135}},
 // Linha da praia: o herói não entra no mar.
 land:(()=>{
  const COAST=[[0,600],[400,690],[700,760],[900,800],[1200,740],[1536,710]];
  function coastAt(x){for(let i=1;i<COAST.length;i++){const [a,b]=COAST[i-1],[c,d]=COAST[i];if(x<=c)return b+(d-b)*(x-a)/(c-a);}return 710;}
  return (x,y)=>({x:Math.max(30,Math.min(1506,x)),y:Math.max(60,Math.min(coastAt(x),y))});
 })(),
 start:{x:210,y:630},
 reveal:[[150,622,85]],
 ambience:'mar',
 rooms:({ART,ID,OLD_MAN})=>({
  circle:{bg:ART+'circulo.webp',amb:'mar',...OLD_MAN},
  clearing:{bg:ART+'combate.webp',...OLD_MAN},
  castaway:{bg:ID+'cena-naufragos.webp',scene:true,amb:'mar'},
  tracks:{bg:ID+'cena-pegadas.webp',scene:true},
  lookout:{bg:ID+'cena-mirante.webp',scene:true},
  build:{bg:ID+'cena-acampamento-erguido.webp',scene:true}
 }),
 state:()=>({delivered:0,crates:new Set(['high','rocky','wreck']),revealed:false,vigia:false,built:false,oldman:null,castaways:null,tracks:null,lookout:false}),
 alarmSteps:{4:[{x:712,y:300},2],7:[{x:900,y:500},2],11:[{x:620,y:395},3],15:[{x:900,y:250},3]},
 run(E){
  const {$,ch,hero,spots,MAX_HP,sfx,banner,hud,show,setPin,label,addAlarm,spawnPatrol,refreshPins,renderStats,enterRoom,visitRoom,backOnMap,fight,say,ask,revealFate,lock,finish}=E;
  const CRATES=3,CAMP_MIN=2,FOOD_HEAL=2,CASTAWAY_LIMIT=8;

  function stats(){
   $('stat-crates').textContent=ch.delivered+'/'+CRATES;
   $('stat-old').hidden=ch.oldman!=='escort';
   $('goal').textContent=!ch.vigia?'Tome a clareira':ch.carrying?'Leve a caixa até a clareira':ch.delivered<CAMP_MIN?'Recolha a carga nas praias':'Erga as tendas na clareira';
  }
  function pins(){
   if(!ch.built)setPin('tent',spots.ships,'home','Agamêmnon',visitTent);
   setPin('camp',spots.camp,ch.vigia?'home':'foe',ch.vigia?'Clareira':label('camp','Clareira'),arriveCamp);
   for(const id of ch.crates)if(ch.vigia||ch.revealed)setPin(id,spots[id],'talk',ch.revealed||ch.seen.has(id)?'Caixa':'?',()=>arriveCrate(id));else setPin(id,spots[id],'talk','?',()=>arriveCrate(id));
   if(ch.castaways===null)setPin('castaway',spots.castaway,'talk',label('castaway','Náufragos'),visitCastaways);
   if(ch.tracks===null)setPin('trail',spots.trail,'talk',label('trail','Pegadas'),visitTracks);
   if(!ch.lookout)setPin('lookout',spots.lookout,'foe',label('lookout','Mirante'),visitLookout);
   if(ch.oldman===null)setPin('circle',spots.circle,'talk',label('circle','O velho'),visitCircle);
  }
  function arriveCrate(id){
   ch.seen.add(id);
   if(id==='wreck'&&!ch.wreckNoise){ch.wreckNoise=true;addAlarm(1,'o navio encalhado range');}
   if(ch.carrying){banner('Só uma caixa por vez');refreshPins();return;}
   ch.crates.delete(id);ch.carrying=true;sfx('caixa',.6);banner('Caixa recolhida');refreshPins();
  }
  const visitTent=()=>visitRoom('tent',talkTent);
  function visitCircle(){ch.seen.add('circle');return visitRoom('circle',talkCircle);}
  function visitCastaways(){ch.seen.add('castaway');return visitRoom('castaway',talkCastaways);}
  async function visitTracks(){
   ch.seen.add('trail');lock(true);let ambushed=false;
   await enterRoom('tracks',async()=>{ambushed=await talkTracks();});
   if(ambushed)await fight(1,'Emboscada');
   await backOnMap();
  }
  async function visitLookout(){
   ch.seen.add('lookout');lock(true);let climb=false;
   await enterRoom('lookout',async()=>{climb=await talkLookout();});
   if(climb){
    addAlarm(1);
    await fight(ch.alarm>=7?3:2,'O mirante');
    ch.lookout=true;hero.level=2;hud();
    await enterRoom('lookout',talkLevelUp);
   }
   await backOnMap();
  }
  async function arriveCamp(){
   ch.seen.add('camp');
   if(!ch.vigia){await onFirstCamp();return;}
   if(ch.oldman==='escort'){lock(true);await enterRoom('clearing',talkZeus);await show('map');lock(false);}
   if(ch.carrying){ch.carrying=false;ch.delivered++;sfx('caixa',.6);banner('Caixa '+ch.delivered+' de '+CRATES);}
   if(hero.hp<MAX_HP&&ch.food>0){ch.food--;hero.hp=Math.min(MAX_HP,hero.hp+FOOD_HEAL);hud();sfx('cura',.5);banner('Ájax comeu e recuperou vida');}
   refreshPins();
   if(!ch.built&&ch.delivered>=CAMP_MIN){
    lock(true);let build=false;
    await enterRoom('build',async()=>{build=await talkBuild();});
    if(build){await defendCamp();return;}
    await backOnMap();
   }
  }
  async function onFirstCamp(){
   await fight(2,'O posto de vigia');
   ch.vigia=true;
   await backOnMap();
   banner('A clareira é nossa');
  }
  async function defendCamp(){
   ch.built=true;sfx('acampamento',.6);
   await fight(2,'As tropas descem');
   await fight(ch.alarm>=11?3:2,'Segunda onda');
   if(ch.alarm>=15)await fight(3,'Troia em peso');
   await enterRoom('tent',talkEnd,true);
   saveResult();
   finish('O Desembarque concluído');
  }
  // O que passa para a Missão 2, conforme docs/DILEMAS.md.
  function saveResult(){try{localStorage.setItem('ilia-digital-cap1',JSON.stringify({castaways:ch.castaways,oldman:ch.oldman,lookout:ch.lookout,level:hero.level,food:ch.food,favor:ch.favor,alarm:ch.alarm,hp:hero.hp}));}catch(e){}}

  // ---- Roteiros ----
  async function talkOrder(){
   await say('agamemnon','Ájax. A frota está na praia, mas sem acampamento não duramos uma noite nesta costa.');
   await say('ajax','Diga onde.');
   await say('agamemnon','Há uma clareira acima da praia, e Troia pôs vigias lá. Tome o lugar. Depois recolha a carga que o mar espalhou!','intense');
   if(await ask([['go','Entendido'],['why','E os troianos?']])==='why')await say('agamemnon','Quanto mais você andar por aí, mais eles vão saber de nós. Escolha bem para onde vai.');
  }
  async function talkTent(){
   await say('agamemnon',!ch.vigia?'A clareira ainda é deles. Vá.':ch.delivered<CAMP_MIN?'Sem carga na clareira não há tendas. Mexa-se!':'Já há carga bastante. Erga as tendas, ou busque o resto se tiver coragem.',ch.vigia?'intense':'calm');
  }
  async function talkCircle(){
   await say('velho','Estrangeiro. A hospitalidade é sagrada, até para quem chega armado.');
   await say('ajax','Quem é você, velho? O que faz sozinho nestas pedras?');
   await say('velho','Tenho fome. Um pedaço de pão e o fogo do seu acampamento. É tudo o que peço.');
   let options=[...(ch.food>0?[['bread','Dar o pão · 1 comida']]:[]),['ask','Perguntar o que ele viu'],['away','Mandá-lo embora']],choice;
   while(true){
    choice=await ask(options);
    if(choice!=='ask')break;
    options=options.filter(o=>o[0]!=='ask');
    await say('velho','Patrulhas descem de Troia quando o barulho aumenta. E barulho é o que vocês mais fazem.');
    await say('ajax','Então que venham.','intense');
   }
   if(choice==='bread'){
    ch.food--;ch.oldman='escort';renderStats();
    await say('ajax','Coma. Venha comigo, o fogo fica na clareira.');
    await say('velho','Então guie, grego. Eu vou devagar.');
   }else{
    await say('ajax','Não tenho pão para estranhos. Saia do meu caminho.','intense');
    await say('velho','Como quiser, grego.');
    await revealFate('spy');ch.oldman='spy';
    await say('espiao','Troia saberá quantos vocês são, e por onde vocês vêm.','intense');
    addAlarm(2);spawnPatrol(spots.circle,2);
   }
  }
  async function talkZeus(){
   await say('velho','Pão. Fogo. E um guerreiro que não me largou no caminho.');
   await say('ajax','Sente-se, velho. Aqui ninguém passa fome.');
   await revealFate('zeus');ch.oldman='zeus';ch.favor++;
   await say('zeus','Honraste a lei da hospitalidade, filho de Telamon. Zeus não esquece.','intense');
   addAlarm(-2);
  }
  async function talkCastaways(){
   if(ch.alarm>=CASTAWAY_LIMIT){ch.castaways='lost';await say('narrador','Só restam pedras e espuma. A maré já levou os homens.');return;}
   await say('narrador','Três remadores agarrados às pedras. A maré sobe.');
   if(await ask([['rescue','Resgatar os homens · leva tempo'],['cargo','Salvar só a carga']])==='rescue'){
    ch.castaways='saved';ch.food++;ch.revealed=true;addAlarm(1);
    await say('narrador','Os remadores sobem nas pedras, exaustos, e apontam onde a carga caiu.');
   }else{
    ch.castaways='abandoned';ch.food++;
    await say('narrador','Os homens puxam os fardos que boiam entre as pedras. Os gritos dos remadores somem sob as ondas.');
   }
  }
  async function talkTracks(){
   await say('narrador','Pegadas frescas na trilha. Alguém passou há pouco.');
   if(await ask([['follow','Seguir as pegadas'],['erase','Apagar os rastros']])==='erase'){
    ch.tracks='erased';addAlarm(-1);
    await say('narrador','Folhas sobre a trilha. Nenhum troiano saberá que os gregos passaram por ali.');
    return false;
   }
   ch.tracks='followed';
   if(Math.random()<.5){ch.food++;await say('narrador','As pegadas levam a um esconderijo de provisões troianas.');return false;}
   await say('narrador','As pegadas param de repente. Eram uma isca.','intense');
   return true;
  }
  async function talkLookout(){
   await say('narrador','O mirante troiano. Lá de cima se vê toda a costa, e quem o guarda vê vocês.');
   if(await ask([['climb','Tomar o mirante'],['leave','Deixar para depois']])==='leave')return false;
   await say('ajax','Descer daí, troianos!','intense');
   return true;
  }
  async function talkLevelUp(){
   await say('narrador','Do alto, toda a costa. O combate ensinou o que ele precisava saber: Ájax agora chega ao nível 2 e absorve 1 de cada golpe.');
  }
  async function talkBuild(){
   await say('narrador',ch.delivered>=CRATES?'Toda a carga está na clareira. Os soldados, exaustos, esperam a ordem.':'Já há carga para as tendas. O resto ainda está nas praias.');
   const options=[['build','Erguer as tendas']];if(ch.delivered<CRATES)options.push(['wait','Buscar o resto da carga']);
   if(await ask(options)==='wait')return false;
   await say('narrador','Mal as estacas são fincadas, trombetas soam nas colinas. Troia viu as tendas.','intense');
   return true;
  }
  async function talkEnd(){
   await say('agamemnon','As tendas estão de pé, Ájax. Agora Troia sabe que viemos para ficar.');
   if(ch.oldman==='zeus')await say('agamemnon','Dizem que caiu um raio sem chuva sobre a clareira. Os homens estão animados.');
   else if(ch.oldman==='spy')await say('agamemnon','E o velho que você expulsou? Meus homens o viram correr para Troia!','intense');
   if(ch.castaways==='saved')await say('agamemnon','Os remadores que você tirou das pedras não param de contar a história.');
   else if(ch.castaways==='abandoned'||ch.castaways==='lost')await say('agamemnon','Perdemos os remadores. A frota não vai esquecer.','intense');
  }
  async function begin(){
   await enterRoom('tent',talkOrder);
   await backOnMap();
  }
  return {stats,pins,begin};
 }
};
