"""
Simula o pano branco sobre o piano e a retirada, e grava a animação em VAT (Blender 5.x, headless).

Uso:
  blender -b -P tools/blender/cloth_sim.py -- <piano-prepared.glb> <saida.vat> <pasta-de-previas>

Etapa 1: uma malha quadriculada cai sobre o piano (estante erguida, como no site) até assentar.
Etapa 2: a forma assentada vira o repouso; a borda de trás é presa a um gancho que puxa o pano
         para trás e para cima. Cada quadro vira uma linha da textura de animação.

Formato do arquivo (comprimido com gzip):
  'VAT1' | uint32 tamanho do cabeçalho | cabeçalho JSON (utf-8, alinhado a 4 bytes) | uint16[frames][vertices][3]
Posições em coordenadas glTF (x, y para cima, z para o pianista), quantizadas na caixa do cabeçalho.
"""
import bpy, bmesh, sys, json, math, struct, gzip, os
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT, PREVIEW_DIR = argv[0], argv[1], argv[2]

P = {
    "nx": 53, "nz": 93,          # vértices na largura (x) e no comprimento (z do glTF), ~5 cm
    "width": 2.6, "depth": 4.6,  # metros
    "gap": 0.02,                 # folga inicial entre o pano e o piano
    "settle": 90, "pull": 60,
    "mass": 0.1, "air": 3.0, "tension": 30.0, "shear": 15.0, "bending": 0.8, "damping": 8.0,
    "quality": 12, "friction": 45.0, "decimate": 0.5, "self": 1, "voxel": 0.015,
    "only_settle": 0,
}
P.update(json.loads(os.environ.get("CLOTH_PARAMS", "{}")))
NX, NZ = P["nx"], P["nz"]
WIDTH, DEPTH = P["width"], P["depth"]
SETTLE_FRAMES, PULL_FRAMES = P["settle"], P["pull"]
STAND_ANGLE = 70.0
print("PARAMS", json.dumps(P))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
sc = bpy.context.scene
sc.render.fps = 24

objs = {o.name: o for o in sc.objects}
stand = objs['MusicStand']
stand.rotation_mode = 'XYZ'
stand.rotation_euler.x += math.radians(STAND_ANGLE)
bpy.context.view_layer.update()

# --- colisor único, simplificado ---
collider_parts = ['Body', 'Lid', 'LidFront', 'MusicStand', 'Fallboard', 'Bench', 'LidProp']
dups = []
for name in collider_parts:
    src = objs[name]
    me = src.data.copy()
    me.transform(src.matrix_world)
    ob = bpy.data.objects.new(name + "_col", me)
    sc.collection.objects.link(ob)
    dups.append(ob)
# teclado como uma caixa sólida (as teclas finas deixam o pano atravessar)
kb = [objs['Keys'].matrix_world @ Vector(c) for c in objs['Keys'].bound_box]
kmin = Vector((min(v.x for v in kb), min(v.y for v in kb), min(v.z for v in kb)))
kmax = Vector((max(v.x for v in kb), max(v.y for v in kb), max(v.z for v in kb)))
keys_me = bpy.data.meshes.new("keys_col")
bmk = bmesh.new()
bmesh.ops.create_cube(bmk, size=1.0)
bmk.to_mesh(keys_me); bmk.free()
keys_ob = bpy.data.objects.new("keys_col", keys_me)
sc.collection.objects.link(keys_ob)
keys_ob.location = (kmin + kmax) / 2
keys_ob.scale = kmax - kmin
bpy.context.view_layer.update()
keys_ob.data.transform(keys_ob.matrix_world)
keys_ob.matrix_world.identity()
boxes = [keys_ob]
# páginas da partitura (caixa sobre a estante), para o pano formar o volume certo
pages = bpy.data.meshes.new("pages_col")
bmp = bmesh.new()
bmesh.ops.create_cube(bmp, size=1.0)
bmp.to_mesh(pages); bmp.free()
pages_ob = bpy.data.objects.new("pages_col", pages)
sc.collection.objects.link(pages_ob)
sm = stand.matrix_world
up = (sm.to_3x3() @ Vector((0, 1, 0))).normalized()       # sobe a estante (Blender)
normal = (sm.to_3x3() @ Vector((0, 0, 1))).normalized()
base = sm.translation + normal * 0.02
center = base + up * (0.025 + 0.1485) + normal * 0.006
pages_ob.location = center
pages_ob.rotation_mode = 'QUATERNION'
pages_ob.rotation_quaternion = up.to_track_quat('Y', 'Z')
pages_ob.scale = (0.43, 0.297, 0.03)
bpy.context.view_layer.update()
pages_ob.data.transform(pages_ob.matrix_world)
pages_ob.matrix_world.identity()
boxes.append(pages_ob)

