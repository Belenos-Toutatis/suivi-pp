// 📄 Bulletins annotés (v1.103.0) : le PDF des bulletins de MBN complété (jamais recréé) — passages surlignés comme dans
// l'app, bilan du conseil en appréciation générale proposée. Fixture INVENTÉE (dépôt public).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./harness');
const sb = loadApp();
const ev = c => sb.__TESTEVAL(c);
const SRC = fs.readFileSync(path.join(__dirname, 'fixtures', 'bulletin-mbn-invente.pdf'));
sb.__u8 = new Uint8Array(SRC);
// La démo aux noms du faux bulletin, ses appréciations importées ; `mais` sépare le positif du négatif.
const PREP = `S = _emptyState(); postLoadHook(); createDemo({ force: true }); postLoadHook(); undoStack.length = 0;
  globalThis.cls = getCls(); [['MARTIN', 'Léa'], ['DUBOIS', 'Hugo'], ['BERNARD-PETIT', 'Chloé Anne']].forEach(([n, p], i) => { const s = S.eleves[cls.eleves[i]]; s.nom = n; s.prenom = p; s.bilans = []; });
  { const b = _bullBilan(cls, _bullLire(await _recapPages(__u8)), {}, 0); globalThis.camp = _bullAppliquer(cls, b, 0, new Set(b.lignes.map(l => l.cle)), 'x').camp; }
  for (const [sid, o] of Object.entries(camp.avis)) for (const [did, a] of Object.entries(o)) { const t = a.appreciation || '', i = t.indexOf('mais '); if (t) _tonEcrire(camp, sid, did, 'appreciation', t, i > 0 ? [{ d: 0, f: i - 1, v: 2 }, { d: i + 5, f: t.length, v: -2 }] : [{ d: 0, f: t.length, v: 3 }]); }
  globalThis.bilan = (i, t) => bilanAdd(cls.eleves[i], { date: _mbnCcMoments(cls).find(c => c.pIdx === 0).date, type: 'conseil', texte: t });
  globalThis.L = await _bulAnnotLire(__u8);`;
const joue = async code => JSON.parse(await ev(`(async () => { ${PREP} return JSON.stringify(await (async () => { ${code} })()); })()`));

test('l\'original est gardé octet pour octet, le nouveau fichier se relit et porte l\'appréciation', async () => {
  const r = await joue(`bilan(0, 'Un semestre réussi — l’écrit progresse, œuvre à poursuivre.');
    const B = _bulAnnotBilan(cls, L, 0), o = _bulAnnoter(L, B); globalThis.__out = o.u8;
    const p = await _recapPages(o.u8), lu = _bullLire(p);
    return { surl: B.surlignes, aEcrire: B.aEcrire, sans: B.sansBilan.length, inconnus: B.inconnus, n: p.length, mat: lu.eleves.map(e => e.matieres.map(m => m.texte)), avant: _bullLire(await _recapPages(__u8)).eleves.map(e => e.matieres.map(m => m.texte)),
      p2: p[1].lines.map(l => l.text), p1: p[0].lines.map(l => l.text) };`);
  assert.strictEqual(Buffer.compare(Buffer.from(ev('__out')).subarray(0, SRC.length), SRC), 0);
  assert.deepStrictEqual(r.mat, r.avant, 'les appréciations se relisent à l\'identique');
  assert.strictEqual(r.n, 6);
  assert.deepStrictEqual([r.aEcrire, r.sans, r.inconnus], [1, 2, ['INCONNU Zoé']]);
  assert.ok(r.p2.includes('Appréciation générale proposée') && r.p2.includes('Un semestre réussi — l’écrit progresse, œuvre à poursuivre.'), 'sur la DERNIÈRE page de l\'élève, tirets et œ compris');
  assert.ok(!r.p1.includes('Appréciation générale proposée'));
  assert.ok(r.p1.includes('très positif'), 'la légende');
});

test('les bandes : les bons mots, sur deux lignes, sur deux pages, et dans deux matières d\'une même discipline', async () => {
  const r = await joue(`const B = _bulAnnotBilan(cls, L, 0), e = B.eleves[0];
    const lire = b => L.pages[b.p].glyphs.filter(g => g.ch.trim() && Math.abs(g.y - b.y) < 1 && g.x >= b.x - .1 && g.x2 <= b.x2 + .1).sort((a, c) => a.x - c.x).map(g => g.ch).join('');
    return e.bandes.map(b => [b.p, b.v, lire(b)]);`);
  assert.deepStrictEqual(r.slice(0, 2), [[0, 2, "Desrésultatssatisfaisants.Léaparticipevolontiersàl'oral"], [0, -2, "doitsoignerl'orthographe."]]);
  assert.ok(r.some(b => b[0] === 1 && b[2] === "progressenettementàl'écrit."), 'la suite, en haut de la page 2');
  assert.ok(r.some(b => b[2] === 'Trèsbonsemestreensectionbilingue.') && r.some(b => b[2] === 'Bonneparticipation.'), 'les deux matières d\'allemand');
});

