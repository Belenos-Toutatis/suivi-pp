// Audit du 2026-12-23, lot 5 : avis des collègues — rien ne s'efface ni ne change de période en silence.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./harness.js');
const APP = process.env.SUIVI_HTML || path.join(__dirname, '..', 'suivi pp.html');
const SRC = fs.readFileSync(APP, 'utf8');
const app = loadApp();
const ev = c => app.__TESTEVAL(c);
const obj = c => JSON.parse(ev(`JSON.stringify(${c})`));

const POSER = `
  S.classes = { C: { id: 'C', nom: '5C', annee: '2026-27', eleves: ['a', 'b'] } }; S.cur = 'C';
  S.eleves = { a: { id: 'a', nom: 'ABEL', prenom: 'Lina', classe_id: 'C', tags: [] }, b: { id: 'b', nom: 'BRUN', prenom: 'Tom', classe_id: 'C', tags: [] } };
  S.tags = {}; S.moyennes = {}; S.matieres = {};
  S.disciplines = { maths: { id: 'maths', nom: 'Maths', onglet: 'Maths', actif: true, ord: 1, builtin: true },
    arts: { id: 'arts', nom: 'Arts plastiques', onglet: 'Arts', actif: true, ord: 2, builtin: true },
    perso: { id: 'perso', nom: 'Chorale', onglet: 'Chorale', actif: true, ord: 3, builtin: false },
    latin: { id: 'latin', nom: 'Latin', onglet: 'Latin', actif: true, ord: 4, builtin: true, code: 'LATIN' } };
  const D = ids => ids.map(i => ({ id: i, nom: S.disciplines[i].nom, onglet: S.disciplines[i].onglet, profs: '' }));
  const p = _periods(getCls());
  S.avis = { C: { s1: { id: 's1', date: '2026-12-01', ts: 10, cible: p[0].end, label: '', fichier: 'avis.ods', lien: '', cibles: ['a'], msg: { moment: 'conseil' }, disciplines: D(['maths', 'arts', 'perso', 'latin']),
    avis: { a: { maths: { travail: 'Bien' }, arts: { travail: 'Soigné' }, perso: { travail: 'Juste' } } } } } };`;

test('discipline désactivée ou supprimée dans Données : visible, cochée, et ses avis survivent à une mise à jour', () => {
  const r = obj(`(() => { ${POSER}
    S.disciplines.arts.actif = false; disciplineRemove('perso');
    const c = S.avis.C.s1, html = _avisDiscPickHTML(getCls(), c.disciplines.map(d => d.id), c);
    const coches = [...html.matchAll(/data-disc="(\\w+)" checked/g)].map(m => m[1]);
    avisCampagneDisciplines(getCls(), 's1', coches);
    return { coches, avis: c.avis.a, noms: c.disciplines.map(d => d.nom), marques: [/désactivée dans Données/.test(html), /supprimée dans Données/.test(html)],
      neuve: /data-disc="arts"/.test(_avisDiscPickHTML(getCls(), ['maths'])) };
  })()`);
  assert.deepStrictEqual([...r.coches].sort(), ['arts', 'latin', 'maths', 'perso']);
  assert.deepStrictEqual(r.avis, { maths: { travail: 'Bien' }, arts: { travail: 'Soigné' }, perso: { travail: 'Juste' } });
  assert.ok(r.noms.includes('Chorale'));
  assert.deepStrictEqual(r.marques, [true, true]);
  assert.strictEqual(r.neuve, false, 'une NOUVELLE feuille ne propose pas une discipline désactivée');
});

test('retirer de la feuille une discipline qui porte des avis demande confirmation, et rien n\'est effacé avant le oui', async () => {
  const r = JSON.parse(await ev(`(async () => { ${POSER}
    const a = _avisDiscCoches, u = _uiConfirm, ecr = _avisEcrireFeuille, h0 = _avisHandle, fs0 = window.showOpenFilePicker; let q = null, ecrit = 0;
    _avisDiscCoches = () => ['maths', 'latin']; _uiConfirm = o => { q = o; }; _avisEcrireFeuille = async () => { ecrit++; }; _avisHandle = async () => ({ name: 'avis.ods' }); window.showOpenFilePicker = async () => [];
    try {
      await avisMettreAJourUI('s1'); const avant = { q: q && q.message, n: Object.keys(S.avis.C.s1.avis.a).length, ecrit };
      if (q) await q.onOk();
      return JSON.stringify({ avant, apres: Object.keys(S.avis.C.s1.avis.a), ecrit });
    } finally { _avisDiscCoches = a; _uiConfirm = u; _avisEcrireFeuille = ecr; _avisHandle = h0; window.showOpenFilePicker = fs0; }
  })()`));
  assert.match(r.avant.q || '', /Arts plastiques : 1 élève/);
  assert.deepStrictEqual([r.avant.n, r.avant.ecrit], [3, 0]);
  assert.deepStrictEqual(r.apres, ['maths']);
});