with bpy.context.temp_override(active_object=dups[0], object=dups[0], selected_objects=dups, selected_editable_objects=dups):
    bpy.ops.object.join()
col = dups[0]
col.name = "Collider"
if P["voxel"] > 0:
    # superfície fechada e com normais para fora: o pano não atravessa nem é empurrado para dentro
    both = [col] + boxes
    with bpy.context.temp_override(active_object=col, object=col, selected_objects=both, selected_editable_objects=both):
        bpy.ops.object.join()
    rm = col.modifiers.new("remesh", 'REMESH')
    rm.mode = 'VOXEL'; rm.voxel_size = P["voxel"]; rm.use_smooth_shade = False
    dec = col.modifiers.new("dec", 'DECIMATE'); dec.ratio = P["decimate"]
    for m in (rm, dec):
        with bpy.context.temp_override(object=col, active_object=col, selected_objects=[col]):
            bpy.ops.object.modifier_apply(modifier=m.name)
else:
    dec = col.modifiers.new("dec", 'DECIMATE'); dec.ratio = P["decimate"]
    with bpy.context.temp_override(object=col, active_object=col, selected_objects=[col]):
        bpy.ops.object.modifier_apply(modifier=dec.name)
    both = [col] + boxes
    with bpy.context.temp_override(active_object=col, object=col, selected_objects=both, selected_editable_objects=both):
        bpy.ops.object.join()
print("COLISOR", len(col.data.polygons), "faces")
cm = col.modifiers.new("collision", 'COLLISION')
col.collision.thickness_outer = 0.012
col.collision.cloth_friction = P["friction"]
col.collision.damping = 0.4

floor_me = bpy.data.meshes.new("floor")
bmf = bmesh.new()
bmesh.ops.create_grid(bmf, x_segments=1, y_segments=1, size=6)
bmf.to_mesh(floor_me); bmf.free()
floor = bpy.data.objects.new("Floor", floor_me)
sc.collection.objects.link(floor)
floor.modifiers.new("collision", 'COLLISION')

# o colisor aparece nas prévias no lugar do piano (o original fica escondido)
for name in ['Body', 'Lid', 'LidFront', 'MusicStand', 'Fallboard', 'Keys', 'Bench', 'LidProp', 'Strings', 'Pins', 'Interior', 'Action']:
    if name in objs:
        objs[name].hide_render = True
        objs[name].hide_viewport = True
col.color = (0.08, 0.08, 0.09, 1)
floor.hide_render = True

# --- pano: grade em ordem de linhas (i = iz * NX + ix); iz=0 é a borda da cauda (glTF z negativo) ---
# O pano começa já dobrado como uma tenda sobre a estante (um perfil extrudado em x, sem esticar):
# assim ele assenta perto das superfícies e não escorrega pela estante como por uma roldana.
col_pts = [col.matrix_world @ v.co for v in col.data.vertices]
front_pts = [p for p in col_pts if abs(p.x) < 0.4 and p.y < -0.9]
peak = max(front_pts, key=lambda p: p.z)
lid_h = max(p.z for p in col_pts if abs(p.x) < 0.3 and -0.4 < p.y < 0.4)
gap = P["gap"]
key_front, key_top = kmin.y - 0.012, kmax.z + gap
hang = P.get("front_hang", 0.5)
slope = math.radians(P.get("slope", 34.0))
run = (peak.z - lid_h) / math.tan(slope)
profile = [(key_front, key_top - hang), (key_front, key_top), (peak.y, peak.z + gap), (peak.y + run, lid_h + gap), (peak.y + 20.0, lid_h + gap)]
print("PERFIL", [(round(a, 3), round(b, 3)) for a, b in profile], "pico", round(peak.z, 3), "tampa", round(lid_h, 3))


def along(dist):
    acc = 0.0
    for (y0, z0), (y1, z1) in zip(profile, profile[1:]):
        seg = math.hypot(y1 - y0, z1 - z0)
        if acc + seg >= dist:
            t = (dist - acc) / seg
            return y0 + (y1 - y0) * t, z0 + (z1 - z0) * t
        acc += seg
    return profile[-1]


