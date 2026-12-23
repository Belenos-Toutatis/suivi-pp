// Audit du 2026-12-23 — l’IA et les bulletins : les défauts confirmés. Vus en échec sur la v1.107.0, sauf « masquer » et le
// lot d’une version d’avant, qui gardent un acquis
// (`SUIVI_HTML=<ancienne version> node --test …`). Noms inventés.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness');

const sb = loadApp();
const ev = c => sb.__TESTEVAL(c);
const J = c => JSON.parse(ev(`JSON.stringify((() => { ${c} })())`));
const DEMO = `S = _emptyState(); postLoadHook(); createDemo({ force: true }); postLoadHook(); undoStack.length = 0; localStorage.removeItem(LS_IA_LOT); localStorage.removeItem(LS_RG);
  for (const k in _iaLotEtats) delete _iaLotEtats[k]; for (const k in _rgEtats) delete _rgEtats[k];
  if (!window.__gid) window.__gid = document.getElementById; window.__els = new Map();
  document.getElementById = id => { if (!__els.has(id)) __els.set(id, document.createElement('div')); return __els.get(id); };`;
// Une réponse où chaque texte dit pour QUI il a été écrit, d'après les numéros du moment.
const REP = `const rep = codes => JSON.stringify({ syntheses: Object.entries(codes).map(([sid, n]) => ({ eleve: '[Élève ' + n + ']', synthese: 'Travail VRAI:' + sid })) });
  const faux = l => l.filter(x => /VRAI:(\\w+)/.exec(x.texte)[1] !== x.sid).length;`;

test('synthèses de la classe : cocher puis décocher « Seulement… » entre la copie et le collage ne change AUCUN numéro', () => {
  const r = J(`${DEMO} ${REP} openSynthIAClasse('bil:conseil:0'); const avant = { ..._iaLot.codes }, t = rep(avant);
    iaLotSeulUI(true); iaLotSeulUI(false); _iaLot.rep = t; const R = _iaLotRevue(_iaLot);
    return { n: R.lignes.length, faux: faux(R.lignes), memes: JSON.stringify(avant) === JSON.stringify(_iaLot.codes) };`);
  assert.deepStrictEqual(r, { n: 25, faux: 0, memes: true });
});

test('au conseil, « sans synthèse » veut dire sans BILAN : les dix rangés ne sont pas redemandés, et rien ne change de main', () => {
  const r = J(`${DEMO} ${REP} const cls = getCls(), col = _chaleurMomentsTous(cls).find(c => c.key === 'bil:conseil:0');
    cls.eleves.forEach(s => { S.eleves[s].bilans = []; S.eleves[s].synthIA = []; });
    openSynthIAClasse(col.key); const dix = cls.eleves.slice(0, 10), t = rep(Object.fromEntries(dix.map(s => [s, _iaLot.codes[s]])));
    dix.forEach(s => bilanAdd(s, { date: col.date, type: 'conseil', texte: 'Écrit.' })); _iaLot.rep = t;
    iaLotSeulUI(true); const R = _iaLotRevue(_iaLot);
    return { demandes: _iaLotSections(_iaLot.txt).eleves.length, faux: faux(R.lignes), lus: R.lignes.length, manquent: R.manquants.length };`);
  assert.deepStrictEqual(r, { demandes: 15, faux: 0, lus: 10, manquent: 15 });
});

test('un autre moment ouvert, puis la page rechargée : les numéros du premier lot sont encore là', () => {
  const r = J(`${DEMO} openSynthIAClasse('bil:conseil:0'); const a = JSON.stringify(_iaLot.codes); openSynthIAClasse('bil:miperiode:0');
    for (const k in _iaLotEtats) delete _iaLotEtats[k]; openSynthIAClasse('bil:conseil:0'); return a === JSON.stringify(_iaLot.codes);`);
  assert.strictEqual(r, true);
});

test('un lot gardé par une version d\'avant (une seule entrée) se relit', () => {
  const r = J(`${DEMO} const c = Object.fromEntries(getCls().eleves.map((s, i) => [s, 25 - i]));
    localStorage.setItem(LS_IA_LOT, JSON.stringify({ cid: S.cur, colKey: 'bil:conseil:0', codes: c, table: { jetons: {}, par: {} }, ts: 1 }));
    openSynthIAClasse('bil:conseil:0'); return getCls().eleves.every(s => _iaLot.codes[s] === c[s]);`);
  assert.strictEqual(r, true);
});

