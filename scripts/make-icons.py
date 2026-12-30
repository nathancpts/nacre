"""Dessine l'icône de Nacre (une spirale de perles, comme un nautile) et les icônes de déguisement."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, "..", "android", "res")

def shell(cx, cy, R, n=28, step=36, k=1.0665, c=.298, start=-150):
    """28 perles (un cycle) serrées en coquille de nautile. La première, la plus grosse, est le jour 1."""
    pts = []
    for i in range(n):
        r = k ** (-i); a = math.radians(start - i * step)
        pts.append((r * math.cos(a), r * math.sin(a), c * r))
    x0 = min(x - s for x, y, s in pts); x1 = max(x + s for x, y, s in pts)
    y0 = min(y - s for x, y, s in pts); y1 = max(y + s for x, y, s in pts)
    f = 2 * R / max(x1 - x0, y1 - y0)
    return [(cx + (x - (x0 + x1) / 2) * f, cy + (y - (y0 + y1) / 2) * f, s * f) for x, y, s in pts]

def circle(x, y, r):
    return f"M{x-r:.3f},{y:.3f}a{r:.3f},{r:.3f} 0 1,0 {2*r:.3f},0a{r:.3f},{r:.3f} 0 1,0 {-2*r:.3f},0z"

HEAD = '<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt"\n    android:width="{w}dp" android:height="{w}dp" android:viewportWidth="{v}" android:viewportHeight="{v}">\n'

def radial(x, y, r, stops):
    s = f'        <aapt:attr name="android:fillColor">\n            <gradient android:type="radial" android:centerX="{x-r*.35:.2f}" android:centerY="{y-r*.4:.2f}" android:gradientRadius="{r*1.65:.2f}">\n'
    for o, c in stops: s += f'                <item android:offset="{o}" android:color="{c}" />\n'
    return s + '            </gradient>\n        </aapt:attr>\n'

PEARL = [(0, "#FFFFFFFF"), (.45, "#FFF1E8F7"), (1, "#FFC9B8E2")]
RUBY = [(0, "#FFFF8FA9"), (.5, "#FFEE3E6C"), (1, "#FFC71C4F")]
VIOLET = [(0, "#FFB9A5FF"), (.5, "#FF7C5CE6"), (1, "#FF5A3BC4")]
def tone(i): return RUBY if i < 5 else VIOLET if i == 13 else PEARL   # 5 jours de règles, l'ovulation au jour 14

def pearls(P, flat=None):
    s = ""
    for i, (x, y, r) in enumerate(P):
        if flat:
            s += f'    <path android:fillColor="{flat}" android:pathData="{circle(x,y,r)}" />\n'
        else:
            s += f'    <path android:pathData="{circle(x,y,r)}">\n' + radial(x, y, r, tone(i)) + '    </path>\n'
    return s

def write(path, txt):
    p = os.path.join(RES, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, "w").write(txt)

# ---------- La perle de Nacre : un visage dans un collier de petites perles ----------
INK = "#FF221A2B"
LAIT = [(0, "#FFFFFFFF"), (.5, "#FFFBF4FA"), (1, "#FFE3CDE9")]
def ell(x, y, a, b): return f"M{x-a:.3f},{y:.3f}a{a:.3f},{b:.3f} 0 1,0 {2*a:.3f},0a{a:.3f},{b:.3f} 0 1,0 {-2*a:.3f},0z"
def visage(cx, cy, R):
    """Mêmes proportions que le composant Perle : yeux en perles noires, joues, sourire."""
    k = R / 80; X = lambda v: cx + v * k; Y = lambda v: cy + v * k
    return dict(joues=[ell(X(-49), Y(17), 12*k, 7.6*k), ell(X(49), Y(17), 12*k, 7.6*k)], yeux=[ell(X(-28), Y(-5), 14*k, 17.5*k), ell(X(28), Y(-5), 14*k, 17.5*k)],
                eclats=[circle(X(-32.5), Y(-11.5), 4.9*k), circle(X(23.5), Y(-11.5), 4.9*k)], bouche=f"M{X(-12):.3f},{Y(22):.3f}Q{X(0):.3f},{Y(37):.3f} {X(12):.3f},{Y(22):.3f}", trait=6.6*k)
def ronde(cx, cy, R, r, n=14):
    """Un cycle : une perle tous les deux jours, les règles en premier."""
    return [(cx + R*math.sin(2*math.pi*i/n), cy - R*math.cos(2*math.pi*i/n), r) for i in range(n)]
def perle(cx, cy, R):
    v = visage(cx, cy, R); s = f'    <path android:pathData="{circle(cx,cy,R)}">\n' + radial(cx, cy, R, LAIT) + '    </path>\n'
    for p in v["joues"]: s += f'    <path android:fillColor="#FFFF6B9E" android:fillAlpha=".5" android:pathData="{p}" />\n'
    for p in v["yeux"]: s += f'    <path android:fillColor="{INK}" android:pathData="{p}" />\n'
    for p in v["eclats"]: s += f'    <path android:fillColor="#FFFFFFFF" android:pathData="{p}" />\n'
    return s + f'    <path android:strokeColor="{INK}" android:strokeWidth="{v["trait"]:.3f}" android:strokeLineCap="round" android:pathData="{v["bouche"]}" />\n'
def collier(P, flat=None): return "".join(f'    <path android:fillColor="{flat or "#FFFFFFFF"}" android:fillAlpha="{1 if flat else (1 if i < 3 else .5)}" android:pathData="{circle(x,y,r)}" />\n' for i, (x, y, r) in enumerate(P))
def pochoir(cx, cy, R, c):
    """Version une couleur : le visage est découpé dans la perle."""
    v = visage(cx, cy, R); k = R / 80; X = lambda q: cx + q * k; Y = lambda q: cy + q * k
    b = f"M{X(-15):.3f},{Y(20):.3f}Q{X(0):.3f},{Y(46):.3f} {X(15):.3f},{Y(20):.3f}Q{X(0):.3f},{Y(30):.3f} {X(-15):.3f},{Y(20):.3f}z"
    return f'    <path android:fillColor="{c}" android:fillType="evenOdd" android:pathData="{circle(cx,cy,R)}{"".join(v["yeux"])}{b}" />\n'
A, B = (54, 54, 19.5), ronde(54, 54, 27.6, 2.75)
write("drawable/ic_fg.xml", HEAD.format(w=108, v=108) + collier(B) + perle(*A) + "</vector>\n")
write("drawable/ic_mono.xml", HEAD.format(w=108, v=108) + collier(B, "#FF000000") + pochoir(*A, "#FF000000") + "</vector>\n")
write("drawable/ic_bg.xml", HEAD.format(w=108, v=108) +
 '    <path android:pathData="M0,0h108v108h-108z">\n        <aapt:attr name="android:fillColor">\n            <gradient android:type="linear" android:startX="16" android:startY="12" android:endX="92" android:endY="96">\n'
 '                <item android:offset="0" android:color="#FFFFA6C4" />\n                <item android:offset=".55" android:color="#FFF85C93" />\n                <item android:offset="1" android:color="#FFDD2F70" />\n            </gradient>\n        </aapt:attr>\n    </path>\n</vector>\n')
write("drawable/ic_splash.xml", HEAD.format(w=288, v=288) + "".join(f'    <path android:fillColor="{"#FFF85C93" if i < 3 else "#FFE3D8EE"}" android:pathData="{circle(x,y,r)}" />\n' for i, (x, y, r) in enumerate(ronde(144, 144, 76, 7.4))) + perle(144, 144, 53) + "</vector>\n")
write("drawable/ic_stat.xml", HEAD.format(w=24, v=24) + pochoir(12, 12, 10.4, "#FFFFFFFF") + "</vector>\n")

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
write("drawable/ic_sc_log.xml", sc(rr(22.3, 14, 3.4, 20, 1.7) + rr(14, 22.3, 20, 3.4, 1.7), "#FF6C4BC9"))
write("drawable/ic_sc_period.xml", sc("M24,13c4.2,5.4 8,9.8 8,14a8,8 0 0,1 -16,0c0,-4.2 3.8,-8.6 8,-14z", "#FFE5345F"))
write("drawable/ic_sc_sos.xml", sc("M24,34.5l-1.6,-1.4c-5.7,-5.1 -9.4,-8.5 -9.4,-12.6c0,-3.4 2.6,-6 6,-6c1.9,0 3.8,0.9 5,2.3c1.2,-1.4 3.1,-2.3 5,-2.3c3.4,0 6,2.6 6,6c0,4.1 -3.7,7.5 -9.4,12.6z", "#FFE5345F"))
write("drawable/ic_sc_timer.xml", sc("M24,14a11,11 0 1,0 0,22a11,11 0 0,0 0,-22zM25.7,25.7h-3.4v-7.4h3.4z", "#FF0E8F93"))

# Aperçu SVG pour l'interface
def hexa(c): return "#" + c[3:]
v = visage(54, 54, 21.5); v2 = ronde(54, 54, 30.4, 3.05)
open(os.path.join(HERE, "..", "public", "icon.svg"), "w").write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="18 18 72 72"><defs><linearGradient id="g" x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#FFA6C4"/><stop offset=".55" stop-color="#F85C93"/><stop offset="1" stop-color="#DD2F70"/></linearGradient><radialGradient id="p" cx=".34" cy=".3" r=".85">'
 + "".join(f'<stop offset="{o}" stop-color="{hexa(c)}"/>' for o, c in LAIT) + '</radialGradient></defs><rect x="18" y="18" width="72" height="72" rx="17" fill="url(#g)"/>'
 + "".join(f'<path fill="#fff" fill-opacity="{1 if i < 3 else .5}" d="{circle(x,y,r)}"/>' for i, (x, y, r) in enumerate(v2)) + f'<path fill="url(#p)" d="{circle(54,54,21.5)}"/>'
 + "".join(f'<path fill="#FF6B9E" fill-opacity=".5" d="{p}"/>' for p in v["joues"]) + "".join(f'<path fill="#221A2B" d="{p}"/>' for p in v["yeux"]) + "".join(f'<path fill="#fff" d="{p}"/>' for p in v["eclats"])
 + f'<path fill="none" stroke="#221A2B" stroke-width="{v["trait"]:.2f}" stroke-linecap="round" d="{v["bouche"]}"/></svg>\n')
