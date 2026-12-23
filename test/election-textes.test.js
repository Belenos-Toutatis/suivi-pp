// Élection : zéro voix, motif des bulletins nuls (v1.110.0) ; chemin MBN du bulletin de classe. Noms inventés.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness.js');
const app = loadApp();
const ev = c => app.__TESTEVAL(c);
const J = c => JSON.parse(JSON.stringify(ev(c)));
const base = opts => ev(`S = _emptyState(); postLoadHook(); S.classes.c = { id:'c', nom:'5C', annee:'2026-27', eleves:['a','b','d'], ord:0, rooms:{} }; S.cur = 'c';
  for (const [k, n] of [['a','2014-01-01'],['b','2014-05-01'],['d','2014-09-01']]) S.eleves[k] = { id:k, nom:'N' + k, prenom:'P' + k, naissance:n, classe_id:'c', tags:[] };
  postLoadHook(); globalThis.el = electionCreate('c', { date:'2026-10-06', nbTitulaires:1, binome:false, nbSupplants:0, ...${JSON.stringify(opts || {})} });
  globalThis.X = ['a','b','d'].map(s => electionAddCandidat(el, s)).map((c, i) => c && c.id || el.candidats[i].id);
  globalThis.vote = (i, l) => l.forEach(v => electionAddBulletin(el, i, v.map(k => X[k])));`);

test('second tour tout blanc : personne n’est élu, pas même le plus jeune ; le siège est vacant', () => {
  base(); ev(`vote(0, [[0],[1],[2]]); electionCloreTour(el, 0); vote(1, [[],[],[]]);`);
  const r = J(`_elResultatTour(el, 1)`);
  assert.deepStrictEqual([r.elus, r.egalite, r.siegesRestants, r.departages], [[], null, 1, []]);
  const w = J(`electionCloreTour(el, 1)`);
  assert.strictEqual(w.bloque, false); assert.match(w.warnings.join(' '), /vacant/); assert.ok(!/plus de candidat/.test(w.warnings.join(' ')), w.warnings.join(' '));
  assert.deepStrictEqual(J(`[el.clos, el.elus.titulaires]`), [true, []]);
});
test('une seule voix suffit à la majorité relative ; l’égalité avec des voix va toujours au plus jeune', () => {
  base(); ev(`vote(0, [[0],[1],[2]]); electionCloreTour(el, 0); vote(1, [[],[1]]);`);
  assert.deepStrictEqual(J(`_elResultatTour(el, 1).elus.map(id => X.indexOf(id))`), [1]);
  ev(`vote(1, [[2]])`); assert.deepStrictEqual(J(`_elResultatTour(el, 1).elus.map(id => X.indexOf(id))`), [2]);
});
test('une élection déjà close garde l’élu inscrit à son PV ; un suppléant à zéro voix n’est pas désigné', () => {
  base(); ev(`vote(0, [[0],[1],[2]]); electionCloreTour(el, 0); vote(1, [[],[]]); el.tours[1].clos = true; el.clos = true; el.elus.titulaires = [X[2]];`);
  assert.deepStrictEqual(J(`_elResultatTour(el, 1).elus.map(id => X.indexOf(id))`), [2]);
  base({ nbSupplants: 2 }); ev(`vote(0, [[0],[0],[1]])`);
  assert.deepStrictEqual(J(`_elSuppleantsHors(el, 0, [X[0]]).elus.map(id => X.indexOf(id))`), [1]);
});
test('motif des nuls : écrit, déduit, ou « motif non noté » ; au PV, échappé, et seulement s’il y a des nuls', () => {
  base(); ev(`vote(0, [[0],[0],[0,1],[1,2]]); electionAddBulletin(el, 0, [X[1]], { nul:true, motifNul:'<b>dessin</b>' }); electionAddBulletin(el, 0, [], { nul:true });`);
  assert.strictEqual(ev(`_elMotifsNuls(el, 0)`), 'plus d\'un nom (2) · <b>dessin</b> · motif non noté');
  ev(`electionCloreTour(el, 0); _elView = el.id; _printFontLoad = () => ({ then() {} }); globalThis.__pa = { innerHTML:'', querySelector(){ return null; } }; globalThis.__g = document.getElementById; document.getElementById = id => id === 'pa' ? __pa : __g.call(document, id); electionPrintPV();`);
  const h = ev(`__pa.innerHTML`); assert.match(h, /Motif des nuls<\/td><td colspan="3">plus d(&#39;|')un nom \(2\) · &lt;b&gt;dessin/); assert.ok(!h.includes('<b>dessin'));
  base(); ev(`vote(0, [[0],[0]]); electionCloreTour(el, 0); _elView = el.id; electionPrintPV();`); assert.ok(!/Motif des nuls/.test(ev(`__pa.innerHTML`)));
});
test('la fenêtre d’import dit où trouver les deux PDF', () => {
  assert.match(ev(`_bullRender.toString()`), /MBN_OU\.bulletinClasse/); assert.match(ev(`MBN_OU.bulletinClasse`), /Télécharger le bulletin de classe/);
});
