// Deux arbitrages du 2026-12-23 : une matière RENOMMÉE par Mon Bureau Numérique continue la même colonne, et au conseil
// l'IA vise la longueur de l'appréciation du bulletin. Noms inventés.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness.js');
const app = loadApp();
const ev = c => app.__TESTEVAL(c);
const evObj = c => JSON.parse(JSON.stringify(app.__TESTEVAL(c)));
const csv = (mats, per, notes) => JSON.stringify([`Nom et prénom de l'élève;Périodes;${mats.join(';')};Moy.`, `ORMEAU Lia;${per};${notes.join(';')};12`].join('\n'));
const CLASSE = `S = _emptyState(); postLoadHook();
  S.classes['5C'] = { id:'5C', nom:'5C', annee:'2026-27', eleves:['s1'], ord:0, rooms:{} }; S.cur = '5C';
  S.eleves = { s1:{ id:'s1', nom:'ORMEAU', prenom:'Lia', classe_id:'5C', tags:[] } };
  globalThis.imp = (t, date, memes) => { const p = _moyParse(t), m = _moyMatch(p, '5C', null, memes); const ids = moyImport('5C', p, m, { date }); return { m, r: S.moyennes['5C'][ids[ids.length - 1]] }; };
  globalThis.nomDe = x => x && S.matieres[x].nom;`;
const SVT = 'SCIENCES DE LA VIE ET DE LA TERRE(Mme ÉRABLE)';

test('même intitulé court (SVT) : proposée d’office, la colonne continue et l’évolution aussi', () => {
  ev(CLASSE);
  ev(`imp(${csv([SVT, 'TECHNOLOGIE(M. CÈDRE)'], 'S1', [10, 11])}, '2026-10-01')`);
  const x = evObj(`(() => { const a = imp(${csv(['SCIENCES VIE & TERRE(Mme ÉRABLE)', 'TECHNOLOGIE(M. CÈDRE)'], 'S1', [13, 11])}, '2026-11-01'); const mid = a.m.matieres[0].mid;
    return { nom: nomDe(mid), exact: a.m.matieres.map(m => m.exact), n: Object.keys(S.matieres).length, note: a.r.notes.s1[mid], delta: _moyDelta('5C', a.r.id, 's1', mid).delta, nouv: _moyColNouvelle('5C', a.r.id, mid) }; })()`);
  assert.deepStrictEqual(x, { nom: 'SCIENCES DE LA VIE ET DE LA TERRE', exact: [false, true], n: 2, note: 13, delta: 3, nouv: false });
});
test('un nom sans rapport : une nouvelle matière d’office ; choisie « la même », c’est retenu pour l’import suivant', () => {
  ev(CLASSE);
  ev(`imp(${csv(['TECHNOLOGIE(M. CÈDRE)'], 'S1', [11])}, '2026-10-01')`);
  const t = csv(['SCIENCES INGENIEUR(M. CÈDRE)'], 'S1', [12]);
  const x = evObj(`(() => { const p = _moyParse(${t}), l = _moyMatch(p, '5C').matieres[0], tec = Object.keys(S.matieres)[0];
    imp(${t}, '2026-11-01', { [l.norm]: tec }); const apres = _moyMatch(p, '5C').matieres[0];
    const sep = _moyMatch(p, '5C', null, { [l.norm]: '' }).matieres[0]; imp(${t}, '2026-12-01', { [l.norm]: '' });
    return { office: l.mid, choix: l.choix.map(nomDe), apres: nomDe(apres.mid), sep: sep.mid, noms: Object.values(S.matieres).map(m => m.nom), alias: Object.values(S.matieres).map(m => m.alias || null), fin: nomDe(_moyMatch(p, '5C').matieres[0].mid) }; })()`);
  assert.deepStrictEqual(x, { office: null, choix: ['TECHNOLOGIE'], apres: 'TECHNOLOGIE', sep: null, noms: ['TECHNOLOGIE', 'SCIENCES INGENIEUR'], alias: [null, null], fin: 'SCIENCES INGENIEUR' });
});
test('l’ancien et le nouveau nom notés dans le même fichier : jamais fondus, aucune note perdue', () => {
  ev(CLASSE);
  ev(`imp(${csv([SVT], 'S1', [10])}, '2026-10-01')`);
  const x = evObj(`(() => { const a = imp(${csv([SVT, 'SCIENCES VIE & TERRE(Mme ÉRABLE)'], 'S1', [9, 14])}, '2026-11-01'); return { choix: a.m.matieres[1].choix, notes: Object.values(a.r.notes.s1) }; })()`);
  assert.deepStrictEqual(x, { choix: [], notes: [9, 14] });
  // L'ancienne colonne encore là mais VIDE : c'est bien un changement de nom.
  ev(CLASSE); ev(`imp(${csv([SVT], 'S1', [10])}, '2026-10-01')`);
  assert.strictEqual(ev(`nomDe(imp(${csv([SVT, 'SCIENCES VIE & TERRE(Mme ÉRABLE)'], 'S1', ['', 14])}, '2026-11-01').m.matieres[1].mid)`), 'SCIENCES DE LA VIE ET DE LA TERRE');
});
test('premier import, ou une LV1 devant une LV2 : rien n’est fondu d’office ; un alias illisible est nettoyé', () => {
  ev(CLASSE);
  assert.deepStrictEqual(evObj(`imp(${csv(['ANGLAIS LV1', 'ESPAGNOL LV2'], 'S1', [10, 12])}, '2026-10-01').m.matieres.map(m => [m.mid, m.choix])`), [[null, []], [null, []]]);
  assert.strictEqual(ev(`_moyMatch(_moyParse(${csv(['ANGLAIS LV2'], 'S1', [10])}), '5C').matieres[0].mid`), null);
  assert.deepStrictEqual(evObj(`(() => { const L = Object.values(S.matieres); L[0].alias = 'x'; L[1].alias = [3, '', 'ESPAGNOL']; _sanitizeCoreSections(); return L.map(m => m.alias || null); })()`), [null, ['ESPAGNOL']]);
});
test('l’aperçu demande, avec le professeur, et échappe les noms', () => {
  ev(CLASSE);
  ev(`imp(${csv(['TECHNO<b>(M. <i>CÈDRE)'], 'S1', [11])}, '2026-10-01')`);
  const h = ev(`(() => { const m = _moyMatch(_moyParse(${csv(['ROBOT<b>(M. X)'], 'S1', [12])}), '5C'); return _moyMemesHTML(m, _moyMatieresUtiles(m)); })()`);
  assert.match(h, /la même que : TECHNO&lt;b&gt; \(M\. &lt;i&gt;CÈDRE\)/);
  assert.match(h, /— une nouvelle matière —/);
  assert.ok(!/<b>|<i>/.test(h));
});
test('la démo porte une matière renommée au second semestre, sans colonne de plus', () => {
  ev(`S = _emptyState(); postLoadHook(); createDemo({ force: true, today: '2026-12-23' });`);
  const x = evObj(`Object.values(S.matieres).filter(m => /VIE/.test(m.nom)).map(m => ({ nom: m.nom, alias: m.alias, imports: Object.values(S.moyennes[getCls().id]).filter(r => r.matieres.includes(m.id)).length }))`);
  assert.deepStrictEqual(x, [{ nom: 'SCIENCES DE LA VIE ET DE LA TERRE', alias: ['SCIENCES VIE TERRE'], imports: 4 }]);
});

