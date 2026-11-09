'use strict';
// Só as peças desta missão: o arquivo de território tem as peças de todas as missões.
function missionRegions(){return Object.fromEntries(Object.entries(window.TroyTerritory).filter(([id])=>G.ZONES[id]));}
const G = window.TroyNight;
const SAVE_KEY = 'ilia-noite-v1';
let state = null, selected = 'odisseu', pending = null, confirmation = null, saved = null, storageOK = true, troopArrival = null, deathAlert = null, responseQueue = [], responseIndex = 0, exitText = '', revealAlert = [], featAlert = [], chronicleSeen = 0, storyAlert = null, findAlert = null, camera = null, cameraMode = 'hero', zoomBias = 1, missionOpen = false, troyOpen = false, storyOpen = false, godsOpen = false, cameraManual = false, drag = null, dragMoved = false;
let setup={players:1,playerNames:['Jogador 1'],heroes:['odisseu','agamemnon','aquiles'],owners:[1,1,1],levels:{},abilities:{},test:{paladio:true,desconfia:false,helen:false,cornel:0,heitor:false}};
let completed=false;try{completed=localStorage.getItem('ilia-campanha-noite')==='complete';}catch(e){}
// A campanha traz a equipe, a vida, o Favor e tudo o que pesa nesta noite: o Paládio, Laocoonte, Helena, o corniso de Apolo e Heitor.
let campaign=null;try{const c=JSON.parse(localStorage.getItem('ilia-campanha-v1'));if(c?.version===4&&c.team?.heroes?.length)campaign=c;}catch(e){}
if(campaign)setup={players:campaign.team.players,playerNames:campaign.team.playerNames,heroes:[...campaign.team.heroes],owners:[...campaign.team.owners],levels:campaign.team.levels,abilities:{}};
const storeFromCampaign=()=>campaign?(campaign.resources?.food||0):0;
const app = document.getElementById('app');
const esc = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
try { const raw = localStorage.getItem(SAVE_KEY); if(raw){const parsed=JSON.parse(raw);if(G.validSave(parsed))saved=parsed;} } catch(e){storageOK=false;}
function persist(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(state));saved=state;if(state.result==='victory'){localStorage.setItem('ilia-campanha-noite','complete');let prior=null;try{prior=JSON.parse(localStorage.getItem('ilia-campanha-v1'));}catch(e){}localStorage.setItem('ilia-campanha-v1',JSON.stringify(window.TroyCampaign.record(prior,state.outcome,state.heroes,state.players,state.playerNames)));completed=true;}}catch(e){storageOK=false;}}
let noticeTimer;
// Ordem de mesa para as fichas de comida (vida) que mudaram.
function lifeOrders(before,after){const parts=after.map(h=>{const b=before.find(x=>x.id===h.id);const d=h.hp-(b?.hp??h.hp),n=G.HEROES.find(x=>x.id===h.id).name;return d<0?`retirem ${-d} ficha${d<-1?'s':''} de ${n}`:d>0?`coloquem ${d} ficha${d>1?'s':''} em ${n}`:'';}).filter(Boolean);return parts.length?'Na mesa: '+parts.join('; ')+'.':'';}
function notice(text){document.getElementById('notice').textContent=text;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>document.getElementById('notice').textContent='',6000);}
function button(label,command,extra='',disabled=false,cls='action'){return `<button class="${cls}" data-command="${command}" ${extra} ${disabled?'disabled':''}>${label}</button>`;}
const known=zone=>G.isRevealed(state,zone);
const zoneName=zone=>G.ZONES[zone].name.replace(/^\S+\s·\s/,'');
function detectArrivals(before,after,reason){const prior=new Set(before.map(e=>e.id)),added=after.filter(e=>!prior.has(e.id));if(!added.length)return;const onNew=added.filter(e=>revealAlert.includes(e.zone));if(onNew.length){arrivalNote={...arrivalNote,...Object.fromEntries(onNew.map(e=>[e.id,e.relief?'a rendição da vigia, a caminho de A1':'']))};}const rest=added.filter(e=>!revealAlert.includes(e.zone));if(!rest.length)return;added.length=0;added.push(...rest);if(added.some(e=>e.raid))reason='Incursão aos navios: uma tropa sai de P2 para queimar a frota. Defendam N1';if(added.some(e=>e.relief))reason='A rendição da vigia desce da colina rumo a A1';else if(added.every(e=>e.zone==='A1'&&e.type==='explorador'))reason='O vigia troiano do posto';const groups={};for(const e of added){const key=e.type+'|'+e.zone;(groups[key]??={type:e.type,zone:e.zone,count:0}).count++;}troopArrival={reason,groups:Object.values(groups)};}
function detectReveals(){if(state.lastReveals?.length)revealAlert=[...new Set([...revealAlert,...state.lastReveals])];if(state.lastFeats?.length)featAlert=[...new Set([...featAlert,...state.lastFeats])];}

// Resposta de Troia: só tropas que estavam ou passam a estar à vista na mesa.
function prepareTrojanResponse(before,after){responseQueue=before.enemies.filter(enemy=>{const moved=after.enemies.find(e=>e.id===enemy.id);return G.isRevealed(before,enemy.zone)||(moved&&G.isRevealed(after,moved.zone));}).map(enemy=>{const moved=after.enemies.find(e=>e.id===enemy.id),intent=G.intent(enemy,before),seen=G.isRevealed(before,enemy.zone);return {id:enemy.id,hits:(after.lastAttacks||[]).filter(a=>a.enemy===enemy.id),type:enemy.type,label:G.TROOPS.label(enemy),from:seen?enemy.zone:null,to:moved?.zone||null,intent:seen?intent:/^Atirar/.test(intent)?'A flecha veio de lá. '+intent+'.':'Surgiu de território desconhecido'};}).filter(st=>st.to!==st.from||st.hits.length);responseIndex=0;}
// Nesta noite há muitas tropas paradas no posto: só aparecem na resposta de Troia as que andam ou atacam.
function responseHTML(){if(!responseQueue.length||responseIndex>=responseQueue.length)return '';const list=responseOrders(),k=Math.min(responseSub,list.length-1),o={...list[k],eyebrow:`${TROY_STEPS.move} · tropa ${responseIndex+1} de ${responseQueue.length}`};return orderCard(o,0,1,k<list.length-1?'response-sub':'response-next',k===list.length-1).replace('Feito · próximo','Feito');}
function arrivalHTML(){if(!troopArrival||(revealAlert.length&&!trojanPhase)||responseIndex<responseQueue.length)return '';const list=arrivalOrders(),k=Math.min(arrivalSub,list.length-1);return orderCard({...list[k],done:'Posicionadas'},k,list.length,k<list.length-1?'arrival-sub':'dismiss-arrival',k===list.length-1);}
function detectFallen(before,after){window.TroyAudio?.survivor?.(before,after);const old=Object.fromEntries(before.map(h=>[h.id,h.hp]));const fallen=after.filter(h=>(old[h.id]??0)>0&&h.hp===0);if(fallen.length)deathAlert=fallen.map(h=>h.id);}
function deathHTML(){if(!deathAlert?.length)return '';const names=deathAlert.map(id=>G.HEROES.find(h=>h.id===id)?.name).filter(Boolean).join(' e ');return `<div class="arrival-backdrop" role="alertdialog" aria-modal="true"><section class="arrival-card death-card"><p class="eyebrow">Contingente desbaratado</p><h2>${deathAlert.length>1?'Os contingentes de '+names+' foram desbaratados':'O contingente de '+names+' foi desbaratado'}</h2><p class="encounter-text">Os homens recuam em desordem.</p><p>Um aliado na mesma peça pode <b>Socorrer</b> sem gastar ação, passando 1 da própria vida. <b>Se a missão terminar com ele caído, ele morre</b> e sai da campanha.</p>${button('Continuar','dismiss-death','',false,'button')}</section></div>`;}
function foodSetupHTML(){if(!state?.foodSetup)return '';return `<div class="arrival-backdrop" role="dialog" aria-modal="true"><section class="arrival-card food-allocation"><p class="eyebrow">Antes da primeira ação</p><h2>Repor a vida com o armazém</h2><p>O armazém tem <b>${state.campFood} comida</b>. Cada ficha devolve 1 de vida a um herói, até o máximo. O que sobrar fica guardado para a missão seguinte.</p><div class="food-list">${state.heroes.map(h=>{const max=G.HEROES.stats(h).maxHp;return `<article><div><b>${G.HEROES.find(d=>d.id===h.id).name}</b><small>${esc(playerName(h.owner,state))}</small></div><div class="food-counter">${button('−','allocate-food',`data-id="${h.id}" data-delta="-1"`,h.hp<=h.startHp,'quiet')}<strong>${h.hp}/${max}</strong>${button('+','allocate-food',`data-id="${h.id}" data-delta="1"`,h.hp>=max||!state.campFood,'quiet')}</div></article>`;}).join('')}</div><p><b>Armazém: ${state.campFood}</b></p>${button('Concluir','food-finish','',false,'button')}</section></div>`;}
function exitConfirmHTML(){if(confirmation!=='exit')return '';return `<div class="arrival-backdrop" role="alertdialog" aria-modal="true"><section class="arrival-card"><p class="eyebrow">Sair da missão</p><h2>O progresso desta missão será perdido</h2><p>Para abandonar a partida e preparar outra equipe, escreva <b>SAIR</b>.</p><label class="exit-confirm-label">Confirmação<input id="exit-confirm-input" autocomplete="off" value="${esc(exitText)}" placeholder="SAIR"></label><div class="actions-row">${button('Sair e apagar a missão','exit-confirm','',exitText!=='SAIR','button danger')}${button('Continuar na missão','cancel','',false,'quiet')}</div></section></div>`;}

// Mapa de referência: a arte da costa com névoa sobre o que ainda não está na mesa.
// A arte só aparece sob as peças reveladas; bordas suaves escondem a diferença entre o recorte e o desenho.
function landscape(visible,key,label=''){const svg=(()=>{const r=missionRegions(),shapes=visible.filter(id=>r[id]).map(id=>`<polygon points="${r[id].polygon}"/>`).join('');return `<svg class="landscape" viewBox="0 0 1536 1024" preserveAspectRatio="none" ${label?`role="img" aria-label="${label}"`:'aria-hidden="true"'}><defs><filter id="soft-${key}" filterUnits="userSpaceOnUse" x="0" y="0" width="1536" height="1024"><feGaussianBlur stdDeviation="9"/></filter><mask id="reveal-${key}" maskUnits="userSpaceOnUse" x="0" y="0" width="1536" height="1024"><rect width="1536" height="1024" fill="black"/><g filter="url(#soft-${key})"><g transform="scale(15.36 10.24)" fill="white" stroke="white" stroke-width="1.4" stroke-linejoin="round">${shapes}</g></g></mask></defs><image href="assets/tabuleiro-principal-final.webp" width="1536" height="1024" preserveAspectRatio="none" mask="url(#reveal-${key})"/></svg>`;})();return window.fastLandscape?fastLandscape(visible,svg,label):svg;}
function referenceMap(visible,highlight=[]){
  const r=missionRegions(),xs=[],ys=[];
  // Enquadra só o território revelado, com folga, mantendo a proporção do recorte (1,537).
  for(const id of visible.filter(id=>r[id]))for(const pair of r[id].polygon.split(' ')){const [x,y]=pair.split(',').map(Number);xs.push(x/100);ys.push(y/100);}
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),ratio=1.537/1.5;
  const k=Math.max(1,Math.min(4,Math.min(.8/Math.max(.05,x1-x0),.8/(ratio*Math.max(.05,y1-y0))))),cx=(x0+x1)/2,cy=(y0+y1)/2;
  const frame=`left:${(50-k*cx*100).toFixed(2)}%;top:${(50-k*cy*ratio*100).toFixed(2)}%;width:${(k*100).toFixed(2)}%;height:auto;max-width:none;min-width:0;aspect-ratio:3/2;margin:0`;
  return `<div class="reveal-map"><div class="mesa-natural natural-map" style="${frame}">${landscape(visible,'ref')}${highlight.filter(id=>r[id]).map(id=>`<span class="reveal-pin" style="left:${r[id].x}%;top:${r[id].y}%">${id}</span>`).join('')}</div></div>`;
}
// Revelação em dois passos: primeiro a cena (curta), depois só a instrução de mesa.
let revealPhase='story';
const encounterTokens=new Set();
function hiddenEncounter(){return false;}
// Tropas que outro aviso já vai anunciar (reforços ou resposta de Troia) não entram no aviso da peça: um de cada vez.
function announced(e){return moves.some(m=>m.id===e.id)||responseQueue.slice(responseIndex).some(r=>r.id===e.id)||!!troopArrival?.groups.some(g=>g.zone===e.zone&&g.type===e.type);}
function placementOf(zone,ahead=revealAlert){
  const neighbours=G.ZONES[zone].links.filter(z=>known(z)&&!ahead.includes(z)),crates=0,token=(state.tokens[zone]&&!state.tokens[zone].resolved)||hiddenEncounter(zone),foes=state.enemies.filter(e=>e.zone===zone&&!announced(e));
  const troops=Object.values(foes.reduce((all,e)=>{const note=arrivalNote[e.id]||(e.watch?'o vigia do posto: não sai da clareira':'');(all[e.type+note]??={type:e.type,n:0,note}).n++;return all;},{}));
  const put=[crates?`${crates} caixa${crates>1?'s':''}`:'',token?'1 ficha de exploração':''].filter(Boolean);
  return {troops,where:neighbours.length?`Encaixem ${zone} junto a ${neighbours.join(' e ')}`:`Encaixem ${zone} conforme o mapa`,put};
}
let arrivalNote={};
const PLACE_NAMES={};
function orderCard(o,step,total,command,last){return `<div class="order-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="order-title"><section class="order-card order-${o.kind}"><p class="order-step">${esc(o.eyebrow)}${total>1&&!o.own?` · ${step+1} de ${total}`:''}</p>${o.demo||o.visual?`<div class="order-visual">${o.demo||o.visual}</div>`:''}<h2 id="order-title">${esc(o.title)}</h2>${o.tale&&!o.demo?`<p class="order-tale">${esc(o.tale)}</p>`:''}${o.detail&&!o.demo?`<p>${esc(o.detail)}</p>`:''}${o.order&&(!o.demo||o.keepOrder)?`<p class="order-line">${o.order}</p>`:''}${o.extra?`<p class="order-extra"><b>Nova ordem</b>${esc(o.extra)}</p>`:''}${button(o.ok||(last?o.done||'Feito':'Feito · próximo'),command,'',false,'button')}</section></div>`;}
function pieceOrders(zone,later,eyebrow){const neighbours=G.ZONES[zone].links.filter(z=>known(z)&&!later.includes(z)&&z!==zone),wood=woodAt(zone),token=(state.tokens[zone]&&!state.tokens[zone].resolved)||hiddenEncounter(zone),visible=state.revealed.filter(z=>!later.includes(z));
  const D=window.TroyDemo,placing=D?D.place(zone,visible):'',dropping=D?D.token(zone,visible,M.ICONS.explore):'';
  return [{kind:'piece',zone,eyebrow,demo:placing,visual:window.TroyPieceArt?TroyPieceArt.pieceArt(zone):referenceMap(visible,[zone]),title:placing?`Encaixem ${zone}`:PLACE_NAMES[zone]||zoneName(zone),tale:G.REVEAL_TEXT[zone]||'',order:`Encaixem <b>${zone}</b> ${neighbours.length?`junto a ${neighbours.join(' e ')}`:'conforme o mapa'}.`,extra:ORDERS[zone]||''},
   wood?{kind:'token',eyebrow,visual:`<span class="order-icon">${M.ICONS.crate}</span>`,title:`Coloquem ${wood} ficha${wood>1?'s':''} de madeira em ${zone}`,detail:G.WOOD_TEXT[zone]+'. Cada ficha é uma tora para cortar.'}:null,token?{kind:'token',eyebrow,demo:dropping,visual:`<span class="order-icon">${M.ICONS.explore}</span>`,title:dropping?`Coloquem 1 ficha virada em ${zone}`:`Coloquem 1 ficha de exploração em ${zone}`,detail:'Virada para baixo.'}:null].filter(Boolean);}
