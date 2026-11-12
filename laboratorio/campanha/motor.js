'use strict';
// Motor comum do molde novo: toda missão usa as mesmas regras, cartões e telas.
const ART='../../cooperativo/assets/';
const MAX_ROUNDS=6,TWIST_ROUND=3;

/* ---------- Mapas ---------- */
const COSTA_PTS={M3:[18,14],M4:[29,14],M1:[49,13],M5:[67,14],M2:[80,14],P3:[17,30],P7:[33,31],P4:[48,31],B5:[64,31],B3:[81,30],P1:[12,47],P6:[23,47],C2:[34,50],C1:[54,49],B1:[75,49],B4:[92,49],A1:[10,63],A2:[23,67],P2:[48,67],P5:[70,67],B2:[88,66],N1:[8,78],N2:[29,82],N3:[48,83],N4:[70,82],N5:[88,80]};
const COSTA_LINKS=(()=>{const raw={P1:['P6','A1','A2','P3'],P6:['P1','A2','C2','P3','P7'],C2:['P6','A2','P2','P7','P4'],C1:['P2','B1','P5'],A1:['P1','A2','N1'],A2:['A1','P1','P6','C2','P2','N1','N2'],P2:['A2','C2','C1','N2','N3','N4','P5'],N1:['A1','A2','N2'],N2:['N1','A2','P2','N3'],N3:['N2','P2','N4'],N4:['N3','P2','N5'],
 P3:['P1','P6','P7','M4','M3'],P7:['P6','C2','P4','P3','M4','M1'],P4:['C2','B5','P7','M1'],B5:['P4','M1','B1','B3','M5'],M4:['P3','P7','M1','M3'],M1:['M4','P7','P4','B5','M5'],M3:['P3','M4'],
 M5:['M1','B5','B3','M2'],M2:['M5','B3'],B3:['B4','B1','B5','M5','M2'],B1:['C1','P5','B4','B3','B5'],B4:['B2','B1','B3'],B2:['P5','B4','N5'],P5:['P2','C1','B1','B2'],N5:['N4','B2']};
 const L={};for(const[a,bs]of Object.entries(raw))for(const b of bs){(L[a]=L[a]||new Set).add(b);(L[b]=L[b]||new Set).add(a);}
 return Object.fromEntries(Object.entries(L).map(([k,v])=>[k,[...v]]));})();
const COSTA_NAMES={P1:'Mirante',P6:'Trilha',C2:'Colina',C1:'Santuário de Apolo',A1:'Clareira',A2:'Dunas',P2:'Planície',N1:'Praia',N2:'Rochas',N3:'Enseada',N4:'Navios negros',N5:'Foz do rio',
 P3:'Campo aberto',P7:'Trilha dos pinheiros',P4:'Diante das muralhas',B5:'Bosque dos pastores',M4:'Torre de vigia',M1:'Portão de Troia',M3:'Templo do oeste',M5:'Torre do leste',M2:'Torre do canto',B3:'Bosque fechado',B1:'Pinheiral',B4:'Carvalhos do Ida',B2:'Bosque da enseada',P5:'Várzea'};
const CITY_PTS={'02':[17,16],'01':[45,14],'03':[80,15],'04':[18,36],'05':[49,37],'06':[81,36],'07':[19,58],'05A':[41,59],'05B':[59,59],'08':[83,57],'09':[17,80],'10':[38,78],'11':[65,79],'12':[85,79]};
const CITY_LINKS={'01':['02','03','05','04'],'02':['01','04'],'03':['01','06','05'],'04':['02','05','07','01'],'05':['01','04','06','07','05A','05B','03'],'06':['03','05','08','05B'],'07':['04','05','05A','09','10'],'05A':['05','07','05B','10'],'05B':['05','05A','08','11','06'],'08':['06','05B','11','12'],'09':['07','10'],'10':['09','07','05A','11'],'11':['10','05B','08','12'],'12':['11','08']};
const CITY_NAMES={'01':'Palácio','02':'Quartel','03':'Casas nobres','04':'Templo de Atena','05':'Praça Central','06':'Anfiteatro','07':'Mercado','08':'Banhos','09':'Oficinas','10':'Bairro do portão','11':'Biblioteca','12':'Santuário','05A':'Becos do oeste','05B':'Becos do leste'};
const MAPS={
 costa:{img:'tabuleiro-principal-final.webp',pts:COSTA_PTS,links:COSTA_LINKS,names:COSTA_NAMES,fog:11},
 cidade:{img:'mapa-cidade-final.webp',pts:CITY_PTS,links:CITY_LINKS,names:CITY_NAMES,fog:13},
 noite:{img:'mapa-cidade-noite.webp',pts:CITY_PTS,links:CITY_LINKS,names:CITY_NAMES,fog:13}
};

/* ---------- Heróis, tropas, deuses ---------- */
// Heróis e tropas vêm do jogo de verdade (cooperativo/heroes.js e troops.js): níveis, cartas, vida e combate iguais.
const HDEF=id=>TroyHeroes.find(d=>d.id===id);
const HEROES=Object.fromEntries(TroyHeroes.map(d=>[d.id,{name:d.name,role:d.role}]));
const REQUIRED=['odisseu','agamemnon'];
const ST=h=>TroyHeroes.stats(h);
const MAXHP=h=>ST(h).maxHp;
const RT=TroyTroops.types;
const TROOPS=Object.fromEntries(Object.entries({explorador:['Batedores','explorador'],vigia:['Vigia','guarda'],sentinela:['Sentinela','guarda','vigia'],lanceiro:['Lanceiros','lanceiro'],arqueiro:['Arqueiros','arqueiro'],guarda:['Guarda','guarda'],
 heitor:['Heitor','heitor'],paris:['Páris','paris'],eneias:['Enéias','eneias'],sarpedon:['Sarpédon','sarpedon']}).map(([k,[name,img,base]])=>{const d=RT[base||k];return [k,{name,img,hp:d.hp,atk:d.attack,armor:d.armor,range:d.range,hero:!!d.hero}];}));
const GODS={
 atena:{name:'Atena',power:'Olhos de Atena',text:'Revela todas as áreas vizinhas às que vocês já veem.'},
 ares:{name:'Ares',power:'Fúria de Ares',text:'Nesta rodada, todo ataque causa +2 de dano.'},
 apolo:{name:'Apolo',power:'Luz de Apolo',text:'Todos os heróis recuperam 3 de vida, até os caídos.'},
 poseidon:{name:'Poseidon',power:'Onda de Poseidon',text:'Todo inimigo na área de um herói sofre 2 de dano.'}
};
// Evento de destino: um sorteado por rodada (a rodada 3 é a reviravolta).
const EVENTS=[
 {id:'vento',title:'Vento a favor',text:'O vento empurra os homens adiante. Cada herói tem uma ação a mais nesta rodada.'},
 {id:'nevoa',alarm:true,title:'Névoa',text:'Uma névoa espessa cobre tudo. Nesta rodada, ninguém de Troia consegue dar o aviso.'},
 {id:'zeus',title:'Presságio de Zeus',text:'Uma águia cruza o céu pela direita, e os homens pescam bem. +2 comida no armazém, para a próxima missão.'},
 {id:'patrulha',title:'Patrulha extra',text:'Troia mandou mais olhos. Uma patrulha aparece longe de vocês.'},
 {id:'sesta',alarm:true,title:'Hora quieta',text:'Por um momento, tudo para. Nesta rodada, o Alarme não sobe sozinho.'},
 {id:'gritos',alarm:true,title:'Um grito alto demais',text:'Alguém grita onde não devia. O Alarme sobe 1 agora.'},
 {id:'furia',title:'Sangue quente',text:'Os heróis lembram por que vieram. Nesta rodada, todo ataque causa +1 de dano.'},
 {id:'chuva',title:'Chuva de verão',text:'A chuva molha as cordas dos arcos. Nesta rodada, ninguém ataca à distância.'}
];
// O que cada ficha de exploração faz. A missão pode trocar título, texto e imagem por área.
const TOKENS={
 caixa:{v:'recompensa',title:'Suprimentos!',text:'{h} encontra grão, vinho e lona escondidos.',fx:(h,z)=>{bump('caixa');float(z,'+1 suprimento',true);}},
 madeira:{v:'recompensa',title:'Madeira boa',text:'Os homens de {h} derrubam um pinheiro reto e alto.',fx:(h,z)=>{bump('madeira');float(z,'+1 madeira',true);}},
 agua:{v:'recompensa',title:'Comida e água',text:'Uma fonte entre as pedras e figos maduros. {h} encontra 2 de comida.',fx:h=>eat(h,2)},
 serpente:{v:'reviravolta',title:'Serpente!',text:'Uma víbora salta das pedras e morde {h}: −2 de vida.',fx:(h,z)=>hurtHero(h,2)},
 emboscada:{v:'reviravolta',title:'Emboscada!',text:'Era uma isca. Lanceiros saltam de trás das rochas.',fx:(h,z)=>S.troops.push(troop('lanceiro',z))},
 velho:{v:'narracao',img:'identidade/cena-velho-pedras.webp',title:'O velho das pedras',text:'Um ancião reza entre as pedras, abençoa os estrangeiros e divide com eles o pão que tem.',fx:h=>eat(h,2)},
 arma:{v:'recompensa',title:'Uma arma melhor',text:'{h} troca a lança por uma de bronze troiano: +1 de ataque até o fim da missão.',fx:h=>{h.bonus=(h.bonus||0)+1;}},
 disfarce:{v:'recompensa',title:'Disfarce',text:'{h} veste um manto troiano e some na multidão. O Alarme desce 2.',fx:()=>{S.alarm=Math.max(0,S.alarm-2);}},
 pista:{v:'narracao',title:'Uma pista',text:'{h} descobre por onde seguir.'},
 marco:{v:'recompensa',title:'Achado',text:'{h} encontra o que a missão pedia.',fx:(h,z,k)=>{S.flags[k]=true;}}
};

