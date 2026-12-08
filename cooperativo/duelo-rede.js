// Ligação direta entre os dois navegadores do duelo (WebRTC). A função /sinal só troca os convites;
// o servidor STUN serve para cada um descobrir o próprio endereço. Quem cria a sala é o anfitrião.
window.REDE=(()=>{
 'use strict';
 const API='/.netlify/functions/sinal',PARTE=15000,ICE=[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}];
 let pc=null,canal=null,chave='',codigo='',vivo=0,bate=0,fora=0,partes=[];const R={papel:null,aberto:false,aoAbrir(){},aoReceber(){},aoCair(){},aoVoltar(){},aoPerder(){}};
 async function pedir(o){let r;try{r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)});}catch(e){throw Error('Sem ligação com o servidor das salas.');}
  let d={};try{d=await r.json();}catch(e){}if(!r.ok)throw Object.assign(Error(d.erro||'O servidor das salas não respondeu.'),{status:r.status});return d;}
 // Espera juntar os endereços, para mandar o convite de uma vez só.
 const juntar=()=>new Promise(ok=>{if(pc.iceGatheringState==='complete')return ok();const t=setTimeout(ok,3500);pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);ok();}});});
 function nova(){fechar();pc=new RTCPeerConnection({iceServers:ICE});const meu=pc;
  pc.addEventListener('connectionstatechange',()=>{if(meu!==pc)return;if(pc.connectionState==='failed')perder(R.aberto?'A ligação caiu.':'Os dois computadores não conseguiram se ligar. Algumas redes (do trabalho ou do celular) bloqueiam: tente outra rede.');});}
 function ligar(c){canal=c;c.onopen=()=>{R.aberto=true;vivo=performance.now();clearInterval(bate);
   bate=setInterval(()=>{if(canal&&canal.readyState==='open')canal.send('.');const s=performance.now()-vivo;if(s>5000&&!fora){fora=1;R.aoCair();}if(s>45000)perder('O outro jogador não voltou.');},1000);
   if(R.papel==='anfitriao')pedir({acao:'fechar',codigo,chave}).catch(()=>{});R.aoAbrir();};
  c.onclose=()=>{if(c===canal)perder('O outro jogador saiu.');};
  c.onmessage=e=>{vivo=performance.now();if(fora){fora=0;R.aoVoltar();}if(e.data==='.')return;const t=e.data[0];partes.push(e.data.slice(1));if(t==='+'){if(partes.length>200)partes=[];return;}const s=partes.join('');partes=[];let d;try{d=JSON.parse(s);}catch(x){return;}if(d&&typeof d==='object')R.aoReceber(d);};}
 function perder(m){const tinha=pc;fechar();if(tinha)R.aoPerder(m);}
 function fechar(){clearInterval(bate);bate=0;fora=0;partes=[];R.aberto=false;const p=pc,c=canal;pc=canal=null;try{c&&c.close();}catch(e){}try{p&&p.close();}catch(e){}}
 R.enviar=o=>{if(!canal||canal.readyState!=='open')return false;const s=JSON.stringify(o);for(let i=0;i<s.length;i+=PARTE)canal.send((i+PARTE<s.length?'+':'=')+s.slice(i,i+PARTE));return true;};
 R.cheio=()=>!canal||canal.bufferedAmount>200000;
 R.criar=async aoCodigo=>{nova();R.papel='anfitriao';const meu=pc;ligar(pc.createDataChannel('jogo'));await pc.setLocalDescription(await pc.createOffer());await juntar();
  const d=await pedir({acao:'criar',sdp:pc.localDescription.sdp});if(meu!==pc)return;codigo=d.codigo;chave=d.chave;aoCodigo(codigo);
  let falhas=0;while(meu===pc&&!R.aberto){await new Promise(k=>setTimeout(k,1500));if(meu!==pc)return;let r;try{r=await pedir({acao:'esperar',codigo,chave});falhas=0;}catch(e){if(++falhas>4)throw e;continue;}
   if(r.sdp){await pc.setRemoteDescription({type:'answer',sdp:r.sdp});return;}}};
 R.entrar=async c=>{nova();R.papel='convidado';const meu=pc;codigo=String(c).trim().toUpperCase();pc.ondatachannel=e=>ligar(e.channel);let o;
  // Uma sala recém-criada pode demorar alguns segundos para aparecer no servidor.
  for(let i=0;!o;i++){try{o=await pedir({acao:'oferta',codigo});}catch(e){if(e.status!==404||i>=6)throw e;await new Promise(k=>setTimeout(k,2000));}if(meu!==pc)return;}
  await pc.setRemoteDescription({type:'offer',sdp:o.sdp});await pc.setLocalDescription(await pc.createAnswer());await juntar();await pedir({acao:'responder',codigo,sdp:pc.localDescription.sdp});
  setTimeout(()=>{if(meu===pc&&!R.aberto)perder('Não deu para se ligar ao outro computador. Peça uma sala nova ou tente outra rede.');},40000);};
 R.fechar=fechar;return R;
})();