me = bpy.data.meshes.new("Cloth")
bmc = bmesh.new()
verts = []
for iz in range(NZ):
    yb, zb = along((1.0 - iz / (NZ - 1)) * DEPTH)
    for ix in range(NX):
        gx = (ix / (NX - 1) - 0.5) * WIDTH
        verts.append(bmc.verts.new((gx, yb, zb)))
bmc.verts.ensure_lookup_table()
for iz in range(NZ - 1):
    for ix in range(NX - 1):
        a = iz * NX + ix
        bmc.faces.new((verts[a], verts[a + 1], verts[a + NX + 1], verts[a + NX]))
bmc.to_mesh(me); bmc.free()
cloth_ob = bpy.data.objects.new("Cloth", me)
sc.collection.objects.link(cloth_ob)
cloth_ob.rotation_euler.z = math.radians(P.get("twist", 0.0))
bpy.context.view_layer.update()
me.transform(cloth_ob.matrix_world)
cloth_ob.matrix_world.identity()
for poly in me.polygons:
    poly.use_smooth = True
cloth_ob.color = (0.92, 0.9, 0.85, 1)
flat_coords = [v.co.copy() for v in me.vertices]


def add_cloth(ob, frame_end, pin_group=None):
    mod = ob.modifiers.new("Cloth", 'CLOTH')
    s = mod.settings
    s.quality = P["quality"]
    s.mass = P["mass"]
    s.air_damping = P["air"]
    s.tension_stiffness = P["tension"]
    s.compression_stiffness = P["tension"]
    s.shear_stiffness = P["shear"]
    s.bending_stiffness = P["bending"]
    s.tension_damping = P["damping"]
    s.compression_damping = P["damping"]
    s.shear_damping = P["damping"]
    if pin_group:
        s.vertex_group_mass = pin_group
        s.pin_stiffness = 1.0
    c = mod.collision_settings
    c.collision_quality = 5
    c.distance_min = 0.008
    c.use_self_collision = bool(P["self"])
    c.self_distance_min = 0.006
    c.self_friction = 6
    mod.point_cache.frame_start = 1
    mod.point_cache.frame_end = frame_end
    return mod


