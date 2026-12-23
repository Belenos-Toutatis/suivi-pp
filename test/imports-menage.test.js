// Ménage des imports (v1.100.0) : une entrée « Vie scolaire » pour le PDF et l'Excel, le PDF puis l'Excel sans doublon,
// photos et élèves absents repris du récapitulatif, Plan de classe qui n'efface plus un groupe ni des options.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./harness');

const sb = loadApp();
const ev = c => sb.__TESTEVAL(c);
const evObj = c => JSON.parse(ev(`JSON.stringify(${c})`));
sb.__u8 = new Uint8Array(fs.readFileSync(path.join(__dirname, 'fixtures', 'recap-mbn-photos-invente.pdf')));
// Noé est dans la classe (d'autres valeurs), Léa et Hugo aussi (sans rien) ; Jean-Marc et Zoé n'y sont pas ; « MARTIN Zoé » ressemble à Zoé.
const CLASSE = `S = _emptyState(); postLoadHook(); _createClassBare('5E', '5E'); S.cur = '5E'; pjDirHandle = null; _photos.sids = new Set();
  for (const [id, nom, prenom] of [['a','MARTIN','Noé'], ['b','DUPONT','Léa'], ['c','PETIT','Hugo'], ['d','MARTIN','Zoé']]) {
    S.eleves[id] = { id, nom, prenom, classe_id: '5E', tags: [], groupe: null }; S.classes['5E'].eleves.push(id); }
  S.eleves.a.groupe = 1; S.eleves.a.regime = 'EXT'; S.eleves.a.tags = [createTag('DNL').id];`;
const lire = async () => { await ev(`(async () => { globalThis.__lu = _recapLire(await _recapPages(__u8, true)); })()`); };
const TOUT = `{ obs: true, abs: true, retObs: new Set(), retAbs: new Set(), pun: new Set(), fiche: new Set(b.fiche.map(f => f.cle)), diff: new Set() }`;

test('Prénom NOM : le nom est la fin en capitales', () => {
  const n = s => evObj(`_recapNom(${JSON.stringify(s)})`);
  assert.deepStrictEqual(n('Jean-Marc DE LA TOUR'), { prenom: 'Jean-Marc', nom: 'DE LA TOUR' });
  assert.deepStrictEqual(n("Thi Mai N'GUYEN-LÉVY"), { prenom: 'Thi Mai', nom: "N'GUYEN-LÉVY" });
  assert.deepStrictEqual(n('ÉLODIE LEFÈVRE'), { prenom: 'ÉLODIE', nom: 'LEFÈVRE' });
  assert.deepStrictEqual(n('Hugo Petit'), { prenom: 'Hugo', nom: 'Petit' });
});

test('photos du récapitulatif : celle de chaque élève, ni le logo ni la silhouette commune', async () => {
  ev(CLASSE); await lire();
  const p = evObj(`(() => { const p = _recapPhotos(_recapRattache(getCls(), __lu, { 2: '+' })); return { ...p, items: p.items.map(x => [x.sid, x.page, x.jpeg[0], x.jpeg[1]]) }; })()`);
  assert.deepStrictEqual(p.items, [['a', 1, 0xFF, 0xD8], ['+2', 2, 0xFF, 0xD8]], 'Zoé MARTIN-ROUX, non rattachée, n\'en reçoit pas');
  assert.deepStrictEqual([p.defaut, p.illisibles], [2, 0]);
  // La photo choisie est bien celle de gauche (haute), pas le logo carré, même quand le PDF n'a qu'un élève.
  const un = ev(`(() => { const l = _recapRattache(getCls(), __lu, {})[0]; return _recapPhotos([l]).items[0].jpeg === l.photos[0].jpeg && l.photos.length === 2; })()`);
  assert.strictEqual(un, true);
});

