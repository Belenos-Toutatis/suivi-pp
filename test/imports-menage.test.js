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

// ── L'export des punitions (v1.102.0) ── colonnes d'un vrai export, contenu INVENTÉ. 46288 = 23/09/2026, 46298 = 03/10/2026.
const TETE_PUN = ['Élève', 'Civilité', 'Classe', 'Type', 'Motif', 'Demandeur', "Date de l'événement", 'Programmation', 'Réalisation', 'Travail à faire', 'Commentaire', 'État'];
const PUN = [TETE_PUN,
  ['MARTIN Noé', 'M.', '5E', 'Retenue', 'Manquement au règlement intérieur', 'Vie scolaire', '46288', '30/09/2026 12:00 (1h)', 'Non réalisée', '; 0 pièces jointes', '', 'Non verrouillée'],
  ['MARTIN Noé', 'M.', '5E', 'Exclusion ponctuelle de cours', 'Insolence', 'BETA Claire', '46298', '', 'Réalisée', 'Copier la leçon ; 1 pièce jointe', 'Vu avec le CPE', 'Verrouillée'],
  ['DE LA TOUR Jean-Marc', 'M.', '5E', 'Retenue', 'Observations trop nombreuses', 'Vie scolaire', '46298', '07/10/2026 12:00 (1h);14/10/2026 12:00 (1h)', 'Non réalisée', '; 0 pièces jointes', '', 'Non verrouillée']];
const APPL = `{ obs: true, abs: true, retObs: new Set(), retAbs: new Set(), pun: new Set(b.pun.filter(x => !x.deja || x.maj).map(x => x.cle)), fiche: new Set(), diff: new Set() }`;

test('export des punitions : reconnu (jamais pris pour des observations), rangé en incidents avec date, état et commentaire', () => {
  ev(CLASSE); sb.__r = PUN;
  assert.strictEqual(ev(`_punMbnEst(__r)`), true);
  assert.strictEqual(ev(`_punMbnEst([['Élève','Civilité','Classe','Type','Motif','Demandeur','Donnée le','Informations complémentaires']])`), false, 'les observations gardent leur chemin');
  assert.strictEqual(ev(`_punMbnEst([['Élève','Classe','Régime de sortie']])`), false);
  const r = evObj(`(() => { const lu = _punMbnLire(__r), b = _recapBilan(getCls(), lu, { 2: '+' }); const n = _recapAppliquer(b, ${APPL});
    return { n: [n.eleves, n.pun, n.obs], noe: S.eleves.a.incidents.map(i => [i.date, i.type, i.objet, i.texte]), obs: _obsMbnOf('a').length, neuf: b.eleves[0], jm: S.eleves[n.ids.get('+2')].incidents[0].texte, civ: b.fiche.map(f => f.texte) }; })()`);
  assert.deepStrictEqual(r.n, [1, 3, 0]); assert.strictEqual(r.obs, 0);
  assert.deepStrictEqual(r.noe, [
    ['2026-09-23', 'retenue', 'Manquement au règlement intérieur', 'État : Non réalisée · Programmée : 30/09/2026 12:00 (1h) · Demandeur : Vie scolaire · D\'après l\'export des punitions de Mon Bureau Numérique.'],
    ['2026-10-03', 'exclusion_cours', 'Insolence', 'État : Réalisée · Travail : Copier la leçon · Commentaire : Vu avec le CPE · Demandeur : BETA Claire · D\'après l\'export des punitions de Mon Bureau Numérique.']]);
  assert.deepStrictEqual([r.neuf.nom, r.neuf.prenom], ['DE LA TOUR', 'Jean-Marc'], '« NOM Prénom » des tableurs');
  assert.match(r.jm, /Programmée : 07\/10\/2026 12:00 \(1h\), 14\/10\/2026 12:00 \(1h\)/);
  assert.deepStrictEqual(r.civ, ['M.', 'M.'], 'la civilité, seulement où elle manque');
});

