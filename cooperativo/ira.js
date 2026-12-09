(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./heroes.js'),require('./troops.js'));
  else root.TroyIra=factory(root.TroyHeroes,root.TroyTroops);
})(typeof globalThis!=='undefined'?globalThis:this,function(HEROES,TROOPS){
  'use strict';
  // Missão 4 — A ira de Aquiles: Heitor está fora das muralhas e corre de volta ao portão. Derrubá-lo antes que entre.
  // Mesmas regras da campanha (docs/REGRAS-CAMPANHA.md) e o episódio de Criseida (docs/DILEMAS.md).
  const VERSION=2,MAX_ROUNDS=60,FOOD_LIMIT=2,ALARM_MAX=18,MISSION='ira',TENTS=3,HEITOR_RETREAT=-99;
  // Heitor (Ilíada, canto 22): começa na trilha (P7), vai até diante das muralhas (P4) e não entra, por orgulho.
  const HEITOR_PATH=['P7'],HEITOR={hp:10,attack:3,armor:1};
  // A volta pelo bosque (10/10/2026): da torre do canto (M2) pelos bosques do leste, pela várzea e de volta. Três voltas e ele para.
  const CIRCUIT=['M5','M2','B3','B4','B1','B5'],LAPS=2,DEIFOBO_LAPS=1,PRIDE='P4',FOREST_START='M2';
  // O fim do duelo (Ilíada, canto 22). Com Aquiles, a luta já foi contada no jogo: aqui o golpe, o pedido, a resposta (Pátroclo morto: os cães; vivo: o prêmio) e a profecia.
  const DUEL={
    ira:['Aquiles conhece aquela armadura: é a dele, a que Heitor tirou de Pátroclo. Só o pescoço fica descoberto. A lança entra ali.','Caído, Heitor pede: "Devolve meu corpo a meu pai. Que os troianos me deem o fogo e o túmulo que se devem aos mortos."','"Terás o mesmo destino que deste a Pátroclo. Nem que Príamo pese teu corpo em ouro, não haverá fogo nem túmulo para ti."','Heitor responde com o último fôlego: "Lembra-te de mim no dia em que Páris e Apolo te matarem nas portas Ceias." E morre.'],
    // Sem Aquiles, Ájax enfrenta Heitor; sem Ájax, Odisseu o fere de morte com o arco, e Heitor morre dentro das muralhas.
    ajax:['Heitor para diante das portas Ceias e se volta. Quem vem não é Aquiles: é Ájax, com o escudo de sete couros erguido como uma torre. Os dois já se mediram uma vez nesta planície, até a noite separá-los. "Hoje não há arauto que nos separe, Heitor."','Heitor arremessa a lança. Ela atravessa seis couros do escudo e para no sétimo. Ájax ergue do chão uma pedra do tamanho de uma mó e a lança contra o escudo de Heitor, que cai de costas.','Heitor se ergue, mas Ájax já está sobre ele. A lança encontra a brecha no pescoço do bronze. Heitor cai diante das muralhas, e do alto delas Troia inteira chora o seu príncipe.'],
    odisseu:['Heitor para diante das portas Ceias e se volta, à espera de um guerreiro. Vem Odisseu, sem o escudo grande, com o arco na mão e os olhos medindo a distância. "Não és homem de duelos, filho de Laertes." "Não vim duelar."','Heitor avança. Odisseu recua um passo, depois outro, até o sol ficar nas costas dele e nos olhos de Heitor. A primeira flecha bate no bronze. A segunda entra pela brecha, entre a clavícula e o ombro.','Heitor arranca a flecha e alcança o portão, que se abre para ele e se fecha atrás. Antes da noite, os gregos ouvem do alto da muralha o grito de Hécuba: o príncipe de Troia morreu de dentro, nos braços da mãe.'],
    ego:['Heitor cansou de correr, e Aquiles não. A lança encontra a brecha no pescoço do bronze.','Caído, Heitor pede: "Não deixes os cães me devorarem junto às naus. Aceita o ouro de meu pai e devolve meu corpo a Troia."','"Não há acordo entre nós. Teu corpo é a minha recompensa, e farei com ele o que me parecer justo."','Heitor responde com o último fôlego: "Lembra-te de mim no dia em que Páris e Apolo te matarem nas portas Ceias." E morre.']};
  const TERRAINS={C:{art:'colina',name:'Colina'},P:{art:'planicie',name:'Planície'},B:{art:'bosque',name:'Bosque'},A:{art:'acampamento',name:'Acampamento'},N:{art:'navios',name:'Praia'},M:{art:'portoes',name:'Muralha'}};
  const NAMES={C1:'Santuário de Apolo',A1:'Acampamento',N4:'Navios negros',P3:'Campo aberto',P7:'Trilha dos pinheiros',P4:'Diante das muralhas',B5:'Bosque dos pastores',M4:'Torre de vigia',M1:'Portão de Troia',M5:'Torre do leste',M2:'Torre do canto',B3:'Bosque fechado',B1:'Pinheiral',B4:'Carvalhos do Ida',B2:'Bosque da enseada',P5:'Várzea'};
  const CONNECTIONS={P1:['P6','A1','A2','P3'],P6:['P1','A2','C2','P3','P7'],C2:['P6','A2','P2','P7','P4'],C1:['P2','B1','P5'],A1:['P1','A2','N1'],A2:['A1','P1','P6','C2','P2','N1','N2'],P2:['A2','C2','C1','N2','N3','N4','P5'],N1:['A1','A2','N2'],N2:['N1','A2','P2','N3'],N3:['N2','P2','N4'],N4:['N3','P2'],
    P3:['P1','P6','P7','M4'],P7:['P6','C2','P4','P3','M4','M1'],P4:['C2','B5','P7','M1'],B5:['P4','M1','B1','B3','M5'],M4:['P3','P7','M1'],M1:['M4','P7','P4','B5','M5'],
    // O bosque inteiro, onde Heitor corre (10/10/2026).
    M5:['M1','B5','B3','M2'],M2:['M5','B3'],B3:['B4','B1','B5','M5','M2'],B1:['C1','P5','B4','B3','B5'],B4:['B2','B1','B3'],B2:['P5','B4'],P5:['P2','C1','B1','B2']};
  const ALL=Object.keys(CONNECTIONS),BASE=['P1','P6','C2','C1','A1','A2','P2','N1','N2','N3','N4'],BEACHES=['N1','N2','N3','N4'];
  // As rotas da tabuinha (Rotas da costa II) abrem uma trilha escondida entre P1 e P7.
  function zonesFor(scrolls=[]){const Z={};for(const [id,links] of Object.entries(CONNECTIONS))Z[id]={name:id+' · '+(NAMES[id]||TERRAINS[id[0]].name),terrain:id[0],art:TERRAINS[id[0]].art,links:[...links]};
    if(scrolls.includes('rotas-2')){Z.P1.links.push('P7');Z.P7.links.push('P1');}
    for(const [id,z] of Object.entries(Z))for(const n of z.links)if(!Z[n].links.includes(id))Z[n].links.push(id);return Z;}
  const ZONES=zonesFor();
  const ACTIVE=ZONES;function use(s){if(s&&s.scrolls?.includes('rotas-2')&&!ZONES.P1.links.includes('P7')){ZONES.P1.links.push('P7');ZONES.P7.links.push('P1');}return ZONES;}
  const TOKENS={
    N2:{kind:'food',amount:2,name:'Peixe na maré',hint:'Redes deixadas na arrebentação',found:'Os homens de {hero} recolhem as redes antes que o mar as leve. +2 comida.'},
    C2:{kind:'food',amount:2,name:'Colmeias na colina',hint:'Zumbido entre as pedras',found:'Colmeias selvagens entre as rochas. Os homens de {hero} voltam picados e contentes. +2 comida.'}
  };
  const tokenOf=(s,zone)=>TOKENS[zone];
  const FAVOR_MAX=6;
  const GODS={
    atena:{name:'Atena',cost:1,title:'Olhos de Atena',text:'Revela o que há numa ficha de exploração antes de investigá-la.'},
    poseidon:{name:'Poseidon',cost:2,title:'Mar revolto',text:'O mar se agita e atrasa as tropas de Troia. O Alarme cai 2.'},
    deifobo:{name:'Atena',cost:2,title:'Disfarçada de Deífobo',text:'Atena toma a forma do irmão de Heitor e o convence a parar e lutar: ele não foge mais. Uma vez por missão.'}
  };
  // A ofensiva sai do portão. Em 7 Páris, em 11 Heitor, que marcha direto para as tendas: com 4 de dano, ele recua e Troia recua com ele.
  // A escolta desce da torre (M4): o portão só se abre para Heitor.
  const ALARM_STEPS={3:[['M4','lanceiro']],6:[['M4','arqueiro']],9:[['M4','lanceiro']],12:[['M4','guarda']],15:[['M4','lanceiro']],18:[]};
  const ALARM_BONUS={6:[['M4','lanceiro']],12:[['M4','arqueiro']]};
  function alarmEntries(s,step){if(step===18){const list=[];for(let i=0;i<s.heroes.length-1;i++)list.push(['M4','lanceiro']);list.push(['M4','arqueiro']);return list;}return [...ALARM_STEPS[step],...(s.heroes.length>=4?ALARM_BONUS[step]||[]:[])];}
  // O bosque, peça por peça, conforme Heitor foge por ele (10/10/2026).
  const REVEAL_TEXT={
    B5:'O bosque dos pastores, colado à muralha. Galhos quebrados marcam por onde Heitor passou correndo.',
    M5:'A torre do leste. Lá em cima, os arqueiros troianos gritam o nome de Heitor e não ousam atirar: Aquiles está perto demais dele.',
    M2:'A torre do canto, a mais alta das muralhas. Heitor passa encostado nas pedras, procurando sombra, e não para.',
    B3:'Um bosque fechado de freixos. Os passos de Heitor somem no musgo, mas o bronze dele brilha entre os troncos.',
    B4:'Os carvalhos velhos da encosta do Ida. As raízes prendem os pés, e Heitor arfa como um cervo cansado.',
    B1:'O pinheiral de troncos retos. Daqui se vê, entre as árvores, a muralha de Troia, tão perto e tão fechada.',
    B2:'O bosque desce até o mar. Nenhum troiano corre para cá: é longe demais das portas.',
    P5:'A várzea aberta. Sem árvores para se esconder, quem corre aqui é visto da muralha inteira.'};
  const PERSONAL={
    aquiles:{name:'O golpe final',goal:1,text:'Dê o golpe que derruba Heitor.',reward:'+1 Favor e Glória.'},
    odisseu:{name:'Fechar o caminho',goal:1,text:'Esteja na peça para onde Heitor ia correr e faça-o parar.',reward:'+1 Favor e Glória.'},
    ajax:{name:'O escudo sob as muralhas',goal:2,text:'Resista de pé a 2 ataques troianos perto das muralhas (M1, M4, P7, P4 ou B5).',reward:'+1 Favor e Glória.'},
    menelau:{name:'Irmão de armas',goal:1,text:'Socorra ou cure um aliado.',reward:'+1 Favor e Glória.'},
    agamemnon:{name:'Ninguém fica para trás',goal:1,text:'Heitor cai sem nenhum herói caído no campo.',reward:'+1 Favor e Glória.'}
  };
  const CHRONICLE={
    2:{id:'portao',effect:"A cidade olha para Andrômaca: o Alarme cai 1.",title:'Diante do portão',text:'Andrômaca chama Heitor do alto da muralha, com o menino nos braços. Ele não responde: a vergonha diante dos troianos fala mais alto.'},
    3:{id:'corrida',effect:"Troia corre com ele pelo bosque: o Alarme sobe 1.",title:'A corrida',text:'Heitor corre entre as árvores, e Aquiles atrás dele, como o falcão atrás da pomba. Não correm por um prêmio de jogos: correm pela vida de Heitor.'},
    4:{id:'priamo',effect:"Os troianos choram com o rei: o Alarme cai 1.",title:'Príamo',text:'Do alto da torre, Príamo implora ao filho que entre. Ao lado dele, Hécuba chora: "Não fiques lá fora, filho."'},
    5:{id:'fontes',effect:"Água das fontes: o herói mais ferido recupera 1 de vida.",title:'As duas fontes',text:'Passam pelas fontes onde Troia lavava roupa nos dias de paz.'},
    6:{id:'balanca',effect:"O prato de Heitor desce: +1 de Favor.",title:'A balança',text:'No Olimpo, Zeus ergue a balança de ouro.'},
    7:{id:'ultimo',effect:"Troia chama o príncipe para as portas: o Alarme sobe 1.",title:'O último passo',text:'Toda vez que Heitor tenta chegar às portas, onde os arqueiros da muralha o cobririam, Aquiles corta o caminho e o empurra de volta para o bosque.'}
  };
  // A peste de Apolo (opção "Recusar"): castigo em ciclo, crescendo 1 a cada ciclo.
  const PLAGUE=['vida','favor','comida'];
  const clone=s=>JSON.parse(JSON.stringify(s));
  const heroName=id=>HEROES.find(d=>d.id===id)?.name||id;
  const up=h=>h.hp>0&&!h.away;
  const label=(s,h)=>h.patroclus?'Pátroclo':heroName(h.id);
  // Pátroclo (CENARIO-MISSAO-3.md): entra no lugar de Aquiles se Agamêmnon tomar Briseida. Cai sem socorro; só a morte dele traz Aquiles de volta.
  const SCALES={title:'A balança de Zeus',text:'O céu escurece sobre a planície. Por um instante, o barulho da batalha some, e Pátroclo ouve apenas o próprio coração dentro da armadura emprestada. No alto do Ida, Zeus ergue a balança de ouro. Num prato, põe a sorte de Pátroclo; no outro, a de Heitor.',
    speech:'"Filho de Menécio. Vestes o bronze de Aquiles, e Troia inteira te teme por causa dele. Heitor saiu do portão. Vai ao encontro dele, e os deuses lembrarão o teu nome."',
    face:{motto:'O bronze cai, mas o golpe fica.',items:['O estrago que fizeres em Heitor ele levará consigo.','Aquiles voltará, e os troianos fugirão diante da ira dele.','Os deuses honrarão a tua coragem: +2 de Favor.','O teu nome ficará entre os que não se esquecem.']},
    flee:{motto:'Viverás, à sombra de quem não voltará.',items:['Pátroclo segue lutando, sem a força de Aquiles.','Aquiles não volta mais à guerra.']},
    close:'A balança oscila e não decide. A escolha é tua.'};
  const PATROCLUS_TEXT={
    facing:'Pátroclo cai com a lança de Heitor no peito. O elmo de Aquiles rola pela poeira. Nos navios negros, Aquiles ouve a notícia e solta um grito que atravessa a planície. Os cavalos troianos recuam. Os homens de Heitor olham para o mar, e pela primeira vez sentem medo.',
    other:'Pátroclo cai longe de Heitor, numa escaramuça sem nome. Aquiles chora o amigo e volta à guerra, mas a balança de Zeus não se mexeu: essa morte não foi a que os deuses pesaram.',
    alive:'Pátroclo sobrevive ao dia. Nos navios negros, Aquiles continua de braços cruzados. A balança de Zeus volta a subir; ela será pesada outra vez.'};
  function patroclusFalls(s){const h=s.heroes.find(a=>a.patroclus);if(!h||h.hp>0)return;s.patroclus.engaged=false;const heitor=s.enemies.find(e=>e.type==='heitor'&&e.zone===h.zone),facing=!!heitor&&s.patroclus.struck;
    h.patroclus=false;h.away=true;h.hp=0;h.ap=0;h.zone='N4';s.patroclus.status='fallen';s.patroclus.facing=facing;s.patroclus.returnRound=s.round+1;
    if(facing){addFavor(s,2,'os deuses honram a coragem de Pátroclo');if(!s.glory.includes('patroclo'))s.glory.push('patroclo');}
    s.lastFind={zone:'N4',title:'A morte de Pátroclo',text:(s.patroclus.apollo?'Pátroclo sobe três vezes o muro, e três vezes Apolo o empurra de volta. Envolto em névoa, o deus o golpeia pelas costas, e a armadura de Aquiles cai na poeira. ':'')+PATROCLUS_TEXT[facing?'facing':'other']+' Aquiles volta à guerra na próxima rodada, nos navios negros. Na mesa: retirem Pátroclo do mapa.'};log(s,'Pátroclo caiu'+(facing?' de frente para Heitor':'')+'. Não há socorro: ele sai de cena. Aquiles volta na próxima rodada.');}
  // O duelo de Pátroclo (07/10/2026): na Ira de Aquiles, Heitor já está junto às muralhas. Na vez dele, golpeia Pátroclo,
  // e Apolo intervém: Pátroclo cai. O dano que ele deixou em Heitor fica. Depois, Heitor volta a correr.
  function patroclusDuel(s,e){const p=s.heroes.find(a=>a.patroclus);s.patroclus.engaged=false;if(!p||!up(p))return;const hp0=p.hp;HEROES.damage(s,p,e.attack??3,log,{distance});s.lastAttacks.push({enemy:e.id,hero:p.id,damage:hp0-p.hp,ranged:false});
    p.hp=0;p.ap=0;s.patroclus.apollo=true;patroclusFalls(s);s.chase.status='running';log(s,'Apolo interveio no duelo: Pátroclo caiu diante das muralhas.');}
  function achillesReturns(s){const h=s.heroes.find(a=>a.id==='aquiles');if(!h||s.patroclus.status!=='fallen'||s.round<s.patroclus.returnRound)return;const saved=s.patroclus.saved;
    Object.assign(h,{away:false,level:saved.level,known:[...saved.known],onceUsed:[...saved.onceUsed],used:[],zone:'N4'});h.hp=HEROES.stats(h).maxHp;h.ap=HEROES.stats(h).actions;s.patroclus.status='avenged';
    let text='Aquiles volta à guerra, com a armadura nova e todas as suas habilidades.';
    if(s.patroclus.facing){const near=s.enemies.filter(e=>e.type!=='heitor'&&distance(e.zone,'N4')<=1);for(const e of near){e.intimidated=true;const away=ACTIVE[e.zone].links.slice().sort((a,b)=>distance(b,'N4')-distance(a,'N4'))[0];if(distance(away,'N4')>distance(e.zone,'N4')){e.zone=away;reveal(s,away,'troia');}}text+=near.length?' Diante da ira dele, os troianos por perto fogem e não atacam nesta rodada.':' Nenhum troiano ousa ficar por perto.';}
    s.lastFind=s.lastFind?{...s.lastFind,text:s.lastFind.text+' '+text}:{zone:'N4',title:'A ira de Aquiles',text};log(s,'Aquiles voltou à guerra nos navios negros (N4).');}
  function log(s,msg){s.log.unshift(msg);s.log=s.log.slice(0,80);}
  function isRevealed(s,zone){return s.revealed.includes(zone);}
  function reveal(s,zone,by='heroi'){if(!ACTIVE[zone]||isRevealed(s,zone))return false;s.revealed.push(zone);s.lastReveals.push(zone);log(s,(by==='troia'?'Tropas troianas surgiram em '+zone+'. ':'Nova peça: ')+'posicionem '+ACTIVE[zone].name+' na mesa.');return true;}
  function spawn(s,zone,type='explorador'){const e=TROOPS.create('e'+s.nextEnemy++,zone,type);if(type==='heitor'&&s.scrolls.includes('segredos-1'))e.armor=0;s.enemies.push(e);reveal(s,zone,'troia');return e;}
  function startingAbilities(id,options){const known=options.known?.[id];if(Array.isArray(known)&&known.length&&known.every(n=>Number.isInteger(n)&&n>=0&&n<=2))return [...new Set(known)].sort();if(!options.abilities)return [0,1,2];const n=options.abilities[id];if(!Number.isInteger(n)||n<0||n>2)throw Error('Escolham a habilidade inicial de cada herói.');return [n];}
  function newGame(options={}){
    const players=options.players??1,ids=options.heroes??['odisseu','agamemnon','aquiles'],owners=options.owners??ids.map((_,i)=>i%players+1);
    const playerNames=Array.from({length:players},(_,i)=>String(options.playerNames?.[i]||`Jogador ${i+1}`).trim().slice(0,30));
    // Equipe vinda da campanha: pode ter menos heróis (os mortos não voltam), inclusive sem Odisseu ou Agamêmnon.
    const camp=options.campaign===true,validTeam=camp?(Number.isInteger(players)&&players>=1&&players<=5&&ids.length>=1&&ids.length<=5&&new Set(ids).size===ids.length&&ids.every(id=>HEROES.some(h=>h.id===id))&&owners.length===ids.length&&owners.every(n=>Number.isInteger(n)&&n>=1&&n<=players)&&new Set(owners).size===players):!(!Number.isInteger(players)||players<1||players>5||ids.length!==Math.max(3,players)||!ids.includes('odisseu')||!ids.includes('agamemnon')||new Set(ids).size!==ids.length||ids.some(id=>!HEROES.some(h=>h.id===id))||owners.length!==ids.length||owners.some(n=>!Number.isInteger(n)||n<1||n>players)||new Set(owners).size!==players);
    if(!validTeam)throw Error('Odisseu e Agamêmnon são obrigatórios. Complete a equipe e atribua ao menos um herói a cada jogador.');
    const legacy=options.legacy||{},scrolls=[...new Set(options.scrolls||[])];
    const revealed=ALL.filter(z=>!options.revealedZones||options.revealedZones.includes(z)||['A1','N1','M1'].includes(z));
    const heroes=ids.map((id,i)=>{const h={...HEROES.create(id,options.levels?.[id]??1),owner:owners[i],zone:'A1',cargo:false,food:0,moves:0,away:false,known:startingAbilities(id,options)};const life=options.life?.[id];if(Number.isInteger(life))h.hp=Math.max(0,Math.min(HEROES.stats(h).maxHp,life));if(!h.hp)h.ap=0;h.startHp=h.hp;return h;});
    for(const h of heroes){const n=NEXUS[h.id];if(legacy.lost?.[h.id]&&n)h.lost={item:n.item,cards:[...n.cards],zone:'P2'};}
    const store=Math.max(0,Math.min(99,Number.isInteger(options.campFood)?options.campFood:0))+(scrolls.includes('pastores-1')?1:0);
    const criseida=legacy.criseida==='taken'?'camp':'free';const crisesHere=false;
    const s={version:VERSION,mission:MISSION,campaign:camp,route:'A',players,playerNames,round:1,phase:'heroes',result:null,reason:'',campFood:store,foodSetup:store>0&&heroes.some(h=>h.hp<HEROES.stats(h).maxHp),foodSpent:0,
      scrolls,legacy,campDamage:0,built:true,supplies:{},delivered:0,required:0,criseida,crisesDone:true,heitorStep:0,heitorHold:false,deifoboUsed:false,chase:{status:'waiting',dir:1,laps:0},duel:null,heitorDead:false,blocked:0,plague:0,plagueActive:false,embassy:0,patroclus:{status:'none'},glory:[],heitorOut:false,commanderDown:false,retreated:0,
      revealed:[...revealed],lastReveals:[],visited:[...revealed],alarm:0,alarmFired:[],combatZones:[],shipNoise:true,
      tokens:Object.fromEntries(Object.keys(TOKENS).map(zone=>[zone,{resolved:false,peeked:false}])),favor:Math.max(0,Math.min(FAVOR_MAX,Number.isInteger(options.favor)?options.favor:1)),invokedRound:0,
      encounter:null,personal:Object.fromEntries(ids.map(id=>[id,{progress:0,done:false}])),lastFeats:[],chronicle:null,
      guards:{},nextEnemy:1,heroes,enemies:[],log:[],outcome:null};
    const hec=TROOPS.create('e'+s.nextEnemy++,HEITOR_PATH[0],'heitor');Object.assign(hec,HEITOR,{maxHp:HEITOR.hp,noStats:true});hec.hp=Math.max(1,HEITOR.hp-(Number(legacy.heitorWounds)||0));if(scrolls.includes('segredos-1'))hec.armor=0;s.enemies.push(hec);s.heitorOut=true;
    // Pátroclo vivo na missão 3: ele segue no lugar de Aquiles, e Zeus pesa o destino dele de novo.
    const a=heroes.find(x=>x.id==='aquiles');if(a&&legacy.patroclus==='alive'){const saved=legacy.achillesSaved||{level:a.level,known:[...a.known],onceUsed:[]};s.patroclus={status:'active',struck:false,dealt:0,saved};Object.assign(a,{patroclus:true,level:1,known:[Math.min(...a.known)],used:[],onceUsed:[]});a.hp=Math.min(a.hp,HEROES.stats(a).maxHp);}
    if(!s.foodSetup&&s.patroclus.status==='active')s.encounter={id:'scales',zone:'A1',hero:'aquiles'};
    log(s,'Heitor está na trilha dos pinheiros (P7). Ele vai até diante das portas Ceias e não vai entrar. Quando Aquiles chegar a 2 peças dele, ele foge para o bosque.');use(s);
    return s;
  }
  function distance(from,to){const Z=ACTIVE;if(!Z[from]||!Z[to])return Infinity;const queue=[[from,0]],seen=new Set([from]);for(const [at,d] of queue){if(at===to)return d;for(const n of Z[at].links)if(!seen.has(n)){seen.add(n);queue.push([n,d+1]);}}return Infinity;}
  function knownDistance(s,from,to){use(s);if(!isRevealed(s,from)||!isRevealed(s,to))return Infinity;const queue=[[from,0]],seen=new Set([from]);for(const [at,d] of queue){if(at===to)return d;for(const n of ACTIVE[at].links)if(!seen.has(n)&&isRevealed(s,n)){seen.add(n);queue.push([n,d+1]);}}return Infinity;}
  function nextStep(zone,goal='A1'){return (CONNECTIONS[zone]||ACTIVE[zone].links).slice().sort((a,b)=>troyDistance(a,goal)-troyDistance(b,goal))[0];}
  // A ofensiva marcha para as tendas; ataca quem estiver no caminho, a uma peça.
  function huntGoal(s,e){const hec=s.enemies.find(x=>x.type==='heitor');if(e.type==='heitor')return 'M1';const prey=s.heroes.filter(h=>up(h)&&distance(e.zone,h.zone)<=1).sort((a,b)=>distance(e.zone,a.zone)-distance(e.zone,b.zone))[0];return prey?prey.zone:hec?hec.zone:'M1';}
  // Heitor procura qualquer peça que o aproxime do portão; só para se todas estiverem fechadas por heróis de pé.
  function chaseNext(s){const hec=s.enemies.find(e=>e.type==='heitor');if(!hec)return null;const i=CIRCUIT.indexOf(hec.zone);if(i<0){const to=ACTIVE[hec.zone].links.filter(z=>z!=='M1').sort((a,b)=>distance(a,FOREST_START)-distance(b,FOREST_START))[0];return {ahead:to,back:to,gate:false};}const at=d=>CIRCUIT[(i+d+CIRCUIT.length)%CIRCUIT.length];return {ahead:at(s.chase.dir),back:at(-s.chase.dir),gate:s.chase.laps>=1&&ACTIVE[hec.zone].links.includes('M1')};}
  function heitorOptions(s){const hec=s.enemies.find(e=>e.type==='heitor');if(!hec)return [];const d=distance(hec.zone,'M1');return ACTIVE[hec.zone].links.filter(z=>distance(z,'M1')===d-1);}
  function heitorNext(s){const opts=heitorOptions(s);return opts.find(z=>!s.heroes.some(h=>up(h)&&h.zone===z))||null;}
  // Aquiles proibiu os gregos de ferir Heitor: só ele o enfrenta. Sem Aquiles na equipe, qualquer herói pode.
  // Quem enfrenta Heitor: Aquiles (ou Pátroclo no lugar dele); sem ele, Ájax; sem os dois, Odisseu.
  // Só Aquiles enfrenta Heitor (09/10/2026): os outros heróis lutam contra os troianos, e os troianos lutam por Heitor.
  function championId(s){return 'aquiles';}
  const hasAchilles=s=>s.heroes.some(x=>x.id==='aquiles'&&!x.away&&!x.patroclus);
  function champion(s,h){return h.id===championId(s);}
  function heitorLeft(s){const hec=s.enemies.find(e=>e.type==='heitor');return hec?distance(hec.zone,'M1'):0;}
  // Quem atira de outra peça perde 1 de força: o tiro de longe é mais fraco que o golpe.
  // A trilha P1–P7 (pergaminho Rotas da costa II) é um segredo dos gregos: os tiros de Troia contam a distância sem ela.
  function troyDistance(from,to){if(!CONNECTIONS[from]||!CONNECTIONS[to])return Infinity;const queue=[[from,0]],seen=new Set([from]);for(const [at,d] of queue){if(at===to)return d;for(const n of CONNECTIONS[at])if(!seen.has(n)){seen.add(n);queue.push([n,d+1]);}}return Infinity;}
  // Ninguém se mete no duelo (09/10/2026): as tropas troianas não miram Aquiles enquanto ele enfrenta Heitor.
  const dueling=(s,h)=>s.chase?.status==='duel'&&h.id==='aquiles';
  function rangedTarget(s,e){const r=TROOPS.types[e.type]?.range||0;if(!r)return null;return HEROES.aim(s,e,s.heroes.filter(h=>up(h)&&!dueling(s,h)&&troyDistance(e.zone,h.zone)<=r).sort((a,b)=>troyDistance(e.zone,a.zone)-troyDistance(e.zone,b.zone)||a.hp-b.hp),distance);}
  function intimidationZone(s,e){return ACTIVE[e.zone].links.slice().sort((a,b)=>Number(s.heroes.some(h=>up(h)&&h.zone===a))-Number(s.heroes.some(h=>up(h)&&h.zone===b))||distance(b,'A1')-distance(a,'A1'))[0];}
  function alarmMax(){return ALARM_MAX;}
  function nextAlarm(s){const steps=Object.keys(ALARM_STEPS).map(Number).filter(n=>!s.alarmFired.includes(n)).sort((a,b)=>a-b);if(!steps.length||s.commanderDown)return {at:ALARM_MAX,entries:[]};const at=steps[0];return {at,entries:criseidaDelays(s,at)?[]:alarmEntries(s,at)};}
  function waves(s){return nextAlarm(s).entries.map(([zone])=>zone);}
  // Com Criseida no acampamento, Troia hesita: o primeiro reforço não vem (DILEMAS.md).
  function criseidaDelays(s,step){return step===3&&s.criseida==='camp';}
  function intent(e,s){use(s);if(e.type==='heitor'){const c=s.chase;if(c.status==='duel')return (c.duelStep||0)===0?'Arremessar a lança em Aquiles':(c.duelStep||0)===1?'Atacar Aquiles com a espada':'Só se defende';if(c.status==='stopped')return 'Parado: espera o duelo com Aquiles';if(c.status==='waiting')return e.zone!==PRIDE?'Ir até diante das portas Ceias (P4) e não entrar':'Parado por orgulho; foge quando Aquiles chegar a 2 peças';const n=chaseNext(s);return (n.gate?'Sem um grego de pé em M1, entra no portão e escapa; senão, ':'')+'fugir para '+n.ahead+(CIRCUIT.includes(e.zone)?' (volta '+(c.laps+1)+' de '+LAPS+')':', rumo ao bosque');}if(e.stunned)return 'Atordoado: perderá esta ativação';if(e.intimidated)return 'Intimidado: não poderá atacar nesta resposta';const lure=HEROES.taunt(s,e,distance,false);if(lure)return 'Priorizar Agamêmnon em '+lure.zone;const shot=rangedTarget(s,e);if(shot)return 'Atirar em '+heroName(shot.id)+(shot.zone!==e.zone?' em '+shot.zone:'');if(s.heroes.some(h=>h.zone===e.zone&&up(h)))return 'Atacar um herói aqui';const goal=huntGoal(s,e);if(goal!=='A1')return 'Atacar os gregos em '+goal;return e.zone==='A1'?'Atacar as tendas':'Avançar para '+ACTIVE[nextStep(e.zone)].name;}
  function finish(s,result,reason){finishCore(s,result,reason);if(s.outcome)s.outcome.legacy={...(s.outcome.legacy||{}),lost:Object.fromEntries(s.heroes.filter(h=>h.lost).map(h=>[h.id,true]))};}
  function finishCore(s,result,reason){if(s.result)return;s.result=result;s.phase='end';s.reason=reason;if(s.encounter?.id!=='ability')s.encounter=null;
    s.outcome={completed:MISSION,favor:s.favor,next:'O Paládio',campFood:s.campFood,revealedZones:[...s.revealed],scrolls:[...s.scrolls],commanders:{heitor:s.heitorDead?'dead':'alive'},legacy:{criseida:s.criseida,heitor:s.heitorDead?'dead':'escaped',heitorSlayer:s.heitorDead?(s.duel==='odisseu'||s.duel==='ajax'?s.duel:'aquiles'):null,patroclus:s.patroclus.status==='active'?'alive':s.patroclus.status==='none'?(s.legacy.patroclus||'none'):'dead',achillesSaved:s.patroclus.status==='active'?s.patroclus.saved:null},glory:[...s.glory],heroes:s.heroes.map(h=>({id:h.id,owner:h.owner,hp:h.hp,level:h.patroclus&&s.patroclus.saved?s.patroclus.saved.level:h.level,known:h.patroclus&&s.patroclus.saved?[...s.patroclus.saved.known]:[...h.known]}))};
    log(s,reason);}
  function defeat(s){if(s.result)return;patroclusFalls(s);if(!s.heroes.some(up))finish(s,'defeat','Todos os heróis caíram. Heitor volta para trás das muralhas.');}
  // Vitória: Heitor ferido até a metade recua, e Troia recua com ele.
  // Vitória: Heitor derrubado. Príamo pedirá o corpo, e começa a trégua do velório (missão 5).
  function victory(s){if(s.result||!s.heitorDead)return;finish(s,'victory',s.duel==='odisseu'?'Ferido de morte pela flecha de Odisseu, Heitor morre dentro das muralhas de Troia.':s.duel==='ira'?'Aquiles amarra Heitor ao carro pelos tornozelos e o arrasta até as naus, diante dos olhos de Troia.':s.duel==='ego'?'Aquiles leva às naus o corpo e as armas de Heitor, como prêmio.':'Heitor cai diante das muralhas de Troia.');}
  function addAlarm(s,amount,reason){
    if(s.result||!amount)return;const before=s.alarm;s.alarm=Math.max(0,Math.min(ALARM_MAX,s.alarm+amount));if(s.alarm===before)return;
    log(s,'Alarme de Troia '+(amount>0?'+':'')+amount+' ('+s.alarm+'/'+ALARM_MAX+'): '+reason+'.');
    for(const step of Object.keys(ALARM_STEPS).map(Number).sort((a,b)=>a-b)){
      if(s.alarm<step||s.alarmFired.includes(step))continue;s.alarmFired.push(step);if(s.commanderDown)continue;
      if(criseidaDelays(s,step)){log(s,'Com a filha do sacerdote no acampamento grego, Troia hesita: o primeiro reforço não vem.');continue;}
      const entries=alarmEntries(s,step);for(const [zone,type] of entries){spawn(s,zone,type);if(type==='heitor'){s.heitorOut=true;const p=s.heroes.find(a=>a.patroclus);if(p)s.encounter={id:'scales',zone:p.zone,hero:p.id};else if(s.heroes.some(a=>a.id==='aquiles'&&up(a))&&s.patroclus.status==='none')s.lastFind={zone:'M1',title:'Dois guerreiros',text:'Heitor sai pelo portão. Do outro lado da planície, Aquiles ergue a lança. Não há ira entre eles, só uma pergunta que os dois carregam desde a praia: quem é o maior guerreiro.'};}}
      log(s,(step===18?'Troia em peso! ':step===11?'Heitor sai pelo portão. ':step===7?'Páris aparece na muralha com o seu arco. ':'')+'Troia reage ao alarme '+step+': '+entries.map(([zone,type])=>TROOPS.types[type].short+' em '+zone).join(', ')+'.');
    }
    defeat(s);
  }
  function addFavor(s,amount,reason){if(s.result||!amount)return;const before=s.favor;s.favor=Math.max(0,Math.min(FAVOR_MAX,s.favor+amount));if(s.favor!==before)log(s,'Favor dos deuses '+(amount>0?'+':'')+amount+' ('+s.favor+'/'+FAVOR_MAX+'): '+reason+'.');}
  function feat(s,id,amount=1){
    const p=s.personal?.[id],def=PERSONAL[id],h=s.heroes.find(x=>x.id===id);if(!p||p.done||!def||!h||s.result)return;
    if(h.patroclus)return; // Pátroclo não cumpre os feitos de Aquiles.
    // A partir da missão 3, o feito rende Favor e Glória (registro para o epílogo, sem efeito de regra).
    p.progress=Math.min(def.goal,p.progress+amount);if(p.progress<def.goal)return;p.done=true;s.lastFeats.push(id);if(!s.glory.includes(id))s.glory.push(id);addFavor(s,1,'o feito de '+heroName(id));
    log(s,'Feito de '+heroName(id)+': '+def.name+'. '+def.reward);
  }
  function eat(s,h,amount){const room=h&&up(h)?Math.max(0,HEROES.stats(h).maxHp-h.hp):0,gain=Math.min(room,amount),stored=amount-gain;if(gain)h.hp+=gain;s.campFood+=stored;
    const meal=[gain?'+'+gain+' de vida para '+heroName(h.id):'',stored?'+'+stored+' comida no armazém'+(gain?'':' (a vida já estava cheia)'):''].filter(Boolean).join(' e ');s.lastMeal=meal;return meal;}
  // Custo pago em comida do armazém; o que faltar sai da vida de Agamêmnon (o rei responde pela expedição).
  function payFood(s,amount,reason){const fromStore=Math.min(s.campFood,amount);s.campFood-=fromStore;const rest=amount-fromStore,king=s.heroes.find(h=>h.id==='agamemnon');let lost=0;if(rest&&king&&king.hp>0){lost=Math.min(king.hp,rest);king.hp-=lost;if(!king.hp)king.ap=0;}log(s,reason+': '+fromStore+' comida do armazém'+(lost?' e '+lost+' de vida de Agamêmnon':'')+'.');return {fromStore,lost};}
  const CHRONICLE_CHECKS={
    estacas:{check:s=>s.heroes.some(h=>up(h)&&h.zone==='A2'),success:s=>addAlarm(s,-1,'as estacas seguraram a primeira carga'),fail:s=>addAlarm(s,1,'os troianos arrancaram as estacas')},
    batedores:{check:s=>!s.enemies.some(e=>e.type==='explorador'&&isRevealed(s,e.zone)),success:s=>addAlarm(s,-1,'nenhum batedor mede a linha grega'),fail:s=>log(s,'Crônica: os batedores continuam a medir a linha.')},
    navios:{check:s=>s.heroes.some(h=>up(h)&&h.zone==='N1'),success:s=>log(s,'Crônica: a tocha foi apagada antes de alcançar os navios.'),fail:s=>{s.campDamage++;log(s,'Crônica: o fogo pegou numa tenda ('+s.campDamage+'/'+TENTS+' danos).');defeat(s);}}
  };
  function resolveChronicle(s){const c=s.chronicle;if(!c||c.status!=='open'||s.result)return;const rule=CHRONICLE_CHECKS[c.id];const ok=c.favored||rule.check(s);c.status=ok?'success':'fail';s.chronicleResult={id:c.id,status:c.status};(ok?rule.success:rule.fail)(s);if(!ok&&!s.result)escalate(s,c.id);}
  // Pedido descumprido: Troia manda um contingente ligado à história. Uma tropa; duas com 5 heróis.
  const ESCALATION={"estacas":["P2","lanceiro","Sem as estacas, outra companhia avança pela planície"],"batedores":["P3","explorador","Os batedores trazem mais homens"],"navios":["N2","lanceiro","Uma companhia desce à praia atrás da tocha"]};
  function escalate(s,id){const e=ESCALATION[id];if(!e||s.commanderDown)return;const n=s.heroes.length>=5?2:1;for(let i=0;i<n;i++)spawn(s,e[0],e[1]);s.escalation=e[2];if(!s.nexusDone)loseItem(s,'aquiles',e[0],'Apolo, envolto em névoa, arranca as sandálias de Aquiles.');log(s,'Crônica: '+e[2]+' ('+n+' '+(TROOPS.types[e[1]].short)+' em '+e[0]+').');}
  const CHRONICLE_FX={"portao":["alarm",-1],"corrida":["alarm",1],"priamo":["alarm",-1],"fontes":["heal",0],"balanca":["favorUp",0],"ultimo":["alarm",1]};
  const CHRONICLE_TITLE=id=>(((Object.values(CHRONICLE).find(c=>c.id===id))||{}).title||id).toLocaleLowerCase('pt-BR');
  // Crônicas que só contavam história: cada uma traz um efeito pequeno, positivo ou negativo, ligado ao texto (06/10/2026).
  function chronicleEffect(s,id){const fx=CHRONICLE_FX[id];if(!fx||s.result)return;const [kind,arg]=fx,alive=s.heroes.filter(h=>h.hp>0&&!h.away),why='crônica '+CHRONICLE_TITLE(id),max=h=>HEROES.stats(h).maxHp,say=t=>log(s,'Crônica: '+t);
    if(kind==='alarm')addAlarm(s,arg,why);
    else if(kind==='favorDown'){if(s.favor>0)addFavor(s,-1,why);else addAlarm(s,1,why);}
    else if(kind==='favorUp')addFavor(s,1,why);
    else if(kind==='food'){s.campFood+=arg;say('+'+arg+' comida no armazém.');}
    else if(kind==='feed'){if(s.campFood>0){s.campFood--;say('os curandeiros levaram 1 comida do armazém.');}else{const w=alive.filter(h=>h.hp>1).sort((a,b)=>a.hp-b.hp)[0];if(w){w.hp--;say(heroName(w.id)+' perde 1 de vida.');}}}
    else if(kind==='heal'){const w=alive.filter(h=>h.hp<max(h)).sort((a,b)=>a.hp-b.hp)[0];if(w){w.hp++;say(heroName(w.id)+' recupera 1 de vida.');}}
    else if(kind==='healZone'){for(const h of alive)if(h.zone===arg&&h.hp<max(h)){h.hp++;say(heroName(h.id)+' recupera 1 de vida.');}}
    else if(kind==='hurtZone'){for(const h of alive)if(h.zone===arg&&h.hp>1){h.hp--;say(heroName(h.id)+' perde 1 de vida.');}}
    else if(kind==='cargoSlow'){for(const h of alive)if(h.cargo&&h.ap>0){h.ap--;say(heroName(h.id)+' tem 1 ação a menos.');}}
    else if(kind==='nearGateSlow'){const h=alive.slice().sort((a,b)=>distance(a.zone,'M1')-distance(b.zone,'M1'))[0];if(h&&h.ap>0){h.ap--;say(heroName(h.id)+' tem 1 ação a menos.');}}
    else if(kind==='kingAction'){const k=alive.find(h=>h.id==='agamemnon');if(k){k.ap++;k.bonusActions=(k.bonusActions||0)+1;say('Agamêmnon tem 1 ação a mais.');}}
    else if(kind==='refresh'){for(const h of alive)h.used=[];say('as cartas usadas se desviram.');}
    else if(kind==='spawn')spawn(s,arg[0],arg[1]);
  }
  function startChronicle(s){const entry=CHRONICLE[s.round];if(!entry||s.result){s.chronicle=null;return;}s.chronicle={round:s.round,id:entry.id,status:CHRONICLE_CHECKS[entry.id]?'open':'told'};if(s.chronicle.status==='told')chronicleEffect(s,entry.id);log(s,'Crônica da rodada '+s.round+': '+entry.title+'.');}
  function enter(s,h,zone){h.zone=zone;reveal(s,zone);if(!s.visited.includes(zone))s.visited.push(zone);}
  function dropCargo(){}
  function retreat(s){s.commanderDown=true;s.retreated=s.enemies.length;s.enemies=[];log(s,'Heitor, ferido, recua para trás do portão. A ofensiva troiana recua com ele.');}
  function kill(s,e,damage,ignoreArmor=0){const armor=ignoreArmor===true?0:Math.max(0,(e.armor||0)-ignoreArmor);const dealt=Math.max(0,damage-armor);e.hp-=dealt;if(e.type==='heitor'&&s.patroclus?.engaged&&e.hp<1)e.hp=1;
    if(e.hp<=0){s.enemies=s.enemies.filter(a=>a.id!==e.id);log(s,TROOPS.label(e)+' derrotado em '+e.zone+'.');if(e.type==='heitor'){s.heitorDead=true;s.commanderDown=true;s.retreated=s.enemies.length;s.enemies=[];log(s,'Heitor caiu. As tropas troianas fogem para dentro da cidade.');}}return dealt;}
  function strike(s,h,e,amount,options={}){
    const type=e.type,before=e.hp,zone0=e.zone;if(h.patroclus&&type==='heitor')s.patroclus.struck=true;
    if(options.precision)e.hp=1;else kill(s,e,amount,options.piercing||h.id==='odisseu');
    if(h.patroclus&&type==='heitor')s.patroclus.dealt+=Math.max(0,before-Math.max(0,e.hp));
    const hurt=e.hp<before||!s.enemies.includes(e);
    if(type==='heitor'&&s.heitorDead&&!s.duel&&h.id==='aquiles'&&!h.patroclus)s.duel=s.patroclus.status==='avenged'||s.legacy.patroclus==='dead'?'ira':'ego';
    if(type==='heitor'&&s.heitorDead){if(h.id==='aquiles'&&!h.patroclus)feat(s,'aquiles');if(s.heroes.some(a=>a.id==='agamemnon'&&up(a))&&s.heroes.every(a=>a.hp>0))feat(s,'agamemnon');}
    if(s.commanderDown)return;
    if(e.hp>0&&options.breakArmor)e.armor=0;
    if(e.hp>0&&options.stun)e.stunned=true;
    // No duelo, Heitor não devolve cada golpe: ele golpeia Aquiles na fase de Troia.
    if(e.hp>0&&!e.stunned&&!options.ranged&&!(TROOPS.types[e.type]?.range>0)&&!(e.type==='heitor'&&s.chase?.status==='duel')){const damage=HEROES.damage(s,h,Math.floor((e.attack??2)/2),log,{ignoreGuard:true,distance});log(s,'Rebote de '+TROOPS.label(e)+': '+damage+' de dano.');}
  }
  function moveHero(s,h,target){
    const attacker=s.enemies.filter(e=>e.zone===h.zone&&!e.stunned).sort((a,b)=>(a.attack??2)-(b.attack??2)||a.hp-b.hp)[0];
    if(attacker){const origin=h.zone,amount=Math.floor((attacker.attack??2)/2),damage=HEROES.damage(s,h,amount,log,{ignoreArmor:true,distance});log(s,'Golpe de fuga em '+origin+': '+TROOPS.label(attacker)+' causou '+damage+' de dano em '+heroName(h.id)+'.');if(!h.hp)return false;}
    h.moves++;enter(s,h,target);return true;
  }
  function interactions(s,h){
    const lostHere=s.heroes.find(o=>o.lost&&o.lost.zone===h.zone);
    use(s);const list=[],foes=s.enemies.some(e=>e.zone===h.zone),add=(id,label,detail,available=true)=>list.push({id,label,detail,available:available&&!foes});if(lostHere)add('recover','Recuperar '+lostHere.lost.item,'Devolver a '+heroName(lostHere.id)+' · sem inimigos na peça');
    if(h.zone==='A1'&&s.plagueActive)add('council','Conselho de guerra','Reunir os reis e decidir de novo sobre Criseida');
    const achilles=s.heroes.find(a=>a.id==='aquiles');
    if(h.zone==='N4'&&achilles&&s.patroclus.status==='active'&&s.embassy<2&&['odisseu','ajax'].includes(h.id))add('embassy','Embaixada a Aquiles ('+s.embassy+'/2)','2 ações em N4, sem inimigos, de Odisseu ou Ájax');
    const hec=s.enemies.find(e=>e.type==='heitor');if(hec&&hec.zone===h.zone&&s.chase.status==='stopped'&&champion(s,h))list.push({id:'duel',label:'Enfrentar Heitor',detail:'Heitor parou: o duelo',available:true});
    const token=s.tokens[h.zone];if(token&&!token.resolved&&isRevealed(s,h.zone))add('explore','Investigar: '+tokenOf(s,h.zone).hint.toLocaleLowerCase('pt-BR'),token.peeked?'Atena revelou: '+foundPreview(s,h.zone)+' A busca faz barulho (Alarme +1).':'Ninguém sabe o que há ali; a busca faz barulho (Alarme +1)');
    return list;
  }
  function foundPreview(s,zone){return tokenOf(s,zone).found.split('{hero}').join('quem investigar');}
  function tokenDetail(zone){const t=TOKENS[zone];return t?'+'+t.amount+' comida':'';}
  function interaction(s,h){const list=interactions(s,h);return list.find(x=>x.available)||list[0]||{id:null,label:'Explorar',detail:'Nada para resolver aqui',available:false};}
  function resolveToken(s,h,def){const t=tokenOf(s,h.zone);s.tokens[h.zone].resolved=true;const zone=h.zone;const message='explorou '+t.name+': '+eat(s,h,t.amount);s.lastFind={zone,title:t.hint,text:t.found.split('{hero}').join(def.name)};if(s.lastMeal){s.lastFind.text+=' '+s.lastMeal.charAt(0).toUpperCase()+s.lastMeal.slice(1)+'.';s.lastMeal=null;}addAlarm(s,1,'o barulho da busca em '+zone+' chama atenção');return message;}
  // Eventos nexo: um herói perde o equipamento, e as cartas que dependem dele ficam viradas até alguém recuperá-lo.
  // Ájax perde duas (as duas precisam do escudo); os outros, uma. O objeto não recuperado segue perdido na missão seguinte.
  const NEXUS={
    odisseu:{item:'o arco de Ítaca',cards:[0],lost:'Disparo Duplo funciona com qualquer arco; a Precisão, não: só o arco dele tem a calibração que a mão conhece.',found:'Odisseu testa a corda do arco como fez diante dos pretendentes, e sorri. A Precisão volta.'},
    ajax:{item:'o escudo de Ájax',cards:[0,1],lost:'Sem o escudo de sete couros, Ájax não tem o Escudo de Bronze nem o Golpe de Escudo.',found:'Ájax ergue de novo o escudo de sete couros. O Escudo de Bronze e o Golpe de Escudo voltam.'},
    aquiles:{item:'as sandálias de Aquiles',cards:[1],lost:'Descalço sobre as pedras, Aquiles não consegue a Investida.',found:'Aquiles amarra as sandálias. A Investida volta.'},
    agamemnon:{item:'o cetro de Agamêmnon',cards:[2],lost:'Sem o cetro, os troianos não temem o rei: Agamêmnon perde a Intimidação.',found:'O cetro volta às mãos do rei. A Intimidação volta.'}};
  function loseItem(s,id,zone,why){const h=s.heroes.find(x=>x.id===id&&x.hp>0&&!x.away&&!x.patroclus),n=NEXUS[id];if(!h||!n||h.lost||!n.cards.some(c=>h.known.includes(c)))return false;
    // O objeto cai numa peça que já está na mesa: a mais perto de onde a crônica falhou.
    if(!isRevealed(s,zone))zone=s.revealed.filter(z=>z!=='A1').sort((p,q)=>distance(p,zone)-distance(q,zone))[0]||zone;
    h.lost={item:n.item,cards:[...n.cards],zone};s.nexusDone=true;const names=n.cards.map(c=>HEROES.find(d=>d.id===id).cards[c].name).join(' e ');
    s.lastFind={zone,title:'Perderam '+n.item,text:why+' '+n.lost+' Na mesa: virem para baixo '+names+' e coloquem 1 ficha de exploração em '+zone+': é onde '+n.item+' está.'};log(s,heroName(id)+' perdeu '+n.item+'. Recuperem-no em '+zone+'.');return true;}
  function recoverItem(s,h,owner){const n=NEXUS[owner.id];owner.lost=null;s.lastFind={zone:h.zone,title:'Recuperaram '+n.item,text:(h.id===owner.id?'':heroName(h.id)+' devolve '+n.item+'. ')+n.found+' Na mesa: retirem a ficha de '+h.zone+' e virem a carta para cima.'};log(s,heroName(h.id)+' recuperou '+n.item+'.');}
  function act(state,heroId,action,target){
    const s=clone(state),h=s.heroes.find(h=>h.id===heroId),fail=error=>({ok:false,error,state});use(s);
    if(s.result||s.phase!=='heroes')return fail('Esta missão já terminou.');
    if(s.foodSetup)return fail('Concluam a distribuição da vida antes da primeira ação.');
    if(s.encounter)return fail('Resolvam a decisão antes de continuar.');
    if(!h||h.away)return fail(h?.away?'Aquiles está nos navios negros e não luta.':'Herói desconhecido.');
    if(h.hp<=0||(h.ap<=0&&action!=='rescue'))return fail('Escolha um herói de pé com ações disponíveis.');
    if((action==='attack'||action.startsWith('card:'))&&String(target??'').split(',').some(id=>s.enemies.find(e=>e.id===id)?.type==='heitor')&&!(h.patroclus&&s.patroclus?.engaged)&&!(h.id==='aquiles'&&!h.patroclus))return fail('Só Aquiles enfrenta Heitor. Os outros lutam contra os troianos.');
    s.lastReveals=[];s.lastFeats=[];s.lastLearn=null;s.lastFind=null;
    const def=HEROES.find(d=>d.id===h.id),foes=()=>s.enemies.filter(e=>e.zone===h.zone),visible=e=>e&&isRevealed(s,e.zone);let message='';
    if(action==='move'){if(!ACTIVE[h.zone].links.includes(target))return fail('Escolha uma região conectada.');const origin=h.zone,known=isRevealed(s,target);message=moveHero(s,h,target)?(known?'moveu para '+target:'avançou para o desconhecido e revelou '+target):'tentou fugir de '+origin+', mas caiu antes de sair';}
    else if(action==='attack'){const e=s.enemies.find(e=>e.id===target&&visible(e)&&distance(h.zone,e.zone)<=HEROES.stats(h).range);if(!e)return fail('Escolha um inimigo no alcance básico.');strike(s,h,e,HEROES.stats(h).attack,{ranged:h.id==='odisseu'||e.zone!==h.zone});message='atacou: '+HEROES.dealt(h,e,HEROES.stats(h).attack)+' de dano';}
    else if(action==='interact'){
      const options=interactions(s,h),choice=target?options.find(x=>x.id===target):options.find(x=>x.available);
      if(choice?.id==='recover'&&choice.available){const owner=s.heroes.find(o=>o.lost&&o.lost.zone===h.zone);recoverItem(s,h,owner);h.ap--;h.lastAction='interact';return {ok:true,state:s,message:heroName(h.id)+' recuperou '+NEXUS[owner.id].item};}
      if(choice.id!=='duel'&&foes().length)return fail('Elimine os inimigos nesta peça antes de interagir.');
      if(!choice||!choice.available)return fail('Não há nada para resolver aqui.');
      if(choice.id==='explore')message=resolveToken(s,h,def);
      else if(choice.id==='council'){s.encounter={id:'crises',zone:'A1',council:true};message='reuniu os reis em conselho';}
      else if(choice.id==='duel'){const hec=s.enemies.find(e=>e.type==='heitor');
        if(h.patroclus){s.patroclus.engaged=true;s.lastFind={zone:h.zone,title:'O duelo de Pátroclo',text:'Pátroclo, na armadura de Aquiles, desafia Heitor diante das muralhas. Nesta rodada, ele pode atacar Heitor com as ações que restam; os outros heróis seguem jogando. Na fase de Troia, Heitor golpeia Pátroclo, e ali, junto ao muro, Apolo intervém. O dano que Pátroclo deixar em Heitor fica com ele.'};message='desafiou Heitor';}
        else{s.chase.status='duel';s.chase.duelStep=0;s.lastFind={zone:h.zone,title:'Aquiles e Heitor',text:'Heitor para e se volta. "Não fujo mais, filho de Peleu. Um de nós cai hoje." Ninguém mais se mete: os gregos seguram os troianos, e os troianos seguram os gregos. Aquiles ataca com as ações dele. Na fase de Troia, Heitor ataca duas vezes, primeiro com a lança, depois com a espada; depois disso, só se defende.'};log(s,'Aquiles desafiou Heitor. O duelo começou.');message='desafiou Heitor';}}
      else if(choice.id==='embassy'){s.embassy++;if(s.embassy<2)message='começou a embaixada a Aquiles (1/2)';else{s.lastFind={zone:'N4',title:'A embaixada',text:'Nas tendas negras, '+heroName(h.id)+' fala longamente: presentes, honras, a volta de Briseida. Aquiles escuta em silêncio e, por fim, responde que não lutará. A embaixada falhou, como os deuses sabiam que falharia.'};message='tentou trazer Aquiles de volta, mas ele recusou';}}
    }else if(action==='rest'){
      if(foes().length)return fail('Não é possível preparar habilidades com inimigos nesta peça.');if(!h.used.length)return fail('As habilidades já estão prontas. Vida só se recupera com comida encontrada.');h.used=[];message='preparou suas habilidades';
    }else if(action==='pray'){// A prece: 2 ações por 1 de Favor; com uma ação só, a ação e 1 comida do armazém.
      if(s.favor>=FAVOR_MAX)return fail('O Favor dos deuses já está no máximo.');if(h.ap>=2)h.ap--;else if(s.campFood>0)s.campFood--;else return fail('Com uma ação só, a prece pede 1 comida do armazém, e o armazém está vazio.');addFavor(s,1,'a prece de '+def.name);message='rezou aos deuses';
    }else if(action==='rescue'){
      const a=s.heroes.find(a=>a.id===target&&a.zone===h.zone&&a.hp===0&&!a.away);if(!a)return fail('Escolha um aliado caído nesta peça.');if(h.hp<2)return fail('Socorrer transfere 1 de vida: quem socorre precisa ter ao menos 2.');h.hp--;a.hp=1;a.ap=1;message='socorreu '+heroName(a.id)+', dando-lhe 1 da sua própria força';
    }else if(action.startsWith('card:')){
      const n=Number(action.slice(5)),c=def.cards[n];if(c&&h.known&&!h.known.includes(n))return fail('Este herói ainda não conhece esta habilidade.');if(h.lost?.cards?.includes(n))return fail('Sem '+h.lost.item+', '+def.name+' não pode usar '+c.name+'. Recuperem-no em '+h.lost.zone+'.');if(!c||c.passive||h.used.includes(n)||h.onceUsed.includes(n))return fail('Habilidade indisponível.');
      const e=s.enemies.find(e=>e.id===target&&visible(e)),a=s.heroes.find(a=>a.id===target&&!a.away);
      if(c.type==='attack'||c.type==='ranged'){if(!e||distance(h.zone,e.zone)>(c.type==='ranged'?1:0))return fail('Inimigo fora de alcance.');strike(s,h,e,c.value,{piercing:c.piercing,stun:c.stun,breakArmor:c.breakArmor,ranged:c.type==='ranged'});}
      else if(c.type==='multiRanged'){
        const ids=String(target).split(',').filter(Boolean),targets=[...new Set(ids)].map(id=>s.enemies.find(enemy=>enemy.id===id&&visible(enemy)));
        if(!targets.length||targets.length>2||targets.some(enemy=>!enemy)||new Set(targets.map(enemy=>enemy.zone)).size!==1||distance(h.zone,targets[0].zone)>1)return fail('Escolha até dois inimigos diferentes, juntos nesta área ou em uma área vizinha.');
        for(const enemy of targets){if(s.commanderDown)break;strike(s,h,enemy,c.value,{piercing:true,ranged:true});}
      }
      else if(c.type==='precision'){if(!e||distance(h.zone,e.zone)>1)return fail('Inimigo fora de alcance.');strike(s,h,e,0,{precision:true,piercing:true,ranged:true});}
      else if(c.type==='charge'){if(!e||!ACTIVE[h.zone].links.includes(e.zone))return fail('Escolha um inimigo em uma peça vizinha.');h.moves++;enter(s,h,e.zone);strike(s,h,e,c.value);
        // A Investida de Aquiles alcança Heitor em fuga (10/10/2026): o golpe acerta, e o duelo começa ali.
        if(e.type==='heitor'&&s.enemies.includes(e)&&s.chase.status!=='duel'){s.chase.status='duel';s.chase.duelStep=0;s.lastFind={zone:e.zone,title:'Aquiles alcança Heitor',text:'Aquiles salta como o falcão sobre a pomba e o alcança entre as árvores. O bronze acerta, e Heitor não tem mais para onde correr: se volta, com a lança na mão. "Não fujo mais, filho de Peleu." O duelo começa.'};log(s,'A Investida de Aquiles alcança Heitor: o duelo começa.');}}
      else if(c.type==='heal'){if(h.hp===HEROES.stats(h).maxHp)return fail('Vida completa.');h.hp=Math.min(HEROES.stats(h).maxHp,h.hp+c.value);}
      else if(c.type==='healAlly'){if(!a||a.id===h.id||a.zone!==h.zone||a.hp===HEROES.stats(a).maxHp)return fail('Escolha outro herói ferido nesta peça.');const fallen=a.hp===0;a.hp=Math.min(HEROES.stats(a).maxHp,a.hp+c.value);if(fallen)a.ap=1;}
      else if(c.type==='guard')s.guards[h.zone]=(s.guards[h.zone]||0)+c.value;
      else if(c.type==='guide'){const [id,zone]=String(target).split(':');const ally=s.heroes.find(a=>a.id===id&&a.id!==h.id&&a.zone===h.zone&&up(a));const steps=ally?knownDistance(s,h.zone,zone):Infinity;if(!ally||zone===h.zone||steps>c.value)return fail('Escolha um aliado nesta peça e um destino revelado a até duas áreas.');ally.moves++;enter(s,ally,zone);}
      else if(c.type==='sprint'){const steps=knownDistance(s,h.zone,target);if(target===h.zone||steps>2)return fail('Destino revelado a até duas peças.');h.moves++;if(steps===2){const mid=ACTIVE[h.zone].links.find(z=>isRevealed(s,z)&&ACTIVE[z].links.includes(target));enter(s,h,mid);}enter(s,h,target);}
      else if(c.type==='grantAction'){if(!a||a.id===h.id||a.zone!==h.zone||a.hp<=0)return fail('Escolha outro herói de pé nesta área.');a.ap++;a.bonusActions++;}
      else if(c.type==='taunt'){h.tauntRound=s.round;}
      else if(c.type==='refresh'){if(!a||a.id===h.id||a.zone!==h.zone||a.hp===0||!a.used.length)return fail('Escolha outro herói de pé com habilidades esgotadas nesta peça.');a.used=[];}
      else if(c.type==='intimidate'){const zone=e&&e.zone===h.zone?intimidationZone(s,e):null;if(!zone)return fail('Escolha um inimigo nesta área que possa recuar.');const origin=e.zone;kill(s,e,c.value,true);if(s.enemies.includes(e)){if(e.hold&&!e.post)e.post=origin;e.zone=zone;e.intimidated=true;reveal(s,zone,'troia');log(s,TROOPS.label(e)+' sofreu '+c.value+' de dano, recuou de '+origin+' para '+zone+' e não poderá atacar na próxima resposta.');}}
      else return fail('Habilidade desconhecida.');
      if(c.once)h.onceUsed.push(n);else h.used.push(n);message='usou '+c.name;
    }else return fail('Ação desconhecida.');
    // Aquiles alcançou Heitor e o feriu: Heitor se volta, e o duelo começa ali mesmo.
    const struck=s.enemies.find(e=>e.type==='heitor'&&String(target??'').split(',').includes(e.id));
    if(struck&&h.id==='aquiles'&&!h.patroclus&&s.chase.status!=='duel'&&(action==='attack'||action.startsWith('card:'))){s.chase.status='duel';s.chase.duelStep=0;
      if(!s.lastFind||s.lastFind.title!=='Aquiles alcança Heitor')s.lastFind={zone:struck.zone,title:'Aquiles alcança Heitor',text:'O bronze de Aquiles acerta, e Heitor não tem mais para onde correr. Ele se volta com a lança na mão: "Não fujo mais, filho de Peleu." O duelo começa.'};log(s,'Aquiles alcança Heitor: o duelo começa.');}
    if(action!=='rescue')h.ap=Math.max(0,h.ap-1);log(s,def.name+' '+message+'.');defeat(s);victory(s);return {ok:true,state:s};
  }
  function invoke(state,god,target){
    const s=clone(state),fail=error=>({ok:false,error,state}),g=GODS[god];use(s);
    if(!g)return fail('Deus desconhecido.');if(s.result||s.phase!=='heroes'||s.foodSetup)return fail('Não é possível invocar agora.');if(s.encounter)return fail('Resolvam a decisão antes de continuar.');
    if(s.invokedRound===s.round)return fail('Os deuses já foram invocados nesta rodada.');if(s.favor<g.cost)return fail(g.name+' exige '+g.cost+' de Favor.');
    s.lastReveals=[];s.lastFeats=[];s.lastLearn=null;s.lastFind=null;let message;
    if(god==='atena'){const tk=s.tokens[target];if(!tk||tk.resolved||tk.peeked||!isRevealed(s,target))return fail('Escolha uma ficha de exploração à vista.');tk.peeked=true;s.lastFind={zone:target,title:'Olhos de Atena',text:foundPreview(s,target)};message='Atena revelou o que há em '+target;}
    else if(god==='poseidon'){addAlarm(s,-2,'o mar revolto atrasa as tropas de Troia');message='o mar de Poseidon se agitou contra Troia';}
    else if(god==='deifobo'){if(s.deifoboUsed)return fail('Atena só se disfarça de Deífobo uma vez.');if(s.chase.laps<DEIFOBO_LAPS)return fail('Atena só engana Heitor depois que ele já deu uma volta pelo bosque em fuga.');if(!s.enemies.some(e=>e.type==='heitor'))return fail('Heitor não está em campo.');s.deifoboUsed=true;s.chase.status='stopped';message='Atena, com o rosto de Deífobo, convence Heitor a parar e lutar';}
    else return fail('Deus desconhecido.');
    s.favor-=g.cost;s.invokedRound=s.round;log(s,g.title+': '+message+' (Favor '+s.favor+'/'+FAVOR_MAX+').');defeat(s);victory(s);return {ok:true,state:s};
  }
  // As saídas que o comandante tem diante de Crises (DILEMAS.md).
  function crisesChoices(s){const list=['sacrifice'];if(s.heroes.some(h=>h.id==='aquiles'&&!h.away))list.push('briseida');if(!s.encounter?.council)list.push('refuse');list.push('intercede');return list;}
  function choose(state,choice){const r=chooseOne(state,choice);
    // Habilidade escolhida depois do fim da missão (feito cumprido na última ação): também segue para a campanha.
    if(r.ok&&r.state.outcome?.heroes)for(const oh of r.state.outcome.heroes){const h=r.state.heroes.find(x=>x.id===oh.id);if(h&&!h.patroclus)oh.known=[...h.known];}
    if(r.ok&&!r.state.encounter&&r.state.pendingAbility){const s=r.state,h=s.heroes.find(a=>a.id===s.pendingAbility);s.pendingAbility=null;const left=h?[0,1,2].filter(x=>!h.known.includes(x)):[];if(left.length)s.encounter={id:'ability',hero:h.id,zone:h.zone,choices:left};}return r;}
  function chooseOne(state,choice){
    const s=clone(state),fail=error=>({ok:false,error,state});use(s);if(!s.encounter)return fail('Não há decisão aberta.');
    s.lastReveals=[];s.lastFeats=[];s.lastLearn=null;s.lastFind=null;const enc=s.encounter,h=s.heroes.find(a=>a.id===enc.hero);
    if(enc.id==='crises'){
      if(!crisesChoices(s).includes(choice))return fail('Escolha indisponível.');
      const end=(title,text)=>{s.encounter=null;s.crisesDone=true;s.plagueActive=false;s.lastFind={zone:'A1',title,text};};
      if(choice==='sacrifice'){const paid=payFood(s,2,'A hecatombe a Apolo');s.criseida='returned';end('A hecatombe','Criseida volta ao pai num navio carregado de oferendas. Na praia, os bois são sacrificados a Apolo, e a fumaça sobe reta. '+(paid.lost?'Faltou comida no armazém, e o rei pagou com a própria força.':'O armazém ficou mais leve.'));log(s,'Criseida foi devolvida com sacrifício a Apolo.');return {ok:true,state:s};}
      if(choice==='briseida'){const a=s.heroes.find(x=>x.id==='aquiles');s.patroclus={status:'active',struck:false,dealt:0,saved:{level:a.level,known:[...a.known],onceUsed:[...a.onceUsed]}};
        Object.assign(a,{patroclus:true,level:1,known:[Math.min(...a.known)],used:[],onceUsed:[]});a.hp=HEROES.stats(a).maxHp;a.ap=HEROES.stats(a).actions;s.criseida='returned';
        end('A ira de Aquiles','Criseida volta ao pai. Para não ficar sem a sua parte, Agamêmnon manda buscar Briseida nas tendas de Aquiles. Aquiles não ergue a espada contra o rei: recolhe-se aos navios negros e não lutará. Pátroclo, o amigo, veste a armadura dele e sai com os Mirmidões. O jogador de Aquiles passa a jogar Pátroclo: a força inicial de Aquiles e uma só habilidade.');log(s,'Briseida foi tomada de Aquiles. Pátroclo veste a armadura de Aquiles e entra no lugar dele.');return {ok:true,state:s};}
      if(choice==='intercede'){if(s.favor<5)return fail('A intercessão exige 5 de Favor.');s.favor-=5;end('A intercessão','Atena fala com Zeus, e Zeus fala com Apolo. A peste passa ao largo das tendas, e Criseida continua no acampamento. Os deuses não farão isso de novo tão cedo.');log(s,'Um deus intercedeu junto a Zeus: a peste não virá (Favor −5).');return {ok:true,state:s};}
      if(choice==='refuse'){s.encounter=null;s.crisesDone=true;s.plagueActive=true;s.lastFind={zone:'A1',title:'A recusa',text:'Agamêmnon expulsa o velho sacerdote. Crises caminha pela praia até o mar e ergue as mãos para Apolo. À noite, os cães começam a morrer.'};log(s,'Agamêmnon recusou o resgate. A peste de Apolo começa.');return {ok:true,state:s};}
    }
    if(enc.id==='scales'){if(choice!=='ok')return fail('Escolha inválida.');s.encounter=null;log(s,'Zeus pesou o destino de Pátroclo e de Heitor.');return {ok:true,state:s};}
    if(enc.id==='ability'){const n=Number(choice);if(!h||!enc.choices.includes(n))return fail('Escolham uma das habilidades ainda não aprendidas.');h.known.push(n);h.known.sort();s.encounter=null;s.lastLearn={hero:h.id,kind:'ability',card:n};log(s,heroName(h.id)+' aprendeu '+HEROES.find(d=>d.id===h.id).cards[n].name+'. Virem a carta no tabuleiro do herói.');const next=s.pendingAbility&&s.heroes.find(a=>a.id===s.pendingAbility);s.pendingAbility=null;if(next){const left=[0,1,2].filter(x=>!next.known.includes(x));if(left.length)s.encounter={id:'ability',hero:next.id,zone:next.zone,choices:left};}return {ok:true,state:s};}
    return fail('Decisão desconhecida.');
  }
  function allocateFood(state,heroId,delta){
    const s=clone(state),h=s.heroes.find(hero=>hero.id===heroId),fail=error=>({ok:false,error,state});
    if(!s.foodSetup||!h||![1,-1].includes(delta))return fail('Distribuição indisponível.');
    if(delta===1){if(!s.campFood)return fail('O armazém está vazio.');if(h.hp>=HEROES.stats(h).maxHp)return fail('Este herói já está com a vida cheia.');h.hp++;s.campFood--;if(h.hp>0&&h.ap===0)h.ap=HEROES.stats(h).actions;}
    else{if(h.hp<=h.startHp)return fail('Só é possível devolver o que foi distribuído agora.');h.hp--;s.campFood++;if(!h.hp)h.ap=0;}
    return {ok:true,state:s};
  }
  function finishFoodSetup(state){const s=clone(state);if(!s.foodSetup)return {ok:false,error:'A distribuição já foi encerrada.',state};s.foodSetup=false;log(s,'Vida reposta com o armazém. Restam '+s.campFood+' comida(s) guardadas.');if(s.patroclus.status==='active')s.encounter={id:'scales',zone:'A1',hero:'aquiles'};return {ok:true,state:s};}
  // A peste da vez: vida, Favor ou comida, em ciclo, crescendo 1 a cada ciclo.
  function plagueStrike(s){const kind=PLAGUE[s.plague%3],amount=Math.floor(s.plague/3)+1;s.plague++;let text='';
    if(kind==='vida'){const hit=s.heroes.filter(up);for(const h of hit){h.hp=Math.max(0,h.hp-amount);if(!h.hp)h.ap=0;}text='A peste entra nas tendas: cada herói de pé perde '+amount+' de vida.';}
    else if(kind==='favor'){const paid=Math.min(s.favor,amount),rest=amount-paid;s.favor-=paid;const king=s.heroes.find(h=>h.id==='agamemnon');let lost=0;if(rest&&king&&king.hp>0){lost=Math.min(king.hp,rest);king.hp-=lost;}text='Os deuses viram as costas: '+(paid?'−'+paid+' de Favor':'não há Favor a perder')+(lost?', e Agamêmnon perde '+lost+' de vida':'')+'.';}
    else{const r=payFood(s,amount,'A peste estraga a comida');text='A peste estraga os mantimentos: '+r.fromStore+' comida do armazém'+(r.lost?' e '+r.lost+' de vida de Agamêmnon':'')+'.';}
    s.lastFind={zone:'A1',title:'A peste de Apolo',text:text+' No Conselho de guerra, em A1, o comandante pode mudar de ideia.'};log(s,'Peste de Apolo: '+text);}
  // Heitor (10/10/2026): orgulho, medo e fuga. Começa em P7 e vai até diante das muralhas (P4), mas não entra: ignorou o
  // conselho de Polidamas e não aguenta encarar os troianos. Fica parado até ver Aquiles a 2 peças; então foge para a torre do canto
  // (M2) e corre pelo bosque. Quem fecha a peça à frente o faz dar meia-volta; cercado, ou na terceira volta, ele para.
  // Depois da primeira volta o medo vence o orgulho: passando ao lado do portão sem um grego de pé em M1, ele entra e escapa.
  // Sempre em fuga, Heitor só contra-ataca quem o alcança na mesma peça (menos Aquiles: dele, ele só foge).
  function heitorRuns(s,e){const c=s.chase,standing=z=>s.heroes.some(h=>up(h)&&h.zone===z),blocker=z=>s.heroes.find(h=>up(h)&&h.zone===z),chaser=s.heroes.find(h=>up(h)&&(champion(s,h)||!hasAchilles(s)));
    // Parado, Heitor espera o desafio por uma fase de Troia; sem desafio, retoma o fôlego e volta a correr.
    if(c.status==='stopped'){if(!c.rested){c.rested=true;log(s,'Heitor espera, ofegante, sem ter para onde correr.');return;}c.rested=false;c.status='running';log(s,'Ninguém o desafiou: Heitor retoma o fôlego e volta a correr.');}
    if(c.status==='waiting'){
      if(e.zone!==PRIDE){e.zone=PRIDE;reveal(s,PRIDE,'troia');s.lastFind={zone:PRIDE,title:'O orgulho de Heitor',text:'Os troianos correram para dentro das muralhas como cervos assustados. Só Heitor ficou do lado de fora, diante das portas Ceias. "Ai de mim. Se eu entrar, Polidamas será o primeiro a me censurar: ele mandou levar o exército para a cidade, e eu não ouvi. Por minha imprudência perdi o exército. Tenho vergonha dos troianos e das troianas de longos mantos." E não entra.'};log(s,'Heitor para diante do portão (P4) e não entra, por orgulho.');return;}
      const near=s.heroes.some(h=>up(h)&&(champion(s,h)||!hasAchilles(s))&&distance(h.zone,e.zone)<=2);if(!near){log(s,'Heitor espera diante das portas Ceias, imóvel.');return;}
      c.status='running';s.lastFind={zone:e.zone,title:'O medo',text:(hasAchilles(s)?'Aquiles vem como o deus da guerra, sacudindo a lança de freixo sobre o ombro direito, e o bronze brilha em volta dele como fogo ou como o sol nascente.':'Os gregos vêm em linha, com o bronze brilhando.')+' Heitor o vê, e o tremor o toma. Não aguenta ficar: deixa as portas para trás e foge, rumo às torres e ao bosque.'};log(s,heroName(championId(s))+' se aproxima. Heitor foge para o bosque.');}
    // O contra-ataque: quem o alcança na mesma peça leva o golpe antes de ele voltar a correr.
    // De Aquiles ele só foge; os outros gregos que o alcançam levam o contra-ataque.
    const caught=s.heroes.find(h=>up(h)&&h.zone===e.zone&&!h.patroclus&&!(h.id==='aquiles'&&hasAchilles(s)));
    if(caught){const hp0=caught.hp,d=HEROES.damage(s,caught,e.attack??3,log,{distance});s.lastAttacks?.push({enemy:e.id,hero:caught.id,damage:hp0-caught.hp});log(s,'Heitor se volta e contra-ataca '+heroName(caught.id)+': '+d+' de dano.');if(!caught.hp)caught.ap=0;defeat(s);if(s.result)return;}
    // Depois da primeira volta, passando ao lado do portão, ele tenta entrar.
    if(c.laps>=1&&ACTIVE[e.zone].links.includes('M1')&&!standing('M1')){e.zone='M1';finish(s,'defeat','O medo vence o orgulho: as portas Ceias se abrem e Heitor desaparece dentro de Troia. O portão se fecha atrás dele.');return;}
    let to;
    if(!CIRCUIT.includes(e.zone)){const options=ACTIVE[e.zone].links.filter(z=>z!=='M1'&&!standing(z)).sort((a,b)=>distance(a,FOREST_START)-distance(b,FOREST_START)||distance(b,chaser?.zone||'A1')-distance(a,chaser?.zone||'A1'));to=options[0];if(!to){c.status='stopped';log(s,'Cercado antes do bosque, Heitor para e se volta para os gregos.');return;}}
    else{const i=CIRCUIT.indexOf(e.zone),at=d=>CIRCUIT[(i+d+CIRCUIT.length)%CIRCUIT.length];to=at(c.dir);
      if(standing(to)){const b=blocker(to);if(b?.id==='odisseu')feat(s,'odisseu');c.dir=-c.dir;to=at(c.dir);log(s,heroName(b.id)+' fecha o caminho em '+at(-c.dir)+': Heitor dá meia-volta.');
        if(standing(to)){c.status='stopped';log(s,'Cercado no bosque, Heitor para e se volta para os gregos.');return;}}}
    e.zone=to;reveal(s,to,'troia');s.heitorStep++;log(s,'Heitor corre para '+to+'.');
    if(to===FOREST_START&&CIRCUIT.includes(to)){if(s.heitorStep>1){c.laps++;log(s,'Heitor completa uma volta pelo bosque ('+c.laps+'/'+LAPS+').');if(c.laps>=LAPS){c.status='stopped';log(s,'Na terceira volta, Heitor para. As pernas não o levam mais.');}}}}
  function trojanTurn(state){
    const s=clone(state);use(s);if(s.result||s.phase!=='heroes'||s.foodSetup||s.encounter)return s;s.lastAttacks=[];s.escalation=null;s.lastReveals=[];s.lastFeats=[];s.lastLearn=null;s.lastFind=null;
    log(s,'Troia responde na rodada '+s.round+'.');
    for(const e of [...s.enemies]){
      if(!s.enemies.some(a=>a.id===e.id))continue;
      if(e.type==='heitor'&&s.patroclus.engaged){patroclusDuel(s,e);if(s.result)return s;continue;}
      if(e.type==='heitor'&&s.chase.status==='duel'){const a=s.heroes.find(x=>x.id==='aquiles'&&up(x)&&x.zone===e.zone);
        if(!a){s.chase.status='running';log(s,'Sem Aquiles diante dele, Heitor volta a correr.');continue;}
        const step=s.chase.duelStep||0;s.chase.duelStep=step+1;
        if(step<2){const amount=step===0?2:(e.attack??3),hp0=a.hp,d=HEROES.damage(s,a,amount,log,{distance});s.lastAttacks?.push({enemy:e.id,hero:a.id,damage:hp0-a.hp});
          s.lastFind=step===0?{zone:e.zone,title:'A lança',text:'Aquiles arremessa e erra; Atena devolve a lança às mãos dele sem que Heitor veja. A lança de Heitor bate no escudo de Hefesto e salta longe. Aquiles sente o golpe: '+d+' de dano.'}
            :{zone:e.zone,title:'A espada',text:'Heitor pede outra lança a Deífobo, e não há ninguém ao lado dele. "Que eu não morra sem glória." Puxa a espada e avança. Aquiles leva o golpe: '+d+' de dano. Depois disso, Heitor só se defende.'};
          log(s,(step===0?'A lança de Heitor':'A espada de Heitor')+': '+d+' de dano em Aquiles.');
          if(!a.hp){a.ap=0;s.chase.status='running';log(s,'Aquiles caiu. Heitor volta a correr.');}}
        else log(s,'Heitor ergue o escudo e só se defende.');
        defeat(s);if(s.result)return s;continue;}
      if(e.type==='heitor'){heitorRuns(s,e);if(s.result)return s;continue;}
      if(e.stunned){e.stunned=false;log(s,TROOPS.label(e)+' perdeu a ativação por Atordoamento.');continue;}
      const intimidated=!!e.intimidated;e.intimidated=false;
      const lure=HEROES.taunt(s,e,distance,false);
      if(lure&&lure.zone!==e.zone&&rangedTarget(s,e)!==lure){e.zone=ACTIVE[e.zone].links.slice().sort((a,b)=>distance(a,lure.zone)-distance(b,lure.zone))[0];reveal(s,e.zone,'troia');log(s,TROOPS.label(e)+' avançou para Agamêmnon em '+e.zone+'.');continue;}
      const guard=s.guards[e.zone]||0,ranged=intimidated?null:rangedTarget(s,e);
      // A flecha entrega de onde veio: atirar de uma peça fora da mesa revela a peça.
      if(ranged&&!isRevealed(s,e.zone))reveal(s,e.zone,'troia');
      const reach=lure&&(lure.zone===e.zone||((TROOPS.types[e.type]?.range||0)>0&&troyDistance(e.zone,lure.zone)<=TROOPS.types[e.type].range))?lure:null;
      const h=intimidated?null:ranged||reach||s.heroes.filter(h=>h.zone===e.zone&&up(h)&&!dueling(s,h)).sort((a,b)=>b.hp-a.hp)[0];
      if(h){const hp0=h.hp,damage=HEROES.damage(s,h,h.zone!==e.zone?Math.ceil((e.attack??2)/2):(e.attack??2),log,{distance});s.lastAttacks.push({enemy:e.id,hero:h.id,damage:hp0-h.hp,ranged:h.zone!==e.zone});log(s,heroName(h.id)+' sofreu '+damage+' de dano'+(h.zone!==e.zone?' à distância':'')+'.');if(h.hp>0&&h.id==='ajax'&&['M1','M4','P7','P4','B5'].includes(h.zone))feat(s,'ajax');if(h.hp>0&&(TROOPS.types[e.type]?.range||0)===0&&h.id!=='odisseu'&&e.zone===h.zone){const rebound=Math.floor(HEROES.stats(h).attack/2),ehp=e.hp;kill(s,e,rebound);{const hit=s.lastAttacks[s.lastAttacks.length-1];if(hit&&hit.enemy===e.id){hit.rebound=Math.max(0,ehp-Math.max(0,e.hp));hit.killed=!s.enemies.includes(e);}}log(s,'Rebote grego corpo a corpo: '+rebound+' de dano em '+TROOPS.label(e)+'.');if(s.commanderDown){victory(s);return s;}}if(!h.hp)h.ap=0;}
      else{e.zone=nextStep(e.zone,huntGoal(s,e));reveal(s,e.zone,'troia');log(s,TROOPS.label(e)+' avançou para '+e.zone+'.');}
      defeat(s);if(s.result)return s;
    }
    s.guards={};
    victory(s);if(s.result)return s;
    resolveChronicle(s);if(s.result)return s;
    s.round++;s.combatZones=[];s.heroes.forEach(h=>{h.ap=up(h)?HEROES.stats(h).actions:0;h.bonusActions=0;h.tauntRound=0;h.moves=0;});
    achillesReturns(s);
    addAlarm(s,3,'Troia manda mais homens para proteger Heitor');
    startChronicle(s);
    return s;
  }
  function validSave(s){
    if(!s?.chase||!['waiting','running','stopped','duel'].includes(s.chase.status)||![1,-1].includes(s.chase.dir)||!Number.isInteger(s.chase.laps))return false;
    const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
    if(!s||s.version!==VERSION||s.mission!==MISSION||!integer(s.players,1,5)||!integer(s.round,1,MAX_ROUNDS)||!['heroes','end'].includes(s.phase)||![null,'victory','defeat'].includes(s.result)||(s.phase==='end')!==!!s.result||!Array.isArray(s.heroes)||(s.campaign?s.heroes.length<1:s.heroes.length!==Math.max(3,s.players)))return false;
    if(!Array.isArray(s.playerNames)||s.playerNames.length!==s.players||!Array.isArray(s.revealed)||!s.revealed.includes('A1')||s.revealed.some(z=>!ZONES[z]))return false;
    if(!integer(s.alarm,0,ALARM_MAX)||!Array.isArray(s.alarmFired)||s.alarmFired.some(n=>!ALARM_STEPS[n]))return false;
    if((!s.campaign&&(!s.heroes.some(h=>h.id==='odisseu')||!s.heroes.some(h=>h.id==='agamemnon')))||!s.heroes.every(h=>HEROES.some(d=>d.id===h.id)&&ZONES[h.zone]&&integer(h.owner,1,s.players)&&HEROES.valid(h,s.round)&&typeof h.away==='boolean'&&Array.isArray(h.known)&&h.known.length>=1))return false;
    if(typeof s.foodSetup!=='boolean'||!integer(s.campFood,0,99)||!integer(s.campDamage,0,TENTS)||typeof s.commanderDown!=='boolean'||!Array.isArray(s.scrolls)||!['camp','free','returned'].includes(s.criseida)||!integer(s.plague,0,99)||!integer(s.embassy,0,2))return false;
    if(!s.patroclus||!['none','active','fallen','avenged'].includes(s.patroclus.status)||!Array.isArray(s.glory)||s.heroes.filter(h=>h.patroclus).length!==(s.patroclus.status==='active'?1:0))return false;
    if(!s.tokens||Object.keys(s.tokens).sort().join()!==Object.keys(TOKENS).sort().join()||!integer(s.favor,0,FAVOR_MAX))return false;
    if(s.encounter!==null&&(!s.encounter||!['crises','ability','scales'].includes(s.encounter.id)))return false;
    if(!Array.isArray(s.enemies)||new Set(s.enemies.map(e=>e.id)).size!==s.enemies.length||!s.enemies.every(e=>/^e\d+$/.test(e.id)&&ZONES[e.zone]&&TROOPS.types[e.type]&&integer(e.hp,1,e.type==='heitor'?HEITOR.hp:TROOPS.types[e.type].hp)))return false;
    if(s.result==='victory'&&(!s.commanderDown||s.outcome?.completed!==MISSION))return false;
    return Array.isArray(s.log)&&typeof s.reason==='string';
  }
  function zonesOf(s){return use(s);}
  return {championId,heitorNext,heitorOptions,heitorLeft,chaseNext,champion,CIRCUIT,LAPS,DUEL,VERSION,MAX_ROUNDS,MISSION,huntGoal,alarmMax,ALARM_MAX,PERSONAL,CHRONICLE,GODS,FAVOR_MAX,TENTS,HEITOR_RETREAT,invoke,tokenOf,ALARM_STEPS,FOOD_LIMIT,HEROES,TROOPS,TERRAINS,ZONES,TOKENS,REVEAL_TEXT,BEACHES,BASE,newGame,distance,knownDistance,isRevealed,intent,waves,nextAlarm,interaction,interactions,tokenDetail,act,choose,crisesChoices,SCALES,PATROCLUS_TEXT,label,allocateFood,finishFoodSetup,trojanTurn,validSave,zonesOf};
});
