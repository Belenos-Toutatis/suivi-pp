# Sauvegarde, sync, stockage

> Extrait de `CLAUDE.md` (lu à la demande, pas chargé d'office). Les renvois « cf. *Section* » se retrouvent par l'index de `CLAUDE.md`.

## Sauvegarde, sync, stockage

Reprendre l'architecture de Plan de classe **sans la simplifier** — chaque pièce répond à un incident vécu :

- `localStorage` pour les données (`suiviPP_v1`), écrit à chaque `save()`, **synchrone** (un `beforeunload` doit persister les dernières frappes).
- **Sync auto** vers un dossier Nextcloud académique (`nuage03.apps.education.fr`) via File System Access API, debounce 5 s, handle persisté en IndexedDB.
- **Horloge vectorielle** (`S.clock`) classe la version disque : `equal` / `ahead` / `behind` / `diverged`. ⚠️ **Jamais de comparaison de `lastModified`** : Nextcloud retouche le mtime sans changer le contenu (flot de faux conflits).
- **Résolution de conflit non destructive** : les deux issues archivent l'autre version dans un fichier avant d'écrire. ⚠️ **Si l'archivage échoue, la résolution est annulée** : jamais d'écrasement sans copie.
- **Backups horodatés** à rotation par paliers (10 min < 1 h, 1 h < 48 h, 1 j < 14 j, 1 sem < 120 j) + dédup par empreinte de contenu ; **checkpoints nommés** avant une opération risquée.
- **Copie du dernier fichier chargé dans IndexedDB, pas dans `localStorage`** : elle y doublait l'occupation (1,07 Mo + 1,07 Mo mesurés, plafond du navigateur atteint en fin d'année).
- **Jauge d'occupation** (modale ⓘ) : capacité **mesurée** par sonde dichotomique, pas supposée. ⚠️ `navigator.storage.estimate().usage` **ne compte pas `localStorage`** (affichait « 2 Ko » pour un mégaoctet réel).
- ⚠️ **Compression écartée sciemment** : `CompressionStream` est asynchrone alors que `beforeunload` appelle `save()` de façon synchrone, et un octet altéré détruit un gzip entier là où un JSON en clair reste réparable à la main.

**Volume très faible** (25 élèves, une dizaine de relevés et de documents : quelques dizaines de ko). Le dispositif complet reste justifié : c'est le filet de sécurité, des retours de fiches d'orientation perdus ne se reconstituent pas.

### Dossier mémorisé qui ne répond plus (v1.92.4, repris de Plan de classe v2.166.1)

- **Symptôme** (Chrome 158 sous Linux, depuis le 18/11/2026, en ligne comme en `file://`) : 📂 Dossier n'ouvre rien, sans message ;
  les photos ne s'affichent plus. Le handle restauré d'IndexedDB est « mort » : `queryPermission`, `requestPermission`,
  `entries()`, `getDirectoryHandle`, même `isSameEntry` restent en attente POUR TOUJOURS, sans erreur ; redémarrer Chrome n'y
  change rien ; l'OPFS répond. Seul remède : choisir le dossier de nouveau (un handle neuf marche). Cf. nutstore/eo2weave#348.
- **Correction** : `_fsaWithin(p, ms)` borne les appels qui ne demandent rien à l'utilisateur (repère `_FSA_STALL`) ;
  `requestPermission` n'est JAMAIS borné (il attend la réponse à la bulle de Chrome ; test statique).
  - démarrage (`tryRestoreDirHandle`) : `queryPermission` borné à 4 s ; dépassé → `_dirMarkStalled` + `_dirStalledNotice('sync')`,
    puis retour AVANT tout `autoReloadCheck` ;
  - photos (`_photosDir`) : `queryPermission` 2,5 s, `getDirectoryHandle` 5 s ; dépassé → oubli + fenêtre `'pj'`, `null` ;
  - 📂 Dossier (`openFilePicker`) et un clic qui demande le dossier des PDF (`_pjReady`) : 1,5 s seulement (le sélecteur qui
    suit exige un clic de moins de 5 s) ; dépassé → oubli, toast, pas de fenêtre de plus ; 📂 Dossier ouvre alors le sélecteur.