test('un élève absent de la classe s\'ajoute sur demande, avec tout ce que porte sa page ; Ctrl+Z défait', async () => {
  ev(CLASSE); await lire();
  assert.deepStrictEqual(evObj(`_recapBilan(getCls(), __lu, {}).eleves`), [], 'rien d\'ajouté d\'office dans une classe déjà remplie');
  assert.deepStrictEqual(evObj(`_recapRattache(getCls(), __lu, {}).filter(l => !l.sid).map(l => [l.nom, _recapProches(getCls(), l).map(s => s.id)])`),
    [['Jean-Marc DE LA TOUR', []], ['Zoé MARTIN-ROUX', ['d']]], 'le nom proche est signalé, pas deviné');
  const avant = ev(`JSON.stringify(S.eleves)`);
  const r = evObj(`(() => { const b = _recapBilan(getCls(), __lu, { 2: '+' }); pushUndo(); const n = _recapAppliquer(b, ${TOUT});
    const s = S.eleves[n.ids.get('+2')]; return { n: n.eleves, s: { ...s, id: 0, obsMbn: s.obsMbn.map(o => [o.date, o.motif]) }, dans: getCls().eleves.length, prov: Object.keys(S.eleves).some(k => k.startsWith('+')) }; })()`);
  assert.strictEqual(r.n, 1); assert.strictEqual(r.dans, 5); assert.strictEqual(r.prov, false, 'aucun id provisoire dans les données');
  assert.deepStrictEqual([r.s.nom, r.s.prenom, r.s.naissance, r.s.regime, r.s.sortie, r.s.groupe, r.s.classe_id], ['DE LA TOUR', 'Jean-Marc', '2013-06-30', 'EXT', 'D1', 1, '5E']);
  assert.deepStrictEqual(r.s.obsMbn, [['2025-10-02', 'Bavardage']]);
  // Réimport : reconnu, plus rien à faire pour lui.
  assert.deepStrictEqual(evObj(`(() => { const b = _recapBilan(getCls(), __lu, {}); return [b.eleves.length, b.obs.nouveaux.length]; })()`), [0, 0]);
  ev(`undoLast()`);
  assert.strictEqual(ev(`JSON.stringify(S.eleves)`), avant);
});

test('ce qui diffère de l\'app est montré, jamais remplacé sans être coché ; les options s\'ajoutent', async () => {
  ev(CLASSE); await lire();
  ev(`S.eleves.a.joursDP = undefined; S.eleves.a.naissance = '2013-03-14'`);
  assert.deepStrictEqual(evObj(`_recapBilan(getCls(), __lu, {}).diff.map(d => [d.sid, d.champ, d.texte])`), [['a', 'regime', ev(`_regimeOf('DP').label`)], ['a', 'groupe', 'G2'], ['a', 'tags', '+ LATIN']]);
  ev(`(() => { const b = _recapBilan(getCls(), __lu, {}); _recapAppliquer(b, ${TOUT}); })()`);
  assert.deepStrictEqual(evObj(`[S.eleves.a.regime, S.eleves.a.groupe, S.eleves.a.tags.length]`), ['EXT', 1, 1], 'non coché : intact');
  ev(`(() => { const b = _recapBilan(getCls(), __lu, {}); _recapAppliquer(b, { ...${TOUT}, diff: new Set(b.diff.map(d => d.cle)) }); })()`);
  assert.deepStrictEqual(evObj(`[S.eleves.a.regime, S.eleves.a.groupe, S.eleves.a.tags.map(t => S.tags[t].abbr)]`), ['DP', 2, ['DNL', 'LATIN']]);
});

test('classe ouverte ≠ classe du PDF : signalé', async () => {
  ev(CLASSE); await lire();
  assert.strictEqual(ev(`_recapAutreClasse(getCls(), __lu)`), null);
  assert.strictEqual(ev(`_recapAutreClasse({ id: 'x_2', nom: '5ème E' }, __lu)`), null);
  assert.deepStrictEqual(evObj(`_recapAutreClasse({ id: '4B', nom: '4B' }, __lu)`), { label: '5E' });
});

test('écriture des photos : une photo déjà là est gardée, sauf demande ; dossier refusé = null', async () => {
  ev(`globalThis.__f = new Map([['a.jpg', 'ancienne'], ['b.jpg', 'ancienne']]); globalThis.Blob = globalThis.Blob || class { constructor(p) { this.p = p; } };
    globalThis.__d = { name: 'pj', getDirectoryHandle: async () => __d, async *entries() { for (const k of __f.keys()) yield [k, { kind: 'file' }]; },
      getFileHandle: async n => ({ createWritable: async () => ({ write: async () => { __f.set(n, 'nouvelle'); }, close: async () => {}, abort: async () => {} }) }) }`);
  ev(CLASSE);
  assert.strictEqual(await ev(`_recapPhotosEcrire([], new Set())`), null);
  const r = JSON.parse(await ev(`(async () => { pjDirHandle = __d; const j = new Uint8Array([255, 216]);
    const n = await _recapPhotosEcrire(['a', 'b', 'c'].map(sid => ({ sid, jpeg: j })), new Set(['b'])); pjDirHandle = null; return JSON.stringify([n, [...__f]]); })()`));
  assert.deepStrictEqual(r, [{ ok: 2, ko: 0, gardees: 1 }, [['a.jpg', 'ancienne'], ['b.jpg', 'nouvelle'], ['c.jpg', 'nouvelle']]]);
});

