# Synthèses par une IA, envoi direct à Claude

> Extrait de `CLAUDE.md` (lu à la demande, pas chargé d'office). Les renvois « cf. *Section* » se retrouvent par l'index de `CLAUDE.md`.

### 🤖 Synthèse par une IA (v1.69.0)

**Désactiver les fonctions d'IA** (v1.79.0, l'utilisateur : *« un réglage qui désactive les fonctions liées à l'IA et
n'affiche plus les résultats obtenus, sans les effacer »*) : `S.prefs.iaActive` (d'office `true`, suit la sync, un cran
d'undo par `setPref`), interrupteur en tête de la rubrique **🤖 Intelligence artificielle** de 💾 Données (ex-*Envoi à
une IA* ; désactivées, la rubrique ne montre que l'interrupteur, pastille « désactivées »). Lu par **`_iaOn()`**
(⚠️ pas `_iaActif` : c'est l'état de la fenêtre IA ouverte). Désactivées : boutons 🤖 (classe `ia-only` +
`html[data-ia="off"]` posé par `_applyPolices` pour le HTML statique), synthèse IA de la fiche (`_ficheSynthIAHTML`),
repère « Dans la conversation » (`_iaRepereHTML`), section *🤖 Synthèses de la classe* de Vie de classe et son bloc
imprimé, bloc 🎨 du ton des avis, couleurs du ton partout (`_tonsVus` rend faux) et leur palette ; les ouvreurs
(`openSynthIA`, `openSynthIAClasse`, `openSynthClasse`, `iaCorrFenetreUI`) refusent par `_iaRefuse()`. **Rien n'est
effacé** (`stu.synthIA`, `cls.synthClasse`, `camp.tons` intacts) ; les BILANS, même retravaillés avec une IA, restent
affichés. **Synthèses de la classe** (v1.79.1, l'utilisateur : *« je dois encore pouvoir rédiger moi-même la synthèse de
la classe »*) : la section reste, sans 🤖 ni +, avec ✏️ Écrire ; seules les synthèses **marquées `ia: true`** (rangées
depuis la fenêtre `mias` : `synthClasseSet(…, true)`) sont masquées, à l'écran comme sur le papier (`_synthClasseVue`,
`_scCibleVue`). ⚠️ Celles rangées avant la v1.79.1 n'ont pas la marque : elles passent pour écrites à la main (cacher un
texte de l'utilisateur serait pire). Écrire pour un moment dont la synthèse d'IA est masquée : le formulaire le dit, un
champ vide ne l'efface pas, un texte la remplace et perd la marque (`synthClasseSet(…, false)`, Ctrl+Z la rend) ; une
correction (✏️ Modifier, IA active) garde la marque. Tout nouvel affichage d'IA se branche sur `_iaOn()`. Test :
`ia-api.test.js`.

Demandé par l'utilisateur : « on sélectionne les données à extraire, elles sont extraites de manière anonyme, une IA fait une synthèse sur l'élève, et on réimporte le résultat ». **Aucun réseau** : l'app prépare un texte qu'on COPIE dans l'assistant de son choix, puis on COLLE sa réponse — ou, depuis la v1.73.0, qu'on ENVOIE directement à Claude après une dernière relecture (cf. *Envoi direct à Claude*). Bloc « 🤖 SYNTHÈSE PAR UNE IA » du script, fenêtre `mia`, ouverte depuis la rédaction de la fiche (trois vues) : *🤖 Synthèse par une IA…* (`openSynthIA`).

