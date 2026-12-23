// Audit du 2026-12-23 — élection des délégués : les défauts confirmés, corrigés. Un test par défaut, vu en
// échec sur la version d'avant (`SUIVI_HTML=… node --test`). Noms inventés. Ce qui relève de la géométrie ou du
// clavier a été vérifié dans un vrai Chrome ; ici, la règle ou la donnée qui le garantit.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./harness.js');

const app = loadApp();
const ev = c => app.__TESTEVAL(c);
const J = c => JSON.parse(ev(`JSON.stringify((() => { ${c} })())`));
const SRC = fs.readFileSync(process.env.SUIVI_HTML || path.join(__dirname, '..', 'suivi pp.html'), 'utf8');

// Une classe de 12 élèves, une élection en un siège après l'autre, quatre candidats sans binôme. `lire(ti, [A, B, null…])` :
// des bulletins lus (null = blanc). Un seul toast à l'écran : `toasts` les garde tous.
const SETUP = `S = _emptyState(); postLoadHook();
  S.classes['5C'] = { id: '5C', nom: '5C', annee: '2026-27', eleves: [], ord: 0 }; S.cur = '5C';
  const noms = [['Oriane','VALCOURT','F'],['Basile','TERNOIS','M'],['Oriane','QUILLET','F'],['Malo','ESTREVEL','M'],['Maria Alba','RONCEVAL','F'],['Côme','BRISSAND','M'],['Nour','HAMELOT','F'],['Ulysse','FERRAC','M'],['Lison','GUERVEN','F'],['Timéo','OSMOND','M'],['Aya','LORMEL','F'],['Eloi','PRADIER','M']];
  noms.forEach(([prenom, nom, civilite], i) => { const id = 's' + (i + 1); S.eleves[id] = { id, nom, prenom, civilite, naissance: '2014-0' + (1 + i % 9) + '-1' + (i % 9), classe_id: '5C', tags: [] }; S.classes['5C'].eleves.push(id); });
  postLoadHook(); undoStack.length = 0; redoStack.length = 0;
  const toasts = []; toast = m => { toasts.push(String(m)); };
  const el = electionCreate('5C', { date: '2026-10-06', binome: false, nbSupplants: 0 });
  const [A, B, C, D] = ['s1', 's2', 's3', 's4'].map(s => electionAddCandidat(el, s, null).id);
  _elView = el.id; _elProject = false;
  const lire = (ti, l) => { electionPreparerBulletins(el, ti, l.length); l.forEach((v, i) => electionSetBulletin(el, ti, i + 1, v ? { voix: [].concat(v) } : { lu: true })); };
`;
// Le HTML de l'écran de l'élection.
const ECRAN = `const ecran = () => { const b = { innerHTML: '', style: { setProperty() {} }, querySelector: () => null, querySelectorAll: () => [] }; const g = document.getElementById; document.getElementById = id => id === 'delegues-body' ? b : g.call(document, id); try { renderDelegues(); } finally { document.getElementById = g; } return b.innerHTML; };`;

// ── n° 1 ──
test('n° 1 — un tour clos par erreur se rouvre tant que rien n\'est lu dans le suivant (lignes « à lire » comprises)', () => {
  const r = J(`${SETUP} ${ECRAN}
    lire(0, [A, A, A, B, B]); electionCloreTour(el, 0);
    const suivant = { n: el.tours.length, elus: el.elus.titulaires.length };
    electionPreparerBulletins(el, 1, 5);
    const bouton = /Rouvrir le tour précédent/.test(ecran());
    electionRouvrir(el);
    const rouvert = { n: el.tours.length, clos: el.tours[0].clos, elus: el.elus.titulaires.length, lus: el.tours[0].bulletins.filter(b => b.lu !== false).length };
    electionCloreTour(el, 0); electionPreparerBulletins(el, 1, 5); electionSetBulletin(el, 1, 1, { voix: [B] });
    return { suivant, bouton, rouvert, apresLecture: /Rouvrir le tour précédent/.test(ecran()) };`);
  assert.deepStrictEqual(r.suivant, { n: 2, elus: 1 });
  assert.ok(r.bouton, 'le bouton est proposé');
  assert.deepStrictEqual(r.rouvert, { n: 1, clos: false, elus: 0, lus: 5 });
  assert.strictEqual(r.apresLecture, false, 'un bulletin lu dans le tour suivant : plus proposé');
});

