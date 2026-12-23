// Audit du 2026-12-23, lot 6 : la fiche élève, ses voisins et les feuilles imprimées de l'onglet Élèves.
// Défilement, focus et fiche à côté de la liste se vérifient dans un vrai navigateur ; ici, ce qui se teste sans DOM.
const { test } = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness.js');
const app = loadApp();
const J = c => JSON.parse(app.__TESTEVAL(`JSON.stringify((() => { createDemo({ force: true }); undoStack.length = 0; _elevesFiltres.clear(); _eleveFilter = ''; eleveSort = { col: 'nom', dir: 1 };
  const cls = getCls(), ids = cls.eleves; ${c} })())`));

test('◀ ▶ gardent l\'ordre de l\'ouverture quand l\'élève sort du filtre « Sans bilan du conseil »', () => {
  const r = J(`for (const s of ids) { S.eleves[s].bilans = []; }
    _elevesFiltres.add('sansbilan'); if (!ELEVES_FILTRES.some(f => f.key === 'sansbilan')) { const f = ELEVES_FILTRES.find(f => /bilan/i.test(f.label)); _elevesFiltres.clear(); _elevesFiltres.add(f.key); }
    eleveSort = { col: 'prenom', dir: 1 };
    _ficheSid = _elevesRows(cls)[2].s.id; const avant = _ficheOrdre(cls).slice();
    const p = _periods(cls)[_carnetCurrentPeriodIdx(cls)];
    bilanAdd(_ficheSid, { date: p.end < _todayYmd() ? p.end : _todayYmd(), type: 'conseil', texte: 'écrit' });
    const sorti = !_elevesRows(cls).some(x => x.s.id === _ficheSid), apres = _ficheOrdre(cls).slice();
    _elevesFiltres.clear(); return { avant, apres, sorti, i: apres.indexOf(_ficheSid) };`);
  assert.ok(r.sorti, 'l\'élève doit quitter le filtre, sinon le test ne prouve rien');
  assert.deepStrictEqual(r.apres, r.avant);
  assert.strictEqual(r.i, 2);
});

test('liste imprimée : absences, contacts sans la colonne Remarque, tri et recherche en clair', () => {
  const r = J(`const sid = ids[0], p = _periods(cls)[_carnetCurrentPeriodIdx(cls)];
    S.eleves[sid].absMbn = [{ id: 'x', ts: 1, kind: 'absence', debut: p.start, hDebut: '', fin: p.start, hFin: '', motif: '', regul: true, valable: true, seances: 3, duree: 180, compte: true }];
    S.eleves[sid].journal = [{ id: 'j', ts: 1, date: p.start, type: 'appel', texte: 'CONTACTPAPIER' }];
    _prefs().elevesColsOff = []; eleveSort = { col: 'incidents', dir: 1 }; _eleveFilter = S.eleves[sid].nom;
    const tout = _elevesPrintHTML(cls); _prefs().elevesColsOff = ['rem']; const sansRem = _elevesPrintHTML(cls);
    _eleveFilter = ''; const t = x => typeof x === 'string' ? x : x.html; return { tout: t(tout), sansRem: t(sansRem), nom: _escName(S.eleves[sid].nom) };`);
  assert.match(r.tout, /<th[^>]*>Abs\./);
  assert.match(r.tout, /1 absence/);
  assert.doesNotMatch(r.tout, /<th[^>]*>Contacts/, 'déjà en tête de « Remarque · contacts »');
  assert.match(r.sansRem, /<th[^>]*>Contacts/);
  assert.match(r.tout, /tri : incidents/);
  assert.ok(r.tout.includes(`recherche : « ${r.nom} »`));
});

