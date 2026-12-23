// Les consignes données à l'IA, sauvegardées et rechargées en Markdown (v1.106.0) : aller-retour fidèle, fichier refusé
// plutôt que coupé, consigne d'une autre fenêtre signalée, un seul cran d'annulation.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness');

const sb = loadApp();
const ev = c => sb.__TESTEVAL(c);
const evObj = c => JSON.parse(JSON.stringify(sb.__TESTEVAL(c)));
const CLES = ['remarque', 'eleve', 'classe', 'synthese'];
ev(`S = _emptyState(); postLoadHook(); window.__al = []; window.__cf = []; appAlert = (t, m) => { __al.push(t + ' | ' + m); }; _uiConfirm = o => { __cf.push(o); };`);
const charger = async (sorte, octets, nom = 'c.md') => {
  await ev(`consigneFichierUI({ dataset: { sorte: '${sorte}' }, value: 'x', files: [{ name: '${nom}', size: ${octets.length}, arrayBuffer: async () => Uint8Array.from(${JSON.stringify([...octets])}).buffer }] })`);
};
const u8 = t => Buffer.from(t, 'utf8');

test('aller-retour : chaque consigne revient à l’identique, sans la ligne de commentaire', () => {
  for (const k of CLES) {
    const r = evObj(`(() => { const t = CONSIGNES.${k}.lire(), l = _consigneLire(_consigneMd('${k}', t, '2026-12-23')); return { s: l.sorte, id: l.texte === t.trim(), n: t.length, max: CONSIGNES.${k}.max }; })()`);
    assert.deepStrictEqual([r.s, r.id], [k, true]); assert.ok(r.n <= r.max, k);
  }
  assert.deepStrictEqual(evObj(`_consigneLire('\\uFEFF# Titre\\r\\n- a')`), { sorte: '', texte: '# Titre\n- a' }, 'un Markdown écrit ailleurs');
  assert.strictEqual(ev(`_consigneLire('<!-- Suivi PP · consigne constructor · 2026 -->\\nx').sorte`), '');
});

test('charger : posée dans la bonne consigne, un cran, rien si elle est déjà là', async () => {
  for (const k of CLES) {
    const avant = ev(`CONSIGNES.${k}.lire()`);
    ev(`undoStack.length = 0`);
    await charger(k, u8(`# Ma consigne ${k}\n\n- Été : « noël »\n`));
    assert.strictEqual(ev(`CONSIGNES.${k}.lire()`), `# Ma consigne ${k}\n\n- Été : « noël »`);
    await charger(k, u8(`# Ma consigne ${k}\n\n- Été : « noël »`));
    assert.strictEqual(ev(`undoStack.length`), 1);
    ev(`undoLast()`); assert.strictEqual(ev(`CONSIGNES.${k}.lire()`), avant);
  }
  await charger('eleve', Buffer.from('R\xe9sumez.', 'latin1')); assert.strictEqual(ev(`_iaConsigne()`), 'Résumez.', 'Windows-1252');
  await charger('eleve', u8(ev(`_consigneMd('eleve', IA_CONSIGNE, '2026-12-23')`)));
  assert.strictEqual(ev(`_prefs().iaConsigne`), '', 'la consigne proposée, rechargée, reste la proposée');
});

test('refusés sans rien changer : trop long, vide, pas du texte', async () => {
  ev(`undoStack.length = 0; __al.length = 0`);
  const avant = ev(`_rgConsigne()`);
  await charger('remarque', u8('a'.repeat(8001))); await charger('remarque', u8('  \n')); await charger('remarque', [80, 75, 3, 4, 0, 0]);
  const al = evObj(`__al`);
  assert.strictEqual(al.length, 3); assert.match(al[0], /trop longue.*8001.*8000/); assert.match(al[1], /vide/); assert.match(al[2], /pas un fichier texte/);
  assert.strictEqual(ev(`_rgConsigne()`), avant); assert.strictEqual(ev(`undoStack.length`), 0);
  await charger('remarque', u8('a'.repeat(8000))); assert.strictEqual(ev(`_rgConsigne().length`), 8000, 'la limite passe'); ev(`undoLast()`);
});

test('la consigne d’une autre fenêtre : demandée avant d’être posée', async () => {
  ev(`__cf.length = 0`);
  const avant = ev(`_iaConsigneClasse()`);
  await charger('classe', u8(ev(`_consigneMd('remarque', 'Autre.', '2026-12-23')`)));
  assert.strictEqual(ev(`__cf.length`), 1); assert.strictEqual(ev(`_iaConsigneClasse()`), avant);
  ev(`__cf[0].onOk()`); assert.strictEqual(ev(`_iaConsigneClasse()`), 'Autre.'); ev(`undoLast()`);
});
