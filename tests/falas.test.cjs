const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const H=require('../cooperativo/heroes.js');
function load(){
 const played=[],timers=[],handlers={},clock={now:0};
 class Audio{constructor(){this.src='';this.volume=1;this.currentTime=0;}play(){played.push(this.src.split('/').pop());return Promise.resolve();}pause(){this.paused=true;}addEventListener(){}setAttribute(){}}
 const script={dataset:{},src:'http://x/assets/audio.js'};
 const body={classList:{contains:()=>true},querySelector:()=>({})};
 const document={currentScript:script,readyState:'loading',body,hidden:false,querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(t,f,c)=>{(handlers[t]??=[]).push({f,c});}};
 const store=new Map();const ls={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,v)};
 const ctx={document,Audio,URL,localStorage:ls,sessionStorage:ls,performance:{now:()=>clock.now},MutationObserver:class{observe(){}},setTimeout:(f,ms=0)=>{timers.push({f,at:clock.now+ms});return timers.length;},clearTimeout(){},setInterval:()=>0,clearInterval(){},addEventListener(){}};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/audio.js'),'utf8'),ctx);
 handlers.DOMContentLoaded.forEach(h=>h.f());
 const flush=(ms=0)=>{clock.now+=ms;for(let run=true;run;){run=false;for(const t of [...timers])if(t.at<=clock.now){timers.splice(timers.indexOf(t),1);t.f();run=true;}}};
 const el=(attrs)=>({matches:s=>s==='.selected'&&!!attrs.selected,dataset:attrs.dataset,getAttribute:n=>attrs[n]??null,closest:()=>null});
 const click=node=>{const target={closest:()=>node};handlers.click.filter(h=>h.c===true).forEach(h=>h.f({target}));};
 const voices=()=>played.filter(f=>/-(escolhido-\d|caido|sobrevivente|[a-z-]+)\.mp3$/.test(f)&&/^(aquiles|ajax|odisseu|menelau|agamemnon)-/.test(f));
 return {A:ctx.TroyAudio,flush,click,el,voices,clock};
}
const hero=(id,extra={})=>({dataset:{command:'hero',id},...extra});
test('cliques seguidos no herói avançam 1, 2, 3 e voltam para 1',()=>{const {click,el,voices}=load(),n=el(hero('aquiles'));for(let i=0;i<4;i++)click(n);assert.deepEqual(voices(),['aquiles-escolhido-1.mp3','aquiles-escolhido-2.mp3','aquiles-escolhido-3.mp3','aquiles-escolhido-1.mp3']);});
test('5 segundos sem clicar ou trocar de herói recomeça da fala 1',()=>{const {click,el,voices,flush}=load(),a=el(hero('aquiles')),b=el(hero('ajax'));click(a);click(a);flush(5000);click(a);click(b);assert.deepEqual(voices(),['aquiles-escolhido-1.mp3','aquiles-escolhido-2.mp3','aquiles-escolhido-1.mp3','ajax-escolhido-1.mp3']);});
test('escolher na preparação fala; desmarcar e clicar no próprio peão selecionado não',()=>{const {click,el,voices}=load();click(el({dataset:{command:'toggle-hero',id:'menelau'},'aria-pressed':'false'}));click(el({dataset:{command:'toggle-hero',id:'ajax'},'aria-pressed':'true'}));click(el({dataset:{hero:'odisseu'},selected:true}));click(el({dataset:{hero:'odisseu'}}));assert.deepEqual(voices(),['menelau-escolhido-1.mp3','odisseu-escolhido-1.mp3']);});
test('cada habilidade ativa usa o arquivo do roteiro',()=>{const {A,voices}=load();for(const h of H)h.cards.filter(c=>!c.passive).forEach((c,i)=>A.action('card:'+i,h.id,c));assert.deepEqual(voices(),['aquiles-golpe-poderoso.mp3','aquiles-investida.mp3','aquiles-folego-de-guerreiro.mp3','ajax-escudo-de-bronze.mp3','ajax-golpe-de-escudo.mp3','odisseu-precisao.mp3','odisseu-disparo-duplo.mp3','odisseu-caminho-seguro.mp3','menelau-contingente.mp3','menelau-abrir-caminho.mp3','menelau-recobrando-o-folego.mp3','agamemnon-provocacao.mp3','agamemnon-reorganizar.mp3','agamemnon-intimidacao.mp3']);});
test('caído fala depois do som da queda, um herói de cada vez',()=>{const {A,voices,flush}=load();A.fallen(['aquiles','ajax']);A.cue('queda');flush(0);assert.deepEqual(voices(),[]);flush(2400);assert.deepEqual(voices(),['aquiles-caido.mp3']);flush(2500);assert.deepEqual(voices(),['aquiles-caido.mp3','ajax-caido.mp3']);});
const ajax=(hp,used)=>[{id:'ajax',hp,onceUsed:used}];
test('Sobrevivente durante a ação do jogador fala na hora',()=>{const {A,voices,flush}=load();A.survivor(ajax(2,[]),ajax(1,[2]));flush(0);assert.deepEqual(voices(),['ajax-sobrevivente.mp3']);});
test('Sobrevivente na resposta de Troia espera o aviso do golpe que o derrubaria',()=>{const {A,voices,flush}=load();A.survivor(ajax(4,[]),ajax(1,[2]));A.trojan({intent:'Atacar',type:'lanceiro',hits:[{hero:'ajax',damage:1}]});flush(0);assert.deepEqual(voices(),[]);A.trojan({intent:'Atacar',type:'lanceiro',hits:[{hero:'odisseu',damage:2}]});assert.deepEqual(voices(),[]);A.trojan({intent:'Atacar',type:'lanceiro',hits:[{hero:'ajax',damage:2}]});assert.deepEqual(voices(),['ajax-sobrevivente.mp3']);});
for(const f of ['landing','reconhecimento','segurar','ira','cavalo','noite'])test(f+': a tela liga Caído e Sobrevivente',()=>{const t=fs.readFileSync(path.join(__dirname,'../cooperativo/'+f+'-app.js'),'utf8');assert.match(t,/A\.fallen\?\.\(deathAlert\)/);assert.match(t,/function detectFallen\(before,after\)\{window\.TroyAudio\?\.survivor\?\.\(before,after\);/);});
