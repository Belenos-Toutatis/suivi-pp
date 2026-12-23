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

test('réglages : les codes mis de côté se voient et s’oublient, la recherche trouve « correspondance »', () => {
  ev(`S = _emptyState(); postLoadHook(); createDemo({ force: true }); postLoadHook(); _optCorrSet('THEATR', '-'); _optCorrSet('CHORAL', '+'); undoStack.length = 0`);
  const h = ev(`_tagsTableHTML()`);
  assert.match(h, /Écrite dans MBN/); assert.match(h, /THEATR — pas importé/); assert.match(h, /CHORAL — option à part/);
  ev(`optOublierUI('THEATR')`);
  assert.ok(!ev(`_tagsTableHTML()`).includes('THEATR')); assert.strictEqual(ev(`undoStack.length`), 1);
  ev(`optOublierUI('THEATR')`); assert.strictEqual(ev(`undoStack.length`), 1, 'rien à oublier : pas de cran');
  ev(`undoLast()`); assert.ok(ev(`_tagsTableHTML()`).includes('THEATR'));
  assert.ok(ev(`DON_RUBS.find(r => r.k === 'classe').mots`).includes('correspondance'));
});

// ── Déduite du fichier (v1.106.0) ── `E` : 'codes du fichier' > 'options de l'app', un par élève.
const ded = (l, prep = '') => { ev(BASE + `createTag('LAT', 'Lat.'); createTag('SPORT', 'Section sportive'); ${prep}`);
  return evObj(`[..._optDeduire(${JSON.stringify(l)}.map(x => { const [a, b] = x.split('>').map(y => y.split(' ').filter(Boolean)); return { lus: a, tags: b.map(z => tagByAbbr(z).id) }; }))].map(([c, d]) => c + '=' + d.tag.abbr + ' ' + d.oui + '/' + d.n).sort()`); };

test('déduite : le même groupe d’élèves, un écart toléré, plusieurs codes pour une option', () => {
  assert.deepStrictEqual(ded(['ASSP>SPORT', 'ASSP>SPORT', '>']), ['ASSP=SPORT 2/2']);
  assert.deepStrictEqual(ded(['ASSP>SPORT', 'ASSP>SPORT', 'ASSP>SPORT', 'ASSP>', '>']), ['ASSP=SPORT 3/4'], 'l’option manque à un élève');
  assert.deepStrictEqual(ded(['GA>SPORT', 'GA>SPORT', 'GB>SPORT', 'GB>SPORT', '>']), ['GA=SPORT 2/2', 'GB=SPORT 2/2'], 'deux groupes de la même option');
  assert.deepStrictEqual(ded(['CATHO ASSP>REL SPORT', 'CATHO ASSP>REL SPORT', '>']), ['ASSP=SPORT 2/2'], 'REL est déjà dite par CATHO');
});

test('déduite : jamais au hasard', () => {
  assert.deepStrictEqual(ded(['ASSP>SPORT', '>']), [], 'un seul élève');
  assert.deepStrictEqual(ded(['EPS>DF', 'EPS>DF', 'EPS>DF']), [], 'toute la classe : aucun contraste');
  assert.deepStrictEqual(ded(['CHANT>DF', 'CHANT>DF', '>DF', '>DF', '>DF', '>DF', '>']), [], 'DF est partout, CHANT chez deux élèves');
  assert.deepStrictEqual(ded(['ASSP>SPORT LAT', 'ASSP>SPORT LAT', '>']), [], 'deux options possibles');
  assert.deepStrictEqual(ded(['GA GB>SPORT', 'GA GB>SPORT', '>']), [], 'deux codes à égalité chez les mêmes élèves');
  assert.deepStrictEqual(ded(['ASSP>SPORT', 'ASSP>SPORT', 'ASSP>', 'ASSP>', '>']), [], 'la moitié seulement');
  assert.deepStrictEqual(ded(['ASSP>SPORT', 'ASSP>SPORT', '>'], `_optCorrSet('ASSP', '+');`), [], 'le choix de l’utilisateur prime');
  assert.deepStrictEqual(ded([]), []); assert.deepStrictEqual(evObj(`[..._optDeduire([{}, { lus: ['X'] }])]`), []);
});

test('déduite : récapitulatif — retenue à l’application seulement, un cran, et l’écart devient « + SPORT »', () => {
  ev(BASE + `globalThis.SP = createTag('SPORT').id; for (const [id, t] of [['a', [SP, D]], ['b', [SP]], ['c', [SP]], ['d', [D]], ['e', []]]) S.eleves[id] = { ...(S.eleves[id] || { id, nom: { d: 'IFS', e: 'BUIS' }[id], prenom: 'Zoé', classe_id: '5E' }), tags: t };
    S.classes['5E'].eleves = ['a', 'b', 'c', 'd', 'e'];
    globalThis.LU2 = { periode: null, eleves: [['PIN', ['5DE-ASSP']], ['ORME', ['5DE-ASSP']], ['HOUX', ['5DE-ASSP']], ['IFS', ['5DE-ASSP']], ['BUIS', []]].map(([n, g], i) => ({ ...LU.eleves[0], page: i + 1, nom: 'Zoé ' + n, groupes: g })) }; undoStack.length = 0;`);
  const b2 = `_recapBilan(getCls(), LU2, {})`;
  assert.deepStrictEqual(evObj(`${b2}.options`), [{ code: 'ASSP', n: 4, etat: 'deduite', tag: ev('SP'), oui: 3, sur: 4 }]);
  assert.deepStrictEqual(evObj(`${b2}.diff.map(d => [d.sid, d.texte])`), [['d', '+ SPORT']]);
  assert.strictEqual(ev(`_prefs().codesOptions`), null, 'rien n’est retenu à la lecture');
  ev(`globalThis._r0 = _recapRender; _recapRender = () => {}; _recap = _recapSeance('r.pdf', LU2); recapAppliquerUI();`);
  assert.deepStrictEqual(evObj(`_prefs().codesOptions`), { ASSP: ev('SP') }); assert.strictEqual(ev(`undoStack.length`), 1);
  assert.strictEqual(ev(`${b2}.options[0].etat`), 'reglee');
  ev(`undoLast()`); assert.strictEqual(ev(`_prefs().codesOptions`), null); ev(`_recap = null; _recapRender = _r0;`);
});

test('déduite : import d’une liste — un nouvel élève reçoit l’option de l’app, une correction à la main prime', () => {
  ev(BASE + `globalThis.SP = createTag('SPORT').id; S.eleves.a.tags = [SP]; S.eleves.b.tags = [SP]; S.eleves.c.tags = [];`);
  const csv = 'Nom;Prénom;Groupes\\nPIN;Zoé;5E-ASSP\\nORME;Zoé;5E-ASSP\\nHOUX;Zoé;\\nBUIS;Lou;5E-ASSP';
  const an = o => evObj(`(r => ({ t: r.records[3].tagAbbrs, d: r.codes.map(c => !!c.deduite), n: r.codes[0].count }))(_impAnalyze('${csv}', { defaultClassId: '5E', skipDup: true${o} }))`);
  assert.deepStrictEqual(an(''), { t: ['SPORT'], d: [true], n: 3 });
  assert.deepStrictEqual(an(`, codeMap: { ASSP: { kind: 'ignore' } }`), { t: [], d: [false], n: 3 });
});