def capture(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    m = ev.to_mesh()
    pts = [v.co.copy() for v in m.vertices]
    ev.to_mesh_clear()
    return pts


VIEWS = {
    "intro": ((-3.4, -4.4, 1.9), (0, 0, 0.5), False),
    "direita": ((4.6, -0.6, 1.3), (0, 0, 0.5), False),
    "topo": ((0, 0, 8), (0, 0, 0), True),
}


def preview(name, views=("intro",)):
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'STUDIO'
    sc.display.shading.color_type = 'OBJECT'
    sc.render.resolution_x, sc.render.resolution_y = 800, 500
    for v in views:
        loc, tgt, ortho = VIEWS[v]
        cam_data = bpy.data.cameras.new("pcam"); cam = bpy.data.objects.new("pcam", cam_data)
        sc.collection.objects.link(cam); sc.camera = cam
        cam_data.lens = 35
        if ortho:
            cam_data.type = 'ORTHO'; cam_data.ortho_scale = 5.5
        cam.location = Vector(loc)
        cam.rotation_euler = (Vector(tgt) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(PREVIEW_DIR, f"{name}_{v}.png")
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(cam, do_unlink=True)


def bbox(pts):
    xs = [p.x for p in pts]; ys = [p.y for p in pts]; zs = [p.z for p in pts]
    return [round(min(xs), 3), round(max(xs), 3), round(min(ys), 3), round(max(ys), 3), round(min(zs), 3), round(max(zs), 3)]


# --- etapa 1: assentar ---
# o pano fica preso só onde encosta no topo da estante (dentro da largura dela)
sb = [stand.matrix_world @ Vector(c) for c in stand.bound_box]
stand_half = 0.9 * (max(v.x for v in sb) - min(v.x for v in sb)) / 2
peak_ids = [v.index for v in cloth_ob.data.vertices if abs(v.co.y - peak.y) < 0.03 and abs(v.co.x) < stand_half]
print("PRESOS NA ESTANTE", len(peak_ids), "meia largura", round(stand_half, 3))
vg_peak = cloth_ob.vertex_groups.new(name="estante")
vg_peak.add(peak_ids, 1.0, 'REPLACE')
sc.frame_start, sc.frame_end = 1, SETTLE_FRAMES
mod1 = add_cloth(cloth_ob, SETTLE_FRAMES, pin_group="estante")
for f in range(1, SETTLE_FRAMES + 1):
    sc.frame_set(f)
    if f % 20 == 0:
        print("QUADRO", f, bbox(capture(cloth_ob)))
    if f in (20, 50, 90):
        preview(f"assentando_{f:03d}")
rest = capture(cloth_ob)
print("ASSENTOU", len(rest), bbox(rest))

# a forma assentada vira o ponto de partida; o comprimento natural das molas continua o do pano plano
cloth_ob.modifiers.remove(mod1)
for i, p in enumerate(rest):
    cloth_ob.data.vertices[i].co = p
basis = cloth_ob.shape_key_add(name="Basis", from_mix=False)
flat_key = cloth_ob.shape_key_add(name="Plano", from_mix=False)
for i, p in enumerate(rest):
    basis.data[i].co = p
for i, p in enumerate(flat_coords):
    flat_key.data[i].co = p
flat_key.value = 0.0
cloth_ob.vertex_groups.remove(vg_peak)
cloth_ob.data.update()
preview("repouso", ("intro", "direita", "topo"))
if P["only_settle"]:
    sys.exit(0)

# --- etapa 2: puxar pela borda da cauda ---
pin_ids = [i for i in range(NX)] + [i + NX for i in range(NX)]
vg = cloth_ob.vertex_groups.new(name="pin")
vg.add(pin_ids, 1.0, 'REPLACE')
handle = bpy.data.objects.new("Handle", None)
sc.collection.objects.link(handle)
hook = cloth_ob.modifiers.new("Hook", 'HOOK')
hook.object = handle
hook.vertex_indices_set(pin_ids)
hook.strength = 1.0
handle.location = (0, 0, 0)
handle.keyframe_insert("location", frame=1)
handle.location = (0.25, 0.5, 0.35)
handle.keyframe_insert("location", frame=14)
handle.location = (0.4, 3.6, 2.4)
handle.keyframe_insert("location", frame=PULL_FRAMES)
for fc in handle.animation_data.action.fcurves if hasattr(handle.animation_data.action, 'fcurves') else []:
    for kp in fc.keyframe_points:
        kp.interpolation = 'BEZIER'
mod2 = add_cloth(cloth_ob, PULL_FRAMES + 1, pin_group="pin")
mod2.settings.rest_shape_key = flat_key
sc.frame_start, sc.frame_end = 1, PULL_FRAMES + 1
frames = []
for f in range(1, PULL_FRAMES + 2):
    sc.frame_set(f)
    frames.append(capture(cloth_ob))
    if f in (12, 24, 36, 48):
        preview(f"puxando_{f:02d}")
print("PUXOU", len(frames))

# --- grava VAT (coordenadas glTF) ---
gl = [[(p.x, p.z, -p.y) for p in fr] for fr in frames]
mins = [min(v[k] for fr in gl for v in fr) for k in range(3)]
maxs = [max(v[k] for fr in gl for v in fr) for k in range(3)]
header = {"nx": NX, "nz": NZ, "frames": len(gl), "fps": 24, "min": mins, "max": maxs, "width": WIDTH, "depth": DEPTH,
          "encoding": "delta16-shuffle"}
hb = json.dumps(header).encode('utf-8')
hb += b' ' * ((4 - len(hb) % 4) % 4)
q = []
for fr in gl:
    for v in fr:
        for k in range(3):
            q.append(max(0, min(65535, int(round((v[k] - mins[k]) / max(maxs[k] - mins[k], 1e-6) * 65535)))))
per_frame = NX * NZ * 3
deltas = q[:per_frame] + [(q[i] - q[i - per_frame]) & 0xFFFF for i in range(per_frame, len(q))]
lo = bytes(d & 0xFF for d in deltas)
hi = bytes(d >> 8 for d in deltas)
data = b'VAT2' + struct.pack('<I', len(hb)) + hb + lo + hi
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with gzip.open(OUT, 'wb', compresslevel=9) as fh:
    fh.write(data)
print("VAT", OUT, len(data), "bytes brutos ->", os.path.getsize(OUT), "comprimidos")
