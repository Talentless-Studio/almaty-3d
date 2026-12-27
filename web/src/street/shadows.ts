/** What the sun sees: two pictures of depth around the walker, a sharp one for the next steps and a wide one for the street. */
import { BufferGeometry, DepthTexture, FrontSide, LessEqualCompare, LinearFilter, Matrix4, Mesh, NoBlending, OrthographicCamera, type RawShaderMaterial, Scene, UnsignedIntType, Vector3, type WebGLRenderer, WebGLRenderTarget } from 'three';
import type { Texture, Vector4 } from 'three';

/** Everything that throws a shadow is drawn without a colour. */
export const CAST_FRAGMENT = /* glsl */ `
out vec4 fragColour;
void main() { fragColour = vec4(1.0); }
`;

interface Cascade {
  target: WebGLRenderTarget;
  camera: OrthographicCamera;
  /** half of its width, metres */
  reach: number;
  /** how far the walker may go before it is drawn again */
  slack: number;
  at: Vector3 | null;
}

/** 0..1 across the picture and in depth instead of -1..1 */
const HALF = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
/** metres from the light to the walker: every tower fits in between */
const AWAY = 900;

export class Shadows {
  /** the casters: copies of what stands in the city, with materials that only know where things are */
  readonly scene = new Scene();
  private renderer: WebGLRenderer;
  private cascades: [Cascade, Cascade];
  private sun = new Vector3();
  private stale = true;
  private uniforms: { near: { value: Texture | null }; far: { value: Texture | null }; nearAt: { value: Matrix4 }; farAt: { value: Matrix4 }; box: { value: Vector4 } };

  constructor(renderer: WebGLRenderer, size: number, uniforms: Shadows['uniforms']) {
    [this.renderer, this.uniforms] = [renderer, uniforms];
    this.scene.matrixWorldAutoUpdate = false;
    const cascade = (reach: number, slack: number): Cascade => {
      const depthTexture = new DepthTexture(size, size, UnsignedIntType);
      depthTexture.compareFunction = LessEqualCompare;
      depthTexture.minFilter = depthTexture.magFilter = LinearFilter;
      const target = new WebGLRenderTarget(size, size, { depthTexture, depthBuffer: true, stencilBuffer: false });
      // at night nobody draws it, but the shaders still want to see a picture there
      renderer.initRenderTarget(target);
      return { target, reach, slack, at: null, camera: new OrthographicCamera(-reach, reach, reach, -reach, 10, AWAY * 2) };
    };
    this.cascades = [cascade(46, 7), cascade(330, 45)];
    uniforms.near.value = this.cascades[0].target.depthTexture;
    uniforms.far.value = this.cascades[1].target.depthTexture;
    this.uniforms.box.value.set((2 * 46) / size, (2 * 330) / size, 0, 1 / size);
  }

  /** Something has been built or torn down. */
  spoil(): void {
    this.stale = true;
  }

  /** The material of a caster: shadows are pushed away from the light a little, so that nothing darkens itself. */
  static material(m: RawShaderMaterial): RawShaderMaterial {
    return Object.assign(m, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 6, blending: NoBlending, side: m.side ?? FrontSide });
  }

  add(geometry: BufferGeometry, material: RawShaderMaterial, matrix?: Matrix4): Mesh {
    const m = new Mesh(geometry, material);
    m.matrixAutoUpdate = false;
    if (matrix) {
      m.matrix.copy(matrix);
      m.matrixWorld.copy(matrix);
    }
    this.scene.add(m);
    this.stale = true;
    return m;
  }

  remove(m: Mesh): void {
    this.scene.remove(m);
    this.stale = true;
  }

  /** Draws what has changed. `bright` = is there a sun at all. */
  update(eye: Vector3, ahead: Vector3, sun: Vector3, bright: boolean): void {
    this.uniforms.box.value.z = bright ? 1 : 0;
    if (!bright) return;
    const moved = this.stale || sun.angleTo(this.sun) > 0.004;
    if (moved) this.sun.copy(sun);
    this.stale = false;
    this.cascades.forEach((c, n) => {
      // the sharp one lies in front of the walker
      const want = eye.clone().addScaledVector(ahead, n ? 60 : 24);
      if (!moved && c.at && c.at.distanceTo(want) < c.slack) return;
      this.draw(c, want, n);
    });
  }

  private draw(c: Cascade, want: Vector3, n: number): void {
    const { renderer, sun } = this;
    const { camera } = c;
    camera.up.set(0, 0, 1);
    if (Math.abs(sun.z) > 0.99) camera.up.set(0, 1, 0);
    camera.position.copy(want).addScaledVector(sun, AWAY);
    camera.lookAt(want);
    camera.updateMatrixWorld();
    // the grid of its texels stays where it is, otherwise the edges crawl
    const texel = (2 * c.reach) / c.target.width;
    const inside = want.clone().applyMatrix4(camera.matrixWorldInverse);
    const origin = new Vector3().applyMatrix4(camera.matrixWorldInverse);
    const snap = (v: number) => v - Math.round(v / texel) * texel;
    const [dx, dy] = [snap(inside.x - origin.x), snap(inside.y - origin.y)];
    const side = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    camera.position.addScaledVector(side, -dx).addScaledVector(up, -dy);
    camera.updateMatrixWorld();
    c.at = want;
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(c.target);
    renderer.clear(true, true, false);
    renderer.render(this.scene, camera);
    renderer.setRenderTarget(before);
    (n ? this.uniforms.farAt : this.uniforms.nearAt).value.copy(HALF).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
  }
}
