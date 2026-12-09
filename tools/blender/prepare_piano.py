"""
Prepara o piano de cauda para a web (Blender 5.x, modo headless).

Uso:
  blender -b -P tools/blender/prepare_piano.py -- <entrada.gltf> <saida.glb> <relatorio.json>

O que faz:
  1. Importa o modelo (skinned, 277 ossos) e grava o osso dominante de cada vértice.
  2. Aplica a deformação do esqueleto e as transformações (tudo em metros, no mundo).
  3. Remove a esfera auxiliar esquecida no arquivo e a marca do fabricante fictício.
  4. Separa as peças que se movem, com o pivô calculado pela geometria
     (os ossos deste arquivo estão espelhados em relação à malha):
       Lid (tampa, pivô na dobradiça da lateral reta), LidFront (aba dianteira),
       LidProp (suporte), Fallboard (tampa do teclado), MusicStand (estante),
       Keys (88 teclas com o atributo _keyid: 0 = lá0 no grave ... 87 = dó8), Bench (banco).
  5. Separa o interior (Strings, Pins, Interior, Action) para escondê-lo com a tampa
     fechada e simplifica as malhas internas mais pesadas (o gabinete laqueado não é tocado).
  6. Fecha a tampa (o original vem aberto a 180°), põe o banco diante do teclado,
     centraliza o piano na origem e exporta GLB (Y para cima) sem esqueleto.

Coordenadas do relatório: glTF/three.js (x, y para cima, z para o pianista).
"""
import bpy, bmesh, sys, json, math
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT, REPORT = argv[0], argv[1], argv[2]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
sc = bpy.context.scene

arm = next(o for o in sc.objects if o.type == 'ARMATURE')
meshes = [o for o in sc.objects if o.type == 'MESH']
bone_names = [b.name for b in arm.data.bones]
bidx = {n: i for i, n in enumerate(bone_names)}

# 1. osso dominante por vértice -> atributo inteiro
for o in meshes:
    gname = {g.index: g.name for g in o.vertex_groups}
    me = o.data
    vals = [-1] * len(me.vertices)
    for v in me.vertices:
        if v.groups:
            g = max(v.groups, key=lambda g: g.weight)
            vals[v.index] = bidx.get(gname.get(g.group, ''), -1)
    a = me.attributes.new("bone", 'INT', 'POINT')
    a.data.foreach_set('value', vals)

# 2. aplica o esqueleto e as transformações de mundo
for o in meshes:
    for m in list(o.modifiers):
        if m.type == 'ARMATURE':
            with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
                bpy.ops.object.modifier_apply(modifier=m.name)
for o in meshes:
    mw = o.matrix_world.copy()
    o.parent = None
    o.data.transform(mw)
    o.matrix_world.identity()
for o in list(sc.objects):
    if o.type != 'MESH':
        bpy.data.objects.remove(o, do_unlink=True)
with bpy.context.temp_override(active_object=meshes[0], object=meshes[0], selected_objects=meshes, selected_editable_objects=meshes):
    bpy.ops.object.join()
allobj = meshes[0]; allobj.name = "ALL"
me = allobj.data
mat_names = [m.name if m else '' for m in me.materials]

# 3. remove a esfera auxiliar (vértices sem osso) e a marca
BRAND = {'palmgren_text', 'palmgrenplatetext'}
bm = bmesh.new(); bm.from_mesh(me)
lay = bm.verts.layers.int.get('bone')
brand_idx = {i for i, n in enumerate(mat_names) if n in BRAND}
# guarda onde ficava a marca na tampa do teclado: ali entra a placa com o nome do Diogo
logo = [f for f in bm.faces if mat_names[f.material_index] == 'palmgren_text']
logo_pts = [v.co.copy() for f in logo for v in f.verts]
logo_normal = sum((f.normal * f.calc_area() for f in logo), Vector()).normalized()
logo_min = Vector((min(p.x for p in logo_pts), min(p.y for p in logo_pts), min(p.z for p in logo_pts)))
logo_max = Vector((max(p.x for p in logo_pts), max(p.y for p in logo_pts), max(p.z for p in logo_pts)))
kill = [f for f in bm.faces if f.material_index in brand_idx or all(v[lay] < 0 for v in f.verts)]
bmesh.ops.delete(bm, geom=kill, context='FACES')
bm.to_mesh(me); bm.free()

# 4/5. peça de cada face
STRINGS = {'stringsteel', 'stringsbasswound', 'stringswoundcaps'}
PINS = {'tuning_peg', 'hitchpin', 'bridge_treble_block_pin', 'agraffe', 'agraffe_bridges', 'bolt_dome',
        'platescrews', 'metalframebolt', 'bolt_brushed', 'sound_board_lining_screw'}