test('n° 1 — rouvrir emporte ce qui avait été fait dans le tour vierge : retraits et nom écrit', () => {
  const r = J(`${SETUP}
    lire(0, [A, A, A, B, B]); electionCloreTour(el, 0);
    electionRetirer(el, C); electionAddEcrit(el, 's9');
    electionRouvrir(el);
    return { n: el.tours.length, retire: _elCand(el, C).retire, cands: el.candidats.length };`);
  assert.deepStrictEqual(r, { n: 1, retire: false, cands: 4 });
});

test('n° 1 — les bulletins d\'un tour clos restent consultables, en lecture seule — jamais sur l\'écran projeté', () => {
  const r = J(`${SETUP} ${ECRAN}
    lire(0, [A, A, B, null, A]); electionSetBulletin(el, 0, 3, { nul: true, motifNul: 'dessin <b>' }); electionCloreTour(el, 0);
    const h = ecran(); _elProject = true; const p = ecran(); _elProject = false;
    const t = (h.match(/<table class="dt trace-table">[\\s\\S]*?<\\/table>/) || [''])[0];
    return { lignes: (t.match(/<tr class=/g) || []).length, coches: (t.match(/✓/g) || []).length, saisie: /<input|<button/.test(t), motif: t.includes('dessin &lt;b&gt;'), projete: /trace-table|bul-n/.test(p) };`);
  assert.deepStrictEqual(r, { lignes: 5, coches: 4, saisie: false, motif: true, projete: false });
});

// ── n° 2 ──
test('n° 2 — candidature retirée entre deux tours : plus de colonne au suivant ; ↺ la remet à sa place', () => {
  const r = J(`${SETUP}
    lire(0, [A, A, B, B, C, C]); electionCloreTour(el, 0);               // personne : second tour
    electionPreparerBulletins(el, 1, 6);
    const html = _elRenderCandidats(el, el.tours[1]);
    const avant = el.tours[1].candidats.slice();
    electionRetirer(el, B); const sans = el.tours[1].candidats.slice();
    electionRetirer(el, B); const remis = el.tours[1].candidats.slice();
    return { bouton: /electionRetirerUI\\(/.test(html), sans: !sans.includes(B) && sans.length === avant.length - 1, remis: JSON.stringify(remis) === JSON.stringify(avant), trace: 'retires' in el.tours[1] };`);
  assert.deepStrictEqual(r, { bouton: true, sans: true, remis: true, trace: false });
});

test('n° 2 — retirée alors que des bulletins sont lus : la colonne et les voix restent, marquées « (retirée) » partout', () => {
  const r = J(`${SETUP}
    lire(0, [A, A, A, C, C]); electionRetirer(el, C);
    const grille = _elRenderDepouillement(el, 0), graph = _elRenderChart(el, _elLive(el, 0));
    electionCloreTour(el, 0);
    return { col: el.tours[0].candidats.includes(C), grille: /\\(retirée\\)<\\/span><\\/th>/.test(grille), graph: /QUILLET <span class="tb-hint">\\(retirée\\)/.test(graph), res: /\\(retirée\\)/.test(_elRenderResultats(el)) };`);
  assert.deepStrictEqual(r, { col: true, grille: true, graph: true, res: true });
});

test('n° 2 — toutes les candidatures d\'un tour retirées : il se clôt sur un siège vacant, sans blocage', () => {
  const r = J(`${SETUP}
    lire(0, [A, A, A, B, B]); electionCloreTour(el, 0); electionPreparerBulletins(el, 1, 5);
    for (const id of [B, C, D]) electionRetirer(el, id);
    const h = _elRenderDepouillement(el, 1), w = electionCloreTour(el, 1);
    return { bouton: /electionCloreUI\\(\\)/.test(h), bloque: w.bloque, clos: el.clos, elus: el.elus.titulaires.length };`);
  assert.deepStrictEqual(r, { bouton: true, bloque: false, clos: true, elus: 1 });
});