test('remarques générales : la page rechargée entre la copie et le collage garde les numéros', () => {
  const r = J(`${DEMO} openRemarques(null, 'bil:conseil:0'); const a = JSON.stringify(_rg.codes); _rg = null;
    for (const k in _rgEtats) delete _rgEtats[k]; openRemarques(null, 'bil:conseil:0'); return a === JSON.stringify(_rg.codes);`);
  assert.strictEqual(r, true);
});

const NOMS = (nom, prenom) => `${DEMO} const cls = getCls(), stu = S.eleves.demo_e01, cam = S.eleves.demo_e02; Object.assign(cam, { nom: ${JSON.stringify(nom)}, prenom: ${JSON.stringify(prenom)} });
  const pers = _iaPersonnes(cls, stu), ps = t => _iaPseudo(t, { personnes: pers });`;

test('anonymat : l\'apostrophe courbe, le nom sans apostrophe et le nom d\'un seul tenant sont remplacés', () => {
  for (const [nom, formes] of [["N'DIAYE", ['N’Diaye', "N'Diaye", 'NDiaye', 'N Diaye', 'ndiaye']], ['BEN ALI', ['Benali', 'Ben Ali', 'BEN-ALI']], ['LE GALL', ['Legall', 'Le Gall']], ["D'ANGELO", ['D’Angelo', 'Dangelo']]])
    for (const f of formes) {
      const t = J(`${NOMS(nom, 'Awa')} return ps(${JSON.stringify(f + ' bavarde, dit ' + f + '.')}).texte;`);
      assert.match(t, /^\[[^\]]+\] bavarde, dit \[[^\]]+\]\.$/, f);
    }
});

test('un mot courant qui est aussi un nom reste (« un petit relâchement »), mais il est signalé ; le nom avec sa majuscule part masqué', () => {
  const r = J(`${NOMS('PETIT', 'Lucas')} const t = 'Un petit relâchement, dit à Petit et à lucas petit.', x = ps(t);
    return { envoye: x.texte, rendu: _iaRestaure(x.texte, x.table), signale: _iaCommuns(t, pers, new Set()).map(s => s.mot + s.n) };`);
  assert.match(r.envoye, /^Un petit relâchement, dit à \[Nom de camarade 1\] et à \[Camarade 1\]\.$/);
  assert.match(r.rendu, /^Un petit relâchement, dit à Petit et à Lucas\.$/);
  assert.deepStrictEqual(r.signale, ['petit1']);
});

test('« masquer » remplace un mot courant quand l\'utilisateur le demande', () => {
  assert.strictEqual(J(`return _iaPseudo('petit bavarde', { personnes: [{ id: 'm:petit', famille: '[Nom {n}]', retour: 'petit', formes: ['petit'], force: true }] }).texte;`), '[Nom 1] bavarde');
});

test('« Mme Martin » revient « Mme Martin », pas avec le prénom du camarade MARTIN Léo', () => {
  assert.strictEqual(J(`${NOMS('MARTIN', 'Léo')} const x = ps('Vu Mme Martin le 12.'); return _iaRestaure(x.texte, x.table);`), 'Vu Mme Martin le 12.');
});

test('au retour, l\'élision suit le prénom remis', () => {
  const r = J(`const T = { jetons: { '[Élève 1]': { retour: 'Emma', vus: {} }, '[Élève 2]': { retour: 'Lucas', vus: {} }, '[Élève 3]': { retour: 'Élodie', vus: {} }, '[Élève 4]': { retour: 'Hugo', vus: {} } } };
    return ['Les résultats de [Élève 1]', 'Il faut que [Élève 1] ose', 'lorsque [Élève 3] veut', "l'attention d'[Élève 2]", "qu'[Élève 2] progresse", "L'[Élève 2] travaille", 'de [Élève 4]', 'le monde [Élève 1]', 'De [Élève 1]'].map(t => _iaRestaure(t, T));`);
  assert.deepStrictEqual(r, ["Les résultats d'Emma", "Il faut qu'Emma ose", "lorsqu'Élodie veut", "l'attention de Lucas", 'que Lucas progresse', 'Lucas travaille', 'de Hugo', 'le monde Emma', "D'Emma"]);
});

test('ton des avis : un passage qui contient un nom remplacé est retrouvé dans le texte', () => {
  const r = J(`${NOMS('PETIT', 'Lucas')} const t = 'Bavarde avec Lucas Petit, puis avec PETIT encore.', x = ps(t), j = x.texte;
    return [j.slice(0, j.indexOf(',')), j.slice(j.indexOf('puis'))].map(e => { const p = _tonTrouve(t, e, 0, x.table); return p && t.slice(...p); });`);
  assert.deepStrictEqual(r, ['Bavarde avec Lucas Petit', 'puis avec PETIT encore.']);
});