test('PDF puis Excel : l\'observation est complétée, pas ajoutée ; un doublon ancien se propose au retrait', async () => {
  ev(CLASSE); await lire();
  ev(`(() => { const b = _recapBilan(getCls(), __lu, {}); _recapAppliquer(b, ${TOUT}); })()`);
  const X = `[{ nom: 'x', sid: 'a', date: '2025-10-01', heure: '10:05', type: 'Observation négative', motif: 'BAVARDAGE', par: 'Mme Beta', info: 'Pendant le contrôle' },
    { nom: 'x', sid: 'a', date: '2025-10-01', heure: '14:00', type: 'Observation négative', motif: 'Bavardage', par: 'Mme Beta', info: '' }]`;
  const b = evObj(`_obsMbnBilan(getCls(), ${X})`);
  assert.deepStrictEqual([b.connus, b.completes.length, b.nouveaux.length, b.retirables.length], [1, 1, 1, 0], 'deux le même jour : une seule complétée, l\'autre est nouvelle');
  ev(`(() => { const b = _obsMbnBilan(getCls(), ${X}); _obsMbnAppliquer(b.nouveaux, [], b.completes); })()`);
  assert.deepStrictEqual(evObj(`_obsMbnOf('a').map(o => [o.heure, o.info])`), [['10:05', 'Pendant le contrôle'], ['14:00', '']]);
  assert.deepStrictEqual(evObj(`(b => [b.connus, b.completes.length, b.nouveaux.length, b.retirables.length])(_obsMbnBilan(getCls(), ${X}))`), [2, 0, 0, 0], 'réimport : rien');
  assert.strictEqual(ev(`_recapBilan(getCls(), __lu, {}).obs.nouveaux.length`), 0, 'et le PDF la reconnaît toujours');
  // Doublon laissé par une version antérieure : la plus pauvre se propose au retrait, des deux côtés.
  ev(`S.eleves.a.obsMbn = [{ id: 'pauvre', date: '2025-10-01', heure: '', type: 'Observation négative', motif: 'Bavardage', par: '', info: '' },
    { id: 'riche', date: '2025-10-01', heure: '10:05', type: 'Observation négative', motif: 'BAVARDAGE', par: 'Mme Beta', info: 'Pendant le contrôle' }]`);
  assert.deepStrictEqual(evObj(`_recapBilan(getCls(), __lu, {}).obs.retirables.map(x => x.ev.id)`), ['pauvre']);
  assert.deepStrictEqual(evObj(`_obsMbnBilan(getCls(), [${X.slice(1).split('},')[0]}}]).retirables.map(x => x.ev.id)`), ['pauvre']);
});

test('Plan de classe : un groupe et des options vides là-bas n\'effacent pas ceux d\'ici ; remplis, ils les remplacent', () => {
  const d = (groupe, tags) => `({ classes: { '6A': { id: '6A', nom: '6A', annee: '2026-27', eleves: ['e1'] } }, eleves: { e1: { id: 'e1', nom: 'VINCENT', prenom: 'Mathis', classe_id: '6A', groupe: ${groupe}, tags: ${tags}, pap: false } }, tags: { t1: { id: 't1', abbr: 'LATIN', name: 'Latin', color: '#112233' } } })`;
  ev(`S = _emptyState(); postLoadHook(); _pdcImport(${d(2, "['t1']")}, ['6A']); S.eleves.e1.pap = true;`);
  const g = ev(`_pdcImport(${d('null', '[]')}, ['6A']).gardes`);
  assert.deepStrictEqual(evObj(`[S.eleves.e1.groupe, S.eleves.e1.tags.length, S.eleves.e1.pap]`), [2, 1, false], 'les aménagements restent ceux de Plan de classe');
  assert.strictEqual(g, 2);
  ev(`S.eleves.e1.tags = [createTag('DNL').id]; _pdcImport(${d(1, "['t1']")}, ['6A'])`);
  assert.deepStrictEqual(evObj(`[S.eleves.e1.groupe, S.eleves.e1.tags.map(t => S.tags[t].abbr)]`), [1, ['LATIN']]);
});

test('💾 Données : sept imports en trois groupes ; dates perdues dans Sauvegarde, plus de rangée « Avis des collègues »', () => {
  const rub = k => ev(`(() => { _renderStorageGauge = () => {}; _donRub = '${k}'; const z = document.createElement('div'); _renderDonneesInner(z); return z.innerHTML; })()`);
  ev(CLASSE);
  const h = rub('imports');
  assert.strictEqual((h.match(/class="don-imp"/g) || []).length, 7);
  assert.deepStrictEqual([...h.matchAll(/class="don-imp-t">([^<]+)/g)].map(m => m[1]), ['La classe', 'La vie scolaire', 'Les résultats']);
  assert.ok(!h.includes('imp-file-recup') && rub('sauvegarde').includes('imp-file-recup'));
});
