"""Compose l'icône de Nacre (la perle rendue en 3D, design/perle.png) et les icônes de déguisement. Demande Pillow."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, "..", "android", "res")

def circle(x, y, r):
    return f"M{x-r:.3f},{y:.3f}a{r:.3f},{r:.3f} 0 1,0 {2*r:.3f},0a{r:.3f},{r:.3f} 0 1,0 {-2*r:.3f},0z"

HEAD = '<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt"\n    android:width="{w}dp" android:height="{w}dp" android:viewportWidth="{v}" android:viewportHeight="{v}">\n'

def radial(x, y, r, stops):
    s = f'        <aapt:attr name="android:fillColor">\n            <gradient android:type="radial" android:centerX="{x-r*.35:.2f}" android:centerY="{y-r*.4:.2f}" android:gradientRadius="{r*1.65:.2f}">\n'
    for o, c in stops: s += f'                <item android:offset="{o}" android:color="{c}" />\n'
    return s + '            </gradient>\n        </aapt:attr>\n'

def write(path, txt):
    p = os.path.join(RES, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, "w").write(txt)

# ---------- La perle ----------
from PIL import Image, ImageDraw
SRC = Image.open(os.path.join(HERE, "..", "design", "perle.png")).convert("RGBA"); SRC = SRC.crop(SRC.getbbox())
def pose(canvas, diam, path=None):
    """Perle centrée sur une toile transparente."""
    im = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0)); p = SRC.resize((diam, diam), Image.LANCZOS); im.alpha_composite(p, ((canvas - diam) // 2,) * 2)
    if path: os.makedirs(os.path.dirname(os.path.join(RES, path)), exist_ok=True); im.save(os.path.join(RES, path), quality=92, method=6)
    return im
for f in ("ic_fg.xml", "ic_splash.xml"):
    if os.path.exists(os.path.join(RES, "drawable", f)): os.remove(os.path.join(RES, "drawable", f))
pose(432, 240, "drawable-xxxhdpi/ic_fg.webp")
pose(864, 500, "drawable-xxhdpi/ic_splash.webp")
FOND = ("#FFFCE3EC", "#FFF4C6DB", "#FFD9BEF2")
write("drawable/ic_bg.xml", HEAD.format(w=108, v=108) +
 '    <path android:pathData="M0,0h108v108h-108z">\n        <aapt:attr name="android:fillColor">\n            <gradient android:type="linear" android:startX="16" android:startY="12" android:endX="92" android:endY="96">\n'
 + "".join(f'                <item android:offset="{o}" android:color="{c}" />\n' for o, c in zip((0, .5, 1), FOND)) + '            </gradient>\n        </aapt:attr>\n    </path>\n</vector>\n')
def glyphe(cx, cy, r, c):
    """Perle en une couleur : un disque où le reflet est découpé."""
    k = r / 10
    return f'    <path android:fillColor="{c}" android:fillType="evenOdd" android:pathData="{circle(cx, cy, r)}M{cx-5.9*k:.3f},{cy-.6*k:.3f}c0,-3.1 {2.4*k:.3f},-{5.4*k:.3f} {5.3*k:.3f},-{5.6*k:.3f}c{.9*k:.3f},0 {.9*k:.3f},{1.5*k:.3f} 0,{1.6*k:.3f}c-{2*k:.3f},{.2*k:.3f} -{3.6*k:.3f},{1.9*k:.3f} -{3.7*k:.3f},{4*k:.3f}c-{.1*k:.3f},{.9*k:.3f} -{1.5*k:.3f},{.9*k:.3f} -{1.6*k:.3f},0z" />\n'.replace("c0,-3.1 ", f"c0,{-3.1*k:.3f} ")
write("drawable/ic_mono.xml", HEAD.format(w=108, v=108) + glyphe(54, 54, 26, "#FF000000") + "</vector>\n")
write("drawable/ic_stat.xml", HEAD.format(w=24, v=24) + glyphe(12, 12, 9.6, "#FFFFFFFF") + "</vector>\n")

def adaptive(fg, bg, mono=None):
    m = f'    <monochrome android:drawable="@drawable/{mono}" />\n' if mono else ""
    return f'<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@drawable/{bg}" />\n    <foreground android:drawable="@drawable/{fg}" />\n{m}</adaptive-icon>\n'
write("mipmap-anydpi/ic_launcher.xml", adaptive("ic_fg", "ic_bg", "ic_mono"))

# Déguisements : icônes génériques dessinées pour l'app
def flat(paths, v=108, w=108):
    return HEAD.format(w=w, v=v) + "".join(f'    <path android:fillColor="{c}" android:pathData="{d}" />\n' for c, d in paths) + "</vector>\n"
def rr(x, y, w, h, r): return f"M{x+r},{y}h{w-2*r}a{r},{r} 0 0,1 {r},{r}v{h-2*r}a{r},{r} 0 0,1 {-r},{r}h{-(w-2*r)}a{r},{r} 0 0,1 {-r},{-r}v{-(h-2*r)}a{r},{r} 0 0,1 {r},{-r}z"
write("drawable/ic_notes_fg.xml", flat([("#FFFFFFFF", rr(34, 30, 40, 48, 5)), ("#FFF3B61F", rr(34, 30, 40, 11, 5)), ("#FFF3B61F", "M34,36h40v5h-40z"),
  ("#FFC9CBD1", rr(41, 49, 26, 2.6, 1.3)), ("#FFC9CBD1", rr(41, 57, 26, 2.6, 1.3)), ("#FFC9CBD1", rr(41, 65, 16, 2.6, 1.3))]))
write("drawable/ic_notes_bg.xml", flat([("#FFFFF6DA", "M0,0h108v108h-108z")]))
write("drawable/ic_meteo_fg.xml", flat([("#FFFFD34D", circle(63, 45, 11)), ("#FFFFFFFF", circle(46, 60, 10)), ("#FFFFFFFF", circle(58, 56, 13)), ("#FFFFFFFF", circle(69, 62, 8.5)), ("#FFFFFFFF", rr(38, 59, 39, 11.5, 5.7))]))
write("drawable/ic_meteo_bg.xml", flat([("#FF4A90E2", "M0,0h108v108h-108z")]))
keys = [("#FFFFFFFF" if (r, c) != (2, 2) else "#FFFF9F0A", rr(36 + c*13, 51 + r*10.5, 10, 8, 2.4)) for r in range(3) for c in range(3)]
write("drawable/ic_calc_fg.xml", flat([("#FF8E8E93", rr(36, 33, 36, 13, 3))] + keys))
write("drawable/ic_calc_bg.xml", flat([("#FF2C2C2E", "M0,0h108v108h-108z")]))
for n in ("notes", "meteo", "calc"): write(f"mipmap-anydpi/ic_{n}.xml", adaptive(f"ic_{n}_fg", f"ic_{n}_bg"))

# Raccourcis (appui long sur l'icône)
def sc(path, tint): return HEAD.format(w=48, v=48) + f'    <path android:fillColor="#FFF1EEF5" android:pathData="{circle(24,24,22)}" />\n    <path android:fillColor="{tint}" android:pathData="{path}" />\n</vector>\n'
write("drawable/ic_sc_log.xml", sc(rr(22.3, 14, 3.4, 20, 1.7) + rr(14, 22.3, 20, 3.4, 1.7), "#FF6D53C4"))
write("drawable/ic_sc_period.xml", sc("M24,13c4.2,5.4 8,9.8 8,14a8,8 0 0,1 -16,0c0,-4.2 3.8,-8.6 8,-14z", "#FFB93561"))
write("drawable/ic_sc_sos.xml", sc("M24,34.5l-1.6,-1.4c-5.7,-5.1 -9.4,-8.5 -9.4,-12.6c0,-3.4 2.6,-6 6,-6c1.9,0 3.8,0.9 5,2.3c1.2,-1.4 3.1,-2.3 5,-2.3c3.4,0 6,2.6 6,6c0,4.1 -3.7,7.5 -9.4,12.6z", "#FFB93561"))
write("drawable/ic_sc_timer.xml", sc("M24,14a11,11 0 1,0 0,22a11,11 0 0,0 0,-22zM25.7,25.7h-3.4v-7.4h3.4z", "#FF24775A"))

# Aperçu pour l'interface
import numpy as np
n = 288; y, x = np.mgrid[0:n, 0:n] / (n - 1); t = ((x * .52 + y * .48) - .08) / .84; t = np.clip(t, 0, 1)[..., None]; c = [np.array([int(h[i:i + 2], 16) for i in (3, 5, 7)], float) for h in FOND]
im = Image.fromarray(np.where(t < .5, c[0] + (c[1] - c[0]) * t * 2, c[1] + (c[2] - c[1]) * (t * 2 - 1)).astype("uint8")).convert("RGBA"); im.alpha_composite(pose(n, 232))
m = Image.new("L", (n * 2, n * 2), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, n * 2 - 1, n * 2 - 1), int(n * 2 * .235), fill=255); im.putalpha(m.resize((n, n), Image.LANCZOS))
im.save(os.path.join(HERE, "..", "public", "icon.webp"), quality=92, method=6)