/* ---------- Utilidades ---------- */
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const $=s=>document.querySelector(s);
const SAVE='ilia-lab-campanha';
const loadCamp=()=>{try{return JSON.parse(localStorage.getItem(SAVE))||{m:{}};}catch(e){return {m:{}};}};
const saveCamp=c=>{try{localStorage.setItem(SAVE,JSON.stringify(c));}catch(e){}};
let S=null,voice=true,uid=0,setup=null;
const MAP=()=>MAPS[S.m.map];
const NAME=z=>(S.m.names&&S.m.names[z])||MAP().names[z]||z;
const LINKS=z=>(MAP().links[z]||[]).filter(n=>S.m.zones.includes(n));

/* ---------- Narração ---------- */
// A voz vem do navegador. As vozes "Natural" (Edge) e as do Google soam humanas; as locais do Windows soam robóticas.
const VOICE_KEY='ilia-lab-voz';
const ptVoices=()=>window.speechSynthesis?speechSynthesis.getVoices().filter(v=>/^pt[-_]BR/i.test(v.lang)):[];
const voiceRank=v=>(/natural/i.test(v.name)?100:0)+(/online/i.test(v.name)?40:0)+(/google/i.test(v.name)?30:0)+(/antonio/i.test(v.name)?5:0)-(/desktop|maria|daniel/i.test(v.name)&&!/natural|online/i.test(v.name)?50:0);
function narrator(){const vs=ptVoices();let saved=null;try{saved=localStorage.getItem(VOICE_KEY);}catch(e){}return vs.find(v=>v.name===saved)||[...vs].sort((a,b)=>voiceRank(b)-voiceRank(a))[0]||null;}
const isNatural=v=>v&&/natural|online|google/i.test(v.name);
// Narração gravada (pasta voz/, gerada por gerar-voz.py): cada texto fixo tem um mp3 com a voz neural.
// O que muda a cada partida (o relatório de Troia) continua com a voz do navegador.
const vnorm=t=>String(t||'').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
const vkey=t=>{let h=2166136261;for(const ch of vnorm(t)){h^=ch.codePointAt(0);h=Math.imul(h,16777619)>>>0;}return h.toString(36);};
let clip=null;
function hush(){if(clip){clip.pause();clip=null;}if(window.speechSynthesis)speechSynthesis.cancel();}
function playClip(t){const k=vkey(t);if(!window.VOZ||!VOZ[k])return false;hush();if(!voice)return true;clip=new Audio('voz/'+k+'.mp3');clip.play().catch(()=>{});return true;}
function narrate(t){if(!playClip(t))speak(t);}
function speak(t){if(!voice||!window.speechSynthesis)return;hush();
 const v=narrator(),nat=isNatural(v);
 // Uma fala por frase: dá respiro entre elas e evita o corte de falas longas no Chrome.
 const parts=t.replace(/\s+/g,' ').split(/(?<=[.!?…:])\s+/).map(x=>x.trim()).filter(x=>x&&!/^[.\s]+$/.test(x));
 parts.forEach(p=>{const u=new SpeechSynthesisUtterance(p);u.lang='pt-BR';if(v)u.voice=v;u.rate=nat?.96:.9;u.pitch=nat?1:.85;speechSynthesis.speak(u);});}
if(window.speechSynthesis)speechSynthesis.onvoiceschanged=()=>{const sel=document.getElementById('voicePick');if(sel)fillVoices(sel);};
function fillVoices(sel){const vs=ptVoices(),cur=narrator();sel.innerHTML=vs.length?[...vs].sort((a,b)=>voiceRank(b)-voiceRank(a)).map(v=>`<option value="${v.name}" ${cur&&cur.name===v.name?'selected':''}>${v.name.replace(/^Microsoft |\s*-\s*Portuguese.*$|\s*\(Brazil\)/gi,'')}${isNatural(v)?' · natural':''}</option>`).join(''):'<option>Nenhuma voz em português</option>';}

/* ---------- Cartão único ---------- */
function imgStyle(i){
 if(!i)return '';
 if(typeof i==='string')return `background-image:url('${ART+i}')`;
 if(i.troop)return `background:#1a120c url('${ART}tropas/${i.troop}.webp') center/contain no-repeat`;
 const m=MAPS[i.map],[x,y]=m.pts[i.zone];return `background-image:url('${ART+m.img}');background-size:${i.zoom||300}%;background-position:${x}% ${y}%`;}
function card(c){return new Promise(res=>{
 const el=$('#card');el.dataset.v=c.v||'narracao';
 if(S?.sub&&!c.raw)c={...c,title:subText(c.title),text:subText(c.text),after:subText(c.after)};
 const choices=c.choices||[{label:c.ok||'Continuar',main:true}];
 el.innerHTML=`${c.img?`<div class="img" style="${imgStyle(c.img)}"></div>`:''}<div class="body"><div class="eyebrow">${c.eyebrow||''}</div><h2>${c.title}</h2>${c.text?`<p>${c.text}</p>`:''}${c.lines?`<ul class="lines">${c.lines.map(l=>`<li class="${l.cls||''}"><span class="ic">${l.ic||'·'}</span><span>${l.t}</span></li>`).join('')}</ul>`:''}${c.after?`<p class="after">${c.after}</p>`:''}<div class="choices">${choices.map((o,i)=>`<button data-i="${i}" class="${o.main?'main':''}"><b>${o.label}</b>${o.sub?`<small>${o.sub}</small>`:''}</button>`).join('')}</div></div>`;
 $('#veil').classList.add('show');
 if(!(c.text&&playClip(c.text)))speak([...(c.text||c.lines?[]:[c.title]),c.text||'',...(c.lines||[]).map(l=>l.t),c.after||''].filter(Boolean).map(x=>/[.!?…:]$/.test(x.trim())?x:x+'.').join(' ').replace(/<[^>]+>/g,''));
 el.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{$('#veil').classList.remove('show');hush();res(+b.dataset.i);});
});}

/* ---------- Estado e regras ---------- */
function troop(type,zone,o={}){const d=TROOPS[type],bonus=S.legend?1:0;const t={uid:++uid,type,zone,hp:d.hp+bonus,max:d.hp+bonus,atk:d.atk,armor:d.armor,range:d.range,...o};if(t.goal||t.flee||t.patrol)t.visible=true;return t;}
const hero=id=>S.heroes.find(h=>h.id===id);
const standing=()=>S.heroes.filter(h=>h.hp>0);
const isRev=z=>S.revealed.includes(z);
const active=t=>isRev(t.zone)||t.visible;
const foesIn=z=>S.troops.filter(t=>t.zone===z&&active(t));
const tname=t=>t.name||TROOPS[t.type].name;
const bump=k=>{S.found[k]=(S.found[k]||0)+1;};
function dist(a,b){if(a===b)return 0;const seen={[a]:0},q=[a];while(q.length){const c=q.shift();for(const n of LINKS(c))if(!(n in seen)){seen[n]=seen[c]+1;if(n===b)return seen[n];q.push(n);}}return 99;}
// Distância só pelas áreas já reveladas (Caminho Seguro, Abrir Caminho).
function rdist(a,b){if(a===b)return 0;const seen={[a]:0},q=[a];while(q.length){const c=q.shift();for(const n of LINKS(c))if(isRev(n)&&!(n in seen)){seen[n]=seen[c]+1;if(n===b)return seen[n];q.push(n);}}return 99;}
const rangeOf=h=>S.mods.chuva?0:ST(h).range;
const targetsFor=h=>S.troops.filter(t=>active(t)&&dist(h.zone,t.zone)<=rangeOf(h));
function reveal(zones){const fresh=zones.filter(z=>S.m.zones.includes(z)&&!isRev(z));S.revealed.push(...fresh);return fresh;}
function float(zone,text,good){const p=MAP().pts[zone];if(!p||!$('#board'))return;const f=document.createElement('div');f.className='float'+(good?' good':'');f.textContent=text;f.style.left=p[0]+'%';f.style.top=p[1]+'%';$('#board').appendChild(f);setTimeout(()=>f.remove(),1000);}
function shake(key){const n=document.querySelector(`[data-u="${key}"]`);if(n){n.classList.remove('hit');void n.offsetWidth;n.classList.add('hit');}}
// Dano em tropa como no jogo: a Armadura desconta, e o golpe pode não passar.
function damageTroop(t,n,pierce,by){const d=Math.max(0,n-(pierce?0:t.armor));t.hp-=d;float(t.zone,d?'−'+d:'Armadura!');shake('t'+t.uid);
 if(d&&by&&HEROES[by]){if(t.type==='heitor')featEv('hurt',hero(by),{type:'heitor'});if(t.type==='paris')featEv('hurt',hero(by),{type:'paris'});}
 if(t.type==='heitor'&&t.hp<=t.max/2)S.flags.heitorFerido=true;
 if(t.hp<=0){S.troops=S.troops.filter(x=>x!==t);S.killed.push({type:t.type,by});float(t.zone,'Derrotado!',true);if(HEROES[by])featEv('kill',hero(by),{type:t.type});if(t.type==='heitor'&&S.heroes.every(x=>x.hp>0))featEv('heitorDown',hero('agamemnon'));}return d;}
function healHero(h,n){const was=h.hp;h.hp=Math.min(MAXHP(h),h.hp+n);if(h.hp>was)float(h.zone,'+'+(h.hp-was),true);}
function hurtHero(h,n){h.hp=Math.max(0,h.hp-n);float(h.zone,'−'+n);shake('h'+h.id);if(!h.hp){h.ap=0;S.fell=true;}}
// Vida é comida: o que o herói acha vai para ele até o máximo; o resto vai para o armazém (repõe vida na próxima missão).
function eat(h,n){const gain=h&&h.hp>0?Math.min(n,MAXHP(h)-h.hp):0,stored=n-gain;if(gain)healHero(h,gain);S.store+=stored;
 S.lastMeal=[gain?`+${gain} de vida para ${h.name}`:'',stored?`+${stored} comida no armazém`:''].filter(Boolean).join(' e ');}
