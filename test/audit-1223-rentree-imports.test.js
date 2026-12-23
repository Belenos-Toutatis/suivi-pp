// Audit du 2026-12-23 — la rentrée suivante (une classe = un nom ET une année), un semestre bien entamé sans relevé, et les
// imports. Vus en échec sur la v1.107.0, sauf ceux marqués « garde » (`SUIVI_HTML=<ancienne version> node --test …`). Noms inventés.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness');

const sb = loadApp();
const ev = c => sb.__TESTEVAL(c);
const J = c => JSON.parse(ev(`JSON.stringify((() => { ${c} })())`));
// La 5C de 2026-27, trois élèves, un relevé ; on est en septembre 2027.
const RENTREE = `S = _emptyState(); postLoadHook(); undoStack.length = 0; _defaultSchoolYear = () => '2027-28'; _todayYmd = d => d ? new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) : '2027-09-02';
  _createClassBare('5C', '5C', '2026-27'); S.cur = '5C';
  for (const [id, n, p] of [['a', 'DURAND', 'Léa'], ['b', 'ROUX', 'Tom'], ['c', 'PETIT', 'Inès']]) { S.eleves[id] = { id, nom: n, prenom: p, classe_id: '5C', tags: [] }; S.classes['5C'].eleves.push(id); }
  S.releves['5C'] = { '2027-06-01': { date: '2027-06-01', ts: 1, counts: { a: 5, b: 2, c: 0 } } };`;
const APP = `const app = t => _impAnalyze(t, { defaultClassId: S.cur, skipDup: true });`;

test('rentrée : « 5C » se crée pour la nouvelle année, l\'ancienne garde son identifiant, ses élèves et ses relevés', () => {
  const r = J(`${RENTREE} const id = _classIdLibre('5C', '2027-28'); const c = _createClassBare(id, '5C', '2027-28');
    return { id: c.id, nom: c.nom, an: c.annee, vieux: S.classes['5C'].eleves.length, rel: _relDates('5C').length, relN: _relDates(c.id).length,
      meme: _classeDeLAn('5C', '2027-28').id, passe: _classeDeLAn('5C', '2026-27').id, trois: _classIdLibre('5C', '2027-28'), noms: [_classeNomAn('5C'), _classeNomAn(c.id)] };`);
  assert.deepStrictEqual(r, { id: '5C_2027', nom: '5C', an: '2027-28', vieux: 3, rel: 1, relN: 0, meme: '5C_2027', passe: '5C', trois: '5C_2027_2', noms: ['5C (2026-27)', '5C (2027-28)'] });
});

test('rentrée : la liste de la nouvelle classe crée une nouvelle 5C, et la vieille n\'est pas « à compléter »', () => {
  const r = J(`${RENTREE} ${APP} const R = app('Nom;Prénom;Classe\\nNOUVEAU;Alice;5C\\nRECENT;Bob;5e C\\nDURAND;Léa;5C');
    return { cibles: [...new Set(R.records.map(x => x.targetClassId))], ok: R.records.filter(x => x.ok).length, neuves: R.newClasses };`);
  assert.deepStrictEqual(r, { cibles: ['5C_2027'], ok: 3, neuves: { '5C_2027': '5C' } });
});

test('rentrée : une fois la nouvelle 5C créée, la colonne Classe « 5C » la désigne, pas celle de l\'an passé', () => {
  const r = J(`${RENTREE} ${APP} _createClassBare('5C_2027', '5C', '2027-28'); const R = app('Nom;Prénom;Classe\\nNOUVEAU;Alice;5C');
    return [R.records[0].targetClassId, Object.keys(R.newClasses).length, _trombiResolveClass('5e C')];`);
  assert.deepStrictEqual(r, ['5C_2027', 0, '5C_2027']);
});

test('garde : la liste de l\'année passée, réimportée, retrouve bien ses élèves', () => {
  const r = J(`${RENTREE} ${APP} const R = app('Nom;Prénom;Classe\\nDURAND;Léa;5C\\nROUX;Tom;5C\\nTARDIF;Zoé;5C');
    return [[...new Set(R.records.map(x => x.targetClassId))], R.records.filter(x => x.dup).length, Object.keys(R.newClasses).length];`);
  assert.deepStrictEqual(r, [['5C'], 2, 0]);
});

