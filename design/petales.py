"""Les pétales de Nacre : le logo et toutes les images de l'app, dessinés en vecteur puis exportés en WebP.
Usage : python petales.py [dossier de sortie]. Demande Chrome (via playwright-core) et Pillow."""
import json, math, os, subprocess, sys
ROSE, CORAIL, LILAS, ABRICOT = ('#ff7aa5', '#e9336f'), ('#ffa98a', '#ff6b4c'), ('#b7a2ff', '#7a5cec'), ('#ffd596', '#ffa84f')
PRUNE, PECHE, PALE = ('#f29ad4', '#c052c4'), ('#ffc2a0', '#ff8a5e'), ('#ffffff', '#ffffff')
PHASES = [ROSE, CORAIL, LILAS, ABRICOT]  # dans le sens des aiguilles : règles, folliculaire, ovulation, lutéale
N = [0]
def uid(): N[0] += 1; return f'n{N[0]}'
def goutte(R=84, D=104, v=.2):
    """Pétale : goutte pointée vers le cœur (0,0), tournée vers le haut. v : légère vrille des bords, qui rejoignent le rond sans cassure."""
    a = math.asin(min(.999, R / D)); t = math.sqrt(D * D - R * R); P = lambda ang, l: f'{l * math.sin(ang):.2f},{-l * math.cos(ang):.2f}'
    return f'M0,0C{P(-a - v, t * .42)} {P(-a, t * .6)} {P(-a, t)}A{R},{R} 0 1 1 {P(a, t)}C{P(a, t * .6)} {P(a - v, t * .42)} 0,0Z'
def couleur(c, R, D, u, op=1): return f'<linearGradient id="{u}" gradientUnits="userSpaceOnUse" x1="{R * .5}" y1="{-D - R}" x2="{-R * .2}" y2="0"><stop offset=".06" stop-color="{c[0]}" stop-opacity="{op}"/><stop offset=".94" stop-color="{c[1]}" stop-opacity="{op}"/></linearGradient>'
def bouquet(P, R=84, D=104, v=.2, ombre=.28, flou=9, boucle=False):
    """P : [(angle, échelle, couleurs, opacité)], du dessous vers le dessus. Chaque pétale jette une ombre douce sur le précédent."""
    d = goutte(R, D, v); u = uid(); o = '<defs>' + ''.join(couleur(c, R, D, f'{u}g{i}', op) for i, (_, _, c, op) in enumerate(P)) + f'<filter id="{u}s" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="{flou}"/></filter><clipPath id="{u}c"><path d="{d}"/></clipPath><clipPath id="{u}h"><rect x="-600" y="-600" width="600" height="1200"/></clipPath></defs>'
    F = lambda i: f'<g transform="rotate({P[i][0]}) scale({P[i][1]})"><path d="{d}" fill="url(#{u}g{i})"/></g>'
    def O(i, j):
        if not ombre or P[i][3] < 1: return ''
        return f'<g transform="rotate({P[j][0]}) scale({P[j][1]})" clip-path="url(#{u}c)"><g transform="rotate({P[i][0] - P[j][0]}) scale({P[i][1] / P[j][1]})"><path d="{d}" fill="#5a1038" opacity="{ombre}" filter="url(#{u}s)"/></g></g>'
    o += F(0)
    for i in range(1, len(P)): o += ''.join(O(i, j) for j in range(i) if abs((P[i][0] - P[j][0] + 180) % 360 - 180) < 100) + F(i)
    if boucle: o += f'<g transform="rotate({P[0][0]})"><g clip-path="url(#{u}h)"><g transform="rotate({-P[0][0]})">{O(0, len(P) - 1)}{F(0)}</g></g></g>'  # le premier repasse sur le dernier
    return o
def G(x, tx=0, ty=0, k=1, r=0): return f'<g transform="translate({tx},{ty}) scale({k}) rotate({r})">{x}</g>'
def fleur(cols=PHASES, ops=(1, 1, 1, 1), **k): return bouquet([(i * 90, 1, c, o) for i, (c, o) in enumerate(zip(cols, ops))], boucle=True, **k)
def pilule():
    u = uid(); w, r = 118, 78
    return (f'<defs><linearGradient id="{u}a" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#ff8fb2"/><stop offset="1" stop-color="#e9336f"/></linearGradient><linearGradient id="{u}b" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#cbbcff"/><stop offset="1" stop-color="#7a5cec"/></linearGradient><linearGradient id="{u}o" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#5a1038" stop-opacity=".3"/><stop offset="1" stop-color="#5a1038" stop-opacity="0"/></linearGradient></defs>'
            f'<path d="M0,{-r}H{w}A{r},{r} 0 0 1 {w},{r}H0Z" fill="url(#{u}b)"/><rect x="0" y="{-r}" width="26" height="{2 * r}" fill="url(#{u}o)"/><path d="M6,{-r}H{-w}A{r},{r} 0 0 0 {-w},{r}H6Z" fill="url(#{u}a)"/>')