// ── n° 3 ──
test('n° 3 — « + Nouveau nom » vise le bulletin en cours de lecture, pas le dernier préparé', () => {
  const r = J(`${SETUP}
    electionPreparerBulletins(el, 0, 12); [A, B, A].forEach((v, i) => electionSetBulletin(el, 0, i + 1, { voix: [v] }));
    const vus = []; const qs = document.querySelector, qa = document.querySelectorAll, g = document.getElementById;
    document.getElementById = id => id === 'el-ecrit' ? { value: 's9' } : g.call(document, id);
    document.querySelector = s => { if (/last-child/.test(s)) vus.push(12); return null; };
    document.querySelectorAll = s => { const m = /data-n="(\\d+)"/.exec(s); if (m) vus.push(+m[1]); return []; };
    globalThis.CSS = { escape: x => x };
    try { electionAddEcritUI(); } finally { document.querySelector = qs; document.querySelectorAll = qa; document.getElementById = g; }
    return vus;`);
  assert.deepStrictEqual(r, [4]);
});

test('n° 3 — deux noms par bulletin : une ligne commencée (un nom sur deux) reste le bulletin en cours', () => {
  const r = J(`${SETUP}
    el.nomsParBulletin = 2; electionPreparerBulletins(el, 0, 8);
    electionSetBulletin(el, 0, 1, { voix: [A, B] }); electionSetBulletin(el, 0, 2, { voix: [A] });
    _elLigneVue({ target: { dataset: { n: '2' } } }); const commencee = _elBulletinCourant(el);
    electionSetBulletin(el, 0, 2, { voix: [A, B] }); const finie = _elBulletinCourant(el);
    return { commencee, finie };`);
  assert.deepStrictEqual(r, { commencee: 2, finie: 3 });
});

// ── n° 4, n° 5 ──
test('n° 4 — 📽 Projeter : la barre ne colle plus, la page part du haut et retrouve sa place au retour', () => {
  assert.match(SRC, /body\.el-projecting \.el-head \{[^}]*position: static/);
  const r = J(`${SETUP} ${ECRAN}
    const vus = [], s0 = window.scrollTo; window.scrollTo = (x, y) => { vus.push(y); }; window.scrollY = 775;
    elProjeterUI(); const barre = (ecran().match(/<div class="tb no-print el-head">[\\s\\S]*?<\\/div>/) || [''])[0]; window.scrollY = 0; elProjeterUI();
    window.scrollTo = s0;
    return { vus, revenir: /Revenir à la saisie/.test(barre), titre: /VALCOURT|Élection des délégués/.test(barre), projete: _elProject };`);
  assert.deepStrictEqual(r, { vus: [0, 775], revenir: true, titre: false, projete: false });
});

test('n° 5 — l\'axe du graphique est dans la même grille à trois colonnes que les barres', () => {
  assert.doesNotMatch(SRC, /calc\(1\.1fr\)/, 'une marge en `fr` est invalide : toute la déclaration tombait');
  const cols = sel => { const m = [...SRC.matchAll(/^([^\n{}]*)\{([^}]*grid-template-columns:\s*([^;]+);[^}]*)\}/gm)].filter(x => x[1].split(',').some(y => y.trim() === sel)); return m.map(x => x[3]); };
  assert.deepStrictEqual(cols('.el-axis'), cols('.el-row')); assert.strictEqual(cols('.el-axis').length, 1);
  assert.deepStrictEqual(cols('.el-right.big .el-axis'), cols('.el-right.big .el-row')); assert.strictEqual(cols('.el-right.big .el-axis').length, 1);
  const h = J(`${SETUP} lire(0, [A, A, B]); return _elRenderChart(el, _elLive(el, 0));`);
  assert.match(h, /<div class="el-axis"><div class="el-axis-p"><span>0<\/span>/);
});

// ── n° 6, n° 7 ──
test('n° 6 — plus de bulletins que d\'inscrits : dit au compte de l\'urne, à la clôture et dans les résultats, sans bloquer', () => {
  const r = J(`${SETUP}
    let msg = ''; _uiConfirm = o => { msg = o.message; };
    electionUrneUI(0, '14'); const urne = toasts.slice();
    const grille = _elRenderDepouillement(el, 0);
    lire(0, Array(14).fill(A)); electionCloreUI();
    const w = electionCloreTour(el, 0);
    electionUrneUI(1, '12'); const juste = toasts.slice(urne.length);
    return { urne: urne.some(t => /plus de votants que d'inscrits/.test(t)), grille: /plus que les 12 inscrits/.test(grille), confirme: /14 bulletins pour 12 inscrits/.test(msg), bloque: w.bloque, averti: w.warnings.some(t => /14 bulletins pour 12 inscrits/.test(t)), res: /plus que les 12 inscrits/.test(_elRenderResultats(el)), juste: juste.some(t => /plus de votants/.test(t)) };`);
  assert.deepStrictEqual(r, { urne: true, grille: true, confirme: true, bloque: false, averti: true, res: true, juste: false });
});

