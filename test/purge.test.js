// Suppression en cascade. Deux formes, et il FAUT les deux :
//   - la version énumérative, qui dit précisément ce qui doit disparaître ;
//   - la version BALAYANTE, qui monte un état maximal, supprime, puis cherche le
//     moindre reste dans JSON.stringify(S). Seule la seconde voit un champ NOUVEAU.
// Chaque test balayant porte son méta-test : on injecte un cas volontairement fautif
// et on vérifie que le détecteur le voit. Sans lui, une régression du parcours rendrait
// la suite silencieusement vacante — pire que pas de test du tout.

const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness.js');

const app = loadApp();
const ev = c => app.__TESTEVAL(c);

// État maximal : chaque section de S porte au moins une référence à `s1` et à la
// classe « 5C ». ⚠️ Toute nouvelle section indexée par sid doit être ajoutée ICI.
const MAXIMAL = `S = {
  version: 1, clock: { dev_a: 3 },
  classes: {
    // ⚠️ La 5C porte un PLACEMENT : c'est une donnée indexée par sid qui ne vit ni dans
    // S.eleves ni dans une section de premier niveau, mais au fond de la classe. Le
    // balayage doit la voir, sinon un élève supprimé resterait assis et réapparaîtrait
    // en tête de la grille triée par place, sous forme d'un id que plus rien ne nomme.
    '5C': { id: '5C', nom: '5C', annee: '2025-26', eleves: ['s1','s2'], ord: 0,
            // Délégués désignés SANS vote : un état courant indexé par sid, à purger.
            delegues: { date: '2025-10-01', titulaires: ['s1'], suppleants: ['s2'], note: '' },
            ecoDelegues: { date: '2025-10-14', titulaires: ['s1', 's2'], suppleants: [], note: '' },
            // Ajouts d'octobre-novembre 2026 (audit du 2026-11-22 : la purge était saine, mais l'état maximal ne les
            // portait pas — le balayage ne les GARDAIT donc pas). Aucun ne porte de sid : au balayage de le constater.
            vieClasse: [ { id: 'h_1', date: '2025-09-05', ts: 1, titre: 'Accueil', texte: 'Règles de vie.' } ],
            datesBilan: [ { type: 'conseil', date: '2026-01-20' } ],
            synthClasse: [ { id: 'sc_1', ia: true, ts: 5, date: '2026-01-20', type: 'conseil', texte: 'Une classe vivante.' } ],
            salleCur: 'sa1',
            rooms: { sa1: { seating: { '0,0': 's1', '1,2': 's2' } },
                     sa2: { seating: { '2,1': 's1' } } } },
    '5D': { id: '5D', nom: '5D', annee: '2025-26', eleves: ['s3'],      ord: 1,
            salleCur: 'sa1', rooms: { sa1: { seating: { '0,3': 's3' } } } },
  },
  salles: {
    sa1: { id: 'sa1', nom: 'Salle 102', rows: 4, cols: 6,
           patterns: [{ id: 'pat_1', nom: 'Serpentin', order: ['0,0','1,2','0,3','2,1'] }] },
    sa2: { id: 'sa2', nom: 'Labo', rows: 3, cols: 4, patterns: [] },
  },
  eleves: {
    // ⚠️ Les incidents vivent SUR l'élève (ils partent avec lui) mais leur « type » pointe
    // le catalogue S.instances — qui, lui, ne connaît aucun sid : rien à purger, et le
    // balayage doit le constater plutôt que le supposer.
    s1: { id: 's1', nom: 'Durand', prenom: 'Léa',  classe_id: '5C', tags: ['tag_1'], remarque: 'Appel à la mère le 11/10',
          incidents: [ { id: 'inc_1', date: '2025-10-03', ts: 3, type: 'fiche_incident', objet: 'Insolence', texte: '', pdf: { nom: 'f.pdf', fichier: 'inc_1-f.pdf', taille: 1000 } } ],
          bilans: [ { id: 'b_1', date: '2026-01-20', ts: 4, type: 'conseil', texte: 'Sérieuse.' } ],
          // Ce qui vit SUR l'élève et part avec lui : décisions, synthèse par IA, contact avec fichier joint (une
          // RÉFÉRENCE vers le dossier des pièces jointes), observations et absences lues dans MBN.
          decisions: [ { id: 'd_1', date: '2026-01-21', ts: 6, type: 'conseil', texte: 'Tutorat.' } ],
          mentions: [ { id: 'mn_1', date: '2026-01-20', ts: 6, type: 'conseil', pos: 'encouragements', neg: ['av_travail'] } ],
          synthIA: [ { id: 'ia_1', date: '2026-01-20', ts: 7, type: 'conseil', texte: 'Semestre correct.' } ],
          journal: [ { id: 'j_1', date: '2025-10-11', ts: 8, type: 'appel', texte: 'Mère jointe.', pj: [ { nom: 'appel.pdf', fichier: 'j_1-appel.pdf', taille: 900 } ] } ],
          obsMbn: [ { id: 'o_1', ts: 9, date: '2025-10-02', heure: '10:05', type: 'Observation', motif: 'Bavardage', par: 'M. Y', info: '' } ],
          absMbn: [ { id: 'a_1', ts: 10, kind: 'retard', debut: '2025-10-06', hDebut: '08:00', fin: '2025-10-06', hFin: '08:10', motif: '', regul: false, valable: false, seances: 1, duree: 10, compte: true } ] },
    s2: { id: 's2', nom: 'Martin', prenom: 'Noé',  classe_id: '5C', tags: [] },
    s3: { id: 's3', nom: 'Petit',  prenom: 'Inès', classe_id: '5D', tags: ['tag_1'] },
  },
  tags: { tag_1: { id: 'tag_1', abbr: 'LATIN', name: 'Latin', color: '#16a085' } },
  releves: {
    '5C': { '2025-10-01': { date: '2025-10-01', ts: 1, counts: { s1: 7,   s2: 10 } },
            '2025-10-15': { date: '2025-10-15', ts: 2, counts: { s1: 'A', s2: 13 } } },
    '5D': { '2025-10-01': { date: '2025-10-01', ts: 1, counts: { s3: 2 } } },
  },
  documents: {
    d1: { id: 'd1', titre: 'Devoirs Faits', classIds: ['5C','5D'], champs: [], retours: {
            s1: { rendu: true, dateRetour: '2025-09-20', reponses: {}, note: '' },
            s3: { rendu: false, dateRetour: null, reponses: {}, note: '' } } },
    d2: { id: 'd2', titre: 'Fiche 5C seule', classIds: ['5C'], champs: [], retours: {
            s2: { rendu: true, dateRetour: null, reponses: {}, note: '' } } },
  },
  elections: {
    '5C': { el1: { id: 'el1', classId: '5C', clos: true, assesseurs: ['s2'],
                   tours: [ { n: 1, candidats: [ { id: 'c1', sidTitulaire: 's1', sidSuppleant: 's2',
                                                   nomTitulaire: 'Léa Durand', nomSuppleant: 'Noé Martin' } ],
                              bulletins: [ { n: 1, voix: ['c1'], statut: 'valide' } ] } ] } },
  },
  // Moyennes : deux imports de la 5C (notes ET moyenne générale indexées par sid), un de la 5D.
  matieres: { m_1: { id: 'm_1', nom: 'MATHEMATIQUES', norm: 'MATHEMATIQUES', ord: 0 } },
  moyennes: {
    '5C': { moy_1: { id: 'moy_1', date: '2025-10-01', periode: 'S1', ts: 1, matieres: ['m_1'], profs: {},
                     notes: { s1: { m_1: 12 }, s2: { m_1: 'Abs' } }, generale: { s1: 12, s2: 9.5 } },
            moy_2: { id: 'moy_2', date: '2025-11-01', periode: 'S1', ts: 2, matieres: ['m_1'], profs: {},
                     notes: { s1: { m_1: 13 } }, generale: { s1: 13 } } },
    '5D': { moy_3: { id: 'moy_3', date: '2025-10-01', periode: 'S1', ts: 1, matieres: ['m_1'], profs: {},
                     notes: { s3: { m_1: 8 } }, generale: { s3: 8 } } },
  },
  // Avis des collègues : indexés par sid DANS chaque campagne, campagnes indexées par classe.
  // Le catalogue des disciplines, lui, ne connaît aucun sid.
  disciplines: { maths: { id: 'maths', nom: 'Mathématiques', onglet: 'Maths', actif: true, ord: 7, builtin: true } },
  avis: {
    '5C': { av_1: { id: 'av_1', date: '2026-01-20', cible: '2026-01-31', label: 'S1', fichier: 'avis.ods', lien: '', lu: 1,
                    disciplines: [{ id: 'maths', nom: 'Mathématiques', onglet: 'Maths', profs: 'M. Y' }], cibles: ['s1', 's2'],
                    avis: { s1: { maths: { investissement: 'Sérieuse.' } }, s2: { maths: { comportement: 'Bavard.' } } },
                    // Le ton des avis (v1.74.0) : indexé par sid, comme les avis.
                    tons: { s1: { maths: { investissement: { h: 'x.1', seg: [ { d: 0, f: 8, v: 2 } ] } } }, s2: { maths: { comportement: { h: 'y.1', seg: [ { d: 0, f: 6, v: -2 } ] } } } } },
            // Une feuille « bulletin » (v1.75.0) : mêmes index.
            av_2: { id: 'av_2', source: 'bulletin', date: '2026-02-01', cible: '2026-01-31', label: 'Appréciations du bulletin — S1', fichier: 'b.pdf', lien: '', lu: 2, cibles: [],
                    msg: { moment: 'conseil', mois: 1, echeance: '', off: [] }, colonnes: [ { key: 'appreciation', label: 'Appréciation' } ],
                    disciplines: [{ id: 'maths', nom: 'Mathématiques', onglet: 'Maths', profs: 'M. Y' }],
                    avis: { s1: { maths: { appreciation: 'Bon semestre.' } } }, tons: { s1: { maths: { appreciation: { h: 'z.1', seg: [ { d: 0, f: 3, v: 1 } ] } } } },
                    // Rattachement manuel d'un nom du bulletin (audit du 2026-11-22) : le sid est une VALEUR.
                    rattach: { 'inconnu zoe': 's1', 'autre nom': 's2' } } },
  },
  // Fiches de suivi (📋 Suivis) : le nom envoyé à la fiche, indexé par sid ; dans le suivi lui-même, l'élève n'est
  // désigné que par son NOM (comme sur le papier) — aucun sid.
  fichesSuivi: { '5C': { etat: { app: 'fiche-suivi-collective', format: 1, savedAt: '', S: { classe: '5C', classeEleves: [{ nom: 'DURAND Léa' }] } },
                         noms: { s1: 'DURAND Léa', s2: 'MARTIN Noé' } } },
  prefs: { periodMode: 'semestre', codeAbsent: 'A' },
  instances: { fiche_incident: { id: 'fiche_incident', label: 'Fiche incident', description: '', actif: true, ord: 0, builtin: true } },
  cur: '5C',
};`;
// ⚠️ MAXIMAL doit citer CHAQUE section de S, sinon le balayage certifie une couverture
// qu'il n'a pas. Ce test le vérifie plutôt que de compter sur la relecture.
test('MÉTA-TEST : l\'état maximal touche bien toutes les sections de S', () => {
  ev(MAXIMAL);
  const vides = ev(`Object.entries(_emptyState())
    .filter(([k, v]) => v && typeof v === 'object' && !Array.isArray(v))
    .filter(([k]) => !Object.keys(S[k] || {}).length)
    .map(([k]) => k)`);
  assert.deepStrictEqual([...vides], [],
    'sections non couvertes par l\'état maximal : ' + [...vides].join(', '));
});

