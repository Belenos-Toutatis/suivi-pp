// 📤 Envoi direct à Claude (v1.73.0) : la requête (ce qui part, et rien d'autre), la lecture du flux, le coût, le
// journal du poste, la clé hors de S, et un envoi complet sur un `fetch` simulé. Aucun appel réseau réel.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./harness');

const sb = loadApp();
const ev = c => sb.__TESTEVAL(c);
const evObj = c => JSON.parse(JSON.stringify(sb.__TESTEVAL(c)));
const DEMO = `S = _emptyState(); postLoadHook(); createDemo({ force: true }); postLoadHook(); undoStack.length = 0; _ficheMoment = null;
  for (const k of [LS_IA_CLE, LS_IA_API, LS_IA_JOURNAL, LS_IA_LOT]) localStorage.removeItem(k); for (const k in _iaLotEtats) delete _iaLotEtats[k];
  renderDonnees = () => {};`;
const ELS = `window.__els = new Map(); window.__gid = document.getElementById;
  document.getElementById = id => { if (!__els.has(id)) __els.set(id, document.createElement('div')); return __els.get(id); };`;
const FIN_ELS = `document.getElementById = __gid;`;
const CLE = 'sk-ant-api03-ABCDEFGHIJKLMNOP_test-1234';
const html = fs.readFileSync(path.join(__dirname, '..', 'suivi pp.html'), 'utf8');

// Un flux SSE comme celui de l'API, découpé en morceaux arbitraires.
function flux(texte, { modele = 'claude-opus-5-6', entree = 8000, sortie = 3000, stop = 'end_turn', avant = [] } = {}) {
  const evs = [
    { type: 'message_start', message: { id: 'msg_1', model: modele, usage: { input_tokens: entree, output_tokens: 1 } } },
    { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } },
    { type: 'content_block_stop', index: 0 },
    ...avant,
    { type: 'content_block_start', index: 1, content_block: { type: 'text', text: '' } },
    ...texte.match(/.{1,7}/gs).map(t => ({ type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: t } })),
    { type: 'content_block_stop', index: 1 },
    { type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: sortie } },
    { type: 'message_stop' },
  ];
  return evs.map(e => `event: ${e.type}\r\ndata: ${JSON.stringify(e)}\r\n\r\n`).join('');
}
const morceaux = (s, n) => { const r = []; for (let i = 0; i < s.length; i += n) r.push(s.slice(i, i + n)); return r; };

test('la requête : le contenu exact, les en-têtes du navigateur, ni température ni réglage de réflexion', () => {
  ev(DEMO);
  const r = evObj(`[_iaRequete('eleve', 'CONSIGNE\\n\\nTEXTE', { modele: 'claude-opus-5-6', espace: '' }, ${JSON.stringify(CLE)}),
    _iaRequete('lot', '{"a":1}', { modele: 'claude-haiku-5-5', espace: 'wrkspc_01ABC' }, ${JSON.stringify(CLE)})]`);
  const [a, b] = r;
  assert.strictEqual(a.url, 'https://api.anthropic.com/v1/messages');
  assert.deepStrictEqual(a.body.messages, [{ role: 'user', content: 'CONSIGNE\n\nTEXTE' }], 'rien d’autre que le contenu');
  assert.strictEqual(a.headers['x-api-key'], CLE);
  assert.strictEqual(a.headers['anthropic-version'], '2026-10-21');
  assert.strictEqual(a.headers['anthropic-dangerous-direct-browser-access'], 'true');
  assert.strictEqual(a.body.model, 'claude-opus-5-6');
  assert.strictEqual(a.body.stream, true);
  assert.strictEqual(a.body.fallbacks, 'default');
  assert.strictEqual(a.headers['anthropic-beta'], 'server-side-fallback-2026-07-01');
  for (const k of ['temperature', 'top_p', 'top_k', 'thinking', 'system']) assert.ok(!(k in a.body), k);
  assert.ok(!a.body.output_config.format, 'pas de forme imposée pour un élève');
  assert.ok(!('anthropic-workspace-id' in a.headers));
  // Toute la classe : la forme de réponse imposée ; Haiku sans secours ; l'espace de travail s'il est réglé.
  assert.strictEqual(b.body.output_config.format.type, 'json_schema');
  assert.deepStrictEqual(b.body.output_config.format.schema.required, ['syntheses']);
  assert.ok(!('fallbacks' in b.body) && !('anthropic-beta' in b.headers), 'Haiku : pas de fallbacks');
  assert.strictEqual(b.headers['anthropic-workspace-id'], 'wrkspc_01ABC');
  assert.ok(b.body.max_tokens > a.body.max_tokens);
});