test('n° 7 — les observations se saisissent (élection ouverte ou close), s\'impriment au PV, et se figent avec le PV signé', () => {
  const r = J(`${SETUP} ${ECRAN}
    const ouverte = /id="el-note"/.test(ecran());
    lire(0, [A, A, A, B, B]); electionCloreTour(el, 0); lire(1, [B, B, B, C, C]); electionCloreTour(el, 1);
    const close = el.clos && /id="el-note"/.test(ecran());
    const n0 = undoStack.length; _elMut(e => electionSetNote(e, ' Un bulletin <trouvé>\\nsous la table. '), false); const cran = undoStack.length - n0;
    _elMut(e => electionSetNote(e, el.note), false); const sansEffet = undoStack.length - n0 - cran;
    const pa = { innerHTML: '', querySelector: () => null }, g = document.getElementById; document.getElementById = id => id === 'pa' ? pa : g.call(document, id);
    try { electionPrintPV(); } finally { document.getElementById = g; }
    el.pv = { nom: 'pv.pdf', fichier: 'pv.pdf', taille: 1 };
    const refus = electionSetNote(el, 'autre'), h = ecran();
    return { ouverte, close, cran, sansEffet, note: el.note, pv: pa.innerHTML.includes('Un bulletin &lt;trouvé&gt;\\nsous la table.'), refus, fige: !/id="el-note"/.test(h) && /ne se modifient plus/.test(h) };`);
  assert.deepStrictEqual(r, { ouverte: true, close: true, cran: 1, sansEffet: 0, note: 'Un bulletin <trouvé>\nsous la table.', pv: true, refus: false, fige: true });
});

test('n° 2 et 7 — un fichier altéré : `note` et `retires` sont ramenés à leur type, des données saines ne changent pas', () => {
  const r = J(`${SETUP}
    lire(0, [A, A, B, B, C, C]); electionCloreTour(el, 0); electionRetirer(el, B); el.note = 'Rien à signaler';
    const sain = JSON.stringify(S.elections); _sanitizeImbrique(); const intact = JSON.stringify(S.elections) === sain;
    el.note = { x: 1 }; el.tours[1].retires = [null, 'x', { id: 3 }, { id: 'c9', i: '<b>' }]; el.tours[0].retires = 'zut'; _sanitizeImbrique();
    return { intact, note: el.note, r1: el.tours[1].retires, r0: 'retires' in el.tours[0] };`);
  assert.deepStrictEqual(r, { intact: true, note: '', r1: [{ id: 'c9', i: 99 }], r0: false });
});

// ── n° 8 ──
test('n° 8 — deux candidats au même prénom se distinguent dans la grille ; un prénom composé n\'est pas coupé', () => {
  const r = J(`${SETUP}
    const E = electionAddCandidat(el, 's5', null).id;
    lire(0, [A]);
    const th = [..._elRenderDepouillement(el, 0).matchAll(/<\\/span>([^<]*)<\\/th>/g)].map(m => m[1]);
    const p = l => Object.values(_elPrenoms(l.map((nomTitulaire, i) => ({ id: 'x' + i, nomTitulaire }))));
    return { th, proches: p(['Zoé MARTEL', 'Zoe MARCHAIS', 'Paul Henri VAUX']), memes: p(['Zoé MARTEL', 'Zoé MARTEL']), prefixe: p(['Zoé MAR', 'Zoé MARTEL']) };`);
  assert.deepStrictEqual(r.th, ['Oriane V.', 'Basile', 'Oriane Q.', 'Malo', 'Maria Alba']);
  assert.deepStrictEqual(r.proches, ['Zoé MART.', 'Zoe MARC.', 'Paul Henri']);
  assert.deepStrictEqual(r.memes, ['Zoé MARTEL (1)', 'Zoé MARTEL (2)']);
  assert.strictEqual(new Set(r.prefixe).size, 2);
});

