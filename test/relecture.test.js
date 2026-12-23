// 🔎 Relecture des appréciations et 🏫 bulletin de classe (v1.109.0). Noms inventés.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadApp } = require('./harness.js');
const app = loadApp();
const ev = c => app.__TESTEVAL(c);
const evObj = c => JSON.parse(JSON.stringify(app.__TESTEVAL(c)));
app.__u8 = new Uint8Array(fs.readFileSync(path.join(__dirname, 'fixtures', 'bulletin-classe-invente.pdf')));
const CLASSE = `S = _emptyState(); postLoadHook(); S.classes['5C'] = { id:'5C', nom:'5e C', annee:'2026-27', eleves:['a','b','c','d'], ord:0, rooms:{} }; S.cur = '5C';
  S.eleves = { a:{ id:'a', nom:'ORMEAU', prenom:'Lucas', civilite:'M' }, b:{ id:'b', nom:'TREMBLE', prenom:'Chloé', civilite:'F' }, c:{ id:'c', nom:'HOUX', prenom:'Marie-Lou', civilite:'F' }, d:{ id:'d', nom:'SORBIER', prenom:'Rose', civilite:'F' } };
  for (const s of Object.values(S.eleves)) Object.assign(s, { classe_id:'5C', tags:[] }); S.prefs.avisNom = 'M. ALPHA'; postLoadHook(); undoStack.length = 0; _relec = null; _relecLot = null;`;
const FEUILLE = `globalThis.camp = avisCampagneCreer(getCls(), { pIdx: 0, disciplines: ['maths', 'francais'], objectif: 'conseil', colonnes: AVIS_MODELES.find(m => m.key === 'bulletin').colonnes });
  camp.source = 'bulletin'; camp.disciplines.find(d => d.id === 'maths').profs = 'M. CÈDRE'; camp.disciplines.find(d => d.id === 'francais').profs = 'Mme IF';`;
const prenoms = (sid, t) => evObj(`(() => { const s = S.eleves['${sid}']; return _relecPrenoms(s, Object.values(S.eleves).filter(x => x !== s), ${JSON.stringify(t)}, new Set(['calme'])).map(p => [${JSON.stringify(t)}.slice(p.d, p.f), p.t, p.c]); })()`);