test('rien au jugé : appréciation réécrite, sans couleur, élève inconnu ; les deux exemplaires sont annotés', async () => {
  const r = await joue(`const avant = _bulAnnotBilan(cls, L, 0), sid = cls.eleves[1], did = Object.keys(camp.avis[sid])[0];
    camp.avis[sid][did].appreciation = 'Tout autre chose.'; delete camp.tons[cls.eleves[2]];
    const B = _bulAnnotBilan(cls, L, 0);
    return { hugo: avant.eleves.filter(e => e.sid === sid).map(e => e.pages), change: B.change - avant.change, sansTon: B.sansTon - avant.sansTon, surl: avant.surlignes - B.surlignes };`);
  assert.deepStrictEqual(r.hugo, [[2], [3]]);
  assert.deepStrictEqual([r.change, r.sansTon, r.surl], [2, 1, 3]);
});

test('appréciation déjà imprimée par MBN : laissée ; pas de place : une page de plus, juste après', async () => {
  const r = await joue(`bilan(0, 'Bilan de Léa.'); bilan(1, 'Bilan de Hugo.');
    L.pages[1].lines.push({ x: 28, x2: 200, y: L.pages[1].y1 - 600, size: 10, text: 'Appréciation générale' });
    L.pages[2].lines.push({ x: 28, x2: 200, y: L.pages[2].y1 - 283 * 72 / 25.4, size: 8, text: 'tout en bas' });
    const B = _bulAnnotBilan(cls, L, 0), o = _bulAnnoter(L, B, { couleurs: false }), p = await _recapPages(o.u8);
    return { deja: B.deja, ecrire: B.aEcrire, plus: o.pagesAjoutees, n: p.length, ou: p.map((x, i) => x.lines.some(l => l.text === 'Bilan de Hugo.') ? i : -1).filter(i => i >= 0), lea: p.some(x => x.lines.some(l => l.text === 'Bilan de Léa.')) };`);
  assert.deepStrictEqual([r.deja.length, r.ecrire, r.plus, r.n, r.ou, r.lea], [1, 2, 1, 7, [3, 4], false]);
});

test('PDF 1.5 (table des références en flux) : la mise à jour suit la même forme ; un PDF sans table est refusé', async () => {
  // Le faux bulletin, sa table remplacée par un flux de références.
  const txt = SRC.toString('latin1'), k = txt.lastIndexOf('xref\n0 '), offs = [...txt.slice(k).matchAll(/^(\d{10}) 00000 n/gm)].map(m => +m[1]), n = offs.length + 1;
  const oct = v => String.fromCharCode(1, (v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255, 0, 0), d = '\0\0\0\0\0\0\0' + offs.map(oct).join('') + oct(k);
  const root = /\/Root (\d+) 0 R/.exec(txt)[1];
  sb.__x = new Uint8Array(Buffer.from(txt.slice(0, k) + `${n} 0 obj\n<</Type/XRef/Size ${n + 1}/W[1 4 2]/Root ${root} 0 R/Length ${d.length}>>\nstream\n${d}\nendstream\nendobj\nstartxref\n${k}\n%%EOF\n`, 'latin1'));
  const r = await joue(`bilan(0, 'Bilan de Léa.'); const X = await _bulAnnotLire(__x), o = _bulAnnoter(X, _bulAnnotBilan(cls, X, 0)); globalThis.__out = o.u8;
    const fin = _pdfLatin1(o.u8).slice(__x.length); let err = ''; try { _pdfMettreAJour({ src: '%PDF-1.4 rien', u8: new Uint8Array(13), objs: new Map() }, new Map([[1, { val: {} }]])); } catch (e) { err = e.message; }
    return { xref: /\\/Type \\/XRef/.test(fin), table: /\\nxref\\n/.test(fin), lu: (await _recapPages(o.u8))[1].lines.some(l => l.text === 'Bilan de Léa.'), err };`);
  assert.deepStrictEqual([r.xref, r.table, r.lu], [true, false, true]);
  assert.match(r.err, /structure de ce PDF/);
  if (process.env.SORTIE) fs.writeFileSync(process.env.SORTIE, Buffer.from(ev('__out')));
});

test('couleurs : celles du thème clair de l\'app ; texte : émoji retiré, lignes coupées à la largeur', async () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'suivi pp.html'), 'utf8'), clair = src.slice(src.indexOf('--ton-p1:'), src.indexOf('--ton-p1:') + 400);
  for (const v of [1, 2, 3, -1, -2, -3]) assert.ok(clair.includes(`--ton-${v > 0 ? 'p' : 'n'}${Math.abs(v)}: ${ev(`_BUL_TONS[${v}]`)}`), 'ton ' + v);
  assert.strictEqual(ev(`_bulHex('é(œ)👍\u202f!')`), '<e9289c29a021>');
  assert.ok(ev(`_bulCouper('mot '.repeat(80) + '\\nfin', 9, 200).every(l => _bulLargeur(l, 9) <= 200)`));
  assert.strictEqual(ev(`_bulCouper('a\\nb', 9, 200).length`), 2);
});
