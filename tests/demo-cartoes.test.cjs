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

test('sem dados, volta para o cartão escrito', () => {
  assert.strictEqual(D.place('Z9', []), '');
  assert.strictEqual(D.token('Z9', [], ''), '');
  assert.strictEqual(D.move('explorador', 'Z9', 'P6', []), '');
  assert.strictEqual(D.attack('explorador', [], ''), '');
});