function troopOrder(type,n,zone,eyebrow,detail,later=[]){const demo=window.TroyDemo?.arrive(type,zone,state.revealed.filter(z=>!later.includes(z)))||'';return {kind:'troop',eyebrow,demo,visual:`<span class="enemy-miniature ${type}" aria-hidden="true"></span>`,title:`Coloquem ${n}× ${G.TROOPS.types[type].name} em ${zone}`,detail:detail||'Age na próxima fase de Troia.',order:demo&&detail?esc(detail):'',keepOrder:true};}
function piecesAhead(){const z=responseQueue.slice(responseIndex+1).map(s=>s.piece).filter(Boolean);(troopArrival?.groups||[]).forEach(g=>g.piece&&z.push(g.piece));return [...revealAlert,...z];}
function claimTroyPieces(){const fresh=[...(state.lastReveals||[])],take=z=>{const i=fresh.indexOf(z);if(i<0)return null;fresh.splice(i,1);return z;};responseQueue.forEach(s=>{if(s.to)s.piece=take(s.to);});(troopArrival?.groups||[]).forEach(g=>{g.piece=take(g.zone);});revealAlert=revealAlert.filter(z=>fresh.includes(z));}
let responseSub=0,arrivalSub=0,placeStep=0;
// O golpe de cada tropa: quanto tirou de quem, e o que fazer com as fichas de comida.
function hitLines(step){return (step.hits||[]).map(a=>{const name=G.HEROES.find(d=>d.id===a.hero)?.name||a.hero,fell=!state.heroes.find(h=>h.id===a.hero)?.hp;return a.damage>0?`<b>${esc(name)}</b> perdeu ${a.damage} de vida <span class="hit-apples" aria-hidden="true">${M.ICONS.food.repeat(Math.min(a.damage,8))}</span>${a.ranged?' à distância':''}: retirem ${a.damage} ficha${a.damage>1?'s':''} de comida do tabuleiro dele${fell?'. Ele caiu':''}.${a.rebound!==undefined?(a.rebound>0?` No rebote, ${esc(name)} devolveu ${a.rebound} de dano${a.killed?' e derrubou a tropa':''}.`:` No rebote, ${esc(name)} revidou, mas a armadura da tropa segurou.`):''}`:`<b>${esc(name)}</b> aparou o golpe: não perdeu vida.${a.rebound!==undefined?(a.rebound>0?` No rebote, devolveu ${a.rebound} de dano${a.killed?' e derrubou a tropa':''}.`:' No rebote, revidou, mas a armadura da tropa segurou.'):''}`;}).join('<br>');}
function responseOrders(){const step=responseQueue[responseIndex],moved=step.to&&step.to!==step.from,eyebrow=TROY_STEPS.move;const order=!step.from?`Coloquem ${step.label} em ${step.to}`:moved?`Movam ${step.label} de ${step.from} para ${step.to}`:`${step.label} fica em ${step.from}`;
  const done=responseIndex===responseQueue.length-1?'Resposta concluída':'Próxima tropa',card={kind:'troop',eyebrow,visual:`<span class="enemy-miniature ${step.type}" aria-hidden="true"></span>`,title:order,detail:step.intent,order:hitLines(step),done},D=window.TroyDemo;
  const placed=state.revealed.filter(z=>!piecesAhead().includes(z)),walk=D&&step.from&&moved?D.move(step.type,step.from,step.to,placed):'',hits=step.from&&step.hits?.length?hitData(step):[],blow=D&&hits.length?D.attack(step.type,hits,M.ICONS.food):'';
  // Quem anda e ataca vira dois cartões, um para cada gesto. Sem animação possível, fica o cartão escrito.
  const troop=walk||blow?[walk?{...card,demo:walk}:null,blow?{...card,demo:blow,title:blowTitle(step,hits),order:reboundLines(step),keepOrder:true}:null].filter(Boolean):[card];
  return [...(step.piece?pieceOrders(step.piece,piecesAhead(),eyebrow):[]),...troop];}
// A vida de cada herói logo depois deste golpe, descontando só o que ainda vem pela frente nesta resposta.
function hitData(step){const queued=responseQueue.slice(responseIndex+1).flatMap(s=>s.hits||[]);return step.hits.map((a,i)=>{const later=[...step.hits.slice(i+1),...queued].filter(x=>x.hero===a.hero).reduce((n,x)=>n+x.damage,0),hp=state.heroes.find(h=>h.id===a.hero)?.hp||0;return {id:a.hero,name:G.HEROES.find(d=>d.id===a.hero)?.name||a.hero,lost:a.damage,left:hp+later};});}
function blowTitle(step,hits){if(hits.length>1)return `${step.label} ataca`;const h=hits[0];return h.lost?`${h.name} perde ${h.lost}${h.left?'':' e cai'}`:`${h.name} aparou o golpe`;}
function reboundLines(step){return (step.hits||[]).filter(a=>a.rebound!==undefined).map(a=>{const name=G.HEROES.find(d=>d.id===a.hero)?.name||a.hero;return a.rebound>0?`<b>${esc(name)}</b> devolveu ${a.rebound} de dano${a.killed?' e derrubou a tropa':''}.`:`<b>${esc(name)}</b> revidou, mas a armadura da tropa segurou.`;}).join('<br>');}
function arrivalOrders(){const eyebrow=trojanPhase?TROY_STEPS.reinforce:'Novas tropas troianas',groups=troopArrival.groups;return groups.flatMap((g,k)=>[...(g.piece?pieceOrders(g.piece,[...revealAlert,...groups.slice(k+1).map(x=>x.piece).filter(Boolean)],eyebrow):[]),troopOrder(g.type,g.count,g.zone,eyebrow,k===0?troopArrival.reason+'.':'',[...revealAlert,...groups.slice(k+1).map(x=>x.piece).filter(Boolean)])]);}
function placeOrders(){const n=revealAlert.length;return revealAlert.flatMap((zone,i)=>{const p=placementOf(zone),eyebrow=n>1?`Nova peça · ${i+1} de ${n}`:'Nova peça';return [...pieceOrders(zone,revealAlert.slice(i+1),eyebrow),...p.troops.map(t=>troopOrder(t.type,t.n,zone,eyebrow,t.note?t.note[0].toUpperCase()+t.note.slice(1)+'.':'',revealAlert.slice(i+1)))].map(o=>({...o,own:true,ok:'Ok'}));});}
// Peças reveladas que a mesa ainda não encaixou: ficam fora do mapa digital até o "Ok" do pop-up delas.
function pendingPieces(){const out=new Set(),from=(list,k)=>list.forEach((o,i)=>{if(o.kind==='piece'&&i>=k)out.add(o.zone);});
 if(revealAlert.length){if(revealPhase==='story'&&findAlert)revealAlert.forEach(z=>out.add(z));else from(placeOrders(),placeStep);}
 responseQueue.forEach((s,i)=>{if(!s.piece||i<responseIndex)return;if(i>responseIndex||responseSub<1)out.add(s.piece);});
 if(troopArrival)from(arrivalOrders(),arrivalSub);
 return out;}
let removals=[],removalRetreat=false;
// Tropas que saíram do campo à vista: a mesa tira as miniaturas. Muitas de uma vez é um recuo, mostrado num pop-up só.
function detectRemovals(before,after){const left=new Set(after.map(e=>e.id)),gone=before.filter(e=>!left.has(e.id)&&known(e.zone));if(!gone.length)return;const groups={};for(const e of gone)(groups[e.type+'|'+e.zone]??={type:e.type,zone:e.zone,n:0}).n++;removals=[...removals,...Object.values(groups)];removalRetreat=removals.length>2;}
function removalHTML(){if(!removals.length||!state||revealAlert.length||responseIndex<responseQueue.length||troopArrival||deathAlert?.length)return '';
 const name=g=>(g.n>1?g.n+'× ':'')+G.TROOPS.types[g.type].name;
 if(removalRetreat)return orderCard({kind:'removal',eyebrow:'Troia recua',title:'Retirem estas miniaturas do mapa',order:removals.map(g=>`<b>${g.zone}</b> · ${esc(name(g))}`).join('<br>'),own:true,ok:'Ok'},0,1,'removal-next',true);
 const g=removals[0];return orderCard({kind:'removal',eyebrow:'Na mesa',visual:`<span class="enemy-miniature ${g.type}" aria-hidden="true"></span>`,title:`Retirem ${name(g)} de ${g.zone}`,detail:g.type==='heitor'?'Caiu diante das muralhas.':state.commanderDown?'Recua para dentro da cidade.':g.n>1?'Derrotadas.':'Derrotada.',own:true,ok:'Ok'},0,1,'removal-next',true);}
// Os feitos pessoais, sempre à mão durante a partida.
let featsOpen=false;
function featList(){return state.heroes.map(h=>{const p=G.PERSONAL[h.id],pr=state.personal?.[h.id];return {id:h.id,hero:G.HEROES.find(d=>d.id===h.id).name,title:p.name,goal:FEAT_TALES[h.id]?.goal||p.text,progress:pr?.progress||0,max:p.goal,done:!!pr?.done};});}
let moves=[];
// Tropas empurradas por uma ação grega: a mesa move a miniatura (a fase de Troia tem os próprios passos).
function detectMoves(before,after){const now=new Map(after.map(e=>[e.id,e]));for(const e of before){const a=now.get(e.id);if(a&&a.zone!==e.zone&&known(e.zone))moves.push({id:e.id,type:a.type,label:G.TROOPS.label(a),from:e.zone,to:a.zone,intimidated:!!a.intimidated});}}
function moveHTML(){if(!moves.length||!state||revealAlert.length||responseIndex<responseQueue.length||troopArrival||deathAlert?.length)return '';const m=moves[0];
 return orderCard({kind:'move',eyebrow:'Na mesa',demo:window.TroyDemo?.move(m.type,m.from,m.to,state.revealed)||'',visual:`<span class="enemy-miniature ${m.type}" aria-hidden="true"></span>`,title:`Movam ${m.label} de ${m.from} para ${m.to}`,detail:m.intimidated?'Recuou intimidada: não ataca na próxima fase de Troia.':'',order:m.intimidated?'Recuou intimidada: não ataca na próxima fase de Troia.':'',keepOrder:true,own:true,ok:'Ok'},0,1,'move-next',true);}
let lifeQueue=[];
// Vida que mudou fora da fase de Troia (cura, comida achada, golpe de fuga, perigos): uma ordem por herói.
function detectLife(before,after){for(const h of after){const b=before.find(x=>x.id===h.id);const d=h.hp-(b?.hp??h.hp);if(d)lifeQueue.push({id:h.id,delta:d,fell:!h.hp});}}
function lifeHTML(){if(!lifeQueue.length||!state||findAlert||storyAlert||featAlert.length||state.encounter||revealAlert.length||responseIndex<responseQueue.length||troopArrival||deathAlert?.length||moves.length||removals.length)return '';
 const l=lifeQueue[0],name=G.HEROES.find(d=>d.id===l.id)?.name||l.id,n=Math.abs(l.delta),apples=`<span class="hit-apples life-apples ${l.delta>0?'gain':''}" aria-hidden="true">${M.ICONS.food.repeat(Math.min(n,8))}</span>`;
 return orderCard({kind:'life',eyebrow:'Na mesa',visual:`<span class="prep-avatar" style="background-image:url('assets/identidade/avatar-${l.id}.webp')" aria-hidden="true"></span>`,title:l.delta>0?`Coloquem ${n} ficha${n>1?'s':''} de comida no tabuleiro de ${name}`:`Retirem ${n} ficha${n>1?'s':''} de comida do tabuleiro de ${name}`,order:apples+(l.delta>0?` ${name} recupera ${n} de vida.`:` ${name} perde ${n} de vida${l.fell?' e cai':''}.`),own:true,ok:'Ok'},0,1,'life-next',true);}
