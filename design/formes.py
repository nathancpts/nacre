"""Formes de Nacre : sculptures 3D rendues avec Blender (Cycles). python formes.py nom1 nom2 --size 700 --samples 96"""
import bpy, math, sys, os, time
import numpy as np
from mathutils import Vector, Matrix, Euler
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), os.environ.get('SORTIE', 'out')); os.makedirs(OUT, exist_ok=True)
argv = sys.argv[1:]; opt = lambda k, d: type(d)(argv[argv.index(k) + 1]) if k in argv else d
SIZE, SAMPLES = opt('--size', 480), opt('--samples', 48)
names = [a for i, a in enumerate(argv) if not a.startswith('--') and (i == 0 or not argv[i - 1].startswith('--'))]

def srgb(h):
    h = h.lstrip('#'); h = ''.join(c * 2 for c in h) if len(h) == 3 else h; c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = SAMPLES; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.max_bounces = 10; s.cycles.transparent_max_bounces = 12; s.cycles.caustics_refractive = False; s.cycles.caustics_reflective = False
    s.render.resolution_x = s.render.resolution_y = SIZE; s.render.film_transparent = True; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '16'
    s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']
    # ciel de studio : blanc en haut, rose et lilas sur les côtés
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sep.inputs[0]); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1; nt.links.new(sep.outputs['Z'], mr.inputs['Value']); nt.links.new(mr.outputs[0], r.inputs[0])
    e = r.color_ramp.elements; e[0].color = srgb('#f3d9ea'); e[1].color = srgb('#ffffff'); m = e.new(.5); m.color = srgb('#efe6fb'); nt.links.new(r.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = .55
    cam = bpy.data.cameras.new('c'); cam.lens = 92; co = bpy.data.objects.new('c', cam); s.collection.objects.link(co); co.location = (0, -9.2, 1.5); co.rotation_euler = (Vector((0, 0, 0)) - co.location).to_track_quat('-Z', 'Y').to_euler(); s.camera = co
    def area(loc, size, power, col):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = power; l.size = size; l.color = srgb(col)[:3]; o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
    area((-3.4, -4.6, 5.4), 4.2, 300, '#fff4ec'); area((4.6, -4.4, 1.2), 4, 62, '#e2d4ff'); area((2.4, 4.2, 4.2), 3, 120, '#ffd0e2'); area((0, -6, -3.4), 5, 40, '#ffd9e4')
    return s

def nacre(name, light, mid, deep, iri=.42, rough=.3, sss=.55, coat=.55, film=0, axis=(-.35, -.2, .9), spread=1.05, transmission=0):
    """Matière : dégradé doux dans la masse, reflets pastel aux angles rasants, vernis léger."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; p = N['Principled BSDF']
    geo = N.new('ShaderNodeNewGeometry'); dot = N.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; v = Vector(axis).normalized(); dot.inputs[1].default_value = v; L.new(geo.outputs['Position'], dot.inputs[0])
    noise = N.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 1.1; noise.inputs['Detail'].default_value = 2; L.new(geo.outputs['Position'], noise.inputs['Vector'])
    add = N.new('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'; add.inputs[1].default_value = .34; L.new(noise.outputs[0], add.inputs[0]); L.new(dot.outputs['Value'], add.inputs[2])
    mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -spread + .17; mr.inputs['From Max'].default_value = spread + .17; L.new(add.outputs[0], mr.inputs['Value'])
    r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; r.color_ramp.interpolation = 'EASE'; e[0].color = srgb(deep); e[0].position = .08; e[1].color = srgb(light); e[1].position = .92; q = e.new(.5); q.color = srgb(mid); L.new(mr.outputs[0], r.inputs[0])
    lw = N.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = .42; n2 = N.new('ShaderNodeMath'); n2.operation = 'MULTIPLY_ADD'; n2.inputs[1].default_value = .22; L.new(noise.outputs[0], n2.inputs[0]); L.new(lw.outputs['Facing'], n2.inputs[2])
    ir = N.new('ShaderNodeValToRGB'); k = ir.color_ramp.elements; k[0].color = srgb('#fff4e8'); k[0].position = .1; k[1].color = srgb('#c9b6ff'); k[1].position = 1
    for pos, c in ((.32, '#ffd6e2'), (.5, '#ffe9bf'), (.64, '#cdf3e3'), (.8, '#b9dcff')): z = k.new(pos); z.color = srgb(c)
    L.new(n2.outputs[0], ir.inputs[0])
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; f = N.new('ShaderNodeMath'); f.operation = 'MULTIPLY'; f.inputs[1].default_value = iri; L.new(lw.outputs['Facing'], f.inputs[0]); L.new(f.outputs[0], mx.inputs[0]); L.new(r.outputs[0], mx.inputs[6]); L.new(ir.outputs[0], mx.inputs[7]); L.new(mx.outputs[2], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = rough; p.inputs['Subsurface Weight'].default_value = sss; p.inputs['Subsurface Radius'].default_value = (1, .55, .5); p.inputs['Subsurface Scale'].default_value = .22
    p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = .16; p.inputs['Specular IOR Level'].default_value = .42; p.inputs['Transmission Weight'].default_value = transmission
    if film: p.inputs['Thin Film Thickness'].default_value = film; p.inputs['Thin Film IOR'].default_value = 1.4
    return m

def lum(m, k):
    nt = m.node_tree; nt.links.new([n for n in nt.nodes if n.type == 'MIX'][0].outputs[2], nt.nodes['Principled BSDF'].inputs['Emission Color']); nt.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = k; return m
def link(o): bpy.context.scene.collection.objects.link(o); return o
def grid(name, P, mat, wrap_u=False, wrap_v=False, solid=0, sub=1):
    """P : tableau (nu, nv, 3) de points."""
    nu, nv, _ = P.shape; f = []
    for i in range(nu if wrap_u else nu - 1):
        for j in range(nv if wrap_v else nv - 1): a, b = (i + 1) % nu, (j + 1) % nv; f.append((i * nv + j, a * nv + j, a * nv + b, i * nv + b))
    me = bpy.data.meshes.new(name); me.from_pydata(P.reshape(-1, 3).tolist(), [], f); me.validate(); o = link(bpy.data.objects.new(name, me)); me.materials.append(mat)
    for q in me.polygons: q.use_smooth = True
    if solid: s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = solid; s.offset = 0
    if sub: s = o.modifiers.new('b', 'SUBSURF'); s.levels = s.render_levels = sub
    return o
def sphere(r, loc, mat, sc=(1, 1, 1), rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=r, location=loc, rotation=rot); o = bpy.context.object; o.scale = sc; bpy.ops.object.shade_smooth(); o.data.materials.append(mat); return o
def melt(objs, mat, voxel=.035, smooth=14):
    """Fond plusieurs volumes en une seule masse douce."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.join(); o = bpy.context.object
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; r.use_smooth_shade = True; s = o.modifiers.new('s', 'SMOOTH'); s.factor = .8; s.iterations = smooth; b = o.modifiers.new('b', 'SUBSURF'); b.levels = b.render_levels = 1
    o.data.materials.clear(); o.data.materials.append(mat); return o

def disque(n=26):
    """Grille carrée ramenée à un disque : bord lisse, sans coin ni pincement au centre. a = longueur, b = largeur, dans [-1, 1]."""
    t = np.linspace(-1, 1, n); X, Y = np.meshgrid(t, t, indexing='ij'); return X * np.sqrt(1 - Y ** 2 / 2), Y * np.sqrt(1 - X ** 2 / 2)
def tissu(P, U, mat, thick, sub=2):
    o = grid('petale', P, mat, solid=thick, sub=sub); at = o.data.attributes.new('u', 'FLOAT', 'POINT'); at.data.foreach_set('value', U.reshape(-1).astype('f')); return o
def petal(mat, L=1.3, W=.62, open_=1.0, curl=.5, z=0, turn=0, r0=.06, thick=.07, cup=.42, wave=.05, tw=.12):
    """Pétale charnu au contour rond : open_ = ouverture à la base, curl = retour vers l'extérieur au bout, tw = un bord devant et l'autre derrière, pour que les pétales s'imbriquent."""
    a, b = disque(); U = (a + 1) / 2; k = np.linspace(0, 1, 400); ang = math.pi / 2 - open_ + .55 * np.sin(k * math.pi / 2) - curl * k ** 1.7
    X = r0 + np.concatenate([[0], np.cumsum(np.cos(ang[1:]))]) * L / 399; H = z + np.concatenate([[0], np.cumsum(np.sin(ang[1:]))]) * L / 399
    x, h, g = (np.interp(U, k, q) for q in (X, H, ang)); s = np.clip(U / .55, 0, 1); w = W * 1.06 * (1 + .2 * a) * (.5 + .5 * s * s * (3 - 2 * s)); y = b * w
    c = cup * (y / W) ** 2 * W * (1 - .5 * U) + tw * b * np.sin(math.pi * np.clip(U, .12, .5)); e = wave * np.sin(b * 4 + turn * 3) * U ** 3 * np.abs(b)
    P = np.stack([x - c * np.sin(g), y, h + c * np.cos(g) + e], -1); c, s = math.cos(turn), math.sin(turn); return tissu(P @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]).T, U, mat, thick)