const PDC = `const d = { classes: { '5C': { id: '5C', nom: '5C', 'année': 2027, eleves: ['x1', 'a'] } }, eleves: { x1: { id: 'x1', nom: 'NOUVEAU', prenom: 'Alice' }, a: { id: 'a', nom: 'DURAND', prenom: 'Léa' } } };`;
test('rentrée : l\'import de Plan de classe crée la nouvelle 5C ; le redoublant y entre SANS sortir de celle de l\'an passé', () => {
  const r = J(`${RENTREE} ${PDC} d.classes['5C'].eleves.push('x2', 'x3'); d.eleves.x2 = { nom: 'RECENT', prenom: 'Bob' }; d.eleves.x3 = { nom: 'TARDIF', prenom: 'Zoé' };
    const an = _pdcAnalyze(d).classes[0], st = _pdcImport(d, ['5C']); const n = S.classes['5C_2027'];
    const st2 = _pdcImport(d, ['5C']);
    return { autre: an.autre, connus: an.nbKnown, vieux: S.classes['5C'].eleves, vieuxAn: S.classes['5C'].annee, neuf: n && n.eleves.length, an: n && n.annee, a: S.eleves.a.classe_id, cree: st.classes, re: [st2.classes, st2.eleves, st2.maj, n && n.eleves.length] };`);
  assert.deepStrictEqual(r, { autre: '2026-27', connus: 0, vieux: ['a', 'b', 'c'], vieuxAn: '2026-27', neuf: 4, an: '2027-28', a: '5C', cree: 1, re: [0, 0, 0, 4] });
});

test('garde : même classe, année mal réglée d\'un côté — la moitié des élèves y sont, c\'est une mise à jour', () => {
  const r = J(`${RENTREE} ${PDC} const st = _pdcImport(d, ['5C']); return [Object.keys(S.classes), st.classes, st.eleves, S.classes['5C'].eleves.length];`);
  assert.deepStrictEqual(r, [['5C'], 0, 1, 4]);
});

test('Plan de classe réimporté à l\'identique : « sans changement », pas « mis à jour »', () => {
  const r = J(`${RENTREE} ${PDC} d.classes['5C'].année = 2026; _pdcImport(d, ['5C']); const st = _pdcImport(d, ['5C']); return [st.maj, st.pareils];`);
  assert.deepStrictEqual(r, [0, 2]);
});

test('un semestre bien entamé sans relevé de carnet : Mi-S2 et Conseil S2 sont proposés ; début février, toujours S1', () => {
  const r = J(`${RENTREE} S.releves['5C'] = { '2027-01-26': { date: '2027-01-26', ts: 1, counts: { a: 1 } } }; const cls = S.classes['5C'], out = {};
    for (const j of ['2027-02-05', '2027-03-15']) { const t = _todayYmd; _todayYmd = d => d ? t(d) : j; out[j] = [_carnetCurrentPeriodIdx(cls), _chaleurMomentsTous(cls).some(c => c.key === 'bil:conseil:1')]; _todayYmd = t; }
    return out;`);
  assert.deepStrictEqual(r, { '2027-02-05': [0, false], '2027-03-15': [1, true] });
});

test('« Né(e) le » : une naissance, jamais une date d\'arrivée — sans titre non plus', () => {
  const r = J(`${RENTREE} ${APP} const f = t => { const x = app(t).records[0]; return [x.naissance, x.arrivalDate]; };
    return [f('Nom;Prénom;Né(e) le\\nBON;Eva;12/03/2014'), f('BON;Eva;12/03/2014\\nVAL;Max;01/05/2014'), f('Nom;Prénom;Inconnu\\nBON;Eva;03/09/2027')];`);
  assert.deepStrictEqual(r, [['2014-03-12', null], ['2014-03-12', null], [null, '2027-09-03']]);
});

