import {
  BoxGeometry,
  InstancedMesh,
  Material,
  Matrix4,
  Mesh,
  ShaderLib,
  Vector3,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from 'three';
import { expect, it } from 'vitest';
import { createNature } from '../../../src/farm/nature';
import { bending, createSway } from '../../../src/farm/sway';
import { plantGarden } from '../../../src/logic/hens/planting';

function drawn(nature: ReturnType<typeof createNature>): Mesh[] {
  const meshes: Mesh[] = [];
  nature.object.traverse((part) => {
    if (part instanceof Mesh) meshes.push(part);
  });
  return meshes;
}

const compiled = (material: Material, source: { uniforms: object; vertexShader: string }) => {
  const shader = { uniforms: { ...source.uniforms }, vertexShader: source.vertexShader };
  material.onBeforeCompile(
    shader as WebGLProgramParametersWithUniforms,
    null as unknown as WebGLRenderer,
  );
  return shader as typeof shader & { uniforms: Record<string, { value: number }> };
};

it('bends a plant and its shadow with the same wind', () => {
  const sway = createSway();
  const look = compiled(sway.look(new Material()), ShaderLib.lambert);
  const shadow = compiled(sway.shadow(), ShaderLib.depth);
  sway.blow({ seconds: 12, gust: 0.5 });
  for (const { uniforms, vertexShader } of [look, shadow]) {
    expect(vertexShader).toContain('transformed += inverse(mat3(stands)) * swayed(');
    expect(uniforms.windSeconds!.value).toBe(12);
    expect(uniforms.gustSeconds!.value).toBe(0.5);
  }
  sway.blow({ seconds: 13, gust: null });
  expect(look.uniforms.gustSeconds!.value).toBeLessThan(0);
  expect(shadow.uniforms.gustSeconds).toBe(look.uniforms.gustSeconds);
});

it('lets no part of a plant move further than its height allows', () => {
  const box = new BoxGeometry(1, 2, 1).translate(0, 1, 0);
  const bend = bending(box, 4, () => ({ lean: 1, flutter: 1 })).getAttribute('bend');
  const position = box.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    expect(bend.getX(i)).toBe(position.getY(i) / 4);
    expect(bend.getY(i)).toBe(position.getY(i) / 4);
  }
});

it('gives every plant its bend and place, and every shadow the bend of its plant', () => {
  const meshes = drawn(createNature());
  for (const { geometry } of meshes) {
    expect(geometry.getAttribute('bend')).toBeDefined();
    expect(geometry.getAttribute('rooted')).toBeDefined();
  }
  const casting = meshes.filter((mesh) => mesh.castShadow);
  expect(casting.length).toBeGreaterThan(0);
  for (const { customDepthMaterial } of casting) {
    expect(customDepthMaterial?.customProgramCacheKey()).toBe('sway');
  }
});

it('hands the wind to everything it draws, shadows too', () => {
  const nature = createNature();
  const shaders = drawn(nature).flatMap(({ material, customDepthMaterial }) => [
    compiled(material as Material, ShaderLib.lambert),
    ...(customDepthMaterial ? [compiled(customDepthMaterial, ShaderLib.depth)] : []),
  ]);
  nature.blow({ seconds: 12, gust: 0.5 });
  for (const { uniforms } of shaders) {
    expect(uniforms.windSeconds!.value).toBe(12);
    expect(uniforms.gustSeconds!.value).toBe(0.5);
  }
});

it('draws half of the tufts in the lighter picture and all of them again in the full one', () => {
  const nature = createNature();
  const tufts = () =>
    drawn(nature).reduce((sum, mesh) => sum + (mesh instanceof InstancedMesh ? mesh.count : 0), 0);
  const { tuftsOutside, tuftsInside } = plantGarden();
  const all = tuftsOutside.length + tuftsInside.length;
  nature.picture('lighter');
  expect(tufts()).toBe(all / 2);
  nature.picture('full');
  expect(tufts()).toBe(all);
});

it('keeps every still plant inside the size it was given', () => {
  const garden = plantGarden();
  const sizes = Object.values(garden).flat();
  const at = new Vector3();
  const matrix = new Matrix4();
  for (const mesh of drawn(createNature())) {
    const position = mesh.geometry.getAttribute('position');
    const rooted = mesh.geometry.getAttribute('rooted');
    const instances = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let one = 0; one < instances; one++) {
      if (mesh instanceof InstancedMesh) mesh.getMatrixAt(one, matrix);
      const plantOf = (vertex: number) => {
        const row = mesh instanceof InstancedMesh ? one : vertex;
        return sizes.find(
          ({ x, z }) =>
            Math.abs(x - rooted.getX(row)) < 1e-5 && Math.abs(z - rooted.getY(row)) < 1e-5,
        )!;
      };
      let plant = plantOf(0);
      for (let i = 0; i < position.count; i++) {
        if (!(mesh instanceof InstancedMesh)) plant = plantOf(i);
        at.fromBufferAttribute(position, i).applyMatrix4(matrix);
        expect(at.y).toBeLessThanOrEqual(plant.height + 1e-5);
        expect(Math.hypot(at.x - plant.x, at.z - plant.z)).toBeLessThanOrEqual(plant.radius + 1e-5);
      }
    }
  }
});

it.each([
  ['full', 150_000],
  ['lighter', 40_000],
] as const)('draws at most what the %s picture may', (picture, most) => {
  const nature = createNature();
  nature.picture(picture);
  const passes = (mesh: Mesh) => (mesh.castShadow && picture === 'full' ? 2 : 1);
  const triangles = drawn(nature).map((mesh) => {
    const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
    return (mesh.geometry.index!.count / 3) * copies * passes(mesh);
  });
  expect(triangles.reduce((sum, each) => sum + each, 0)).toBeLessThanOrEqual(most);
  expect(drawn(nature).reduce((sum, mesh) => sum + passes(mesh), 0)).toBeLessThanOrEqual(15);
});
