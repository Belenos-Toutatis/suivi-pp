#!/usr/bin/env python3
"""Fabrique test/fixtures/recap-mbn-photos-invente.pdf : un faux récapitulatif vie scolaire AVEC
photos (v1.100.0). Les « photos » sont des aplats de couleur, les noms sont INVENTÉS — dépôt
public. Un logo commun à toutes les pages et une silhouette commune à deux élèves : ni l'un ni
l'autre n'est une photo. À part de gen_recap_fixture.py, dont la fixture ne bouge pas."""
import io
from PIL import Image
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

MM, H = 72 / 25.4, 297
OUT = 'test/fixtures/recap-mbn-photos-invente.pdf'
c = canvas.Canvas(OUT, pagesize=A4, invariant=1)

def aplat(rgb, w=60, h=75):
    b = io.BytesIO(); Image.new('RGB', (w, h), rgb).save(b, 'JPEG', quality=85); b.seek(0)
    return ImageReader(b)

def t(x, y, txt, size=7):
    c.setFont('Helvetica', size); c.drawString(x * MM, (H - y) * MM, txt)

def image(im, x, y, w, h): c.drawImage(im, x * MM, (H - y - h) * MM, w * MM, h * MM)

LOGO, SILHOUETTE = aplat((20, 60, 160), 64, 64), aplat((190, 190, 190))
ELEVES = [  # nom, naissance, groupes, demi-pension, sortie, photo
    ('Noé MARTIN', '14/03/2013', '5E-GP2, 5E-LATIN', "DEMI-PENSIONNAIRE DANS L'ETABLISSEMENT", 'D2', (200, 40, 40)),
    ('Jean-Marc DE LA TOUR', '30/06/2013', '5E-GP1', 'EXTERNE LIBRE', 'D1', (40, 160, 60)),
    ('Léa DUPONT', '02/11/2013', '5E-GP1', 'EXTERNE LIBRE', 'D1', None),
    ('Hugo PETIT', '20/12/2012', '5E-GP2', 'EXTERNE LIBRE', 'D1', None),
    ('Zoé MARTIN-ROUX', '01/01/2013', '5E-GP2', 'EXTERNE LIBRE', 'D3', (230, 180, 30)),
]
for i, (nom, nais, groupes, regime, sortie, rgb) in enumerate(ELEVES):
    image(LOGO, 185, 6, 15, 15)
    image(aplat(rgb) if rgb else SILHOUETTE, 6, 5, 18, 22.5)
    t(33, 12, nom, 12); t(33, 17, f'12 ans - {nais}')
    t(7, 31, 'Classe'); t(33, 31, '5E'); t(7, 36, 'Groupes'); t(33, 36, groupes)
    t(7, 40, 'Régime de'); t(33, 40, regime); t(7, 43, '½ pension')
    t(7, 47, 'Régime de'); t(33, 47, sortie); t(7, 50, 'sortie')
    t(6, 64, 'Évènements du 1 sept. 2025 au 9 oct. 2025', 12)
    t(6, 100, 'Observations', 8)
    for x, s in zip((6, 34, 92, 149), ('Date', 'Motif', 'Type', 'Demandeur')): t(x, 105, s)
    for x, s in zip((6, 34, 92, 149), (f'{i + 1} oct. 2025', 'Bavardage', 'Négatif', 'BETA Claire')): t(x, 110, s)
    t(187, 292, f'Page {i + 1} sur 5', 8); c.showPage()
c.save(); print(OUT)
