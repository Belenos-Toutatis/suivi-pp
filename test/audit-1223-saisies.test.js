// Audit du 2026-12-23, lot 4 : saisies en grille, formulaires de Vie de classe, Ctrl+P, app sans classe.
// Les gestes eux-mêmes (Tab, flèches, clic) sont vérifiés dans un vrai navigateur ; ici, ce qui se teste sans DOM.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./harness.js');
const APP = process.env.SUIVI_HTML || path.join(__dirname, '..', 'suivi pp.html');
const SRC = fs.readFileSync(APP, 'utf8');
const app = loadApp();
const ev = c => app.__TESTEVAL(c);
const corps = nom => { const i = SRC.indexOf(`\nfunction ${nom}(`); return i < 0 ? '' : SRC.slice(i, SRC.indexOf('\n}\n', i)); };

test('carnet : un cumul tapé ne refait pas la grille quand la ligne se met à jour en place', () => {
  const n = ev(`(() => {
    const r = renderCarnets, appels = []; let ok = true;
    renderCarnets = s => { appels.push(s || 'tout'); return s ? ok : undefined; };
    S = { version: 1, clock: {}, classes: { C: { id: 'C', nom: '5C', annee: '2025-26', eleves: ['a'] } }, eleves: { a: { id: 'a', nom: 'X', prenom: 'Y', classe_id: 'C' } },
      releves: { C: { '2025-10-01': { date: '2025-10-01', ts: 1, counts: {} } } }, documents: {}, elections: {}, moyennes: {}, matieres: {}, prefs: {}, instances: {}, cur: 'C' };
    try {
      relCellChange({ dataset: { ymd: '2025-10-01', sid: 'a' }, value: '4' });
      ok = false;
      relCellChange({ dataset: { ymd: '2025-10-01', sid: 'a' }, value: '5' });
    } finally { renderCarnets = r; }
    return JSON.stringify([appels, S.releves.C['2025-10-01'].counts.a]);
  })()`);
  assert.deepStrictEqual(JSON.parse(n), [['a', 'a', 'tout'], 5], 'la ligne seule ; tout, seulement si elle est introuvable');
});

test('Ctrl+P est traité avant le garde de la saisie de texte, champ quitté d\'abord', () => {
  const i = SRC.indexOf('// CLAVIER — Échap'), bloc = SRC.slice(i, i + 4500);
  assert.match(bloc, /if \(_isTextEntryTarget\(e\.target\)\) \{\s*if \(!\(ctrl && k === 'p'\)\) return;\s*try \{ e\.target\.blur\(\)/);
});

test('Vie de classe : un brouillon n\'est gardé que s\'il diffère, se repose, et s\'oublie', () => {
  const r = ev(`(() => {
    const champ = (id, depart, v) => ({ id, tagName: 'INPUT', defaultValue: depart, value: v });
    const boite = cs => { const f = { dataset: { brouillon: 'k' }, querySelectorAll: () => cs }; return { querySelectorAll: () => [f] }; };
    const out = [];
    _brouillonsLire(boite([champ('a', 'x', 'x')])); out.push('k' in _brouillons);
    _brouillonsLire(boite([champ('a', 'x', 'long texte')])); out.push(_brouillons.k?.a);
    const neuf = champ('a', 'x', 'x'); _brouillonsPoser(boite([neuf])); out.push(neuf.value);
    _brouillonOublier('k'); const n2 = champ('a', 'x', 'x'); _brouillonsPoser(boite([n2])); out.push(n2.value);
    return JSON.stringify(out);
  })()`);
  assert.deepStrictEqual(JSON.parse(r), [false, 'long texte', 'long texte', 'x']);
  for (const f of ['hvcSaveUI', 'deleguesSetUI']) assert.match(corps(f), /_brouillonOublier\(/, f + ' oublie le brouillon');
  assert.match(corps('_hvcHTML'), /_brouillonOublier\(_hvcCle\(\)\);_hvcEdit=null/);
});

test('réglages d\'un document : les options ne refont que l\'aperçu de leur ligne', () => {
  const l = corps('_docRenderChamps').split('\n').find(x => x.includes('class="champ-opts"'));
  assert.match(l, /onchange="_docChampOptions\(this,/);
  assert.doesNotMatch(l, /_docRenderChamps\(\)/);
});

test('sans aucune classe, tous les onglets proposent d\'importer ou de créer ; sinon, de choisir', () => {
  const vide = ev(`(() => { const s = S; S = { ...S, classes: {}, cur: null }; try { return _needClassHTML('suivre les moyennes'); } finally { S = s; } })()`);
  assert.match(vide, /openImportStudents\(\)/);
  assert.match(vide, /openClassesModal\(\)/);
  assert.doesNotMatch(vide, /sélecteur/);
  const une = ev(`(() => { const s = S; S = { ...S, classes: { C: { id: 'C', nom: '5C', eleves: [] } }, cur: null }; try { return _needClassHTML('x'); } finally { S = s; } })()`);
  assert.match(une, /sélecteur/);
  assert.match(SRC, /id="mclasses-nom" data-autofocus/);
});

test('IA désactivée : les bulles de 🎓 Remarques du bulletin ne parlent plus d\'IA', () => {
  const l = SRC.split('\n').filter(x => /openRemarques\('\$\{/.test(x) && /Rédiger ou retoucher/.test(x));
  assert.strictEqual(l.length, 1);
  assert.match(l[0], /\$\{_iaOn\(\) \? ', la faire proposer par une IA' : ''\}/);
  assert.match(SRC, /getElementById\('btn-remarques'\)/);
  const r = ev(`(() => { const p = S.prefs; try { S.prefs = { ...p, iaActive: false }; return _conseilReglagesHTML(); } finally { S.prefs = p; } })()`);
  assert.doesNotMatch(r, /IA/);
});

test('impression d\'un document : « PP — » ne se répète pas devant « Avis PP option 1 »', () => {
  assert.strictEqual((SRC.match(/\$\{c\.prof && !\/\\bPP\\b\/\.test\(c\.label\) \? 'PP — ' : ''\}/g) || []).length, 2);
});
