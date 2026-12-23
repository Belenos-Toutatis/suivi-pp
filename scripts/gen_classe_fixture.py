#!/usr/bin/env python3
"""Fabrique test/fixtures/bulletin-classe-invente.pdf : un faux « Bulletin de classe » de Mon Bureau Numérique, à la mise en
page relevée le 2026-12-23 (positions en mm, tailles en pt). Noms INVENTÉS — dépôt public.

Ce qu'il exerce : les professeurs en 8 pt comme la matière (seul l'écart les sépare), un nom sur deux lignes, un groupe qui
n'est pas la classe, une remarque plus longue que sa case, une matière sans remarque, les « Pôle… » et « Autres matières »,
la moyenne à ignorer, une remarque qui continue en haut de la page 2, un groupe au nom technique."""
OUT = 'test/fixtures/bulletin-classe-invente.pdf'
MM, W, H = 72 / 25.4, 595.28, 841.89
esc = lambda t: t.encode('cp1252').replace(b'\\', b'\\\\').replace(b'(', b'\\(').replace(b')', b'\\)')
P1 = [(8.5, 12, 'Académie : INVENTÉE', 10), (79.7, 50, 'Année scolaire : 2026 – 2027', 8), (57.8, 59, 'Bulletin de classe - Premier semestre', 12),
      (78.7, 67, 'Professeur principal : M. ALPHA', 8), (85, 71, 'Classe de 5C (24 élèves)', 8),
      (60.2, 84.3, 'Moy.', 8), (98.5, 84.3, 'Acquisitions, progrès et difficultés éventuelles', 8),
      (9.2, 89.5, 'Pôle littéraire', 8), (62.9, 89.5, '13,7', 8),
      (9.2, 94.6, 'FRANÇAIS', 8), (62.9, 94.6, '13,1', 8), (9.2, 98, 'Mme ROSE (5C)', 8),
      (9.2, 103.2, 'ANGLAIS', 8), (62.9, 103.2, '14,3', 8), (70.9, 103.2, 'Les cahiers sont tenus. Les élèves lisent', 7),
      (9.2, 106.2, 'M. CEDRE (5C)', 8), (70.9, 106.2, 'volontiers à voix haute, malgré', 7), (70.9, 109.2, 'des retards.', 7),
      (9.2, 114.2, 'ALLEMAND BILINGUE', 8), (62.9, 114.2, '17,3', 8), (70.9, 114.2, 'Des dialogues vivants. Ils récite bien.', 7),
      (9.2, 117.2, 'Mme IF, Mme', 8), (9.2, 120.6, 'SAULE (5BC-BIL-LCE)', 8),
      (9.2, 125.8, 'Autres matières', 8),
      (9.2, 275, 'ARTS PLASTIQUES', 8), (70.9, 275, 'Un travail soigné,', 7), (9.2, 278, 'Mme PIN (5C)', 8),
      (8.5, 289.2, 'Bulletin de classe - 5C - Premier semestre', 8), (187, 292, 'Page 1 sur 2', 8)]
P2 = [(60.2, 21.9, 'Moy.', 8), (98.5, 21.9, 'Acquisitions, progrès et difficultés éventuelles', 8), (70.9, 27, 'dans la bonne humeur.', 7),
      (9.2, 35.2, 'ENS.RELIG.CATHOLIQUE', 8), (70.9, 35.2, 'Groupe bienveillant.', 7), (9.2, 38.9, 'Mme ORME', 8), (9.2, 42.3, '(10463~groupeoption', 8), (9.2, 45.7, 'c_2026_5c-catho)', 8),
      (9.2, 50.5, 'VIE DE CLASSE', 8), (9.2, 53.9, 'M. ALPHA (5C)', 8), (9.2, 60, 'Autres (services non', 8), (9.2, 63.4, 'rattachés)', 8),
      (8.5, 289.2, 'Bulletin de classe - 5C - Premier semestre', 8)]
objs = [b'<< /Type /Catalog /Pages 2 0 R >>', b'', b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>']
kids = []
for pg in (P1, P2):
    data = b'\n'.join(b'BT /F1 %.1f Tf %.2f %.2f Td (' % (s, x * MM, H - y * MM) + esc(t) + b') Tj ET' for x, y, t, s in pg)
    objs.append(b'<< /Length %d >>\nstream\n' % len(data) + data + b'\nendstream')
    objs.append(b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 %.2f %.2f] /Resources << /Font << /F1 3 0 R >> >> /Contents %d 0 R >>' % (W, H, len(objs)))
    kids.append(len(objs))
objs[1] = b'<< /Type /Pages /Kids [%s] /Count %d >>' % (b' '.join(b'%d 0 R' % k for k in kids), len(kids))
out, offs = bytearray(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'), []
for i, b in enumerate(objs, 1):
    offs.append(len(out)); out += b'%d 0 obj\n' % i + b + b'\nendobj\n'
x = len(out)
out += b'xref\n0 %d\n0000000000 65535 f \n' % (len(objs) + 1) + b''.join(b'%010d 00000 n \n' % o for o in offs)
out += b'trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n' % (len(objs) + 1, x)
open(OUT, 'wb').write(bytes(out)); print(OUT)
