// Ordre des cartes des suivis individuels (v1.98.0) : « Trier A → Z » et glisser une carte à sa place ; Ctrl+Z ; un clic ouvre toujours le suivi.
const puppeteer = require("/usr/local/lib/node_modules/puppeteer"); const fs = require("fs"); const DIR = __dirname;
const ok = (c, m) => console.log((c ? "OK   " : "ÉCHEC") + " " + m);
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => { const prof = fs.mkdtempSync(DIR + "/sorties/chrome-tmp-");
  const b = await puppeteer.launch({ executablePath: "/opt/google/chrome/chrome", headless: true, userDataDir: prof, args: ["--no-sandbox"] });
  const p = await b.newPage(); await require("./boites")(p, {}); await p.setViewport({ width: 1280, height: 900 });
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("file://" + DIR + "/app/Fiche de suivi collective.html"); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.evaluate(() => doDemo()); await wait(200);
  await p.evaluate(() => { location.hash = "#indiv"; }); await wait(300);
  const noms = () => p.evaluate(() => S.individuels.map(i => i.nom));
  const cartes = () => p.evaluate(() => [...document.querySelectorAll(".ind-grille [data-indcarte]")].map(c => c.querySelector(".ic-haut b").textContent));
  const n0 = await noms();
  ok(n0.length >= 3, "démo : au moins trois suivis (" + n0.length + ")");
  ok(JSON.stringify(await cartes()) === JSON.stringify(n0), "les cartes suivent l’ordre des suivis");
  ok(await p.$("[data-act='ind-trier']") !== null, "bouton « Trier A → Z » présent");
  ok(await p.evaluate(() => !!document.querySelector(".ind-ordre-aide")), "aide « Glissez une carte… » affichée");
  // on part d'un ordre non alphabétique
  await p.evaluate(() => { S.individuels.reverse(); commit(); }); await wait(200);
  const inverse = await noms();
  const alpha = [...inverse].sort((a, c) => a.localeCompare(c, "fr", { sensitivity: "base" }));
  ok(JSON.stringify(inverse) !== JSON.stringify(alpha), "ordre de départ non alphabétique");
  await p.click("[data-act='ind-trier']"); await wait(300);
  ok(JSON.stringify(await noms()) === JSON.stringify(alpha), "Trier A → Z : suivis rangés par nom " + JSON.stringify(await noms()));
  ok(JSON.stringify(await cartes()) === JSON.stringify(alpha), "Trier A → Z : cartes réaffichées dans cet ordre");
  ok(await p.evaluate(() => location.hash === "#indiv"), "on reste sur la liste");
  await p.keyboard.down("Control"); await p.keyboard.press("z"); await p.keyboard.up("Control"); await wait(300);
  ok(JSON.stringify(await noms()) === JSON.stringify(inverse), "Ctrl+Z : ordre précédent rendu");
  await p.keyboard.down("Control"); await p.keyboard.press("y"); await p.keyboard.up("Control"); await wait(300);
  ok(JSON.stringify(await noms()) === JSON.stringify(alpha), "Ctrl+Y : tri refait");
  const rev = await p.evaluate(() => revision);
  await p.click("[data-act='ind-trier']"); await wait(300);
  ok(await p.evaluate(r => revision === r, rev), "déjà trié : rien n'est enregistré (pas de cran d'annulation vide)");
  ok(await p.evaluate(() => /déjà dans l’ordre/.test(document.body.innerText)), "déjà trié : message");
  // glisser la dernière carte avant la première
  const box = async k => { const el = (await p.$$(".ind-grille [data-indcarte]"))[k]; return el.boundingBox(); };
  const N = alpha.length;
  let a = await box(N - 1), c = await box(0);
  await p.mouse.move(a.x + a.width / 2, a.y + 40); await p.mouse.down();
  await p.mouse.move(c.x + c.width * 0.3, c.y + 40, { steps: 15 }); await wait(100);
  ok(await p.evaluate(() => !!document.querySelector(".ind-carte.depot-avant") && !!document.querySelector(".ind-carte.glisse")), "pendant le glisser : carte estompée, trait de dépôt à gauche de la cible");
  const suit = async (x, y) => p.evaluate((x, y) => { const f = document.querySelectorAll(".carte-fantome"); if (f.length !== 1) return "fantômes : " + f.length;
    const r = f[0].getBoundingClientRect(); return r.left < x && x < r.right && r.top < y && y < r.bottom && getComputedStyle(f[0]).pointerEvents === "none" ? "" : "hors du curseur"; }, x, y);
  ok(await suit(c.x + c.width * 0.3, c.y + 40) === "", "pendant le glisser : une copie de la carte est sous le curseur (v1.99.1)");
  await p.mouse.move(c.x + c.width * 0.35, c.y + 120, { steps: 5 }); await wait(50);
  ok(await suit(c.x + c.width * 0.35, c.y + 120) === "", "elle suit le curseur quand il bouge");
  ok(await p.evaluate(() => !!document.querySelector(".ind-carte.depot-avant")), "la copie ne cache pas la carte visée (trait de dépôt toujours là)");
  await p.screenshot({ path: DIR + "/sorties/ordre-indiv-glisser.png" });
  await p.mouse.up(); await wait(400);
  ok(await p.evaluate(() => !document.querySelector(".carte-fantome")), "copie retirée au lâcher");
  const attendu = [alpha[N - 1], ...alpha.slice(0, N - 1)];
  ok(JSON.stringify(await noms()) === JSON.stringify(attendu), "glisser la dernière carte sur la moitié gauche de la première : elle passe en tête " + JSON.stringify(await noms()));
  ok(await p.evaluate(() => location.hash === "#indiv"), "le glisser n'ouvre pas le suivi");
  ok(await p.evaluate(() => !document.querySelector(".ind-carte.glisse, .ind-carte.depot-avant, .ind-carte.depot-apres")), "marques de glisser retirées");
  // glisser la première après la deuxième (moitié droite)
  a = await box(0); c = await box(1);
  await p.mouse.move(a.x + a.width / 2, a.y + 40); await p.mouse.down();
  await p.mouse.move(c.x + c.width * 0.8, c.y + 40, { steps: 15 }); await p.mouse.up(); await wait(400);
  const attendu2 = [attendu[1], attendu[0], ...attendu.slice(2)];
  ok(JSON.stringify(await noms()) === JSON.stringify(attendu2), "glisser sur la moitié droite : la carte se pose après la cible");
  await p.keyboard.down("Control"); await p.keyboard.press("z"); await p.keyboard.up("Control"); await wait(300);
  ok(JSON.stringify(await noms()) === JSON.stringify(attendu), "Ctrl+Z défait le dernier glisser");
  // un petit mouvement (< 8 px) reste un clic : le suivi s'ouvre
  const rev2 = await p.evaluate(() => revision);
  a = await box(0);
  await p.mouse.move(a.x + a.width / 2, a.y + 40); await p.mouse.down(); await p.mouse.move(a.x + a.width / 2 + 3, a.y + 42); await p.mouse.up(); await wait(400);
  ok(await p.evaluate(() => location.hash.startsWith("#indiv/")), "petit mouvement = clic : le suivi s'ouvre (" + await p.evaluate(() => location.hash) + ")");
  ok(await p.evaluate(r => revision === r, rev2), "clic : l'ordre n'est pas touché");
  // persistance
  await p.evaluate(() => { persistMaintenant(); }); await p.reload(); await wait(400);
  ok(JSON.stringify(await noms()) === JSON.stringify(attendu), "l'ordre est gardé après rechargement");
  // un seul suivi : ni bouton ni aide
  await p.evaluate(() => { S.individuels.splice(1); commit(); location.hash = "#indiv"; }); await wait(300);
  ok(await p.evaluate(() => !document.querySelector("[data-act='ind-trier'], .ind-ordre-aide")), "un seul suivi : ni bouton de tri ni aide");
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= 1280), "pas de défilement horizontal");
  console.log(errs.length ? "ERREURS JS : " + errs.join(" | ") : "aucune erreur JS");
  await b.close(); fs.rmSync(prof, { recursive: true, force: true });
})();