const hlog=(s,msg)=>{if(S.L)S.L.push({ic:'✦',cls:'good',t:msg});else S.notes.push(msg);};
// Dano em herói pelas regras do jogo (Armadura, Escudo de Bronze, Esquiva, Sobrevivente, Veterano de Esparta).
function harm(h,n,o={}){const before=h.hp;const {attack,...opt}=o,d=TroyHeroes.damage(S,h,n,hlog,{distance:dist,...opt});float(h.zone,d?'−'+d:'Defendeu!',!d);shake('h'+h.id);if(!h.hp){h.ap=0;S.fell=true;}else if(o.attack)featEv('resist',h,{zone:h.zone});return d;}
const atkOf=h=>ST(h).attack+(h.bonus||0)+(S.mods.ares?2:0)+(S.mods.furia?1:0);
const bonusOf=()=>(S.mods.ares?2:0)+(S.mods.furia?1:0);
// Golpe de herói: dano, quebra de Armadura, Atordoar e o rebote de quem fica de pé.
function strike(h,t,amount,o={}){
 if(o.precision){t.hp=1;float(t.zone,'1 de vida',true);shake('t'+t.uid);}else damageTroop(t,amount,o.piercing||h.id==='odisseu',h.id);
 if(!S.troops.includes(t))return;
 if(o.breakArmor)t.armor=0;if(o.stun)t.stunned=true;
 if(!t.stunned&&!o.ranged&&!(TROOPS[t.type].range>0)){const d=S.m.stealth?harm(h,1,{ignoreGuard:true,ignoreArmor:true}):harm(h,Math.floor(t.atk/2),{ignoreGuard:true});if(d)S.notes.push(`Rebote de ${tname(t)}: −${d} para ${h.name}.`);}}
// Feitos: cada missão diz o que conta. Quem cumpre aprende uma habilidade nova; quem já sabe todas ganha Glória.
function featEv(ev,h,info={}){if(!h||!S.feats)return;const f=S.feats[h.id];if(!f||f.done||f.ev!==ev)return;
 if(f.zones&&!f.zones.includes(info.zone))return;if(f.type&&f.type!==info.type)return;if(f.test&&!f.test(S,h,info))return;
 f.progress++;if(f.progress<f.goal)return;f.done=true;S.pending.push(h.id);}
async function resolvePending(){
 while(S.pending.length){const id=S.pending.shift(),h=hero(id),f=S.feats[id],left=[0,1,2].filter(n=>!h.known.includes(n));
  if(left.length){const d=HDEF(id),i=await card({v:'recompensa',img:`identidade/avatar-${id}.webp`,eyebrow:`Feito de ${h.name}`,title:f.name,text:`${f.text} Cumprido! ${h.name} aprende uma nova habilidade.`,choices:left.map(n=>({label:d.cards[n].name,sub:d.cards[n].text}))});h.known.push(left[i]);h.known.sort();}
  else{S.glory.push(id);await card({v:'recompensa',img:`identidade/avatar-${id}.webp`,eyebrow:`Feito de ${h.name}`,title:f.name,text:`${f.text} Cumprido! ${h.name} já conhece todas as habilidades: o feito vira Glória, lembrada no fim da campanha.`});}}
 while(S.evolve>0){S.evolve--;const ok=standing().filter(x=>x.level<3);if(!ok.length)break;
  const i=await card({v:'recompensa',eyebrow:'Evolução',title:'Quem ganha a experiência?',text:'Escolham um herói de pé para subir de nível. O nível fica para o resto da campanha.',choices:ok.map(x=>({label:`${x.name}: N${x.level} → N${x.level+1}`,sub:HDEF(x.id).evolution}))});
  const x=ok[i],before=MAXHP(x);x.level++;x.hp+=MAXHP(x)-before;}
 renderGame();}
function spawnZone(near,goal){
 const zs=S.revealed.filter(z=>!standing().some(h=>h.zone===z)&&z!==goal);if(!zs.length)return null;
 const ref=goal?[goal]:standing().map(h=>h.zone),d=z=>Math.min(...ref.map(r=>dist(z,r)));
 return zs.sort((a,b)=>near?d(a)-d(b):d(b)-d(a))[0];}
function spawn(type,where='far',o={}){
 const z=where==='far'||where==='near'?spawnZone(where==='near',o.goal&&where==='near'?o.goal:null):where;
 if(!z)return null;const t=troop(type,z,o);S.troops.push(t);return z;}
// API que as missões usam nas reviravoltas e efeitos.
const E={spawn,reveal,alarm:n=>{S.alarm=Math.max(0,S.alarm+n);},acts:n=>{S.mods.extra=1;},heal:n=>S.heroes.forEach(h=>healHero(h,n)),flag:k=>{S.flags[k]=true;},get S(){return S;}};

// A equipe da campanha: escolhida uma vez, segue de missão em missão com vida, nível e habilidades.
// after[n] guarda como a equipe saiu da missão n vencida; a missão n+1 começa dali.
const snapshotFor=(camp,n)=>n===1?camp.team:camp.after?.[n-1];
// Quem precisa substituir alguém morto (Missão 5 sem Odisseu): a equipe escolhe entre os vivos.
const needsSub=(m,snap)=>!!(snap&&m.heroes?.substitute&&m.heroes.only.some(id=>!snap.heroes.includes(id)));
const rosterFor=(m,snap)=>!snap?[]:needsSub(m,snap)?(setup?.sub&&snap.heroes.includes(setup.sub)?[setup.sub]:[]):(m.heroes?.only||snap.heroes).filter(id=>snap.heroes.includes(id));
function missingFor(m,snap){return snap&&!needsSub(m,snap)?(m.heroes?.only||[]).filter(id=>!snap.heroes.includes(id)):[];}
// Nos textos da missão, o substituto toma o lugar do nome de quem morreu.
function subText(t){if(!t||!S?.sub)return t;return t.replace(/com 3 ações/g,`com ${S.m.heroes.substitute.actions} ações`).replace(new RegExp(HEROES[S.sub.of].name,'g'),HEROES[S.sub.id].name);}
function newState(m,god,legend){
 const camp=loadCamp(),snap=snapshotFor(camp,m.n),ids=rosterFor(m,snap);
 S={m,n:m.n,round:0,legend,alarm:0,alarmMax:(m.alarmMax||10)-(legend?2:0),revealed:[...m.reveal],explored:[],tokens:{...(m.tokens||{})},troops:[],mods:{},fell:false,found:{},si:0,progress:0,campHp:0,holdUntil:null,flags:{},killed:[],
  god,godUses:1,events:shuffle(EVENTS.filter(e=>!(m.noAlarm&&e.alarm))),sel:null,target:null,over:false,
  guards:{},notes:[],L:null,pending:[],evolve:0,glory:[],store:snap.store||0,storeStart:snap.store||0,
  feats:Object.fromEntries(Object.entries(m.feats||{}).filter(([id])=>ids.includes(id)).map(([id,f])=>[id,{...f,progress:0,done:false}])),
  sub:needsSub(m,snap)&&ids[0]?{id:ids[0],of:m.heroes.only[0]}:null,
  heroes:ids.map(id=>{const h={...TroyHeroes.create(id,snap.levels[id]||1),id,name:HDEF(id).name,zone:m.start,known:[...(snap.known[id]||[0])]};h.hp=Math.max(1,Math.min(MAXHP(h),snap.life[id]??MAXHP(h)));h.ap=0;return h;})};
 if(S.sub){S.alarmMax+=m.heroes.substitute.alarm||0;S.feats={};}
 if(m.shuffle){const pool=shuffle(m.shuffle.pool.slice());m.shuffle.slots.forEach((z,i)=>S.tokens[z]=pool[i]);}
 (m.troops||[]).forEach(([type,zone,o])=>S.troops.push(troop(type,zone,o)));
 m.carry&&m.carry(S,camp);
 S.sel=S.heroes[0].id;
}
const step=()=>S.m.steps[S.si];
async function enterStep(){const st=step();if(!st)return;
 if(st.k==='hold'){S.campHp=(st.hp||1)+(S.flags.baseBonus||0);S.holdUntil=Math.max(st.until||0,S.round);}
 if(st.k==='work')S.progress=S.progress||0;
 if(st.enter)st.enter(E);
 renderGame();
 if(st.card)await card({v:'escolha',eyebrow:'Nova etapa',...st.card});}
async function advance(){const st0=step();
 if(st0){const zs=st0.zones||(st0.zone?[st0.zone,...(st0.also||[])]:[]);standing().filter(h=>zs.includes(h.zone)).forEach(h=>featEv('present',h,{zone:h.zone}));await resolvePending();}
 S.si++;if(S.si>=S.m.steps.length){S.over=true;return victory();}await enterStep();}
async function checkProgress(){const st=step();if(!st||S.over)return;
 const here=z=>standing().filter(h=>h.zone===z);
 let done=false;
 if(st.k==='collect')done=(S.found[st.token]||0)>=st.n;
 if(st.k==='reach'){const zs=st.zones||[st.zone];done=st.all?standing().length&&standing().every(h=>zs.includes(h.zone)):zs.some(z=>here(z).length);}
 if(st.k==='defeat')done=!S.troops.some(t=>t.type===st.type);
 if(st.k==='work')done=S.progress>=st.n;
 if(done)await advance();}