test('un moment décoché garde son bilan ET sa décision, à l\'écran comme sur le papier', () => {
  const r = J(`const sid = ids[0], p = _periods(cls)[0], stu = S.eleves[sid]; stu.bilans = []; stu.decisions = [];
    bilanAdd(sid, { date: p.start, type: 'miperiode', texte: 'BILMI' }); decisionSet(cls, sid, { type: 'miperiode', date: p.start }, 'DECMI');
    _prefs().chaleurMoments = { plus: [], moins: ['bil:miperiode:0'] };
    const col = _ficheMoments(cls).find(c => c.type === 'conseil');
    const n = _ficheMoments(cls).filter(c => c.type === 'miperiode' && c.pIdx === 0).length;
    return { n, ecran: _ficheBilansAutresListe(cls, stu, col), papier: _fichePrintHTML(cls, sid, col, { parts: ['bilans'] }) };`);
  assert.strictEqual(r.n, 0, 'le moment doit être masqué');
  for (const k of ['ecran', 'papier']) { assert.match(r[k], /BILMI/, k); assert.match(r[k], /DECMI/, k); }
});

test('une décision seule crée sa colonne de moment, et s\'imprime dans la liste', () => {
  const r = J(`for (const s of ids) { S.eleves[s].bilans = []; S.eleves[s].decisions = []; }
    const k = _carnetCurrentPeriodIdx(cls), p = _periods(cls)[k]; decisionSet(cls, ids[1], { type: 'miperiode', date: p.start }, 'DECSEULE');
    _prefs().elevesColsOff = []; const h = _elevesPrintHTML(cls);
    return { cols: _bilanColonnes(cls, k, null).map(c => c.type), papier: /DECSEULE/.test(typeof h === 'string' ? h : h.html) };`);
  assert.ok(r.cols.includes('miperiode'));
  assert.ok(r.papier);
});

test('la note portée sur un retour se lit sur la fiche et sur sa feuille', () => {
  const r = J(`const d = Object.values(S.documents).find(d => d.suiviRetour !== false && _docExpected(d).length), sid = _docExpected(d)[0].id;
    docSetNote(d, sid, 'NOTEDOC'); const col = _ficheMomentCourant(cls);
    _ficheSid = sid; return { papier: _fichePrintHTML(cls, sid, col, { parts: ['docs', 'papiers', 'documents'] }) };`);
  assert.match(r.papier, /NOTEDOC/);
});

test('mention sans bilan : dans la synthèse ; élève parti : dit sur la feuille du conseil', () => {
  const r = J(`const col = _chaleurMoments(cls).find(c => c.type === 'conseil'), p = _periods(cls)[col.pIdx], [a, b] = ids;
    S.eleves[a].bilans = []; S.eleves[a].mentions = [{ id: 'm', ts: 1, date: col.date, type: 'conseil', pos: 'felicitations', neg: [] }];
    S.eleves[b].departureDate = _ymdJourValide ? p.end : p.end;
    const syn = _periodePrintHTML(cls, col.pIdx, { type: 'conseil', col, blocs: _PERIODE_BLOCS.map(x => x.key) }), con = _conseilPrintHTML(cls, col);
    return { syn: syn.html, con: con.html, jour: _fmtDateFr(p.end).slice(0, 5) };`);
  assert.match(r.syn, /Proposé :<\/strong> Félicitations/);
  assert.ok(r.con.includes(`parti le ${r.jour}`));
});

test('la fiche se redessine quand on écrit ailleurs, une seule fois, et jamais pour ce qu\'elle vient d\'écrire', async () => {
  app.__TESTEVAL(`createDemo({ force: true }); globalThis.__n = 0; globalThis.__r = _ficheRender; globalThis.__g = document.getElementById;
    _ficheRender = () => { __n++; _ficheVuN = _saveN; }; _ficheSid = getCls().eleves[0];
    document.getElementById = id => id === 'mfiche' ? { classList: { contains: () => true }, contains: () => false } : __g.call(document, id);
    _ficheVuN = _saveN; save(); _ficheSuivre(); _ficheSuivre();`);
  await new Promise(r => setTimeout(r, 20));
  assert.strictEqual(app.__TESTEVAL('__n'), 1);
  app.__TESTEVAL(`save(); _ficheListe(); _ficheSuivre();`);
  await new Promise(r => setTimeout(r, 20));
  const n = app.__TESTEVAL('__n');
  app.__TESTEVAL('_ficheRender = __r; document.getElementById = __g;');
  assert.strictEqual(n, 1);
});