test('une colonne LV2 ne remplace pas le prénom', () => {
  const r = J(`${RENTREE} ${APP} const f = t => app(t).records.map(x => x.nom + ' ' + x.prenom);
    return [f('Élève;Classe;LV2\\nMARTIN Zoé;5C;Allemand\\nBON Eva;5C;Espagnol'), f('Nom;Prénom;LV2\\nMARTIN;Zoé;Allemand\\nBON;Eva;Espagnol')];`);
  assert.deepStrictEqual(r, [['MARTIN Zoé', 'BON Eva'], ['MARTIN Zoé', 'BON Eva']]);
});

test('apostrophe droite ou courbe : le même élève', () => {
  const r = J(`${RENTREE} ${APP} S.eleves.a.nom = "D'ARC"; return [app('Nom;Prénom\\nD’ARC;Léa').records[0].dup, _pdcNorm('D’Arc') === _pdcNorm("D'ARC")];`);
  assert.deepStrictEqual(r, [true, true]);
});

test('« 5e C » alors que 5C existe : rien à créer', () => {
  const r = J(`${RENTREE} ${APP} _defaultSchoolYear = () => '2026-27'; const R = app('Nom;Prénom;Classe\\nBON;Eva;5e C'); return [R.records[0].targetClassId, R.newClasses];`);
  assert.deepStrictEqual(r, ['5C', {}]);
});

test('observations de plusieurs classes : l\'homonyme de 4B n\'entre pas dans la fiche de l\'élève de 5C', () => {
  const T = `const T = ['Élève', 'Classe', 'Type', 'Motif', 'Demandeur', 'Donnée le'], L = (c, m) => ['DURAND Léa', c, 'Observation', m, 'M. X', '02/03/2027 10:00'];
    const lire = rows => { document.getElementById = () => null; obsMbnFichier('x.xlsx', rows); return { n: _obsMbnImp.lignes.filter(l => l.sid === 'a').map(l => l.motif), hors: _obsMbnImp.hors, autre: _obsMbnImp.autre }; };`;
  const r = J(`${RENTREE} const g = document.getElementById; ${T} const out = [lire([T, L('5C', 'Bavardage'), L('4B', 'Retard')]), lire([T, L('4B', 'Retard')])]; document.getElementById = g; return out;`);
  assert.deepStrictEqual(r, [{ n: ['Bavardage'], hors: 1, autre: '' }, { n: ['Retard'], hors: 0, autre: '4B' }]);
});

test('Moyennes : l\'export des observations, des punitions ou une liste d\'élèves est refusé, avec l\'endroit où l\'importer', () => {
  const r = J(`${RENTREE} const f = t => (_moyParse(t).error || '');
    return [f('Élève;Classe;Type;Motif;Demandeur;Donnée le\\nDURAND Léa;5C;Observation;Bavardage;M. X;02/03/2027'), f("Élève;Civilité;Classe;Type;Motif;Demandeur;Date de l'événement;Programmation;Réalisation\\nDURAND Léa;Mme;5C;Retenue;Retard;M. X;02/03/2027;;"),
      f('Nom;Prénom;Commentaire\\nDURAND;Léa;bien'), f('Nom;Prénom;MATHS\\nDURAND;Léa;12')];`);
  assert.match(r[0], /observations.*Vie scolaire/); assert.match(r[1], /punitions.*Vie scolaire/); assert.match(r[2], /Aucune note/); assert.strictEqual(r[3], '');
});

test('« Importer des élèves » reconnaît un autre export de MBN à son en-tête', () => {
  const r = J(`${RENTREE} return [_exportQuoi(['Élève', 'Classe', 'Type', 'Motif', 'Donnée le']), _exportQuoi(["Nom et prénom de l'élève", 'Périodes', 'MATHS(M. X)', 'FRANÇAIS(Mme Y)', 'SVT(Mme Z)']), _exportQuoi(['Nom', 'Prénom', 'Classe', 'Date de naissance'])];`);
  assert.deepStrictEqual(r, ['observations', 'moyennes', '']);
});

test('Ctrl+Z redessine les revues d\'import ouvertes', () => {
  const r = J(`return ['mrecap', 'mobsmbn', 'mmbn', 'mbull', 'mi'].filter(k => typeof _MODAL_RERENDER[k] !== 'function');`);
  assert.deepStrictEqual(r, []);
});
