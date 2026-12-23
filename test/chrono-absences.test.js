// Absences et retards dans la chronologie de la fiche (v1.111.0). Noms inventés.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness.js');
const app = loadApp();
const ev = c => app.__TESTEVAL(c);
const J = c => JSON.parse(JSON.stringify(ev(c)));
const base = abs => ev(`S = _emptyState(); postLoadHook(); S.classes.c = { id:'c', nom:'5C', annee:'2025-26', eleves:['a','b'], ord:0, rooms:{} }; S.cur = 'c';
  for (const k of ['a','b']) S.eleves[k] = { id:k, nom:'N' + k, prenom:'P' + k, classe_id:'c', tags:[] }; S.eleves.a.absMbn = ${JSON.stringify(abs)}; postLoadHook();
  globalThis.col = _ficheMoments(getCls()).find(m => m.type === 'conseil'); globalThis.H = k => _ficheChronoHTML(getCls(), S.eleves[k], col);`);
const A = (kind, debut, fin, x) => ({ id: 'x' + debut, ts: 1, kind, debut, hDebut: '08:00', fin, hFin: '10:00', motif: '', duree: 120, compte: true, ...x });

test('chacun à sa date de début, dans la fenêtre ; motif échappé ; une absence non comptabilisée se montre sans compter', () => {
  base([A('absence', '2025-10-06', '2025-10-08', { motif: '<b>x</b>' }), A('retard', '2025-11-04', '2025-11-04', { duree: 10 }), A('absence', '2025-12-01', '2025-12-01', { compte: false }), A('absence', '2026-05-04', '2026-05-04')]);
  const E = J(`_ficheEvenements(getCls(), S.eleves.a, col).filter(e => e.k === 'abs')`);
  assert.deepStrictEqual(E.map(e => [e.date, e.retard]), [['2025-10-06', false], ['2025-11-04', true], ['2025-12-01', false]]);
  assert.match(E[0].html, /^<strong>Absence<\/strong> jusqu&#39;au 08/); assert.match(E[1].html, /^<strong>Retard<\/strong>/);
  const h = ev(`H('a')`); assert.ok(!h.includes('<b>x</b>')); assert.match(h, /<small>Absences<\/small><b>1<\/b><span>2 h · 1 retard/);
  const W = [...h.matchAll(/<rect class="mk" fill="var\(--i-abs\)"[^>]*width="([\d.]+)"/g)].map(m => +m[1]);
  assert.strictEqual(W.length, 2); assert.ok(W[0] > 12 && W[1] === 10, String(W));
  assert.ok(!/NaN|undefined/.test(h));
});
test('aucune absence dans la classe : ni ligne ni chiffre ; un camarade en a : la ligne est là, vide', () => {
  base([]); assert.ok(!/>Absences</.test(ev(`H('a')`)));
  base([A('absence', '2025-10-06', '2025-10-06')]); assert.match(ev(`H('b')`), /<small>Absences<\/small><b>0</);
});
test('mention et avertissements du conseil : une entrée datée, dans la fenêtre, échappée ; rien de choisi = rien', () => {
  base([]); ev(`S.prefs.mentions = [..._mentions().map(({ office, ...x }) => x), { id:'zz', sens:'neg', label:'<i>Blâme</i>', phrase:'', quand:'', actif:true }]; globalThis.P = _mentionsActives('pos')[0];
    S.eleves.a.mentions = [{ id:'m1', ts:1, date:'2025-12-10', type:'conseil', pos:P.id, neg:['zz'] }, { id:'m2', ts:2, date:'2025-12-11', type:'conseil', pos:'', neg:[] }, { id:'m3', ts:3, date:'2026-06-01', type:'conseil', pos:P.id, neg:[] }];`);
  const E = J(`_ficheEvenements(getCls(), S.eleves.a, col).filter(e => e.k === 'bilan')`);
  assert.strictEqual(E.length, 1); assert.strictEqual(E[0].date, '2025-12-10');
  assert.ok(E[0].html.includes(ev(`P.label`))); assert.match(E[0].html, /&lt;i&gt;Blâme/); assert.ok(!E[0].html.includes('<i>'));
});
