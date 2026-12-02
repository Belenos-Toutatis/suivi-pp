// Cours annulé sans que l'enseignant soit absent (v1.97.0, demandé le 2026-12-03) : choix « Cours annulé » de la fenêtre d'un
// créneau ; pas de cours sur toutes les fiches (comme un enseignant absent), mais dit « cours annulé », jamais « enseignant absent ».
// Rangé dans jours[d].profAbs[p] = "annule" (true = enseignant absent).
const puppeteer = require("/usr/local/lib/node_modules/puppeteer"); const fs = require("fs"); const DIR = __dirname;
const ok = (c, m) => console.log((c ? "OK   " : "ÉCHEC") + " " + m);
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => { const prof = fs.mkdtempSync(DIR + "/sorties/chrome-tmp-");
  const b = await puppeteer.launch({ executablePath: "/opt/google/chrome/chrome", headless: true, userDataDir: prof, args: ["--no-sandbox"] });
  const p = await b.newPage(); await p.setViewport({ width: 1024, height: 768 }); const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("file://" + DIR + "/app/Fiche de suivi collective.html"); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.evaluate(() => { aujourdhui = () => "2026-12-03"; doDemo(); }); await wait(300);
  const go = async h => { await p.evaluate(h => { location.hash = h; }, h); await wait(400); };

  // 1. démonstration : la musique du jeudi 26/11 est annulée, l'enseignant n'est pas absent
  const dm = await p.evaluate(() => { const d = "2026-11-26", sems = semaines(S), q = creneauxDu(S, d).find(x => creneau(S, sems, d, x).mat === "Éd. Musicale");
    const cr = creneau(S, sems, d, q), ind = S.individuels[0]; return { q, v: S.jours[d].profAbs[q], absent: cr.absent, annule: cr.annule, actif: coursIndivActif(ind, d, q), wi: sems.findIndex(w => w.jours.includes(d)) }; });
  ok(dm.q !== undefined && dm.v === "annule" && dm.absent && dm.annule, `démonstration : musique du jeudi 26/11 annulée (profAbs = « annule ») ${JSON.stringify(dm)}`);
  ok(dm.actif === false, "un cours annulé ne compte pas (rien à noter, ni réussite ni retenue)");
  // 2. fiche de classe, fiche collective, fiche individuelle : « annulé », jamais « absent »
  await go("#classesem/" + dm.wi);
  const cs = await p.evaluate(q => { const td = document.querySelector(`td.cs-mat[data-crn="2026-11-26|${q}"]`); return td ? [td.textContent.trim(), td.getAttribute("data-tip") || td.title] : null; }, dm.q);
  ok(cs && cs[0] === "annulé" && /cours annulé/.test(cs[1]) && !/enseignant absent\n/.test(cs[1]), `fiche de classe : « annulé » ${JSON.stringify(cs)}`);
  await go("#fiche/2026-11-26");
  const fc = await p.evaluate(q => { const th = document.querySelector("th.prof.absent"); const lab = document.querySelector(`input[data-pabs="${q}"]`); return [th ? th.textContent : "", lab ? lab.closest("label").textContent.trim() : ""]; }, dm.q);
  ok(/^ANNULÉ – /.test(fc[0]) && fc[1] === "annulé", `fiche collective : « ANNULÉ – … », case « annulé » ${JSON.stringify(fc)}`);
  const c26 = await p.evaluate(() => { const ind = S.individuels[0]; return cyclesIndiv(ind).find(c => c.jours.includes("2026-11-26")).fin; });
  await go(`#indiv/demo-bridge:${c26}`);
  const fi = await p.evaluate(q => { const td = document.querySelector(`#grille-indiv td[data-crn="2026-11-26|${q}"]`); return td ? td.textContent.replace(/[\u202f\u00a0]/g, " ").trim() : null; }, dm.q);
  ok(fi === "Éd. Musicale : cours annulé", `fiche individuelle : « ${fi} »`);

  // 3. la fenêtre d'un créneau : « Cours annulé » efface ce qui était noté (après confirmation) et ne marque pas l'enseignant absent
  const D = "2026-11-17", P = 0;
  const avant = await p.evaluate((D, P) => S.individuels.filter(i => i.saisies[`${D}.${P}`]).length + Object.keys((S.jours[D] || {}).x || {}).filter(k => Number(k.split(".")[2]) === P).length, D, P);
  await go("#classesem/" + await p.evaluate(D => semaines(S).findIndex(w => w.jours.includes(D)), D));
  await p.click(`td[data-crn="${D}|${P}"]`); await wait(300);
  ok(await p.evaluate(() => { const r = document.querySelector('#boite input[value="annule"]'); return !!r && /Cours annulé/.test(r.closest("label").textContent) && /l’enseignant est là/.test(r.closest("label").textContent); }), "fenêtre du créneau : choix « Cours annulé » (l’enseignant est là)");
  await p.click('#boite input[value="annule"]'); await p.click('#boite [data-r="oui"]'); await wait(400);
  const conf = await p.evaluate(() => { const d = document.querySelector("#boite[open]"); return d ? d.textContent : ""; });
  ok(avant === 0 || (/Cours annulé/.test(conf) && /Effacer et annuler le cours/.test(conf) && !/marquer l’enseignant absent/.test(conf)), `saisies déjà faites (${avant}) : confirmation « Cours annulé », sans « enseignant absent »`);
  if (avant) { await p.click('#boite [data-r="oui"]'); await wait(400); }
  const apres = await p.evaluate((D, P) => ({ v: S.jours[D].profAbs[P], n: S.individuels.filter(i => i.saisies[`${D}.${P}`]).length, cr: creneau(S, semaines(S), D, P) }), D, P);
  ok(apres.v === "annule" && apres.cr.absent && apres.cr.annule && apres.n === 0, `rangé : profAbs = « annule », les codes du créneau effacés ${JSON.stringify({ v: apres.v, n: apres.n })}`);
  // rouvrir : « Cours annulé » coché ; Ctrl+Z ; revenir au cours normal
  await p.click(`td[data-crn="${D}|${P}"]`); await wait(300);
  ok(await p.evaluate(() => document.querySelector('#boite input[value="annule"]').checked), "rouverte : « Cours annulé » coché");
  await p.click('#boite input[value="normal"]'); await p.click('#boite [data-r="oui"]'); await wait(400);
  ok(await p.evaluate((D, P) => !(P in S.jours[D].profAbs) && !creneau(S, semaines(S), D, P).absent, D, P), "« Cours normal » : le cours revient");
  await p.keyboard.down("Control"); await p.keyboard.press("z"); await p.keyboard.up("Control"); await wait(400);
  ok(await p.evaluate((D, P) => S.jours[D].profAbs[P] === "annule", D, P), "Ctrl+Z : le cours est de nouveau annulé");
  // 4. « Enseignant absent » reste distinct
  await p.click(`td[data-crn="${D}|${P}"]`); await wait(300); await p.click('#boite input[value="absent"]'); await p.click('#boite [data-r="oui"]'); await wait(400);
  ok(await p.evaluate((D, P) => S.jours[D].profAbs[P] === true && !creneau(S, semaines(S), D, P).annule, D, P), "« Enseignant absent » : profAbs = true, pas « annulé »");
  // 5. normalisation : « annule » gardé, toute autre valeur vraie = enseignant absent
  ok(await p.evaluate(() => { const n = normalizeState({ jours: { "2026-11-26": { profAbs: { 1: "annule", 2: "oui", 3: 1, 4: 0 } } } }).jours["2026-11-26"].profAbs; return n[1] === "annule" && n[2] === true && n[3] === true && !(4 in n); }), "normalisation : « annule » gardé, autre valeur vraie = enseignant absent");
  await p.screenshot({ path: DIR + "/sorties/cours-annule.png" });
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= 1024), "pas de défilement horizontal à 1024 px");
  console.log(errs.length ? "ERREURS JS : " + errs.join(" | ") : "aucune erreur JS");
  await b.close(); fs.rmSync(prof, { recursive: true, force: true });
})();
