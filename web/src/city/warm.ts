/**
 * Shaders are compiled beside the main thread and before they are needed: a program that is drawn
 * with for the first time stops the picture until it is ready, and the streets have forty of them.
 */
import { BufferGeometry, Camera, GLSL3, type InstancedBufferGeometry, type Material, Mesh, type Object3D, RawShaderMaterial, Scene, type WebGLRenderer } from 'three';

/** Vertex shader, fragment shader, defines: what tells one program from another. */
export type Source = readonly [vertex: string, fragment: string, defines?: Record<string, string>];

export async function warm(renderer: WebGLRenderer, materials: Iterable<Material>): Promise<void> {
  const stage = new Scene();
  const nothing = new BufferGeometry();
  for (const m of materials) stage.add(new Mesh(nothing, m));
  await renderer.compileAsync(stage, new Camera());
}

/** Materials for shaders that somebody will use later. */
export const scouts = (sources: readonly Source[]): RawShaderMaterial[] =>
  sources.map(([vertexShader, fragmentShader, defines = {}]) => new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, defines }));

/**
 * A graphics card finishes a shader only when something is drawn with it for the first time, and that can take
 * as long as ten pictures. So while the camera still stands above the street, nothing is drawn there but what has
 * been drawn before and one new material a picture.
 */
export class Thaw {
  readonly scenes: Object3D[];
  private known = new WeakSet<Material>();
  private before = 0;
  /** pictures since the last new material */
  quiet = 0;

  constructor(...scenes: Object3D[]) {
    this.scenes = scenes;
    // whatever is there already has been drawn
    this.each((m) => this.known.add(m));
  }

  private each(tell: (m: Material, o: Mesh) => void): void {
    for (const scene of this.scenes) {
      scene.traverseVisible((o) => {
        const { material, geometry } = o as Mesh;
        if (material && (geometry as InstancedBufferGeometry).instanceCount !== 0) tell(material as Material, o as Mesh);
      });
    }
  }

  /** These cannot wait for their turn: without them there would be a hole in the ground. */
  allow(...materials: Material[]): void {
    for (const m of materials) this.known.add(m);
  }

  /** Nothing new for now. */
  hold(): void {
    this.each((m, o) => (o.layers.mask = Number(this.known.has(m))));
  }

  /** Call right before a picture is drawn. */
  step(now = performance.now()): void {
    // the last one was quick: its shader was known to the system
    let left = now - this.before < 24 ? 3 : 1;
    this.before = now;
    this.quiet++;
    this.each((m, o) => {
      if (!this.known.has(m)) {
        this.quiet = 0;
        if (left-- > 0) this.known.add(m);
      }
      o.layers.mask = Number(this.known.has(m));
    });
  }

  /** Everything may be seen again, also what is hidden or empty right now. */
  end(): void {
    for (const scene of this.scenes) scene.traverse((o) => (o as Mesh).material && (o.layers.mask = 1));
  }
}