// ── n° 9 ──
test('n° 9 — deux élections closes le même jour : la dernière créée désigne les délégués', () => {
  const r = J(`${SETUP}
    delete S.elections['5C'][el.id];
    const mk = (id, sid) => { const e = electionCreate('5C', { date: '2026-10-06', nbTitulaires: 1, binome: false, nbSupplants: 0 }); delete S.elections['5C'][e.id]; e.id = id; S.elections['5C'][id] = e; const c = electionAddCandidat(e, sid, null).id; electionAddBulletin(e, 0, [c]); electionCloreTour(e, 0); };
    mk('el_1791270000000_9', 's1'); mk('el_1791273600000_2', 's2');
    const deux = [_delegueOf('s1'), _delegueOf('s2')];
    S.elections['5C'] = Object.fromEntries(Object.entries(S.elections['5C']).reverse()); const ordre = [_delegueOf('s1'), _delegueOf('s2')];
    S.elections['5C'] = {}; mk('a', 's1'); mk('b', 's2'); const sansInstant = [_delegueOf('s1'), _delegueOf('s2')];
    S.elections['5C'].b.date = '2026-10-05'; const date = [_delegueOf('s1'), _delegueOf('s2')];
    return { deux, ordre, sansInstant, date };`);
  assert.deepStrictEqual(r, { deux: [null, 'titulaire'], ordre: [null, 'titulaire'], sansInstant: [null, 'titulaire'], date: ['titulaire', null] });
});

// ── n° 10 ──
test('n° 10 — « ✓ élu » n\'est pas projeté pour un nom écrit qui n\'a pas encore accepté', () => {
  const r = J(`${SETUP}
    electionPreparerBulletins(el, 0, 10); const X = electionAddEcrit(el, 's9').id;
    for (let i = 1; i <= 6; i++) electionSetBulletin(el, 0, i, { voix: [X] });
    const vu = () => _elLive(el, 0).candidats.find(c => c.id === X).dejaElu;
    const avant = vu(); _elCand(el, X).accepte = true; const oui = vu(); _elCand(el, X).accepte = false; const non = vu();
    for (let i = 1; i <= 6; i++) electionSetBulletin(el, 0, i, { voix: [A] });
    return { avant, oui, non, candidat: _elLive(el, 0).candidats.find(c => c.id === A).dejaElu };`);
  assert.deepStrictEqual(r, { avant: false, oui: true, non: false, candidat: true });
});

// ── n° 11, n° 14 ──
const FOCUS = `const foc = []; const qa = document.querySelectorAll; document.querySelectorAll = s => { const m = /\\.bul-c input\\[data-n="(\\d+)"\\]/.exec(s); return m ? [{ dataset: { c: A }, focus() { foc.push(+m[1]); } }] : []; };`;
test('n° 11 — après « nul », « Blanc » ou ✕, le focus revient sur la grille ; Entrée dans le motif passe au bulletin suivant', () => {
  const r = J(`${SETUP} ${FOCUS}
    electionPreparerBulletins(el, 0, 5);
    const h = _elRenderDepouillement(el, 0);
    const branche = /onclick="electionBlancUI\\(1\\)"/.test(h) && /onchange="electionNulUI\\(1,this\\.checked\\)"/.test(h) && /onclick="electionBulRetirerUI\\(1\\)"/.test(h);
    electionNulUI(2, true); electionBlancUI(3); electionBulRetirerUI(5);
    electionMotifKey({ key: 'Enter', preventDefault() {}, target: { blur() {} } }, 2);
    document.querySelectorAll = qa;
    return { branche, foc, st: el.tours[0].bulletins.map(b => _elStatut(b, el)) };`);
  assert.deepStrictEqual(r, { branche: true, foc: [2, 3, 4, 3], st: ['alire', 'nul', 'blanc', 'alire'] });
});

test('n° 14 — une case cochée puis décochée rend la ligne « à lire », pas un blanc de trop ; un vrai blanc le reste', () => {
  const r = J(`${SETUP}
    globalThis.CSS = { escape: x => x };
    electionPreparerBulletins(el, 0, 4);
    electionToggleVoix(1, A, true); electionToggleVoix(1, A, false);
    electionBlancUI(2);
    electionNulUI(3, true); electionNulUI(3, false);
    electionToggleVoix(4, A, true); electionNulUI(4, true); electionToggleVoix(4, A, false); const nulVide = _elStatut(el.tours[0].bulletins[3], el); electionNulUI(4, false);
    return { st: el.tours[0].bulletins.map(b => _elStatut(b, el)), nulVide, blancs: _elDepouillement(el, 0).blancs };`);
  assert.deepStrictEqual(r, { st: ['alire', 'blanc', 'alire', 'alire'], nulVide: 'nul', blancs: 1 });
});