def corolle(mat, turn, R=.95, H=2.35, z=-1.12, half=1.16, flare=.16, tip=.1, thick=.06):
    """Pétale de tulipe : il épouse un œuf, avec une nervure douce et le bout qui s'ouvre à peine."""
    a, b = disque(34); U = (a + 1) / 2; prof = np.sin(math.pi * (.07 + .70 * U ** .86)) ** .8; r = R * prof + flare * np.clip(U - .72, 0, 1) ** 2 * 9
    lat = b * (1 - .30 * np.clip(U - .55, 0, 1) ** 1.2 * 1.6); phi = turn + half * lat * (.72 + .28 * np.sin(math.pi * np.clip(U * 1.15, 0, 1))); r = r + .06 * np.exp(-(lat / .16) ** 2) * U * (1 - .4 * U) - .05 * lat ** 2
    h = z + H * U + tip * np.exp(-(lat / .28) ** 2) * U ** 6; return tissu(np.stack([r * np.cos(phi), r * np.sin(phi), h], -1), U, mat, thick)

def soie(name, base, mid, tip, sss=.25, rough=.42, iri=.25, glow=.42):
    """Pétale : couleur du cœur vers la pointe, matière satinée qui laisse passer la lumière."""
    m = nacre(name, tip, mid, base, iri=iri, rough=rough, sss=sss, coat=.18); nt = m.node_tree; r = [n for n in nt.nodes if n.type == 'VALTORGB' and len(n.color_ramp.elements) == 3][0]
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'u'; nt.links.new(at.outputs['Fac'], r.inputs[0]); p = nt.nodes['Principled BSDF']; p.inputs['Sheen Weight'].default_value = .35; p.inputs['Sheen Tint'].default_value = srgb(tip); p.inputs['Subsurface Scale'].default_value = .3; mixn = [n for n in nt.nodes if n.type == 'MIX'][0]; nt.links.new(mixn.outputs[2], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = glow; return m

PERLE = ('#fffaf6', '#f4e6ef', '#cdb8e2')
def shot(name):
    s = bpy.context.scene; s.render.filepath = os.path.join(OUT, name + '.png'); t = time.time(); bpy.ops.render.render(write_still=True); print(name, round(time.time() - t, 1), 's', flush=True)

def flower(name, c1, c2, layers, pearl=.3, pz=.34, tilt=.62, turn=.2, scale=1.0, y=0, pc=PERLE):
    reset(); A, B = soie('a', *c1), soie('b', *c2); objs = []
    for k, (n, L, W, op, cu, z, off, *tw) in enumerate(layers):
        for i in range(n): objs.append(petal(A if k % 2 == 0 else B, L * (1 + .04 * math.sin(i * 2.4 + k)), W, op + .05 * math.sin(i * 1.7 + k), cu, z, off + i * 2 * math.pi / n, tw=tw[0] if tw else .12))
    if pearl: objs.append(sphere(pearl, (0, 0, pz), nacre('p', *pc, iri=.8, rough=.16, coat=1, sss=.35)))
    e = link(bpy.data.objects.new('e', None))
    for o in objs: o.parent = e
    e.rotation_euler = (tilt, 0, turn); e.scale = (scale,) * 3; e.location = (0, 0, y); shot(name)

def perle(name='perle', c=PERLE, r=1.32):
    reset(); sphere(r, (0, 0, 0), nacre('p', *c, iri=.85, rough=.2, coat=1, sss=.4, spread=1.35)); shot(name)
def fleur(name='fleur', V=int(os.environ.get('V', 1))):
    c1, c2 = ('#ea3d72', '#ff8fa9', '#ffc6bf', .25, .42, .25, .27), ('#f1628a', '#ffa3b1', '#ffd6cc', .25, .42, .25, .27); ext = [(6, 1.5, .70, 1.24, .5, -.05, 0), (6, 1.2, .62, .98, .46, 0, .52)]
    flower(name, c1, c2, ext + [[(4, .8, .62, .8, .1, .06, .2, .24)], [], [(3, .78, .72, .86, .1, .06, .2, .3)]][V], [.3, .38, .3][V], [.52, .42, .5][V], tilt=.8, y=-.16, scale=1.04)
def bouton():
    """Une tulipe encore fermée : la phase où le corps prépare l'ovulation."""
    reset(); A = soie('a', '#5a7bf0', '#93abfc', '#dbe3ff', .25, .36, .4, .2); B = soie('b', '#4a69e2', '#839df8', '#c6d3ff', .25, .36, .4, .2); T = lum(nacre('t', '#d5efe4', '#a5d8c3', '#6cb99c', iri=.35, rough=.35, sss=.2, axis=(-.8, -.4, .3), spread=.8), .16); objs = [sphere(.52, (0, 0, -.72), B, (1, 1, .9))]
    for i in range(3): objs.append(corolle(B, 1.05 + i * 2 * math.pi / 3, R=.84, H=2.42, half=1.1, flare=.05)); objs.append(corolle(A, i * 2 * math.pi / 3 - .55, R=.95, H=2.2, half=1.14, flare=.2))
    n = 60; P = np.zeros((n, 20, 3))
    for i in range(n):
        t = i / (n - 1); x = .34 * t ** 2; zc = -1.02 - .92 * t; rr = .11 * (1 + .1 * t) * math.sqrt(max(.02, 1 - max(0, (t - .9) / .1) ** 2))
        for j in range(20): q = j / 20 * 2 * math.pi; P[n - 1 - i, j] = (x + rr * math.cos(q), rr * math.sin(q), zc)
    objs.append(grid('tige', P, T, wrap_v=True, sub=1)); e = link(bpy.data.objects.new('e', None))
    for o in objs: o.parent = e
    e.rotation_euler = (.16, .16, 1.7); e.scale = (.86,) * 3; e.location = (-.06, 0, .26); shot('bouton')
def goutte():
    reset(); m = nacre('g', '#fff0f0', '#ff9db4', '#e2406f', iri=.5, rough=.12, coat=1, sss=.7, spread=1.25)
    nu, nv = 90, 96; P = np.zeros((nu, nv, 3))
    for i in range(nu):
        t = i / (nu - 1); a = t * math.pi; r = 1.02 * math.sin(a) * (math.sin(a / 2) ** 1.55); z = 1.34 * math.cos(a) + .12
        bend = .3 * max(0, z - .35) ** 2
        for j in range(nv): b = j / nv * 2 * math.pi; P[i, j] = (r * math.cos(b) + bend, r * math.sin(b), z)
    o = grid('g', P, m, wrap_v=True, sub=1); o.location = (-.16, 0, -.02); sphere(.3, (1.02, -.35, -.86), m); sphere(.13, (1.2, -.5, -.16), m); shot('goutte')
def nautile(name='nautile', c=('#fff6ea', '#ffc795', '#ee7f55')):
    reset(); m = nacre('n', *c, iri=.6, rough=.24, coat=.8); turns, n, nv = 2.55, 900, 56; P = np.zeros((n, nv, 3)); b = .2
    for i in range(n):
        t = i / (n - 1) * turns * 2 * math.pi; g = math.exp(b * (t - turns * 2 * math.pi)); R = 1.02 * g; q = .66 * g * (1 + .011 * math.sin(t * 22)); ct, st = math.cos(t), math.sin(t)
        for j in range(nv): a = j / nv * 2 * math.pi; rr = R + q * math.cos(a) * .92; P[i, j] = (rr * ct, q * math.sin(a) * 1.02, rr * st)
    o = grid('n', P, m, wrap_v=True, sub=1); o.rotation_euler = (.1, -.42, .5); o.location = (.1, 0, .1); o.scale = (.98,) * 3
    end = sphere(.6, (0, 0, 0), nacre('i', '#fff', '#ffe3cf', '#f3b18f', iri=.7), sc=(.98, 1.02, .16)); tz = turns * 2 * math.pi; M = o.matrix_basis; end.matrix_world = M @ Matrix.Translation((1.02 * math.cos(tz), 0, 1.02 * math.sin(tz))) @ Euler((0, -tz, 0)).to_matrix().to_4x4() @ Matrix.Diagonal((1, 1.08, .2, 1)); shot(name)
def galets(name='galets'):
    reset(); A = nacre('a', '#fdeef0', '#e8b9cf', '#b57fb8', iri=.5, rough=.36); B = nacre('b', '#fff5e6', '#ffd3a3', '#ef9a66', iri=.5, rough=.36); C = nacre('c', '#f7f2ff', '#cfc0f4', '#8f7fd6', iri=.5, rough=.36)
    def stone(sx, sy, sz, loc, mat, rot, seed):
        o = sphere(1, loc, mat, (sx, sy, sz), rot); d = o.modifiers.new('d', 'DISPLACE'); t = bpy.data.textures.new('t', 'CLOUDS'); t.noise_scale = 1.5; d.texture = t; d.strength = .16; d.texture_coords = 'OBJECT'; e = link(bpy.data.objects.new('e', None)); e.location = (seed, seed * 2, 0); d.texture_coords_object = e
    stone(1.26, .95, .46, (.02, 0, -.86), C, (0, .05, .2), 1.3); stone(.94, .8, .4, (-.1, 0, -.1), A, (0, -.09, .5), 4.1); stone(.62, .56, .33, (.08, 0, .54), B, (0, .1, .1), 7.7); sphere(.24, (.05, 0, 1.06), nacre('p', *PERLE, iri=.8, rough=.16, coat=1)); shot(name)
def coeur(k, name):
    """Une perle dans une bulle : la grossesse, à trois tailles."""
    reset(); r = 1.36; g = bpy.data.materials.new('v'); g.use_nodes = True; bpy.context.scene.cycles.film_transparent_glass = True; bpy.context.scene.cycles.film_transparent_roughness = .1; nt = g.node_tree; p = nt.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = srgb('#fff1ea'); p.inputs['Transmission Weight'].default_value = 1; p.inputs['Roughness'].default_value = .02; p.inputs['IOR'].default_value = 1.12; p.inputs['Coat Weight'].default_value = 1; p.inputs['Coat Roughness'].default_value = .06; p.inputs['Thin Film Thickness'].default_value = 420; p.inputs['Thin Film IOR'].default_value = 1.5
    sphere(r, (0, 0, 0), g).visible_shadow = False; sphere(r * k, (0, -.05, -r * (1 - k) * .55), lum(nacre('p', '#fff3ea', '#ffc4ac', '#f08a68', iri=.6, rough=.24, coat=.5, sss=.3, spread=.8), .5)); shot(name)
def capsule(name='capsule'):
    reset(); A = nacre('a', '#fff', '#e4d8fb', '#a78fe6', iri=.6, rough=.14, coat=1); B = nacre('b', '#fff', '#ffe2ea', '#f29ab6', iri=.6, rough=.14, coat=1); nu, nv = 80, 72; e = link(bpy.data.objects.new('e', None))
    for sgn, m, R in ((1, A, .56), (-1, B, .535)):
        P = np.zeros((nu, nv, 3))
        for i in range(nu):
            t = i / (nu - 1); L = .72
            if t < .45: z, rr = t / .45 * L, R
            else: a = (t - .45) / .55 * math.pi / 2; z, rr = L + R * math.sin(a), R * math.cos(a)
            for j in range(nv): b = j / nv * 2 * math.pi; P[i, j] = (rr * math.cos(b), rr * math.sin(b), sgn * z)
        grid('c', P, m, wrap_v=True, sub=1).parent = e
    e.rotation_euler = (.25, .78, .3); shot(name)
def anneau(name='anneau'):
    reset(); n = 15; T = [('#fffaf6', '#f4e6ef', '#cdb8e2'), ('#fff0f2', '#ffb3c6', '#ea5f8b'), ('#fff', '#ddd0fb', '#9a80e6')]; ms = [nacre('p%d' % i, *c, iri=.8, rough=.16, coat=1, spread=1.1) for i, c in enumerate(T)]; e = link(bpy.data.objects.new('e', None))
    for i in range(n): a = i / n * 2 * math.pi; sphere(.232, (1.13 * math.cos(a), 1.13 * math.sin(a), 0), ms[1 if i in (3, 4, 5) else 2 if i == 11 else 0]).parent = e
    e.rotation_euler = (1.0, .22, 0); shot(name)
def icone(name='icone', n=12):
    """Icône : le collier vu de face, grosses perles, trois roses pour les règles et une lilas pour l'ovulation."""
    reset(); C = [('#fffdfb', '#f7ecf2', '#d3bfe0'), ('#fff0f4', '#ff9fbb', '#de4a7c'), ('#fbf8ff', '#c7b0fb', '#7f5bdc')]; ms = [nacre('p%d' % i, *c, iri=.75, rough=.18, coat=1, spread=1.5) for i, c in enumerate(C)]
    R = 1.12; r = R * math.sin(math.pi / n) * .97
    for i in range(n): a = math.pi / 2 - i / n * 2 * math.pi; sphere(r, (R * math.cos(a), 0, R * math.sin(a)), ms[1 if i < 3 else 2 if i == 6 else 0])
    shot(name)
def ruban(name='ruban'):
    reset(); m = nacre('r', '#f4fff6', '#a9e3c8', '#3fae8c', iri=.7, rough=.26, coat=.7); n, nv = 300, 26; P = np.zeros((n, nv, 3))
    for i in range(n):
        t = i / n * 2 * math.pi; R = 1.0 + .16 * math.cos(3 * t); c = np.array([R * math.cos(t), .34 * math.sin(3 * t), R * math.sin(t)]); er = np.array([math.cos(t), 0, math.sin(t)]); ey = np.array([0, 1, 0]); tw = 1.5 * t
        for j in range(nv): a = j / nv * 2 * math.pi; u, v = .42 * math.cos(a), .15 * math.sin(a); P[i, j] = c + er * (u * math.cos(tw) - v * math.sin(tw)) + ey * (u * math.sin(tw) + v * math.cos(tw))
    Q = np.concatenate([P, P[:1][:, [(j + nv // 2) % nv for j in range(nv)]]]); grid('r', Q, m, wrap_v=True, sub=1); shot(name)
TEINTES = dict(rose=('#fff1f5', '#ffb3cc', '#e8558a'), corail=('#fff1ec', '#ffb09c', '#e2614a'), abricot=('#fff6ea', '#ffce9a', '#f0924a'), soleil=('#fffbe6', '#ffe08a', '#eab22e'), menthe=('#f0fff7', '#a6e6c8', '#3fb189'), ciel=('#f0f8ff', '#a8d2ff', '#4a8ee8'), lilas=('#f8f3ff', '#cdb8fb', '#8d6be0'), nuit=('#eceefc', '#9aa3dc', '#4a52a4'), brume=('#fbfafc', '#dcd7e4', '#a49cb4'))
def teinte(k): perle('p-' + k, TEINTES[k])
ALL = {**{'p-' + k: (lambda k=k: teinte(k)) for k in TEINTES}, **dict(perle=perle, fleur=fleur, bouton=bouton, goutte=goutte, nautile=nautile, galets=galets, coeur1=lambda: coeur(.3, 'coeur1'), coeur2=lambda: coeur(.5, 'coeur2'), coeur3=lambda: coeur(.72, 'coeur3'), capsule=capsule, anneau=anneau, ruban=ruban, icone=icone)}
for n in names or ALL: ALL[n]()