test('le flux : morceaux coupés n’importe où, \\r\\n, réflexion ignorée, usage et fin lus', () => {
  ev(DEMO);
  const brut = flux('Bonne période, [Élève] progresse.', { entree: 8123, sortie: 3456 });
  for (const n of [1, 5, 37, brut.length]) {
    const e = evObj(`(() => { const s = _iaSSE(); let e = _iaFluxInit(); for (const m of ${JSON.stringify(morceaux(brut, n))}) for (const x of s.pousse(m)) e = _iaFlux(e, x); return e; })()`);
    assert.strictEqual(e.texte, 'Bonne période, [Élève] progresse.', `morceaux de ${n}`);
    assert.strictEqual(e.entree, 8123); assert.strictEqual(e.sortie, 3456); assert.strictEqual(e.stop, 'end_turn');
    assert.strictEqual(e.modele, 'claude-opus-5-6');
  }
  // Un modèle refuse, un autre reprend : ce que le premier avait écrit ne compte plus.
  const repris = flux('Texte du second.', { avant: [
    { type: 'content_block_start', index: 9, content_block: { type: 'text', text: 'Début du premier' } },
    { type: 'content_block_start', index: 10, content_block: { type: 'fallback', from: { model: 'claude-opus-5-6' }, to: { model: 'claude-opus-5' } } }] });
  const e2 = evObj(`(() => { const s = _iaSSE(); let e = _iaFluxInit(); for (const x of s.pousse(${JSON.stringify(repris)})) e = _iaFlux(e, x); return e; })()`);
  assert.strictEqual(e2.texte, 'Texte du second.');
  assert.strictEqual(e2.secours, 'claude-opus-5');
  const e3 = evObj(`_iaFlux(_iaFluxInit(), { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } })`);
  assert.strictEqual(e3.erreur, 'Le service est surchargé : réessayez dans quelques minutes.');
});

test('le coût : au tarif du modèle, mis en mots ; le journal compte le mois, sans aucune donnée d’élève', () => {
  ev(DEMO);
  const c = evObj(`[_iaCout('claude-opus-5-6', { entree: 1e6, sortie: 1e6 }), _iaCout('claude-sonnet-5-6', { entree: 10000, sortie: 5000 }),
    _iaCout('inconnu', { entree: 1e6 }), _iaDollars(0.1234), _iaDollars(0.004), _iaDollars(0), _iaJetons(12345)]`);
  assert.strictEqual(c[0], 24);
  assert.ok(Math.abs(c[1] - 0.07) < 1e-9);
  assert.strictEqual(c[2], 4, 'modèle inconnu : le tarif du modèle par défaut');
  assert.deepStrictEqual(c.slice(3), ['0,12 $', 'moins de 0,01 $', '0 $', '12 345']);
  const m = evObj(`(() => { const now = new Date(2026, 9, 23, 12), ilya = new Date(2026, 8, 30, 12);
    const j = [{ ts: ilya.getTime(), cout: 5 }, { ts: now.getTime(), cout: 0.25 }, { ts: now.getTime() - 3600e3, cout: 0.5 }];
    return _iaJournalMois(j, now); })()`);
  assert.deepStrictEqual(m, { n: 2, cout: 0.75 });
});

test('les erreurs, en clair : clé refusée, espace de travail, crédit épuisé, surcharge', () => {
  ev(DEMO);
  const t = evObj(`[_iaErreurTexte(401, null),
    _iaErreurTexte(400, { error: { type: 'invalid_request_error', message: 'This API key is not scoped to a workspace, so this request must include the anthropic-workspace-id header' } }),
    _iaErreurTexte(400, { error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } }),
    _iaErreurTexte(529, { error: { type: 'overloaded_error', message: 'Overloaded' } })]`);
  assert.match(t[0], /clé est refusée/);
  assert.match(t[1], /espace de travail/);
  assert.match(t[2], /Crédit épuisé/);
  assert.match(t[3], /surchargé/);
});

