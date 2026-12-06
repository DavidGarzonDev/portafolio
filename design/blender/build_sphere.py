"""
Construye la esfera de obsidiana en Blender (sin interfaz) y la exporta a la web.

- Placas: dual de una icoesfera (pentágonos y hexágonos), cada una un prisma con
  biselado, altura irregular y desplazamiento de roca (textura de Codex).
- Material: obsidiana negra brillante con la textura de Codex.
- Horneado (como igloo): la luz del núcleo y la oclusión se hornean en un atlas,
  así en la web basta un material simple y barato.
- Exporta dos GLB con Draco: escritorio (más detalle) y celular (liviano). Cada
  vértice lleva el centro de su placa (_CENTER) y un aleatorio (_RAND) para que el
  shader de la web abra la esfera.

Uso: python build_sphere.py <dir_texturas> <dir_salida>
"""
import math
import random
import sys
from pathlib import Path

import bpy  # noqa: I001 — bpy debe ir antes que bmesh
import bmesh
from mathutils import Vector

TEX = Path(sys.argv[-3])
OUT = Path(sys.argv[-2])
VARIANT = sys.argv[-1]  # desktop | mobile
CFG = {
    'desktop': dict(subdiv=3, segments=2, bake=4096, preview=True),
    'mobile': dict(subdiv=2, segments=1, bake=1024, preview=False),
}[VARIANT]
OUT.mkdir(parents=True, exist_ok=True)

R = 2.2


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 64
    scene.view_settings.view_transform = 'Filmic' if 'Filmic' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
    return scene


def goldberg_cells(subdiv):
    """Celdas del dual de una icoesfera: lista de (centro, [vértices del polígono])."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    bm.verts.ensure_lookup_table()
    # Irregularidad: mover cada vértice en el plano tangente para que las celdas
    # tengan tamaños distintos (roca tallada, no panal ni balón)
    rj = random.Random(31)
    edge = 1.1 / (2 ** subdiv)
    for v in bm.verts:
        n = v.co.normalized()
        d = Vector((rj.uniform(-1, 1), rj.uniform(-1, 1), rj.uniform(-1, 1)))
        d -= n * d.dot(n)
        v.co = (n + d * edge * 0.38).normalized()
    cells = []
    for v in bm.verts:
        n = v.co.normalized()
        faces = list(v.link_faces)
        cents = [f.calc_center_median().normalized() for f in faces]
        t1 = n.cross(Vector((0, 1, 0)) if abs(n.y) < 0.9 else Vector((1, 0, 0))).normalized()
        t2 = n.cross(t1)
        cents.sort(key=lambda p: math.atan2(p.dot(t2), p.dot(t1)))
        cells.append((n, cents))
    bm.free()
    return cells


def build_plates(subdiv, gap, thickness, seed=13, segments=2):
    random.seed(seed)
    cells = goldberg_cells(subdiv)
    mesh = bpy.data.meshes.new('plates')
    bm = bmesh.new()
    centers = []
    rands = []
    for n, ring in cells:
        r = random.random()
        outer = R * (0.985 + r * 0.05)
        inner = outer - thickness * (0.8 + r * 0.6)
        pts = [(p.lerp(n, 1 - gap)).normalized() for p in ring]
        top = [bm.verts.new(p * outer) for p in pts]
        bot = [bm.verts.new(p * inner) for p in pts]
        new_faces = [bm.faces.new(top), bm.faces.new(list(reversed(bot)))]
        k = len(pts)
        for i in range(k):
            j = (i + 1) % k
            new_faces.append(bm.faces.new((top[i], bot[i], bot[j], top[j])))
        c = n * outer
        for f in new_faces:
            centers.append((f, c, r))
    bm.normal_update()
    # Biselado de las aristas exteriores: filos que atrapan la luz
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=thickness * 0.06, segments=segments, profile=0.6, affect='EDGES')
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new('plates', mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def add_plate_attributes(obj):
    """_CENTER y _RAND por vértice, calculados agrupando por pieza suelta (placa)."""
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    seen = set()
    vcenter = [None] * len(bm.verts)
    vrand = [0.0] * len(bm.verts)
    rnd = random.Random(7)
    for v in bm.verts:
        if v.index in seen:
            continue
        stack = [v]
        island = []
        seen.add(v.index)
        while stack:
            x = stack.pop()
            island.append(x)
            for e in x.link_edges:
                o = e.other_vert(x)
                if o.index not in seen:
                    seen.add(o.index)
                    stack.append(o)
        c = sum((x.co for x in island), Vector()) / len(island)
        # Centro sobre la cara exterior de la placa
        far = max(x.co.length for x in island)
        c = c.normalized() * far
        r = rnd.random()
        for x in island:
            vcenter[x.index] = c
            vrand[x.index] = r
    bm.free()
    a = me.attributes.new('_CENTER', 'FLOAT_VECTOR', 'POINT')
    for i, c in enumerate(vcenter):
        a.data[i].vector = c
    b = me.attributes.new('_RAND', 'FLOAT', 'POINT')
    for i, r in enumerate(vrand):
        b.data[i].value = r


def obsidian_material():
    m = bpy.data.materials.new('obsidian')
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(str(TEX / 'obsidian.png'))
    tex.projection = 'BOX'
    tex.projection_blend = 0.3
    coord = nt.nodes.new('ShaderNodeTexCoord')
    mapping = nt.nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (1.1, 1.1, 1.1)
    nt.links.new(coord.outputs['Object'], mapping.inputs['Vector'])
    nt.links.new(mapping.outputs['Vector'], tex.inputs['Vector'])
    # Aclarar la obsidiana (~8 %) a roca oscura (~20 %) conservando las grietas
    bc = nt.nodes.new('ShaderNodeHueSaturation')
    bc.inputs['Value'].default_value = 2.6
    nt.links.new(tex.outputs['Color'], bc.inputs['Color'])
    nt.links.new(bc.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.42
    bsdf.inputs['Metallic'].default_value = 0.2
    if 'Coat Weight' in bsdf.inputs:
        bsdf.inputs['Coat Weight'].default_value = 0.5
        bsdf.inputs['Coat Roughness'].default_value = 0.12
    # Relieve de roca con el mapa de altura de Codex
    h = nt.nodes.new('ShaderNodeTexImage')
    h.image = bpy.data.images.load(str(TEX / 'obsidian_height.png'))
    h.image.colorspace_settings.name = 'Non-Color'
    h.projection = 'BOX'
    h.projection_blend = 0.3
    nt.links.new(mapping.outputs['Vector'], h.inputs['Vector'])
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.9
    bump.inputs['Distance'].default_value = 0.06
    nt.links.new(h.outputs['Color'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return m


def core_light():
    """Núcleo de luz dentro de la esfera: ilumina los cantos de las placas en el horneado."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=R * 0.9)
    core = bpy.context.active_object
    core.name = 'core'
    m = bpy.data.materials.new('core')
    m.use_nodes = True
    nt = m.node_tree
    for node in list(nt.nodes):
        if node.type != 'OUTPUT_MATERIAL':
            nt.nodes.remove(node)
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = 6.0
    nt.links.new(em.outputs['Emission'], nt.nodes['Material Output'].inputs['Surface'])
    core.data.materials.append(m)
    return core


