import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  MathUtils,
  MeshLambertMaterial,
  Object3D,
} from 'three';
import { crossingPlace, crossingSeconds } from '../logic/hens/crossings';
import { GUST_SECONDS } from '../logic/hens/wind';
import type { SurprisePart } from './surprises';

const { lerp, smoothstep, seededRandom } = MathUtils;

const LEAVES = { full: 40, lighter: 34 };
const LEAF = { long: 0.34, wide: 0.18, parts: 6, fold: 0.18, curl: 0.06 };
const BLADE = { side: 0.8, rib: 1.25 };
const SIZES = [0.8, 1.2] as const;
const SPREAD = { along: 6.4, across: 15 };
const COLOURS = [
  0xb9c25a, 0xe8b64c, 0xd3d96e, 0x97a844, 0xe08a3c, 0xe6dc72, 0xa9b84e, 0xf0c95c, 0xc9d060,
  0xc47034,
];
const CROWN = { height: 1.1, before: -5, until: -0.5 };
const BOBS = { high: 0.28, perSecond: [2.2, 4] };
const DRIFTS = { far: 0.55, perSecond: [1.2, 2.4] };
const TURNS = { over: [5, 9], round: [1.5, 4], rock: 0.7 };
const LEADS = { metres: 5, until: GUST_SECONDS.over / 2 };
const GROWS_FOR = 0.1;
const LARGER = { full: 1.15, lighter: 1.4 };

interface Leaf {
  along: number;
  across: number;
  size: number;
  from: number;
  bob: number;
  drift: number;
  over: number;
  round: number;
}

function leafShape(): BufferGeometry {
  const { long, wide, parts, fold, curl } = LEAF;
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  for (let step = 0; step <= parts; step++) {
    const along = step / parts;
    const half = (wide / 2) * Math.sin(Math.PI * along ** 0.75);
    for (const side of [-1, 0, 1]) {
      const up = Math.abs(side) * half * 2 * fold - curl * (2 * along - 1) ** 2;
      positions.push(side * half, up, (along - 0.5) * long);
      const shade = side === 0 ? BLADE.rib : BLADE.side;
      colors.push(shade, shade, shade);
    }
    if (step === parts) continue;
    const at = step * 3;
    for (const left of [at, at + 1]) {
      index.push(left, left + 3, left + 1, left + 1, left + 3, left + 4);
    }
  }
  const shape = new BufferGeometry().setIndex(index);
  shape.setAttribute('position', new Float32BufferAttribute(positions, 3));
  shape.setAttribute('color', new Float32BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  return shape;
}

function scattered(): Leaf[] {
  seededRandom(44);
  const between = ([low, high]: readonly number[]) => lerp(low!, high!, seededRandom());
  return Array.from({ length: LEAVES.full }, (_, i) => ({
    along: (((i * 0.7549) % 1) - 0.5) * SPREAD.along,
    across: (((i * 0.5698) % 1) - 0.5) * SPREAD.across,
    size: between(SIZES),
    from: between([0, 2 * Math.PI]),
    bob: between(BOBS.perSecond),
    drift: between(DRIFTS.perSecond),
    over: between(TURNS.over),
    round: between(TURNS.round),
  }));
}

export function createGust(): SurprisePart {
  const mesh = new InstancedMesh(
    leafShape(),
    new MeshLambertMaterial({ vertexColors: true, emissive: 0x5e5824, side: DoubleSide }),
    LEAVES.full,
  );
  const leaves = scattered();
  leaves.forEach((_, i) => mesh.setColorAt(i, new Color(COLOURS[i % COLOURS.length])));
  mesh.frustumCulled = false;
  mesh.visible = false;
  const place = new Object3D();

  return {
    object: mesh,
    show(surprise, picture) {
      mesh.visible = surprise?.kind === 'gust';
      if (!surprise || !mesh.visible) return;
      const middle = crossingPlace(surprise);
      const { seconds } = surprise;
      const share = seconds / crossingSeconds(surprise);
      const grown = smoothstep(Math.min(share, 1 - share), 0, GROWS_FOR);
      const lead = LEADS.metres * Math.max(1 - seconds / LEADS.until, 0);
      mesh.count = LEAVES[picture];
      for (let i = 0; i < mesh.count; i++) {
        const { along, across, size, from, bob, drift, over, round } = leaves[i]!;
        const x = middle.x + lead + along + DRIFTS.far * Math.sin(from + seconds * drift);
        const crown = CROWN.height * (1 - smoothstep(x, CROWN.before, CROWN.until));
        place.position.set(
          x,
          middle.y + crown + BOBS.high * Math.sin(from * 2 + seconds * bob),
          middle.z + across + DRIFTS.far * Math.cos(from * 3 + seconds * drift),
        );
        place.rotation.set(
          TURNS.rock * Math.sin(from + seconds * bob),
          from + seconds * round,
          from + seconds * over,
        );
        place.scale.setScalar(size * grown * LARGER[picture]);
        place.updateMatrix();
        mesh.setMatrixAt(i, place.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
