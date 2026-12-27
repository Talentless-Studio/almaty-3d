/**
 * Trees from far away: every shape is drawn once from eight sides, and what stands farther off is
 * one of these pictures on a board. They hold no colours, only what is wood, snow or leaf and
 * which way it looks, so that hours and seasons change without drawing them again.
 */
import { BufferAttribute, BufferGeometry, Camera, DoubleSide, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, RawShaderMaterial, RGBAFormat, Scene, type Texture, UnsignedByteType, Vector4, type WebGLRenderer, WebGLRenderTarget } from 'three';
import type { Source } from '../city/warm.ts';
import { TREE_BAKE_FRAGMENT, TREE_BAKE_VERTEX } from './treeglsl.ts';
import type { Grown } from './treegrow.ts';
import type { Sprays } from './treesprays.ts';

/** From how many sides; the shader knows the same number. */
export const SIDES = 8;
const [ACROSS, DOWN] = [4, SIDES / 4];

export interface Far {
  /** wood, snow, sideways, light from the sky; all of it times wood + snow */
  wood: Texture;
  /** leaves, how bright, sideways, upwards; all of it times leaves */
  leaf: Texture;
  /** where the pictures of a shape are, 0..1: left, the line of the feet, width of one */
  tiles: Vector4[];
  /** metres: half the width of a picture, its upper edge over the foot; texels of a metre; how far it goes under the foot */
  sizes: Vector4[];
  /** size of a texel, 0..1 */
  texel: [number, number];
  /** Draws the pictures of one shape; true when there is nothing left to do. */
  draw: () => boolean;
}

const COPY_VERTEX = /* glsl */ `
precision highp float;
uniform vec4 uTo;         // left, bottom, width, height of all sides together, 0..1
out vec2 vUv;
void main() {
  vUv = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  gl_Position = vec4((uTo.xy + vUv * uTo.zw) * 2.0 - 1.0, 0.0, 1.0);
}
`;
const COPY_FRAGMENT = /* glsl */ `
precision highp float;
precision highp int;
uniform sampler2D uFrom;
uniform vec4 uPart;       // the share of the big picture that is used, size of its texel
in vec2 vUv;
out vec4 fragColour;
void main() {
  float x = vUv.x * ${SIDES}.0, k = min(floor(x), ${SIDES - 1}.0);
  vec2 p = (vec2(mod(k, ${ACROSS}.0), floor(k / ${ACROSS}.0)) + vec2(x - k, vUv.y)) / vec2(${ACROSS}.0, ${DOWN}.0) * uPart.xy;
  // four texels by four become one
  fragColour = (texture(uFrom, p + uPart.zw * vec2(-1.0, -1.0)) + texture(uFrom, p + uPart.zw * vec2(1.0, -1.0)) + texture(uFrom, p + uPart.zw * vec2(-1.0, 1.0)) + texture(uFrom, p + uPart.zw * vec2(1.0, 1.0))) * 0.25;
}
`;

const FINER = 4;
const EDGE = 3;

/** What takes the pictures, see city/warm.ts. */
export const FAR_BAKES: Source[] = [[TREE_BAKE_VERTEX, TREE_BAKE_FRAGMENT], [TREE_BAKE_VERTEX, TREE_BAKE_FRAGMENT, { LEAVES: '' }], [COPY_VERTEX, COPY_FRAGMENT]];