// ── n° 15, n° 18 ──
test('n° 15 — « Clore » et « Élire » grisés disent pourquoi ; n° 18 — libellés', () => {
  const r = J(`${SETUP}
    electionPreparerBulletins(el, 0, 3); const h0 = _elRenderDepouillement(el, 0);
    electionSetBulletin(el, 0, 1, { voix: [A] }); const h1 = _elRenderDepouillement(el, 0), g = _elRenderChart(el, _elLive(el, 0));
    el.nomsParBulletin = 2; const h2 = _elRenderDepouillement(el, 0);
    const ok = {}, cases = [{ checked: false }, { checked: false }], gi = document.getElementById, qa = document.querySelectorAll;
    document.getElementById = id => id === 'el-dep-ok' ? ok : gi.call(document, id); document.querySelectorAll = () => cases;
    _elDepCoche(1); const attend = { d: ok.disabled, t: ok.title }; cases[0].checked = true; _elDepCoche(1);
    document.getElementById = gi; document.querySelectorAll = qa;
    return { gris: /disabled title="Aucun bulletin lu/.test(h0) && /dès le premier bulletin lu/.test(h0), actif: !/Aucun bulletin lu/.test(h1), attend, pret: { d: ok.disabled, t: ok.title },
      un: /plus d'un nom = nul/.test(h1), deux: /plus de 2 noms = nul/.test(h2), maj: /<span>Majorité sur les exprimés dépouillés <strong>1<\\/strong>/.test(g) };`);
  assert.deepStrictEqual(r, { gris: true, actif: true, attend: { d: true, t: 'Cochez d\'abord un candidat' }, pret: { d: false, t: '' }, un: true, deux: true, maj: true });
});

