/**
 * Bark, painted once by the graphics card: a metre around the trunk, two metres up.
 *
 *   red, green  slope around and up
 *   blue        height, 0 in a furrow
 *   alpha       how bright it is
 */
import { BufferAttribute, BufferGeometry, Camera, GLSL3, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, RawShaderMaterial, RepeatWrapping, RGBAFormat, Scene, type Texture, UnsignedByteType, WebGLArrayRenderTarget, type WebGLRenderer } from 'three';
import type { Source } from '../city/warm.ts';

/** Elm, oak and poplar; birch; spruce and apple. The shader in treeglsl.ts knows the same numbers. */
export const BARKS = 3;
/** the steepest slope that the picture can hold */
export const STEEP = 2.5;

const VERTEX = /* glsl */ `
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
precision highp int;
uniform float uSort;
uniform float uTexel;
in vec2 vUv;
out vec4 fragColour;

float hash(vec2 p, float s) {
  uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y ^ uint(int(s) * 668265263)) * 1597334673u;
  n ^= n >> 15; n *= 2246822519u; n ^= n >> 13;
  return float(n >> 8) / 16777215.0;
}
/** Noise that repeats after \`per\` cells. */
float soft(vec2 uv, vec2 per, float s) {
  vec2 p = uv * per, i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 a = mod(i, per), b = mod(i + 1.0, per);
  return mix(mix(hash(a, s), hash(vec2(b.x, a.y), s), f.x), mix(hash(vec2(a.x, b.y), s), hash(b, s), f.x), f.y);
}
float cloud(vec2 uv, vec2 per, float s) { return soft(uv, per, s) * 0.55 + soft(uv, per * 2.0, s + 1.0) * 0.29 + soft(uv, per * 4.0, s + 2.0) * 0.16; }
/** Thin lines where the noise crosses its middle: cracks that branch and end. */
float crack(vec2 uv, vec2 per, float s) { return abs(soft(uv, per, s) * 2.0 - 1.0); }
/** Distance to the nearest and to the second nearest of random points, number of the nearest. */
vec3 cells(vec2 uv, vec2 per, float s) {
  vec2 p = uv * per, i = floor(p), f = fract(p);
  vec3 best = vec3(9.0, 9.0, 0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = vec2(float(x), float(y));
    vec2 id = mod(i + c, per);
    float l = length(c + vec2(hash(id, s), hash(id, s + 1.0)) - f);
    if (l < best.x) best = vec3(l, best.x, hash(id, s + 2.0)); else if (l < best.y) best.y = l;
  }
  return best;
}

/** Height in millimetres and brightness. */
vec2 at(vec2 uv) {
  int sort = int(uSort + 0.5);
  if (sort == 0) {
    // ridges that part and meet again; between them lie furrows, long and pointed at both ends
    vec2 q = uv + vec2(0.050 * (cloud(uv, vec2(5.0, 4.0), 1.0) - 0.5) + 0.016 * (cloud(uv, vec2(22.0, 16.0), 5.0) - 0.5), 0.05 * (cloud(uv, vec2(9.0, 5.0), 9.0) - 0.5));
    vec3 c = cells(q, vec2(17.0, 4.0), 11.0), e = cells(q + 0.37, vec2(33.0, 11.0), 13.0);
    float rough = cloud(uv, vec2(38.0, 30.0), 17.0) - 0.5, grit = soft(uv, vec2(230.0, 200.0), 51.0), patch_ = cloud(uv, vec2(9.0, 7.0), 61.0);
    float ridge = 1.0 - (0.38 + 0.36 * c.z) * smoothstep(0.02, 0.62, c.y - c.x + rough * 0.50);
    // smaller ones on the ridges, and hair cracks
    ridge *= 1.0 - (0.25 + 0.40 * e.z) * smoothstep(0.08, 0.66, e.y - e.x + rough * 0.5);
    float fine = 1.0 - exp(-crack(q + 0.6, vec2(64.0, 30.0), 31.0) * 5.0), broken = 1.0 - exp(-crack(q + 0.2, vec2(19.0, 40.0), 41.0) * 9.0);
    float h = ridge * (0.70 + 0.18 * fine + 0.12 * broken) + 0.06 * grit;
    return vec2(h * 16.0, 0.20 + 0.56 * ridge * (0.60 + 0.26 * fine + 0.14 * broken) * (0.70 + 0.60 * patch_) + 0.14 * (grit - 0.5) + 0.16 * rough);
  }
  if (sort == 1) {
    // white paper that peels around the trunk
    float broad = cloud(uv, vec2(3.0, 9.0), 1.0), sheet = soft(uv + vec2(0.0, 0.012 * broad), vec2(3.0, 84.0), 4.0);
    float white = 0.80 + 0.22 * (broad - 0.5) + 0.12 * (sheet - 0.5) + 0.06 * (soft(uv, vec2(40.0, 300.0), 8.0) - 0.5);
    float h = 0.6 + 0.25 * sheet;
    // short dashes across, thick ones and hair lines
    for (int k = 0; k < 2; k++) {
      vec2 per = k == 0 ? vec2(9.0, 40.0) : vec2(16.0, 96.0);
      vec2 p = uv * per, i = floor(p);
      float shift = hash(vec2(mod(i.x, per.x), 3.0), 14.0 + float(k));
      p.y += shift * per.y;
      i.y = floor(p.y);
      vec2 id = mod(i, per), f = fract(p) - 0.5;
      float r = hash(id, 17.0 + float(k)), s = hash(id, 20.0 + float(k)), t = hash(id, 23.0 + float(k));
      f += vec2((s - 0.5) * 0.4, (t - 0.5) * 0.6);
      float dash = step(0.50, r) * smoothstep(1.0, 0.55, length(f / vec2(0.10 + 0.34 * s * t, k == 0 ? 0.05 + 0.06 * t : 0.10)));
      white = mix(white, 0.30, dash * (0.35 + 0.5 * t));
      h += 0.3 * dash;
    }
    // black brows over the places where branches have been, no two alike
    vec2 o = uv * vec2(3.0, 6.0), j = floor(o), g = fract(o);
    vec2 id = mod(j, vec2(3.0, 6.0));
    float r = hash(id, 27.0);
    if (r > 0.45) {
      vec2 d = g - vec2(0.36 + 0.28 * hash(id, 28.0), 0.40 + 0.24 * hash(id, 29.0));
      float bend = hash(id, 31.0), size = 0.45 + 0.55 * hash(id, 30.0);
      d.y += (0.35 + 0.5 * bend) * abs(d.x) + 0.5 * bend * d.x * d.x;
      float ragged = (cloud(uv, vec2(30.0, 44.0), 33.0) - 0.5) * 0.55 + (soft(uv, vec2(120.0, 60.0), 37.0) - 0.5) * 0.22;
      float lens = smoothstep(0.08, -0.06, length(d / vec2(0.34, 0.075 + 0.10 * bend) / size) * 0.55 - 0.5 + ragged);
      white = mix(white, 0.05 + 0.10 * soft(uv, vec2(50.0, 90.0), 35.0), lens);
      h = mix(h, 0.1 + 1.6 * cloud(uv, vec2(22.0, 40.0), 36.0), lens);
    }
    return vec2(h * 2.2, white);
  }
  // thin scales of all sizes that lift at an edge
  vec2 q = uv + 0.045 * (vec2(cloud(uv, vec2(7.0, 12.0), 3.0), cloud(uv, vec2(7.0, 12.0), 7.0)) - 0.5) + 0.010 * (vec2(cloud(uv, vec2(40.0, 70.0), 73.0), cloud(uv, vec2(40.0, 70.0), 77.0)) - 0.5);
  float loose = cloud(uv, vec2(6.0, 11.0), 53.0);
  vec3 c = cells(q, vec2(15.0, 19.0), 13.0), e = cells(q + 0.3, vec2(34.0, 47.0), 23.0);
  float gap = smoothstep(0.0, 0.05 + 0.34 * loose, c.y - c.x), little = smoothstep(0.0, 0.05 + 0.30 * loose, e.y - e.x);
  float up = soft(q, vec2(15.0, 38.0), 63.0);
  float h = gap * (0.30 + 0.30 * c.z + 0.18 * up) + little * (0.10 + 0.16 * e.z);
  return vec2(h * 6.0, 0.20 + 0.34 * gap * (0.55 + 0.75 * c.z) + 0.22 * little * (0.3 + 0.7 * e.z) + 0.12 * (soft(uv, vec2(170.0, 260.0), 43.0) - 0.5) + 0.12 * (loose - 0.5));
}

void main() {
  vec2 e = vec2(uTexel, 0.0);
  vec2 here = at(vUv);
  // millimetres on metres: the picture is one metre wide and two high
  vec2 slope = vec2(at(fract(vUv + e.xy)).x - at(fract(vUv - e.xy)).x, (at(fract(vUv + e.yx)).x - at(fract(vUv - e.yx)).x) * 0.5) / (2.0 * uTexel) * 0.001;
  fragColour = clamp(vec4(slope / ${(2 * STEEP).toFixed(1)} + 0.5, here.x / (uSort < 0.5 ? 16.5 : uSort < 1.5 ? 4.0 : 6.5), here.y), 0.0, 1.0);
}
`;

