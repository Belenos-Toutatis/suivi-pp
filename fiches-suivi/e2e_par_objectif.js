// « Tous les suivis » : détail par objectif sous chaque élève (v1.99.0) ; bascule Ensemble / Par objectif gardée ; impression ; 1024 px ; thème sombre.
const puppeteer = require("/usr/local/lib/node_modules/puppeteer"); const fs = require("fs"); const DIR = __dirname;
const ok = (c, m) => console.log((c ? "OK   " : "ÉCHEC") + " " + m);
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => { const prof = fs.mkdtempSync(DIR + "/sorties/chrome-tmp-");
  const b = await puppeteer.launch({ executablePath: "/opt/google/chrome/chrome", headless: true, userDataDir: prof, args: ["--no-sandbox"] });
  const p = await b.newPage(); await require("./boites")(p, {}); await p.setViewport({ width: 1366, height: 900 });
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("file://" + DIR + "/app/Fiche de suivi collective.html"); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.evaluate(() => doDemo()); await wait(200);
  await p.evaluate(() => { location.hash = "#indivtous"; }); await wait(400);
  const info = () => p.evaluate(() => { const t = document.querySelector("table.evol.par"); return {
    el: t.querySelectorAll("tbody tr:not(.obj)").length, obj: t.querySelectorAll("tbody tr.obj").length,
    attendu: S.individuels.reduce((a, i) => a + i.objectifs.length, 0), on: (document.querySelector("[data-parobj].on") || {}).textContent }; });
  let i = await info();
  ok(i.on === "Par objectif", "par défaut : « Par objectif »");
  ok(i.el === 3 && i.obj === i.attendu, `une ligne par élève et une par objectif (${i.el} élèves, ${i.obj} objectifs sur ${i.attendu})`);
  // les valeurs d'un objectif sont celles de la fiche
  const cmp = await p.evaluate(() => { const ind = S.individuels[0], serie = serieIndiv(ind), d = donneesParallele();
    const ligne = document.querySelectorAll("table.evol.par tbody tr.obj")[0], cells = [...ligne.querySelectorAll("td")].slice(0, d.cols.length);
    return d.cols.map((c, k) => { const f = d.suivis[0].par.get(c.wi); const att = f ? (f.v[0] === null ? "·" : pctTxt(f.v[0])) : "—";
      const lu = (cells[k].querySelector(".pn") || cells[k]).textContent.replace(/\u202f/g, " ").trim(); return [att.replace(/\u202f/g, " "), lu]; }); });
  ok(cmp.length > 0 && cmp.every(([a, l]) => a === l), "objectif ① du premier élève : mêmes pourcentages que ses fiches " + JSON.stringify(cmp.slice(-3)));
  ok(await p.evaluate(() => /① Je commence le travail/.test(document.querySelector("table.evol.par tbody tr.obj th").textContent)), "la ligne porte le numéro et le texte de l'objectif");
  ok(await p.evaluate(() => [...document.querySelectorAll("table.evol.par tr.obj td.tend")].some(t => /[↑↗↓↘=]/.test(t.textContent))), "tendance par objectif affichée");
  ok(await p.evaluate(() => !!document.querySelector("table.evol.par tr.obj .obj-etat")), "état d'un objectif (atteint / à surveiller) affiché");
  ok(await p.evaluate(() => { const a = document.querySelector("table.evol.par tr.obj td a"); return a && /^#indiv\/[^:]+:\d{4}-\d\d-\d\d$/.test(a.getAttribute("href")); }), "une pastille d'objectif ouvre la fiche");
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= 1366), "pas de défilement de la page à 1366 px");
  await p.screenshot({ path: DIR + "/sorties/par-objectif.png", fullPage: true });
  // bascule Ensemble
  await p.click('[data-parobj="0"]'); await wait(300);
  i = await info();
  ok(i.obj === 0 && i.el === 3 && i.on === "Ensemble", "« Ensemble » : une ligne par élève, sans détail");
  await p.reload(); await wait(500); await p.evaluate(() => { location.hash = "#indivtous"; }); await wait(300);
  i = await info();
  ok(i.on === "Ensemble" && i.obj === 0, "choix gardé après rechargement");
  await p.click('[data-parobj="1"]'); await wait(300);
  // impression : détail compris
  const imp = await p.evaluate(() => { const h = pagesParallele().pages[0]; const t = document.createElement("div"); t.innerHTML = h; return { obj: t.querySelectorAll("tr.obj").length, a: t.querySelectorAll("a").length, seg: t.querySelectorAll("[data-parobj]").length }; });
  ok(imp.obj === i.attendu && imp.a === 0 && imp.seg === 0, "impression : lignes des objectifs, sans liens ni bascule " + JSON.stringify(imp));
  // 1024 px et thème sombre
  await p.setViewport({ width: 1024, height: 768 }); await wait(300);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= 1024), "pas de défilement de la page à 1024 px");
  ok(await p.evaluate(() => { const s = document.querySelector(".indiv-parallele .seg").getBoundingClientRect(), c = document.querySelector(".indiv-parallele").getBoundingClientRect(); return s.right <= c.right + 1; }), "la bascule tient dans la carte à 1024 px");
  await p.evaluate(() => { document.documentElement.dataset.theme = "sombre"; }); await wait(200);
  const contraste = await p.evaluate(() => { const lum = c => { const m = c.match(/\d+(\.\d+)?/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * m[0] + .7152 * m[1] + .0722 * m[2]; };
    const fond = el => { while (el) { const b = getComputedStyle(el).backgroundColor; if (!/rgba\(.*, 0\)$/.test(b) && b !== "transparent") return b; el = el.parentElement; } return "rgb(255,255,255)"; };
    return [...document.querySelectorAll("table.evol.par tr.obj th.l, .obj-etat")].map(e => { const a = lum(getComputedStyle(e).color), f = lum(fond(e)); return (Math.max(a, f) + .05) / (Math.min(a, f) + .05); }); });
  ok(contraste.length && Math.min(...contraste) >= 4.5, "thème sombre : objectifs et états lisibles (contraste min " + Math.min(...contraste).toFixed(2) + ")");
  await p.screenshot({ path: DIR + "/sorties/par-objectif-sombre.png" });
  console.log(errs.length ? "ERREURS JS : " + errs.join(" | ") : "aucune erreur JS");
  await b.close(); fs.rmSync(prof, { recursive: true, force: true });
})();