test('la clé : sur ce poste seulement — jamais dans S ni dans l’export, jamais réécrite dans la page', () => {
  ev(DEMO);
  ev(`iaApiCleUI(${JSON.stringify(CLE)})`);
  assert.strictEqual(ev(`_iaCle()`), CLE);
  assert.ok(!ev(`JSON.stringify(S)`).includes('sk-ant'), 'pas dans S');
  assert.ok(!String(ev(`localStorage.getItem(LS_KEY) || ''`)).includes('sk-ant'), 'pas dans la sauvegarde locale');
  const h = ev(`_iaReglagesHTML()`);
  assert.ok(!h.includes(CLE), 'la clé entière n’est jamais dans la page');
  assert.match(h, /sk-ant-…1234/);
  assert.match(h, /platform\.claude\.com\/settings\/keys/);
  assert.match(h, /platform\.claude\.com\/settings\/billing/);
  assert.match(ev(`_iaApiLigneHTML()`), /crédit restant/);
  // Une clé d'administration, ou mal copiée, est refusée ; effacer la retire.
  ev(`iaApiCleUI('sk-ant-admin01-XXXXXXXXXXXXXXXX')`); assert.strictEqual(ev(`_iaCle()`), CLE);
  ev(`iaApiCleUI('sk ant 123')`); assert.strictEqual(ev(`_iaCle()`), CLE);
  ev(`iaApiCleUI('')`); assert.strictEqual(ev(`_iaCle()`), '');
  assert.match(ev(`_iaApiLigneHTML()`), /la régler/);
});

test('la CSP n’ouvre que l’API d’Anthropic, en plus de GitHub', () => {
  const csp = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(html)[1];
  const cs = /connect-src ([^;]+)/.exec(csp)[1].trim().split(/\s+/);
  assert.deepStrictEqual(cs, ["'self'", 'https://api.github.com', 'https://api.anthropic.com']);
});

test('un envoi complet (toute la classe) sur un fetch simulé : rien ne part sans « J’ai relu », la réponse arrive à l’étape 3, le coût est noté', async () => {
  ev(DEMO); ev(ELS);
  ev(`globalThis.__appels = []; globalThis.__flux = null;
    fetch = async (url, o) => { __appels.push({ url, o }); const enc = new TextEncoder(), m = __flux.slice(); let i = 0;
      return { ok: true, status: 200, body: { getReader: () => ({ read: async () => i < m.length ? { value: enc.encode(m[i++]), done: false } : { done: true } }) } }; };`);
  ev(`localStorage.setItem(LS_IA_CLE, ${JSON.stringify(CLE)})`);
  ev(`(() => { const cls = getCls(), col = _ficheMoments(cls).find(c => c.key === 'bil:conseil:0'); _iaLotOuvrir(cls, col); })()`);
  ev(`localStorage.setItem(LS_IA_VEILLE, JSON.stringify({ ts: Date.now(), neufs: [] }))`);   // liste des modèles déjà vérifiée : seul l'envoi compte ici
  const avantIA = ev(`Object.values(S.eleves).reduce((n, s) => n + (s.synthIA || []).length, 0)`);
  const codes = evObj(`_iaLot.codes`);
  const sids = Object.keys(codes);
  ev(`iaLotEnvoyerUI()`);
  const contenu = ev(`document.getElementById('miaenv-txt').value`);
  assert.strictEqual(contenu, ev(`_iaEnvoi.contenu`));
  assert.ok(JSON.parse(contenu).eleves.length === sids.length, 'le JSON de toute la classe, montré en entier');
  // Sans la case cochée : rien ne part.
  await ev(`iaEnvoiGoUI()`);
  assert.strictEqual(ev(`__appels.length`), 0);
  const rep = JSON.stringify({ syntheses: [{ eleve: `[Élève ${codes[sids[0]]}]`, synthese: 'Une période sérieuse.' }, { eleve: `[Élève ${codes[sids[1]]}]`, synthese: 'Des progrès.' }] });
  ev(`__flux = ${JSON.stringify(morceaux(flux(rep, { entree: 9000, sortie: 4000 }), 23))}`);
  ev(`document.getElementById('miaenv-ok').checked = true`);
  await ev(`iaEnvoiGoUI()`);
  const a = evObj(`__appels.map(x => ({ url: x.url, body: JSON.parse(x.o.body), h: x.o.headers }))`);
  assert.strictEqual(a.length, 1);
  assert.strictEqual(a[0].body.messages[0].content, contenu, 'exactement le texte montré');
  for (const s of sids) { const n = ev(`S.eleves[${JSON.stringify(s)}].nom`); assert.ok(!a[0].body.messages[0].content.includes(n), 'aucun nom'); }
  assert.strictEqual(ev(`document.getElementById('miac-rep').value`), rep);
  const revue = evObj(`_iaLot.revue.lignes.map(l => ({ sid: l.sid, texte: l.texte }))`);
  assert.deepStrictEqual(revue, [{ sid: sids[0], texte: 'Une période sérieuse.' }, { sid: sids[1], texte: 'Des progrès.' }].sort((x, y) => sids.indexOf(x.sid) - sids.indexOf(y.sid)), 'la revue est faite');
  assert.strictEqual(ev(`Object.values(S.eleves).reduce((n, s) => n + (s.synthIA || []).length, 0)`), avantIA, 'rien n’est rangé tout seul');
  const j = evObj(`_iaJournal()`);
  assert.strictEqual(j.length, 1);
  assert.strictEqual(j[0].sorte, 'lot'); assert.strictEqual(j[0].entree, 9000); assert.strictEqual(j[0].sortie, 4000);
  assert.ok(Math.abs(j[0].cout - (9000 * 4 + 4000 * 20) / 1e6) < 1e-9);
  assert.ok(!JSON.stringify(j).includes('Élève'), 'le journal ne garde que des chiffres');
  ev(FIN_ELS);
});

