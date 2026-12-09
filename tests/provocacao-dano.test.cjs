const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),H=require('../cooperativo/heroes.js');
const ids=H.map(h=>h.id);
const ENGINES=['landing','reconhecimento','segurar','ira','cavalo','noite'];
const fresh=G=>{let s=G.newGame({players:5,heroes:ids,levels:Object.fromEntries(ids.map(id=>[id,1]))});s.foodSetup=false;s.phase='heroes';s.chronicle=null;s.encounter=null;s.revealed=Object.keys(G.ZONES);s.visited=[...s.revealed];s.enemies=[];s.heroes.forEach(h=>{h.zone='A1';h.inside=false;h.hp=6;});return s;};
const hero=(s,id)=>s.heroes.find(h=>h.id===id);
// Peça com vizinha e com peça a duas áreas, longe do acampamento.
function spots(G){for(const z of Object.keys(G.ZONES)){if(z==='A1'||/^N/.test(z))continue;const near=G.ZONES[z].links.find(n=>n!=='A1'&&G.ZONES[n]);if(!near)continue;const far=G.ZONES[near].links.find(n=>n!==z&&n!=='A1'&&G.ZONES[n]&&G.distance(z,n)===2);if(far)return {z,near,far};}throw Error('sem peças');}
for(const name of ENGINES){
 const G=require('../cooperativo/'+name+'.js');
 test(name+': arqueiro em alcance atira em Agamêmnon provocando, mesmo com herói mais perto',()=>{
  const s=fresh(G),{z,near}=spots(G);
  hero(s,'agamemnon').zone=near;hero(s,'agamemnon').tauntRound=s.round;hero(s,'aquiles').zone=z;
  s.enemies=[G.TROOPS.create('e90',z,'arqueiro')];s.nextEnemy=91;
  assert.match(G.intent(s.enemies[0],s),/Agamêmnon/);
  const next=G.trojanTurn(s);
  assert.equal(next.lastAttacks[0]?.hero,'agamemnon');
  assert.equal(hero(next,'aquiles').hp,6);
 });
}
for(const name of ['landing','reconhecimento','segurar','ira','cavalo']){
 const G=require('../cooperativo/'+name+'.js');
 test(name+': arqueiro fora de alcance avança para Agamêmnon em vez de atirar em outro',()=>{
  const s=fresh(G),{z,near,far}=spots(G);
  hero(s,'agamemnon').zone=far;hero(s,'agamemnon').tauntRound=s.round;hero(s,'aquiles').zone=z;
  s.enemies=[G.TROOPS.create('e90',z,'arqueiro')];s.nextEnemy=91;
  assert.match(G.intent(s.enemies[0],s),/Priorizar Agamêmnon/);
  const next=G.trojanTurn(s);
  assert.equal(next.lastAttacks.length,0);
  assert.equal(hero(next,'aquiles').hp,6);
  assert.equal(G.distance(next.enemies.find(e=>e.id==='e90').zone,far),1);
 });
}
test('dano entregue desconta a armadura do alvo; Odisseu e golpes perfurantes ignoram',()=>{
 assert.equal(H.dealt({id:'agamemnon'},{armor:2},2),0);
 assert.equal(H.dealt({id:'agamemnon'},{armor:1},2),1);
 assert.equal(H.dealt({id:'agamemnon'},{},2),2);
 assert.equal(H.dealt({id:'odisseu'},{armor:2},2),2);
 assert.equal(H.dealt({id:'ajax'},{armor:2},2,true),2);
});
function mesa(){const listeners=()=>{};const ctx={window:{},document:{addEventListener:listeners,body:null,querySelector:()=>null,querySelectorAll:()=>[]},localStorage:{getItem:()=>null,setItem:listeners},setTimeout,clearTimeout,MutationObserver:class{observe(){}}};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'../cooperativo/mesa.js'),'utf8'),ctx);return ctx.window.TroyMesa;}
test('opção de ataque mostra o dano entregue contra a armadura do alvo',()=>{
 const M=mesa(),G=require('../cooperativo/landing.js'),s=fresh(G),h=hero(s,'agamemnon');
 s.heroes.forEach(x=>x.zone='P1');s.enemies=[{...G.TROOPS.create('e90','P1','guarda'),armor:2}];
 const targets=a=>a==='attack'||a==='card:2'?[['e90','x']]:null;
 const opts=Object.values(M.zoneOptions(G,s,h,targets)).flat(),atk=opts.find(o=>o.action==='attack');
 assert.match(atk.detail,/^0 de dano/);
 const card=opts.find(o=>o.card==='Intimidação');
 if(card)assert.match(card.detail,/2 de dano/);
});
