// 🎓 Remarques générales du bulletin (v1.104.0) — le catalogue des mentions, la fin écrite par l'app (mention, « Passage
// en 4e. »), la demande à l'IA (choix fermés, consigne en cache, retouche d'un seul élève), l'enregistrement et la feuille
// du conseil. Noms inventés (dépôt public).
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness');

const sb = loadApp();
const ev = c => sb.__TESTEVAL(c);
const evObj = c => JSON.parse(JSON.stringify(sb.__TESTEVAL(c)));
const DEMO = `S = _emptyState(); postLoadHook(); createDemo({ force: true }); postLoadHook(); undoStack.length = 0; _ficheMoment = null; try { localStorage.removeItem('suiviPP_rg'); } catch (_) {} for (const k in _rgEtats) delete _rgEtats[k]; _rg = null;`;
const ELS = `window.__els = new Map(); window.__gid = document.getElementById;
  document.getElementById = id => { if (!__els.has(id)) __els.set(id, document.createElement('div')); return __els.get(id); };`;
const FIN = `document.getElementById = __gid;`;
const COL = p => `_rgCols(getCls()).find(c => c.pIdx === ${p})`;

test('catalogue : ce qui existe d’office, les réglages, l’ajout, la suppression refusée', () => {
  ev(DEMO);
  assert.deepStrictEqual(evObj(`_mentionsActives('pos').map(x => x.label)`), ['Félicitations', 'Encouragements']);
  assert.deepStrictEqual(evObj(`_mentionsActives('neg').map(x => x.label)`), ['Avertissement travail', 'Avertissement comportement']);
  ev(`mentionDefSet('av_assiduite', { actif: true }); mentionDefSet('bl_travail', { actif: true });`);
  assert.ok(ev(`_mentionsActives('neg').length`) === 4);
  assert.strictEqual(ev(`MENTIONS_DEFAUT.find(x => x.id === 'av_assiduite').actif`), false, 'le catalogue d’office n’est pas modifié');
  const id = ev(`mentionDefAdd('pos', 'Mention spéciale').id`);
  assert.strictEqual(ev(`_mentionDef(${JSON.stringify(id)}).phrase`), 'Mention spéciale du conseil de classe.');
  assert.strictEqual(ev(`mentionDefAdd('pos', 'mention SPECIALE')`), null, 'un doublon est refusé');
  assert.strictEqual(ev(`mentionDefRemove('felicitations')`), false, 'une mention d’office se décoche');
  ev(`S.eleves[getCls().eleves[1]].mentions = [{ id: 'x', ts: 1, date: '2025-01-10', type: 'conseil', pos: ${JSON.stringify(id)}, neg: [] }]`);
  assert.strictEqual(ev(`mentionDefRemove(${JSON.stringify(id)})`), false, 'donnée à un élève : gardée');
  ev(`delete S.eleves[getCls().eleves[1]].mentions`);
  assert.strictEqual(ev(`mentionDefRemove(${JSON.stringify(id)})`), true);
  // Un catalogue abîmé ne fait rien tomber.
  ev(`_prefs().mentions = [null, 3, { id: '"><img', label: 'x', sens: 'pos' }, { id: 'felicitations', label: 12, actif: false }, { id: 'zz', label: 'Autre', sens: 'nul' }]`);
  const l = evObj(`_mentions()`);
  assert.strictEqual(l.length, ev(`MENTIONS_DEFAUT.length`));
  assert.strictEqual(l.find(x => x.id === 'felicitations').label, 'Félicitations');
});