test('un envoi refusé par l’API : rien n’est posé à l’étape 3, l’erreur est dite', async () => {
  ev(DEMO); ev(ELS);
  ev(`fetch = async () => ({ ok: false, status: 401, json: async () => ({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }) });`);
  ev(`localStorage.setItem(LS_IA_CLE, ${JSON.stringify(CLE)})`);
  ev(`(() => { const cls = getCls(), col = _ficheMoments(cls).find(c => c.key === 'bil:conseil:0'); _iaLotOuvrir(cls, col); document.getElementById('miac-rep').value = ''; })()`);
  ev(`iaLotEnvoyerUI(); document.getElementById('miaenv-ok').checked = true;`);
  await ev(`iaEnvoiGoUI()`);
  assert.strictEqual(ev(`document.getElementById('miac-rep').value`), '');
  assert.strictEqual(evObj(`_iaJournal()`).length, 0, 'aucun jeton compté : rien noté');
  assert.strictEqual(ev(`_iaEnvoi.encours`), false);
  ev(FIN_ELS);
});

test('le pas-à-pas : ouvert sans clé, replié avec ; l’espace de travail et son plafond AVANT la clé', () => {
  ev(DEMO);
  const sans = ev(`_iaReglagesHTML()`);
  assert.match(sans, /<details class="ia-guide" open>/, 'ouvert tant qu’il n’y a pas de clé');
  const i = k => sans.indexOf(k);
  assert.ok(i('settings/workspaces') > 0 && i('plafond de dépense mensuel') > i('settings/workspaces') && i('settings/keys') > i('plafond de dépense mensuel'),
    'espace de travail, puis plafond, puis clé');
  assert.match(sans, /<em>Portée<\/em> : l'espace <strong>Suivi PP<\/strong>/);
  assert.match(sans, /support\.claude\.com\/en\/articles\/17154008/, 'le crédit mensuel de l’abonnement Max');
  assert.match(sans, /31\/07\/20\d\d/, 'une expiration proposée : la fin de l’année scolaire');
  ev(`localStorage.setItem(LS_IA_CLE, ${JSON.stringify(CLE)})`);
  assert.match(ev(`_iaReglagesHTML()`), /<details class="ia-guide">/, 'replié une fois la clé enregistrée');
  ev(`localStorage.removeItem(LS_IA_CLE)`);
});

test('les cases cochées d’office : celles choisies par l’utilisateur (v1.73.2)', () => {
  ev(DEMO);
  assert.deepStrictEqual(evObj(`IA_BLOCS.filter(x => x.on).map(x => x.k)`), ['genre', 'obs', 'abs', 'moy', 'incid', 'avis', 'brouillon', 'bilans']);
});

test('la forme : longueur choisie et « sans chiffres » ajoutés après la consigne, dans ce qui est copié comme envoyé', () => {
  ev(DEMO);
  ev(`localStorage.removeItem(LS_IA_FORME); _ia = null; _iaLot = null;`);   // aucune fenêtre ouverte : pas de moment
  // D'office : moyenne, sans chiffres — pour les trois fenêtres.
  for (const s of ['eleve', 'lot', 'synthese']) assert.deepStrictEqual(evObj(`_iaForme('${s}')`), { longueur: 'moyenne', sansChiffres: true }, s);
  assert.match(ev(`_iaFormeTexte('eleve')`), /cinq à huit lignes[^]*N'écrivez aucune note ni valeur chiffrée[^]*niveau atteint et la progression/);
  // Une ou deux lignes, pour toute la classe ; chiffres permis pour la synthèse de la classe.
  ev(`iaFormeUI('lot', 'longueur', 'tres-courte'); iaFormeUI('synthese', 'sansChiffres', false); iaFormeUI('eleve', 'longueur', 'n-importe-quoi');`);
  assert.match(ev(`_iaFormeTexte('lot')`), /chaque synthèse tient en une ou deux lignes au plus/);
  assert.ok(!/chiffrée/.test(ev(`_iaFormeTexte('synthese')`)), 'chiffres permis : la phrase disparaît');
  assert.strictEqual(evObj(`_iaForme('eleve')`).longueur, 'moyenne', 'une valeur inconnue ne s’écrit pas');
  // Dans le JSON de toute la classe (copié, téléchargé, envoyé : la même construction).
  ev(ELS);
  ev(`(() => { const cls = getCls(), col = _ficheMoments(cls).find(c => c.key === 'bil:conseil:0'); _iaLotOuvrir(cls, col); })()`);
  // Au conseil, la longueur est celle de l'appréciation du bulletin (2026-12-23), jusqu'à un autre choix fait là.
  assert.match(ev(`_iaLotConstruire(_iaLot).consigne`), /600 caractères au plus, espaces compris/);
  ev(`iaFormeUI('lot', 'longueur', 'tres-courte')`);
  const j = JSON.parse(JSON.stringify(ev(`_iaLotConstruire(_iaLot)`)));
  assert.ok(j.consigne.startsWith(ev(`_iaConsigneClasse().trim()`)), 'la consigne d’abord');
  assert.match(j.consigne, /une ou deux lignes au plus[^]*aucune note ni valeur chiffrée/);
  // Une consigne RÉÉCRITE garde la forme à la fin.
  ev(`_prefs().iaConsigne = 'Ma consigne à moi, en vingt lignes.'`);
  ev(`(() => { _ia = { txt: 'TEXTE' }; })()`);
  assert.match(ev(`_iaContenuEleve()`), /^Ma consigne à moi, en vingt lignes\.\nLongueur : la synthèse tient en cinq à huit lignes \(cette longueur prime[^]*\n\nTEXTE\n$/);
  ev(`_prefs().iaConsigne = ''; _ia = null; localStorage.removeItem(LS_IA_FORME);`);
  ev(FIN_ELS);
});

test('plein écran : un choix retenu sur le poste, le bouton le dit', () => {
  ev(DEMO);
  ev(`localStorage.removeItem(LS_IA_PLEIN)`);
  assert.strictEqual(ev(`_iaPlein()`), false);
  ev(`iaPleinUI()`); assert.strictEqual(ev(`_iaPlein()`), true);
  ev(`iaPleinUI()`); assert.strictEqual(ev(`_iaPlein()`), false);
  assert.strictEqual((html.match(/class="ia-b ia-lien ia-plein-b" onclick="iaPleinUI\(this\)"/g) || []).length, 6, 'les cinq relectures (dont le bilan retravaillé, v1.80.0, et celui d’une fiche de suivi, v1.95.0) et la dernière vérification');
  assert.strictEqual((html.match(/<textarea id="(mia|miac|mias|mir|mif|miaenv)-txt" class="ia-lit"/g) || []).length, 6);
});

// Fonctions d'IA désactivées (v1.79.0) : plus rien ne s'affiche, rien n'est effacé, tout revient.
test('fonctions d\'IA désactivées : synthèses et couleurs cachées, données intactes, retour à l\'identique', () => {
  const app2 = require('./harness.js').loadApp();
  const e = c => app2.__TESTEVAL(c);
  e(`S = _emptyState(); createDemo(); postLoadHook();`);
  const avant = e(`JSON.stringify([S.eleves.demo_e01.synthIA, getCls().synthClasse])`);
  const vue = () => JSON.parse(e(`(() => { const cls = getCls(), stu = S.eleves.demo_e01;
    const col = _ficheMoments(cls).find(c => c.type === 'conseil');
    return JSON.stringify({ fiche: _ficheSynthIAHTML(cls, stu, col), classe: _synthClasseSecHTML(cls), tons: _tonsVus(),
      papier: _periodePrintHTML(cls, col.pIdx ?? 0, { type: 'conseil', col, blocs: ['classe'], forme: 'tableau' }).html.includes(getCls().synthClasse[0].texte.slice(0, 30)) }); })()`));
  const on = vue();
  assert.ok(on.fiche.includes('Synthèse par une IA') && on.classe.includes('Synthèses de la classe') && on.tons);
  e(`setPref('iaActive', false)`);
  const off = vue();
  assert.deepStrictEqual([off.fiche, off.tons, off.papier], ['', false, false]);
  // La section reste pour écrire à la main (v1.79.1) : ni 🤖 ni +, la synthèse d'IA de la démo masquée.
  assert.ok(off.classe.includes('Synthèses de la classe') && off.classe.includes('✏️ Écrire'));
  assert.ok(!off.classe.includes('🤖') && !off.classe.includes('openSynthClasse') && !off.classe.includes(e(`getCls().synthClasse[0].texte.slice(0, 30)`)));
  assert.strictEqual(e(`JSON.stringify([S.eleves.demo_e01.synthIA, getCls().synthClasse])`), avant, 'rien n\'est effacé');
  assert.strictEqual(e(`(() => { let t = ''; const o = toast; toast = m => { t = m; }; openSynthIA(); toast = o; return t; })()`).includes('désactivées'), true);
  e(`undoLast()`);
  assert.deepStrictEqual(vue(), on, 'Ctrl+Z les rend');
});

test('fonctions d\'IA désactivées : la synthèse de la classe écrite à la main reste visible et s\'imprime', () => {
  const app2 = require('./harness.js').loadApp();
  const e = c => app2.__TESTEVAL(c);
  e(`S = _emptyState(); createDemo(); postLoadHook(); setPref('iaActive', false);`);
  const r = JSON.parse(e(`(() => { const cls = getCls(), ms = _ficheMoments(cls);
    const s1 = ms.find(c => c.type === 'conseil'), autre = ms.find(c => c.key !== s1.key);
    // Un autre moment : écrite à la main, visible et imprimée.
    synthClasseSet(cls, { type: autre.type, date: autre.date }, 'Ma synthèse à moi.');
    const vue = _synthClasseSecHTML(cls).includes('Ma synthèse à moi.');
    // Le moment de la synthèse d'IA masquée : le formulaire le dit, et un champ vide n'efface rien.
    _scEdit = { nouveau: true, colKey: s1.key };
    const avert = _synthClasseSecHTML(cls).includes('masquée tant que');
    return JSON.stringify({ vue, avert, n: cls.synthClasse.length, s1: s1.key }); })()`));
  assert.ok(r.vue && r.avert);
  assert.strictEqual(r.n, 2);
  // Remplacer la synthèse d'IA masquée par un texte à soi : la marque part, le texte s'affiche.
  const apres = JSON.parse(e(`(() => { const cls = getCls(), c = _ficheMoments(cls).find(x => x.key === ${JSON.stringify(r.s1)});
    const avant = _synthClasseCible(cls, { type: c.type, date: c.date });
    synthClasseSet(cls, { type: c.type, date: c.date }, 'Remplacée à la main.', false);
    return JSON.stringify({ ia: !!avant.ia, n: cls.synthClasse.length, vue: _synthClasseSecHTML(cls).includes('Remplacée à la main.') }); })()`));
  assert.deepStrictEqual(apres, { ia: false, n: 2, vue: true });
  // Rangée depuis une IA : marquée.
  assert.strictEqual(e(`(() => { const cls = getCls(); cls.synthClasse = []; synthClasseSet(cls, { type: 'conseil', date: _ficheMoments(cls)[0].date }, 'x', true); return cls.synthClasse[0].ia; })()`), true);
});

test('modèles renouvelés : le choix du poste suit sa famille, l’ancien garde son nom et son tarif dans le journal', () => {
  ev(DEMO);
  const choix = id => ev(`(() => { localStorage.setItem(LS_IA_API, JSON.stringify({ modele: '${id}', espace: '' })); const m = _iaApiReglages().modele; localStorage.removeItem(LS_IA_API); return m; })()`);
  assert.deepStrictEqual(['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-fable-5-1', 'claude-sonnet-5-6', 'inconnu', 'constructor'].map(choix),
    ['claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5', 'claude-fable-5-2', 'claude-sonnet-5-6', 'claude-opus-5-6', 'claude-opus-5-6']);
  assert.strictEqual(ev(`_iaRequete('eleve', 'x', { modele: 'claude-sonnet-5-5' }, 'k').body.model`), 'claude-sonnet-5-6');
  assert.ok(evObj(`IA_ANCIENS.every(a => IA_MODELES.some(m => m.id === a.vers) && !IA_MODELES.some(m => m.id === a.id))`), 'chaque ancien mène à un modèle proposé');
  // Une demande à Opus 5.6 reprise par Opus 5 : comptée au tarif de celui qui a répondu.
  assert.deepStrictEqual(evObj(`['claude-opus-5', 'claude-fable-5-1', 'claude-fable-5-2'].map(m => _iaCout(m, { entree: 1e6, sortie: 1e6 }))`), [30, 60, 48]);
  assert.strictEqual(ev(`_iaModeleConnu('claude-fable-5-1').nom`), 'Claude Fable 5.1');
});

test('réponse hors de la forme imposée : dite, rien n’est posé, même si du JSON est arrivé', () => {
  ev(DEMO);
  assert.match(ev(`_iaEnvoiEchec({ texte: '{"syntheses":[{"eleve":"[Élève 1]","syn', stop: 'schema_enforcement_failed' })`), /forme attendue/);
  assert.strictEqual(ev(`_iaEnvoiEchec({ texte: '{}', stop: 'end_turn' })`), null);
});

test('rubrique 🤖 : toute la largeur, et le journal des coûts sur les deux colonnes', () => {
  ev(DEMO);
  const h = ev(`(() => { localStorage.setItem(LS_IA_JOURNAL, JSON.stringify([{ ts: Date.now(), sorte: 'lot', modele: 'claude-opus-5-5', entree: 1, sortie: 1, cout: 0.1, stop: '' }])); const r = _iaReglagesHTML(); localStorage.removeItem(LS_IA_JOURNAL); return r; })()`);
  assert.match(h, /class="prefs ia-prefs"/);
  assert.match(h, /<div class="rel-wrap ia-large"><table class="dt ia-jt">/);
  assert.match(h, /Opus 5\.5/, 'l’ancien modèle garde son nom');
  assert.doesNotMatch(h, /Aucun envoi/);
  assert.match(ev(`_iaReglagesHTML()`), /Aucun envoi depuis ce poste/);
});

test('nouveaux modèles : annoncés, jamais pris d’office ; essayés, comptés au tarif du prédécesseur et sans `fallbacks`', () => {
  ev(DEMO);
  ev(`for (const k of [LS_IA_CLE, LS_IA_API, LS_IA_VEILLE]) localStorage.removeItem(k)`);
  const M = (id, line, created_at, plus) => ({ type: 'model', id, line, created_at, display_name: 'Claude ' + id.slice(7), lifecycle: 'active', ...plus });
  const data = [M('claude-opus-6', 'opus', '2027-03-02T00:00:00Z'), M('claude-opus-5-6', 'opus', '2026-12-21T00:00:00Z'), M('claude-opus-4-7', 'opus', '2026-04-01T00:00:00Z'),
    M('claude-sonnet-5-6', 'sonnet', '2026-12-21T00:00:00Z'), M('claude-sonnet-4-6', 'sonnet', '2026-02-01T00:00:00Z'),
    M('claude-haiku-6', 'haiku', '2027-01-01T00:00:00Z', { lifecycle: 'deprecated' }), M('claude-haiku-5-5', 'haiku', '2026-10-07T00:00:00Z'),
    M('claude-mythos-9', 'mythos', '2027-05-01T00:00:00Z'), M("claude-x');alert(1)//", 'fable', '2027-05-01T00:00:00Z'), null, { id: 3 }];
  assert.deepStrictEqual(evObj(`_iaVeilleTrier(${JSON.stringify(data)})`), [{ id: 'claude-opus-6', nom: 'Claude opus-6', ligne: 'opus', date: '2027-03-02' }]);
  assert.deepStrictEqual(evObj(`[_iaVeilleTrier(null), _iaVeilleTrier([]), _iaVeilleLire()]`), [[], [], { ts: 0, neufs: [] }]);
  const r = evObj(`(() => {
    localStorage.setItem(LS_IA_CLE, ${JSON.stringify(CLE)});
    localStorage.setItem(LS_IA_VEILLE, JSON.stringify({ ts: Date.now(), neufs: _iaVeilleTrier(${JSON.stringify(data)}) }));
    const avant = _iaApiReglages().modele, ligne = _iaApiLigneHTML(), html = _iaReglagesHTML();
    iaApiModeleUI('claude-opus-6');
    const q = _iaRequete('eleve', 'x', _iaApiReglages(), 'k'), cout = _iaCout('claude-opus-6', { entree: 1e6, sortie: 1e6 });
    localStorage.removeItem(LS_IA_VEILLE);   // annonce effacée ou remplacée : l'essai tient
    iaApiEspaceUI('wrkspc_01ABC');
    const apres = _iaApiReglages(), html2 = _iaReglagesHTML();
    iaApiModeleUI('claude-sonnet-5-6'); const fin = _iaApiReglages();
    for (const k of [LS_IA_CLE, LS_IA_API]) localStorage.removeItem(k);
    return { avant, ligne, html, body: q.body, headers: q.headers, cout, apres, html2, fin };
  })()`);
  assert.strictEqual(r.avant, 'claude-opus-5-6', 'le modèle réglé reste');
  assert.match(r.ligne, /🆕.*est sorti/); assert.match(r.html, /L'essayer/);
  assert.strictEqual(r.body.model, 'claude-opus-6'); assert.ok(!('fallbacks' in r.body) && !('anthropic-beta' in r.headers));
  assert.strictEqual(r.cout, 24);
  assert.strictEqual(r.apres.modele, 'claude-opus-6'); assert.strictEqual(r.apres.espace, 'wrkspc_01ABC');
  assert.match(r.html2, /compte au tarif de Opus 5\.6/);
  assert.deepStrictEqual(r.fin, { modele: 'claude-sonnet-5-6', espace: 'wrkspc_01ABC' });
});

test('la liste des modèles : une demande par semaine au plus, sans clé rien, et elle ne porte que la clé', async () => {
  ev(DEMO);
  ev(`for (const k of [LS_IA_CLE, LS_IA_API, LS_IA_VEILLE]) localStorage.removeItem(k)`);
  const r = JSON.parse(await ev(`(async () => {
    const vrai = fetch, vus = []; let ok = true;
    fetch = async (u, o) => { vus.push([u, o]); return { ok, status: ok ? 200 : 500, json: async () => ({ data: [] }) }; };
    const n = []; const dit = () => n.push(vus.length);
    try {
      _iaVeilleTentee = false; await _iaVeille(); dit();
      localStorage.setItem(LS_IA_CLE, 'sk-ant-api03-xxxxxxxxxxxx'); ok = false;
      await _iaVeille(); dit(); await _iaVeille(); dit();                 // en échec : pas de nouvel essai dans la séance
      ok = true; _iaVeilleTentee = false; await _iaVeille(); dit();
      _iaVeilleTentee = false; await _iaVeille(); dit();                  // vérifié il y a un instant
      await _iaVeille(true); dit();
      return JSON.stringify({ n, vus: vus.map(([u, o]) => [u, o.method || 'GET', o.body === undefined, Object.keys(o.headers).sort()]) });
    } finally { fetch = vrai; localStorage.removeItem(LS_IA_CLE); localStorage.removeItem(LS_IA_VEILLE); }
  })()`));
  assert.deepStrictEqual(r.n, [0, 1, 1, 2, 2, 3]);
  assert.deepStrictEqual(r.vus[0], ['https://api.anthropic.com/v1/models?limit=1000', 'GET', true, ['anthropic-dangerous-direct-browser-access', 'anthropic-version', 'x-api-key']]);
});