function revealHTML(){
  if(!revealAlert.length||!state||responseIndex<responseQueue.length||(trojanPhase&&troopArrival))return '';
  if(revealPhase==='story'&&findAlert){const cause=findAlert;return orderCard({kind:'find',eyebrow:'Descoberta em '+cause.zone,title:cause.title,tale:cause.text,own:true,ok:'Ok'},0,1,'reveal-place',true);}
  const list=placeOrders(),k=Math.min(placeStep,list.length-1);return orderCard({...list[k],done:'Tudo na mesa'},k,list.length,k<list.length-1?'place-sub':'dismiss-reveal',k===list.length-1);
}
const ENCOUNTERS={



  ability:()=>{const h=state.heroes.find(a=>a.id===state.encounter.hero),d=G.HEROES.find(x=>x.id===h.id);return {title:d.name+' aprende algo novo',text:state.encounter.reason==='criseida'?'Os reis aclamam o prêmio de '+d.name+'.':'O feito de '+d.name+' correu entre os homens.',detail:'Virem a carta escolhida no tabuleiro do herói.',choices:state.encounter.choices.map(i=>[i,d.cards[i].name+(d.cards[i].passive?' · passiva':''),d.cards[i].text])};},

};
// A fila de vida espera a cena da descoberta; a descoberta não espera a fila de vida (senão uma espera a outra).
const busy=(skipLife)=>revealAlert.length||troopArrival||responseQueue.length||deathAlert?.length||removals.length||moves.length||(!skipLife&&lifeQueue.length);
const ORDERS={M1:'O portão de Troia. A frota espera aqui até Odisseu abrir por dentro.'};
// Ilustração no topo dos diálogos de encontro, crônica e história.
const SCENE_ART={},CHRONICLE_ART={1:'cena-fogueiras'};
function sceneArt(name){return name?`<img class="scene-art" src="assets/identidade/${name}.webp" alt="" width="1100" height="619">`:'';}
function storyHTML(){
  if(!storyAlert||busy(true))return '';
  return `<div class="arrival-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="story-title"><section class="arrival-card chronicle-card">${sceneArt(storyAlert.art)}<p class="eyebrow">${esc(storyAlert.eyebrow)}</p><h2 id="story-title">${esc(storyAlert.title)}</h2><p class="encounter-text">${esc(storyAlert.text)}</p>${storyAlert.order?`<p class="chronicle-demand"><b>Nova ordem</b>${esc(storyAlert.order)}</p>`:''}${button('Continuar','dismiss-story','',false,'button')}</section></div>`;
}
function findHTML(){
  if(!findAlert||busy(true))return '';
  return `<div class="arrival-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="find-title"><section class="arrival-card chronicle-card"><p class="eyebrow">Descoberta em ${findAlert.zone}</p><h2 id="find-title">${esc(findAlert.title)}</h2><p class="encounter-text">${esc(findAlert.text)}</p>${button('Continuar','dismiss-find','',false,'button')}</section></div>`;
}
function detectStory(before){
  if(!before.gateOpen&&state.gateOpen)storyAlert={eyebrow:'O portão',title:'O portão de Troia está aberto',text:insiderName()+' solta a última tranca. O portão range e se abre, e a frota entra. Troia acorda. Agora é incendiar a cidade: 4 peças e, por último, o palácio de Príamo.',order:'Na mesa: virem a peça do portão para o lado aberto. O Bairro Popular (10) e M1 passam a se ligar.'};
  if(!before.posternOpen&&state.posternOpen&&!state.gateOpen)storyAlert={eyebrow:'A porta de Helena',title:'A porta do Santuário está aberta',text:'A porta pequena atrás do altar dá para fora da muralha, junto à torre do canto (M2). Por ela a frota também entra. Agora é incendiar Troia: 3 peças da cidade.',order:'Na mesa: o Santuário (12) e M2 passam a se ligar.'};
  if(state.lastFind)findAlert=state.lastFind;
}
const RESULT_TEXT={lua:{success:'A lua não achou ninguém na planície.',fail:'A lua mostrou gregos na planície: Alarme +2.'}};
// O que falta para vencer, de acordo com o Alarme.
const insiderName=()=>G.HEROES.find(d=>d.id===state.insider)?.name||'Odisseu';
function nightOrder(){if(state.result)return '';if(state.gateOpen||state.posternOpen)return 'A cidade está aberta: incendeiem '+(G.FIRES-1)+' peças de Troia e, por último, o palácio (01) ('+state.burned.length+'/'+G.FIRES+'). Incendiar custa 1 ação, mesmo no meio da luta.';return insiderName()+' abre o portão por dentro (10): sem inimigos na peça, '+G.gateCost(state)+' ações. A frota espera em M1.';}
const campOrder=nightOrder,woodAt=()=>0;
// Trilha do Alarme com os patamares de reforço marcados.
const ALARM_MARKS={4:'Vigia',7:'Batedores',11:'Cidade agitada',15:'Páris',18:'Troia acorda'};
function alarmTrack(){const max=G.alarmMax(state);return `<div class="alarm-track" role="img" aria-label="Alarme ${state.alarm} de ${max}"><div class="alarm-fill" style="width:${state.alarm/max*100}%"></div>${Object.entries(ALARM_MARKS).map(([n,label])=>`<span class="alarm-mark ${state.alarm>=n?'fired':''} ${n==15?'hero':''}" style="left:${n/max*100}%"><b>${n}</b><small>${n==15&&!state.alarmFired.includes(15)?'?':label}</small></span>`).join('')}</div>`;}
// Ficha de progresso: o que falta para vencer e o que vem do Alarme, a cada crônica.
function progressHTML(){
  return `<div class="round-progress" aria-label="Progresso da missão"><span><b>${state.gateOpen?'Aberto':state.gateProgress+'/'+G.gateCost(state)}</b>portão</span><span><b>${state.round}</b>rodadas até a aurora</span></div>${alarmTrack()}`;}
// Ordens do comandante: lembram o que cada patamar do Alarme traz.
const COMMAND_WARNINGS=[null,
  null,
  {title:'A cidade se agita',text:'Troia está meio acordada: as rondas andam duas peças, e os arqueiros das torres passam a atirar. Abram o portão antes que ela acorde de vez.'},
  null];
let commandWarned=0;
function commandLevel(){if(!state||state.result)return 0;return state.alert?2:0;}
function commandHTML(){
  const level=commandLevel();if(level<=commandWarned||busy()||(state.chronicle?.round===state.round&&chronicleSeen<state.round)||(state.encounter&&state.encounter.id!=='scales')||findAlert||storyAlert||featAlert.length)return '';
  const w=COMMAND_WARNINGS[level],owner=state.heroes.find(h=>h.id==='agamemnon')?.owner;
  return `<div class="arrival-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="command-title"><section class="arrival-card command-card"><p class="eyebrow">Ordem do comandante${state.players>1&&owner?' · '+esc(playerName(owner,state)):''}</p><article><span class="mesa-avatar hero-agamemnon" aria-hidden="true"></span><div><h2 id="command-title">${w.title}</h2><p class="encounter-text">${w.text}</p></div></article>${button('Às ordens','dismiss-command','',false,'button')}</section></div>`;
}
// A Crônica mostra as peças do pedido quando ele tem lugar certo; se não, a cena em movimento.
function chronicleVisual(c){const D=window.TroyDemo,art=CHRONICLE_ART[c.round],standing=state.heroes.find(h=>h.hp)?.id,demo=D&&CHRONICLE_ZONES[c.round]&&standing?D.demand(CHRONICLE_ZONES[c.round],state.revealed,standing):'';return demo||(art&&D?D.film('identidade/'+art):sceneArt(art));}
function chronicleHTML(){
  const c=state?.chronicle;if(!c||c.round!==state.round||chronicleSeen>=state.round||busy()||state.result)return '';
  const entry=G.CHRONICLE[c.round],prev=state.chronicleResult&&RESULT_TEXT[state.chronicleResult.id]?.[state.chronicleResult.status];
  return `<div class="arrival-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="chronicle-title"><section class="arrival-card chronicle-card">${chronicleVisual(c)}<p class="eyebrow">${TROY_STEPS.chronicle} · rodada ${c.round}</p>${prev?`<p class="chronicle-prev">${esc(prev)}</p>`:''}<h2 id="chronicle-title">${esc(entry.title)}</h2>${entry.demand||entry.effect?'':`<p class="encounter-text">${esc(entry.text)}</p>`}${entry.demand?`<p class="chronicle-demand"><b>Pedido</b>${esc(entry.demand)}</p>`:''}${entry.effect?`<p class="chronicle-demand"><b>Efeito</b>${esc(entry.effect)}</p>`:''}${button('Continuar','dismiss-chronicle','',false,'button')}</section></div>`;
}
function featHTML(){
  if(!featAlert.length||busy(true))return '';
  return `<div class="arrival-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="feat-title"><section class="arrival-card feat-card"><p class="eyebrow">Feito pessoal</p>${featAlert.map(id=>{const p=G.PERSONAL[id];return `<article><span class="mesa-avatar hero-${id}" aria-hidden="true"></span><div><h2 id="feat-title">${esc(G.HEROES.find(h=>h.id===id).name)}: ${esc(p.name)}</h2><p>${esc(p.text)}</p><b>${esc(state.featNote?.[id]||p.reward)}</b></div></article>`;}).join('')}${button('Continuar','dismiss-feat','',false,'button')}</section></div>`;
}
// Criseida: a cena em três tempos (o lugar, as vozes, a escolha). A escolha é de Agamêmnon.







function encounterHTML(){
  if(!state?.encounter||busy(true)||featAlert.length||findAlert)return '';

  const e=ENCOUNTERS[state.encounter.id]();
  if(e.choices.some(c=>c[2]))return `<div class="arrival-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="encounter-title"><section class="arrival-card encounter-card"><p class="eyebrow">Novo aprendizado</p><h2 id="encounter-title">${esc(e.title)}</h2><p class="encounter-text">${esc(e.text)}</p>${e.detail?`<p>${esc(e.detail)}</p>`:''}<button type="button" class="ability-help" data-ability-help aria-pressed="false" title="O que cada habilidade faz"><span aria-hidden="true">?</span> O que cada habilidade faz</button><div class="confirm-choices ability-pick-list">${e.choices.map(([id,label,detail])=>`<button class="pop-option card" data-command="encounter" data-choice="${id}">${M.ICONS.ability}<span><b>${esc(label)}</b><small>${esc(detail)}</small></span></button>`).join('')}</div></section></div>`;
  return `<div class="arrival-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="encounter-title"><section class="arrival-card encounter-card">${sceneArt(SCENE_ART[state.encounter.id])}<p class="eyebrow">Encontro em ${state.encounter.zone}</p><h2 id="encounter-title">${e.title}</h2><p class="encounter-text">${esc(e.text)}</p>${e.detail?`<p>${esc(e.detail)}</p>`:''}${false&&encounterTokens.has(state.encounter.zone)?`<p class="encounter-token">Retirem a ficha de exploração de ${state.encounter.zone}.</p>`:''}<div class="actions-row">${e.choices.map(([id,label],i)=>button(label,'encounter',`data-choice="${id}"`,false,i?'quiet':'button')).join('')}</div></section></div>`;
}

let onboardingStep=0;
// A missão 7 não tem roteiros.



function freshExpedition(){commandWarned=0;const t=campaign?{}:setup.test;return G.newGame({favor:campaign?.resources?.favor,campaign:!!campaign,players:setup.players,playerNames:setup.playerNames,heroes:setup.heroes,owners:setup.owners,levels:setup.levels,abilities:campaign?undefined:setup.abilities,known:campaign?.team?.known,life:campaign?.team?.life,campFood:storeFromCampaign(),scrolls:campaign?.scrolls,legacy:campaign?.legacy,commanders:campaign?.commanders,...(campaign?{}:{paladio:t.paladio,desconfia:t.desconfia,helen:t.helen,cornel:t.cornel,heitor:t.heitor})});}
function playerName(owner,source=setup){return source.playerNames?.[owner-1]||`Jogador ${owner}`;}
// Preparação, no padrão da missão 1: sem campanha, três escolhas simples; com campanha, a equipe já vem pronta.
// Depois, pop-ups em sequência: o tabuleiro de cada herói, a história (que pode ser pulada), o título,
// o feito de cada herói e a mesa. O objetivo e o que vem do Alarme não são ditos aqui: chegam pelas ordens da partida.
const INTRO=[
 ['O presente','Troia levou o cavalo para dentro das muralhas. A cidade bebe à paz.','aproximacao-troia',true],
 ['Dentro do cavalo','No ventre de madeira, só Odisseu. Ele espera a cidade dormir.','identidade/cena-fogueiras'],
 ['A frota','"Abram o portão, e Troia queima." Agamêmnon, rei de Micenas.','historia-m1/07-alarme-de-troia']];
const CHRONICLE_ZONES={};
const FEAT_TALES={
 odisseu:{tale:'A noite é de Odisseu: sozinho na cidade, ele tem que abrir o portão por dentro.',goal:'Abrir o portão de Troia.'},
 agamemnon:{tale:'Agamêmnon quer pôr fogo em Troia com as próprias mãos.',goal:'Incendiar uma peça da cidade.'},
 aquiles:{tale:'Aquiles sabe da profecia: glória longa, vida curta. Esta é a noite dele.',goal:'Derrotar 2 tropas troianas.'},
 menelau:{tale:'Do outro lado da muralha está Helena.',goal:'Entrar na cidade pelo portão.'},
 ajax:{tale:'Ájax cobre a frota com o escudo, até o portão.',goal:'Resistir de pé a 2 ataques.'}};