INTERIOR = {'cast_iron_plate', 'metal_frame', 'agraffe_felts', 'bridge_treble_white_pad', 'bridge_block_treble',
            'bridge_treble_short', 'bridgeshortmiddles', 'backplate', 'minibridge', 'bassdampfeltB', 'bassdampfeltA',
            'bridgelongfeltB', 'bridgelongfeltA', 'cast_back_panel', 'sound_board', 'sound_board_lining',
            'soundboard_rib', 'wooden_frame', 'wooden_fram__black_matte'}
ACTION = {'hammerwood', 'damperwhitefelt', 'damperredfelt', 'hammer_flange', 'screw_mechanism', 'screw_mechanism_2',
          'damperblack', 'damperrod', 'damperwood', 'mechanism_woodstrips'}

def part_of_bone(bi):
    if bi < 0: return 'Body'
    n = bone_names[bi]
    if n == 'Lid_05': return 'Lid'
    if n == 'Lid Front_06': return 'LidFront'
    if n.startswith('Lid Prop'): return 'LidProp'
    if n == 'Keyboard Cover_018': return 'Fallboard'
    if n.startswith('Music Stand Base'): return 'MusicStand'
    if n.startswith('Key 01 A0'): return 'Keys'
    if n in ('hip_0273', 'Seat_0274', 'Piano Bench_0272'): return 'Bench'
    if n.startswith('Hammer') or n.startswith('Damper') or n in ('Key1_3_0180', 'Key1_2_0111'): return 'Action'
    return 'Body'

bm = bmesh.new(); bm.from_mesh(me)
lay = bm.verts.layers.int.get('bone')
face_part = []
for f in bm.faces:
    counts = {}
    for v in f.verts:
        b = v[lay]; counts[b] = counts.get(b, 0) + 1
    p = part_of_bone(max(counts.items(), key=lambda kv: kv[1])[0])
    mn = mat_names[f.material_index]
    if p in ('Body', 'Action'):
        if mn in STRINGS: p = 'Strings'
        elif mn in PINS: p = 'Pins'
        elif mn in INTERIOR: p = 'Interior'
        elif mn in ACTION: p = 'Action'
    face_part.append(p)
bm.free()

objs = {}
for p in sorted(set(face_part)):
    nm = me.copy(); nm.name = p
    b2 = bmesh.new(); b2.from_mesh(nm); b2.faces.ensure_lookup_table()
    bmesh.ops.delete(b2, geom=[f for f in b2.faces if face_part[f.index] != p], context='FACES')
    b2.to_mesh(nm); b2.free()
    ob = bpy.data.objects.new(p, nm); sc.collection.objects.link(ob)
    objs[p] = ob
bpy.data.objects.remove(allobj, do_unlink=True)
for ob in objs.values():
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):
        bpy.ops.object.material_slot_remove_unused()
    # geometria solta (arestas e vértices sem face) vira linhas perdidas no glTF
    b3 = bmesh.new(); b3.from_mesh(ob.data)
    bmesh.ops.delete(b3, geom=[e for e in b3.edges if not e.link_faces], context='EDGES')
    bmesh.ops.delete(b3, geom=[v for v in b3.verts if not v.link_edges], context='VERTS')
    b3.to_mesh(ob.data); b3.free()

def tris(ob): return sum(len(p.vertices) - 2 for p in ob.data.polygons)
def bbox(ob):
    ws = [ob.matrix_world @ v.co for v in ob.data.vertices]
    return (Vector((min(v.x for v in ws), min(v.y for v in ws), min(v.z for v in ws))),
            Vector((max(v.x for v in ws), max(v.y for v in ws), max(v.z for v in ws))))
before = {k: tris(o) for k, o in objs.items()}

DECIMATE = {'Strings': 0.10, 'Pins': 0.22, 'Action': 0.40}
for p, ratio in DECIMATE.items():
    ob = objs.get(p)
    if not ob: continue
    mod = ob.modifiers.new("dec", 'DECIMATE'); mod.ratio = ratio; mod.use_collapse_triangulate = True
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))

# 6a. fecha a tampa: gira 180° em torno do eixo da dobradiça (paralelo a Y do Blender, na lateral reta)
lmin, lmax = bbox(objs['Lid'])
hinge_x = lmax.x
hinge_z = (lmin.z + lmax.z) / 2
rot180 = Matrix.Translation((hinge_x, 0, hinge_z)) @ Matrix.Rotation(math.pi, 4, 'Y') @ Matrix.Translation((-hinge_x, 0, -hinge_z))
for p in ('Lid', 'LidFront'):
    objs[p].data.transform(rot180)

# 6b. banco diante do teclado (o rig original o deixava atrás da cauda)
kmin, kmax = bbox(objs['Keys'])
key_front_y = kmin.y                     # Blender: frente do teclado = menor y
bmin, bmax = bbox(objs['Bench'])
bench_target = Vector((0.0, key_front_y - 0.46, 0.0))
bench_now = Vector(((bmin.x + bmax.x) / 2, (bmin.y + bmax.y) / 2, bmin.z))
objs['Bench'].data.transform(Matrix.Translation(bench_target - bench_now))

