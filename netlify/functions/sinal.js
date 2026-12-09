// Pareia os dois jogadores do duelo da Tróade: guarda a oferta de quem cria a sala e a resposta de quem entra.
// Depois disso os navegadores se falam direto; a partida nunca passa por aqui.
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const VALE = 30 * 60 * 1000, MAX_SDP = 20000;
const novoCodigo = () => { const b = require('node:crypto').randomBytes(5); return [...b].map(n => LETRAS[n % LETRAS.length]).join(''); };
const segredo = () => require('node:crypto').randomBytes(16).toString('hex');
const sdpOk = s => typeof s === 'string' && s.length > 20 && s.length <= MAX_SDP && s.startsWith('v=0');

async function tratar(store, corpo, agora = Date.now()) {
  const { acao } = corpo || {}, codigo = String((corpo && corpo.codigo) || '').toUpperCase();
  if (acao === 'criar') {
    if (!sdpOk(corpo.sdp)) return [400, { erro: 'Pedido inválido.' }];
    // Não consulta antes de gravar: o Netlify guarda o "não existe" por uns 10 s e o convidado não acharia a sala.
    const c = novoCodigo(), chave = segredo();
    await store.set('o-' + c, { sdp: corpo.sdp, chave, em: agora });
    return [200, { codigo: c, chave }];
  }
  if (!/^[A-Z2-9]{5}$/.test(codigo)) return [400, { erro: 'O código tem cinco letras ou números.' }];
  const sala = await store.get('o-' + codigo);
  if (!sala || agora - sala.em > VALE) return [404, { erro: 'Sala não encontrada. Confira o código ou peça um novo.' }];
  if (acao === 'oferta') {
    if (await store.get('r-' + codigo)) return [409, { erro: 'Essa sala já está cheia.' }];
    return [200, { sdp: sala.sdp }];
  }
  if (acao === 'responder') {
    if (!sdpOk(corpo.sdp)) return [400, { erro: 'Pedido inválido.' }];
    if (await store.get('r-' + codigo)) return [409, { erro: 'Essa sala já está cheia.' }];
    await store.set('r-' + codigo, { sdp: corpo.sdp, em: agora });
    return [200, { ok: true }];
  }
  if (acao === 'esperar' || acao === 'fechar') {
    if (corpo.chave !== sala.chave) return [403, { erro: 'Esta sala não é sua.' }];
    if (acao === 'fechar') { await store.del('o-' + codigo); await store.del('r-' + codigo); return [200, { ok: true }]; }
    const r = await store.get('r-' + codigo);
    return [200, r ? { sdp: r.sdp } : { espera: true }];
  }
  return [400, { erro: 'Pedido inválido.' }];
}

exports.tratar = tratar;
exports.handler = async event => {
  const json = (s, o) => ({ statusCode: s, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
  if (event.httpMethod !== 'POST') return json(405, { erro: 'Use POST.' });
  try {
    const { getStore, connectLambda } = require('@netlify/blobs');
    connectLambda(event);
    const b = getStore('duelo-sinal');
    const store = { get: k => b.get(k, { type: 'json' }), set: (k, v) => b.setJSON(k, v), del: k => b.delete(k) };
    const [s, o] = await tratar(store, JSON.parse(event.body || '{}'));
    return json(s, o);
  } catch (e) { console.error(e); return json(500, { erro: 'O servidor das salas falhou. Tente de novo.' }); }
};