export function far(renderer: WebGLRenderer, grown: Grown[], bodies: InstancedBufferGeometry[], pictures: Sprays, perMetre: [number, number], phone: boolean): Far {
  const width = 2048;
  // ---- eight sides of a shape next to each other, the tallest first, in the first row that has room for them
  const plans = grown.map((g, n) => {
    const half = g.half + 0.15;
    const [foot, tall] = [0.3, g.tall + 0.45];
    const sharp = Math.min(phone ? 12 : 16, (width / SIDES - 2 * EDGE) / (2 * half)) * (g.tall < 7 ? 1.4 : 1);
    return { n, half, foot, tall, sharp, w: Math.ceil(2 * half * sharp) + 2 * EDGE, h: Math.ceil(tall * sharp) + 2 * EDGE, x: 0, y: 0 };
  });
  const rows: { x: number; y: number }[] = [];
  let top = 0;
  for (const p of [...plans].sort((a, b) => b.h - a.h)) {
    let row = rows.find((r) => r.x + p.w * SIDES <= width);
    if (!row) {
      rows.push((row = { x: 0, y: top }));
      top += p.h;
    }
    [p.x, p.y] = [row.x, row.y];
    row.x += p.w * SIDES;
  }
  const height = Math.ceil(top / 32) * 32;
  const options = { format: RGBAFormat, type: UnsignedByteType, colorSpace: NoColorSpace } as const;
  const targets = [0, 1].map(() => {
    const t = new WebGLRenderTarget(width, height, { ...options, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
    (t.texture as Texture & { mipmapsAutoUpdate: boolean }).mipmapsAutoUpdate = false;
    renderer.initRenderTarget(t);
    renderer.setRenderTarget(t);
    renderer.setClearColor(0, 0);
    renderer.clear();
    return t;
  });
  renderer.setRenderTarget(null);
  const big = new WebGLRenderTarget(Math.max(...plans.map((p) => p.w)) * ACROSS * FINER, Math.max(...plans.map((p) => p.h)) * DOWN * FINER, { ...options, minFilter: LinearFilter, magFilter: LinearFilter });

  const uniforms = { uSprays: { value: pictures.texture }, uPerMetre: { value: perMetre }, uSpecies: { value: 0 }, uPixel: { value: 0 } };
  const bake = [{}, { LEAVES: '' }].map((defines) => new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: TREE_BAKE_VERTEX, fragmentShader: TREE_BAKE_FRAGMENT, uniforms, defines, side: DoubleSide }));
  const copy = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: COPY_VERTEX, fragmentShader: COPY_FRAGMENT, uniforms: { uFrom: { value: big.texture }, uTo: { value: new Vector4() }, uPart: { value: new Vector4() } }, depthTest: false, depthWrite: false });
  const quad = new BufferGeometry();
  quad.setAttribute('none', new BufferAttribute(new Float32Array(4), 1));
  quad.setIndex([0, 1, 2, 2, 1, 3]);
  const [scene, camera] = [new Scene(), new Camera()];
  const mesh = new Mesh<BufferGeometry, RawShaderMaterial>(quad, copy);
  mesh.frustumCulled = false;
  scene.add(mesh);

  let next = 0;
  const draw = () => {
    if (next >= plans.length) return true;
    const last = next === plans.length - 1;
    const p = plans[next];
    const before = renderer.getRenderTarget();
    const body = new InstancedBufferGeometry();
    for (const [name, a] of Object.entries(bodies[next].attributes)) if (!name.startsWith('aSpot') && !name.startsWith('aLook')) body.setAttribute(name, a);
    body.setIndex(bodies[next].index);
    // where the foot of each side stands in the big picture, and how large a metre is there
    const [tile, way] = [new Float32Array(SIDES * 4), new Float32Array(SIDES)];
    for (let k = 0; k < SIDES; k++) {
      const [i, j] = [k % ACROSS, Math.floor(k / ACROSS)];
      tile.set([((i + 0.5) * p.w * FINER * 2) / big.width - 1, ((j * p.h + EDGE + p.foot * p.sharp) * FINER * 2) / big.height - 1, (p.sharp * FINER * 2) / big.width, (p.sharp * FINER * 2) / big.height], k * 4);
      way[k] = (k / SIDES) * 2 * Math.PI;
    }
    body.setAttribute('aTile', new InstancedBufferAttribute(tile, 4));
    body.setAttribute('aWay', new InstancedBufferAttribute(way, 1));
    body.instanceCount = SIDES;
    uniforms.uSpecies.value = grown[next].species;
    uniforms.uPixel.value = 1 / (p.sharp * FINER);
    targets.forEach((target, n) => {
      renderer.setRenderTarget(big);
      renderer.setClearColor(0, 0);
      renderer.clear();
      [mesh.geometry, mesh.material] = [body, bake[n]];
      bake[n].uniformsNeedUpdate = true;
      renderer.render(scene, camera);
      copy.uniforms.uTo.value.set(p.x / width, p.y / height, (p.w * SIDES) / width, p.h / height);
      copy.uniforms.uPart.value.set((p.w * ACROSS * FINER) / big.width, (p.h * DOWN * FINER) / big.height, 1 / big.width, 1 / big.height);
      copy.uniformsNeedUpdate = true;
      [mesh.geometry, mesh.material] = [quad, copy];
      (target.texture as Texture & { mipmapsAutoUpdate: boolean }).mipmapsAutoUpdate = last;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    });
    renderer.setRenderTarget(before);
    // the arrays belong to the trees nearby: only what is new here goes
    for (const name of Object.keys(body.attributes)) if (name !== 'aTile' && name !== 'aWay') body.deleteAttribute(name);
    body.setIndex(null);
    body.dispose();
    next++;
    if (last) {
      big.dispose();
      quad.dispose();
      for (const m of [...bake, copy]) m.dispose();
    }
    return last;
  };
  return {
    wood: targets[0].texture,
    leaf: targets[1].texture,
    tiles: plans.map((p) => new Vector4(p.x / width, (p.y + EDGE + p.foot * p.sharp) / height, p.w / width, 0)),
    sizes: plans.map((p) => new Vector4(p.half, p.tall - p.foot, p.sharp, p.foot)),
    texel: [1 / width, 1 / height],
    draw,
  };
}