# 6c. centraliza o piano (centro do corpo em x/y do Blender = x/z do glTF)
cmin, cmax = bbox(objs['Body'])
center = Vector(((cmin.x + cmax.x) / 2, (cmin.y + cmax.y) / 2, 0.0))
for ob in objs.values():
    ob.data.transform(Matrix.Translation(-center))

# índice das teclas pela geometria: do grave (-x) ao agudo (+x)
ko = objs['Keys']; km = ko.data
bl = km.attributes['bone'].data
sumx, cnt = {}, {}
for i, v in enumerate(km.vertices):
    b = bl[i].value; sumx[b] = sumx.get(b, 0.0) + v.co.x; cnt[b] = cnt.get(b, 0) + 1
order = sorted(sumx.keys(), key=lambda b: sumx[b] / cnt[b])
key_index = {b: i for i, b in enumerate(order)}
ka = km.attributes.new('_keyid', 'FLOAT', 'POINT')
ka.data.foreach_set('value', [float(key_index[bl[i].value]) for i in range(len(km.vertices))])

# pivôs pela geometria (coordenadas do Blender)
def set_origin(ob, pt):
    pt = Vector(pt)
    ob.data.transform(Matrix.Translation(-pt))
    ob.matrix_world = Matrix.Translation(pt) @ ob.matrix_world

lmin, lmax = bbox(objs['Lid'])
fmin, fmax = bbox(objs['LidFront'])
smin, smax = bbox(objs['MusicStand'])
pmin, pmax = bbox(objs['LidProp'])
kmin, kmax = bbox(objs['Keys'])
gmin, gmax = bbox(objs['Fallboard'])
bmin, bmax = bbox(objs['Bench'])
lid_top = max(lmax.z, fmax.z)
pivots = {
    'Lid': Vector((lmin.x, (lmin.y + lmax.y) / 2, (lmin.z + lmax.z) / 2)),       # dobradiça na lateral reta (-x)
    'LidFront': Vector(((fmin.x + fmax.x) / 2, fmax.y, lid_top)),                 # linha entre tampa e aba, na face de cima
    'LidProp': Vector((pmax.x, (pmin.y + pmax.y) / 2, (pmin.z + pmax.z) / 2)),    # ponta apoiada na borda do agudo
    'MusicStand': Vector(((smin.x + smax.x) / 2, smin.y, smin.z)),                # borda da frente, embaixo
    'Keys': Vector((0.0, kmin.y + 0.24, (kmin.z + kmax.z) / 2 - 0.02)),            # linha de equilíbrio das teclas
    'Fallboard': Vector(((gmin.x + gmax.x) / 2, (gmin.y + gmax.y) / 2, (gmin.z + gmax.z) / 2)),
    'Bench': Vector(((bmin.x + bmax.x) / 2, (bmin.y + bmax.y) / 2, bmin.z)),
}
for p, pt in pivots.items():
    set_origin(objs[p], pt)

root = bpy.data.objects.new("Piano", None); sc.collection.objects.link(root)
for p, ob in objs.items():
    if p == 'Bench': continue
    parent = objs['Lid'] if p == 'LidFront' else root
    mw = ob.matrix_world.copy(); ob.parent = parent; ob.matrix_world = mw
for ob in objs.values():
    if 'bone' in ob.data.attributes:
        ob.data.attributes.remove(ob.data.attributes['bone'])

def to_gl(v): return [round(v.x, 4), round(v.z, 4), round(-v.y, 4)]
report = {'parts': {}, 'pivots_gltf': {p: to_gl(v) for p, v in pivots.items()}}
for p, ob in objs.items():
    mn, mx = bbox(ob)
    report['parts'][p] = {'tris_before': before[p], 'tris': tris(ob),
                          'bbox_gltf_min': to_gl(Vector((mn.x, mx.y, mn.z))),
                          'bbox_gltf_max': to_gl(Vector((mx.x, mn.y, mx.z))),
                          'materials': [m.name for m in ob.data.materials if m]}
report['total_tris'] = sum(v['tris'] for v in report['parts'].values())
lc = (logo_min + logo_max) / 2 - center
report['nameplate'] = {
    'center_gltf': to_gl(lc),
    'normal_gltf': [round(logo_normal.x, 4), round(logo_normal.z, 4), round(-logo_normal.y, 4)],
    'size_m': [round(logo_max.x - logo_min.x, 4), round(max(logo_max.y - logo_min.y, logo_max.z - logo_min.z), 4)],
}

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_apply=True,
                          export_attributes=True, export_animations=False, export_skins=False,
                          export_cameras=False, export_lights=False)
json.dump(report, open(REPORT, 'w', encoding='utf-8'), indent=1)
print("OK", OUT, "tris", report['total_tris'])