test('la fin de la remarque : reconnue, remplacée, jamais doublée', () => {
  ev(DEMO);
  const d = t => evObj(`_rgDecoupe(${JSON.stringify(t)})`);
  assert.deepStrictEqual(d('Bon bilan. Encouragements du conseil de classe. Passage en 4e.'), { corps: 'Bon bilan.', pos: 'encouragements', passage: 'Passage en 4e.' });
  assert.deepStrictEqual(d('Bon bilan. Passage en 4ème. Félicitations !'), { corps: 'Bon bilan.', pos: 'felicitations', passage: 'Passage en 4ème.' });
  assert.deepStrictEqual(d('Félicitations du conseil de classe.'), { corps: '', pos: 'felicitations', passage: '' });
  assert.deepStrictEqual(d('Des félicitations méritées pour ses progrès.').corps, 'Des félicitations méritées pour ses progrès.', 'une phrase qui en parle n’est pas une mention');
  assert.deepStrictEqual(d(''), { corps: '', pos: '', passage: '' });
  assert.strictEqual(ev(`_rgCompose('Bon bilan', ['Félicitations du conseil de classe.'])`), 'Bon bilan. Félicitations du conseil de classe.');
  for (const c of ['Bon bilan.', 'Quel bilan !', 'Bilan']) for (const pos of ['', 'felicitations', 'tableau_honneur']) {
    const x = ev(`_rgCompose(${JSON.stringify(c)}, _rgFin(getCls(), ${COL(1)}, { pos: '${pos}' }))`), y = d(x);
    assert.strictEqual(y.pos, pos); assert.strictEqual(y.passage, 'Passage en 4e.');
    assert.strictEqual(ev(`_rgCompose(${JSON.stringify(y.corps)}, _rgFin(getCls(), ${COL(1)}, { pos: '${pos}' }))`), x, 'recomposer ne change rien');
  }
});

test('passage : au dernier conseil seulement, d’après la classe, et réglable', () => {
  ev(DEMO);
  const p = (nom, i) => ev(`getCls().nom = ${JSON.stringify(nom)}; _rgPassage(getCls(), ${i})`);
  assert.strictEqual(p('5C', 0), ''); assert.strictEqual(p('5C', 1), 'Passage en 4e.');
  assert.strictEqual(p('6e A', 1), 'Passage en 5e.'); assert.strictEqual(p('4E', 1), 'Passage en 3e.');
  assert.strictEqual(p('3B', 1), '', 'après la 3e : rien'); assert.strictEqual(p('ULIS', 1), '');
  ev(`_prefs().periodMode = 'trimestre'`);
  assert.strictEqual(p('5C', 1), ''); assert.strictEqual(p('5C', 2), 'Passage en 4e.');
  ev(`_prefs().periodMode = 'semestre'; _prefs().rgPassage = false`);
  assert.strictEqual(p('5C', 1), '');
});

test('la place laissée au texte : la fin la plus longue est réservée', () => {
  ev(DEMO);
  const fin = 'Encouragements du conseil de classe. Passage en 4e.'.length;
  assert.strictEqual(ev(`_rgPlace(getCls(), ${COL(1)})`), 600 - fin - 1);
  assert.strictEqual(ev(`_rgPlace(getCls(), ${COL(0)})`), 600 - 'Encouragements du conseil de classe.'.length - 1);
});