// Balaye tout S SAUF les exceptions déclarées, et renvoie les chemins où `needle`
// survit. Les élections sont l'exception assumée : un procès-verbal signé est un
// document historique, on n'en retire pas un candidat parce qu'il a déménagé en mars.
function sweep(needle, extraSection) {
  return ev(`(() => {
    const copy = JSON.parse(JSON.stringify(S));
    delete copy.elections;   // exception assumée (PV historique)
    const hits = [];
    const walk = (o, path) => {
      if (o === null || typeof o !== 'object') {
        if (String(o) === ${JSON.stringify(needle)}) hits.push(path);
        return;
      }
      for (const k of Object.keys(o)) {
        if (k === ${JSON.stringify(needle)}) hits.push(path + '.' + k);
        walk(o[k], path + '.' + k);
      }
    };
    walk(copy, 'S');
    return hits;
  })()`);
}

test('_purgeStudentRefs retire l\'élève de toutes les sections indexées par sid', () => {
  const r = ev(`(() => {
    ${MAXIMAL}
    _purgeStudentRefs('s1');
    return {
      eleve:   's1' in S.eleves,
      roster:  S.classes['5C'].eleves.slice(),
      releve1: Object.keys(S.releves['5C']['2025-10-01'].counts),
      releve2: Object.keys(S.releves['5C']['2025-10-15'].counts),
      retours: Object.keys(S.documents.d1.retours),
      // Exception assumée : l'élection garde son candidat, et son identité figée.
      cand:    S.elections['5C'].el1.tours[0].candidats[0].sidTitulaire,
      nom:     S.elections['5C'].el1.tours[0].candidats[0].nomTitulaire,
    };
  })()`);
  assert.strictEqual(r.eleve, false);
  assert.deepStrictEqual([...r.roster], ['s2']);
  assert.deepStrictEqual([...r.releve1], ['s2']);
  assert.deepStrictEqual([...r.releve2], ['s2']);
  assert.deepStrictEqual([...r.retours], ['s3']);
  assert.strictEqual(r.cand, 's1');
  assert.strictEqual(r.nom, 'Léa Durand');
});