test('la consigne : un vrai nom est vu avant de partir ; la consigne proposée ne dit rien', () => {
  const r = J(`${DEMO} const n = S.eleves[getCls().eleves[3]].nom, out = {}; let conf = null, suites = 0; const _u = _uiConfirm; _uiConfirm = o => { conf = o; };
    out.rien = Object.keys(CONSIGNES).map(k => _consigneNoms(k)); _consigneOk('remarque', () => suites++); out.avant = suites;
    for (const [k, p] of [['remarque', 'rgConsigne'], ['eleve', 'iaConsigne'], ['classe', 'iaConsigneClasse'], ['synthese', 'iaConsigneSynthClasse']]) { _prefs()[p] = 'Exemple : ' + n + ' travaille bien, comme Zébulon.'; out[k] = _consigneNoms(k).length; }
    _consigneOk('remarque', () => suites++); out.bloque = suites; out.message = conf && conf.message.includes(n); conf.onOk(); _consigneOk('remarque', () => suites++); out.apres = suites; _uiConfirm = _u; return out;`);
  assert.deepStrictEqual(r, { rien: [[], [], [], []], avant: 1, remarque: 2, eleve: 2, classe: 2, synthese: 2, bloque: 1, message: true, apres: 3 });
});

test('expression interdite : le mot entier seulement', () => {
  const r = J(`const a = t => _rgAlertes({ prenom: 'Emma' }, { corps: t }, t, 900, ['retravail', 'manque de sérieux']).filter(x => x.startsWith('expression')).length;
    return [a('Emma doit retravailler ses leçons.'), a('Emma : un retravail est attendu.'), a('Emma montre un manque de sérieux.')];`);
  assert.deepStrictEqual(r, [0, 1, 1]);
});

test('remarques : un texte corrigé à la main survit à la fermeture, sans gêner la demande d\'un seul élève', () => {
  const r = J(`${DEMO} openRemarques(null, 'bil:conseil:0'); _rg.txt += '\\nMA CORRECTION'; _rg.modifie = true; _rg = null;
    openRemarques('demo_e01', 'bil:conseil:0'); const un = [_iaLotSections(_rg.txt).eleves.length, _rg.txt.includes('MA CORRECTION')]; _rg = null;
    openRemarques(null, 'bil:conseil:0'); const tous = [_iaLotSections(_rg.txt).eleves.length, _rg.txt.includes('MA CORRECTION'), _rg.modifie]; rgRefaireUI; return { un, tous };`);
  assert.deepStrictEqual(r, { un: [1, false], tous: [25, true, true] });
});

test('remarques : la fenêtre fermée pendant une retouche ne perd pas la réponse payée', async () => {
  ev(`${DEMO} openRemarques(null, 'bil:conseil:0'); window.__st = _rg; _rgEl(_rg, 'demo_e01').v = [{ corps: 'Nathan travaille.', pos: '', neg: [], motif: '', de: 'ia' }]; _rg.relus.demo_e01 = '### x';
    window.__env = _iaEnvoyer; window.__cle = _iaCle; _iaCle = () => 'sk-test'; window.__pret = null;
    _iaEnvoyer = () => new Promise(r => { __pret = () => r({ ..._iaFluxInit(), stop: 'end_turn', texte: JSON.stringify({ remarques: [{ eleve: '[Élève ' + __st.codes.demo_e01 + ']', remarque: 'Mieux.', positif: 'aucune', motif: '' }] }) }); });
    window.__p = _rgRetoucherOk ? _rgRetoucherOk('demo_e01', 'Plus court.') : null; _rg = null; __pret();`);
  await ev('__p');
  assert.deepStrictEqual(J(`_iaEnvoyer = __env; _iaCle = __cle; return __st.el.demo_e01.v.map(v => v.corps);`), ['Nathan travaille.', 'Mieux.']);
});

test('surcharge en plein flux : dite en français', () => {
  assert.match(J(`return _iaFlux(_iaFluxInit(), { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } }).erreur;`), /surchargé/);
});

test('bulletin annoté : la page ajoutée porte le nom de l\'élève', () => {
  assert.strictEqual(J(`const pg = { x0: 0, y0: 0, x1: 595, y1: 842 }; return _bulCadre(pg, 14, 'Texte.', 9, 'Appréciation générale proposée — BONNET Mehdi').ops.includes(_bulHex('Appréciation générale proposée — BONNET Mehdi')) && _bulCadre(pg, 14, 'Texte.', 9).ops.includes(_bulHex('Appréciation générale proposée'));`), true);
});
