// Static preview only. Online competitive rooms still require Netlify Functions.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const sinal = require('../netlify/functions/sinal.js'), salas = new Map();
const memoria = {get:async k=>salas.get(k)||null,set:async(k,v)=>{salas.set(k,v);},del:async k=>{salas.delete(k);}};
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.mp3':'audio/mpeg','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4'};
http.createServer((req,res) => {
  try {
    let pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if(pathname.endsWith('/')) pathname += 'index.html';
    // Salas do duelo da Tróade: a mesma função do Netlify, com a memória no lugar do armazenamento.
    if(pathname==='/.netlify/functions/sinal' && req.method==='POST') {
      let corpo='';req.on('data',d=>{corpo+=d;if(corpo.length>60000)req.destroy();});
      req.on('end',async()=>{let s=400,o={erro:'Pedido inválido.'};try{[s,o]=await sinal.tratar(memoria,JSON.parse(corpo));}catch{}
        res.writeHead(s,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o));});return;
    }
    if(pathname.startsWith('/.netlify/')) {res.writeHead(503,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'O competitivo online precisa do servidor Netlify. Esta prévia executa o cooperativo local.'}));}
    const file = path.resolve(root, '.' + pathname);
    if(!file.startsWith(root + path.sep) || pathname.split('/').some(p=>p.startsWith('.')) || pathname.startsWith('/node_modules/')) {
      res.writeHead(403); return res.end('Forbidden');
    }
    fs.readFile(file, (err, bytes) => {
      if(err){res.writeHead(404);return res.end('Not found');}
      res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
    });
  } catch {res.writeHead(400);res.end('Bad request');}
}).listen(4180,'127.0.0.1',()=>console.log('Ilia: http://127.0.0.1:4180 — cooperativo local; competitivo online requer Netlify.'));