test('fichier du S1 repris au S2 : la feuille du S1 ne se relit plus, celle du S2 oui ; deux fichiers de même nom ne se confondent pas', async () => {
  const r = JSON.parse(await ev(`(async () => { ${POSER}
    const s1 = S.avis.C.s1, s2 = S.avis.C.s2 = { ...s1, id: 's2', ts: 20, cible: p[1].end, avis: {} };
    const h0 = _avisHandle, perm = _avisPermission, lire = _avisLireOctets, app0 = _avisAppliquer, al = appAlert; const lus = [], dits = []; let memes = true, connus = true;
    const mk = n => ({ name: 'avis.ods', n, isSameEntry: async o => memes, getFile: async () => ({ arrayBuffer: async () => new ArrayBuffer(4) }) });
    _avisHandle = async id => connus || id === 's1' ? mk(id) : null; _avisPermission = async () => true; _avisLireOctets = async () => []; _avisAppliquer = (c, camp) => { lus.push(camp.id); }; appAlert = t => { dits.push(t); };
    try {
      await avisRelire('s1', { silencieux: true }); await avisRelire('s1'); await avisRelire('s2'); const a = [...lus];
      memes = false; await avisRelire('s1'); const b = lus.slice(a.length);
      connus = false; const n = lus.length; await avisRelire('s1'); const c = lus.slice(n);
      return JSON.stringify({ a, b, c, dits });
    } finally { _avisHandle = h0; _avisPermission = perm; _avisLireOctets = lire; _avisAppliquer = app0; appAlert = al; }
  })()`));
  assert.deepStrictEqual(r.a, ['s2'], 'S1 jamais relue, ni en silence ni au bouton');
  assert.deepStrictEqual(r.b, ['s1'], 'même nom, autre fichier : relue');
  assert.deepStrictEqual(r.c, [], 'fichier de l\'autre feuille inconnu de cet ordinateur : le nom fait foi');
  assert.match(r.dits[0], /sert maintenant à la feuille/);
});

test('bulletins importés après la feuille d\'avis : la liste, l\'étoile et le filtre gardent la feuille des collègues', () => {
  const r = obj(`(() => { ${POSER}
    S.avis.C.bul = { id: 'bul', source: 'bulletin', date: '2026-12-20', ts: 30, cible: p[0].end, fichier: '', cibles: [], msg: { moment: 'conseil' }, disciplines: D(['maths']), avis: {} };
    const col = _ficheMoments(getCls()).find(x => x.type === 'conseil' && x.pIdx === 0);
    const deux = [_avisDeLaPeriode(getCls(), 0).id, _avisFeuilleDuMoment(getCls(), col).id];
    delete S.avis.C.s1;
    return [...deux, _avisDeLaPeriode(getCls(), 0).id];
  })()`);
  assert.deepStrictEqual(r, ['s1', 's1', 'bul']);
});

test('option que l\'élève ne suit pas : hors du total de la fiche, et pas « sans réponse » sur le papier', () => {
  const r = obj(`(() => { ${POSER} return _ficheAvisDe(S.avis.C.s1, 'a').total; })()`);
  assert.strictEqual(r, 3);
  const l = SRC.split('\n').filter(x => /sans = (av\.)?camp\.disciplines\.filter\(d => !a\[d\.id\]/.test(x) || /sans = av\.camp\.disciplines\.filter\(d => !a\[/.test(x));
  assert.ok(l.length >= 2);
  for (const x of l) assert.match(x, /_discSuit\(/, x.trim().slice(0, 120));
});

test('« = élève sérieux » tapé par un collègue : le texte, pas « Err:509 »', () => {
  const x = (f, t) => `<table:table table:name="M"><table:table-row><table:table-cell table:formula="${f}" office:value-type="string"><text:p>${t}</text:p></table:table-cell></table:table-row></table:table>`;
  const lire = (f, t) => obj(`_odsParse(${JSON.stringify(x(f, t))})[0].rows[0][0]`);
  assert.strictEqual(lire('of:=élève sérieux', 'Err:509'), 'élève sérieux');
  assert.strictEqual(lire('of:= à revoir', '#NOM ?'), 'à revoir');
  assert.strictEqual(lire('of:=1+1', '2'), '2', 'une vraie formule garde son résultat');
});
