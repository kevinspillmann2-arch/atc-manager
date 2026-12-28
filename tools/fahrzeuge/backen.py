"""Joins the parts, unwraps them into one texture sheet, bakes colour, shade, dirt and roughness with Cycles and writes the glb."""
import bpy, math, os, json, sys
import numpy as np
from kit import MAT, lin
def nodes(mat, mode):
    c, rough, metal, dirt, *pat = MAT[mat['kit']]; pat = pat[0] if pat else None; mat.use_nodes = True; T = mat.node_tree; T.nodes.clear(); N = lambda t, **k: _set(T.nodes.new(t), k); L = T.links.new
    out = N('ShaderNodeOutputMaterial'); em = N('ShaderNodeEmission'); L(em.outputs[0], out.inputs[0]); geo = N('ShaderNodeNewGeometry'); xyz = N('ShaderNodeSeparateXYZ'); L(geo.outputs['Position'], xyz.inputs[0]); nr = N('ShaderNodeSeparateXYZ'); L(geo.outputs['Normal'], nr.inputs[0])
    def math_(op, a, b=0., c=0.):
        n = N('ShaderNodeMath', operation=op)
        for i, v in enumerate((a, b, c)):
            if hasattr(v, 'links') or hasattr(v, 'is_output'): L(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n.outputs[0]
    def noise(sc, det=4, st=None):
        n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = det
        if st: m = N('ShaderNodeMapping'); m.inputs['Scale'].default_value = st; L(geo.outputs['Position'], m.inputs[0]); L(m.outputs[0], n.inputs['Vector'])
        else: L(geo.outputs['Position'], n.inputs['Vector'])
        return n.outputs['Fac']
    def ramp(v, a, b): return math_('MULTIPLY', math_('MINIMUM', math_('MAXIMUM', math_('DIVIDE', math_('SUBTRACT', v, a), b-a), 0.), 1.), 1.)
    def mix(f, a, b):
        n = N('ShaderNodeMix', data_type='RGBA'); I = [i for i in n.inputs if i.enabled]
        for i, v in zip(I, (f, a, b)):
            if hasattr(v, 'is_output'): L(v, i)
            else: i.default_value = v if isinstance(v, float) else (*v, 1) if len(v) == 3 else v
        return [o for o in n.outputs if o.enabled][0]
    X, Y, Z = xyz.outputs; ax, ay, az = (math_('ABSOLUTE', o) for o in nr.outputs)
    per = lambda v, p, duty: math_('LESS_THAN', math_('FRACT', math_('DIVIDE', v, p)), duty)
    col = tuple(lin(c)); shade = None
    if pat in ('yb', 'rw'):
        u = math_('ADD', math_('ADD', X, Y), Z); f = per(math_('ADD', u, 100.), .22, .5); col = mix(f, lin((22, 23, 25)) if pat == 'yb' else lin((238, 240, 240)), col)
    elif pat == 'check':
        f = math_('ABSOLUTE', math_('SUBTRACT', per(math_('ADD', math_('ADD', X, Y), 100.), .30, .5), per(math_('ADD', Z, 100.), .30, .5))); col = mix(f, lin((26, 27, 29)), col)
    elif pat == 'plate':
        f = math_('MULTIPLY', per(math_('ADD', math_('ADD', X, Y), 100.), .06, .3), per(math_('ADD', math_('SUBTRACT', X, Y), 100.), .06, .3)); col = mix(math_('MULTIPLY', f, .35), col, (.85, .86, .87))
    elif pat in ('grille', 'louver', 'shutter', 'corr'):
        p = {'grille': .055, 'louver': .07, 'shutter': .09, 'corr': .16}[pat]; w = Z if pat != 'corr' else math_('ADD', X, Y); f = math_('FRACT', math_('DIVIDE', math_('ADD', w, 100.), p)); k = {'grille': (.4, .62, .12), 'louver': (.55, .8, .22), 'shutter': (.0, .10, .62), 'corr': (.0, .08, .72)}[pat]; g = math_('LESS_THAN', f, k[0] if k[0] else k[1]); col = mix(g, col, tuple(x*k[2] for x in lin(c))) if pat != 'grille' else mix(g, (.10, .105, .11), (.006, .006, .007))
    if mode == 'normal':  # rounded edges plus the relief of tread plate, louvres, shutters and slightly uneven paint
        h = math_('MULTIPLY', noise(26., 3), .0006)
        if pat == 'plate': h = math_('ADD', h, math_('MULTIPLY', f, .003))
        elif pat in ('grille', 'louver', 'shutter', 'corr'): h = math_('ADD', h, math_('MULTIPLY', math_('ABSOLUTE', math_('SUBTRACT', f, .5)), .05 if pat != 'corr' else .09))
        T.nodes.remove(em); B = N('ShaderNodeBsdfPrincipled'); bv = N('ShaderNodeBevel'); bv.samples = 8; bv.inputs['Radius'].default_value = .014; bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = 1.; bu.inputs['Distance'].default_value = 1.
        L(h, bu.inputs['Height']); L(bv.outputs[0], bu.inputs['Normal']); L(bu.outputs[0], B.inputs['Normal']); L(B.outputs[0], out.inputs[0]); return T
    ao = N('ShaderNodeAmbientOcclusion'); ao.samples = 12; ao.inputs['Distance'].default_value = .55; A = ao.outputs['AO']
    low = math_('SUBTRACT', 1., ramp(Z, .25, 1.35)); n1 = noise(3.2, 6); n2 = noise(14., 5); streak = noise(5., 4, (3.2, 3.2, .25))
    grime = math_('MULTIPLY', math_('ADD', math_('MULTIPLY', low, ramp(n1, .36, .74)), math_('MULTIPLY', ramp(streak, .52, .82), .35)), .26*dirt); grime = math_('ADD', grime, math_('MULTIPLY', math_('SUBTRACT', 1., ramp(A, .25, .95)), .26*dirt)); grime = math_('MINIMUM', grime, .72)
    if mode == 'farbe':
        v = mix(grime, col, lin((104, 96, 84))); v = mix(math_('MULTIPLY', ramp(n2, .55, .8), .06*dirt), v, (.02, .02, .02)); d = N('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); I = [i for i in d.inputs if i.enabled]; I[0].default_value = 1.; L(v, I[1]); g = N('ShaderNodeCombineColor'); q = math_('ADD', math_('MULTIPLY', ramp(A, .0, .92), .62), .38); [L(q, g.inputs[i]) for i in range(3)]; L(g.outputs[0], I[2]); L([o for o in d.outputs if o.enabled][0], em.inputs[0])
    else:
        r = math_('MINIMUM', math_('ADD', math_('ADD', rough, math_('MULTIPLY', grime, .5)), math_('MULTIPLY', math_('SUBTRACT', n1, .5), .16)), 1.); g = N('ShaderNodeCombineColor'); L(ramp(A, 0., 1.), g.inputs[0]); L(math_('MAXIMUM', r, .05), g.inputs[1]); L(math_('MULTIPLY', metal, math_('SUBTRACT', 1., grime)), g.inputs[2]); L(g.outputs[0], em.inputs[0])
    return T
def _set(n, k):
    for a, b in k.items(): setattr(n, a, b)
    return n
def finish(k, out, size=1024, blend=True):
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 6; S.cycles.use_denoising = False; S.render.bake.margin = 6; S.render.bake.use_clear = True; J = []
    if not S.world: S.world = bpy.data.worlds.new('w')
    for n, L in k.parts.items():
        for o in L:
            M = o.matrix_world.copy(); o.data.transform(M)
            if M.determinant() < 0: o.data.flip_normals()
            o.matrix_world.identity(); me = o.data
            for p in me.polygons: p.use_smooth = True
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
            me.set_sharp_from_angle(angle=math.radians(o['a']))
            if len(me.polygons) > 4 and not n.endswith('_glas'): m = o.modifiers.new('w', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 60; bpy.ops.object.modifier_apply(modifier='w')
        bpy.ops.object.select_all(action='DESELECT')
        for o in L: o.select_set(True)
        bpy.context.view_layer.objects.active = L[0]
        if len(L) > 1: bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active; o.name = o.data.name = n; J.append(o)
    solid = [o for o in J if not o.name.endswith('_glas')]
    bpy.ops.object.select_all(action='DESELECT')
    for o in solid:
        o.select_set(True)
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.uv_layers.new(name='UVMap')
    bpy.context.view_layer.objects.active = solid[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0015, area_weight=0., correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0018, rotate=True, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
    mats = [m for m in bpy.data.materials if 'kit' in m]; im = {}
    # parts are baked apart from each other: only the neighbours of the same part give shade
    for mode, sz in (('farbe', size), ('orm', size//2), ('normal', size)):
        img = im[mode] = bpy.data.images.new(mode, sz, sz, alpha=False, float_buffer=False); img.colorspace_settings.name = 'sRGB' if mode == 'farbe' else 'Non-Color'
        for m in mats: T = nodes(m, mode); t = T.nodes.new('ShaderNodeTexImage'); t.image = img; T.nodes.active = t; t.select = True
        first = True
        for o in solid:
            for q in J: q.hide_render = q is not o
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; S.render.bake.use_clear = first; first = False; S.cycles.samples = 24 if mode == 'normal' else 6; bpy.ops.object.bake(type='NORMAL' if mode == 'normal' else 'EMIT')
        img.filepath_raw = f'{out}/{k.name}_{mode}.png'; img.file_format = 'PNG'; img.save()
    for q in J: q.hide_render = False
    B = bpy.data.materials.new('lack'); B.use_nodes = True; T = B.node_tree; bs = T.nodes['Principled BSDF']; a = T.nodes.new('ShaderNodeTexImage'); a.image = im['farbe']; b = T.nodes.new('ShaderNodeTexImage'); b.image = im['orm']; sp = T.nodes.new('ShaderNodeSeparateColor'); T.links.new(a.outputs[0], bs.inputs['Base Color']); T.links.new(b.outputs[0], sp.inputs[0]); T.links.new(sp.outputs[1], bs.inputs['Roughness']); c = T.nodes.new('ShaderNodeTexImage'); c.image = im['normal']; nm = T.nodes.new('ShaderNodeNormalMap'); T.links.new(c.outputs[0], nm.inputs['Color']); T.links.new(nm.outputs[0], bs.inputs['Normal']); T.links.new(sp.outputs[2], bs.inputs['Metallic'])
    G = bpy.data.materials.new('glas'); G.use_nodes = True; g = G.node_tree.nodes['Principled BSDF']; g.inputs['Base Color'].default_value = (.10, .15, .17, 1); g.inputs['Roughness'].default_value = .04; g.inputs['Alpha'].default_value = .38; G.surface_render_method = 'BLENDED'
    for o in J:
        gl = o.name.endswith('_glas'); o.data.materials.clear(); o.data.materials.append(G if gl else B)
        o.data.polygons.foreach_set('material_index', np.zeros(len(o.data.polygons), np.int32))
    json.dump(k.meta, open(f'{out}/{k.name}.json', 'w')); S['meta'] = json.dumps(k.meta)
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=f'{out}/{k.name}.glb', export_format='GLB', export_yup=True, export_apply=True, export_animations=False, use_selection=True)
    if blend: bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=f'{out}/{k.name}.blend')
    for o in J: o.data.calc_loop_triangles()
    print('OK', k.name, {o.name: len(o.data.loop_triangles) for o in J})