test('la demande : consigne en tête, choix fermés, aucun nom, situation et longueur dites', () => {
  ev(DEMO); ev(ELS);
  try {
    ev(`openRemarques(null, 'bil:conseil:1')`);
    const c = evObj(`({ systeme: _rgSysteme(), message: _rg.txt })`);
    const q = evObj(`_iaRequete('rg', { systeme: _rgSysteme(), message: _rg.txt }, { modele: IA_MODELES[0].id }, 'sk-ant-x').body`);
    assert.strictEqual(q.system[0].text, c.systeme);
    assert.ok(!('cache_control' in q.system[0]), 'toute la classe : pas de mise en cache');
    assert.strictEqual(q.messages[0].content, c.message);
    const it = q.output_config.format.schema.properties.remarques.items.properties;
    assert.deepStrictEqual(it.positif.enum, ['aucune', 'Félicitations', 'Encouragements']);
    assert.deepStrictEqual(it.sanctions.items.enum, ['Avertissement travail', 'Avertissement comportement']);
    assert.ok(!/Blâme|assiduité/.test(c.systeme), 'ce qui n’existe pas dans l’établissement n’est pas proposé');
    assert.match(c.message, /dernier bulletin de l'année/);
    assert.match(c.message, new RegExp(`${600 - 52} caractères`));
    // Aucun nom d'élève de la classe, ni dans le message ni dans la consigne.
    for (const s of evObj(`getCls().eleves.map(s => S.eleves[s])`)) for (const n of [s.nom, s.prenom]) assert.ok(!new RegExp(`(?<![\\p{L}])${n}(?![\\p{L}])`, 'u').test(c.message), n);
    assert.match(c.message, /Déjà décidé par le professeur principal : Félicitations\./);
    assert.match(c.message, /mention et avertissements : Avertissement travail, Avertissement comportement/, 'ceux du conseil d’avant');
    // Retouche : même consigne, même schéma, effort réduit.
    const r = evObj(`_iaRequete('rgr', { systeme: _rgSysteme(), message: 'x', garder: true }, { modele: IA_MODELES[0].id }, 'k').body`);
    assert.deepStrictEqual(r.system[0].cache_control, { type: 'ephemeral' }); assert.strictEqual(r.system[0].text, q.system[0].text); assert.deepStrictEqual(r.output_config.format, q.output_config.format);
    assert.strictEqual(r.output_config.effort, 'low'); assert.ok(r.max_tokens < q.max_tokens);
    // Un établissement sans aucun avertissement coché : pas de liste vide dans le schéma (refusée par l'API).
    ev(`_mentions().filter(x => x.sens === 'neg').forEach(x => mentionDefSet(x.id, { actif: false }))`);
    assert.ok(!('sanctions' in evObj(`_rgSchema()`).properties.remarques.items.properties));
  } finally { ev(FIN); }
});

test('la réponse : une version de plus, noms remis, fin retirée, rien d’enregistré avant ✓, un seul cran', () => {
  ev(DEMO); ev(ELS);
  try {
    ev(`openRemarques(null, 'bil:conseil:0')`);
    const A = ev(`getCls().eleves[2]`), B = ev(`getCls().eleves[3]`), J = JSON.stringify;
    const nA = ev(`_rg.codes[${J(A)}]`), nB = ev(`_rg.codes[${J(B)}]`), pA = ev(`S.eleves[${J(A)}].prenom`);
    const rep = { remarques: [{ eleve: `[Élève ${nA}]`, remarque: `Bon semestre pour [Élève ${nA}]. Encouragements du conseil de classe.`, positif: 'Encouragements', sanctions: [], motif: 'Travail régulier.' },
      { eleve: `[Élève ${nB}]`, remarque: `[Élève ${nB}] doit se mettre au travail.`, positif: 'aucune', sanctions: ['Avertissement travail', 'Blâme travail'], motif: '' },
      { eleve: '[Élève 999]', remarque: 'x', positif: 'aucune', sanctions: [], motif: '' }] };
    ev(`_rgReponse(${J(JSON.stringify(rep))}, { sids: [${J(A)}, ${J(B)}] })`);
    assert.deepStrictEqual(evObj(`(({ corps, pos, neg, motif }) => ({ corps, pos, neg, motif }))(_rgTravail(_rg, ${J(A)}))`), { corps: `Bon semestre pour ${pA}.`, pos: 'encouragements', neg: [], motif: 'Travail régulier.' });
    assert.deepStrictEqual(evObj(`_rgTravail(_rg, ${J(B)}).neg`), ['av_travail'], 'un blâme qui n’existe pas ici est écarté');
    assert.strictEqual(ev(`undoStack.length`), 0);
    assert.strictEqual(ev(`_bilanCible(getCls(), ${J(A)}, _rgMode(_rgCol(_rg)))`), null, 'rien d’enregistré');
    assert.ok(ev(`_rg.relus[${J(A)}]`).startsWith(`### [Élève ${nA}]`));
    ev(`rgEnregistrerUI()`);
    assert.strictEqual(ev(`undoStack.length`), 1, 'un seul cran pour tous');
    assert.strictEqual(ev(`_bilanCible(getCls(), ${J(A)}, _rgMode(_rgCol(_rg))).texte`), `Bon semestre pour ${pA}. Encouragements du conseil de classe.`);
    assert.ok(!/vertissement/.test(ev(`_bilanCible(getCls(), ${J(B)}, _rgMode(_rgCol(_rg))).texte`)), 'jamais l’avertissement dans la remarque');
    assert.deepStrictEqual(evObj(`_mentionCible(getCls(), ${J(B)}, _rgMode(_rgCol(_rg))).neg`), ['av_travail']);
    assert.strictEqual(ev(`_rgChange(_rg, ${J(A)}) || _rgChange(_rg, ${J(B)})`), false);
    ev(`undoLast()`);
    assert.strictEqual(ev(`_bilanCible(getCls(), ${J(A)}, _rgMode(_rgCol(_rg)))`), null);
    assert.strictEqual(ev(`S.eleves[${J(B)}].mentions`), undefined);
  } finally { ev(FIN); }
});

test('retouche : seul cet élève part, avec les demandes déjà faites ; ses noms sont remplacés', () => {
  ev(DEMO); ev(ELS);
  try {
    ev(`openRemarques(null, 'bil:conseil:0')`);
    const A = ev(`getCls().eleves[2]`), J = JSON.stringify, n = ev(`_rg.codes[${J(A)}]`), p = ev(`S.eleves[${J(A)}].prenom`), autre = ev(`S.eleves[getCls().eleves[4]].prenom`);
    ev(`_rgPoser(_rg, ${J(JSON.stringify({ remarques: [{ eleve: `[Élève ${n}]`, remarque: `[Élève ${n}] travaille.`, positif: 'aucune', sanctions: [], motif: '' }] }))}, 'Plus court.')`);
    ev(`_rg.relus[${J(A)}] = '### [Élève ${n}]\\nDONNEES RELUES'`);
    const r = evObj(`_rgRetoucheContenu(_rg, ${J(A)}, ${J(`Dis que ${p} aide ${autre}.`)})`);
    assert.strictEqual(r.contenu.garder, true);
    assert.match(r.contenu.message, /DONNEES RELUES/);
    assert.strictEqual((r.contenu.message.match(/^### \[Élève/gm) || []).length, 1);
    assert.match(r.contenu.message, /Déjà demandé[^\n]*\n- Plus court\./);
    assert.ok(!r.contenu.message.includes(p) && !r.contenu.message.includes(autre), 'aucun prénom, même dans la demande');
    assert.match(r.neuf, new RegExp(`Dis que \\[Élève ${n}\\] aide \\[Élève \\d+\\]`));
    // La réponse à une retouche peut changer la mention ; la version d'avant reste à portée.
    ev(`_rgPoser(_rg, ${J(JSON.stringify({ remarques: [{ eleve: `[Élève ${n}]`, remarque: `Autre texte.`, positif: 'Félicitations', sanctions: [], motif: '' }] }))}, 'Félicitations')`);
    assert.strictEqual(ev(`_rgTravail(_rg, ${J(A)}).pos`), 'felicitations');
    ev(`rgVersionUI(${J(A)}, -1)`);
    assert.strictEqual(ev(`_rgTravail(_rg, ${J(A)}).corps`), `${p} travaille.`);
  } finally { ev(FIN); }
});

test('ce qui est déjà décidé par le professeur principal résiste à la première proposition', () => {
  ev(DEMO); ev(ELS);
  try {
    ev(`openRemarques(null, 'bil:conseil:0')`);
    const s = ev(`getCls().eleves[16]`), n = ev(`_rg.codes[${JSON.stringify(s)}]`);
    ev(`_rgPoser(_rg, ${JSON.stringify(JSON.stringify([{ eleve: n, remarque: 'Bien.', positif: 'Encouragements', sanctions: ['Avertissement travail'], motif: '' }]))}, '')`);
    assert.deepStrictEqual(evObj(`(({ pos, neg }) => ({ pos, neg }))(_rgTravail(_rg, ${JSON.stringify(s)}))`), { pos: 'felicitations', neg: [] });
  } finally { ev(FIN); }
});

test('lecture d’une réponse : coupée, en texte, abîmée', () => {
  const l = t => evObj(`_rgLire(${JSON.stringify(t)})`);
  assert.deepStrictEqual(l('```json\n{"remarques":[{"eleve":"[Élève 3]","remarque":"Bien.","positif":"aucune","sanctions":[],"motif":"m"},{"eleve":"[Élève 4]","remar').map(x => x.n), [3]);
  assert.deepStrictEqual(l('### [Élève 7]\nTexte libre.').map(x => [x.n, x.remarque]), [[7, 'Texte libre.']]);
  assert.deepStrictEqual(l('rien'), []); assert.deepStrictEqual(l('{"remarques":[null,3,{"eleve":"x"}]}'), []);
});

test('alertes : trop long, sanction, repère, prénom, expressions de la consigne', () => {
  ev(DEMO);
  const a = (t, max = 600) => evObj(`_rgAlertes({ prenom: 'Zoé' }, { corps: ${JSON.stringify(t)} }, ${JSON.stringify(t)}, ${max}, _rgInterdits(RG_CONSIGNE))`).join('|');
  assert.strictEqual(a('Zoé obtient de bons résultats.'), '');
  assert.match(a('Zoé obtient de bons résultats.', 10), /trop long de 20/);
  assert.match(a('Zoé reçoit un avertissement.'), /sanction/); assert.match(a('[Élève 3] et Zoé.'), /repère/);
  assert.match(a('Bon travail.'), /prénom/); assert.match(a('Zoé affiche des résultats corrects.'), /« affiche des résultats »/);
  assert.deepStrictEqual(evObj(`_rgInterdits("Écrivez « oui ».\\n- N'écrivez jamais : « non », « jamais plus ».")`), ['non', 'jamais plus']);
});

test('consigne : réécrite, remise par défaut, un cran chacune', () => {
  ev(DEMO);
  ev(`rgConsigneUI('Ma consigne')`);
  assert.strictEqual(ev(`_rgConsigne()`), 'Ma consigne'); assert.ok(ev(`_rgSysteme()`).startsWith('Ma consigne'));
  ev(`rgConsigneUI(null)`);
  assert.strictEqual(ev(`_prefs().rgConsigne`), ''); assert.strictEqual(ev(`_rgConsigne()`), ev(`RG_CONSIGNE`));
  assert.strictEqual(ev(`undoStack.length`), 2);
  assert.match(ev(`RG_CONSIGNE`), /légère hausse ou baisse[^\n]*\n- La remarque précédente sert seulement/);
  assert.ok(ev(`RG_CONSIGNE.length`) < ev(`RG_MAX_CONSIGNE`));
  for (const x of evObj(`RG_CONSIGNE.split('EXEMPLES')[1].split('\\n').filter(l => l.startsWith('- ')).map(l => ({ l: l.length, i: _rgInterdits(RG_CONSIGNE).filter(m => _iaPlie(l).includes(_iaPlie(m))) }))`)) { assert.ok(x.l < 450); assert.deepStrictEqual(x.i, [], 'les exemples respectent la consigne'); }
});

test('la fiche : choisir une mention réécrit la fin de la remarque, un avertissement n’y touche pas', () => {
  ev(DEMO);
  const s = ev(`getCls().eleves[5]`), J = JSON.stringify(s);
  ev(`_ficheSid = ${J}; _ficheMoment = 'bil:conseil:0'; undoStack.length = 0;`);
  const t = () => ev(`_bilanCible(getCls(), ${J}, _rgMode(_rgCols(getCls())[0])).texte`), avant = t();
  ev(`ficheMentionUI(${J}, 'neg', 'av_travail')`);
  assert.strictEqual(t(), avant); assert.strictEqual(ev(`undoStack.length`), 1);
  ev(`ficheMentionUI(${J}, 'pos', 'felicitations')`);
  assert.ok(t().endsWith('Félicitations du conseil de classe.'));
  ev(`ficheMentionUI(${J}, 'pos', 'felicitations')`);
  assert.ok(!/du conseil de classe\.$/.test(t()), 'recliquer la retire');
  const h = ev(`_ficheMentionsHTML(getCls(), S.eleves[${J}], _rgCols(getCls())[0])`);
  assert.match(h, /aria-pressed="true"[^>]*>✓ Avertissement travail/);
  assert.strictEqual(ev(`_ficheMentionsHTML(getCls(), S.eleves[${J}], { type: 'mois', date: '2025-01-01', key: 'x' })`), '', 'au conseil seulement');
});

test('feuille du conseil : tout l’essentiel, les avertissements, échappé ; et le tableau du moment les montre aussi', () => {
  ev(DEMO);
  ev(`S.eleves[getCls().eleves[0]].nom = '<b>X</b>'; mentionDefSet('av_travail', { label: '<i>AT</i>' })`);
  const o = evObj(`_conseilPrintHTML(getCls(), _rgCols(getCls())[0])`);
  assert.strictEqual((o.html.match(/<tr>/g) || []).length, o.n + 1);
  assert.match(o.html, /&lt;i&gt;AT&lt;\/i&gt;/); assert.match(o.html, /&lt;b&gt;X/); assert.ok(!/<b>X|<i>AT/.test(o.html));
  assert.match(o.html, /À ne pas distribuer/); assert.match(o.html, /Félicitations : 1/); assert.match(o.html, /Décision du conseil/);
  const p = ev(`_periodePrintHTML(getCls(), 0, { col: _rgCols(getCls())[0], type: 'conseil', blocs: ['bilan'], forme: 'tableau' }).html`);
  assert.match(p, /<strong>Proposé :<\/strong> &lt;i&gt;AT/);
});

test('chargement : une entrée abîmée est réparée, une saine ne change pas', () => {
  ev(DEMO);
  const s = JSON.stringify(ev(`getCls().eleves[7]`)), avant = ev(`JSON.stringify(S)`);
  ev(`postLoadHook()`); assert.strictEqual(ev(`JSON.stringify(S)`), avant);
  ev(`S.eleves[${s}].mentions = [null, { date: 'x', type: 'conseil' }, { id: 'a', date: '2025-01-12', type: 'conseil', pos: 4, neg: ['av_travail', 7] }]; postLoadHook();`);
  assert.deepStrictEqual(evObj(`S.eleves[${s}].mentions`), [{ id: 'a', date: '2025-01-12', type: 'conseil', pos: '', neg: ['av_travail'] }]);
  ev(`S.eleves[${s}].mentions = 'x'; postLoadHook();`); assert.strictEqual(ev(`S.eleves[${s}].mentions`), undefined);
});

test('le cache est compté à son prix dans le coût', () => {
  assert.ok(Math.abs(ev(`_iaCout(IA_MODELES[0].id, { entree: 0, sortie: 0, cacheR: 1e6 })`) - 0.2) < 1e-9);
  assert.ok(Math.abs(ev(`_iaCout(IA_MODELES[0].id, { entree: 0, sortie: 0, cacheW: 1e6 })`) - 5) < 1e-9);
});