test('punition déjà importée : l\'état se met à jour, votre texte reste ; un incident noté à la main n\'est pas touché', () => {
  ev(CLASSE); sb.__r = PUN;
  ev(`(() => { const b = _recapBilan(getCls(), _punMbnLire(__r), {}); _recapAppliquer(b, ${APPL}); S.eleves.a.incidents[0].texte = 'Mère prévenue. · ' + S.eleves.a.incidents[0].texte; })()`);
  const bil = `_recapBilan(getCls(), _punMbnLire(__r), {}).pun.filter(x => x.sid === 'a').map(x => [x.deja, !!x.maj])`;
  assert.deepStrictEqual(evObj(bil), [[true, false], [true, false]], 'même fichier : rien à faire');
  sb.__r = PUN.map((l, i) => i === 1 ? l.map(c => c === 'Non réalisée' ? 'Réalisée' : c) : l);
  assert.deepStrictEqual(evObj(bil), [[true, true], [true, false]]);
  const n = ev(`(() => { const b = _recapBilan(getCls(), _punMbnLire(__r), {}); return _recapAppliquer(b, ${APPL}).maj; })()`);
  assert.strictEqual(n, 1);
  assert.match(ev(`S.eleves.a.incidents[0].texte`), /^Mère prévenue\. · État : Réalisée · Programmée/);
  assert.strictEqual(ev(`S.eleves.a.incidents.length`), 2);
  assert.strictEqual(ev(`_recapTexteMaj('Noté par moi', 'État : Réalisée')`), null);
  // Le PDF, plus pauvre, n'efface pas la programmation venue du tableur.
  assert.strictEqual(ev(`_recapTexteMaj(S.eleves.a.incidents[0].texte, 'État : Réalisée · Demandeur : Vie scolaire · D\\'après le récapitulatif vie scolaire de Mon Bureau Numérique.')`), null);
});

test('« où le trouver dans MBN » : rappelé pour les chemins connus, rien d\'inventé pour les autres', () => {
  assert.match(ev(`_mbnOuHTML('punitions')`), /Vie scolaire ▸ Événements/);
  assert.match(ev(`_mbnOuHTML('observations')`), /Vie scolaire ▸ Événements/);
  assert.strictEqual(ev(`_mbnOuHTML('inconnu')`), '');
  const src = fs.readFileSync(path.join(__dirname, '..', 'suivi pp.html'), 'utf8');
  for (const k of ['recap', 'observations', 'punitions', 'regimes', 'bulletins', 'trombi', 'moyennes']) {
    assert.ok(src.includes(`_mbnOuHTML('${k}')`), k);
    assert.match(ev(`_mbnOuHTML('${k}')`), /▸/, k);
  }
});

test('moyennes en tableur : titres au-dessus de l\'en-tête sautés, mêmes notes que le CSV', () => {
  sb.__r = [['Synthèse 5E'], [], ['Nom et prénom de l\'élève', 'Périodes', 'MATHEMATIQUES(M. X)', 'Moy.'], ['MARTIN Noé', 'Semestre 1', '12.300000000000001', '11.5'], ['DURAND Léa', 'Semestre 1', 'Abs', '']];
  const p = evObj(`_moyParse(_moyRowsTexte(__r))`), c = evObj(`_moyParse("Nom et prénom de l'élève;Périodes;MATHEMATIQUES(M. X);Moy.\\nMARTIN Noé;Semestre 1;12,3;11,5\\nDURAND Léa;Semestre 1;Abs;")`);
  assert.ok(!p.error, p.error);
  assert.deepStrictEqual(p.rows.map(r => [r.nomAffiche, r.periode, r.notes, r.generale]), c.rows.map(r => [r.nomAffiche, r.periode, r.notes, r.generale]));
  assert.strictEqual(p.rows[0].generale, 11.5);
});