// Alvos de cada carta, como no jogo. null: a carta não pede alvo; []: não há alvo válido agora.
function cardTargets(h,n){const c=HDEF(h.id).cards[n],here=foesIn(h.zone),allies=S.heroes.filter(a=>a.id!==h.id&&a.zone===h.zone);
 const tl=t=>`${tname(t)} ♥${t.hp}${t.zone!==h.zone?' · '+NAME(t.zone):''}`;
 switch(c.type){
  case 'attack':return here.map(t=>({label:tl(t),arg:t.uid}));
  case 'charge':return S.troops.filter(t=>active(t)&&LINKS(h.zone).includes(t.zone)).map(t=>({label:tl(t),arg:t.uid}));
  case 'precision':return S.troops.filter(t=>active(t)&&dist(h.zone,t.zone)<=1&&t.hp>1).map(t=>({label:tl(t),arg:t.uid}));
  case 'multiRanged':return [...new Set(S.troops.filter(t=>active(t)&&dist(h.zone,t.zone)<=1).map(t=>t.zone))].map(z=>({label:`${NAME(z)}: ${foesIn(z).slice(0,2).map(tname).join(' e ')}`,arg:z}));
  case 'heal':return h.hp<MAXHP(h)?null:[];
  case 'healAlly':return allies.filter(a=>a.hp<MAXHP(a)).map(a=>({label:`${a.name} ♥${a.hp}`,arg:a.id}));
  case 'guard':case 'taunt':return null;
  case 'guide':return allies.filter(a=>a.hp>0).flatMap(a=>S.revealed.filter(z=>z!==h.zone&&rdist(h.zone,z)<=c.value).map(z=>({label:`${a.name} → ${NAME(z)}`,arg:a.id+':'+z})));
  case 'sprint':return S.revealed.filter(z=>z!==h.zone&&rdist(h.zone,z)<=2).map(z=>({label:NAME(z),arg:z}));
  case 'grantAction':return allies.filter(a=>a.hp>0).map(a=>({label:a.name,arg:a.id}));
  case 'refresh':return allies.filter(a=>a.hp>0&&a.used.length).map(a=>({label:a.name,arg:a.id}));
  case 'intimidate':return here.filter(t=>backZone(t,h)).map(t=>({label:tl(t),arg:t.uid}));
 }return [];}
const cardReady=(h,n)=>{const c=HDEF(h.id).cards[n];return h.known.includes(n)&&!c.passive&&!h.used.includes(n)&&!h.onceUsed.includes(n);};
const backZone=(t,h)=>LINKS(t.zone).filter(z=>!standing().some(x=>x.zone===z)).sort((a,b)=>dist(b,h.zone)-dist(a,h.zone))[0];
// Sair de uma área com inimigos custa o golpe de fuga do mais fraco deles.
function leave(h){const a=S.troops.filter(t=>active(t)&&t.zone===h.zone&&!t.stunned).sort((x,y)=>x.atk-y.atk||x.hp-y.hp)[0];
 if(a){const d=S.m.stealth?harm(h,1,{ignoreArmor:true,ignoreGuard:true}):harm(h,Math.floor(a.atk/2),{ignoreArmor:true});S.notes.push(`Golpe de fuga de ${tname(a)}: −${d} para ${h.name}.`);}return h.hp>0;}
function enterZone(h,z){h.zone=z;}
async function act(kind,arg){
 const h=hero(S.sel);if(S.over||!h||h.hp<=0||(h.ap<=0&&kind!=='rescue'))return;
 S.notes=[];S.target=null;
 if(kind!=='rescue')h.ap--;
 if(kind==='move'){if(leave(h))enterZone(h,arg);}
 if(kind==='attack'){const t=S.troops.find(x=>x.uid===arg);if(t)strike(h,t,atkOf(h),{ranged:h.id==='odisseu'||t.zone!==h.zone});}
 if(kind==='explore')await explore(h);
 if(kind==='rest'){h.used=[];float(h.zone,'Habilidades prontas',true);}
 if(kind==='rescue'){const a=hero(arg);h.hp--;a.hp=1;a.ap=1;float(a.zone,'Socorrido!',true);featEv('heal',h,{zone:h.zone});}
 if(kind==='step'){const st=step();if(st.k==='work'){S.progress++;float(h.zone,`${S.progress}/${st.n}`,true);featEv('work',h,{zone:h.zone});}else{featEv('step',h,{zone:h.zone});if(st.done)st.done(E,h);renderGame();if(st.after)await card({v:'recompensa',eyebrow:NAME(h.zone),...st.after});await resolvePending();return advance();}}
 if(kind.startsWith('card:')){const n=+kind.slice(5),c=HDEF(h.id).cards[n],b=bonusOf(),t=S.troops.find(x=>x.uid===arg),a=hero(String(arg).split(':')[0]);
  if(c.type==='attack')strike(h,t,c.value+b,{piercing:c.piercing,stun:c.stun,breakArmor:c.breakArmor});
  if(c.type==='charge'){if(leave(h)){enterZone(h,t.zone);strike(h,t,c.value+b);}}
  if(c.type==='precision')strike(h,t,0,{precision:true,ranged:true});
  if(c.type==='multiRanged')foesIn(arg).sort((x,y)=>x.hp-y.hp).slice(0,2).forEach(x=>S.troops.includes(x)&&strike(h,x,c.value+b,{piercing:true,ranged:true}));
  if(c.type==='heal')healHero(h,c.value);
  if(c.type==='healAlly'){const fallen=a.hp===0;healHero(a,c.value);if(fallen)a.ap=1;featEv('heal',h,{zone:h.zone});}
  if(c.type==='guard'){S.guards[h.zone]=(S.guards[h.zone]||0)+c.value;float(h.zone,'Escudo '+c.value,true);}
  if(c.type==='guide'){a.zone=String(arg).split(':')[1];}
  if(c.type==='sprint'){h.zone=arg;}
  if(c.type==='grantAction'){a.ap++;a.bonusActions++;}
  if(c.type==='taunt'){h.tauntRound=S.round;float(h.zone,'Provocação',true);}
  if(c.type==='refresh')a.used=[];
  if(c.type==='intimidate'){const z=backZone(t,h);damageTroop(t,c.value,true,h.id);if(S.troops.includes(t)&&z){t.zone=z;t.cowed=true;}}
  if(c.once)h.onceUsed.push(n);else h.used.push(n);}
 renderGame();await resolvePending();await checkProgress();
}
async function explore(h){
 const z=h.zone,k=S.tokens[z];S.explored.push(z);const fresh=reveal((S.m.clues||{})[z]||[]);
 const T={...TOKENS[k]||TOKENS.pista,...((S.m.texts||{})[z]||{})};
 renderGame();revealFx(fresh);
 S.lastMeal='';T.fx&&T.fx(h,z,T.flag||k);
 const seen=fresh.length?` Novas áreas à vista: ${fresh.map(NAME).join(' e ')}.`:'';
 featEv('explore',h,{zone:z,token:k});
 await card({v:T.v,img:T.img||{map:S.m.map,zone:z},title:T.title,text:T.text.replace(/\{h\}/g,h.name),after:[S.lastMeal?S.lastMeal.replace(/^./,x=>x.toUpperCase())+'.':'',seen.trim()].filter(Boolean).join(' ')||undefined,eyebrow:`Exploração · ${NAME(z)}`});
}
const exploreOk=h=>S.tokens[h.zone]&&!S.explored.includes(h.zone)&&!foesIn(h.zone).length;
function stepOk(h){const st=step();if(!st||h.zone!==st.zone)return false;
 if(st.k==='act')return !(st.clear&&foesIn(st.zone).length)&&(!st.need||st.need(S));
 if(st.k==='work')return !foesIn(st.zone).length;return false;}

/* ---------- Rodadas ---------- */
async function nextRound(){
 if(S.over)return;
 S.round++;S.mods={};S.troops.forEach(t=>t.cowed=false);
 const tw=S.m.twist;
 if(S.round===TWIST_ROUND&&tw){
  renderGame();
  const i=await card({v:'reviravolta',eyebrow:'Reviravolta · Rodada 3',img:tw.img,title:tw.title,text:tw.text,choices:tw.choices.map(c=>({label:c.label,sub:c.sub}))});
  tw.choices[i].fx(E);
 }else{
  const e=S.events.pop()||EVENTS[2];renderGame();
  await card({v:'escolha',eyebrow:`Rodada ${S.round} de ${MAX_ROUNDS} · Destino`,title:e.title,text:e.text,ok:'Seguir'});
  if(e.id==='vento')S.mods.extra=1;
  if(e.id==='zeus')S.store+=2;
  if(e.id==='patrulha')spawn(S.m.scout||'explorador','far');
  if(e.id==='gritos')S.alarm++;
  if(['nevoa','sesta','furia','chuva'].includes(e.id))S.mods[e.id]=true;
 }
 S.heroes.forEach(h=>{h.bonusActions=0;h.ap=h.hp>0?(S.sub?S.m.heroes.substitute.actions:S.m.heroes?.actions||ST(h).actions)+(S.mods.extra||0):0;});
 if(!hero(S.sel)||hero(S.sel).hp<=0)S.sel=standing()[0]?.id;
 renderGame();
 if(!S.m.noAlarm&&S.alarm>=S.alarmMax)return defeat('alarme');
}

