import { DoubleSide, InstancedMesh, MeshStandardMaterial, Object3D, PlaneGeometry } from 'three';
import { crossingPlace, crossingSeconds } from '../logic/hens/crossings';
import type { SurprisePart } from './surprises';

const FLAKE = { wide: 0.16, long: 0.24 };
const FLAKES = { full: 24, lighter: 12 };
const SPREAD = { x: 7, y: 0.8, z: 16 };
const GROWS_FOR = 0.15;
const TUMBLES = { across: 5, along: 7 };

const partOf = (i: number, times: number) => (i * times) % 1;

export function createGust(): SurprisePart {
  const mesh = new InstancedMesh(
    new PlaneGeometry(FLAKE.wide, FLAKE.long),
    new MeshStandardMaterial({ color: 0xb98a3c, roughness: 0.9, side: DoubleSide }),
    FLAKES.full,
  );
  mesh.frustumCulled = false;
  mesh.visible = false;
  const flake = new Object3D();

  return {
    object: mesh,
    show(surprise, picture) {
      mesh.visible = surprise?.kind === 'gust';
      if (!surprise || !mesh.visible) return;
      const middle = crossingPlace(surprise);
      const { seconds } = surprise;
      const share = seconds / crossingSeconds(surprise);
      const grown = Math.max(0, Math.min(1, share / GROWS_FOR, (1 - share) / GROWS_FOR));
      mesh.count = FLAKES[picture];
      for (let i = 0; i < mesh.count; i++) {
        flake.position.set(
          middle.x + (partOf(i, 0.618) - 0.5) * SPREAD.x,
          middle.y + (partOf(i, 0.387) - 0.5) * SPREAD.y,
          middle.z + ((i + 0.5) / mesh.count - 0.5) * SPREAD.z,
        );
        flake.rotation.set(i + seconds * TUMBLES.across, i * 2, seconds * TUMBLES.along);
        flake.scale.setScalar(grown);
        flake.updateMatrix();
        mesh.setMatrixAt(i, flake.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
