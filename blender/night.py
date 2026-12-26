"""A winter night for the imported city: materials, moon, sky and the camera of docs/blender.png.

    blender --background --python blender/night.py -- docs/blender.png
    blender --background --python blender/night.py -- /tmp/test.png --size 540 960 --samples 16
"""

import math
import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.append(str(Path(__file__).resolve().parent))
from import_almaty import import_city  # noqa: E402


class Graph:
    """Shader nodes written as expressions."""

    def __init__(self, tree):
        self.tree = tree

    def node(self, kind, *inputs, out=0, **props):
        n = self.tree.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        for i, v in enumerate(inputs):
            self.put(n.inputs[i], v)
        return n.outputs[out] if len(n.outputs) else None

    def put(self, socket, v):
        if v is None:
            return
        if isinstance(v, bpy.types.NodeSocket):
            self.tree.links.new(v, socket)
        else:
            socket.default_value = v

    def math(self, op, a, b=None, c=None, clamp=False):
        return self.node("ShaderNodeMath", a, b, c, operation=op, use_clamp=clamp)

    def ramp(self, v, lo, hi, a=0.0, b=1.0):
        return self.node("ShaderNodeMapRange", v, lo, hi, a, b, interpolation_type="SMOOTHSTEP")

    def mix(self, f, a, b):
        n = self.tree.nodes.new("ShaderNodeMix")
        n.data_type = "RGBA"
        for name, v in (("Factor_Float", f), ("A_Color", a), ("B_Color", b)):
            self.put(next(s for s in n.inputs if s.identifier == name), v)
        return next(s for s in n.outputs if s.identifier == "Result_Color")

    def attribute(self, name):
        return self.node("ShaderNodeAttribute", attribute_name=name, out=2)

    def xyz(self, v):
        n = self.tree.nodes.new("ShaderNodeSeparateXYZ")
        self.put(n.inputs[0], v)
        return n.outputs


HAZE = (0.030, 0.045, 0.095, 1)
GLOW = (0.150, 0.075, 0.045, 1)


def _haze(g, shader):
    """Air that is thicker near the ground and warm over the city."""
    distance = g.node("ShaderNodeCameraData", out=2)
    z = g.xyz(g.node("ShaderNodeNewGeometry", out=0))[2]
    low = g.math("EXPONENT", g.math("DIVIDE", g.math("SUBTRACT", 750.0, z), 700.0))
    thick = g.math("MULTIPLY", g.math("ADD", g.math("MULTIPLY", low, 0.00006), 0.000009), distance)
    amount = g.math("SUBTRACT", 1.0, g.math("EXPONENT", g.math("MULTIPLY", thick, -1.0)))
    colour = g.mix(g.ramp(z, 700.0, 1700.0), GLOW, HAZE)
    emission = g.node("ShaderNodeEmission", colour, 1.0)
    return g.node("ShaderNodeMixShader", amount, shader, emission)


def _material(name, build):
    m = bpy.data.materials.new(name)
    m.node_tree.nodes.clear()
    g = Graph(m.node_tree)
    g.node("ShaderNodeOutputMaterial", _haze(g, build(g)))
    return m


def _terrain(g):
    geometry = g.tree.nodes.new("ShaderNodeNewGeometry")
    x, y, z = g.xyz(geometry.outputs[0])
    steep = g.xyz(geometry.outputs[1])[2]
    noise = g.node("ShaderNodeTexNoise", geometry.outputs[0], None, 0.0022, 6.0, 0.6)
    ragged = g.math("MULTIPLY", g.math("SUBTRACT", noise, 0.5), 900.0)
    height = g.math("ADD", z, ragged)
    rock = g.ramp(steep, 0.62, 0.80, 1.0, 0.0)
    snow = g.mix(rock, (0.72, 0.80, 0.92, 1), (0.055, 0.06, 0.075, 1))
    # Tian Shan spruce between 1500 and 2800 m
    wood = g.math("MULTIPLY", g.ramp(height, 1350.0, 1650.0), g.ramp(height, 2500.0, 2850.0, 1.0, 0.0))
    fine = g.node("ShaderNodeTexNoise", geometry.outputs[0], None, 0.02, 4.0, 0.6)
    wood = g.math("MULTIPLY", wood, g.ramp(fine, 0.42, 0.58))
    colour = g.mix(g.math("MULTIPLY", wood, 0.85), snow, (0.02, 0.035, 0.04, 1))
    town = g.ramp(z, 950.0, 1300.0)
    colour = g.mix(town, (0.10, 0.12, 0.17, 1), colour)
    return g.node("ShaderNodeBsdfDiffuse", colour, 1.0)