async function troiaPhase(){
 if(S.over)return;S.sel=null;S.target=null;renderGame();
 const L=[],st=step(),stealth=S.m.stealth;S.L=L;
 const attack=async(t,v)=>{
  const far=v.zone!==t.zone,dmg=harm(v,stealth?1:far?Math.ceil(t.atk/2):t.atk,{attack:true,...(stealth?{ignoreArmor:true}:{})});
  L.push({ic:'⚔',cls:dmg?'bad':'good',t:`${tname(t)} ${TROOPS[t.type].hero?'ataca':'atacam'} ${v.name}${far?' de longe':''}: ${dmg?`−${dmg} de vida`:'o golpe não passa'}.${v.hp===0?` <b>${v.name} cai.</b>`:''}`});
  if(stealth&&!S.mods.nevoa){S.alarm++;L.push({ic:'📯',cls:'bad',t:`${v.name} foi visto: Alarme +1.`});}
  renderGame();await sleep(320);};
 const victims=t=>{const tz=TroyHeroes.taunt(S,{zone:t.zone},dist);let v=standing().filter(h=>h.zone===t.zone);if(!v.length&&t.range&&!S.mods.chuva)v=standing().filter(h=>LINKS(t.zone).includes(h.zone));if(tz&&v.includes(tz))return [tz];return v.sort((a,b)=>a.hp-b.hp);};
 const moveTo=async(t,z,verb)=>{L.push({ic:'➜',t:`${tname(t)} ${verb||(TROOPS[t.type].hero?'avança':'avançam')} de ${NAME(t.zone)} para ${NAME(z)}.`});t.zone=z;if(t.flee)revealFx(reveal([z]));renderGame();await sleep(380);};
 const toward=(t,goalFn,any)=>LINKS(t.zone).filter(z=>any||isRev(z)).sort((a,b)=>goalFn(a)-goalFn(b))[0];
 for(const t of S.troops.filter(active)){
  if(!S.troops.includes(t))continue;
  if(t.cowed){L.push({ic:'✋',t:`${tname(t)} em ${NAME(t.zone)} não atacam: ainda tremem diante de Agamêmnon.`});continue;}
  if(t.stunned){t.stunned=false;L.push({ic:'💫',cls:'good',t:`${tname(t)} em ${NAME(t.zone)} estão atordoados e perdem a vez.`});continue;}
  if(t.flee){const v=standing().filter(h=>h.zone===t.zone);if(v.length)await attack(t,v.sort((a,b)=>a.hp-b.hp)[0]);
   if(v.length>=2){L.push({ic:'⛓',cls:'good',t:`${tname(t)} está cercado e não consegue correr.`});continue;}
   if(t.hold){t.hold=false;L.push({ic:'⏸',cls:'good',t:`${tname(t)} para e encara vocês.`});continue;}
   const next=t.flee[t.flee.indexOf(t.zone)+1],od=next&&standing().filter(h=>h.zone===next).sort((x,y)=>(y.id==='odisseu')-(x.id==='odisseu'))[0];
   if(od){featEv('block',od);L.push({ic:'⛓',cls:'good',t:`${od.name} fecha o caminho em ${NAME(next)}: ${tname(t)} para.`});continue;}
   if(next){await moveTo(t,next,'corre');if(next===t.flee[t.flee.length-1])S.escaped=t;}continue;}
  let v=victims(t);
  if(v.length){await attack(t,v[0]);continue;}
  if(t.static)continue;
  if(t.patrol){const i=t.patrol.indexOf(t.zone),next=t.patrol[(i+1)%t.patrol.length];if(LINKS(t.zone).includes(next))await moveTo(t,next,'patrulham');else t.zone=next;
   v=victims(t);if(v.length)await attack(t,v[0]);continue;}
  if(t.goal){
   if(t.zone===t.goal){const def=standing().some(h=>h.zone===t.goal);if(!def)siege(t,L);continue;}
   const s=toward(t,z=>dist(z,t.goal),true);if(s)await moveTo(t,s);
   v=victims(t);if(v.length&&!TROOPS[t.type].range)await attack(t,v[0]);continue;}
  if(!standing().length)continue;
  const tz=TroyHeroes.taunt(S,{zone:t.zone},dist),g=z=>tz?dist(z,tz.zone):Math.min(...standing().map(h=>dist(z,h.zone)));
  if(t.type==='explorador'&&g(t.zone)>1){if(!S.m.noAlarm&&!S.mods.nevoa){S.alarm++;S.troops=S.troops.filter(x=>x!==t);L.push({ic:'📯',cls:'bad',t:`Batedores em ${NAME(t.zone)} fogem para avisar a cidade: Alarme +1.`});}continue;}
  const s=toward(t,g);if(s&&g(s)<g(t.zone)){await moveTo(t,s);if(t.type!=='explorador'){v=victims(t);if(v.length)await attack(t,v[0]);}}
 }
 // Nas missões furtivas o Alarme só sobe quando alguém é visto.
 if(!S.m.noAlarm&&!stealth&&!S.mods.sesta){S.alarm++;L.push({ic:'🔔',t:'O tempo passa: Alarme +1.'});}
 for(const [type,where,o] of ((S.m.reinf||{})[S.round]||[])){const z=spawn(type,where,o?{...o}:{});if(z)L.push({ic:'⚑',cls:'bad',t:`Chegam reforços: ${TROOPS[type].name} em ${NAME(z)}.`});}
 if(S.legend&&S.round===4){const z=spawn(S.m.stealth?'guarda':'lanceiro','far');if(z)L.push({ic:'⚑',cls:'bad',t:`Lenda: mais tropas em ${NAME(z)}.`});}
 // Base sob ataque.
 if(st&&st.k==='hold')for(const z of [st.zone,...(st.also||[])]){const inv=foesIn(z),def=standing().some(h=>h.zone===z);
  if(inv.length&&!def&&S.guards[z]){const g=Math.min(S.guards[z],inv.length);S.guards[z]-=g;inv.splice(0,g);L.push({ic:'🛡',cls:'good',t:`O Escudo de Bronze segura ${g} golpe(s) em ${NAME(z)}.`});}
  if(inv.length&&!def){S.campHp-=inv.length;L.push({ic:'🔥',cls:'bad',t:`Troianos em ${NAME(z)} sem defensores: ${st.hpName||'a base'} perde ${inv.length}.`});}}
 if(!L.length)L.push({ic:'·',t:'Troia observa em silêncio.'});
 S.L=null;S.guards={};
 renderGame();
 const status=st&&st.k==='hold'?`${st.hpName?st.hpName.replace(/^./,c=>c.toUpperCase()):NAME(st.zone)}: ♥ ${Math.max(0,S.campHp)}.`:S.m.noAlarm?'':`Alarme em ${Math.min(S.alarm,S.alarmMax)} de ${S.alarmMax}.`;
 await card({v:'troia',eyebrow:`Resposta de Troia · Rodada ${S.round}`,title:'Troia se move',lines:L,after:status,ok:'Entendido'});
 await resolvePending();
 if(!standing().length)return defeat('caidos');
 if(S.escaped)return defeat('fuga');
 if(st&&st.k==='hold'){
  if(S.campHp<=0)return defeat('base');
  if(S.round>=S.holdUntil){if(standing().some(h=>h.zone===st.zone)){await advance();if(S.over)return;}else return defeat('base');}}
 if(!S.m.noAlarm&&S.alarm>=S.alarmMax)return defeat('alarme');
 if(S.round>=MAX_ROUNDS)return defeat('tempo');
 nextRound();
}
function siege(t,L){const st=step();
 if(st&&st.k==='work'&&t.zone===st.zone&&S.progress>0){S.progress--;L.push({ic:'🔥',cls:'bad',t:`${tname(t)} derrubam parte da obra em ${NAME(t.zone)}: ${S.progress}/${st.n}.`});}}

/* ---------- Fim de missão ---------- */
async function victory(){
 S.over=true;const m=S.m;renderGame();
 if(m.win)await card({v:'recompensa',eyebrow:'Momento',...m.win,ok:'Continuar'});
 let key=null;
 if(m.choice){const i=await card({v:'escolha',eyebrow:'Escolha que fica',img:m.choice.img,title:m.choice.title,text:m.choice.text,choices:m.choice.options.map(o=>({label:o.label,sub:o.sub}))});key=m.choice.options[i].key;}
 end(true,key);
}
const LOSE={alarme:['Os sinos de Troia','O alarme correu pela muralha. Os portões se abrem e o exército desce.','historia-m1/07-alarme-de-troia.webp'],
 caidos:['Ninguém de pé','Os heróis caíram. Os navios recolhem os feridos e voltam ao mar.'],
 tempo:['O tempo acabou','O dia termina sem que a missão se cumpra. Troia ganhou tempo.'],
 base:['A base caiu','Ninguém ficou para defender. Os troianos derrubam as estacas e queimam a lona.'],
 fuga:['Ele escapou','Os portões se fecham atrás dele. A chance não volta tão cedo.']};
