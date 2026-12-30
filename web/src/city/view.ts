/** From the scene to the screen: an HDR picture, the glow around bright windows, tone mapping. */
import {
  BufferAttribute, BufferGeometry, Camera, GLSL3, HalfFloatType, LinearFilter, Mesh, type PerspectiveCamera, RawShaderMaterial, RGBAFormat, Scene, type Texture, UnsignedByteType, Vector2, WebGLRenderer, WebGLRenderTarget,
} from 'three';

const FULL = /* glsl */ `
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

/**
 * The same, and how bright the picture is on the whole. From above the light is what it is;
 * somebody who steps into the shade of a house stops seeing it as dark after a moment.
 */
const FULL_LIGHT = /* glsl */ `
precision highp float;
uniform sampler2D uSmall;
uniform float uWalk;
out vec2 vUv;
flat out float vOpen;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  vOpen = 1.0;
  if (uWalk > 0.0) {
    float sum = 0.0, all = 0.0;
    for (int y = 0; y < 5; y++) for (int x = 0; x < 7; x++) {
      vec2 q = (vec2(float(x), float(y)) + 0.5) / vec2(7.0, 5.0);
      // what lies in the middle and below counts more than the sky
      float w = exp(-dot(q - vec2(0.5, 0.42), q - vec2(0.5, 0.42)) * 5.0);
      sum += w * log2(max(dot(textureLod(uSmall, q, 0.0).rgb, vec3(0.25, 0.60, 0.15)), 1e-4));
      all += w;
    }
    float bright = exp2(sum / all);
    vOpen = mix(1.0, clamp(pow(0.42 / bright, 0.45), 0.72, 1.9), uWalk);
  }
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

/** Downsampling with 13 taps (Jimenez, "Next generation post processing in Call of Duty", 2014). */
const DOWN = /* glsl */ `
precision highp float;
uniform sampler2D uFrom;
uniform vec2 uTexel;
uniform float uFirst;
in vec2 vUv;
out vec4 fragColour;
vec3 at(float x, float y) {
  vec3 c = texture(uFrom, vUv + uTexel * vec2(x, y)).rgb;
  // one broken pixel (infinity, not a number) would grow into a black square on its way down
  uvec3 bits = floatBitsToUint(c) & 0x7f800000u;
  return uFirst > 0.5 && max(bits.r, max(bits.g, bits.b)) == 0x7f800000u ? vec3(0.0) : c;
}
/** Single very bright pixels must not flicker in the glow. */
vec3 calm(vec3 c) { return uFirst > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b)) * 0.25) : c; }
void main() {
  vec3 centre = calm((at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0)) * 0.25);
  vec3 a = at(-2.0, 2.0), b = at(0.0, 2.0), c = at(2.0, 2.0);
  vec3 d = at(-2.0, 0.0), e = at(0.0, 0.0), f = at(2.0, 0.0);
  vec3 g = at(-2.0, -2.0), h = at(0.0, -2.0), i = at(2.0, -2.0);
  fragColour = vec4(centre * 0.5 + 0.125 * (calm((a + b + d + e) * 0.25) + calm((b + c + e + f) * 0.25) + calm((d + e + g + h) * 0.25) + calm((e + f + h + i) * 0.25)), 1.0);
}
`;

const UP = /* glsl */ `
precision highp float;
uniform sampler2D uFrom;
uniform sampler2D uOver;
uniform vec2 uTexel;
uniform float uMix;
in vec2 vUv;
out vec4 fragColour;
void main() {
  vec3 sum = vec3(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    float w = (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0) / 16.0;
    sum += w * texture(uFrom, vUv + uTexel * vec2(x, y)).rgb;
  }
  fragColour = vec4(mix(texture(uOver, vUv).rgb, sum, uMix), 1.0);
}
`;

const FINAL = /* glsl */ `
precision highp float;
uniform sampler2D uScene;
uniform sampler2D uGlow;
uniform float uExposure;
uniform float uStrength;
uniform float uNight;
uniform float uWalk;
in vec2 vUv;
flat in float vOpen;
out vec4 fragColour;

// AgX by Troy Sobotka, in the short form by Benjamin Wrensch (MIT), as used in Blender 4 and three.js
const mat3 AGX_IN = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
const mat3 AGX_OUT = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
vec3 agx(vec3 c) {
  c = clamp((log2(max(AGX_IN * c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 c2 = c * c, c4 = c2 * c2;
  c = 15.5 * c4 * c2 - 40.14 * c4 * c + 31.96 * c4 - 6.868 * c2 * c + 0.4298 * c2 + 0.1191 * c - 0.00232;
  // a little more contrast and colour than the neutral curve
  c = pow(max(c, 0.0), vec3(mix(mix(1.72, 1.50, uWalk), 1.36, uNight)));
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, mix(mix(1.42, 1.22, uWalk), 1.38, uNight));
  return clamp(AGX_OUT * c, 0.0, 1.0); // display values already
}

float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

void main() {
  vec3 c = texture(uScene, vUv).rgb;
  c = mix(c, texture(uGlow, vUv).rgb, uStrength);
  vec2 q = vUv - 0.5;
  c *= 1.0 - dot(q, q) * 0.42;
  c = agx(c * uExposure * vOpen);
  // one level of dithering, so that the dark sky does not band
  fragColour = vec4(c + (grain(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}
`;

