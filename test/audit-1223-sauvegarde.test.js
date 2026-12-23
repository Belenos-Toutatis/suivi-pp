// Audit du 2026-12-23 — ne rien perdre : deux onglets sur un même poste, accès au dossier à redonner, frappe en cours à la
// fermeture, version ancienne chargée, démo d'un poste neuf. Vus en échec sur la v1.107.0, sauf « garde ». Noms inventés.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness');

const BASE = `S = _emptyState(); postLoadHook(); _createClassBare('5C', '5C', '2026-27'); S.cur = '5C';
  for (const id of ['a', 'b']) { S.eleves[id] = { id, nom: 'N' + id, prenom: 'P', classe_id: '5C', tags: [] }; S.classes['5C'].eleves.push(id); } save();`;
const deux = () => {
  const lsMap = new Map(), A = loadApp(undefined, { lsMap }); A.__TESTEVAL(BASE);
  const B = loadApp(undefined, { lsMap }); B.__TESTEVAL('load()');
  return { lsMap, A: c => A.__TESTEVAL(c), B: c => B.__TESTEVAL(c), dit: () => JSON.parse(lsMap.get('suiviPP_v1')).eleves };
};
// La fermeture d'un onglet : le vrai gestionnaire de l'app, extrait de son source.
const { readFileSync } = require('node:fs'), path = require('node:path');
const src = readFileSync(process.env.SUIVI_HTML || path.join(__dirname, '..', 'suivi pp.html'), 'utf8');
const FERME = '(' + /window\.addEventListener\('beforeunload', (\(\) => \{[\s\S]*?\})\);\n/.exec(src)[1] + ')()';
const note = (sid, t) => `pushUndo(); S.eleves['${sid}'].remarque = '${t}'; save();`;

test('un onglet oublié, fermé en dernier, ne réécrit pas son vieil état', () => {
  const x = deux();
  x.A(note('a', 'toute la journée')); x.B(FERME);
  assert.strictEqual(x.dit().a.remarque, 'toute la journée');
});

test('deux onglets qui modifient chacun leur tour : les deux travaux sont gardés, l\'horloge avance', () => {
  const x = deux();
  x.A(note('a', 'onglet 1'));
  assert.strictEqual(x.B(`typeof _ongletVerifier === 'function' && _ongletVerifier()`), true);
  x.B(note('b', 'onglet 2')); x.A('typeof _ongletVerifier === "function" && _ongletVerifier()'); x.A(note('a', 'onglet 1 bis'));
  assert.deepStrictEqual([x.dit().a.remarque, x.dit().b.remarque], ['onglet 1 bis', 'onglet 2']);
});

test('un onglet qui n\'a rien vu passer et modifie : la version de l\'autre revient par Ctrl+Z', () => {
  const x = deux();
  x.A(note('a', 'onglet 1')); x.B(note('b', 'onglet 2'));
  assert.strictEqual(x.dit().a.remarque, undefined);
  x.B('undoLast()');
  assert.deepStrictEqual([x.dit().a.remarque, x.dit().b.remarque], ['onglet 1', undefined]);
});

test('garde : un seul onglet — enregistrer n\'ajoute aucun cran, et rien n\'est repris', () => {
  const x = deux();
  x.A('undoStack.length = 0'); x.A(note('a', 'un')); x.A(note('a', 'deux'));
  assert.deepStrictEqual([x.A('undoStack.length'), x.A(`typeof _ongletVerifier === 'function' ? _ongletVerifier() : false`)], [2, false]);
});

test('à la fermeture, la frappe en cours est écrite : le champ quitté, et la remarque au crayon', () => {
  const app = loadApp(), ev = c => app.__TESTEVAL(c); ev(BASE);
  const r = JSON.parse(ev(`JSON.stringify((() => { const g = document.getElementById; let quitte = 0; _ficheSid = 'a'; _ficheRender = () => {};
    document.getElementById = id => id === 'fi-rem-edit' ? { value: 'tapé au crayon', defaultValue: '' } : g.call(document, id);
    Object.defineProperty(document, 'activeElement', { configurable: true, value: { tagName: 'TEXTAREA', blur() { quitte++; } } });
    ${FERME}; document.getElementById = g; return [quitte, S.eleves.a.remarque]; })())`));
  assert.deepStrictEqual(r, [1, 'tapé au crayon']);
});