const heroList=ids=>ids.map(id=>G.HEROES.find(h=>h.id===id).name).join(', ').replace(/, ([^,]*)$/,' e $1');
const avatarHTML=id=>`<span class="prep-avatar" style="background-image:url('assets/identidade/avatar-${id}.webp')" aria-hidden="true"></span>`;
// O que a missão 1 deixou, em narrativa (as ordens de mesa vêm depois, nos pop-ups da mesa).
function legacyTale(){const l=campaign?.legacy||{},t=campaign?{paladio:l.paladio!==false,desconfia:!!l.laocoonte||(l.discoveries||[]).includes('desconfia'),helen:l.helen==='ally',cornel:l.apolloPrice||0,heitor:l.heitor==='escaped'}:setup.test;return [t.paladio?'O Paládio está com os gregos: Atena está do lado deles nesta noite.':'Sem o Paládio, Atena ainda vela por Troia: a noite começa com Alarme +3, e abrir o portão custa 3 ações.',t.desconfia?'Odisseu sabe quem vai desconfiar: Sínon tem resposta para Laocoonte e Cassandra.':'Ninguém preparou Sínon para Laocoonte e Cassandra.',t.helen?'Helena é aliada: a porta do Santuário (12) está destrancada.':'',t.cornel?'Apolo viu o corniso do bosque dele cortado: Troia começa a noite de olhos abertos (Alarme +'+2*t.cornel+').':'',t.heitor?'Heitor está vivo e defende o portão.':''].filter(Boolean);}
function storyIntro(){return [...INTRO,...legacyTale().map(t=>['O que pesa nesta noite',t])].map(([t,x])=>`<article class="scene"><h2>${t}</h2><p class="encounter-text">${x}</p></article>`).join('')+(state?state.heroes.map(h=>`<article class="scene"><h2>${G.HEROES.find(d=>d.id===h.id).name}</h2><p class="encounter-text">${FEAT_TALES[h.id].tale}</p><p><b>Feito pessoal:</b> ${FEAT_TALES[h.id].goal}</p></article>`).join(''):'');}
let storyStep=0,storySeen=0,storyTimer=null,manualStep=0,pageTurn='',introPos=0;
function introPops(){const s=[];let preview=null;try{preview=freshExpedition();}catch(e){}
 const D=window.TroyDemo,film=(art,up)=>D&&art?D.film(art,up):'';
 setup.heroes.forEach((id,k)=>{const d=G.HEROES.find(h=>h.id===id),h=preview?.heroes.find(x=>x.id===id),known=h?.known||[setup.abilities?.[id]??0],hp=h?.hp??G.HEROES.stats(G.HEROES.create(id,setup.levels?.[id]??1)).maxHp;
  if(D){s.push({eyebrow:`Os heróis · ${k+1} de ${setup.heroes.length}`,body:`${D.hero(id,known.map(n=>esc(d.cards[n].name)),d.cards.length,hp,M.ICONS.food)}<h2>${d.name}</h2>`,ok:'Feito'});return;}
  s.push({eyebrow:`Os heróis · ${k+1} de ${setup.heroes.length}`,body:`${avatarHTML(id)}<h2>${d.name}</h2><ol class="prep-steps"><li><i>1</i><span>Peguem o <b>tabuleiro</b> de ${d.name}.</span></li><li><i>2</i><span>${known.length>1?'Ponham as cartas':'Ponham a carta'} <b>${esc(known.map(n=>d.cards[n].name).join(', ').replace(/, ([^,]*)$/,' e $1'))}</b> para cima. As outras ficam viradas.</span></li><li><i>3</i><span>Coloquem <b>${hp} ficha${hp===1?'':'s'} de comida</b> no tabuleiro: ${campaign?'a vida que ele trouxe da missão anterior':'é a vida dele. O dano retira fichas'}.</span></li></ol>`,ok:'Feito'});});
 [...INTRO,...legacyTale().map(t=>['O que pesa nesta noite',t])].forEach(([t,x,art,up],k,all)=>s.push({intro:true,eyebrow:`A história · ${k+1} de ${all.length}`,body:`${film(art,up)}<h2>${t}</h2><p class="prep-tale">${x}</p>`,ok:'Ok'}));
 s.push({title:true});
 setup.heroes.forEach((id,k)=>{const d=G.HEROES.find(h=>h.id===id),f=FEAT_TALES[id];
  s.push({eyebrow:`O feito de cada herói · ${k+1} de ${setup.heroes.length}`,body:`${avatarHTML(id)}<h2>${d.name}</h2><p class="prep-tale">${f.tale}</p><div class="prep-feat"><b>Feito pessoal</b>${f.goal}</div>`,ok:'Ok'});});
 // A mesa: as peças da missão 1, as peças novas (uma por vez, com a ficha), as tropas à vista e as miniaturas.
 const mesa=[{body:`${referenceMap(G.BASE,[])}<h2>Montem o tabuleiro sem N1</h2><p>A praia N1 continua fora da mesa: a frota não vem pela praia, ela já espera diante do portão.</p>`},{body:`<h2>Montem o mapa da cidade ao lado</h2><p>As doze peças de Troia e as duas dos aliados (05A e 05B), como no Paládio. O portão (10) e M1 só se ligam quando o portão abrir.</p>`}];

 {

 }
 const seen=(preview?.enemies||[]).filter(e=>preview.revealed.includes(e.zone));
 for(const g of Object.values(seen.reduce((all,e)=>{(all[e.type+e.zone]??={type:e.type,zone:e.zone,n:0}).n++;return all;},{})))mesa.push({body:`${D?.arrive(g.type,g.zone,preview?.revealed||G.BASE)||`<span class="enemy-miniature ${g.type}" aria-hidden="true"></span>`}<h2>Coloquem ${g.n}× ${G.TROOPS.types[g.type].name} em ${g.zone}</h2>`});
 mesa.push({body:`<div class="prep-minis">${avatarHTML(preview?.insider||'odisseu')}</div><h2>${esc(G.HEROES.find(h=>h.id===(preview?.insider||'odisseu')).name)} no Templo de Atena (04)</h2><p>Dentro do cavalo, na cidade. As miniaturas da frota (${heroList(setup.heroes.filter(id=>id!==(preview?.insider||'odisseu')))}) ficam em M1, diante do portão.</p>`,ok:'Iniciar missão',start:true});
 mesa.forEach((m,k)=>s.push({eyebrow:`Na mesa · ${k+1} de ${mesa.length}`,ok:'Feito',...m}));
 return s;}
function stepValid(step){const count=Math.max(3,setup.players),names=(setup.playerNames||[]).map(n=>(n||'').trim());
 if(step===0)return names.length===setup.players&&names.every(Boolean)&&new Set(names.map(n=>n.toLocaleLowerCase('pt-BR'))).size===setup.players;
 if(step===1)return setup.heroes.length===count&&['odisseu','agamemnon'].every(id=>setup.heroes.includes(id))&&new Set(setup.owners).size===setup.players;
 return setup.heroes.every(id=>Number.isInteger(setup.abilities?.[id]));}