// ── n° 16 ──
test('n° 16 — l\'écran projeté se réduit jusqu\'à tenir, ne remonte pas pendant le même tour, garde un plancher', () => {
  const r = J(`${SETUP}
    let plein = 1000, k = 1;
    const q = { style: { setProperty: (n, v) => { k = +v; } }, classList: { contains: () => false }, querySelectorAll: () => [], getBoundingClientRect: () => ({ bottom: plein * k }) };
    const w = { innerWidth: 1024, innerHeight: 768, scrollY: 0 }, box = { querySelector: () => q };
    const voir = h => { plein = h; _elTenir(w, box, 'fen', el); return k; };
    return { court: voir(600), haut: voir(1000), memeTour: voir(700), ecranPlusGrand: (w.innerHeight = 1080, voir(1000)), plancher: voir(9000) };`);
  assert.deepStrictEqual(r, { court: 1, haut: .75, memeTour: .75, ecranPlusGrand: 1, plancher: .45 });
  // Toute taille de texte projetée passe par le facteur, sinon l'écran ne se réduit pas en entier.
  const css = SRC.slice(SRC.indexOf('.elr {'), SRC.indexOf('body.el-projecting #topbar'));
  const oubli = t => [...t.matchAll(/font-size: ([^;]+);/g)].map(m => m[1]).filter(v => /v[hw]/.test(v) && !/var\(--el-k/.test(v));
  assert.deepStrictEqual(oubli(css), []);
  assert.deepStrictEqual(oubli('.x { font-size: min(2vh, 1vw); }'), ['min(2vh, 1vw)'], 'méta-test : un oubli se voit');
});

// ── n° 17 ──
test('n° 17 — PV de plusieurs tours : deux tours par rangée quand le texte deviendrait trop petit ; cadres insécables', () => {
  assert.match(SRC, /\.pv-serre \.pv-tours \{[^}]*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\)/);
  assert.match(SRC, /\.pv-bloc, \.pv-sign \{ break-inside: avoid/);
  const essai = (normal, serre) => ev(`(async () => { ${SETUP}
    lire(0, [A, A, A, B, B]); electionCloreTour(el, 0); lire(1, [B, B, B, C, C]); electionCloreTour(el, 1);
    const cl = [], pv = { innerHTML: '', style: {}, classList: { add: c => cl.push(c) } }, pa = { innerHTML: '', querySelector: () => pv }, g = document.getElementById, f = _pvFitPt, p = window.print;
    document.getElementById = id => id === 'pa' ? pa : g.call(document, id); window.print = () => {};
    _pvFitPt = (x, c) => c === 'pv-serre' ? ${JSON.stringify(serre)} : ${JSON.stringify(normal)};
    try { electionPrintPV(); const html = pa.innerHTML; await new Promise(r => setTimeout(r, 80)); return JSON.stringify({ cl, taille: pv.style.fontSize, deborde: toasts.some(t => /déborde/.test(t)), bloc: html.includes('<div class="pv-bloc"><h3>Les élus') }); }
    finally { document.getElementById = g; _pvFitPt = f; window.print = p; } })()`).then(JSON.parse);
  return (async () => {
    const un = { size: 10, fits: true, pages: 1 }, deux = { size: 7, fits: false, pages: 2 }, serre = { size: 9.5, fits: true, pages: 1 };
    assert.deepStrictEqual(await essai(un, serre), { cl: [], taille: '10pt', deborde: false, bloc: true });
    assert.deepStrictEqual(await essai(deux, serre), { cl: ['pv-serre'], taille: '9.5pt', deborde: false, bloc: true });
    assert.deepStrictEqual(await essai(deux, deux), { cl: [], taille: '7pt', deborde: true, bloc: true });
  })();
});

// ── n° 12 ──
test('n° 12 — copie de secours : proposée seulement si elle est plus récente ET porte plus de bulletins lus', () => {
  const r = J(`${SETUP}
    lire(0, [A, A, B, B, A]); const cop = { classId: '5C', elId: el.id, at: 2000, election: JSON.parse(JSON.stringify(el)) };
    el.tours[0].bulletins.slice(1).forEach(b => { b.voix = []; b.lu = false; });
    const v = (c, s) => { const x = _elSecoursAReprendre(c, s); return x && { lus: x.lus, trouves: x.trouves, manque: x.manque }; };
    const out = { oui: v(cop, 1000), aussiRecent: v(cop, 2000), rien: v(null, 0), forgee: v({ classId: '5C', elId: 'constructor', at: 9e15, election: { tours: 3 } }, 0), autreClasse: v({ ...cop, classId: 'constructor' }, 0) };
    const garde = S.elections['5C'][el.id]; delete S.elections['5C'][el.id]; out.absente = v(cop, 1000); S.elections['5C'][el.id] = garde;
    el.clos = true; out.close = v(cop, 1000); el.clos = false;
    lire(0, [A, A, B, B, A]); out.autant = v(cop, 1000);
    return out;`);
  assert.deepStrictEqual(r, { oui: { lus: 5, trouves: 1, manque: false }, aussiRecent: null, rien: null, forgee: null, autreClasse: null, absente: { lus: 5, trouves: 0, manque: true }, close: null, autant: null });
});

test('n° 12 — la copie suit chaque bulletin, n\'entre jamais dans S, n\'est pas écrite avant l\'examen du démarrage ; la reprise s\'annule par Ctrl+Z', () => {
  const r = J(`${SETUP}
    const ecrits = []; _elSecoursEcrire = v => { ecrits.push(v ? _elNbLus(v.election) : null); };
    _elSecoursPret = false; _elSecoursVu = null; renderDelegues(); electionPreparerBulletins(el, 0, 5); electionSetBulletin(el, 0, 1, { voix: [A] }); renderDelegues(); const avant = ecrits.length;
    _elSecoursPret = true; renderDelegues(); const ouverte = ecrits.length;
    globalThis.CSS = { escape: x => x };
    electionToggleVoix(2, A, true); electionToggleVoix(3, B, true); renderDelegues();
    const suivi = ecrits.slice();
    const cop = { classId: '5C', elId: el.id, at: S.savedAt + 1, election: JSON.parse(JSON.stringify(el)) };
    electionSetBulletin(el, 0, 2, { voix: [], lu: false }); electionSetBulletin(el, 0, 3, { voix: [], lu: false });
    const n0 = undoStack.length, x = _elSecoursAReprendre(cop, S.savedAt); switchTab = () => {}; _elSecoursReprendre(x);
    const repris = _elNbLus(_elCurrent()), crans = undoStack.length - n0; undoLast();
    return { avant, ouverte, suivi, repris, crans, annule: _elNbLus(_elCurrent()), dansS: /secours/i.test(JSON.stringify(S)) };`);
  assert.deepStrictEqual(r, { avant: 0, ouverte: 0, suivi: [2, 3], repris: 3, crans: 1, annule: 1, dansS: false });
});