test('prénoms : une faute, un accent, un trait d’union, une minuscule ; bien écrit = rien', () => {
  ev(CLASSE);
  assert.deepStrictEqual(prenoms('a', 'Lcuas progresse. Lucass aussi, et lucas encore.'), [['Lcuas', 'prenom', 'Lucas'], ['Lucass', 'prenom', 'Lucas'], ['lucas', 'prenom', 'Lucas']]);
  assert.deepStrictEqual(prenoms('b', 'Chloe est sérieuse.'), [['Chloe', 'prenom', 'Chloé']]);
  assert.deepStrictEqual(prenoms('c', 'Marie Lou est sérieuse, Marie-Lou aussi, MARIE-LOU aussi.'), [['Marie Lou', 'prenom', 'Marie-Lou']]);
  for (const [s, t] of [['a', 'Lucas travaille. LUCAS aussi.'], ['b', 'CHLOE et CHLOÉ : très bien.'], ['a', 'Calme et sérieux.'], ['d', 'Une rose sur la table, bon travail.'], ['a', 'Bon semestre.'], ['a', 'M. Lucass l’aide.']])
    assert.deepStrictEqual(prenoms(s, t), [], t);
});
test('le prénom d’un AUTRE élève est une question, jamais une correction', () => {
  ev(CLASSE);
  assert.deepStrictEqual(prenoms('a', 'Chloé doit se reprendre.'), [['Chloé', 'autre', '']]);
  assert.strictEqual(ev(`_relecCorrige('Chloé doit.', [{ d: 0, f: 5, c: '', t: 'autre', on: true }])`), 'Chloé doit.');
});
test('ce qui part : aucun nom, même mal écrit, ni matière ; fille ou garçon ; la réponse se pose sur le vrai texte', () => {
  ev(CLASSE); ev(FEUILLE);
  ev(`camp.avis = { a: { maths: { appreciation: 'Lcuas est sérieuse et Lucas aide Chloé. Les leçon sont sues.' } }, b: { francais: { appreciation: 'Chloé doit d’avantage participé en classe.' } }, c: { francais: { appreciation: 'Très bien.' } } };`);
  const o = evObj(`(() => { _relecLot = _relecPreparer(getCls(), camp, false, () => 0.999); return _relecLot.json; })()`);
  assert.ok(!/lucas|lcuas|chlo|ormeau|tremble|maths|fran/i.test(JSON.stringify(o.avis)), JSON.stringify(o.avis));
  assert.deepStrictEqual(o.avis.map(a => a.eleve).sort(), ['fille', 'fille', 'garçon']);
  const id = t => o.avis.find(a => a.texte.includes(t)).id, el = o.avis.find(a => a.texte.includes('leçon')).texte.split(' ')[0];
  app.__rep = JSON.stringify({ resultats: [
    { id: id('leçon'), fautes: [{ extrait: `${el} est sérieuse et`, correction: `${el} est sérieux et`, type: 'accord', explication: `accord avec ${el}` }, { extrait: 'Les leçon sont', correction: 'Les leçons sont', type: 'accord', explication: 'pluriel' }] },
    { id: id('avantage'), fautes: [{ extrait: "d'avantage participé en", correction: "davantage participer en", type: 'orthographe', explication: 'x' }, { extrait: 'pas là', correction: 'ici', type: 'mot', explication: '' }, { extrait: 'en classe', correction: 'en classe', type: 'mot', explication: '' }] },
    { id: id('Très bien'), fautes: [] }] });
  const r = evObj(`_relecAppliquer(_relecLot, __rep)`);
  assert.deepStrictEqual(r, { avis: 3, fautes: 3, perdus: 1 });
  const T = evObj(`_relecTout(getCls(), camp)`), A = T.find(x => x.sid === 'a'), B = T.find(x => x.sid === 'b');
  assert.deepStrictEqual(A.pts.map(p => [A.texte.slice(p.d, p.f), p.c, p.t]), [['Lcuas', 'Lucas', 'prenom'], ['sérieuse', 'sérieux', 'accord'], ['Chloé', '', 'autre'], ['leçon', 'leçons', 'accord']]);
  assert.strictEqual(ev(`(() => { const x = _relecTout(getCls(), camp).find(y => y.sid === 'a'); return _relecCorrige(x.texte, x.pts); })()`), 'Lucas est sérieux et Lucas aide Chloé. Les leçons sont sues.');
  assert.strictEqual(ev(`(() => { const x = _relecTout(getCls(), camp).find(y => y.sid === 'b'); return _relecCorrige(x.texte, x.pts); })()`), 'Chloé doit davantage participer en classe.');
  assert.ok(T.every(x => x.vu)); assert.strictEqual(ev('undoStack.length'), 1);
  // Un texte réécrit par son auteur : ses fautes ne valent plus.
  ev(`camp.avis.a.maths.appreciation = 'Lucas est sérieux.'`);
  assert.deepStrictEqual(evObj(`_relecTout(getCls(), camp).find(x => x.sid === 'a')`).pts, []);
});
test('un mot oublié ou en trop se lit avec son voisin ; une réécriture sans changement n’est rien', () => {
  const p = (t, e, c) => evObj(`(() => { const it = { texte: ${JSON.stringify(t)}, table: { jetons: {} } }; const x = _relecPlace(it, { extrait: ${JSON.stringify(e)}, correction: ${JSON.stringify(c)} }, 0); return x ? _relecCorrige(it.texte, [{ ...x, on: true }]) : x; })()`);
  assert.strictEqual(p('Il doit plus travailler.', 'doit plus', 'doit bien plus'), 'Il doit bien plus travailler.');
  assert.strictEqual(p('Il a a progressé.', 'a a progressé', 'a progressé'), 'Il a progressé.');
  assert.strictEqual(p('L’élève écoute.', "L'élève écoute", "L'élève écoute"), 0);
  assert.strictEqual(p('Rien.', 'absent', 'présent'), null);
});
test('un message par collègue, toutes ses matières ; le sien n’en a pas ; décocher retire du message ; tout est échappé', () => {
  ev(CLASSE); ev(FEUILLE);
  ev(`S.eleves.a.nom = 'OR<b>MEAU'; camp.disciplines.find(d => d.id === 'francais').profs = 'M. CÈDRE';
    camp.avis = { a: { maths: { appreciation: 'Lcuas <i>progresse</i>.' }, francais: { appreciation: 'Lucass lit.' } } };`);
  const g = evObj(`_relecGroupes(getCls(), camp)`);
  assert.strictEqual(g.length, 1); assert.strictEqual(g[0].n, 2); assert.strictEqual(g[0].discs.length, 2);
  const h = ev(`_relecMessageRiche(getCls(), camp, _relecGroupes(getCls(), camp)[0])`), t = ev(`_relecMessage(getCls(), camp, _relecGroupes(getCls(), camp)[0])`);
  assert.ok(!/<b>MEAU|<i>progresse/.test(h)); assert.match(h, /OR&lt;b&gt;MEAU Lucas<\/b>/); assert.match(h, /→ <b>Lucas<\/b>/);
  assert.match(t, /^Bonjour,\n\nEn relisant les appréciations du bulletin de la 5e C/); assert.match(t, /Mon Bureau Numérique avant le conseil de classe \?/); assert.ok(!/\*\*|undefined|\{/.test(t), t);
  assert.match(ev(`_relecObjet(getCls(), camp, _relecGroupes(getCls(), camp)[0])`), /^Appréciations du bulletin de la 5e C : 2 points à vérifier \(/);
  ev(`openRelec(camp.id); relecCocheUI('a', 'maths', 'appreciation', '0-5', false)`);
  assert.strictEqual(evObj(`_relecGroupes(getCls(), camp)[0].n`), 1);
  assert.ok(!/Lcuas/.test(ev(`_relecMessage(getCls(), camp, _relecGroupes(getCls(), camp)[0])`)));
  ev(`relecCocheUI('a', 'maths', 'appreciation', '0-5', true)`); assert.strictEqual(evObj(`_relecGroupes(getCls(), camp)[0].n`), 2);
  ev(`camp.disciplines.forEach(d => { d.profs = 'M. Alpha'; })`); assert.strictEqual(evObj(`_relecGroupes(getCls(), camp)[0].moi`), true);
});
test('un fichier abîmé ou un élève supprimé : rien ne reste, rien ne casse', () => {
  ev(CLASSE); ev(FEUILLE);
  ev(`camp.avis = { a: { maths: { appreciation: 'Bien.' } } }; camp.relec = { a: { maths: { appreciation: { h: _tonHash('Bien.'), vu: 1, off: 'x', f: [null, { d: -1, f: 3, c: 'x' }, { d: 0, f: 99, c: 'x' }, { d: 0, f: 4, c: 'Bon', t: 'constructor' }] } } }, b: 'x' }; _sanitizeCoreSections();`);
  assert.deepStrictEqual(evObj(`_relecTout(getCls(), camp)[0].pts.map(p => [p.c, p.t])`), [['Bon', 'orthographe']]);
  assert.strictEqual(ev(`'b' in camp.relec`), false);
  ev(`_purgeStudentRefs('a')`); assert.ok(!/"a":/.test(JSON.stringify(evObj('camp.relec'))));
});

test('le bulletin de classe : une remarque par matière, son professeur, son groupe ; pas les cases vides ni les pôles', async () => {
  const r = JSON.parse(await ev(`_recapPages(__u8).then(P => JSON.stringify({ c: _bullClasseLire(P), e: _bullLire(P).eleves.length }))`));
  assert.strictEqual(r.e, 0);
  assert.deepStrictEqual([r.c.periode, r.c.annee, r.c.classe], ['Premier semestre', '2026-2027', '5C']);
  assert.deepStrictEqual(r.c.lignes, [
    { mat: 'ANGLAIS', profs: 'M. CEDRE', texte: 'Les cahiers sont tenus. Les élèves lisent volontiers à voix haute, malgré des retards.', groupe: '5C' },
    { mat: 'ALLEMAND BILINGUE', profs: 'Mme IF, Mme SAULE', texte: 'Des dialogues vivants. Ils récite bien.', groupe: '5BC-BIL-LCE' },
    { mat: 'ARTS PLASTIQUES', profs: 'Mme PIN', texte: 'Un travail soigné, dans la bonne humeur.', groupe: '5C' },
    { mat: 'ENS.RELIG.CATHOLIQUE', profs: 'Mme ORME', texte: 'Groupe bienveillant.', groupe: '10463~groupeoption c_2026_5c-catho' }]);
  // Le PDF des bulletins d'élèves n'est pas pris pour lui.
  app.__u9 = new Uint8Array(fs.readFileSync(path.join(__dirname, 'fixtures', 'bulletin-mbn-invente.pdf')));
  assert.strictEqual(await ev(`_recapPages(__u9).then(P => _bullClasseLire(P))`), null);
});
test('rangé par période, il part à l’IA (un groupe n’est pas la classe), se relit, et un import remplace le précédent', async () => {
  ev(CLASSE); ev(FEUILLE);
  await ev(`_recapPages(__u8).then(P => { const l = _bullClasseLire(P).lignes; remClasseSet(getCls(), 0, l, 'x.pdf'); remClasseSet(getCls(), 0, l, 'y.pdf'); })`);
  assert.deepStrictEqual(evObj(`getCls().remarquesClasse.map(e => [e.type, e.fichier, e.lignes.length])`), [['conseil', 'y.pdf', 4]]);
  const t = ev(`(() => { const c = getCls(), col = _chaleurMomentsTous(c).find(x => x.type === 'conseil'); return _iaClasseTexte(c, col, { a: 1 }, new Set(['collegues'])).texte; })()`);
  assert.match(t, /Remarques des collègues sur la classe :\n– Anglais : Les cahiers sont tenus/); assert.match(t, /Allemand bilingue \(un groupe seulement\) : /); assert.ok(!/CEDRE|SAULE/.test(t));
  // La relecture les prend aussi, sans élève.
  const o = evObj(`_relecPreparer(getCls(), camp, false, () => 0.999).json.avis`); assert.strictEqual(o.length, 4); assert.ok(o.every(a => a.eleve === 'classe'));
  ev(`_relecLot = _relecPreparer(getCls(), camp, false); globalThis.__i = _relecLot.items.find(x => /récite/.test(x.texte)).id; _relecAppliquer(_relecLot, JSON.stringify({ resultats: [{ id: __i, fautes: [{ extrait: 'Ils récite', correction: 'Ils récitent', type: 'conjugaison', explication: 'pluriel' }] }] }))`);
  assert.match(ev(`_relecMessage(getCls(), camp, _relecGroupes(getCls(), camp).find(g => g.n))`), /Remarque sur la classe : « Des dialogues vivants\. Ils récite bien\. » → récitent \(pluriel\)/);
  // Fichier abîmé : seules les lignes lisibles restent.
  ev(`getCls().remarquesClasse = [{ id: 'x', date: '2026-12-01', lignes: [{ mat: 'A', texte: 'B', profs: 3 }, 'x', { mat: 4, texte: 'c' }] }, null, { date: 'z' }]; _sanitizeCoreSections();`);
  assert.deepStrictEqual(evObj(`getCls().remarquesClasse[0].lignes`), [{ mat: 'A', texte: 'B', profs: '', groupe: '' }]);
});
test('ajuster la synthèse : le texte actuel sans nom, les demandes déjà faites, la nouvelle ; les versions se retrouvent', () => {
  ev(CLASSE);
  const st = `{ cid: '5C', codes: { a: 1 }, txt: 'Moment : conseil.', table: { jetons: {}, par: {} }, ok: [], ignores: [], rep: 'Une classe vive, Lucas compris.', personnes: () => _iaPersonnes(getCls(), null, { a: 1 }) }`;
  const r = evObj(`(() => { const st = ${st}; st.dem = 'Plus court.'; _iaClRecue(st, '{"synthese":"Vive."}'); const a = _iaClAjusterJSON(st, 'Parler de Lucas ORMEAU.').json; return { v: st.v, iv: st.iv, rep: st.rep, dits: st.dits, a }; })()`);
  assert.deepStrictEqual([r.v, r.iv, r.rep, r.dits], [['Une classe vive, Lucas compris.', 'Vive.'], 1, 'Vive.', ['Plus court.']]);
  assert.strictEqual(r.a.synthese_actuelle, 'Vive.'); assert.deepStrictEqual(r.a.deja_demande, ['Plus court.']);
  assert.ok(!/lucas|ormeau/i.test(JSON.stringify(r.a))); assert.match(r.a.consigne, /sans changer le reste/);
});
