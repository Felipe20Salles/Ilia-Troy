const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '..', 'cooperativo');
const sandbox = {};
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const file of ['territory.js', 'demo.js']) vm.runInContext(fs.readFileSync(path.join(dir, file), 'utf8'), sandbox);
const D = sandbox.TroyDemo;
const count = (html, text) => html.split(text).length - 1;

test('toda peça recortada existe na tabela de posições', () => {
  const files = fs.readdirSync(path.join(dir, 'assets', 'pecas')).map(f => f.replace('.webp', ''));
  assert.deepStrictEqual(files.filter(z => !D.BOX[z]), []);
});

test('a peça nova mostra só o que já está na mesa', () => {
  const html = D.place('P6', ['A2', 'C2', 'P6']);
  assert.match(html, /assets\/pecas\/A2\.webp/);
  assert.match(html, /assets\/pecas\/C2\.webp/);
  assert.doesNotMatch(html, /assets\/pecas\/N1\.webp/);
  assert.strictEqual(count(html, 'assets/pecas/P6.webp'), 2); // a peça e a sombra que ela projeta
  assert.strictEqual(count(html, 'demo-fly'), 1);
});

test('a ficha cai sobre a peça certa', () => {
  const html = D.token('P6', ['A2', 'P6'], '<svg></svg>');
  assert.strictEqual(count(html, 'demo-token'), 1);
  assert.match(html, /<svg><\/svg>/);
});

test('a tropa anda da origem até o destino', () => {
  const html = D.move('heitor', 'C2', 'P6', ['A2', 'C2', 'P6']);
  assert.match(html, /enemy-miniature heitor demo-pawn/);
  assert.match(html, /de C2 para P6/);
});

test('tropa comum marcha como pelotão, líder anda sozinho', () => {
  for (const type of ['explorador', 'lanceiro', 'guarda', 'arqueiro']) {
    const html = D.move(type, 'C2', 'P6', ['C2', 'P6']);
    assert.strictEqual(count(html, `enemy-miniature ${type} sq-man`), 6);
    assert.strictEqual(count(html, 'demo-pawn'), 0);
  }
  assert.strictEqual(count(D.move('heitor', 'C2', 'P6', ['C2', 'P6']), 'sq-man'), 0);
});

test('o ataque tira só as fichas perdidas', () => {
  const html = D.attack('explorador', [{ id: 'odisseu', name: 'Odisseu', lost: 2, left: 4 }], '<u></u>');
  assert.strictEqual(count(html, 'class="demo-lost"'), 2);
  assert.strictEqual(count(html, '<u></u>'), 6);
  assert.match(html, /−2/);
});

test('golpe aparado não tira ficha', () => {
  const html = D.attack('explorador', [{ id: 'ajax', name: 'Ájax', lost: 0, left: 6 }], '<u></u>');
  assert.strictEqual(count(html, 'class="demo-lost"'), 0);
  assert.strictEqual(count(html, '<u></u>'), 6);
});

test('tropa nova pousa na peça: pelotão ou líder sozinho', () => {
  const squad = D.arrive('lanceiro', 'A1', ['A1', 'A2']);
  assert.strictEqual(count(squad, 'sq-fall'), 6);
  assert.match(squad, /assets\/pecas\/A2\.webp/);
  assert.strictEqual(count(D.arrive('heitor', 'A1', ['A1']), 'sq-fall'), 1);
});

test('tabuleiro do herói mostra a carta e uma ficha por ponto de vida', () => {
  const html = D.hero('odisseu', 'Precisão', 3, 6, '<u></u>');
  assert.match(html, /Precisão/);
  assert.strictEqual(count(html, '<u></u>'), 6);
  assert.strictEqual(count(html, 'demo-card demo-back'), 3); // o verso da escolhida e as 2 outras
});

test('pedido só ilumina peças que já estão na mesa', () => {
  const html = D.demand(['P1', 'P6', 'C2'], ['P6', 'C2', 'A2'], 'odisseu');
  assert.strictEqual(count(html, 'demo-lit'), 2);
  assert.doesNotMatch(html, /pecas\/P1\.webp/);
  assert.strictEqual(D.demand(['P1'], ['A2'], 'odisseu'), '');
});

test('sem dados, volta para o cartão escrito', () => {
  assert.strictEqual(D.place('Z9', []), '');
  assert.strictEqual(D.token('Z9', [], ''), '');
  assert.strictEqual(D.move('explorador', 'Z9', 'P6', []), '');
  assert.strictEqual(D.attack('explorador', [], ''), '');
});