function briefing(){document.body.classList.remove('game-active');clearTimeout(storyTimer);
 const count=Math.max(3,setup.players);if(campaign&&onboardingStep<3)onboardingStep=3;const step=Math.min(3,onboardingStep);
 if(step===3){const pops=introPops();introPos=Math.max(0,Math.min(introPos,pops.length-1));const p=pops[introPos];
  if(p.title){app.innerHTML=`<section class="onboarding prep-title"><h1 id="onboard-title" tabindex="-1">A noite do cavalo</h1><nav class="onboard-actions">${button('Avançar →','onboard-next','',false,'button')}</nav></section>`;return;}
  const resume=introPos===0&&saved&&!saved.result?`<p class="prep-resume">Há uma missão salva na rodada ${saved.round}. ${button('Continuar missão salva','continue','',false,'quiet')}</p>`:'';
  app.innerHTML=`<section class="onboarding"></section><div class="order-backdrop" role="dialog" aria-modal="true" aria-labelledby="onboard-title"><section class="order-card prep-card"><p class="order-step" id="onboard-title" tabindex="-1">${p.eyebrow}</p>${p.body}<div class="prep-row">${p.intro?button('Pular introdução','intro-skip','',false,'quiet'):''}${button(p.ok,p.start?'start':'onboard-next','',false,'button')}</div>${resume}</section></div>${confirmation==='new'?newConfirm():''}`;
  window.TroyPieceArt?.hydrate(app);return;}
 const titles=['Quem está à mesa?','Escolham os heróis','A habilidade de cada herói'];let content='';
 if(step===0)content=`<section class="team-setup prep-simple">${M.modePicker()}<label class="prep-big" for="player-count">Quantas pessoas vão jogar?</label><select id="player-count">${[1,2,3,4,5].map(n=>`<option value="${n}" ${n===setup.players?'selected':''}>${n}</option>`).join('')}</select><div class="player-names">${Array.from({length:setup.players},(_,i)=>`<input id="player-name-${i}" data-player-name="${i}" maxlength="30" value="${esc(setup.playerNames?.[i]||`Jogador ${i+1}`)}" autocomplete="off" aria-label="Nome do jogador ${i+1}">`).join('')}</div>${!campaign?`<fieldset class="discovery-pick"><legend>Teste: o que a campanha deixou</legend><label><input type="checkbox" data-test="paladio" ${setup.test.paladio?'checked':''}> O Paládio foi roubado</label><label><input type="checkbox" data-test="desconfia" ${setup.test.desconfia?'checked':''}> Odisseu sabe quem vai desconfiar</label><label><input type="checkbox" data-test="helen" ${setup.test.helen?'checked':''}> Helena é aliada</label><label><input type="checkbox" data-test="heitor" ${setup.test.heitor?'checked':''}> Heitor está vivo</label><label>Corniso cortado no bosque de Apolo <select data-test="cornel">${[0,1,2].map(n=>`<option value="${n}" ${setup.test.cornel===n?'selected':''}>${n}</option>`).join('')}</select></label></fieldset>`:''}${saved&&!saved.result?`<div class="resume-box"><p>Há uma missão salva na rodada ${saved.round}.</p>${button('Continuar missão salva','continue','',false,'button')}</div>`:''}</section>`;
 if(step===1)content=`<section class="team-setup"><p class="prep-hint">Escolham ${count} heróis. Odisseu e Agamêmnon são obrigatórios.</p><div class="hero-picker">${G.HEROES.map(h=>`<button class="hero-choice hero-${h.id} ${setup.heroes.includes(h.id)?'chosen':''}" data-command="toggle-hero" data-id="${h.id}" aria-pressed="${setup.heroes.includes(h.id)}" ${['odisseu','agamemnon'].includes(h.id)?'disabled title="Herói obrigatório"':''}><span class="hero-portrait" aria-hidden="true"></span><b>${h.name}</b><small>${h.contingent}</small></button>`).join('')}</div>${setup.players>1?`<div class="ownership">${setup.heroes.map((id,i)=>`<div><label for="owner-${id}">${G.HEROES.find(h=>h.id===id).name} · jogador</label><select id="owner-${id}" data-owner="${i}">${Array.from({length:setup.players},(_,n)=>`<option value="${n+1}" ${setup.owners[i]===n+1?'selected':''}>${esc(playerName(n+1))}</option>`).join('')}</select></div>`).join('')}</div>`:''}</section>`;
 if(step===2)content=`<section class="team-setup ability-setup">${setup.heroes.map(id=>{const h=G.HEROES.find(x=>x.id===id);return `<fieldset class="ability-pick"><legend>${avatarHTML(id)}${h.name}</legend><div>${h.cards.map((c,i)=>`<label class="${setup.abilities?.[id]===i?'chosen':''}"><input type="radio" name="ability-${id}" data-ability-hero="${id}" value="${i}" ${setup.abilities?.[id]===i?'checked':''}><b>${c.name}</b></label>`).join('')}</div></fieldset>`;}).join('')}</section>`;
 app.innerHTML=`<section class="onboarding"><div class="onboard-banner"><p class="eyebrow">Preparação · ${step+1} de 3</p><h1 id="onboard-title" tabindex="-1">${titles[step]}</h1></div><div class="onboard-content book">${content}</div><nav class="onboard-actions" aria-label="Navegar pela preparação">${step?button('← Voltar','onboard-back','',false,'quiet'):''}${button('Avançar →','onboard-next','',!stepValid(step),'button')}</nav><p class="saved-note">${storageOK?'O progresso da missão será salvo neste navegador.':'Armazenamento indisponível: mantenha esta página aberta.'}</p></section>${confirmation==='new'?newConfirm():''}`;
}
// Há uma missão salva: oferecer voltar a ela, começar outra ou seguir na preparação.
// O que a missão 1 deixou (DILEMAS.md), mostrado sem números.
function newConfirm(){const round=saved&&!saved.result?saved.round:null;return `<div class="arrival-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="new-title"><section class="arrival-card chronicle-card"><p class="eyebrow">Missão salva</p><h2 id="new-title">Há uma expedição em andamento</h2><p>${round?`A missão salva está na rodada ${round}. `:''}Começar uma nova missão apaga o progresso salvo neste navegador.</p><div class="confirm-choices">${round?button('Voltar à missão salva','continue','',false,'button'):''}${button('Começar uma nova missão','new-confirm','',false,'quiet danger-quiet')}${button('Voltar à preparação','cancel','',false,'quiet')}</div></section></div>`;}
function targets(action,h){
  const seen=state.enemies.filter(e=>known(e.zone));
  const stuck=!G.canMove(h);
  if(action==='move')return G.links(state,h.zone).filter(z=>!(h.inside&&!G.isCity(z))).map(z=>[z,G.ZONES[z].name]);
  if(action==='attack')return seen.filter(e=>G.distance(h.zone,e.zone)<=G.HEROES.stats(h).range).map(e=>[e.id,`${G.TROOPS.label(e)} · ${e.hp}♥ · ATQ ${e.attack??2} · ARM ${e.armor??0}`]);
  if(action==='rescue')return state.heroes.filter(a=>a.hp===0&&a.zone===h.zone).map(a=>[a.id,G.HEROES.find(d=>d.id===a.id).name]);
  if(action.startsWith('card:')){
    const c=G.HEROES.find(d=>d.id===h.id).cards[Number(action.slice(5))];
    if(c.type==='multiRanged'){
      const groups=Object.values(seen.filter(e=>G.distance(h.zone,e.zone)<=1).reduce((all,e)=>{(all[e.zone]??=[]).push(e);return all;},{}));
      return groups.flatMap(group=>group.length===1?[[group[0].id,`${G.ZONES[group[0].zone].name} · ${G.TROOPS.label(group[0])}`]]:group.flatMap((enemy,i)=>group.slice(i+1).map(other=>[enemy.id+','+other.id,`${G.ZONES[enemy.zone].name} · ${G.TROOPS.label(enemy)} + ${G.TROOPS.label(other)}`])));
    }
    if(c.type==='intimidate')return seen.filter(e=>e.zone===h.zone).map(e=>[e.id,`${G.TROOPS.label(e)} · recuar e perder o próximo ataque`]);
    if(['attack','ranged','charge','precision'].includes(c.type))return seen.filter(e=>c.type==='charge'?G.distance(h.zone,e.zone)===1:G.distance(h.zone,e.zone)<=(['ranged','precision'].includes(c.type)?1:0)).map(e=>[e.id,`${G.TROOPS.label(e)} · ${G.ZONES[e.zone].name} · ${e.hp}♥`]);
    if(c.type==='refresh')return state.heroes.filter(a=>a.id!==h.id&&a.zone===h.zone&&a.hp>0&&a.used.length).map(a=>[a.id,G.HEROES.find(d=>d.id===a.id).name]);
    if(c.type==='healAlly')return state.heroes.filter(a=>a.id!==h.id&&a.zone===h.zone&&a.hp<G.HEROES.stats(a).maxHp).map(a=>[a.id,G.HEROES.find(d=>d.id===a.id).name]);
    if(c.type==='grantAction')return state.heroes.filter(a=>a.id!==h.id&&a.hp>0&&a.zone===h.zone).map(a=>[a.id,G.HEROES.find(d=>d.id===a.id).name]);
    if(c.type==='guide')return state.heroes.filter(a=>a.id!==h.id&&a.hp>0&&a.zone===h.zone&&G.canMove(a)).flatMap(a=>state.revealed.filter(z=>z!==h.zone&&G.knownDistance(state,h.zone,z)<=(a.cargo?G.CARRY_MOVES-a.moves:c.value)).map(z=>[a.id+':'+z,G.HEROES.find(d=>d.id===a.id).name+' → '+G.ZONES[z].name]));
    if(c.type==='sprint')return state.revealed.filter(z=>z!==h.zone&&G.knownDistance(state,h.zone,z)<=(h.cargo?G.CARRY_MOVES-h.moves:2)).map(z=>[z,G.ZONES[z].name]);
  }return null;
}
function recentEvents(){return `<div class="event-log"><b>Últimos acontecimentos</b>${state.log.slice(0,4).map(msg=>`<p>${esc(msg)}</p>`).join('')}</div>`;}
const M=window.TroyMesa;
let popZone=null,focusEnemy=null,pingZone=null,pingTimer=null;
function ping(zone){pingZone=zone;clearTimeout(pingTimer);pingTimer=setTimeout(()=>{pingZone=null;app.querySelectorAll('.ping').forEach(el=>el.classList.remove('ping'));},1900);}
// O pedido da crônica aparece no mapa, nas peças onde ele se resolve.
const CHRONICLE_MARKS={lua:{label:'Fora da vista das torres',zones:()=>G.BASE.filter(z=>G.watchedZone(state,z))}};
function chronicleMark(id){const c=state.chronicle;if(!c||c.status!=='open'||c.favored)return '';const mark=CHRONICLE_MARKS[c.id];return mark&&mark.zones().includes(id)?`<small class="chronicle-chip" title="${esc(G.CHRONICLE[c.round].demand||'')}">${mark.label}</small>`:'';}
// Seta de quem age agora na fase de Troia: de onde sai e para onde vai.
function troyArrow(regions){const st=responseQueue[responseIndex];if(!st||!st.from||!st.to||st.from===st.to||!regions[st.from]||!regions[st.to])return '';const a=regions[st.from],b=regions[st.to];return `<defs><marker id="troy-head" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10z" fill="#e2593b"/></marker></defs><line class="troy-arrow" x1="${a.x}" y1="${a.y}" x2="${a.x+(b.x-a.x)*.82}" y2="${a.y+(b.y-a.y)*.82}" marker-end="url(#troy-head)"/>`;}
// Conferir a mesa: mostra as miniaturas por alguns segundos, para quem se perdeu.
let showTable=false,showTableTimer=null;
// O mapa da cidade, ao lado da mesa: a vista segue o herói escolhido (quem está na cidade vê a cidade), e o botão troca.
let viewOverride=null;
const CITY_POS={'02':[17,16],'01':[45,14],'03':[80,15],'04':[18,36],'05':[49,37],'06':[81,36],'07':[19,58],'05A':[41,59],'05B':[59,59],'08':[83,57],'09':[17,80],'10':[38,78],'11':[65,79],'12':[85,79]};
function cityView(){if(!state)return false;if(viewOverride!==null)return viewOverride;const h=state.heroes.find(x=>x.id===selected);return !!h&&G.isCity(h.zone);}
function cityMap(byZone){const h=state.heroes.find(x=>x.id===selected),reach=new Set(h&&G.isCity(h.zone)&&h.ap?G.links(state,h.zone).filter(G.isCity):[]);
  const zones=Object.entries(CITY_POS).map(([id,[x,y]])=>{const foes=state.enemies.filter(e=>e.zone===id),allies=state.heroes.filter(a=>a.zone===id),options=byZone[id]||[];
    return `<button class="city-zone ${h&&id===h.zone?'here':''} ${reach.has(id)?'reach':''} ${options.some(o=>!o.disabled&&o.kind==='interact')?'actionable':''} ${popZone===id?'open':''}" style="left:${x}%;top:${y}%" data-command="zone" data-zone="${id}" data-zone-anchor="${id}" aria-label="${esc(G.ZONES[id].name)}${foes.length?', '+foes.length+' troiano(s)':''}"><span class="zid">${id}</span><span class="units">${allies.map(a=>`<span class="mesa-avatar hero-${a.id}" title="${esc(G.HEROES.find(d=>d.id===a.id).name)} · ${a.hp} de vida" aria-hidden="true"></span>`).join('')}${foes.map(e=>`<span class="foe-unit" title="${esc(G.TROOPS.label(e))} · ${e.hp} de vida"><span class="enemy-miniature ${e.type}" aria-hidden="true"></span><b>${e.hp}</b></span>`).join('')}</span>${state.burned?.includes(id)?'<small class="story-chip fire-chip">Em chamas</small>':''}${id===G.GATE?`<small class="story-chip">${state.gateOpen?'Portão aberto':'Portão'}</small>`:''}${id===G.POSTERN&&state.helen?`<small class="story-chip">${state.posternOpen?'Porta aberta':'Porta de Helena'}</small>`:''}</button>`;}).join('');
  return `<div class="city-scroll"><div class="city"><img src="assets/mapa-cidade-noite.webp" alt="Mapa da cidade de Troia">${zones}</div></div>`;}