/** What draws it, see city/warm.ts. */
export const BARK_BAKES: Source[] = [[VERTEX, FRAGMENT]];

/** A picture for every kind of bark, `size` texels wide and high. */
export function bark(renderer: WebGLRenderer, size: number): Texture {
  const target = new WebGLArrayRenderTarget(size, size, BARKS, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false, colorSpace: NoColorSpace });
  const t = target.texture as Texture & { mipmapsAutoUpdate: boolean };
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const g = new BufferGeometry();
  g.setAttribute('none', new BufferAttribute(new Float32Array(3), 1));
  g.setDrawRange(0, 3);
  const material = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uSort: { value: 0 }, uTexel: { value: 1 / size } }, depthTest: false, depthWrite: false });
  const [scene, camera] = [new Scene(), new Camera()];
  const quad = new Mesh(g, material);
  quad.frustumCulled = false;
  scene.add(quad);
  const before = renderer.getRenderTarget();
  for (let i = 0; i < BARKS; i++) {
    t.mipmapsAutoUpdate = i === BARKS - 1;
    material.uniforms.uSort.value = i;
    material.uniformsNeedUpdate = true;
    renderer.setRenderTarget(target, i);
    renderer.render(scene, camera);
  }
  renderer.setRenderTarget(before);
  g.dispose();
  material.dispose();
  return t;
}
