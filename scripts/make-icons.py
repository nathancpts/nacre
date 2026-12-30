"""Compose l'icône de Nacre (la fleur du logo, design/fleur.png) et les icônes de déguisement. Demande Pillow et numpy."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, "..", "android", "res")

def circle(x, y, r):
    return f"M{x-r:.3f},{y:.3f}a{r:.3f},{r:.3f} 0 1,0 {2*r:.3f},0a{r:.3f},{r:.3f} 0 1,0 {-2*r:.3f},0z"

HEAD = '<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt"\n    android:width="{w}dp" android:height="{w}dp" android:viewportWidth="{v}" android:viewportHeight="{v}">\n'

def write(path, txt):
    p = os.path.join(RES, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, "w").write(txt)

# ---------- La fleur ----------
from PIL import Image, ImageDraw
SRC = Image.open(os.path.join(HERE, "..", "design", "fleur.png")).convert("RGBA")
def pose(canvas, diam, path=None):
    """Fleur centrée sur une toile transparente."""
    im = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0)); p = SRC.resize((diam, diam), Image.LANCZOS); im.alpha_composite(p, ((canvas - diam) // 2,) * 2)
    if path: os.makedirs(os.path.dirname(os.path.join(RES, path)), exist_ok=True); im.save(os.path.join(RES, path), quality=94, method=6, exact=False)
    return im
pose(432, 222, "drawable-xxxhdpi/ic_fg.webp")
pose(864, 470, "drawable-xxhdpi/ic_splash.webp")
write("drawable/ic_bg.xml", HEAD.format(w=108, v=108) + '    <path android:fillColor="#FFFFFFFF" android:pathData="M0,0h108v108h-108z" />\n</vector>\n')
# Les quatre pétales séparés par un filet : la version d'une seule couleur (notifications, icônes à thème). Tracés dans une boîte de 364 centrée sur 0.
PETALES = [[[-12.1,-14.0],[-10.4,-12.8],[-8.1,-13.2],[1.6,-21.5],[12.7,-29.2],[33.8,-41.1],[47.6,-49.8],[61.7,-56.6],[72.2,-60.1],[83.1,-62.3],[94.9,-63.4],[110.2,-62.7],[112.5,-64.2],[114.8,-69.7],[117.4,-78.6],[119.4,-92.6],[119.1,-106.7],[117.6,-115.8],[115.1,-124.8],[109.4,-137.8],[101.7,-149.5],[92.1,-159.8],[84.9,-165.7],[77.1,-170.7],[64.2,-176.7],[55.4,-179.3],[46.2,-181.1],[32.0,-181.6],[22.7,-180.7],[13.7,-178.8],[0.3,-174.0],[-7.8,-169.7],[-15.6,-164.4],[-22.7,-158.3],[-29.0,-151.4],[-37.2,-139.7],[-43.1,-127.0],[-45.9,-118.3],[-47.7,-109.1],[-48.4,-95.0],[-46.8,-81.1],[-44.3,-71.9],[-39.0,-59.0],[-28.2,-41.3],[-17.7,-22.6]],[[14.0,-12.1],[12.8,-10.1],[13.2,-8.1],[21.5,1.6],[29.2,12.7],[41.1,33.8],[49.8,47.6],[56.6,61.7],[60.1,72.2],[62.3,83.1],[63.4,94.9],[62.7,110.2],[64.2,112.5],[69.7,114.8],[78.6,117.4],[92.6,119.4],[106.7,119.1],[115.8,117.6],[124.8,115.1],[137.8,109.4],[149.5,101.7],[159.8,92.1],[165.7,84.9],[170.7,77.1],[176.7,64.2],[179.3,55.4],[181.1,46.2],[181.6,32.0],[180.7,22.7],[178.8,13.7],[174.0,0.3],[169.7,-7.8],[164.4,-15.6],[158.3,-22.7],[151.4,-29.0],[139.7,-37.2],[127.0,-43.1],[118.3,-45.9],[109.1,-47.7],[95.0,-48.4],[81.1,-46.8],[71.9,-44.3],[59.0,-39.0],[41.3,-28.2],[22.6,-17.7]],[[-113.0,65.2],[-117.4,78.7],[-119.0,87.8],[-119.6,97.2],[-118.5,111.3],[-116.4,120.5],[-113.5,129.2],[-107.0,141.9],[-101.7,149.5],[-95.6,156.5],[-84.9,165.7],[-77.0,170.8],[-68.7,174.9],[-55.2,179.4],[-46.0,181.1],[-36.9,181.7],[-22.7,180.7],[-13.7,178.8],[-4.8,175.9],[8.0,169.6],[15.6,164.4],[22.7,158.3],[29.0,151.4],[34.6,143.9],[41.4,131.4],[45.9,118.3],[48.2,104.4],[48.1,90.3],[45.7,76.5],[42.8,67.6],[38.9,58.9],[28.2,41.3],[16.5,20.7],[12.1,14.0],[10.9,13.0],[9.5,12.8],[8.1,13.2],[-1.6,21.5],[-12.9,29.3],[-33.8,41.1],[-47.6,49.8],[-57.4,54.8],[-67.7,58.8],[-78.4,61.5],[-94.0,63.4],[-110.2,62.7],[-112.0,63.5]],[[-65.2,-113.0],[-78.7,-117.4],[-87.8,-119.0],[-97.2,-119.6],[-111.3,-118.5],[-120.3,-116.5],[-129.2,-113.5],[-141.9,-107.0],[-149.5,-101.7],[-156.5,-95.6],[-165.7,-84.9],[-170.7,-77.1],[-174.9,-68.7],[-179.4,-55.2],[-181.1,-46.0],[-181.7,-36.9],[-180.7,-22.7],[-178.8,-13.7],[-175.9,-4.8],[-169.6,8.0],[-164.3,15.7],[-158.2,22.8],[-151.3,29.1],[-143.9,34.6],[-131.4,41.4],[-118.3,45.9],[-104.4,48.2],[-90.3,48.1],[-76.5,45.7],[-67.4,42.8],[-58.9,38.9],[-41.3,28.2],[-20.7,16.5],[-14.0,12.1],[-13.0,10.9],[-12.8,9.5],[-13.2,8.1],[-21.5,-1.6],[-29.3,-12.9],[-41.1,-33.8],[-49.8,-47.6],[-54.8,-57.4],[-58.8,-67.7],[-61.5,-78.4],[-63.4,-94.0],[-62.7,-110.2],[-63.5,-112.0]]]
def glyphe(c, r, couleur):
    k = r / 182
    return "".join('    <path android:fillColor="%s" android:pathData="M%sz" />\n' % (couleur, "L".join(f"{c + x * k:.2f},{c + y * k:.2f}" for x, y in P)) for P in PETALES)
write("drawable/ic_mono.xml", HEAD.format(w=108, v=108) + glyphe(54, 27, "#FF000000") + "</vector>\n")
write("drawable/ic_stat.xml", HEAD.format(w=24, v=24) + glyphe(12, 10.6, "#FFFFFFFF") + "</vector>\n")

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

# Aperçu pour l'interface : tuile blanche aux coins arrondis
n = 288; im = Image.new("RGBA", (n, n), "#ffffff"); im.alpha_composite(pose(n, 212))
m = Image.new("L", (n * 2, n * 2), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, n * 2 - 1, n * 2 - 1), int(n * 2 * .235), fill=255); im.putalpha(m.resize((n, n), Image.LANCZOS))
im.save(os.path.join(HERE, "..", "public", "icon.webp"), quality=94, method=6)
