"""Renderiza vistas de controle (Workbench) de um GLB para conferir orientação e peças.

Uso: blender -b -P tools/blender/render_views.py -- <modelo.glb> <pasta_saida> [prefixo]
"""
import bpy, sys, math, os
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
SRC, OUTDIR = argv[0], argv[1]
PREFIX = argv[2] if len(argv) > 2 else "view"
os.makedirs(OUTDIR, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'STUDIO'
sc.display.shading.color_type = 'MATERIAL'
sc.display.shading.show_cavity = True
sc.display.shading.show_object_outline = True
sc.render.resolution_x, sc.render.resolution_y = 960, 600
sc.render.film_transparent = False
sc.world = bpy.data.worlds.new("w")

# eixos de referência: X vermelho, Y (Blender) verde
def axis(name, vec, color):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.01, depth=1.0, location=Vector(vec) * 0.5)
    o = bpy.context.active_object; o.name = name
    o.rotation_euler = Vector(vec).to_track_quat('Z', 'Y').to_euler()
    m = bpy.data.materials.new(name); m.diffuse_color = color; o.data.materials.append(m)
axis("X+", (1, 0, 0), (1, 0, 0, 1)); axis("Y+", (0, 1, 0), (0, 1, 0, 1)); axis("Z+", (0, 0, 1), (0, 0, 1, 1))

cam_data = bpy.data.cameras.new("cam"); cam = bpy.data.objects.new("cam", cam_data)
sc.collection.objects.link(cam); sc.camera = cam
cam_data.lens = 35
target = Vector((0, 0, 0.6))
views = {
    "front": Vector((0.0, -4.8, 1.6)),
    "top": Vector((0.0, 0.0, 7.5)),
    "left": Vector((-5.5, 0.0, 1.4)),
    "three_quarter": Vector((3.2, -3.8, 2.4)),
}
for name, pos in views.items():
    cam.location = pos
    d = target - pos
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(OUTDIR, f"{PREFIX}_{name}.png")
    bpy.ops.render.render(write_still=True)
print("RENDERED", OUTDIR)