- `_dirMarkStalled(h)` oublie le handle EN MÉMOIRE seulement (`dirHandle` / `pjDirHandle` à `null`) : l'IndexedDB garde l'ancien,
  que le nouveau choix remplace. `_dirStalledNotice(kind, nom)` : une fenêtre de l'app par dossier et par session (nom échappé,
  où le choisir de nouveau, « vos données ne sont pas touchées »). Après un nouveau choix du dossier des pièces jointes
  (`choosePjDir`), les photos sont relues.
- Les autorisations de Chrome vont au site (`belenos-toutatis.github.io`, commun avec Plan de classe) : la bulle liste les
  dossiers des deux apps, c'est normal ; les IndexedDB restent distinctes (`SuiviPP_v1`, `PlanDeClasse_v1`).
- Après la sync rétablie, une fenêtre de conflit est possible si un autre poste a écrit pendant le blocage.
- Test : `test/dossier-mort.test.js` (faux handle dont toutes les méthodes ne répondent jamais, `_fsaWithin` à 10 ms).
- ⚠️ **Deux dossiers morts : une annonce APRÈS l'autre** (audit du 2026-11-22, `_dirStalledNotice`, file `_dirStalledFile`) : la fenêtre de dialogue n'a pas de file d'attente, et l'annonce du dossier de synchronisation (4 s) écrasait celle des pièces jointes (2,5 s), qui ne revenait plus de la session. Test : `test/audit-1122-donnees.test.js`.

### Ne rien perdre (audit du 2026-12-23)

- **Deux onglets du même poste.** L'horloge vectorielle n'y voit rien (même `_DEVICE_ID`) : un onglet oublié, fermé en dernier, réécrivait son vieil état et la journée faite dans l'autre disparaissait. Chaque `save()` pose un tampon (`suiviPP_onglet`) ; l'événement `storage`, le retour du focus et la fermeture appellent `_ongletVerifier()`, qui reprend l'état enregistré (`_etatRemplacer`) avant de rien faire. ⚠️ Cela tient à une propriété : TOUTE mutation est suivie d'un `save()`, un onglet n'a donc jamais que la frappe en cours à perdre. Filet dans `save()` : un onglet qui n'aurait rien vu passer met la version de l'autre au sommet de la pile d'annulation, et le dit.
- **Frappe en cours** : `_frappeRecuperer()` (champ date, remarque au crayon, puis `blur()` du champ actif) à la fermeture et avant tout redessin venu d'ailleurs. F5 au milieu d'un bilan perdait le texte.
- **Accès au dossier à redonner** : bandeau `_dirAccesBandeau` sous les onglets, bouton « Redonner l'accès » (`dirAccesRedonner`), bouton d'en-tête « 🔒 Sync en pause ». Chrome n'accorde rien sans un clic : ⚠️ jamais de `requestPermission` depuis une minuterie, et toujours `readwrite` (📂 Dossier demandait la lecture seule). Dossier supprimé ou débranché : même bandeau, « introuvable » (`_dirExiste`).
- **La version du dossier se compare AVANT de montrer la liste des fichiers** (📂 Dossier, nouveau choix) ; un nouveau dossier remet `_lastParsedMtime` et `_lastDiskWriteTs` à zéro.
- Le dossier est relu **toutes les 30 s** si la page est visible, qu'on ne tape pas et qu'aucune question n'est posée (`_dirQuestion`) ; une saisie continue ne repousse l'écriture que de 30 s au plus ; elle part tout de suite quand la page passe en arrière-plan.
- **Charger une version** ou **le dernier fichier** : `pushUndo()` d'abord (Ctrl+Z revient), et pour une version du dossier un point `avant-chargement` — s'il ne peut pas être écrit, rien n'est chargé.
- **La démo intacte** (`_demoIntacte` : aucune horloge) ne s'écrit pas dans le dossier et n'est jamais « plus récente » que du travail.
- Tests : `test/audit-1223-sauvegarde.test.js` (`loadApp(undefined, { lsMap })` : deux onglets d'un même navigateur).