// Un faux dossier : fichiers en mémoire, autorisation réglable.
const DOSSIER = `const F = new Map(); let perm = 'granted', dem = [];
  const fic = n => ({ kind: 'file', name: n, getFile: async () => ({ lastModified: F.get(n).t, size: F.get(n).x.length, text: async () => F.get(n).x }),
    createWritable: async () => { let b = ''; return { write: async v => { b += v; }, close: async () => { F.set(n, { x: b, t: Date.now() }); }, abort: async () => {} }; } });
  dirHandle = { name: 'nuage', queryPermission: async () => perm, requestPermission: async o => { dem.push(o.mode); return perm = 'granted'; },
    getFileHandle: async (n, o) => { if (!F.has(n) && !(o && o.create)) { const e = new Error('x'); e.name = 'NotFoundError'; throw e; } return fic(n); }, removeEntry: async n => { F.delete(n); }, entries: async function* () { for (const n of F.keys()) yield [n, fic(n)]; } };
  autoSyncEnabled = true; _lastDiskWriteTs = 0; _lastParsedMtime = 0; _dirAccesManque = false; idbSaveHandle = async () => {};
  const autre = (v, clock) => { const d = JSON.parse(JSON.stringify(S)); d.eleves.a.remarque = v; d.clock = clock; return { x: JSON.stringify(d), t: Date.now() + 5000 }; };`;
const sync = async code => { const app = loadApp(); app.__TESTEVAL(BASE); return JSON.parse(await app.__TESTEVAL(`(async () => { ${DOSSIER} const r = await (async () => { ${code} })(); clearTimeout(_autoSaveTimer); return JSON.stringify(r); })()`)); };

test('accès au dossier à redonner : dit, puis la version de l\'autre poste est proposée AVANT toute modification', async () => {
  const r = await sync(`let q = []; _uiConfirm = o => q.push(o.title); F.set('suivi-pp-auto.json', autre('le soir', { ...S.clock, autre: 5 })); perm = 'prompt';
    await autoReloadCheck(); const manque = _dirAccesManque, avant = q.length; await dirAccesRedonner(); return [manque, avant, dem, q.length, _dirAccesManque];`);
  assert.deepStrictEqual(r, ['acces', 0, ['readwrite'], 1, false]);
});

test('📂 Dossier : l\'accès demandé permet d\'ÉCRIRE, et la version du dossier est comparée', async () => {
  const r = await sync(`let q = []; window.showDirectoryPicker = async () => dirHandle; _uiConfirm = o => q.push(o.title); F.set('suivi-pp-auto.json', autre('le soir', { ...S.clock, autre: 5 })); perm = 'prompt';
    await openFilePicker(); return [dem, q.length];`);
  assert.deepStrictEqual(r, [['readwrite'], 1]);
});

test('la démo d\'un poste neuf ne va pas dans le dossier, et n\'est jamais « plus récente » que du travail', async () => {
  const r = await sync(`const travail = JSON.parse(JSON.stringify(S)); travail.clock = { x: 3 }; S = _emptyState(); postLoadHook(); createDemo({ force: true }); S.clock = {}; S.savedAt = Date.now() + 1e6;
    await autoSaveDoIt(false); const ecrit = F.size, demo = JSON.parse(JSON.stringify(S)); S = travail; const rel = _versionRelation(demo);
    S = demo; pushUndo(); S.eleves.demo_e01.remarque = 'x'; await autoSaveDoIt(false); return [ecrit, rel, F.has('suivi-pp-auto.json')];`);
  assert.deepStrictEqual(r, [0, 'behind', true]);
});

test('charger une ancienne version : gardée dans le dossier, et Ctrl+Z la ramène', async () => {
  const r = await sync(`let ok; _uiConfirm = o => { ok = o.onOk; }; const vieux = autre('ancienne', { z: 1 }); F.set('vieux.json', vieux); ${note('a', 'le travail du jour')}
    const g = document.getElementById; document.getElementById = id => id === 'mfl-list' ? { _files: [{ name: 'vieux.json', handle: fic('vieux.json') }] } : g.call(document, id);
    await loadFromHandle(0); await ok(); const charge = S.eleves.a.remarque, point = [...F.keys()].some(n => /avant-chargement/.test(n)); undoLast(); document.getElementById = g; return [charge, point, S.eleves.a.remarque];`);
  assert.deepStrictEqual(r, ['ancienne', true, 'le travail du jour']);
});

test('une saisie continue n\'empêche pas l\'écriture plus de 30 s ; et le dossier se relit fenêtre active', async () => {
  const r = await sync(`const T = setTimeout; let d = []; setTimeout = (f, ms) => { d.push(ms); return T(() => {}, 0); }; autoSaveSchedule(); _autoSavePendingSince = Date.now() - 28000; autoSaveSchedule(); setTimeout = T;
    let relu = 0; const o = autoReloadCheck; autoReloadCheck = () => { relu++; }; document.visibilityState = 'visible'; if (typeof _relireDossier === 'function') _relireDossier(); autoReloadCheck = o; return [d[0], d[1] <= 2000, relu];`);
  assert.deepStrictEqual(r, [5000, true, 1]);
});