def bake(obj, size):
    """Hornea luz difusa (núcleo + entorno) y oclusión en un atlas para la web."""
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    img = bpy.data.images.new('baked', size, size)
    nt = obj.active_material.node_tree
    target = nt.nodes.new('ShaderNodeTexImage')
    target.image = img
    nt.nodes.active = target
    scene = bpy.context.scene
    scene.cycles.samples = 48
    scene.render.bake.use_pass_direct = True
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = True
    scene.render.bake.margin = 4
    # Solo luz difusa: sin especular ni barniz mientras hornea (el brillo lo pone la web)
    bsdf = nt.nodes['Principled BSDF']
    saved = {k: bsdf.inputs[k].default_value for k in ('Specular IOR Level', 'Coat Weight') if k in bsdf.inputs}
    for k in saved:
        bsdf.inputs[k].default_value = 0.0
    bpy.ops.object.bake(type='COMBINED')
    for k, v in saved.items():
        bsdf.inputs[k].default_value = v
    img.filepath_raw = str(OUT / f'plates_baked_{VARIANT}.png')
    img.file_format = 'PNG'
    img.save()
    nt.nodes.remove(target)
    return img


def world():
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.004, 0.004, 0.004, 1)
    bg.inputs['Strength'].default_value = 1.0
    # Iluminación como la foto (cámara en -Y mirando a +Y, Z arriba):
    # clave suave arriba a la izquierda, contraluces fuertes detrás que dibujan el
    # halo del borde, y un relleno muy débil.
    def aim(loc, size, power, shape='RECTANGLE'):
        bpy.ops.object.light_add(type='AREA', location=loc)
        L = bpy.context.active_object
        L.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        L.data.shape = shape
        L.data.size, L.data.size_y = size
        L.data.energy = power
        return L

    aim((-5, -5, 6), (4, 4), 600)  # clave
    aim((0, 7, 2.5), (8, 6), 2600)  # contraluz principal
    aim((-4, 5, 5), (4, 3), 900)  # contraluz arriba izquierda
    aim((4.5, 5, -0.5), (4, 3), 700)  # contraluz derecha
    aim((5, -6, -1), (3, 3), 60)  # relleno


def export(obj, name, decimate=None):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if decimate:
        mod = obj.modifiers.new('dec', 'DECIMATE')
        mod.ratio = decimate
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / f'{name}.glb'),
        use_selection=True,
        export_format='GLB',
        export_apply=True,
        export_attributes=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
        export_materials='NONE',
        export_yup=True,
    )
    if decimate:
        obj.modifiers.remove(obj.modifiers['dec'])


def render_preview(obj):
    scene = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -R - 0.35))
    floor = bpy.context.active_object
    fm = bpy.data.materials.new('floor')
    fm.use_nodes = True
    fb = fm.node_tree.nodes['Principled BSDF']
    fb.inputs['Base Color'].default_value = (0.01, 0.01, 0.01, 1)
    fb.inputs['Roughness'].default_value = 0.08
    floor.data.materials.append(fm)
    bpy.ops.object.camera_add(location=(-3.2, -9.6, 0.8))
    cam = bpy.context.active_object
    cam.data.lens = 50
    direction = Vector((0, 0, 0)) - cam.location
    cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.cycles.samples = 96
    scene.render.filepath = str(OUT / 'preview.png')
    bpy.ops.render.render(write_still=True)


def main():
    reset()
    world()
    plates = build_plates(subdiv=CFG['subdiv'], gap=0.968, thickness=0.24, segments=CFG['segments'])
    plates.rotation_euler = (math.radians(90), 0, 0)  # glTF usa Y arriba
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    plates.select_set(True)
    bpy.context.view_layer.objects.active = plates
    bpy.ops.object.transform_apply(rotation=True)
    add_plate_attributes(plates)
    plates.data.materials.append(obsidian_material())
    for p in plates.data.polygons:
        p.use_smooth = False
    core = core_light()
    bake(plates, CFG['bake'])
    export(plates, f'sphere_{VARIANT}')
    if CFG['preview']:
        render_preview(plates)
    print('OK', len(plates.data.vertices), 'verts', len(plates.data.polygons), 'faces')


main()