def _windows(g):
    u, v, _ = g.xyz(g.node("ShaderNodeUVMap", uv_map="UVMap"))
    rand, roof, kind = g.attribute("rand"), g.attribute("roof"), g.attribute("kind")
    house = g.math("LESS_THAN", kind, 0.5)
    u, v = g.math("DIVIDE", u, 3.1), g.math("DIVIDE", v, 3.0)
    cell = g.node("ShaderNodeCombineXYZ", g.math("FLOOR", u), g.math("FLOOR", v), g.math("MULTIPLY", rand, 997.0))
    dice = g.tree.nodes.new("ShaderNodeTexWhiteNoise")
    dice.noise_dimensions = "3D"
    g.put(dice.inputs["Vector"], cell)
    chance = g.math("ADD", 0.16, g.math("MULTIPLY", rand, 0.30))
    lit = g.math("LESS_THAN", dice.outputs[0], chance)
    fu, fv = g.math("FRACT", u), g.math("FRACT", v)
    pane = g.math("MULTIPLY", g.math("COMPARE", fu, 0.5, 0.27), g.math("COMPARE", fv, 0.55, 0.25))
    pane = g.math("MULTIPLY", pane, g.math("GREATER_THAN", v, 0.0))
    on = g.math("MULTIPLY", g.math("MULTIPLY", lit, pane), g.math("SUBTRACT", 1.0, roof))
    tint = g.xyz(dice.outputs[1])
    colour = g.mix(g.ramp(tint[0], 0.55, 0.95), (1.0, 0.50, 0.17, 1), (0.75, 0.85, 1.0, 1))
    power = g.math("MULTIPLY", on, g.math("ADD", 2.0, g.math("MULTIPLY", tint[1], 5.0)))
    power = g.math("MULTIPLY", power, g.math("SUBTRACT", 1.0, g.math("MULTIPLY", house, 0.45)))
    wall = g.mix(rand, (0.09, 0.09, 0.11, 1), (0.22, 0.19, 0.18, 1))
    body = g.node("ShaderNodeBsdfDiffuse", g.mix(roof, wall, (0.42, 0.48, 0.60, 1)), 1.0)
    return g.node("ShaderNodeAddShader", body, g.node("ShaderNodeEmission", colour, power))


def _road(g):
    u = g.xyz(g.node("ShaderNodeUVMap", uv_map="UVMap"))[0]
    kind = g.attribute("road_class")
    lamp = g.math("ABSOLUTE", g.math("SUBTRACT", g.math("FRACT", g.math("DIVIDE", u, 34.0)), 0.5))
    pool = g.ramp(lamp, 0.0, 0.42, 1.0, 0.25)
    rank = g.ramp(kind, 1.5, 6.0, 1.0, 0.13)
    power = g.math("MULTIPLY", g.math("MULTIPLY", pool, rank), 2.4)
    colour = g.mix(g.ramp(kind, 2.0, 5.0), (1.0, 0.56, 0.22, 1), (1.0, 0.44, 0.13, 1))
    body = g.node("ShaderNodeBsdfDiffuse", (0.05, 0.05, 0.06, 1), 1.0)
    return g.node("ShaderNodeAddShader", body, g.node("ShaderNodeEmission", colour, power))