function defeat(why){
 S.over=true;const T={...LOSE[why],...((S.m.lose||{})[why]||{})};const t=Array.isArray(T)?T:[T[0],T[1],T[2]];
 card({v:'reviravolta',eyebrow:'Fim de missão',title:t[0],text:t[1],img:t[2]||{map:S.m.map,zone:S.m.start},ok:'Ver o resultado'}).then(()=>end(false));
}
function end(won,choice){
 const m=S.m,stars=[won,won&&!S.fell,won&&!!m.star3.test(S)],n=stars.filter(Boolean).length,camp=loadCamp(),prev=camp.m[m.n]||{};
 camp.m[m.n]={best:Math.max(prev.best||0,n),won:prev.won||won,choice:won?choice:prev.choice,flags:won?S.flags:prev.flags,plays:(prev.plays||0)+1};
 let dead=[];
 if(won){camp.legend=true;
  // A equipe sai da missão como ficou. Quem terminou caído morre (regra da campanha) e não segue.
  const snap=snapshotFor(camp,m.n),out=JSON.parse(JSON.stringify(snap));dead=S.heroes.filter(h=>h.hp<=0).map(h=>h.id);
  S.heroes.forEach(h=>{out.levels[h.id]=h.level;out.life[h.id]=h.hp;out.known[h.id]=[...h.known];});
  out.heroes=out.heroes.filter(id=>!dead.includes(id));out.store=S.store;out.dead=[...(snap.dead||[]),...dead];out.glory=[...(snap.glory||[]),...S.glory.map(id=>({id,n:m.n}))];
  camp.after=camp.after||{};camp.after[m.n]=out;for(const k of Object.keys(camp.after))if(+k>m.n)delete camp.after[k];}
 saveCamp(camp);
 const opt=won&&m.choice?m.choice.options.find(o=>o.key===choice):null;
 const total=Object.values(camp.m).reduce((a,x)=>a+(x.best||0),0);
 const lbl=['Missão cumprida','Ninguém caiu',m.star3.label];
 const next=MISSIONS.find(x=>x.n===m.n+1);
 $('#app').innerHTML=`<div class="screen center">
 <div class="label">${won?'Vitória':'Derrota'} · Missão ${m.n} · ${S.legend?'Modo Lenda':'Normal'} · ${S.round} rodada(s)</div>
 <h1>${won?m.wonTitle:'Troia resistiu'}</h1>
 <div class="stars">${stars.map((s,i)=>`<div class="star ${s?'on':''}"><span style="animation-delay:${.2+i*.25}s">★</span><small>${lbl[i]}</small></div>`).join('')}</div>
 ${opt?`<p class="lead"><b>Fica para a próxima missão:</b> ${opt.sub}</p>`:''}
 ${dead.length?`<p class="lead"><b>${dead.map(id=>HEROES[id].name).join(' e ')} ${dead.length>1?'morreram':'morreu'}.</b> Quem termina caído não volta.</p>`:''}
 ${won?`<div class="dock" style="margin:10px 0">${S.heroes.filter(h=>h.hp>0).map(heroCard).join('')}</div>`:''}
 ${won&&m.n===7?`<p class="lead">${epilogue(total)}</p>`:''}
 ${!won?`<p class="lead">${m.hint||'Tentem de novo: o mapa muda a cada partida.'}</p>`:n<3?`<p class="lead">Falta${3-n>1?'m':''} ${3-n} estrela${3-n>1?'s':''}. ${!stars[2]?m.star3.hint||'':''}</p>`:''}
 <p class="lead small">Campanha: ${total} de 21 estrelas.</p>
 <div class="row center">${won&&next?`<button class="act main" id="next">Missão ${next.n}: ${next.title}</button>`:''}<button class="act ${won&&next?'':'main'}" id="again">Jogar de novo</button><button class="chip" id="hub">Campanha</button></div></div>`;
 $('#again').onclick=()=>openSetup(m);$('#hub').onclick=renderHub;if($('#next'))$('#next').onclick=()=>openSetup(next);
}
function epilogue(total){
 if(total>=18)return 'Troia cai numa só noite, e a história lembra cada nome. Vocês fizeram a campanha quase perfeita.';
 if(total>=12)return 'Troia cai, mas a vitória custou caro. Ainda há estrelas para buscar em outra noite.';
 return 'Troia cai, por pouco. Cada missão ainda guarda um caminho melhor.';
}

/* ---------- Campanha e preparação ---------- */
function heroCard(x,extra=''){const st=ST(x),d=HDEF(x.id),arm=TroyHeroes.armor(x,S||{round:0});
 return `<button class="hero ${S&&x.id===S.sel?'sel':''} ${x.hp<=0?'down':''}" data-h="${x.id}"><img src="${ART}identidade/avatar-${x.id}.webp" alt=""><span><b>${x.name||d.name} <small style="display:inline">N${x.level}</small></b><small>♥ ${x.hp}/${st.maxHp} · ⚔ ${st.attack}${arm?' · 🛡'+arm:''}${st.range?' · alcance '+st.range:''}</small>
 <span class="cards">${d.cards.map((c,n)=>`<i class="${!x.known.includes(n)?'off':(x.used||[]).includes(n)||(x.onceUsed||[]).includes(n)?'used':''}" title="${c.text}">${c.name}</i>`).join('')}</span>${extra}</span></button>`;}