- **Cadre (vérifié le 2026-10-21)** : le *cadre d'usage de l'IA en éducation* (juin 2025) tolère les outils grand public pour les enseignants **sans aucune donnée personnelle ni sensible** ; l'*Assistant IA interministériel* (assistant.numerique.gouv.fr, ProConnect) se dit capable de traiter des données personnelles sans entraînement — à confirmer auprès du DPO pour des données d'élèves. D'où un circuit par copier-coller, indépendant de l'outil, et la phrase de la fenêtre (« l'assistant que votre académie autorise »).
- **Trois étapes** : 1. les données du MOMENT choisi dans la fiche (`IA_BLOCS`, cases de séance `_iaBlocsSel` ; **âge, options et aménagements décochés d'office** — PAI, PPS : santé ; un bloc vide pour cet élève est grisé « (rien) », `_iaBlocsVides`) ; 2. le texte qui partira, **modifiable**, avec la vérification ; 3. la réponse collée, noms remis, rangée.
  - Données : `_iaDonnees(cls, stu, col, blocs)` → `{ texte, ok }`, bornées par `_ficheBornes` (début au 1er septembre), vrais noms dans les textes libres (le moteur passe ensuite). L'en-tête écrit `[Élève]`, jamais le nom ; le niveau (« en 5e ») reste ; le demandeur MBN n'est pas écrit. Papiers du moment : `_ficheNonRendus` (extraite de `_ficheFaits`, partagée).
  - Consigne : `IA_CONSIGNE`, réécrite = `S.prefs.iaConsigne` (seule une consigne RÉÉCRITE est gardée ; `iaConsigneUI`, un cran d'undo, rien si rien ne change, ↺). Elle demande de relever le positif (les données de l'app notent surtout des difficultés) et de garder les repères.
- **Le moteur (pur, testé)** :
  - `_iaPseudo(texte, { personnes, ignores }, avant)` remplace les formes connues — **la plus longue d'abord**, entre deux non-lettres, sans casse ni accents (`_iaPlie` plie SANS changer la longueur : les positions valent dans le texte d'origine) —, puis **civilité + nom à majuscule** (« Mme [Adulte 1] »), téléphones, courriels. Un repère déjà présent n'est jamais touché ; `avant` garde les numéros (second passage).
  - Personnes (`_iaPersonnes`) : l'élève (`[Élève]`, prénom ; son nom seul `[Nom de l'élève]`, la mère « Mme [Nom de l'élève] »), **tous les élèves de l'app** (`[Camarade n]`), le PP (`prefs.avisNom`), les professeurs (`_discProfs`, imports de moyennes, feuilles d'avis : `[Professeur de SVT]`, numéroté s'ils sont deux), les demandeurs MBN, l'établissement, les classes (« 5C », « 5e C »… → `[Classe]`).
  - ⚠️ **Arbitré : pas de liste de prénoms extérieure** (INSEE proposée, refusée) — « les prénoms des élèves de la classe suffisent, il n'y a pas de raison qu'il y en ait d'autres ».
  - Le reste : `_iaSuspects` signale **une majuscule en milieu de phrase** (en français, presque toujours un nom propre) ou un mot en CAPITALES, hors repères, `IA_MOTS_OK` (civilités, mois, sigles, matières, S1, TD…) et les mots des libellés que l'app écrit elle-même (`ok` de `_iaDonnees`, mots composés entiers : « Physique-Chimie »). *masquer* → `[Nom n]` (`iaMasquerUI`), *laisser* → écarté pour la séance.
  - `_iaFuites` : un nom connu revenu dans le texte (correction à la main) est signalé à part (*Remplacer*, `iaFuitesUI`, ou *ce n'est pas un nom*), jamais aussi « à vérifier » ; **Copier le redemande** (`iaCopierUI` : « Remplacer et copier »).
  - ⚠️ **Pseudonymisé, pas anonyme** : un prénom INCONNU de l'app en début de phrase n'est pas repéré (la majuscule y est normale). La fenêtre le dit ; la relecture est l'étape qui compte.
- **Copier** (`_iaCopier`) : consigne + texte relu, `navigator.clipboard.writeText`, repli `execCommand('copy')` sur un champ caché.
- **Retour** : `_iaRestaureParts` / `_iaRestaure` remettent les noms (tolérant : « [élève] », « [ Eleve ] » ; un repère inconnu reste) — `[Élève]` → le prénom, `[Camarade n]` → son prénom, les autres → la forme **lue dans le texte** (« Guérin », pas « GUÉRIN » ; `defaut` sinon). `_iaNettoie` retire blocs de code, gras, titres. Aperçu surligné (`mia-rest`) seulement s'il remet des noms.
  - ⚠️ **La table repère → nom ne quitte jamais l'app** et ne vit que pour la séance (`_iaEtats`, par élève et moment ; rien dans `S`). À la réouverture, le texte est refait à neuf, sauf texte corrigé à la main ou réponse collée qui porte encore des repères (la table doit rester celle de ce texte). Les fiches de suivi se lisent dans leur cadre : la fenêtre l'attend (`_suivisPretAttendre`) puis refait un texte non touché.
- **Rangée à part** (arbitré) : `stu.synthIA = [{ id, ts, date, type, texte }]`, une par MOMENT comme les décisions (`_synthIACible`, `synthIASet` : vide = retirée ; `ts` = le jour où elle a été rangée), `iaRangerUI` (un cran d'undo, rien si la même). Dans la fiche, au-dessus du bilan (`_ficheSynthIAHTML`, liseré pointillé, « à relire, pas à recopier ») : *＋ insérer dans le bilan* — tout, ou **le passage sélectionné** (lu au `mousedown`, `ficheSynthIASel`) —, *Refaire…*, *🗑 Retirer* (Ctrl+Z la rend). `_sanitizeCoreSections` / `_sanitizeImbrique` écartent les entrées illisibles ; rien à purger à part (sur l'élève).
- **RGPD** : le bandeau ne dit plus « rien ne sort » sans nuance — seul ce que l'utilisateur copie lui-même sort, pseudonymisé et relu, à ne coller que dans un outil autorisé.
- **Démo** : une synthèse rangée au conseil du S1 du premier élève (`demo_ia01`) ; le contact du 11/10 cite la mère (« Mme Guérin ») et le rappel à l'ordre du 06/11 un camarade : la fenêtre a des remplacements à montrer.
- Tests : `test/synthese-ia.test.js` — dont un balayage de TOUTE la démo (tous les élèves × tous les moments, tout coché) par un détecteur indépendant du moteur, avec méta-test, et « rien de ce que l'app écrit n'est à vérifier ».
- ⚠️ Non vérifié : un vrai assistant (format de sa réponse), le presse-papiers réel (testé sur un témoin).

#### ✍️ Le bilan corrigé ou reformulé (v1.80.0)

Demandé le 2026-10-29 : *« une correction orthographique, grammaticale, mais aussi une re-rédaction, une reformulation,
une réorganisation de ce qui est rédigé dans les bilans, en utilisant l'IA »*. Bouton *🤖 Corriger ou reformuler avec
une IA…* sous le champ du bilan (`_ficheRedacHTML`, donc dans les trois vues ; absent si l'IA est désactivée), fenêtre
`mir` (`openRedacIA`). Refusé tant que le bilan du moment est vide ; le bilan en cours de frappe est d'abord enregistré.

- **Deux demandes** (radios, retenues sur le poste : `suiviPP_iaRedacMode`) : *Corriger l'orthographe et la grammaire —
  rien d'autre ne change* (d'office) ou *Reformuler et réorganiser — le même contenu, mieux dit* (ordre : ce qui va bien,
  ce qui doit progresser, ce qui est attendu ; rien d'inventé, aucun chiffre ajouté, même personne grammaticale).
  Consignes fixes (`IA_REDAC_CONSIGNES`, `IA_REDAC_FIN` : garder les repères, répondre par le seul texte), lues dans un
  volet ; pour un **conseil reformulé**, la longueur de l'appréciation du bulletin (`_appreciationMax`) est rappelée
  (`_iaRedacConsigne`, pure).
- **Ce qui part** : le seul texte du bilan, pseudonymisé par le même moteur (`_iaPseudo`, `_iaPersonnes`), relu à
  l'étape 2 avec la même vérification (`_iaActif` = `_iaRedac` : signalements, masquer, remplacer, plein écran) ; puis
  *📋 Copier* ou *📤 Envoyer à Claude* (sorte `redac`, texte libre, sans forme imposée ; même dernière vérification
  `miaenv`, même journal du coût).
- **Le retour** (`_iaRedacProposition` : `_iaNettoie`, noms remis, guillemets d'encadrement retirés) est **comparé mot à
  mot au bilan** (`_motsDiff`, pure : plus longue sous-suite commune sur les mots, blancs ignorés ; au-delà de 600 mots,
  remplacé en bloc) : ajouts sur fond vert (`--don-ok-bg/fg`), retraits barrés (`--com-del`) ; au conseil, le compteur
  du bulletin (proposition et bilan). **Rien ne change** sans *✓ Remplacer le bilan* (`iaRedacRangerUI` : `bilanSet`,
  date du bilan gardée, un cran d'undo, rien si identique).
- État de séance par élève et moment (`_iaRedacEtats`), **refait si le bilan a changé** depuis ; oublié après un
  remplacement. Rien dans `S`.
- Tests : `test/bilan-redac-ia.test.js` (comparaison, consignes, de bout en bout sur la démo — aucun prénom ne part,
  repères remis, Ctrl+Z —, refus sans bilan, bouton absent IA désactivée, requête).
- ⚠️ Non vérifié : une vraie réponse d'assistant (respect des repères et du « seul texte »).

#### 🤖 Le bilan d'une fiche de suivi individuelle (v1.95.0)

Demandé le 2026-11-25 : *« utiliser l'IA de manière anonyme afin de construire la remarque du professeur principal ; la réécrire
si l'enseignant l'a écrite à la va-vite ; ou, s'il a une remarque déjà fournie par une IA, lui donner une consigne pour que l'IA la
reformule »*. Arbitré : **toujours à la 3e personne**, **deux ou trois phrases** d'office (modifiable), les **quatre blocs** de données
cochés, **Suivi PP seulement** (la fiche autonome n'a pas le bouton).

- **Circuit** : bouton *🤖 Rédiger / Retravailler avec une IA…* sous le bilan de la fiche (cadre 📋 Suivis, `data-bia`, caché par
  `html.hote-ia` si l'IA est désactivée : `_suivisApparence().ia`) → message `bilanIa` (les données, en lignes de texte :
  `donneesBilanIa`, fiche) → fenêtre `mif` (`openFicheIA`) → message `bilan` → la fiche pose le texte (`hoteBilan`, un cran
  d'annulation) et répond `bilanPose`. ⚠️ Le bilan a changé entre-temps, ou la fiche n'existe plus : refusé, la fenêtre reste
  ouverte, la proposition n'est pas perdue. Aucun appel à une IA depuis la fiche.
- **Trois demandes** (`IA_FICHE_CONSIGNES`) : *Rédiger à partir de la fiche* (seule possible si le bilan est vide), *Réécrire mon
  texte, écrit à la hâte* (d'office s'il y en a un : le SEUL texte part), *Reformuler selon ma consigne* (consigne obligatoire).
  *↻ Retravailler cette proposition* fait de la proposition le texte de départ (`st.base`) et attend une consigne ; le bilan de la
  fiche, lui, n'a pas bougé, et c'est à lui que la proposition reste comparée.
- **La consigne personnelle est DANS le texte relu** (ligne « Consigne du professeur principal : … », `_iaFichePersoMaj`) :
  anonymisée et vérifiée comme le reste ; si le texte a été corrigé à la main, seule sa ligne change. Idées d'un clic
  (`IA_FICHE_IDEES`) et cinq dernières consignes, sur ce poste (`suiviPP_iaFicheConsignes`) — jamais une consigne où un nom est
  reconnu ou soupçonné. Longueur retenue par demande (`suiviPP_iaFicheForme`).
- **Données** (cases, de séance) : objectifs et réussite (codes, évolution, réussite par matière), remarques des enseignants (matière
  et jour, jamais le nom), bilan de la fiche précédente, absences · pertes · retenue, et *Mon texte actuel* s'il existe. La consigne
  interdit pourcentages, codes, noms d'enseignants, et de redire la retenue (ligne automatique au-dessus du bilan).
- **Anonymat** : `_iaFichePersonnes` = `_iaPersonnes` plus ce que la fiche est seule à connaître (enseignants de ses matières,
  remplaçants, changements, élèves hors de Suivi PP) ; élève absent de la classe : reconnu par son nom (`_iaFicheEleve`). Le message
  est vérifié et borné (`_iaFicheLire`). Mêmes relecture, copie, envoi direct (sorte `fiche`), dernière vérification et journal.
- Rien dans `S`. État de séance par fiche (`_iaFicheEtats`), refait si ses données ont changé, oublié une fois le bilan mis.
- Tests : `test/bilan-fiche-ia.test.js` ; `fiches-suivi/e2e_bilan_ia.js` (vrai Suivi PP, sans réseau). ⚠️ Non vérifié : une vraie
  réponse d'assistant.

#### Toute la classe d'un coup (v1.70.0)

Demandé : « une solution pour faire toute la classe en une seule fois — avec un JSON anonymisé ». Bouton *🤖 Synthèses par une IA…* de la barre de 👥 Élèves (`openSynthIAClasse`), et *Toute la classe d'un coup…* dans la fenêtre d'un élève (`iaVersClasseUI`). Fenêtre `miac`, mêmes trois étapes ; **la relecture est COMMUNE** aux deux fenêtres : `_iaActif` = l'état de la fenêtre ouverte (`_ia` ou `_iaLot`), qui porte `ids` (son texte, sa vérification), `personnes()` et `apres()` — `iaTexteSaisi`, `_iaVerifRender`, `iaFuitesUI`, `iaMasquerUI`, `iaIgnorerUI` servent aux deux.

- **Repères tirés au hasard** : `_iaLotCodes` (Fisher-Yates) donne 1…N dans un ordre MÉLANGÉ — ⚠️ jamais l'ordre de la liste, qui se décoderait avec elle. `_iaPersonnes(cls, stu, codes)` : chaque élève du lot a SON repère `[Élève n]` (et `[Nom de l'élève n]`), **le même partout**, dans sa section comme quand un camarade le cite ; l'élève de la section passe devant (deux « Lucas »).
- **Élèves** : présents pendant la période, ordre de la liste (`_iaLotEleves` sur `_fichePrintEleves`) ; *Seulement les élèves sans synthèse pour ce moment* pour redemander les oubliés — au conseil, où la réponse se range dans le bilan, « sans synthèse » devient « sans bilan » (`_iaLotEleves(…, dest)`) ; `st.sids` = les élèves demandés, `st.codes` = TOUTE la classe. Moment au choix (local à la fenêtre, ne touche pas `_ficheMoment`) ; blocs partagés avec la fenêtre d'un élève.
- **Un texte relu** (`_iaLotTexte`) : le moment une fois en tête, puis une section `### [Élève n]` par élève, dans l'ordre des repères (`_iaDonnees(…, repere)` écrit le repère et tait le moment). Correspondances repère → élève dans un volet, sur ce poste seulement (un clic mène à la section, `iaLotAllerUI`).
- **Le JSON est bâti À LA SORTIE** (`_iaLotSections` → `_iaLotJSON`) : `{ consigne, commun, eleves: [{ eleve, donnees: [lignes] }], reponse_attendue: { syntheses: [{ eleve, synthese }] } }` — rien d'autre que le texte relu. *📋 Copier le JSON* / *💾 Télécharger le JSON* (`synthese-ia-<moment>.json`, à supprimer ensuite), après la même question qu'en individuel si un nom connu est encore là ; une ligne « ### » effacée est signalée. Consigne propre (`IA_CONSIGNE_CLASSE`, réécrite = `S.prefs.iaConsigneClasse`, même `iaConsigneUI(v, true)`) : chaque élève pour lui-même, sans comparaison, réponse en JSON.
- **La réponse** (`_iaLotLire`, pur) : JSON (`{ syntheses: […] }`, un tableau, ou `{ "[Élève 3]": "…" }` ; clés tolérées : eleve/code/id/repère, synthese/texte/résumé ; préambule et bloc de code ignorés), sinon du texte avec un TITRE par élève (« ### [Élève 3] », « **[Élève 7]** : … », « Élève 8 : ») — ⚠️ une phrase qui COMMENCE par le repère (« [Élève 3] progresse ») n'est pas un titre. Collée ou ouverte depuis un fichier (`iaLotFichierUI`).
- **Revue** (`_iaLotRevue`) : par élève, nouvelle / remplace celle rangée le … / déjà rangée telle quelle (non cochable), noms remis ; oubliés nommés (et comment les redemander), repères inconnus laissés de côté, doublons (la dernière retenue). *Ranger n synthèses* (`iaLotRangerUI`) : **un seul cran d'undo** pour tout le lot.
- ⚠️ **La table repère → élève est gardée sur CE poste** (`localStorage` `suiviPP_iaLot`, les quatre derniers lots, un par classe et moment : repères, table ; `_iaLotGarder` / `_iaLotSauve`) : un rechargement entre l'envoi et la réponse ne perd rien — les repères sont repris, avec ceux posés à la main. ⚠️ **Un numéro ne change JAMAIS une fois tiré** (`_iaCodesPour`, audit du 2026-12-23) : cocher puis décocher « Seulement… » les retirait au sort, et une réponse déjà copiée se rangeait chez d'autres élèves, prénom remis — 25 textes faux sur 25, invisibles à la relecture. Même règle pour 🎓 : `suiviPP_rg` s'écrit dès le tirage. Jamais dans `S`, jamais dans la sync.
- Tests : `test/synthese-ia-classe.test.js` (repères, texte et JSON sans aucun nom connu avec méta-test, formes de réponse, revue et rangement, rechargement, relecture commune).
- Pièces communes aux fenêtres de lot : `_iaPret(construire, suite)` (relire, demander pour un nom connu, puis le JSON), `_iaTelecharger`, `_iaCorrRender(id)` / `iaAllerUI(n)` (correspondances, saut à une section), `_iaTexteRemplir` (texte posé curseur au début).

#### La synthèse DE la classe (v1.71.0)

Demandé : « un autre export en JSON, pour une période ou un bilan de mi-période, qui extrait de manière anonyme tous les bilans des élèves de ce moment, et une synthèse de la classe — synthétique : l'ambiance de travail, la situation des élèves, l'esprit de la classe, pas trop longue ». Fenêtre `mias` (`openSynthClasse`), ouverte par le **+** de la section *🤖 Synthèses de la classe* de 🏫 Vie de classe et par *Une synthèse de la classe…* de la fenêtre `miac` (`iaVersSynthClasseUI`). Même moteur, même relecture (`_iaActif`).

- **Ce qui part** (`_iaClasseTexte`, cases `IA_BLOCS_CLASSE`, de séance) : en tête la classe — moment, effectif, nombre de bilans rédigés ; **chiffres de la classe** (`_iaClasseChiffres` : moyenne générale de la classe, écart, sous 10 ; moyennes de la classe par matière ; observations du carnet et MBN ; incidents par instance ; absences et retards — des totaux, aucun élève nommé) ; **heures de vie de classe** tenues sur le moment — puis une section `### [Élève n]` par élève qui a quelque chose : **son bilan** de ce moment, ses **décisions**, et en option sa synthèse IA rangée et les avis des collègues (décochés : du texte long). Repères tirés au hasard (`_iaLotCodes`), relus, JSON à la sortie (`_iaClasseJSON` : `{ consigne, classe, eleves, reponse_attendue: { synthese } }`).
- **Consigne** (`IA_CONSIGNE_SYNTH_CLASSE`, réécrite = `S.prefs.iaConsigneSynthClasse`, `iaConsigneUI(v, 'synthese')`) : **cinq à huit lignes**, un ou deux paragraphes, l'ambiance de travail, la situation d'ensemble, l'esprit de la classe, ce qui va bien d'abord ; **ne citer aucun élève**.
- **La réponse** (`_iaClasseLire` : un texte, ou un JSON qui en porte un) : aperçu avec sa longueur, les élèves cités malgré la consigne surlignés (noms remis), « plus long que demandé » au-delà de douze lignes ou 1 500 caractères — on peut la raccourcir avant de ranger. La table des repères ne vit que pour la séance (`_iaClEtats`).
- **Rangée sur la classe** : `cls.synthClasse = [{ id, ts, date, type, texte }]`, une par MOMENT (`_synthClasseCible`, `synthClasseSet` : vide = retirée), `iaClRangerUI` (un cran d'undo, rien si la même). Lue dans 🏫 Vie de classe (`_synthClasseSecHTML`, après les heures de vie de classe : moment, date où elle a été rangée, *📋 Copier* — pour l'appréciation générale du bulletin —, 🗑, Ctrl+Z la rend) et **imprimée en tête de la synthèse de période** (bloc `classe` de `_PERIODE_BLOCS`, coché d'office car court ; rien s'il n'y en a pas pour ce moment ; pas sur les fiches). Normalisée au chargement avec les classes ; part avec la classe.
- **À la main, sans IA** (v1.76.2, l'utilisateur : *« ajoute les boutons Modifier et Écrire »*) : *✏️ Écrire* dans le titre
  de la section (`synthClasseEcrireUI` : un moment — la liste de « Synthèse pour », d'office le moment courant —, un
  champ ; une synthèse déjà rangée pour ce moment y revient, et l'enregistrer la remplace ; changer de moment garde un
  texte tapé) et *✏️ Modifier* sur chaque synthèse (`synthClasseModifierUI`, sur place). Ctrl+Entrée enregistre, Échap
  annule ; un cran d'undo, rien si rien ne change ; vider le texte la retire (Ctrl+Z la rend). `_scEdit` (de séance,
  oublié au rechargement de la sync).
- **Remarques des collègues sur la classe** (v1.109.0 ; l'utilisateur : « je me sers des remarques globales des collègues et des bilans que je viens de faire ») : le PDF « Bulletin de classe » de MBN, par la même fenêtre que les bulletins (🏫 Vie de classe, et 💾 Données ▸ Importer · exporter ; `_bullClasseLire` reconnaît lequel ; mise en page dans son commentaire). `cls.remarquesClasse = [{ id, ts, date, type: 'conseil', fichier, lignes: [{ mat, profs, groupe, texte }] }]`, une liste par période, un nouvel import la remplace. Lues dans 🏫 Vie de classe, envoyées à l'IA (case *Remarques des collègues sur la classe*, cochée) sans nom de professeur ; un groupe qui n'est pas la classe y est dit « un groupe seulement ». Où le trouver dans MBN (dit par l'utilisateur) : comme les bulletins, bouton « Télécharger le bulletin de classe ». Faux PDF : `scripts/gen_classe_fixture.py`.
- **Ajuster** (v1.109.0 : « que ce bilan puisse être ajusté ») : sous la réponse, dire ce qui ne va pas ou *Plus court*, *Plus sévère*… (`_iaClAjusterJSON` : mêmes données, `synthese_actuelle`, `deja_demande`, `a_changer`). Versions de séance `‹ ›` (`st.v`, `st.iv`), une retouche à la main reste dans la sienne. Repart sans nouvelle fenêtre de vérification si les données ont déjà été relues (`st.relu`) et si rien n'est suspect. *🤖 Ajuster…* aussi sur une synthèse rangée.
- Démo : une synthèse de la classe au conseil du S1 (`demo_sc01`). Tests : `test/synthese-ia-classe-synthese.test.js`.

#### 📤 Envoi direct à Claude, par l'API (v1.73.0)

Demandé le 2026-10-23 : *« prévoir d'envoyer directement les données anonymées vers l'API de Claude ; l'utilisateur
peut choisir de faire des copier-coller vers un chat ou d'envoyer directement vers une API, avec toujours un contrôle
manuel final afin de vérifier que les données envoyées sont bien anonymées »* ; puis *« un lien pour créer sa clé
d'API, un pour voir où on en est dans son usage — et savoir à chaque fois ce que ça a pris dans le crédit »*. Bloc
« 📤 ENVOI DIRECT À UNE IA » du script, après les synthèses de la classe.

- **Budget** (vérifié avec l'utilisateur) : l'abonnement Max 5x donne **100 $ de crédit d'API par mois**, sans
  report, une fois l'organisation de la Console reliée à l'abonnement (fait). Mesuré sur la démo : le JSON de toute
  la classe, tout coché, fait ~25 000 caractères (~7 000 à 9 000 jetons) ; ≈ 0,25 à 0,50 $ avec Opus 5.5, quelques
  dollars par an.
- **Deux voies, au choix, dans les trois fenêtres** (`mia`, `miac`, `mias`) : *📋 Copier* (inchangé) ou *📤 Envoyer
  à Claude* (`iaEnvoyerUI`, `iaLotEnvoyerUI`, `iaClEnvoyerUI`), après la MÊME préparation (`_iaPret` / la question
  sur un nom connu). ⚠️ **Ce qui part est exactement ce que Copier aurait copié** (`_iaContenuEleve`, `_iaLotConstruire`,
  `_iaClasseJSON`) — un seul message `user`, rien d'autre : ni système, ni table des repères, ni nom.
- **Le contrôle final** : fenêtre `miaenv` (`_iaEnvoiOuvrir`) — le texte EXACT en lecture seule, le modèle, la clé
  masquée, le coût ESTIMÉ (`_iaEstime` : ~3,2 caractères par jeton, une réponse moyenne réflexion comprise), et la
  case *« J'ai relu ce texte : rien ne permet de reconnaître un élève, sa famille ou un collègue »* sans laquelle
  le bouton reste éteint (`iaEnvoiGoUI` refuse aussi). Pour corriger, on annule et on revient à l'étape 2. Pendant
  l'envoi : l'avancée (« Claude réfléchit… », caractères reçus, secondes), *⏹ Arrêter* ; fermer la fenêtre arrête.
- **La réponse** arrive à l'étape 3 de la fenêtre d'origine, comme collée (`_iaReponseVers`) : même revue, mêmes
  noms remis, **rien n'est rangé tout seul**. Pour toute la classe, la forme est IMPOSÉE (`output_config.format`,
  `IA_SCHEMA_LOT` = `{ syntheses: [{ eleve, synthese }] }`, ce que `_iaLotLire` lit déjà). Coupée (`max_tokens`),
  refusée (`refusal`), hors de la forme imposée (`schema_enforcement_failed`, HTTP 200, depuis les modèles 5.6 :
  du JSON coupé peut être arrivé), vide, en erreur : dit, rien n'est posé.
- **La requête** (`_iaRequete`, pure) : `POST https://api.anthropic.com/v1/messages`, `x-api-key`,
  `anthropic-version: 2026-10-21`, ⚠️ `anthropic-dangerous-direct-browser-access: true` (sans lui, le navigateur refuse
  l'appel — CORS), `stream: true`, `output_config.effort: 'medium'`, `max_tokens` 32 000 (classe) / 16 000. ⚠️ **Ni
  `temperature` ni `thinking`** : la version 2026-10-21 refuse les paramètres d'échantillonnage, et la réflexion
  d'Opus, de Sonnet et de Fable ne se coupe pas (400). `fallbacks: "default"` + bêta `server-side-fallback-2026-07-01` sauf Haiku (qui
  n'en a pas) : un refus de sécurité est rejoué par l'API sur un autre modèle. `anthropic-workspace-id` seulement si
  un espace est réglé (clé non limitée à un espace : sinon 400).
- **Le flux** (`_iaSSE`, `_iaFlux`, purs) : événements découpés n'importe où (un `\r` de fin de morceau attend son
  `\n`), seul le texte compte, un bloc `fallback` efface ce que le modèle qui a refusé avait écrit ; `usage` lu dans
  `message_start` et `message_delta`. Erreurs en clair : `_iaErreurTexte` (clé refusée, espace de travail, crédit
  épuisé, modèle introuvable, trop de demandes, surcharge).
- ⚠️ **La clé ne vit que dans ce navigateur** (`suiviPP_iaCle`) : jamais dans `S`, donc ni dans la sync ni dans
  l'export (testé), et jamais réécrite dans la page (masquée « sk-ant-…ABCD »). Une clé d'administration
  (`sk-ant-admin…`) est refusée. Modèle et espace : réglages du POSTE aussi (`suiviPP_iaApi`). Rubrique **🤖 Intelligence
  artificielle** de 💾 Données (`_iaReglagesHTML`, entre Apparence et Importer) : clé, *🔑 Créer une clé dans la Console*
  (`platform.claude.com/settings/keys`), modèle (`IA_MODELES` : Opus 5.6 par défaut, Sonnet 5.6, Haiku 5.5, Fable 5.2,
  avec leurs tarifs relevés le 2026-12-23), espace de travail, fournisseur. Conseil écrit : une clé limitée à un espace
  « Suivi PP » avec un plafond de dépense.
- **Renouveler les modèles** (v1.107.0) : remplacer l'entrée dans `IA_MODELES`, mettre l'ancienne dans `IA_ANCIENS` avec `vers` (son
  remplaçant de la même famille : le choix fait sur un poste suit, sans passer à un modèle plus cher), avancer `IA_TARIFS_DATE`. Tarifs :
  `platform.claude.com/docs/en/about-claude/pricing`. Lire le guide de migration : une fin de réponse (`stop_reason`) nouvelle se traite
  dans `_iaEnvoiEchec`. `IA_ANCIENS` porte aussi les modèles de reprise (Opus 5, Opus 4.8, Sonnet 5) pour compter juste.
- **Annonce des nouveaux modèles** (v1.107.0 ; l'utilisateur : *« est-ce que le logiciel peut automatiquement utiliser le dernier modèle et
  donner le prix ? »*) : l'app garde le modèle RÉGLÉ et annonce le nouveau. `_iaVeille` lit `GET /v1/models` (une fois par semaine au plus :
  ouverture de la rubrique 🤖, ou après un envoi ; jamais à l'ouverture de la fenêtre d'envoi), `_iaVeilleTrier` retient le plus récent de
  chaque famille (`line`, `created_at`) s'il n'est ni dans `IA_MODELES` ni dans `IA_ANCIENS`. ⚠️ Cette liste ne donne AUCUN prix, et la page des
  tarifs n'est pas lisible depuis un navigateur (CSP, pas de CORS) : un modèle essayé avant sa mise à jour dans l'app (`neuf`, gardé dans
  `essai`) est compté au tarif de son prédécesseur, et c'est écrit. Sans `fallbacks` : on ne sait pas s'il l'accepte. Rien dans la démo : il
  faut une clé.
- **La rubrique 🤖 prend toute la largeur** (v1.107.0, `.ia-prefs`) : l'utilisateur voyait le journal des coûts défiler de côté dans une
  colonne bridée à 620 px. Le tableau et sa note passent sur les deux colonnes (`.ia-large`) ; sous 765 px il se resserre.
- **Le pas-à-pas pour obtenir une clé** (v1.73.1, l'utilisateur : *« ce n'est pas indiqué dans le logiciel, ce serait
  bien que ce soit fait et expliqué »*) : en tête de la rubrique, `_iaGuideHTML` — **ouvert tant qu'aucune clé n'est
  enregistrée**, replié ensuite. Six étapes, dans CET ordre : la Console (et le crédit mensuel de l'abonnement Max,
  lien vers l'article d'aide), ⚠️ **l'espace de travail « Suivi PP » D'ABORD** (la fenêtre « Créer une clé API » de la
  Console demande une *Portée*, et c'est l'espace qui porte le plafond), son plafond de dépense mensuel (5 $), la clé
  (Nom, Expire : la fin de l'année scolaire proposée, Compte lié : vous, Portée : l'espace — intitulés de la Console
  en français, relevés sur une capture de l'utilisateur), la copier tout de suite et la coller, essayer avec un élève.
  La question « Aucune clé d'API » des fenêtres 🤖 y renvoie. Fond `--paper` : sur `--paper-warm`, les liens
  tombaient à 4,45:1 en clair.
- ⚠️ **Le sommaire de 💾 Données n'est collé qu'à partir de 1 060 px** (v1.73.1 ; avant : 700 px) : entre les deux, il
  passe AU-DESSUS de la rubrique (270 + 28 + 640 px ne tiennent pas), et collé il recouvrait le texte qu'on faisait
  défiler — depuis la v1.65.0, vu à 1 024 px sur la longue rubrique 🤖.
- **Le coût de chaque envoi** : calculé des jetons que l'API renvoie (`_iaCout` : entrée, sortie, cache), noté dans
  un journal du POSTE (`suiviPP_iaJournal`, 300 entrées, **des chiffres, aucune donnée d'élève** — testé), dit dans le
  toast (« Cet envoi : 9 123 jetons envoyés, 4 321 rendus ≈ 0,12 $ · ce mois-ci sur ce poste : 0,12 $ »), sous les
  boutons des trois fenêtres (`_iaApiLigneHTML`) et dans la rubrique (total du mois, douze derniers envois,
  *💳 Crédit restant* → `settings/billing`, *📊 Utilisation* → `usage`). ⚠️ **Le solde exact n'est pas lu** : il
  faudrait une clé d'administration, qu'on ne met pas dans un navigateur ; le journal ne voit pas les autres postes.
- **Un seul fournisseur** : la CSP (`connect-src`) n'ouvre que `https://api.anthropic.com` en plus de GitHub (testé) ;
  un autre fournisseur s'ajoute dans le code et la CSP, jamais par une adresse saisie.
- Textes : bandeau RGPD, *Vie privée* de ⓘ et les fenêtres 🤖 ne disent plus « rien ne part vers un serveur » sans
  nuance.
- Tests : `test/ia-api.test.js` (requête, flux coupé n'importe où et repris par un autre modèle, coût et mois, erreurs,
  clé hors de `S`, CSP, un envoi complet et un envoi refusé sur un `fetch` simulé). Vérifié dans le navigateur : un
  appel RÉEL avec une fausse clé rend un 401 lisible (CSP, en-tête et CORS passent) ; un envoi complet sur un flux
  simulé (réponse à l'étape 3, revue, coût) ; audit 12 états × 2 thèmes et 320 px, 0 défaut.
- ✅ **Vérifié en vrai par l'utilisateur le 2026-10-23** : espace de travail et clé créés en suivant le pas-à-pas,
  un envoi réel pour un élève, puis pour toute la classe (forme imposée `IA_SCHEMA_LOT`) : les deux marchent.
  ⚠️ Reste à voir : les liens `settings/billing` et `usage` de la Console.

#### Longueur, chiffres, plein écran, cases d'office (v1.73.2)

Demandé le 2026-10-23, après l'essai réel de toute la classe :
- **Les cases cochées d'office** (`IA_BLOCS[].on`, choisies par l'utilisateur) : fille ou garçon, observations,
  absences et retards, moyennes, incidents, avis des collègues, bilans d'avant. Décochées : âge, groupe et options,
  aménagements, délégué, papiers à rendre, contacts avec la famille, remarque, fiches de suivi. ⚠️ Les tests qui
  exercent le remplacement de « Mme Guérin » (un contact) cochent eux-mêmes tous les blocs (`_iaBlocsSel`).
- **La longueur de la synthèse** (*« des fois une ou deux lignes au maximum, d'autres fois plus développée »*) : un
  menu sous les données, dans les trois fenêtres (`IA_LONGUEURS` : très courte — une ou deux lignes, courte — trois
  ou quatre, moyenne — cinq à huit (d'office), développée — huit à douze). Les consignes proposées ne disent plus de
  longueur (« de la longueur demandée à la fin ») ; ⚠️ la longueur est une phrase AJOUTÉE après la consigne, même
  réécrite (`_iaAvecForme`, « cette longueur prime sur toute autre indiquée plus haut »), dans ce qui est copié,
  téléchargé et envoyé (`_iaContenuEleve`, `_iaLotConstruire`, `_iaClConstruire`). L'avertissement « plus long que
  demandé » de la synthèse de la classe suit la longueur choisie (`max`).
- **Au conseil, la longueur du bulletin** (arbitré le 2026-12-23) : la synthèse y devient l'appréciation, d'office « Appréciation du bulletin — 600 caractères au plus » (`_iaLongueurs`, limite lue dans `_appreciationMax`), pour un élève et pour toute la classe. Un autre choix fait au conseil se retient à part (`longueurConseil`) ; les autres moments et la synthèse DE la classe gardent leur réglage.
- **Pas de valeurs chiffrées** (*« il a tendance à mettre des valeurs chiffrées des notes ; on les a dans un tableau à
  part ; il peut parler du niveau atteint, de la progression, de résultats satisfaisants, très bons, médiocres, d'un
  élève en grande difficulté »*) : case *Sans notes ni chiffres — le niveau et la progression, en mots*, cochée
  d'office, qui ajoute la phrase correspondante (`_iaFormeTexte`). Les DONNÉES envoyées gardent leurs chiffres : c'est
  la rédaction qui n'en met pas.
- Longueur et chiffres : réglages du POSTE, par fenêtre (`suiviPP_iaForme` : `{ eleve, lot, synthese }`), rien dans `S`.
- **Plein écran pour relire** (*« pour que la vérification que les données envoyées sont bien anonymes soit plus
  facile »*) : *⛶ Plein écran* à l'étape 2 des trois fenêtres et dans la dernière vérification (`iaPleinUI`, classe
  `.mo.plein`) — la fenêtre prend tout l'écran, le texte à relire (`textarea.ia-lit`) presque toute la hauteur, l'étape
  remonte en haut pour que *🗗 Réduire* reste visible ; dans `miaenv`, le coût, la case « J'ai relu » et les boutons
  restent à l'écran. Retenu sur le poste (`suiviPP_iaPlein`), pour les quatre fenêtres.
- Tests : `test/ia-api.test.js` (cases d'office, forme dans la consigne, une consigne réécrite la garde à la fin,
  plein écran). Audit : `mia`, `miac`, `mias`, `miaenv`, plein écran ou non, deux thèmes : 0 défaut.

### Courriels et téléphones remplacés AVANT les noms (audit du 2026-11-22)

`_iaPseudo` réserve d'abord les adresses de courriel et les numéros de téléphone, puis les noms : cherchée après, une adresse qui
contient le nom de l'élève était coupée par son repère (« jean.[Nom de l'élève]@ac-lyon.fr ») et le motif ne la reconnaissait plus —
le prénom du parent et le domaine partaient. Lettres accentuées admises dans l'adresse ; téléphones : « (+33)6… », « (+33) 6 … » et
« 0033… » reconnus comme « 06… » et « +33 6… ». Test : `test/audit-1122-ia.test.js`.

### Réponse coupée : les élèves complets sont gardés (audit du 2026-11-22)

`_iaLotLire` relit d'abord le JSON entier ; s'il est coupé (réponse arrêtée par la longueur), `_jsonObjetsComplets` en extrait les
objets « { … } » complets — les accolades écrites dans une chaîne ne comptent pas — et chaque élève déjà complet est gardé. Avant,
rien n'était lisible et toute la classe était à redemander. Les élèves manquants restent à redemander.

### 🎓 Remarques générales du bulletin (v1.104.0)

Fenêtre `mrg` (`openRemarques(sid?, colKey?)`), ouverte depuis 👥 Élèves, depuis la fiche (un seul élève) et depuis 🤖 toute la
classe. Une ligne par élève : ses données à gauche, la remarque à droite. Elle sert aussi SANS IA (tout ce qui touche l'IA est `ia-only`).

- **La remarque est le bilan du conseil** (`stu.bilans`, type `conseil`), rangée AVEC sa fin : export vers MBN et bulletins annotés
  la reprennent telle quelle. Mention et avertissements : `stu.mentions` (cf. `docs/bilans.md`, *Mentions et avertissements*).
- ⚠️ **La fin est écrite par l'app, jamais par l'IA** (`_rgFin` : phrase de la mention, puis « Passage en 4e. » au dernier conseil de
  l'année). `_rgDecoupe` la reconnaît et la retire, `_rgCompose` la remet : changer de mention ne double jamais la phrase. La
  longueur demandée à l'IA (`_rgPlace`) réserve la fin la plus longue.
- **La consigne** : `RG_CONSIGNE` (celle de la pratique de l'utilisateur), réécrite dans `prefs.rgConsigne` (`''` = celle proposée),
  depuis la fenêtre ou 💾 Données ▸ 🎓 Conseil de classe. L'app y ajoute les règles techniques et le catalogue (`_rgSysteme`). La ligne
  « N'écrivez jamais : « … » » est LUE par l'app (`_rgInterdits`) pour signaler ces expressions, y compris dans un texte tapé à la main.
- **Consignes en Markdown** (v1.106.0, `CONSIGNES`) : les quatre consignes qui se réécrivent (remarque générale, un élève, toute la classe,
  synthèse de la classe) se sauvegardent en `.md` et se rechargent, dans leur fenêtre et dans 💾 Données ▸ 🎓 Conseil de classe. Le fichier est
  le texte tel quel sous un commentaire `<!-- Suivi PP · consigne remarque · date -->`, retiré à la lecture : il sert à prévenir quand on
  charge une consigne à la place d'une autre. Tout fichier texte est accepté (UTF-8 ou Windows-1252). ⚠️ Trop long = REFUSÉ, jamais coupé.
  Un cran d'undo ; `_consignesAligner` remet les champs ouverts après Ctrl+Z. `consigne-*.md` est exclu du dépôt.
- **Choix fermés** : le schéma JSON (`_rgSchema`) n'admet que les mentions et avertissements COCHÉS ; sans aucun avertissement coché, le
  champ disparaît (l'API refuse une liste de choix vide). Ce que le professeur principal a déjà décidé part avec les données, et la
  première proposition n'y touche pas ; une retouche demandée, si.
- **Versions** : une réponse s'ajoute (‹ 2/3 ›), le texte enregistré est gardé comme version 1. Rien n'est enregistré sans ✓ ; « Tout
  enregistrer » = un seul cran et laisse de côté les remarques trop longues.
- **Jetons** : consigne et règles partent en `system`, identiques pour la classe et les retouches,
  même schéma ; une retouche (`rgr`) n'envoie qu'UN élève, effort `low`. `relu` (`IA_MODELES`) : la part du prix payée pour un texte
  relu dans le cache. `cache_control` (cinq minutes) SEULEMENT pour un seul élève (`contenu.garder`, comme Plan de classe, v1.104.1) :
  pour la classe entière, l'écriture en cache coûte 25 % de plus et n'est relue que si une retouche suit dans les cinq minutes.
- ⚠️ **Une retouche part sans la fenêtre « J'ai relu » seulement si** les données de CET élève ont déjà été relues et envoyées
  (`st.relus[sid]`, qui repart mot pour mot) ET si la remarque actuelle et la demande n'ont aucun mot suspect. Sinon la fenêtre s'ouvre
  et montre ces mots. Sans clé : la demande est copiée, la réponse se colle.
- Repères et versions : 7 jours, sur ce poste seulement (`suiviPP_rg`), jamais dans `S`.

### Anonymat et retour des noms : ce que l'audit du 2026-12-23 a changé

- `_iaPlie` rend toutes les apostrophes droites (« N’Diaye » venu de Collabora ou d'un PDF partait en clair) ; `_iaFormesNom` ajoute
  le nom d'un seul tenant (« Benali » pour BEN ALI) et sans apostrophe.
- **Le nom d'un camarade a son repère à lui** (`[Nom de camarade n]`, rendu tel qu'il était écrit) : sous un seul repère rendu par le
  prénom, « Mme Martin » revenait « Mme Léo ».
- **Mots courants** (`IA_MOTS_COMMUNS` : petit, claire, rose…) : en minuscules, ils restent dans le texte et sont SIGNALÉS (« mot
  courant ? », `_iaCommuns`), avec *masquer* (`force: true`). Avec une majuscule, ils sont remplacés comme tout nom.
- **Élision** au retour (`_iaElide`) : « de [Élève 3] » → « d'Emma », « d'[Élève 3] » → « de Lucas ». Rien devant un h ni un y.
- 🎨 : un passage se cherche avec les écritures que son repère a remplacées (`_tonTrouve(…, table)`), pas avec le prénom remis.
- ⚠️ **La consigne part sans aucun remplacement** : `_consigneOk(k, suite)` demande un oui (une fois par texte et par séance) si elle porte
  un nom connu ou un mot à majuscule inconnu, avant toute copie ou tout envoi, retouches comprises ; `_consigneAlerte` le dit dès
  l'enregistrement ou le chargement. Toute nouvelle consigne réécrivable s'ajoute à `CONSIGNES` et `CONSIGNES_PROPOSEES`.
- 🎓 : un texte corrigé à la main se garde par choix d'élèves (`st.corriges`) ; une retouche dont la fenêtre a été fermée se pose quand même.
- Tests : `test/audit-1223-ia.test.js`.
