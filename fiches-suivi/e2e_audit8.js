// Audit du 2026-12-23, lot « suivis » : onze défauts, un paragraphe chacun, par les vrais écrans (clics, frappe). Date figée au 26/11/2026.
//   node e2e_audit8.js        tous les paragraphes
//   node e2e_audit8.js 3 5    seulement ceux-là
const puppeteer = require("/usr/local/lib/node_modules/puppeteer");
const fs = require("fs");
const DIR = __dirname, APP = "file://" + encodeURI(DIR + "/app/Fiche de suivi collective.html");
const ok = (c, m) => console.log((c ? "OK   " : "ÉCHEC") + " " + m);
const wait = ms => new Promise(r => setTimeout(r, ms));
const choix = process.argv.slice(2).map(Number);
(async () => {
  fs.mkdirSync(DIR + "/sorties", { recursive: true });
  const prof = fs.mkdtempSync(DIR + "/sorties/chrome-tmp-");
  const b = await puppeteer.launch({ executablePath: "/opt/google/chrome/chrome", headless: true, userDataDir: prof, args: ["--no-sandbox"] });
  try {
    const p = await b.newPage(); await p.setViewport({ width: 1366, height: 900 });
    const errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto(APP); await p.evaluate(() => localStorage.clear()); await p.reload(); await wait(600);
    const B = "BRIDGE Michael", P = "PODEANU Mihaela", MAR = "2026-11-17", JEU = "2026-11-19", VEN = "2026-11-20";
    const go = async h => { await p.evaluate(h => { location.hash = h; }, h); await wait(400); };
    const boite = () => p.evaluate(() => { const d = document.querySelector("#boite[open]"); return d ? d.innerText.replace(/\s+/g, " ") : ""; });
    const oui = async () => { await p.click('#boite [data-r="oui"]'); await wait(350); }, non = async () => { await p.click('#boite [data-r="non"]'); await wait(350); };
    const clic = async sel => { await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: "center" }), sel); await p.click(sel); await wait(300); };
    const toast = () => p.evaluate(() => document.getElementById("toast").textContent.replace(/[\u202f\u00a0]/g, " "));
    /* suivi repris de la démonstration, sans aucune saisie : deux suivis individuels (BRIDGE, PODEANU), remise le vendredi */
    const base = async () => {
      if (await boite()) await non();
      await p.evaluate(() => { dirty = false; return doDemo(); }); await wait(300);
      await p.evaluate((B, P) => { window.aujourdhui = () => "2026-11-26"; S.jours = {}; S.absencesProf = []; S.changementsProf = []; S.remiseIndiv = 5;
        S.individuels = [B, P].map(n => S.individuels.find(i => i.nom === n));
        for (const i of S.individuels) Object.assign(i, { debut: "", fin: "", remise: 0, retenue: null, saisies: {}, bilans: {}, pertes: [], envoyes: {}, abs: {} });
        commit(); }, B, P); await wait(200); };
    const ID = await (async () => { await base(); return p.evaluate(() => S.individuels.map(i => i.id)); })();
    const fiche = (k, fin = VEN) => go(`#indiv/${ID[k]}:${fin}`);
    /* fenêtre d'un créneau, depuis la fiche individuelle ou la fiche de classe */
    const ouvrir = async (d, q, table = "table.indiv") => clic(`${table} [data-crn="${d}|${q}"]`);
    const etat = async v => { await p.click(`#boite input[name="crn"][value="${v}"]`); await wait(80); };
    const semCl = await p.evaluate(d => semaines(S).findIndex(w => w.jours.includes(d)), MAR);
    const date = async (chemin, v) => { await p.evaluate((c, v) => { const t = document.querySelector(`[data-path="${c}"]`); t.value = v; t.dispatchEvent(new Event("change", { bubbles: true })); }, chemin, v); await wait(400); };
    const bilanAffiche = () => p.evaluate(() => { const t = document.querySelector("textarea[data-ib]"); return [t.dataset.ib.split(".")[1], t.value]; });
    const ecrire = async t => { await clic("textarea[data-ib]"); await p.keyboard.down("Control"); await p.keyboard.press("a"); await p.keyboard.up("Control"); await p.keyboard.press("Delete"); if (t) await p.keyboard.type(t); await p.evaluate(() => document.activeElement.blur()); await wait(500); };
    const codes = (k, d, l = 0) => p.evaluate((k, d, l) => { const i = S.individuels[k]; for (const x of coursDuJour(i, d)) i.saisies[`${d}.${x.p}`] = { c: i.objectifs.map(() => l), r: "" }; commit(); }, k, d, l);

    const T = {
      /* 1. bilan et dates du suivi */
      async 1() {
        await fiche(0); await ecrire("Semaine difficile.");
        await date("individuels.0.fin", "2026-11-18"); await fiche(0, "2026-11-18");
        ok((await bilanAffiche()).join() === "2026-11-18,Semaine difficile.", "1 · « Jusqu’au » ramené au 18/11 : le bilan reste sur la fiche raccourcie " + JSON.stringify(await bilanAffiche()));
        ok(await p.evaluate(() => { const i = S.individuels[0]; return /Semaine difficile/.test(bilanFamilleHTML(i, cyclesIndiv(i).at(-1))); }), "1 · … et dans le bilan pour la famille");
        await ecrire("Arrêt du suivi."); await date("individuels.0.fin", ""); await fiche(0);
        ok((await bilanAffiche())[1] === "Arrêt du suivi.", "1 · bilan réécrit sur la fiche raccourcie, fin retirée : c’est le nouveau texte " + JSON.stringify(await bilanAffiche()));
        await ecrire(""); await fiche(1); await fiche(0);
        ok((await bilanAffiche())[1] === "" && await p.evaluate(() => !Object.keys(S.individuels[0].bilans).length), "1 · bilan effacé au clavier : il ne revient pas " + JSON.stringify(await bilanAffiche()));
        // départ de l'élève
        await ecrire("Avant le départ."); await clic("input[data-envoye]");
        await p.evaluate(B => { S.classeEleves.find(e => e.nom === B).fin = "2026-11-18"; commit(); }, B); await fiche(0, "2026-11-18");
        ok((await bilanAffiche())[1] === "Avant le départ.", "1 · départ de l’élève le 18/11 : son bilan reste affiché " + JSON.stringify(await bilanAffiche()));
        ok(await p.evaluate(() => document.querySelector("input[data-envoye]").checked), "1 · … et « Bilan envoyé » reste coché");
        await clic("input[data-envoye]");
        ok(await p.evaluate(() => !document.querySelector("input[data-envoye]").checked), "1 · … et se décoche");
        await clic("input[data-envoye]"); await p.evaluate(B => { S.classeEleves.find(e => e.nom === B).fin = ""; commit(); }, B); await fiche(0);
        ok((await bilanAffiche())[1] === "Avant le départ." && await p.evaluate(() => document.querySelector("input[data-envoye]").checked), "1 · départ corrigé : tout revient sur la fiche du 20/11");
        await go("#indiv/" + ID[0] + ":2026-11-27"); ok((await bilanAffiche())[1] === "", "1 · la fiche suivante reste vide");
      },
      /* 2. « Bilan envoyé » et jour de remise */
      async 2() {
        await fiche(0); await clic("input[data-envoye]");
        const regle = await p.evaluate(() => JSON.stringify(S.individuels[0].envoyes["2026-11-20"].regle));
        await p.evaluate(() => { document.querySelector("details.reg-ind").open = true; }); await p.select('select[data-num="individuels.0.remise"]', "4"); await wait(400);
        const env = () => p.evaluate(() => { const i = S.individuels[0]; return cyclesIndiv(i).filter(c => envoiFiche(i, c)).map(c => c.debut + "→" + c.fin); });
        ok((await env()).join() === "2026-11-13→2026-11-19", "2 · remise le jeudi : « Bilan envoyé » reste sur la fiche qui contient la semaine envoyée " + JSON.stringify(await env()));
        ok(await p.evaluate(r => JSON.stringify(S.individuels[0].envoyes["2026-11-19"].regle) === r, regle).catch(() => false), "2 · … avec sa règle figée");
        await p.evaluate(() => { document.querySelector("details.reg-ind").open = true; }); await p.select('select[data-num="individuels.0.remise"]', "5"); await wait(400);
        ok((await env()).join() === "2026-11-16→2026-11-20", "2 · retour au vendredi : la même fiche qu’au départ " + JSON.stringify(await env()));
      },
      /* 3. absence, puis cours annulé et rétabli */
      async 3() {
        const vue = () => p.evaluate((B, d) => { const i = S.individuels[0], s = S.eleves.findIndex(e => e.nom === B), c = S.classeEleves.findIndex(e => e.nom === B), sems = semaines(S), ps = coursDuJour(i, d).map(x => x.p);
          return { ind: ps.filter(q => absIndiv(S, i, d, q)).length, coll: ps.filter(q => absCreneaux(S, d, s).includes(q)).length, cl: bilanSemaineClasse(sems.find(w => w.jours.includes(d)))[c].abs, n: ps.length }; }, B, MAR);
        const annuler = async () => { await ouvrir(MAR, 1); await etat("annule"); await oui(); if (await boite()) await oui(); }, normal = async () => { await ouvrir(MAR, 1); await etat("normal"); await oui(); };
        const absent = async () => { await clic(`th[data-jabs="0|${MAR}"]`); await p.click('#boite [data-absq="jour"]'); await oui(); };
        const egal = v => v.n > 1 && v.ind === v.n && v.coll === v.n && v.cl === v.n;
        await fiche(0); await absent(); const v0 = await vue(); ok(egal(v0), "3 · absent toute la journée, sur les trois fiches " + JSON.stringify(v0));
        await annuler(); const v1 = await vue(); ok(v1.n === v0.n - 1 && egal(v1), "3 · M2 annulé : une absence de moins partout " + JSON.stringify(v1));
        await normal(); const v2 = await vue(); ok(egal(v2) && v2.n === v0.n, "3 · M2 rétabli : l’absence revient aussi sur la fiche de classe " + JSON.stringify(v2));
        // l'ordre inverse : le cours est annulé AVANT que l'absence soit notée
        await base(); await fiche(0); await annuler(); await absent(); await normal(); const v3 = await vue();
        ok(egal(v3) && v3.n === v0.n, "3 · annulé d’abord, absence notée ensuite, puis rétabli : pareil " + JSON.stringify(v3));
        // absence longue de l'enseignant, puis retirée
        await p.evaluate(d => { const pr = creneau(S, semaines(S), d, 1).prof; S.absencesProf.push({ prof: pr, du: d, au: d, remplacant: "" }); return effacerCoursAnnules().then(() => commit()); }, MAR);
        await p.evaluate(() => { S.absencesProf = []; commit(); }); const v4 = await vue(); ok(egal(v4) && v4.n === v0.n, "3 · absence longue notée puis retirée : pareil " + JSON.stringify(v4));
      },
      /* 4. décocher un créneau d'une activité */
      async 4() {
        const act = async (d, q, nom, plus, pour) => { await ouvrir(d, q); await etat("act"); await p.type("#crn-act", nom); if (pour) await clic(`#boite input[name="crn-pour"][value="${pour}"]`); for (const x of plus) await clic(`#boite [data-actq="${x}"]`); await oui(); };
        const lu = d => p.evaluate(d => { const c = q => coursPour(creneau(S, semaines(S), d, q), groupesDe(S, S.individuels[0].nom), S.individuels[0].nom).mat; return [0, 1, 2].map(c); }, d);
        const ref = await lu(MAR), A = "Sortie au cinéma";
        await fiche(0); await act(MAR, 0, A, [1, 2], "classe"); ok((await lu(MAR)).every(x => x === A), "4 · activité de la classe en M1, M2, M3 : " + await toast());
        ok(await p.evaluate(d => Object.keys(S.jours[d].mat).length === 3 && !S.jours[d].act, MAR), "4 · … rangée pour toute la classe");
        await ouvrir(MAR, 0); await clic('#boite [data-actq="2"]'); await oui();
        ok((await lu(MAR)).join() === [A, A, ref[2]].join(), "4 · M3 décoché : le cours revient " + JSON.stringify(await lu(MAR)));
        ok(/M3/.test(await toast()) && /cours normal/.test(await toast()), "4 · … et le message le dit : " + await toast());
        await ouvrir(MAR, 1); await clic('#boite [data-actq="1"]'); await oui();
        ok((await lu(MAR)).join() === [A, ref[1], ref[2]].join(), "4 · le créneau d’où l’on ouvre se décoche aussi " + JSON.stringify(await lu(MAR)));
        await ouvrir(MAR, 0); await clic('#boite [data-actq="0"]'); await oui();
        ok(/au moins un créneau/.test(await boite()), "4 · aucun créneau coché : refusé, avec le moyen de retirer l’activité"); await non();
        // une partie de la classe
        const ref5 = await lu(VEN); await act(VEN, 0, "Formation", [1]); ok((await lu(VEN)).slice(0, 2).every(x => x === "Formation"), "4 · activité de BRIDGE seul en M1, M2");
        await ouvrir(VEN, 0); await clic('#boite [data-actq="1"]'); await oui();
        ok((await lu(VEN)).join() === ["Formation", ref5[1], ref5[2]].join() && await p.evaluate(d => Object.keys(S.jours[d].act).join() === "0", VEN), "4 · M2 décoché : l’élève retrouve son cours " + JSON.stringify(await lu(VEN)));
      },
      /* 5. deux activités sur un même créneau */
      async 5() {
        const act = () => p.evaluate(d => JSON.parse(JSON.stringify(((S.jours[d] || {}).act || {})[2] || null)), VEN);
        await fiche(0); await ouvrir(VEN, 2); await etat("act"); await p.type("#crn-act", "Rendez-vous CPE"); await oui();
        await fiche(1); await ouvrir(VEN, 2);
        const o = await p.evaluate(() => ({ etat: document.querySelector('input[name="crn"]:checked').value, act: document.getElementById("crn-act").value, el: [...document.querySelectorAll("[data-actel]:checked")].map(x => x.dataset.actel) }));
        ok(o.el.join() === P && o.act === "" && o.etat === "normal", "5 · depuis la fiche de PODEANU : elle seule est cochée, son cours est normal " + JSON.stringify(o));
        ok(/Rendez-vous CPE/.test(await boite()) && /BRIDGE Michael/.test(await boite()), "5 · la fenêtre dit l’activité déjà notée sur ce créneau, et pour qui");
        await non(); await ouvrir(VEN, 2); await oui(); ok(((await act()) || {}).noms?.join() === B, "5 · « Cours normal » enregistré depuis sa fiche : l’activité de BRIDGE reste " + JSON.stringify(await act()));
        await ouvrir(VEN, 2); await etat("act"); await p.type("#crn-act", "Oral de stage"); await oui();
        ok(/Rendez-vous CPE/.test(await boite()) && /BRIDGE Michael/.test(await boite()) && !/Oral de stage/.test(await p.evaluate(() => JSON.stringify(S.jours))), "5 · autre activité : avertissement avant de remplacer — " + await boite());
        await non(); ok(((await act()) || {}).mat === "Rendez-vous CPE", "5 · refusé : rien ne change");
        await ouvrir(VEN, 2); await etat("act"); await p.type("#crn-act", "Oral de stage"); await oui(); await oui();
        ok((await act()).mat === "Oral de stage" && (await act()).noms.join() === P, "5 · accepté : l’activité de PODEANU remplace l’autre " + JSON.stringify(await act()));
        // la même activité : elle s'y ajoute, sans question
        await fiche(0); await ouvrir(VEN, 2); await etat("act"); await p.type("#crn-act", "oral de stage"); await oui();
        ok(!(await boite()) && (await act()).noms.slice().sort().join() === [B, P].sort().join() && (await act()).mat === "Oral de stage", "5 · la même activité : BRIDGE rejoint PODEANU, sans question " + JSON.stringify(await act()));
        // toute la classe par-dessus une activité d'un autre créneau : on prévient aussi
        await ouvrir(VEN, 1); await etat("act"); await p.type("#crn-act", "Conférence"); await clic('#boite input[name="crn-pour"][value="classe"]'); await clic('#boite [data-actq="2"]'); await oui();
        ok(/Oral de stage/.test(await boite()), "5 · « toute la classe » étendue à ce créneau : avertissement"); await non();
        ok((await act()).mat === "Oral de stage" && await p.evaluate(d => !Object.keys(S.jours[d].mat || {}).length, VEN), "5 · refusé : aucun des créneaux ne change");
      },
      /* 6. activité d'une partie de la classe, enseignant absent pour les autres */
      async 6() {
        const pose = async () => { await base(); await codes(0, MAR); await codes(1, MAR);
          await p.evaluate((B, P, d) => { const j = jour(S, d, true), s = n => S.eleves.findIndex(e => e.nom === n), c = n => S.classeEleves.findIndex(e => e.nom === n);
            j.act = { 0: { mat: "Sortie au cinéma", prof: "", noms: [B] } }; j.x[`${s(B)}.0.0`] = 1; if (s(P) >= 0) j.x[`${s(P)}.0.0`] = 1; j.cl[`${c(B)}.0`] = "B"; j.cl[`${c(P)}.0`] = "B"; commit(); }, B, P, MAR); };
        const vue = () => p.evaluate((B, P, d) => { const j = S.jours[d], k = d + ".0", s = n => S.eleves.findIndex(e => e.nom === n), c = n => S.classeEleves.findIndex(e => e.nom === n);
          return { act: !!(j.act && j.act[0]), prof: !!j.profAbs[0], indB: !!S.individuels[0].saisies[k], indP: !!S.individuels[1].saisies[k], xB: `${s(B)}.0.0` in j.x, xP: `${s(P)}.0.0` in j.x, clB: j.cl[`${c(B)}.0`] || "", clP: j.cl[`${c(P)}.0`] || "" }; }, B, P, MAR);
        const bon = v => v.act && v.prof && v.indB && !v.indP && v.xB && !v.xP && v.clB === "B" && v.clP === "";
        await pose(); await go("#classesem/" + semCl); await ouvrir(MAR, 0, "table.cs"); await etat("absent"); await oui(); const m = await boite(); if (m) await oui();
        ok(bon(await vue()), "6 · fenêtre du cours, « Enseignant absent » : l’activité et les codes de BRIDGE restent, ceux des autres sont effacés " + JSON.stringify(await vue()));
        ok(/PODEANU/.test(m) && !/BRIDGE/.test(m), "6 · la confirmation ne nomme que les élèves concernés — " + m);
        ok(/Sortie au cinéma/.test(await toast()), "6 · le message dit que l’activité est gardée : " + await toast());
        const cases = await p.evaluate((B, P, d) => { const c = n => S.classeEleves.findIndex(e => e.nom === n), t = n => !!document.querySelector(`td[data-cl="${c(n)}.0"][data-d="${d}"]`); return [t(B), t(P), document.querySelector(`table.cs [data-crn="${d}|0"]`).textContent, bilanSemaineClasse(semaines(S).find(w => w.jours.includes(d)))[c(B)].par.B]; }, B, P, MAR);
        ok(cases[0] && !cases[1] && /abs/.test(cases[2]) && cases[3] === 1, "6 · fiche de classe : la case de BRIDGE reste ouverte et comptée, celle des autres est fermée " + JSON.stringify(cases));
        await pose(); await go("#fiche/" + MAR); await clic('input[data-pabs="0"]'); if (await boite()) await oui();
        ok(bon(await vue()), "6 · case « absent » de la fiche collective : pareil " + JSON.stringify(await vue()));
        const coll = await p.evaluate((B, P) => [B, P].map(n => document.querySelectorAll(`td[data-x^="${S.eleves.findIndex(e => e.nom === n)}.0.0."]`).length), B, P);
        ok(coll[0] === 4 && !coll[1], "6 · fiche collective : cases à cocher pour BRIDGE seulement " + JSON.stringify(coll));
        // clic droit sur une case de BRIDGE : son absence à l'activité se note
        await p.evaluate(B => document.querySelector(`td[data-x^="${S.eleves.findIndex(e => e.nom === B)}.0.0."]`).scrollIntoView({ block: "center" }), B);
        await p.click(`td[data-x^="${await p.evaluate(B => S.eleves.findIndex(e => e.nom === B), B)}.0.0."]`, { button: "right" }); await wait(400); if (await boite()) await oui();
        ok(await p.evaluate((B, d) => absCreneaux(S, d, S.eleves.findIndex(e => e.nom === B)).includes(0), B, MAR), "6 · absent à l’activité, par clic droit");
        // rouverte : l'activité ; enregistrée telle quelle, rien ne bouge
        await fiche(0); await ouvrir(MAR, 0); ok(/enseignant absent/i.test(await p.evaluate(() => (document.querySelector("#crn-autres") || {}).textContent || "")), "6 · rouverte : la fenêtre dit que les autres n’ont pas cours");
        await oui(); const v = await vue(); ok(v.act && v.prof, "6 · enregistrée telle quelle : rien ne change");
      },
      /* 7. « Cours notés » du bilan pour la famille */
      async 7() {
        await codes(0, MAR); await codes(0, VEN); await p.evaluate(d => { const i = S.individuels[0]; i.saisies[d + ".0"].r = "Bavarde"; commit(); }, VEN);
        const lu = () => p.evaluate(() => { const i = S.individuels[0], c = cyclesIndiv(i).find(x => x.fin === "2026-11-20"), d = document.createElement("div"); d.innerHTML = bilanFamilleHTML(i, c); return { n: Number(d.querySelector(".bf-ident tr:last-child td:last-child").textContent), serie: (serieIndiv(i).find(x => x.c.fin === c.fin) || {}).n, st: statsIndiv(i, c)[0][1], rem: [...d.querySelectorAll(".bf-rem li")].map(x => x.textContent), mail: bilanCourriel(i, c, false) }; });
        const a = await lu(); ok(a.n === a.st && a.n === a.serie && a.rem.length === 1, "7 · avant : comptes égaux " + JSON.stringify([a.n, a.serie, a.st]));
        await p.evaluate(d => { S.joursSansCours.push({ label: "Pont", date: d }); commit(); }, VEN); const z = await lu();
        ok(z.n === z.st && z.n === z.serie && z.n < a.n, "7 · vendredi devenu « sans cours » : « Cours notés » = le détail " + JSON.stringify([z.n, z.serie, z.st]));
        ok(!z.rem.length && !/Vendredi/.test(z.mail), "7 · pas de ligne « Vendredi 20/11,  : » (bilan et courriel) " + JSON.stringify(z.rem));
      },
      /* 9. remarque « au dos » d'un élève en activité */
      async 9() {
        await p.evaluate((B, d) => { jour(S, d, true).act = { 0: { mat: "Formation", prof: "M. ROUGET", noms: [B] } }; const c = n => S.classeEleves.findIndex(e => e.nom === n); S.jours[d].clr[`${c(B)}.0`] = "A bien participé"; S.jours[d].clr[`${c("PODEANU Mihaela")}.0`] = "Bavarde"; commit(); }, B, MAR);
        await go("#classesem/" + semCl); const l = await p.evaluate(() => [...document.querySelectorAll(".cl-rems li")].map(x => x.innerText.replace(/\s+/g, " ")));
        ok(l.length === 2 && l.some(x => /BRIDGE.*Formation \(M. ROUGET\)/.test(x)) && l.some(x => /PODEANU/.test(x) && !/Formation/.test(x)), "9 · la remarque dit l’activité de l’élève, pas le cours des autres " + JSON.stringify(l));
      },
      /* 10. salle d'une activité de toute la classe */
      async 10() {
        await p.evaluate(d => { const w = semaineDuJour(semaines(S), d), c = edtPour(S, d)[w.type][1][0]; c.salle = "104"; commit(); }, MAR);
        const s = () => p.evaluate(d => creneau(S, semaines(S), d, 0).salle, MAR); ok(await s() === "104", "10 · salle du cours");
        await fiche(0); await ouvrir(MAR, 0); await etat("act"); await p.type("#crn-act", "Sortie au cinéma"); await clic('#boite input[name="crn-pour"][value="classe"]'); await oui();
        ok(await s() === "", "10 · activité de toute la classe : plus la salle du cours " + JSON.stringify(await s()));
        await p.evaluate(d => { S.jours[d].salle[0] = "Gymnase"; commit(); }, MAR); ok(await s() === "Gymnase", "10 · une salle tapée pour ce jour est gardée");
        await p.evaluate(d => { delete S.jours[d].salle[0]; S.jours[d].mat[0] = S.matieres[1].nom; commit(); }, MAR); ok(await s() === "104", "10 · cours remplacé par une autre matière : la salle reste");
      },
      /* 11. deux textes faux */
      async 11() {
        await codes(0, MAR); await codes(1, MAR); await go("#indivtous"); await clic('[data-parobj="1"]'); const t = await p.evaluate(() => document.querySelector(".indiv-parallele").textContent.replace(/[\s\u202f]+/g, " "));
        ok(/tous objectifs réunis sur la ligne/.test(t) && !/, ,/.test(t), "11 · « Par objectif » : plus de double virgule");
        await clic('[data-parobj="0"]'); ok(!/, ,/.test(await p.evaluate(() => document.querySelector(".indiv-parallele").textContent.replace(/[\s\u202f]+/g, " "))), "11 · « Ensemble » non plus"); await clic('[data-parobj="1"]');
        await p.evaluate(d => { S.absencesProf.push({ prof: creneau(S, semaines(S), d, 1).prof, du: "2026-11-16", au: "2026-11-20", remplacant: "" }); commit(); }, JEU);
        await fiche(0); await ouvrir(JEU, 1); await etat("normal"); await oui();
        ok(!/cours normal/.test(await toast()) && /absen/.test(await toast()) && /16\/11/.test(await toast()), "11 · « Cours normal » pendant une absence longue : le message dit pourquoi le cours reste annulé — " + await toast());
      },
    };
    for (const k of Object.keys(T)) if (!choix.length || choix.includes(Number(k))) { await base(); try { await T[k](); } catch (e) { ok(false, `${k} · interrompu : ${e.message.split("\n")[0]}`); } }
    ok(!errs.length, "aucune erreur JS " + JSON.stringify(errs));
  } finally { await b.close(); fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5 }); }
})().catch(e => { console.error("ERREUR", e); process.exit(1); });
