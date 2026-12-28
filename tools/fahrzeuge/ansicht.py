"""python ansicht.py GLB OUT.png AZ EL [W H]  -  test render; parts are placed as in the game rest position"""
import bpy, sys, math, json, os
from mathutils import Vector
g, out, az, el = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]); W, H = (int(sys.argv[5]), int(sys.argv[6])) if len(sys.argv) > 6 else (900, 600)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=g); S = bpy.context.scene; n = os.path.basename(g)[:-4]; O = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
mf = g[:-4]+'.json'; m = json.load(open(mf)) if os.path.exists(mf) else {}
def put(k, x=0, y=0, z=0, rx=0):
    for q in (k, k+'_glas'):
        if q in O: O[q].location = (x, y, z); O[q].rotation_mode = 'XYZ'; O[q].rotation_euler = (rx, 0, 0)
def copy(k, x, y, z, side=0):
    o = O[k].copy(); S.collection.objects.link(o); o.location = (x, y, z)
for k, L in m.get('wheels', {}).items():
    for x, y, r in L: copy(k, x, y, r)
    O[k].hide_render = True; O[k].location = (0, 0, -99)
if n == 'treppe':
    fy, fz = m['foot']; u, r, N = m['run'], m['rise'], 11; put('mitte', 0, fy+5*u, fz+5*r); put('oben', 0, fy+10*u, fz+10*r); put('plattform', 0, fy+22*u, fz+22*r)
if n == 'foerderband': y, z = m['pivot']; put('ausleger', m['x'], y, z, math.radians(8))
if n == 'containerwagen': put('container', 0, 0, .50)
if n == 'lader': put('bruecke', 0, m['bridge'], 3.0); put('plattform', 0, m['main'], 1.6); put('strebe', 0, 0, -9)
if n == 'catering': put('koffer', 0, m['body'], 1.35); put('strebe', 0, 0, -9)
if n == 'tankwagen': put('buehne', *m['lift'][:1], m['lift'][1], 1.2) if 0 else put('buehne', 0, .95, 1.25); put('strebe', 0, 0, -9)
if n == 'wcwagen': put('buehne', 0, -2.45, .8)
if n == 'person': [put(k, i*1.1-2, 0, 0) for i, k in enumerate(('lotse', 'lader', 'techniker', 'huetchen', 'keil'))]
bpy.context.view_layer.update(); P = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == 'MESH' and o.location.z > -8 for c in o.bound_box]; lo = Vector(min(p[i] for p in P) for i in range(3)); hi = Vector(max(p[i] for p in P) for i in range(3)); c = (lo+hi)/2; R = (hi-lo).length/2; print('SIZE', n, [round(v, 2) for v in lo], [round(v, 2) for v in hi])
bpy.ops.mesh.primitive_plane_add(size=300); f = bpy.context.object; M = bpy.data.materials.new('b'); M.use_nodes = True; M.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.33, .33, .32, 1); f.data.materials.append(M)
a, e = math.radians(az), math.radians(el); d = Vector((math.sin(a)*math.cos(e), math.cos(a)*math.cos(e), math.sin(e))); cd = bpy.data.cameras.new('c'); cd.lens = 55; cam = bpy.data.objects.new('c', cd); S.collection.objects.link(cam); cam.location = c+d*R*2.55; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); S.camera = cam
l = bpy.data.lights.new('s', 'SUN'); l.energy = 3.2; l.angle = .02; o = bpy.data.objects.new('s', l); S.collection.objects.link(o); o.rotation_euler = (math.radians(48), 0, math.radians(az+180+38) * -1 + 0)
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .74, .9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
S.render.engine = 'CYCLES'; S.cycles.samples = 14; S.cycles.use_denoising = True; S.render.resolution_x, S.render.resolution_y = W, H; S.view_settings.view_transform = 'Standard'; S.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
