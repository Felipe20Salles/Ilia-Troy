const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, '..', 'cooperativo');
const missions = ['landing', 'reconhecimento', 'segurar', 'ira', 'cavalo', 'noite'];

for (const mission of missions) {
  const app = fs.readFileSync(path.join(dir, `${mission}-app.js`), 'utf8');
  const page = fs.readFileSync(path.join(dir, mission === 'landing' ? 'index.html' : `${mission}.html`), 'utf8');

  test(`${mission}: a página carrega as animações antes da missão`, () => {
    const demo = page.indexOf('src="demo.js"');
    assert.ok(demo > 0);
    assert.ok(demo < page.indexOf(`src="${mission}-app.js`));
    assert.ok(page.indexOf('src="territory.js"') > 0);
  });

  test(`${mission}: cartões usam a animação e mantêm o texto de reserva`, () => {
    for (const piece of ['demo:placing', 'demo:dropping', 'chronicleVisual(c)', 'D.hero(', 'hitData(step)', 'o.demo||o.visual']) assert.ok(app.includes(piece), piece);
    assert.ok(app.includes('<ol class="prep-steps">'), 'o cartão escrito segue como reserva');
  });
}

test('toda arte usada na história existe', () => {
  for (const mission of missions) {
    const app = fs.readFileSync(path.join(dir, `${mission}-app.js`), 'utf8');
    const used = [...app.matchAll(/'((?:identidade|historia|historia-m1)\/[a-z0-9-]+|aproximacao-troia)'/g)].map(m => m[1]);
    for (const art of used) assert.ok(fs.existsSync(path.join(dir, 'assets', `${art}.webp`)), `${mission}: ${art}`);
  }
});