test('au conseil : l’IA vise la longueur du bulletin, un autre choix est retenu à part', () => {
  ev(`localStorage.removeItem(LS_IA_FORME)`);
  ev(`globalThis.vraiCol = _iaLotCol; globalThis.typ = 'conseil'; _iaLotCol = () => ({ type: typ });`);
  try {
    assert.strictEqual(evObj(`_iaForme('lot')`).longueur, 'bulletin');
    assert.match(ev(`_iaFormeTexte('lot')`), /chaque synthèse tient en 600 caractères au plus, espaces compris/);
    assert.strictEqual(evObj(`_iaLongueurs('lot')`)[0].max, 600);
    ev(`iaFormeUI('lot', 'sansChiffres', false)`);
    assert.strictEqual(evObj(`_iaForme('lot')`).longueur, 'bulletin', 'décocher les chiffres ne fige pas une longueur');
    ev(`iaFormeUI('lot', 'longueur', 'courte'); typ = 'miperiode'`);
    assert.strictEqual(evObj(`_iaForme('lot')`).longueur, 'moyenne', 'les autres moments ne bougent pas');
    ev(`iaFormeUI('lot', 'longueur', 'developpee'); iaFormeUI('lot', 'longueur', 'bulletin')`);
    assert.strictEqual(evObj(`_iaForme('lot')`).longueur, 'developpee', '« bulletin » n’existe qu’au conseil');
    ev(`typ = 'conseil'`);
    assert.strictEqual(evObj(`_iaForme('lot')`).longueur, 'courte');
    assert.strictEqual(evObj(`_iaForme('synthese')`).longueur, 'moyenne', 'la synthèse DE la classe n’est pas une appréciation');
  } finally { ev(`_iaLotCol = vraiCol; localStorage.removeItem(LS_IA_FORME)`); }
});
