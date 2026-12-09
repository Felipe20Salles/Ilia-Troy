'use strict';
// Demonstrações animadas dos cartões: o cartão mostra a ação em vez de explicar (decisão de 09/11/2026).
// Só devolve HTML. Sem dados suficientes devolve '', e o cartão usa o texto de sempre.
(function(root){
 const W=420,H=250;
 // Onde cada peça recortada fica na arte do tabuleiro (1536×1024): [x, y, largura, altura].
 const BOX={C1:[576,400,446,234],P1:[70,388,247,198],P6:[259,346,188,281],C2:[414,366,275,271],A1:[21,570,197,168],A2:[189,583,338,236],P2:[498,595,483,220],N1:[6,706,368,283],N2:[331,764,294,233],N3:[597,764,347,241],N4:[916,757,321,241],M4:[362,49,194,175],M1:[526,10,466,245],P3:[53,197,408,205],P7:[415,189,172,253],P4:[556,211,359,214],B5:[927,243,119,168],M3:[99,38,267,196],M5:[966,47,124,177],M2:[1080,29,321,219],B3:[1066,228,341,174],B1:[1050,437,207,165],B4:[1297,427,179,174],P5:[969,631,223,154],B2:[1264,592,246,170],N5:[1212,745,311,242]};
 const px=(n,of)=>(n/of*100).toFixed(2)+'%';
 const center=zone=>{const t=root.TroyTerritory?.[zone];return t?[t.x/100*1536,t.y/100*1024]:null;};

 // Enquadra as peças pedidas, com folga para aparecerem as vizinhas.
 function frame(zones,margin){
  const boxes=zones.map(z=>BOX[z]),x0=Math.min(...boxes.map(b=>b[0]))-margin,y0=Math.min(...boxes.map(b=>b[1]))-margin,x1=Math.max(...boxes.map(b=>b[0]+b[2]))+margin,y1=Math.max(...boxes.map(b=>b[1]+b[3]))+margin;
  const scale=Math.min(W/(x1-x0),H/(y1-y0));
  return {scale,x:(x0+x1)/2-W/2/scale,y:(y0+y1)/2-H/2/scale};
 }
 const left=(v,x)=>px((x-v.x)*v.scale,W),top=(v,y)=>px((y-v.y)*v.scale,H);
 function piece(v,zone,cls){const b=BOX[zone];return `<img class="demo-piece${cls?' '+cls:''}" src="assets/pecas/${zone}.webp" alt="" style="left:${left(v,b[0])};top:${top(v,b[1])};width:${px(b[2]*v.scale,W)}">`;}
 // A cena fica sobre uma mesa inclinada: as peças deitam nela, e as miniaturas ficam em pé (ver mesa.css).
 const stage=(inner,label)=>`<div class="demo-stage" role="img" aria-label="${label}"><div class="demo-space"><div class="demo-table">${inner}</div></div></div>`;
 const others=(board,zones)=>(board||[]).filter(z=>BOX[z]&&!zones.includes(z));

 // A peça nova chega voando e encaixa entre as que já estão na mesa.
 function place(zone,board){
  if(!BOX[zone])return '';
  const v=frame([zone],70),b=BOX[zone];
  return stage(others(board,[zone]).map(z=>piece(v,z)).join('')+`<span class="demo-ring" style="left:${left(v,b[0])};top:${top(v,b[1])};width:${px(b[2]*v.scale,W)};height:${px(b[3]*v.scale,H)}"></span>`+piece(v,zone,'demo-cast')+piece(v,zone,'demo-fly'),`A peça ${zone} encaixa no mapa`);
 }

 // A ficha cai, virada para baixo, sobre a peça.
 function token(zone,board,icon){
  const c=center(zone);if(!BOX[zone]||!c)return '';
  const v=frame([zone],70);
  return stage(others(board,[zone]).map(z=>piece(v,z)).join('')+piece(v,zone)+`<span class="demo-token" style="left:${left(v,c[0])};top:${top(v,c[1])}">${icon||''}</span>`,`Uma ficha virada para baixo cai em ${zone}`);
 }

 // Tropas comuns marcham como um pelotão: 3 fileiras de 2, levantando poeira. Líderes andam sozinhos.
 const SQUADS=new Set(['explorador','lanceiro','guarda','arqueiro']),CYCLE=4.5;
 function squad(type,fx,fy,tx,ty){
  const len=Math.hypot(tx-fx,ty-fy)||1,ux=(tx-fx)/len,uy=(ty-fy)/len,men=[];
  for(let row=0;row<3;row++)for(const side of [-1,1]){const back=row*31+(side>0?7:0),wide=side*22;men.push({x:-ux*back-uy*wide,y:-uy*back+ux*wide,delay:(row*.09+(side>0?.16:0)).toFixed(2)});}
  men.sort((a,b)=>a.y-b.y);
  const dust=[.12,.28,.44,.6,.76,.92].map(f=>`<span class="sq-dust" style="left:${px(fx+(tx-fx)*f,W)};top:${px(fy+(ty-fy)*f,H)};animation-delay:${(CYCLE*(.12+.54*f)).toFixed(2)}s"></span>`).join('');
  return dust+men.map(m=>{const vars=`--fx:${px(fx+m.x,W)};--fy:${px(fy+m.y,H)};--tx:${px(tx+m.x,W)};--ty:${px(ty+m.y,H)};animation-delay:${m.delay}s`;return `<span class="sq-shadow" style="${vars}"></span><span class="enemy-miniature ${type} sq-man" style="${vars}"></span>`;}).join('');
 }

 // A miniatura anda de uma peça até a outra.
 function move(type,from,to,board){
  const a=center(from),b=center(to);
  if(!BOX[from]||!BOX[to]||!a||!b)return '';
  const v=frame([from,to],24),fx=(a[0]-v.x)*v.scale,fy=(a[1]-v.y)*v.scale,tx=(b[0]-v.x)*v.scale,ty=(b[1]-v.y)*v.scale;
  const angle=Math.atan2(ty-fy,tx-fx),head=d=>`${(tx-26*Math.cos(angle+d)).toFixed(1)} ${(ty-26*Math.sin(angle+d)).toFixed(1)}`;
  const trail=`<svg class="demo-trail" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false"><path d="M${fx.toFixed(1)} ${fy.toFixed(1)}L${tx.toFixed(1)} ${ty.toFixed(1)}" stroke-dasharray="3 11"/><path d="M${head(.5)}L${tx.toFixed(1)} ${ty.toFixed(1)}L${head(-.5)}"/></svg>`;
  const path=`--fx:${px(fx,W)};--fy:${px(fy,H)};--tx:${px(tx,W)};--ty:${px(ty,H)}`;
  const walkers=SQUADS.has(type)?squad(type,fx,fy,tx,ty):`<span class="demo-foot" style="${path}"></span><span class="enemy-miniature ${type} demo-pawn" style="${path}"></span>`;
  return stage(others(board,[from,to]).map(z=>piece(v,z)).concat(piece(v,from),piece(v,to)).join('')+trail+walkers,`A tropa anda de ${from} para ${to}`);
 }

 // A tropa avança, o tabuleiro do herói pisca e as fichas perdidas saem voando.
 // hits: [{id, name, lost, left}], com "left" sendo a vida depois deste golpe.
 function attack(type,hits,food){
  if(!hits?.length)return '';
  const boards=hits.slice(0,3).map(h=>{
   const kept=Math.min(h.left,10),lost=Math.min(h.lost,10-kept);
   return `<div class="demo-hero"><span class="demo-flash"></span><img src="assets/identidade/avatar-${h.id}.webp" alt=""><b class="demo-minus">${h.lost?'−'+h.lost:'0'}</b><span class="demo-apples">${(food||'').repeat(kept)}${`<i class="demo-lost">${food||''}</i>`.repeat(lost)}</span></div>`;
  }).join('');
  return stage(`<div class="demo-heroes">${boards}</div><span class="demo-foot demo-attacker-foot"></span><span class="enemy-miniature ${type} demo-attacker"></span>`,hits.map(h=>`${h.name} perde ${h.lost} de vida`).join(', '));
 }

 // Tropa nova desce do alto e pousa na peça, levantando poeira.
 function arrive(type,zone,board){
  const c=center(zone);if(!BOX[zone]||!c)return '';
  const v=frame([zone],70),cx=(c[0]-v.x)*v.scale,cy=(c[1]-v.y)*v.scale,men=[];
  if(SQUADS.has(type))for(let row=0;row<3;row++)for(const side of [-1,1])men.push({x:side*24+(row%2?6:0),y:(row-1)*26,delay:(row*.12+(side>0?.08:0)).toFixed(2)});
  else men.push({x:0,y:0,delay:'0'});
  men.sort((a,b)=>a.y-b.y);
  const size=SQUADS.has(type)?'sq-man':'demo-pawn';
  const troop=men.map(m=>{const at=`--tx:${px(cx+m.x,W)};--ty:${px(cy+m.y,H)};animation-delay:${m.delay}s`;return `<span class="sq-shadow sq-land" style="${at}"></span><span class="sq-dust sq-puff" style="left:${px(cx+m.x,W)};top:${px(cy+m.y,H)};animation-delay:${m.delay}s"></span><span class="enemy-miniature ${type} ${size} sq-fall" style="${at}"></span>`;}).join('');
  return stage(others(board,[zone]).map(z=>piece(v,z)).join('')+piece(v,zone)+troop,`Tropas chegam em ${zone}`);
 }

 // Tabuleiro do herói: a carta escolhida vira para cima e as fichas de comida caem uma a uma.
 function hero(id,card,cards,hp,food){
  const names=[].concat(card),backs='<span class="demo-card demo-back"></span>'.repeat(Math.max(0,cards-names.length));
  const flips=names.map((n,i)=>`<div class="demo-flip" style="animation-delay:${(i*.25).toFixed(2)}s"><span class="demo-card demo-front">${n}</span><span class="demo-card demo-back"></span></div>`).join('');
  const apples=Array.from({length:Math.min(hp,10)},(_,i)=>`<i class="demo-fall" style="animation-delay:${(i*.14).toFixed(2)}s">${food||''}</i>`).join('');
  return stage(`<div class="demo-board"><img src="assets/identidade/avatar-${id}.webp" alt=""><div class="demo-board-side"><div class="demo-cards">${flips}${backs}</div><span class="demo-apples">${apples}</span></div></div>`,`Tabuleiro com ${names.join(' e ')} para cima e ${hp} fichas de comida`);
 }

 // Pedido da Crônica: as peças que valem brilham e um herói vai até uma delas.
 function demand(zones,board,heroId){
  const lit=zones.filter(z=>BOX[z]&&center(z)&&(board||[]).includes(z));
  if(!lit.length)return '';
  const v=frame(lit,50),c=center(lit[0]),tx=(c[0]-v.x)*v.scale,ty=(c[1]-v.y)*v.scale,fx=Math.max(62,tx-110),fy=Math.min(H-14,ty+95);
  const path=`--fx:${px(fx,W)};--fy:${px(fy,H)};--tx:${px(tx,W)};--ty:${px(ty,H)}`;
  return stage(others(board,lit).map(z=>piece(v,z,'demo-dim')).join('')+lit.map(z=>piece(v,z,'demo-lit')).join('')+`<span class="demo-foot" style="${path}"></span><img class="demo-standee" src="assets/identidade/avatar-${heroId}.webp" alt="" style="${path}"><span class="demo-check" style="left:${px(tx+34,W)};top:${px(ty-58,H)}">✓</span>`,`Um herói vai até ${lit.join(' ou ')}`);
 }

 // Imagem em movimento lento, para os cartões de história.
 function film(path,up){return `<div class="demo-stage demo-film${up?' demo-film-up':''}"><img src="assets/${path}.webp" alt=""></div>`;}

 root.TroyDemo={place,token,move,attack,arrive,hero,demand,film,BOX};
})(typeof window!=='undefined'?window:globalThis);