const snapHero=(snap,id)=>{const h={...TroyHeroes.create(id,snap.levels[id]||1),name:HDEF(id).name,known:snap.known[id]||[0]};h.hp=snap.life[id]??MAXHP(h);return h;};
function renderHub(){
 S=null;const camp=loadCamp(),total=Object.values(camp.m).reduce((a,x)=>a+(x.best||0),0);
 if(!camp.team)return renderTeam();
 const last=camp.after?Math.max(0,...Object.keys(camp.after).map(Number)):0,snap=last?camp.after[last]:camp.team;
 $('#app').innerHTML=`<div class="screen wide">
 <div class="label">Ilia · campanha cooperativa · protótipo do molde novo</div>
 <h1>A Guerra de Troia</h1>
 <p class="lead">Sete missões curtas, uma história só. O que vocês escolhem no fim de uma muda o começo da próxima. <b>${total} de 21 estrelas.</b></p>
 <div class="label">A equipe${last?` depois da Missão ${last}`:''} · armazém: ${snap.store||0} comida${snap.dead?.length?` · mortos: ${snap.dead.map(id=>HEROES[id].name).join(', ')}`:''}</div>
 <div class="dock" style="margin-bottom:16px">${snap.heroes.map(id=>heroCard(snapHero(snap,id))).join('')}</div>
 <div class="missions">${MISSIONS.map(m=>{const r=camp.m[m.n]||{},open=!!snapshotFor(camp,m.n),opt=r.choice&&m.choice?m.choice.options.find(o=>o.key===r.choice):null;
  return `<button class="mission ${open?'':'locked'}" data-m="${m.n}" ${open?'':'disabled'}><span class="thumb" style="${imgStyle(m.thumb)}"></span><span class="mtext"><small>Missão ${m.n}${r.won?' · vencida':''}</small><b>${m.title}</b><span class="mstars">${'★'.repeat(r.best||0)}<i>${'★'.repeat(3-(r.best||0))}</i></span>${opt?`<small class="carry">↳ ${opt.label}</small>`:''}${open?'':'<small>Vençam a missão anterior</small>'}</span></button>`;}).join('')}</div>
 <div class="row"><label class="voicebox">Voz do narrador <select id="voicePick"></select></label><button class="chip" id="voiceTest">▶ Ouvir</button><button class="chip" id="reset">Recomeçar a campanha</button></div>
 <p class="hint" id="voiceHint"></p></div>`;
 document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>openSetup(MISSIONS.find(m=>m.n===+b.dataset.m)));
 const sel=$('#voicePick');fillVoices(sel);
 sel.onchange=()=>{try{localStorage.setItem(VOICE_KEY,sel.value);}catch(e){}voiceHint();sampleVoice();};
 $('#voiceTest').onclick=sampleVoice;voiceHint();
 $('#reset').onclick=()=>{if(confirm('Apagar a equipe, as estrelas e as escolhas da campanha?')){saveCamp({m:{}});renderHub();}};
}
// A equipe é escolhida uma vez, no começo da campanha: de 3 a 5 heróis, com Odisseu e Agamêmnon sempre.
let draft=null;
function renderTeam(){
 draft=draft||{heroes:['odisseu','agamemnon','aquiles'],first:{odisseu:0,agamemnon:0,aquiles:0,ajax:0,menelau:0}};
 $('#app').innerHTML=`<div class="screen wide">
 <div class="label">Nova campanha</div><h1>Quem vai a Troia?</h1>
 <p class="lead">A equipe é a mesma do começo ao fim: vida, nível e habilidades passam de uma missão para a outra, e quem termina uma missão caído morre. De 3 a 5 heróis; Odisseu e Agamêmnon vão sempre. Cada herói começa com uma habilidade e aprende as outras cumprindo feitos.</p>
 ${TroyHeroes.map(d=>{const on=draft.heroes.includes(d.id),req=REQUIRED.includes(d.id);return `<div class="team-card" style="${on?'':'opacity:.55'}">
  <label class="row"><input type="checkbox" data-pick="${d.id}" ${on?'checked':''} ${req?'disabled':''}><img src="${ART}identidade/avatar-${d.id}.webp" alt="" style="width:40px;height:40px;border-radius:50%"><b style="font-family:Marcellus,serif;font-size:18px">${d.name}</b><small style="color:var(--muted)">${d.role}${req?' · obrigatório':''}</small></label>
  ${on?`<div class="cardpick">${d.cards.map((c,n)=>`<button data-first="${d.id}:${n}" class="${draft.first[d.id]===n?'on':''}"><b>${c.name}</b><small>${c.text}</small></button>`).join('')}</div>`:''}</div>`;}).join('')}
 <div class="row"><button class="act main" id="go" ${draft.heroes.length<3?'disabled':''}>Formar a equipe (${draft.heroes.length})</button></div></div>`;
 document.querySelectorAll('[data-pick]').forEach(b=>b.onchange=()=>{const id=b.dataset.pick;if(b.checked){if(draft.heroes.length<5)draft.heroes.push(id);}else draft.heroes=draft.heroes.filter(x=>x!==id);renderTeam();});
 document.querySelectorAll('[data-first]').forEach(b=>b.onclick=()=>{const [id,n]=b.dataset.first.split(':');draft.first[id]=+n;renderTeam();});
 $('#go').onclick=()=>{const camp=loadCamp(),ids=TroyHeroes.map(d=>d.id).filter(id=>draft.heroes.includes(id));
  camp.team={heroes:ids,levels:Object.fromEntries(ids.map(id=>[id,1])),life:Object.fromEntries(ids.map(id=>[id,MAXHP(TroyHeroes.create(id,1))])),known:Object.fromEntries(ids.map(id=>[id,[draft.first[id]]])),store:0,dead:[],glory:[]};
  camp.after={};saveCamp(camp);draft=null;renderHub();};
}
function sampleVoice(){const was=voice;voice=true;narrate('Depois de dez dias de mar, os navios gregos tocam a areia. Lá no alto, a cidade ainda dorme.');voice=was;}
function voiceHint(){const el=$('#voiceHint');if(!el)return;const v=narrator();el.textContent=!v?'Este navegador não tem voz em português.':isNatural(v)?'':'Esta voz é a do Windows e soa robótica. Abram no Microsoft Edge para ter as vozes naturais (Francisca, Antonio, Thalita).';}
function openSetup(m){
 if(!setup||setup.m!==m.n)setup={m:m.n,god:setup?.god||'atena',legend:false};
 const camp=loadCamp(),r=camp.m[m.n]||{},snap=snapshotFor(camp,m.n),ids=rosterFor(m,snap),miss=missingFor(m,snap);
 const prev=camp.m[m.n-1],prevOpt=prev&&MISSIONS.find(x=>x.n===m.n-1)?.choice?.options.find(o=>o.key===prev.choice);
 const feats=Object.entries(m.feats||{}).filter(([id])=>ids.includes(id));
 $('#app').innerHTML=`<div class="screen">
 <button class="chip" id="hub">← Campanha</button>
 <div class="label" style="margin-top:14px">Missão ${m.n} de 7${r.best?` · melhor: ${'★'.repeat(r.best)}${'☆'.repeat(3-r.best)}`:''}</div>
 <h1>${m.title}</h1>
 <p class="lead">${needsSub(m,snap)&&setup.sub?m.pitch.replace(new RegExp(HEROES[m.heroes.only[0]].name,'g'),HEROES[setup.sub].name):m.pitch}</p>
 ${prevOpt?`<p class="carrybox">Da missão anterior: <b>${prevOpt.label}.</b> ${prevOpt.sub}</p>`:''}
 <div class="label">${m.heroes?.only?`Só ${m.heroes.only.map(id=>HEROES[id].name).join(' e ')} entra nesta missão`:'A equipe'} · armazém: ${snap.store||0} comida (repõe vida no começo)</div>
 <div class="dock" style="margin-bottom:14px">${ids.map(id=>heroCard(snapHero(snap,id))).join('')}</div>
 ${feats.length?`<div class="label">Feitos desta missão · quem cumpre aprende uma habilidade (ou ganha Glória)</div><ul class="lines" style="margin:6px 0 16px">${feats.map(([id,f])=>`<li><span class="ic">✦</span><span><b>${HEROES[id].name} · ${f.name}:</b> ${f.text}</span></li>`).join('')}</ul>`:''}
 ${needsSub(m,snap)?`<p class="carrybox"><b>${m.heroes.only.map(id=>HEROES[id].name).join(' e ')} morreu.</b> Alguém tem que ir no lugar dele: escolham quem entra em Troia. Ninguém faz isso como ele fazia: ${m.heroes.substitute.actions} ações por rodada e o Alarme ${-m.heroes.substitute.alarm} mais curto.</p>
 <div class="pick">${snap.heroes.map(id=>`<button data-sub="${id}" class="${setup.sub===id?'on':''}"><img src="${ART}identidade/avatar-${id}.webp" alt=""><b>${HEROES[id].name}</b><small>${m.heroes.substitute.why[id]||''}</small></button>`).join('')}</div>`:''}
 ${miss.length?`<p class="carrybox"><b>${miss.map(id=>HEROES[id].name).join(' e ')} morreu.</b> Sem ele esta missão não acontece: joguem de novo a missão anterior para salvá-lo.</p>`:''}
 <div class="label">Deus patrono · um poder por missão</div>
 <div class="pick">${Object.entries(GODS).map(([id,g])=>`<button data-g="${id}" class="${setup.god===id?'on':''}"><b>${g.name}</b><small>${g.power}: ${g.text}</small></button>`).join('')}</div>
 ${camp.legend?`<label class="row legend"><input type="checkbox" id="legend" ${setup.legend?'checked':''}> <span><b>Modo Lenda</b> · tropas mais fortes, Alarme mais curto, reforço extra</span></label>`:''}
 <div class="row"><button class="act main" id="go" ${miss.length||!ids.length?'disabled':''}>Começar</button></div></div>`;
 document.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{setup.god=b.dataset.g;openSetup(m);});
 document.querySelectorAll('[data-sub]').forEach(b=>b.onclick=()=>{setup.sub=b.dataset.sub;openSetup(m);});
 const lg=$('#legend');if(lg)lg.onchange=()=>{setup.legend=lg.checked;};
 $('#hub').onclick=renderHub;$('#go').onclick=()=>startMission(m);
}
// Preparação: o armazém repõe a vida dos heróis feridos, um ponto de comida por vez.
function foodSetup(){return new Promise(res=>{
 const wounded=()=>S.heroes.filter(h=>h.hp<MAXHP(h));
 if(!S.store||!wounded().length)return res();
 const draw=()=>{const el=$('#card');el.dataset.v='recompensa';
  el.innerHTML=`<div class="body"><div class="eyebrow">Preparação · o armazém</div><h2>Repartam a comida</h2><p>O dano de uma missão pesa na seguinte. Há <b>${S.store}</b> de comida no armazém: cada ponto devolve 1 de vida. O que sobrar fica guardado.</p>
  <ul class="lines">${S.heroes.map(h=>`<li><span class="ic">♥</span><span class="food"><b style="min-width:90px">${h.name}</b> ${h.hp}/${MAXHP(h)} <button data-f="${h.id}:-1">−</button><button data-f="${h.id}:1">+</button></span></li>`).join('')}</ul>
  <div class="choices"><button class="main" data-done>Pronto</button></div></div>`;
  el.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{const [id,d]=b.dataset.f.split(':'),h=hero(id);
   if(+d>0&&S.store>0&&h.hp<MAXHP(h)){h.hp++;S.store--;h.fed=(h.fed||0)+1;}if(+d<0&&h.fed>0){h.hp--;S.store++;h.fed--;}draw();});
  el.querySelector('[data-done]').onclick=()=>{$('#veil').classList.remove('show');res();};};
 draw();$('#veil').classList.add('show');
 narrate('Há comida no armazém. Repartam entre os feridos.');});}
async function startMission(m){
 newState(m,setup.god,setup.legend);renderGame();
 await card({v:'narracao',eyebrow:`Missão ${m.n} · Abertura`,...m.intro});
 if(S.sub)await card({v:'reviravolta',img:`identidade/avatar-${S.sub.id}.webp`,raw:true,eyebrow:`No lugar de ${HEROES[S.sub.of].name}`,title:`${HEROES[S.sub.id].name} vai a Troia`,text:`${HEROES[S.sub.of].name} não voltou da guerra. ${m.heroes.substitute.why[S.sub.id]||''}`});
 await foodSetup();renderGame();
 await card({v:'escolha',eyebrow:'Objetivo',title:m.goal.title,text:m.goal.text,after:`Vocês têm ${MAX_ROUNDS} rodadas${m.noAlarm?'':`, antes que o Alarme chegue a ${S.alarmMax}`}.`,ok:'Às armas'});
 await enterStep();
 nextRound();
}