# nom : (dessin, demi-largeur du cadre, centre x, centre y)
CLAIR = [('#ffe9ef', '#ffd9e4'), ('#fff1ec', '#ffe0d6'), ('#f5f1ff', '#e6deff'), ('#fff6e6', '#ffebcb')]
TRI = lambda n: G(fleur([c if i < n else p for i, (c, p) in enumerate(zip(PHASES, CLAIR))], ombre=.2), r=20)  # un pétale s'ouvre par trimestre
ART = {
    'fleur': (G(fleur(), r=20), 192, 0, 0),
    'petale': (G(bouquet([(0, 1, ROSE, 1)], R=78, D=132, v=0), -8, -142, 1.1, 180) + G(bouquet([(0, 1, CORAIL, 1)], R=78, D=132, v=0), 106, 0, .56, 180), 172, 22, -8),
    'eventail': (bouquet([(-72, 1, ABRICOT, 1), (72, 1, LILAS, 1), (-37, 1.08, CORAIL, 1), (37, 1.08, PRUNE, 1), (0, 1.16, ROSE, 1)], R=62, D=132, v=0), 196, 0, -98),
    'spirale': (bouquet([(i * 72, .62 * 1.135 ** i, c, 1) for i, c in enumerate((ABRICOT, CORAIL, ROSE, PRUNE, LILAS))], R=72, D=108, boucle=True), 172, -26, -6),
    'tri1': (TRI(1), 192, 0, 0), 'tri2': (TRI(2), 192, 0, 0), 'tri3': (TRI(3), 192, 0, 0),
    'pilule': (G(pilule(), r=-38), 192, 0, 0),
    'pale': (G(fleur([('#ffdfe8', '#ffc6d7'), ('#ffe6dc', '#ffcfbf'), ('#ece5ff', '#d6caff'), ('#fff0d6', '#ffdfae')], ombre=.14), r=20), 192, 0, 0),
}
def svg(nom, fond=None):
    a, m, cx, cy = ART[nom]; return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{cx - m} {cy - m} {2 * m} {2 * m}">' + (f'<rect x="{cx - m}" y="{cy - m}" width="{2 * m}" height="{2 * m}" fill="{fond}"/>' if fond else '') + a + '</svg>'
def rendre(noms, dossier, px=720):
    """SVG vers PNG transparent, avec Chrome."""
    os.makedirs(dossier, exist_ok=True); L = []
    for n in noms: p = os.path.abspath(f'{dossier}/{n}.svg'); open(p, 'w').write(svg(n)); L.append(p)
    js = "import { chromium } from '" + os.environ.get('PLAYWRIGHT', '/opt/npm-tools/node_modules/playwright-core/index.mjs') + "'; import { readFileSync } from 'fs'; const b = await chromium.launch({ executablePath: '" + os.environ.get('CHROME', '/usr/bin/google-chrome') + "', args: ['--no-sandbox'] }); const p = await b.newPage({ viewport: { width: %d, height: %d } }); for (const f of %s) { await p.setContent('<style>*{margin:0}svg{display:block;width:%dpx;height:%dpx}</style>' + readFileSync(f, 'utf8')); await p.screenshot({ path: f.replace('.svg', '.png'), omitBackground: true }); } await b.close();" % (px, px, json.dumps(L), px, px)
    t = os.path.abspath(f'{dossier}/_r.mjs'); open(t, 'w').write(js); subprocess.run(['node', t], check=True, capture_output=True); os.remove(t)
if __name__ == '__main__':
    from PIL import Image
    D = sys.argv[1] if len(sys.argv) > 1 else 'out'; rendre(ART, D)
    for n in ART: Image.open(f'{D}/{n}.png').save(f'{D}/{n}.webp', quality=90, method=6, alpha_quality=95)
    print({n: os.path.getsize(f'{D}/{n}.webp') // 1024 for n in ART}, 'Ko')
