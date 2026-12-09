"""Inspeciona o modelo do piano: ossos, grupos de vértices e dimensões."""
import bpy, sys, collections
from mathutils import Vector

src = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)

arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
print("ARMATURE", arm.name, "bones:", len(arm.data.bones), "matrix_world scale:", tuple(round(s, 4) for s in arm.matrix_world.to_scale()))

# dimensões globais (avaliadas)
dg = bpy.context.evaluated_depsgraph_get()
mn = Vector((1e9,)*3); mx = Vector((-1e9,)*3)
for o in meshes:
    ev = o.evaluated_get(dg)
    for c in ev.bound_box:
        w = o.matrix_world @ Vector(c)
        mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
print("BBOX min", tuple(round(v, 3) for v in mn), "max", tuple(round(v, 3) for v in mx), "size", tuple(round(v, 3) for v in (mx - mn)))

# ossos e quantos vértices cada um domina
dominant = collections.Counter()
mats_by_bone = collections.defaultdict(collections.Counter)
for o in meshes:
    names = {g.index: g.name for g in o.vertex_groups}
    for v in o.data.vertices:
        if not v.groups: dominant["<none>"] += 1; continue
        g = max(v.groups, key=lambda g: g.weight)
        dominant[names[g.group]] += 1
    for p in o.data.polygons:
        pass
    for ms in o.material_slots:
        if ms.material:
            vg = max(dominant.items(), key=lambda kv: kv[1])[0] if dominant else '-'
print("MESH OBJECTS", len(meshes))
bone_world = {}
for b in arm.data.bones:
    head = arm.matrix_world @ b.head_local
    tail = arm.matrix_world @ b.tail_local
    bone_world[b.name] = (head, tail)
interesting = [b for b in arm.data.bones if not b.name.lower().startswith("key")]
print("NON-KEY BONES:")
for b in interesting:
    h, t = bone_world[b.name]
    print(f"  {b.name:28} parent={b.parent.name if b.parent else '-':22} head={tuple(round(x,3) for x in h)} tail={tuple(round(x,3) for x in t)} verts={dominant.get(b.name,0)}")
keys = [b for b in arm.data.bones if b.name.lower().startswith("key")]
print("KEY BONES:", len(keys), "first:", [k.name for k in keys[:6]], "last:", [k.name for k in keys[-4:]])
for k in keys[:3] + keys[-2:]:
    h, t = bone_world[k.name]
    print(f"  {k.name:28} parent={k.parent.name if k.parent else '-'} head={tuple(round(x,3) for x in h)} tail={tuple(round(x,3) for x in t)} verts={dominant.get(k.name,0)}")
print("VERTS WITHOUT GROUP:", dominant.get("<none>", 0))
# materiais por objeto
for o in meshes[:100]:
    print("OBJ", o.name, "mats", [ms.material.name for ms in o.material_slots if ms.material][:4], "verts", len(o.data.vertices), "groups", len(o.vertex_groups))