/* ---------- Tela de jogo ---------- */
function revealFx(zs){zs.forEach(z=>{const c=document.querySelector(`#fogmask [data-f="${z}"]`);if(c){c.style.r=0;requestAnimationFrame(()=>requestAnimationFrame(()=>{c.style.r='';}));}});}
function renderGame(){
 const mp=MAP(),m=S.m;
 if(!$('#board')||$('#board').dataset.m!==String(m.n)){
  $('#app').innerHTML=`<div class="hud"><div class="round" id="hRound"></div><div><div class="goal" id="hGoal"></div><div class="alarm" id="hAl">Alarme <div class="bar"><span id="hAlarm"></span></div><span id="hAlarmN"></span></div></div>
  <div class="hud-btns"><button class="chip god" id="hGod"></button><button class="chip" id="hVoice"></button></div></div>
  <div class="board" id="board" data-m="${m.n}" style="background-image:url('${ART+mp.img}')">
   <svg class="fog" viewBox="0 0 150 100" preserveAspectRatio="none"><defs><filter id="soft"><feGaussianBlur stdDeviation="2.2"/></filter><mask id="fogmask"><rect width="150" height="100" fill="#fff"/><g filter="url(#soft)" id="holes"></g></mask></defs><rect width="150" height="100" fill="#0d0805" opacity=".9" mask="url(#fogmask)"/></svg>
   <div id="zones"></div></div>
  <div class="actions" id="acts"></div><div class="dock" id="dock"></div>`;
  $('#zones').onclick=e=>{const t=e.target.closest('.zone.can-move');if(t)act('move',t.dataset.z);};
  $('#hVoice').onclick=()=>{voice=!voice;if(!voice)hush();renderGame();};
  $('#hGod').onclick=useGod;
 }
 const h=S.sel&&hero(S.sel),st=step();
 $('#hRound').innerHTML=`<small>Missão ${m.n}</small>Rodada ${Math.max(1,S.round)} de ${MAX_ROUNDS}<div class="dots">${Array.from({length:MAX_ROUNDS},(_,i)=>`<i class="${i<S.round?'on':''} ${m.twist&&i+1===TWIST_ROUND?'tw':''}"></i>`).join('')}</div>`;
 $('#hGoal').innerHTML=st?goalText(st):'<b>Missão cumprida</b>';
 $('#hAl').style.display=m.noAlarm?'none':'';
 $('#hAlarm').style.width=Math.min(100,S.alarm/S.alarmMax*100)+'%';$('#hAlarmN').textContent=`${Math.min(S.alarm,S.alarmMax)}/${S.alarmMax}`;
 const g=GODS[S.god];$('#hGod').textContent=S.godUses>0?`⚡ ${g.power}${S.godUses>1?' ×'+S.godUses:''}`:`${g.name} · usado`;$('#hGod').disabled=!S.godUses||!S.sel||S.over;$('#hGod').title=g.text;
 $('#hVoice').textContent=voice?'🔊 Narração':'🔇 Narração';
 // neblina: só as áreas reveladas aparecem
 const holes=$('#holes'),R=mp.fog;
 S.revealed.forEach(z=>{if(!holes.querySelector(`[data-f="${z}"]`)){const [x,y]=mp.pts[z];holes.insertAdjacentHTML('beforeend',`<circle data-f="${z}" cx="${x*1.5}" cy="${y}" style="--r:${R}px"/>`);}});
 const zl=$('#zones'),targets=st?(st.zones||[st.zone]):[];
 zl.innerHTML=m.zones.map(z=>{const [x,y]=mp.pts[z],rev=isRev(z);
  const frontier=!rev&&S.revealed.some(r=>LINKS(r).includes(z));
  if(!rev)return frontier?`<div class="zone unknown" style="left:${x}%;top:${y}%">?</div>`:'';
  const mv=h&&h.hp>0&&h.ap>0&&!S.over&&LINKS(h.zone).includes(z);
  const tok=S.tokens[z]&&!S.explored.includes(z);
  return `<div class="zone ${mv?'can-move':''} ${targets.includes(z)?'target':''}" data-z="${z}" style="left:${x}%;top:${y}%"><span class="zname">${targets.includes(z)?'⚑ ':''}${NAME(z)}${tok?' <i>◆</i>':''}</span></div>`;}).join('');
 // unidades
 const board=$('#board'),want=new Map(),byZone={};
 const place=(key,zone,o)=>{(byZone[zone]=byZone[zone]||{h:[],t:[]})[o.hero?'h':'t'].push(key);want.set(key,{zone,...o});};
 S.heroes.forEach(x=>place('h'+x.id,x.zone,{hero:true,img:`${ART}identidade/avatar-${x.id}.webp`,hp:x.hp,down:x.hp<=0,sel:x.id===S.sel}));
 S.troops.filter(active).forEach(t=>place('t'+t.uid,t.zone,{img:`${ART}tropas/${TROOPS[t.type].img}.webp`,hp:t.hp,title:tname(t),boss:TROOPS[t.type].hero}));
 for(const[key,u]of want){let n=board.querySelector(`[data-u="${key}"]`);
  if(!n){n=document.createElement('div');n.dataset.u=key;n.innerHTML='<div class="pic"></div><span class="hp"></span>';board.appendChild(n);
   const p0=mp.pts[u.zone];n.style.left=p0[0]+'%';n.style.top=p0[1]+'%';}
  const g=byZone[u.zone],row=u.hero?g.h:g.t,j=row.indexOf(key),p=mp.pts[u.zone];
  n.style.left=(p[0]+(j-(row.length-1)/2)*4.6)+'%';const low=p[1]<22;n.style.top=(p[1]+(u.hero?(g.t.length?(low?13:6):3):(low?5:-5)))+'%';
  n.className='unit '+(u.hero?'':'troop ')+(u.boss?'boss ':'')+(u.down?'down ':'')+(u.sel?'sel':'');
  n.querySelector('.pic').style.backgroundImage=`url('${u.img}')`;n.querySelector('.hp').textContent=(u.hero?'♥':'')+Math.max(0,u.hp);n.title=u.title||'';}
 board.querySelectorAll('[data-u]').forEach(n=>{if(!want.has(n.dataset.u))n.remove();});
 renderActions(h,st);
 $('#dock').innerHTML=S.heroes.map(x=>heroCard(x,`<span class="pips">${Array.from({length:Math.max(ST(x).actions,x.ap)},(_,i)=>`<i class="${i<x.ap?'':'off'}"></i>`).join('')}</span>`)).join('');
 document.querySelectorAll('#dock [data-h]').forEach(b=>b.onclick=()=>{if(!S.sel||S.over)return;S.sel=b.dataset.h;S.target=null;renderGame();});
}
function goalText(st){
 const b=`<b>${st.title}</b>`;
 if(st.k==='collect')return `${b} ${S.found[st.token]||0}/${st.n}${st.sub?' · '+st.sub:''}`;
 if(st.k==='work')return `${b} ${S.progress}/${st.n} em ${NAME(st.zone)}${st.sub?' · '+st.sub:''}`;
 if(st.k==='hold')return `${b} · ${st.hpName?st.hpName.replace(/^./,c=>c.toUpperCase()):NAME(st.zone)} ♥ ${Math.max(0,S.campHp)} · até o fim da rodada ${S.holdUntil}`;
 if(st.k==='defeat'){const t=S.troops.find(x=>x.type===st.type);return `${b}${t?` · ${tname(t)} ♥ ${t.hp}/${t.max}${t.flee?` · faltam ${t.flee.length-1-t.flee.indexOf(t.zone)} áreas para ele escapar`:''}`:''}`;}
 return `${b}${st.zones?': '+st.zones.map(NAME).join(' ou '):st.zone?' em '+NAME(st.zone):''}${st.sub?' · '+st.sub:''}`;
}
function renderActions(h,st){
 const A=$('#acts');
 if(S.over){A.innerHTML='';return;}
 if(!h){A.innerHTML='<span class="hint">Troia está respondendo…</span>';return;}
 const tg=targetsFor(h),notes=S.notes.length?`<span class="hint" style="color:var(--red,#e07a5f)">${S.notes.join(' ')}</span>`:'';
 let html='';
 if(S.target){html=`<span class="hint">${S.target.title}: escolham</span>`+S.target.opts.map((o,i)=>`<button class="act" data-pick="${i}">${o.label}</button>`).join('')+'<button class="chip" data-a="cancel">Voltar</button>';}
 else if(h.hp<=0)html=`<span class="hint">${h.name} caiu. Um aliado na mesma área pode socorrê-lo (dá 1 da própria vida, sem gastar ação).</span>`;
 else if(h.ap<=0)html=`<span class="hint">${h.name} já agiu. Escolham outro herói ou encerrem a vez.</span>`;
 else{
  html=`<span class="hint">${h.name}: ${h.ap} ação(ões). Toquem numa área brilhante para mover.</span>`;
  html+=`<button class="act" data-a="attack" ${tg.length?'':'disabled'}>⚔ Atacar <small style="display:inline;opacity:.7">${atkOf(h)}</small></button>`;
  html+=`<button class="act" data-a="explore" ${exploreOk(h)?'':'disabled'}>◆ Explorar</button>`;
  HDEF(h.id).cards.forEach((c,n)=>{
   if(!h.known.includes(n))return;
   if(c.passive)return void(html+=`<button class="act ab" disabled title="${c.text}">✦ ${c.name}<small>${h.onceUsed.includes(n)?'já usada':'passiva'}</small></button>`);
   const t=cardReady(h,n)?cardTargets(h,n):[],ok=cardReady(h,n)&&(t===null||t.length);
   html+=`<button class="act ab" data-card="${n}" ${ok?'':'disabled'} title="${c.text}">✦ ${c.name}<small>${h.onceUsed.includes(n)?'usada nesta missão':h.used.includes(n)?'usada · Preparar':c.text.length>58?c.text.slice(0,56)+'…':c.text}</small></button>`;});
  if(h.used.length)html+=`<button class="act" data-a="rest" ${foesIn(h.zone).length?'disabled':''} title="Desvira as cartas usadas. Não cura.">↻ Preparar habilidades</button>`;
  if(stepOk(h))html+=`<button class="act main" data-a="step">⚑ ${st.label}</button>`;
 }
 if(h.hp>=2&&!S.target)S.heroes.filter(a=>a.id!==h.id&&a.hp===0&&a.zone===h.zone).forEach(a=>html+=`<button class="act" data-rescue="${a.id}">✚ Socorrer ${a.name}</button>`);
 html+=`<button class="act main end-turn" data-a="end">Encerrar a vez dos heróis</button>`;
 A.innerHTML=notes+html;
 A.querySelectorAll('[data-rescue]').forEach(b=>b.onclick=()=>act('rescue',b.dataset.rescue));
 A.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{const o=S.target.opts[+b.dataset.pick];act(S.target.kind,o.arg);});
 A.querySelectorAll('[data-card]').forEach(b=>b.onclick=()=>{const n=+b.dataset.card,t=cardTargets(h,n);if(t===null)return act('card:'+n);
  if(t.length===1)return act('card:'+n,t[0].arg);S.target={kind:'card:'+n,title:HDEF(h.id).cards[n].name,opts:t};renderGame();});
 A.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{const a=b.dataset.a;
  if(a==='end')return troiaPhase();
  if(a==='cancel'){S.target=null;return renderGame();}
  if(a==='attack'){if(tg.length===1)return act('attack',tg[0].uid);S.target={kind:'attack',title:'Atacar',opts:tg.map(t=>({label:`${tname(t)} ♥${t.hp}${t.armor?' 🛡'+t.armor:''}${t.zone!==h.zone?' · '+NAME(t.zone):''}`,arg:t.uid}))};return renderGame();}
  act(a);});
}
async function useGod(){
 if(!S.godUses||!S.sel||S.over)return;S.godUses--;const g=GODS[S.god];
 if(S.god==='atena'){const fresh=reveal([...new Set(S.revealed.flatMap(LINKS))]);renderGame();revealFx(fresh);}
 if(S.god==='ares')S.mods.ares=true;
 if(S.god==='apolo')S.heroes.forEach(h=>healHero(h,3));
 if(S.god==='poseidon')S.troops.filter(t=>active(t)&&standing().some(h=>h.zone===t.zone)).forEach(t=>damageTroop(t,2,true,'deus'));
 renderGame();
 await card({v:'recompensa',eyebrow:`Deus patrono · ${g.name}`,title:g.power,text:g.text,ok:'Graças aos deuses'});
 await checkProgress();
}