function mesaMap(byZone){
  const pending=pendingPieces(),onTable=zone=>known(zone)&&!pending.has(zone);
  const regions=missionRegions(),h=state.heroes.find(x=>x.id===selected),edges=[];
  const frontier=id=>!onTable(id)&&(G.ZONES[id].links.some(onTable)||(byZone[id]||[]).length>0);
  for(const [id,z] of Object.entries(G.ZONES))for(const next of z.links)if(id<next&&onTable(id)&&onTable(next)&&regions[id]&&regions[next]){const a=regions[id],b=regions[next];edges.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`);}
  const zoneCls={},shapes=Object.entries(regions).filter(([id])=>onTable(id)||frontier(id)).map(([id,r])=>{const options=byZone[id]||[],cls=[id===h.zone?'current':'',options.some(o=>!o.disabled&&o.kind!=='god')?'actionable':'',options.some(o=>!o.disabled&&o.kind!=='god'&&o.target!=null&&String(o.target).split(',').some(t=>state.enemies.some(e=>e.id===t)))?'hostile':'',popZone===id?'open':'',pingZone===id?'ping':'',focusEnemy&&state.enemies.find(e=>e.id===focusEnemy)?.zone===id?'focus':'',onTable(id)?'':'unknown'].join(' ');zoneCls[id]=cls;return `<polygon class="zone-shape ${cls}" points="${r.polygon}" data-zone-shape="${id}"/>`;}).join('');
  const counters=Object.entries(regions).map(([id,r])=>{
    if(!onTable(id)){if(!frontier(id))return '';return `<button class="board-counters zone-anchor unknown-zone ${zoneCls[id]}" data-command="zone" data-zone="${id}" data-zone-anchor="${id}" style="left:${r.x}%;top:${r.y}%" aria-label="Território desconhecido"><span class="unknown-mark" aria-hidden="true">?</span></button>`;}
    const allies=state.heroes.filter(a=>a.zone===id),enemies=state.enemies.filter(e=>e.zone===id),options=byZone[id]||[];
    // Encontros da missão também têm ficha na mesa: o santuário de Criseida (C1) e o bosque dos pastores (B5).
    const token=false,tower=G.TOWERS[id]&&state.enemies.some(e=>e.zone===id&&e.hold&&e.type==='arqueiro'),watched=!tower&&G.watchedZone(state,id),sentry=state.enemies.some(e=>e.zone===id&&e.sentry);
    const chips=[id==='M1'?`<small class="story-chip">${state.gateOpen?'Portão aberto':'Portão fechado'}</small>`:'',id==='M2'&&state.posternOpen?'<small class="story-chip">Porta de Helena</small>':'',tower?'<small class="story-chip">Torre vigiando</small>':'',sentry?'<small class="story-chip watch-chip">Sentinela</small>':'',watched?'<small class="story-chip watch-chip" title="Uma torre vê quem passar aqui">Vista</small>':'',chronicleMark(id)].join('');
    return `<button class="board-counters zone-anchor ${zoneCls[id]}" data-command="zone" data-zone="${id}" data-zone-anchor="${id}" style="left:${r.x}%;top:${r.y}%" aria-label="${G.ZONES[id].name}${options.length?`, ${options.length} opções`:''}">${chips?`<span class="zone-chips">${chips}</span>`:''}<span class="zone-beacon" aria-hidden="true"></span><span class="territory-tokens">${allies.map(a=>`<span class="unit-token greek-unit mesa-avatar hero-${a.id} ${a.id===selected?'selected':''} ${a.hp===0?'down':''}" data-hero="${a.id}" title="${G.HEROES.find(d=>d.id===a.id).name} · ${a.hp} de vida"><b>${a.hp}</b></span>`).join('')}${enemies.map(e=>`<span class="unit-token troop-art enemy-miniature ${e.type} ${G.TROOPS.types[e.type]?.hero?'trojan-hero-unit':'trojan-unit'} ${focusEnemy===e.id?'focused':''}" title="${G.TROOPS.label(e)} · ${e.hp} de vida"><span aria-hidden="true"></span><b>${e.hp}</b></span>`).join('')}</span>${state.guards[id]?`<small>🛡 ${state.guards[id]}</small>`:''}</button>`;
  }).join('');
  return `<div class="natural-map mesa-natural camera-map" style="${camera?`transform:translate(${camera.tx}px,${camera.ty}px) scale(${camera.k});--zoom:${camera.k}`:''}">${landscape(state.revealed.filter(onTable),'map','Território: '+state.revealed.length+' peças reveladas')}<svg class="territory-overlay route-overlay" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><g class="territory-routes">${edges.join('')}</g></svg><svg class="zone-layer" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${shapes}</svg>${counters}</div>`;
}
function missionHTML(){
  const camp=known('A1');
  const objective=nightOrder();
  const optional=[null,

    state.chronicle?.status==='open'?{label:'Crônica: '+G.CHRONICLE[state.chronicle.round].title,current:true}:null].filter(Boolean);
  const foes=state.enemies.filter(e=>known(e.zone)).length;
  return M.missionBlock({number:7,title:'A noite do cavalo',phase:state.result?'':trojanPhase?'Fase de Troia':'Fase dos heróis · rodada '+state.round,objective,open:missionOpen,featsOpen,feats:featList(),troyOpen,resourcesExtra:state.result?'':godsMenu(),
    steps:[{label:state.gateOpen?'Portão aberto':`Abrir o portão por dentro ${state.gateProgress}/${G.gateCost(state)}`,done:state.gateOpen,current:!state.gateOpen},{label:`Incendiar Troia ${state.burned.length}/${G.FIRES}`,done:state.burned.length>=G.FIRES,current:state.gateOpen||state.posternOpen},...optional].filter(Boolean),
    alarm:{value:state.alarm,max:G.alarmMax(state),next:(()=>{const n=G.nextAlarm(state);return n.at>state.alarm&&n.at<G.alarmMax(state)?'próximo em '+n.at:n.at===G.alarmMax(state)&&state.alarm<n.at?'em peso no '+n.at:'';})()},resourcesOpen,
    resources:[{label:'Favor dos deuses',value:`${state.favor}<small>/${G.FAVOR_MAX}</small>`},{label:'Rodada',value:`${state.round}`},{label:'Armazém (comida)',value:state.campFood}]});
}
// O epílogo da campanha: abre quando a noite é vencida, um slide por vez, com o que a campanha deixou.
let epiStep=0,epiOpen=null;
const EPI_KEY='ilia-epilogo-visto';
function epiSeen(){try{return localStorage.getItem(EPI_KEY)==='1';}catch(e){return false;}}
function epilogueSlides(){
  const l=campaign?.legacy||{},alive=state.heroes.filter(h=>h.hp>0).map(h=>h.id),name=id=>G.HEROES.find(d=>d.id===id)?.name||id;
  const fallen=[...new Set([...(campaign?.fallen||[]),...state.heroes.filter(h=>!h.hp).map(h=>h.id)])];
  const glory=[...new Set([...(campaign?.glory||[]),...state.glory])];
  const hectorDead=state.heitorDead||campaign?.commanders?.heitor==='dead';
  const av=id=>`<span class="prep-avatar" style="background-image:url('assets/identidade/avatar-${id}.webp')" aria-hidden="true"></span>`;
  const art=n=>`<img class="scene-art" src="assets/identidade/${n}.webp" alt="" width="1100" height="619">`;
  const s=[];
  s.push({art:'cena-fogueiras',eyebrow:'A queda de Troia',title:'A noite em que Troia caiu',text:(state.gateOpen?`${insiderName()} abriu o grande portão por dentro, e a frota entrou na cidade adormecida.`:'Pela porta pequena que Helena deixou destrancada, a frota entrou na cidade adormecida.')+' Troia, que resistiu dez anos às lanças, caiu numa noite, por causa de um cavalo de madeira.'});
  s.push({eyebrow:'A queda de Troia',title:'Príamo',text:'O velho rei corre para o altar de Zeus, no pátio do palácio, e é ali que morre. Hécuba e as troianas são levadas para os navios. Do alto da muralha, Cassandra vê acontecer tudo o que ela disse que aconteceria.'});
  if(hectorDead)s.push({eyebrow:'A queda de Troia',title:'Andrômaca',text:'A viúva de Heitor sobe à muralha uma última vez com o filho nos braços. Heitor não está mais lá para defendê-los: '+(state.heitorDead?'caiu nesta noite, na soleira da própria cidade.':'caiu diante das muralhas, e o corpo dele voltou para casa na trégua.')});
  else s.push({eyebrow:'A queda de Troia',title:'Heitor',text:'Heitor, que escapou de Aquiles diante das muralhas, luta pela cidade até a aurora. Troia cai mesmo assim. Ninguém sabe dizer onde ele foi visto pela última vez.'});
  s.push({eyebrow:'A queda de Troia',title:'Helena',visual:alive.includes('menelau')?av('menelau'):'',text:(alive.includes('menelau')?'Menelau encontra Helena na casa de Deífobo. Ergue a espada para matá-la, olha para ela e deixa a espada cair. Ela volta com ele para Esparta.':'Helena é levada para os navios. Menelau não está entre os que entraram na cidade.')+(l.helen==='ally'||state.helen?' Na noite do Paládio, ela guardou o segredo de Odisseu.':'')});
  if(state.heroes.some(h=>h.id==='aquiles')||fallen.includes('aquiles')){const a=state.heroes.find(h=>h.id==='aquiles');s.push({eyebrow:'O destino de Aquiles',title:'Aquiles',visual:av('aquiles'),text:a?.slain?'Aquiles escolheu a glória longa e a vida curta. No meio do fogo, a flecha de Páris, guiada por Apolo, o encontrou no calcanhar. Caiu dentro da cidade que veio derrubar, e não viu Troia terminar de queimar.':a&&a.hp>0?'Aquiles escolheu a glória longa e a vida curta. Na aurora, entre as ruínas ainda em brasa, '+(state.enemies.some(e=>e.type==='paris')||state.paris?'Páris solta a última flecha da guerra, e Apolo a guia':'uma flecha sem dono, guiada por Apolo, corta a fumaça')+' até o calcanhar dele. O maior dos gregos morre no dia em que Troia cai.':'Aquiles escolheu a glória longa e a vida curta, como a mãe dele sabia que ele escolheria. Não viu Troia queimar.'});}
  if(fallen.length)s.push({eyebrow:'Os que não voltam',title:fallen.length>1?'Os que ficaram na Tróade':'Quem ficou na Tróade',visual:`<div class="prep-minis">${fallen.map(av).join('')}</div>`,text:fallen.map(name).join(', ').replace(/, ([^,]*)$/,' e $1')+(fallen.length>1?' caíram na guerra e não vão ver a volta para casa. Os nomes deles ficam nas canções.':' caiu na guerra e não vai ver a volta para casa. O nome dele fica nas canções.')});
  const gname=id=>({patroclo:'a morte de Pátroclo diante de Heitor','menelau-paris':'o duelo de Menelau com Páris'})[id]||PERSONAL_NAME(id);
  const PERSONAL_NAME=id=>G.PERSONAL[id]?name(id)+' ('+G.PERSONAL[id].name.charAt(0).toLowerCase()+G.PERSONAL[id].name.slice(1)+')':name(id);
  if(glory.length)s.push({eyebrow:'A Glória',title:'O que os aedos vão cantar',visual:`<div class="prep-minis">${glory.filter(id=>G.HEROES.some(d=>d.id===id)).map(av).join('')}</div>`,text:'Os feitos desta campanha: '+glory.map(gname).join(', ').replace(/, ([^,]*)$/,' e $1')+'.'});
  const home={odisseu:'Odisseu parte por último. A volta para Ítaca vai durar dez anos.',agamemnon:'Agamêmnon leva Cassandra para Micenas, onde Clitemnestra o espera.',menelau:'Menelau e Helena voltam a Esparta pelo Egito.',ajax:'Ájax volta a Salamina com o escudo de sete couros.',aquiles:'Aquiles fica na Tróade, como a profecia disse.'};
  const back=alive.map(id=>home[id]).filter(Boolean);
  if(back.length)s.push({eyebrow:'A volta para casa',title:'Os navios partem',visual:`<div class="prep-minis">${alive.map(av).join('')}</div>`,text:back.join(' ')});
  s.push({eyebrow:'Fim da campanha',title:'Ilia',text:'Do Desembarque à noite do cavalo, a guerra de Troia foi de vocês. '+(campaign?'A campanha está salva neste navegador.':'Esta foi uma partida de teste: joguem a campanha inteira para ver o epílogo dela.'),end:true});
  return s;}
function epilogueHTML(){
  const open=epiOpen??!epiSeen();if(state?.result!=='victory'||!open||busy(true)||findAlert||storyAlert||featAlert.length||state.encounter)return '';
  const slides=epilogueSlides(),k=Math.min(epiStep,slides.length-1),p=slides[k];
  return `<div class="order-backdrop epi-backdrop" role="dialog" aria-modal="true" aria-labelledby="epi-title"><section class="order-card prep-card epi-card">${p.art?`<img class="scene-art" src="assets/identidade/${p.art}.webp" alt="" width="1100" height="619">`:''}<p class="order-step">${esc(p.eyebrow)} · ${k+1} de ${slides.length}</p>${p.visual||''}<h2 id="epi-title">${esc(p.title)}</h2><p class="prep-tale">${esc(p.text)}</p><div class="prep-row">${k?button('Voltar','epi-back','',false,'quiet'):''}${p.end?`${button('Fechar','epi-close','',false,'quiet')}<a class="button" href="campanha.html">Ver a campanha</a>`:button('Continuar','epi-next','',false,'button')}</div></section></div>`;}
function resultHTML(){if(!state.result||(state.result==='victory'&&(epiOpen??!epiSeen())))return '';const win=state.result==='victory',glory=[...new Set([...(campaign?.glory||[]),...state.glory])],name=id=>({patroclo:'Pátroclo','menelau-paris':'Menelau, contra Páris'})[id]||G.HEROES.find(d=>d.id===id)?.name||id,aquiles=state.heroes.find(h=>h.id==='aquiles');return `<section class="result mesa-result ${state.result}" role="status"><h2>${win?'Troia caiu.':'Troia resistiu a esta noite.'}</h2><p>${esc(state.reason)}</p><div class="actions-row">${win?'':'<button class="button" type="button" data-command="restart">Recomeçar a missão</button>'}${win?button('Rever o epílogo','epi-review','',false,'button'):''}<a class="button quiet" href="campanha.html">Ver a campanha</a></div></section>`;}
function troyHTML(){
  const step=G.nextAlarm(state),next=state.result?'':step.at===15?(state.paris?'No Alarme 15, Páris desce da torre de vigia.':'No Alarme 15, lanceiros descem da torre de vigia.'):step.at===18?(state.gateOpen||state.posternOpen?'No Alarme 18, a cidade corre para o portão.':'No Alarme 18, Troia acorda: a noite está perdida.'):step.entries.length?`No Alarme ${step.at}, chegam reforços: ${Object.values(step.entries.reduce((all,[zone,type])=>{const key=type+zone;(all[key]??={zone,type,n:0}).n++;return all;},{})).map(g=>(g.n>1?g.n+'× ':'')+G.TROOPS.types[g.type].short+' em '+g.zone).join(', ')}.`:'';
  const seen={...state,enemies:state.enemies.filter(e=>known(e.zone))};
  return `<aside class="mesa-troy" aria-label="Tropas de Troia"><button class="troy-close" data-command="close-troy" aria-label="Fechar o painel de Troia">${M.ICONS.close}</button><h2>Troia</h2><p class="troy-sub">${state.result?'A missão terminou.':'O que cada tropa à vista fará na próxima resposta'}</p>${M.enemyPanel(G,seen,focusEnemy)}${state.result?'':alarmTrack()}${next?`<p class="troy-next">${next}</p>`:''}${recentEvents()}${button('Abandonar missão','setup','',false,'quiet troy-exit')}</aside>`;
}
function godOptions(byZone){
  if(state.result||state.foodSetup)return;
  const used=state.invokedRound===state.round,h=state.heroes.find(x=>x.id===selected);
  const add=(zone,god,target,title,extra={})=>{const g=G.GODS[god],poor=state.favor<g.cost;(byZone[zone]??=[]).push({action:'god:'+god,target,kind:'god',title,detail:g.cost+' de Favor · '+g.text,disabled:used||poor,reason:used?'Os deuses já foram invocados nesta rodada.':'Exige '+g.cost+' de Favor (vocês têm '+state.favor+').',...extra});};
  for(const zone of state.revealed){const tk=state.tokens[zone];if(tk&&!tk.resolved&&!tk.peeked)add(zone,'atena',zone,'Atena · revelar o que há aqui');}
  // O raio de Zeus: em cada peça da cidade que ainda pode queimar (o palácio fica para os gregos).
  if((state.gateOpen||state.posternOpen)&&state.burned.length<G.FIRES-1)for(const zone of G.CITY)if(zone!==G.PALACE&&!state.burned.includes(zone))add(zone,'zeus',zone,'Zeus · o raio incendeia esta peça');
}
function godsMenu(){
  const used=state.invokedRound===state.round,open=state.chronicle?.status==='open'&&!state.chronicle.favored;
  const row=(god,extraBlock='')=>{const g=G.GODS[god],block=used?'Os deuses já foram invocados nesta rodada.':state.favor<g.cost?`Exige ${g.cost} de Favor (vocês têm ${state.favor}).`:extraBlock;return `<button class="pop-option god" data-command="do" data-action="god:${god}" ${block?'disabled':''}>${M.ICONS.laurel}<span><b>${esc(g.name)} · ${esc(g.title)}</b><small>${esc(block||g.cost+' de Favor · '+g.text)}</small></span></button>`;};
  return `<div class="gods-menu" role="menu"><p class="pop-label">Favor ${state.favor}/${G.FAVOR_MAX} · uma invocação por rodada, sem gastar ação</p><div class="pop-group">${row('atena',state.paladio?'':'Sem o Paládio, Atena ainda está com Troia.')}${row('poseidon',(()=>{const h=state.heroes.find(x=>x.id===selected&&!x.atSea&&x.hp>0);return !h?'Escolham antes um herói de pé.':!h.inside&&!state.gateOpen&&!state.posternOpen?'A frota só entra quando a cidade abrir.':'';})())}${row('zeus',!(state.gateOpen||state.posternOpen)?'O raio só cai com a cidade aberta.':state.burned.length>=G.FIRES-1?'Só falta o palácio: ele queima pela mão dos gregos.':'Toquem na peça da cidade onde o raio deve cair.')}</div></div>`;
}
function render(){window.TroyPieceArt?.hydrate&&setTimeout(()=>TroyPieceArt.hydrate(app));if(trojanPhase&&state&&!busy()&&!(state.chronicle?.round===state.round&&chronicleSeen<state.round))trojanPhase=false;renderMesa();featSound();}
function renderMesa(){
  if(!state){document.body.classList.remove('mesa-mode');briefing();return;}document.body.classList.add('game-active','mesa-mode');
  const showRoutes=document.getElementById('show-routes')?.checked||false,h=state.heroes.find(x=>x.id===selected),byZone=M.zoneOptions(G,state,h,targets);godOptions(byZone);
  // Passar pelo portão (ou pela porta de Helena) leva a outro mapa: a opção aparece no menu da peça onde o herói está.
  if(h){const city=G.isCity(h.zone);for(const z of Object.keys(byZone))if(G.isCity(z)!==city&&z!==h.zone){const moves=byZone[z].filter(o=>o.kind==='move');if(!moves.length)continue;byZone[z]=byZone[z].filter(o=>o.kind!=='move');(byZone[h.zone]??=[]).push(...moves.map(o=>({...o,title:city?'Sair da cidade para '+G.ZONES[z].name:'Entrar em Troia: '+G.ZONES[z].name})));}}
  const actionsLeft=state.heroes.reduce((n,a)=>n+(a.hp>0?a.ap:0),0);
  const badges=a=>{const p=state.personal[a.id],def=G.PERSONAL[a.id];return `<small class="feat-line ${p.done?'done':''}" title="${esc(def.text)} Recompensa: ${esc(def.reward)}">${p.done?'✓ ':''}${esc(def.name)}${p.done||def.goal===1?'':` ${p.progress}/${def.goal}`}${a.inside?' · na cidade':a.atSea?' · no mar':''}</small>`;};
  app.innerHTML=`${lifeHTML()}${moveHTML()}${removalHTML()}${arrivalHTML()}${deathHTML()}${foodSetupHTML()}${exitConfirmHTML()}${responseHTML()}${storyOpen?`<div class="arrival-backdrop" role="dialog" aria-modal="true" aria-label="A história e as regras"><section class="arrival-card chronicle-card story-review"><p class="eyebrow">A história até aqui</p><div class="onboard-story">${storyIntro()}</div>${button('Voltar ao mapa','close-story','',false,'button')}</section></div>`:''}${revealHTML()}${findHTML()}${storyHTML()}${featHTML()}${encounterHTML()}${chronicleHTML()}${commandHTML()}${state?epilogueHTML():''}<div class="mesa"><section class="mesa-board">${missionHTML()}<div class="mesa-map-wrap ${cityView()?'city-view':''}">${cityView()?cityMap(byZone):mesaMap(byZone)}<button class="view-chip" data-command="toggle-view">${cityView()?'Ver a planície':'Ver a cidade'}</button><label class="route-chip"><input type="checkbox" id="show-routes"> Mostrar acessos</label><div class="camera-controls" aria-label="Câmera do mapa"><button data-command="zoom-out" aria-label="Afastar">−</button><button data-command="zoom-in" aria-label="Aproximar">+</button><button data-command="camera-all" aria-pressed="${cameraMode==='all'}">${cameraMode==='all'?'Seguir herói':'Ver tudo'}</button></div></div>${resultHTML()}</section>${troyHTML()}<footer class="mesa-heroes"><div class="hero-row" aria-label="Heróis">${M.heroStrip(G,state,selected,owner=>state.players>1?playerName(owner,state):'',badges)}</div><div class="mesa-end">${confirmation==='end'?`<div class="end-confirm" role="alertdialog"><p>Ainda há ${actionsLeft} ${actionsLeft===1?'ação disponível':'ações disponíveis'}. Encerrar descarta essas ações.</p>${button('Encerrar mesmo assim','end-confirm','',false,'button')}${button('Continuar jogando','cancel','',false,'quiet')}</div>`:''}${!state.result?`<button class="hourglass" data-command="end" aria-label="Encerrar rodada: Troia responde" title="Encerrar rodada">${M.ICONS.hourglass}</button>`:''}</div></footer></div>${popZone?M.popoverHTML(G,state,h,popZone,byZone[popZone]||[],{hidden:!known(popZone)}):''}${confirmation==='new'?newConfirm():''}`;
  document.getElementById('show-routes').checked=showRoutes;
  updateCamera();ambience();
  app.querySelector('.camera-map')?.addEventListener('transitionend',()=>M.placePopover(app));
  M.placePopover(app);
}
// Câmera: enquadra o herói selecionado e as peças ao redor (ou todo o território conhecido),
// deixando a faixa do bloco da missão livre no alto.
function cameraZones(){
  const regions=missionRegions(),visible=id=>regions[id]&&(known(id)||G.ZONES[id].links.some(known));
  if(cameraMode==='all')return Object.keys(regions).filter(visible);
  const enemy=focusEnemy&&state.enemies.find(e=>e.id===focusEnemy),center=enemy?enemy.zone:state.heroes.find(h=>h.id===selected).zone;
  return [center,...G.ZONES[center].links].filter(visible);
}
function updateCamera(){
  const wrap=app.querySelector('.mesa-map-wrap'),map=app.querySelector('.camera-map');if(!wrap||!map)return;
  if(cameraManual&&camera){applyCamera(map);return;}
  const W=wrap.clientWidth,H=wrap.clientHeight,top=12,bottom=56,availH=Math.max(120,H-top-bottom);
  const Wm=W,Hm=W/1.5,xs=[],ys=[];
  for(const id of cameraZones())for(const pair of window.TroyTerritory[id].polygon.split(' ')){const [x,y]=pair.split(',').map(Number);xs.push(x/100*Wm);ys.push(y/100*Hm);}
  if(!xs.length)return;
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),bw=Math.max(40,x1-x0),bh=Math.max(40,y1-y0);
  const k=Math.max(.9,Math.min(3.2,Math.min(W*.9/bw,availH*.9/bh)*zoomBias));
  const tx=W/2-k*(x0+x1)/2,ty=top+availH/2-k*(y0+y1)/2;
  camera={k,tx,ty};applyCamera(map);
}
function applyCamera(map=app.querySelector('.camera-map')){if(!map||!camera)return;map.style.transform=`translate(${camera.tx}px,${camera.ty}px) scale(${camera.k})`;map.style.setProperty('--zoom',camera.k);}
function zoomAt(px,py,factor){if(!camera)return;const k=Math.max(.6,Math.min(4,camera.k*factor)),f=k/camera.k;camera={k,tx:px-(px-camera.tx)*f,ty:py-(py-camera.ty)*f};cameraManual=true;popZone=null;app.querySelector('.mesa-pop')?.remove();applyCamera();}
function refocus(){cameraManual=false;zoomBias=1;}
function perform(action,target){const beforeCue=cueSnapshot(),beforeStory={gateOpen:state.gateOpen,posternOpen:state.posternOpen},actor=state.heroes.find(h=>h.id===selected),card=action.startsWith('card:')?G.HEROES.find(h=>h.id===selected).cards[Number(action.slice(5))]:null,before=state.enemies,beforeHeroes=state.heroes,god=action.startsWith('god:')?action.slice(4):null,result=god?G.invoke(state,god,target,selected):G.act(state,selected,action,target);if(!result.ok){notice(result.error);return;}state=result.state;detectReveals();detectStory(beforeStory);detectArrivals(before,state.enemies,'O movimento grego atraiu reforços');detectRemovals(before,state.enemies);detectMoves(before,state.enemies);detectFallen(beforeHeroes,state.heroes);if(god)window.TroyAudio?.cue?.('deus-'+god);else if(action==='interact'&&['pickup','deliver','cut'].includes(target))window.TroyAudio?.cue?.('caixa');else window.TroyAudio?.action(action,actor?.id,card);soundCues(beforeCue);refocus();pending=null;confirmation=null;persist();render();const life=lifeOrders(beforeHeroes,state.heroes);if(state.result){notice(state.reason);window.scrollTo({top:0,behavior:'smooth'});}else if(life){detectLife(beforeHeroes,state.heroes);render();}}
function endRound(){trojanPhase=true;const beforeCue=cueSnapshot(),beforeState=JSON.parse(JSON.stringify(state)),before=state.enemies,beforeHeroes=state.heroes;state=G.trojanTurn(state);if(beforeState.heroes.some(h=>h.atSea)&&!state.heroes.some(h=>h.atSea))storyAlert={eyebrow:'Na mesa',title:'A frota desembarca',text:'A tocha de Sínon brilha na muralha. Os navios encostam na praia sem um grito.',order:'Coloquem as miniaturas de '+heroList(state.heroes.filter(h=>!h.inside).map(h=>h.id))+' em N1. A partir desta rodada, elas agem.'};prepareTrojanResponse(beforeState,state);if(state.lastFind)findAlert=state.lastFind;detectReveals();detectArrivals(before,state.enemies,state.escalation||'Reforços chegaram ao campo');detectRemovals(before,state.enemies);claimTroyPieces();detectFallen(beforeHeroes,state.heroes);if(responseQueue.length)window.TroyAudio?.trojan(responseQueue[0]);soundCues(beforeCue);refocus();refocus();pending=null;confirmation=null;persist();render();notice(state.result?state.reason:['Troia respondeu. Rodada '+state.round+' iniciada.',lifeOrders(beforeHeroes,state.heroes)].filter(Boolean).join(' '));if(state.result)window.scrollTo({top:0,behavior:'smooth'});}
function chooseEncounter(choice){const beforeCue=cueSnapshot(),beforeHeroes=state.heroes,before=state.enemies,result=G.choose(state,choice);if(!result.ok){notice(result.error);return;}state=result.state;learnStory();if(state.lastFind)findAlert=state.lastFind;detectReveals();detectArrivals(before,state.enemies,'Troia reforçou');detectRemovals(before,state.enemies);detectMoves(before,state.enemies);soundCues(beforeCue);persist();render();const life=lifeOrders(beforeHeroes,state.heroes);if(life){detectLife(beforeHeroes,state.heroes);render();}}
function learnStory(){const l=state.lastLearn;if(!l)return;const d=G.HEROES.find(h=>h.id===l.hero);
  if(l.kind==='ability'){const c=d.cards[l.card];storyAlert={eyebrow:'Habilidade aprendida',title:d.name+' aprendeu '+c.name,text:'O que a habilidade faz está escrito na carta.',order:'Virem para cima a carta "'+c.name+'" no tabuleiro de '+d.name+'. A partir de agora ela aparece nas ações do herói.'};}
  else{storyAlert={eyebrow:'Evolução conquistada',title:d.name+' chega ao nível N'+l.level,text:'A experiência do mirante endurece '+d.name+' e os seus homens. O que muda está escrito na carta.',order:'Virem para cima a carta de evolução N'+l.level+' no tabuleiro de '+d.name+'. Os novos valores já valem nesta rodada.'};}}
function cueSnapshot(){return {prev:state,gateOpen:state.gateOpen,reveal:revealAlert.length,arrival:troopArrival,death:deathAlert,feat:featAlert.length,find:findAlert,story:storyAlert,encounter:state.encounter,round:state.round};}
// Toca o som do momento mais marcante que acabou de acontecer.
let featCued=false,trojanPhase=false,resourcesOpen=false;
// Selo da fase de Troia nos avisos que ela abre, sempre na mesma ordem.
const TROY_STEPS={move:'Fase de Troia · 1 de 3 · Movimento e ataques',reinforce:'Fase de Troia · 2 de 3 · Reforços',chronicle:'Fase de Troia · 3 de 3 · Crônica'};
// Som de cada aviso (07/10/2026): toca quando o aviso aparece na tela, um de cada vez, e não no momento da ação.
let lastDialog='',lastDialogKind='';
// Espera o aviso firmar na tela: o primeiro desenho depois de uma ação às vezes mostra por um instante um aviso que logo dá lugar a outro.
let dialogTimer=0;
function featSound(){clearTimeout(dialogTimer);dialogTimer=setTimeout(dialogSound,200);}
function dialogSound(){const A=window.TroyAudio;const all=app.querySelectorAll('.order-backdrop > section,.arrival-backdrop > section'),d=all[all.length-1];const eyebrow=d?.querySelector('.eyebrow,.order-step')?.textContent||'',key=d?d.className+'|'+eyebrow+'|'+(d.querySelector('h2')?.textContent||''):'';if(key===lastDialog)return;const prevDialog=lastDialog;lastDialog=key;if(!d||!A?.cue){lastDialogKind='';return;}
  const c=d.classList,kind=[...c].find(x=>/-card$|^order-[a-z]+$/.test(x)&&x!=='order-card'&&x!=='arrival-card')||'';let name=null;
  if(c.contains('death-card')){name='queda';A.fallen?.(deathAlert);}else if(c.contains('feat-card'))name='feito';
  else if(c.contains('encounter-card'))name=/aprendizado/i.test(eyebrow)?null:'encontro';
  else if(c.contains('cris-card'))name=lastDialogKind==='cris-card'?null:'encontro';
  else if(c.contains('chronicle-card'))name=/crônica/i.test(eyebrow)?(['trompas','portao'].includes(state?.chronicle?.id)?'corneta':'cronica'):'descoberta';
  else if(c.contains('order-troop'))name=/reforço/i.test(eyebrow)&&!/reforço/i.test(prevDialog)?'corneta':null;
  else if(c.contains('order-piece'))name=lastDialogKind==='order-piece'?null:'revelar';
  lastDialogKind=kind;if(name)A.cue(name);}
function soundCues(b){
  M.storeToast?.(b.prev,state);
  const A=window.TroyAudio;if(!A?.cue)return;if(!trojanPhase||(state.result&&!b.prev?.result))A.changes?.(b.prev,state);
  // Os sons dos avisos (queda, encontro, tropas, descoberta, peça nova, crônica, feito) tocam quando o aviso aparece: ver featSound.
  const arrival=troopArrival&&troopArrival!==b.arrival;
  if(state.gateOpen&&!b.gateOpen)A.cue('corneta');

}
function ambience(){const A=window.TroyAudio;if(!A?.setTension)return;if(!state||state.result){A.setTension(-1);A.setHeartbeat(false);return;}const open=state.gateOpen||state.posternOpen;A.setTension(open||state.alarm>=12?2:state.alarm>=6?1:0);A.setHeartbeat(open||state.heroes.some(h=>h.hp>0&&h.hp<=2));}
function openZone(zone){popZone=popZone===zone?null:zone;pending=null;confirmation=null;render();}
function closeTroy(){if(!troyOpen)return false;troyOpen=false;document.body.classList.remove('troy-open');return true;}
app.addEventListener('click',event=>{
  if(dragMoved){dragMoved=false;event.stopPropagation();return;}
  // Gaveta de Troia aberta: um toque fora dela só fecha a gaveta.
  if(troyOpen&&!event.target.closest('.mesa-troy,.alarm-flame,.res-toggle')){closeTroy();render();return;}
  if(godsOpen&&!event.target.closest('.gods-menu,.gods-toggle')){godsOpen=false;render();return;}
  const token=event.target.closest('.mesa-board [data-hero]');
  if(token&&token.dataset.hero!==selected){selected=token.dataset.hero;viewOverride=null;cameraMode='hero';refocus();focusEnemy=null;popZone=null;confirmation=null;ping(state.heroes.find(h=>h.id===selected).zone);render();return;}
  const shape=event.target.closest('[data-zone-shape]');if(shape){openZone(shape.dataset.zoneShape);return;}
  const b=event.target.closest('button[data-command]');if(!b||b.disabled)return;
  const c=b.dataset.command;
  if(c==='zone'){openZone(b.dataset.zone);return;}
  if(c==='toggle-view'){viewOverride=!cityView();popZone=null;render();return;}
  if(c==='close-pop'){popZone=null;render();return;}
  if(c==='do'){popZone=null;godsOpen=false;perform(b.dataset.action,b.dataset.target);return;}
  if(c==='focus-enemy'){if(closeTroy())focusEnemy=b.dataset.id;else focusEnemy=focusEnemy===b.dataset.id?null:b.dataset.id;cameraMode='hero';refocus();popZone=null;if(focusEnemy)ping(b.dataset.zone);render();return;}
  if(c==='reveal-place'){revealPhase='place';findAlert=null;render();return;}
  if(c==='place-sub'){placeStep++;render();return;}
  if(c==='response-sub'){responseSub++;render();return;}
  if(c==='arrival-sub'){arrivalSub++;render();return;}

  if(c==='dismiss-reveal'){placeStep=0;arrivalNote={};revealAlert=[];revealPhase='story';render();return;}
  if(c==='check-table'){showTable=!showTable;clearTimeout(showTableTimer);if(showTable)showTableTimer=setTimeout(()=>{showTable=false;render();},6000);render();return;}
  if(c==='toggle-feats'){featsOpen=!featsOpen;if(featsOpen){resourcesOpen=false;closeTroy();}render();return;}
  if(c==='toggle-resources'){resourcesOpen=!resourcesOpen;if(resourcesOpen){closeTroy();featsOpen=false;}render();return;}
  if(c==='dismiss-command'){commandWarned=commandLevel();render();return;}
  if(c==='dismiss-chronicle'){trojanPhase=false;chronicleSeen=state.round;render();return;}
  if(c==='dismiss-story'){storyAlert=null;render();return;}
  if(c==='toggle-mission'){missionOpen=!missionOpen;render();return;}
  if(c==='review-story'){storyOpen=true;missionOpen=false;render();return;}
  if(c==='close-story'){storyOpen=false;render();return;}
  if(c==='close-troy'){closeTroy();render();return;}
  if(c==='toggle-gods'){godsOpen=!godsOpen;popZone=null;render();return;}
  if(c==='toggle-troy'){troyOpen=!troyOpen;if(troyOpen){resourcesOpen=false;featsOpen=false;}document.body.classList.toggle('troy-open',troyOpen);render();return;}
  if(c==='zoom-in'||c==='zoom-out'){const w=app.querySelector('.mesa-map-wrap');zoomAt(w.clientWidth/2,w.clientHeight/2,c==='zoom-in'?1.3:1/1.3);return;}
  if(c==='camera-all'){cameraMode=cameraMode==='all'?'hero':'all';refocus();popZone=null;render();return;}
  if(c==='dismiss-find'){findAlert=null;render();return;}
  if(c==='epi-next'){epiStep++;render();return;}
  if(c==='epi-back'){epiStep=Math.max(0,epiStep-1);render();return;}
  if(c==='epi-close'){epiOpen=false;epiStep=0;try{localStorage.setItem(EPI_KEY,'1');}catch(e){}render();return;}
  if(c==='epi-review'){epiOpen=true;epiStep=0;render();return;}
  if(c==='dismiss-feat'){featAlert=[];featCued=false;render();return;}
  if(c==='encounter'){chooseEncounter(b.dataset.choice);return;}
  if(c==='life-next'){lifeQueue.shift();render();return;}
  if(c==='move-next'){moves.shift();render();return;}
  if(c==='removal-next'){if(removalRetreat){removals=[];removalRetreat=false;}else removals.shift();render();return;}
  if(c==='dismiss-arrival'){arrivalSub=0;troopArrival=null;render();return;}
  if(c==='response-next'){responseSub=0;responseIndex++;if(responseIndex>=responseQueue.length){responseQueue=[];responseIndex=0;if(troopArrival)window.TroyAudio?.effect('reveal');}else window.TroyAudio?.trojan(responseQueue[responseIndex]);render();return;}
  if(c==='dismiss-death'){deathAlert=null;render();return;}
  if(c==='allocate-food'){const result=G.allocateFood(state,b.dataset.id,Number(b.dataset.delta));if(!result.ok){notice(result.error);return;}state=result.state;persist();render();return;}
  if(c==='food-finish'){const result=G.finishFoodSetup(state);if(!result.ok){notice(result.error);return;}state=result.state;persist();render();return;}
  if(c==='onboard-next'||c==='onboard-back'){const fwd=c==='onboard-next';
    if(onboardingStep===3){if(fwd)introPos++;else if(introPos>0)introPos--;else if(!campaign)onboardingStep=2;briefing();return;}
    if(fwd&&!stepValid(onboardingStep))return;
    onboardingStep=Math.max(0,onboardingStep+(fwd?1:-1));if(onboardingStep===3)introPos=0;briefing();document.getElementById('onboard-title')?.focus({preventScroll:true});return;}
  if(c==='intro-skip'){introPos=introPops().findIndex(p=>p.title);briefing();return;}
  if(['start','new-confirm'].includes(c)){epiOpen=null;epiStep=0;try{localStorage.removeItem(EPI_KEY);}catch(e){}try{freshExpedition();}catch(e){notice(e.message);return;}}
  if(c==='restart'){epiOpen=null;epiStep=0;try{localStorage.removeItem(EPI_KEY);}catch(e){}state=freshExpedition();commandWarned=0;chronicleSeen=0;featCued=false;selected=state.heroes[0].id;revealAlert=[];featAlert=[];findAlert=null;storyAlert=null;deathAlert=null;troopArrival=null;responseQueue=[];responseIndex=0;pending=null;confirmation=null;persist();render();window.scrollTo(0,0);return;}
  if(c==='start'){if((state&&!state.result)||(saved&&!saved.result)){confirmation='new';render();}else{state=freshExpedition();commandWarned=0;selected=state.heroes[0].id;revealAlert=[];persist();render();window.scrollTo(0,0);}}
  else if(c==='new-confirm'){state=freshExpedition();selected=state.heroes[0].id;pending=null;confirmation=null;revealAlert=[];persist();render();window.scrollTo(0,0);}
  else if(c==='continue'){confirmation=null;state=JSON.parse(JSON.stringify(saved));state.playerNames??=Array.from({length:state.players},(_,i)=>`Jogador ${i+1}`);chronicleSeen=state.round;selected=state.heroes[0].id;setup={players:state.players,playerNames:state.playerNames,heroes:state.heroes.map(h=>h.id),owners:state.heroes.map(h=>h.owner),levels:Object.fromEntries(state.heroes.map(h=>[h.id,h.level]))};render();}
  else if(c==='setup'){exitText='';confirmation='exit';render();setTimeout(()=>document.getElementById('exit-confirm-input')?.focus(),0);}
  else if(c==='exit-confirm'){if(exitText!=='SAIR')return;try{localStorage.removeItem(SAVE_KEY);}catch(e){}saved=null;onboardingStep=0;introPos=0;storyStep=0;storySeen=0;manualStep=0;commandWarned=0;state=null;pending=null;confirmation=null;exitText='';revealAlert=[];briefing();}
  else if(c==='toggle-hero'){const id=b.dataset.id;if(['odisseu','agamemnon'].includes(id)){notice('Odisseu e Agamêmnon são obrigatórios nesta campanha.');return;}const i=setup.heroes.indexOf(id);if(i>=0)setup.heroes.splice(i,1);else if(setup.heroes.length<Math.max(3,setup.players))setup.heroes.push(id);else{notice('Desmarque um herói antes de escolher outro.');return;}setup.owners=setup.heroes.map((_,i)=>i%setup.players+1);briefing();}
  else if(c==='hero'){selected=b.dataset.id;viewOverride=null;cameraMode='hero';refocus();focusEnemy=null;pending=null;confirmation=null;popZone=null;ping(state.heroes.find(h=>h.id===selected).zone);render();}
  else if(c==='cancel'){pending=null;confirmation=null;exitText='';render();}
  else if(c==='end'){if(state.heroes.some(h=>h.hp>0&&h.ap>0)){confirmation='end';pending=null;render();}else endRound();}
  else if(c==='end-confirm')endRound();
});
app.addEventListener('change',event=>{if(event.target.dataset.test){const k=event.target.dataset.test;setup.test={...setup.test,[k]:k==='cornel'?Number(event.target.value):event.target.checked};briefing();}else if(event.target.dataset.abilityHero){setup.abilities={...setup.abilities,[event.target.dataset.abilityHero]:Number(event.target.value)};briefing();}else if(event.target.id==='player-count'){setup.players=Number(event.target.value);setup.playerNames=Array.from({length:setup.players},(_,i)=>setup.playerNames?.[i]||`Jogador ${i+1}`);const count=Math.max(3,setup.players);for(const id of ['odisseu','agamemnon'])if(!setup.heroes.includes(id))setup.heroes.unshift(id);for(const h of G.HEROES)if(setup.heroes.length<count&&!setup.heroes.includes(h.id))setup.heroes.push(h.id);setup.heroes=setup.heroes.slice(0,count);setup.owners=setup.heroes.map((_,i)=>i%setup.players+1);briefing();}else if(event.target.dataset.playerName!==undefined){setup.playerNames[Number(event.target.dataset.playerName)]=event.target.value.trim();briefing();}else if(event.target.dataset.owner!==undefined){setup.owners[Number(event.target.dataset.owner)]=Number(event.target.value);briefing();}});
app.addEventListener('input',event=>{if(event.target.id==='exit-confirm-input'){exitText=event.target.value.toUpperCase();const confirmButton=app.querySelector('[data-command="exit-confirm"]');if(confirmButton)confirmButton.disabled=exitText!=='SAIR';}});
const rules=document.getElementById('rules');document.getElementById('rules-button').addEventListener('click',()=>rules.showModal());document.getElementById('close-rules').addEventListener('click',()=>rules.close());rules.addEventListener('click',e=>{if(e.target===rules){const r=rules.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)rules.close();}});
document.addEventListener('keydown',event=>{if(event.key!=='Escape'||document.querySelector('dialog[open]'))return;if(closeTroy()){render();return;}if(popZone){popZone=null;render();}});
addEventListener('resize',()=>{updateCamera();M.placePopover(app);});
// Arrastar para mover o mapa; roda do mouse para aproximar no ponto do cursor.
app.addEventListener('pointerdown',event=>{
  const wrap=event.target.closest('.mesa-map-wrap');if(!wrap||!camera||event.button>0||event.target.closest('.camera-controls,.route-chip,.mesa-pop'))return;
  drag={x:event.clientX,y:event.clientY,tx:camera.tx,ty:camera.ty,id:event.pointerId};dragMoved=false;
});
app.addEventListener('pointermove',event=>{
  if(!drag||event.pointerId!==drag.id)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  if(!dragMoved&&Math.hypot(dx,dy)<6)return;
  if(!dragMoved){dragMoved=true;cameraManual=true;popZone=null;app.querySelector('.mesa-pop')?.remove();const map=app.querySelector('.camera-map');if(map)map.style.transition='none';app.querySelector('.mesa-map-wrap')?.classList.add('dragging');}
  camera={...camera,tx:drag.tx+dx,ty:drag.ty+dy};applyCamera();
});
const endDrag=()=>{if(!drag)return;drag=null;const map=app.querySelector('.camera-map');if(map)map.style.transition='';app.querySelector('.mesa-map-wrap')?.classList.remove('dragging');if(dragMoved)setTimeout(()=>{dragMoved=false;},0);};
app.addEventListener('pointerup',endDrag);app.addEventListener('pointercancel',endDrag);
app.addEventListener('wheel',event=>{const wrap=event.target.closest('.mesa-map-wrap');if(!wrap||!camera)return;event.preventDefault();const r=wrap.getBoundingClientRect(),map=app.querySelector('.camera-map');if(map)map.style.transition='transform .12s ease-out';zoomAt(event.clientX-r.left,event.clientY-r.top,event.deltaY<0?1.15:1/1.15);},{passive:false});
// Prévia do epílogo (noite.html#epilogo): uma vitória de mostra, com a campanha salva se houver, sem tocar no jogo salvo.
if(location.hash==='#epilogo'){try{const ids=setup.heroes;let s=G.newGame({campaign:!!campaign,players:setup.players,playerNames:setup.playerNames,heroes:ids,owners:setup.owners,levels:setup.levels,abilities:campaign?undefined:Object.fromEntries(ids.map(id=>[id,0])),known:campaign?.team?.known,legacy:campaign?.legacy,commanders:campaign?.commanders});
  s.foodSetup=false;s.chronicle=null;s.enemies=[];s.gateOpen=true;s.heroes.forEach(h=>{h.atSea=false;h.ap=0;});const f=s.heroes.find(h=>!h.inside);s.burned=['10','07','09'];s=G.trojanTurn(s);s.encounter=null;s.pendingAbility=null;state=s;selected=f.id;epiOpen=true;persist=()=>{};}catch(e){notice('Prévia do epílogo indisponível: '+e.message);}}
render();addEventListener('hashchange',()=>{if(location.hash==='#epilogo')location.reload();});