def _flat(colour):
    return lambda g: g.node("ShaderNodeBsdfDiffuse", colour, 1.0)


def night_materials():
    return {
        "terrain": _material("Almaty terrain", _terrain),
        "buildings": _material("Almaty windows", _windows),
        "roads": _material("Almaty roads", _road),
        "water": _material("Almaty ice", _flat((0.05, 0.10, 0.17, 1))),
        "parks": _material("Almaty parks", _flat((0.10, 0.13, 0.17, 1))),
    }


def night_sky():
    world = bpy.data.worlds.new("Almaty night")
    bpy.context.scene.world = world
    world.node_tree.nodes.clear()
    g = Graph(world.node_tree)
    up = g.xyz(g.node("ShaderNodeTexCoord", out=0))[2]
    low = g.mix(g.ramp(up, 0.0, 0.10), (0.085, 0.075, 0.105, 1), (0.030, 0.048, 0.105, 1))
    colour = g.mix(g.ramp(up, 0.08, 0.55), low, (0.004, 0.007, 0.022, 1))
    g.node("ShaderNodeOutputWorld", g.node("ShaderNodeBackground", colour, 1.0))

    moon = bpy.data.objects.new("Moon", bpy.data.lights.new("Moon", "SUN"))
    moon.data.color, moon.data.energy, moon.data.angle = (0.62, 0.75, 1.0), 0.85, 0.02
    moon.rotation_euler = Vector((0.80, -0.35, -0.52)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(moon)


def camera(position, target, vertical_fov=24.0):
    data = bpy.data.cameras.new("Camera")
    data.sensor_fit = "VERTICAL"
    data.angle = math.radians(vertical_fov)
    data.clip_start, data.clip_end = 5, 90000
    obj = bpy.data.objects.new("Camera", data)
    obj.location = position
    obj.rotation_euler = (Vector(target) - Vector(position)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.scene.camera = obj
    return obj


def bloom(threshold=1.0, strength=0.35):
    tree = bpy.data.node_groups.new("Almaty bloom", "CompositorNodeTree")
    bpy.context.scene.compositing_node_group = tree
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    layers, glare, out = (tree.nodes.new(k) for k in ("CompositorNodeRLayers", "CompositorNodeGlare", "NodeGroupOutput"))
    glare.inputs["Type"].default_value = "Bloom"
    glare.inputs["Threshold"].default_value = threshold
    glare.inputs["Strength"].default_value = strength
    glare.inputs["Size"].default_value = 0.5
    tree.links.new(layers.outputs["Image"], glare.inputs["Image"])
    tree.links.new(glare.outputs["Image"], out.inputs[0])


def main(argv):
    import argparse

    p = argparse.ArgumentParser(prog="night.py")
    p.add_argument("output")
    p.add_argument("--size", nargs=2, type=int, default=(1080, 1920))
    p.add_argument("--samples", type=int, default=64)
    p.add_argument("--eye", nargs=3, type=float, default=(-2600, 8200, 1750))
    p.add_argument("--look", nargs=3, type=float, default=(900, -6000, 1230))
    p.add_argument("--fov", type=float, default=24)
    p.add_argument("--exposure", type=float, default=0.6)
    a = p.parse_args(argv)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    t = time.perf_counter()
    import_city(materials=night_materials())
    print(f"imported in {time.perf_counter() - t:.1f} s")
    night_sky()
    camera(a.eye, a.look, a.fov)
    bloom()
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = a.samples
    scene.render.resolution_x, scene.render.resolution_y = a.size
    scene.render.filepath = str(Path(a.output).resolve())
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = a.exposure
    t = time.perf_counter()
    bpy.ops.render.render(write_still=True)
    print(f"rendered in {time.perf_counter() - t:.1f} s")


if __name__ == "__main__":
    main(sys.argv[sys.argv.index("--") + 1 :])