test('BALAYAGE : plus aucune trace de l\'élève supprimé hors des élections', () => {
  ev(MAXIMAL);
  ev(`_purgeStudentRefs('s1')`);
  const hits = sweep('s1');
  assert.deepStrictEqual([...hits], [], 'restes trouvés : ' + [...hits].join(', '));
});

test('MÉTA-TEST : le balayage voit bien un champ que la purge a oublié', () => {
  // Sans ce test, une régression du parcours (mauvais chemin, mauvaise comparaison)
  // rendrait le balayage précédent vert et vide de sens.
  ev(MAXIMAL);
  ev(`S.sectionOubliee = { s1: { note: 'champ ajouté sans passer par _purgeStudentRefs' } }`);
  ev(`_purgeStudentRefs('s1')`);
  const hits = sweep('s1');
  assert.ok([...hits].length > 0, 'le balayage aurait dû repérer S.sectionOubliee.s1');
  assert.ok([...hits].some(h => h.includes('sectionOubliee')));
});

test('_purgeClassRefs emporte relevés, élections, élèves et documents orphelins', () => {
  const r = ev(`(() => {
    ${MAXIMAL}
    _purgeClassRefs('5C');
    return {
      classe:   '5C' in S.classes,
      releves:  '5C' in S.releves,
      elections:'5C' in S.elections,
      eleves:   Object.keys(S.eleves),
      // d1 concernait 5C ET 5D : il survit, amputé de 5C.
      d1:       S.documents.d1 ? S.documents.d1.classIds.slice() : null,
      // d2 ne concernait que 5C : plus aucune classe vivante, il disparaît.
      d2:       'd2' in S.documents,
      cur:      S.cur,
    };
  })()`);
  assert.strictEqual(r.classe, false);
  assert.strictEqual(r.releves, false);
  assert.strictEqual(r.elections, false);
  assert.deepStrictEqual([...r.eleves], ['s3']);
  assert.deepStrictEqual([...r.d1], ['5D']);
  assert.strictEqual(r.d2, false);
  assert.strictEqual(r.cur, '5D');
});

test('BALAYAGE : plus aucune trace de la classe supprimée', () => {
  ev(MAXIMAL);
  ev(`_purgeClassRefs('5C')`);
  const hits = sweep('5C');
  assert.deepStrictEqual([...hits], [], 'restes trouvés : ' + [...hits].join(', '));
});

test('_auditState repère les références fantômes, et se tait sur un état sain', () => {
  assert.deepStrictEqual([...ev(`(() => { ${MAXIMAL} return _auditState(); })()`)], []);
  const pb = ev(`(() => {
    ${MAXIMAL}
    delete S.eleves.s1;                       // retiré SANS passer par la purge
    S.releves['5X'] = { '2025-10-01': { counts: {} } };
    return _auditState();
  })()`);
  const txt = [...pb].join(' | ');
  assert.match(txt, /élève fantôme s1/);
  assert.match(txt, /classe inconnue 5X/);
});
