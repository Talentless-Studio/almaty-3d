import { BufferAttribute, BufferGeometry } from 'three';
import type { Solid } from './mold.ts';

/** The triangles of a mold for the graphics card. */
export function solid(s: Solid, g = new BufferGeometry()): BufferGeometry {
  g.setAttribute('aPlace', new BufferAttribute(s.place, 3));
  g.setAttribute('aFace', new BufferAttribute(s.face, 4));
  g.setAttribute('aRun', new BufferAttribute(s.run, 2));
  g.setAttribute('aTone', new BufferAttribute(s.tone, 4, true));
  g.setIndex(new BufferAttribute(s.index, 1));
  return g;
}