const LEVELS = 6;

export class View {
  readonly renderer: WebGLRenderer;
  /** night 1, day 0 */
  night = 1;
  exposure = 3;
  /** 0 = seen from above, 1 = by somebody down in the street */
  walk = 0;
  private scene = new Scene();
  private camera = new Camera();
  private quad: Mesh;
  private target: WebGLRenderTarget;
  private down: WebGLRenderTarget[] = [];
  private up: WebGLRenderTarget[] = [];
  private shaders: Record<'down' | 'up' | 'final', RawShaderMaterial>;

  readonly lean: boolean;

  constructor(canvas: HTMLCanvasElement, { samples, lean } = { samples: 4, lean: false }) {
    this.lean = lean;
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.info.autoReset = false;
    // to ask how a shader went means to wait for the graphics card
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    const gl = this.renderer.getContext();
    // light brighter than white needs these; without them the picture is plainer, but it is there
    const type = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? HalfFloatType : UnsignedByteType;
    // the stencil keeps the roads on the ground, see city.ts; nobody reads depth or stencil afterwards, so they are not copied out
    this.target = new WebGLRenderTarget(4, 4, { samples, type, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, stencilBuffer: true, resolveDepthBuffer: false, resolveStencilBuffer: false });
    for (let i = 0; i < LEVELS; i++) {
      const make = () => new WebGLRenderTarget(4, 4, { type, format: RGBAFormat, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
      this.down.push(make());
      if (i < LEVELS - 1) this.up.push(make());
    }
    const shader = (fragmentShader: string, uniforms: Record<string, { value: unknown }>, vertexShader = FULL) => new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    this.shaders = {
      down: shader(DOWN, { uFrom: { value: null }, uTexel: { value: new Vector2() }, uFirst: { value: 0 } }),
      up: shader(UP, { uFrom: { value: null }, uOver: { value: null }, uTexel: { value: new Vector2() }, uMix: { value: 0.6 } }),
      final: shader(FINAL, { uScene: { value: null }, uGlow: { value: null }, uExposure: { value: 1 }, uStrength: { value: 0.1 }, uNight: { value: 1 }, uSmall: { value: null }, uWalk: { value: 0 } }, FULL_LIGHT),
    };
    const g = new BufferGeometry();
    g.setAttribute('none', new BufferAttribute(new Float32Array(3), 1));
    g.setDrawRange(0, 3);
    this.quad = new Mesh(g, this.shaders.final);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  /** Size of the drawing in device pixels; the canvas is stretched by CSS. */
  resize(width: number, height: number): void {
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.target.setSize(width, height);
    for (let i = 0; i < LEVELS; i++) {
      const [w, h] = [Math.max(width >> (i + 1), 2), Math.max(height >> (i + 1), 2)];
      this.down[i].setSize(w, h);
      this.up[i]?.setSize(w, h);
    }
  }

  private pass(shader: RawShaderMaterial, to: WebGLRenderTarget | null): void {
    this.quad.material = shader;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scene, this.camera);
  }

  render(scene: Scene, camera: PerspectiveCamera): void {
    const { renderer, down, up, shaders } = this;
    renderer.info.reset();
    renderer.setRenderTarget(this.target);
    renderer.clear(false, true, true);
    renderer.render(scene, camera);

    let from: Texture = this.target.texture;
    let [w, h] = [this.target.width, this.target.height];
    down.forEach((to, i) => {
      shaders.down.uniforms.uFrom.value = from;
      shaders.down.uniforms.uTexel.value.set(1 / w, 1 / h);
      shaders.down.uniforms.uFirst.value = i === 0 ? 1 : 0;
      this.pass(shaders.down, to);
      from = to.texture;
      [w, h] = [to.width, to.height];
    });
    for (let i = LEVELS - 2; i >= 0; i--) {
      shaders.up.uniforms.uFrom.value = from;
      shaders.up.uniforms.uOver.value = down[i].texture;
      shaders.up.uniforms.uTexel.value.set(1 / down[i + 1].width, 1 / down[i + 1].height);
      this.pass(shaders.up, up[i]);
      from = up[i].texture;
    }
    const f = shaders.final.uniforms;
    f.uScene.value = this.target.texture;
    f.uGlow.value = from;
    f.uExposure.value = this.exposure;
    f.uStrength.value = 0.05 + 0.15 * this.night;
    f.uNight.value = this.night;
    f.uSmall.value = down[LEVELS - 1].texture;
    f.uWalk.value = this.walk * (1 - 0.75 * this.night);
    this.pass(shaders.final, null);
  }
}
