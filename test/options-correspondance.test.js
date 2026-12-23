// Options (v1.105.0) — ce que MBN ou Pronote écrit → l'option de l'app : « 5DE-CATHO » est REL, « DEVFAITS » est DF. Reconnue
// par famille, sinon choisie une fois et retenue (`prefs.codesOptions`), par les deux imports. Noms inventés.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness');
const sb = loadApp();
const ev = c => sb.__TESTEVAL(c);
const evObj = c => JSON.parse(ev(`JSON.stringify(${c})`));
const BASE = `S = _emptyState(); postLoadHook(); undoStack.length = 0; _createClassBare('5E', '5E'); S.cur = '5E';
  globalThis.R = createTag('REL', 'Religion').id; globalThis.D = createTag('DF', 'Devoirs faits').id;
  for (const [id, nom, tags] of [['a', 'PIN', [R, D]], ['b', 'ORME', [D]], ['c', 'HOUX', []]]) { S.eleves[id] = { id, nom, prenom: 'Zoé', classe_id: '5E', tags, groupe: null }; S.classes['5E'].eleves.push(id); }
  globalThis.LU = { periode: null, eleves: [['PIN', ['5DE-CATHO', '5E-DEVFAITS']], ['ORME', ['5DE-CATHO', '5E-DEVFAITS']], ['HOUX', ['5DE-CATHO', '5E-LATIN']]].map(([n, groupes], i) => ({ page: i + 1, nom: 'Zoé ' + n, groupes, photos: [], observations: [], absences: [], punitions: [], illisibles: 0 })) };`;
const B = `_recapBilan(getCls(), LU, {})`;
const etat = c => evObj(`(o => [o.etat, o.tag ? o.tag.abbr : null])(_optDeCode('${c}'))`);

test('le récapitulatif ne propose plus une option que l’élève a déjà sous un autre code', () => {
  ev(BASE);
  assert.deepStrictEqual(evObj(`${B}.diff.map(d => [d.sid, d.texte])`), [['b', '+ REL']], 'seule la vraie différence reste');
  assert.deepStrictEqual(evObj(`${B}.fiche.map(d => [d.sid, d.apres])`), [['c', ['REL', 'LATIN']]]);
  assert.deepStrictEqual(evObj(`${B}.options.map(o => [o.code, o.n, o.etat])`), [['CATHO', 3, 'reconnue'], ['DEVFAI', 2, 'reconnue'], ['LATIN', 1, 'nouvelle']]);
  ev(`(() => { const b = ${B}; _recapAppliquer(b, { obs: false, abs: false, pun: new Set(), fiche: new Set(b.fiche.map(f => f.cle)), diff: new Set(b.diff.map(f => f.cle)) }); })()`);
  assert.deepStrictEqual(evObj(`Object.values(S.tags).map(t => t.abbr).sort()`), ['DF', 'LATIN', 'REL'], 'aucun CATHO ni DEVFAI créé');
  assert.deepStrictEqual(evObj(`[${B}.diff.length, ${B}.fiche.length]`), [0, 0]);
});

test('familles : une seule candidate, sinon rien n’est deviné ; un code identique prime', () => {
  ev(BASE);
  assert.deepStrictEqual(etat('CATHO'), ['reconnue', 'REL']); assert.deepStrictEqual(etat('PROTES'), ['nouvelle', null]); assert.deepStrictEqual(etat('DNL'), ['nouvelle', null]);
  ev(`createTag('RELIG2', 'Religion, second groupe')`); assert.deepStrictEqual(etat('CATHO'), ['nouvelle', null], 'deux candidates');
  ev(`createTag('CATHO')`); assert.deepStrictEqual(etat('CATHO'), ['exacte', 'CATHO']);
});

test('un choix prime, se retient, se défait par Ctrl+Z, et part avec l’option supprimée', () => {
  ev(BASE);
  ev(`globalThis._recapRender0 = _recapRender; _recapRender = () => {}; _recap = { lu: LU, manuel: {} };
    recapUI('option', 'CATHO', '+'); globalThis.o1 = _optDeCode('CATHO').etat; recapUI('option', 'CATHO', '-');`);
  assert.strictEqual(ev(`o1`), 'nouvelle'); assert.strictEqual(etat('CATHO')[0], 'ignoree');
  assert.deepStrictEqual(evObj(`${B}.diff`), [], 'ignorée : plus proposée');
  assert.strictEqual(ev(`undoStack.length`), 2); ev(`undoLast(); undoLast();`); assert.strictEqual(ev(`_prefs().codesOptions`), null);
  ev(`recapUI('option', 'LATIN', R)`); assert.deepStrictEqual(etat('LATIN'), ['reglee', 'REL']);
  ev(`deleteTag(R)`); assert.strictEqual(ev(`_prefs().codesOptions`), null); assert.deepStrictEqual(etat('LATIN'), ['nouvelle', null]);
  ev(`_recap = null; _recapRender = _recapRender0;`);
});

test('catalogue : les autres écritures se tapent, code entier accepté ; import d’une liste : même correspondance', () => {
  ev(BASE);
  ev(`tagSetCodes(R, '5DE-Cathéchèse, inst')`);
  assert.deepStrictEqual(evObj(`Object.values(_prefs().codesOptions)`), [ev('R'), ev('R')]);
  assert.match(ev(`_tagsTableHTML()`), /INST/);
  assert.deepStrictEqual(evObj(`_optInterp('DEVFAITS')`), { kind: 'tag', abbrs: ['DF'] }); assert.deepStrictEqual(evObj(`_optInterp('GP2')`), { kind: 'grp', n: 2 });
  ev(`_optRetenir({ CHORALE: { kind: 'tag', abbrs: ['REL'] }, EPS: { kind: 'ignore' }, GP1: { kind: 'ignore' }, 'BIL-LCE': { kind: 'tag', abbrs: ['REL', 'DF'] } })`);
  assert.deepStrictEqual(evObj(`[_optInterp('CHORALE').abbrs, _optInterp('EPS').kind, _optInterp('GP1').kind, _optInterp('BIL-LCE').abbrs]`), [['REL'], 'ignore', 'grp', ['BIL']]);
});

test('chargement : correspondance abîmée réparée, saine intacte', () => {
  ev(BASE); ev(`_prefs().codesOptions = { CATHO: R, X: '+' }; postLoadHook();`);
  assert.deepStrictEqual(evObj(`_prefs().codesOptions`), { CATHO: ev('R'), X: '+' });
  ev(`_prefs().codesOptions = { CATHO: 'parti', 'é"': '+', constructor: 'constructor', OK: '-', N: 3 }; postLoadHook();`);
  assert.deepStrictEqual(evObj(`_prefs().codesOptions`), { OK: '-' });
  ev(`_prefs().codesOptions = [1]; postLoadHook();`); assert.strictEqual(ev(`_prefs().codesOptions`), null);
});
