// Audit du 2026-12-23, lot « suivis », côté Suivi PP (les autres défauts : fiches-suivi/e2e_audit8.js).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'suivi pp.html'), 'utf8');
/* Défaut 8 — un `title` sur le cadre des fiches devient une bulle dessinée par l'app ; la souris passe alors DANS le cadre, dont les
   mouvements ne remontent pas à la page : la bulle « Fiches de suivi » restait affichée par-dessus la fiche. */
const cadreSansBulle = src => {
  const f = src.match(/const f = document\.createElement\('iframe'\);\s*f\.id = 'suivis-frame';[\s\S]*?el\.appendChild\(f\);/);
  return !!f && !/\.title\s*=|'title'/.test(f[0]) && /f\.setAttribute\('aria-label', 'Fiches de suivi'\)/.test(f[0]);
};
test('défaut 8 — le cadre des fiches de suivi a un nom accessible, sans bulle', () => {
  assert.ok(cadreSansBulle(SRC));
  // méta-test : l'ancienne écriture est bien vue
  assert.ok(!cadreSansBulle(SRC.replace("f.setAttribute('aria-label', 'Fiches de suivi')", "f.title = 'Fiches de suivi'")));
});
