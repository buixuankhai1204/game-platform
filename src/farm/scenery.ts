import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DataUtils,
  DirectionalLight,
  EquirectangularReflectionMapping,
  FileLoader,
  HalfFloatType,
  LinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  Object3D,
  PCFShadowMap,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Texture,
  WebGLRenderer,
} from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  FENCE_HEIGHT,
  FENCE_POST_WIDTH,
  FULL_PIXEL_RATIO,
  LIGHTER_PIXEL_RATIO,
  YARD,
} from '../logic/hens/rules';

export type Picture = 'full' | 'lighter';

export interface Scenery {
  load(progress: (share: number) => void): Promise<void>;
  picture(picture: Picture): void;
  shadowed(...objects: Object3D[]): void;
  dispose(): void;
}

export class MissingPictures extends Error {
  constructor(readonly files: string[]) {
    super(`Could not load ${files.join(', ')}`);
    this.name = 'MissingPictures';
  }
}

const SKY = 'assets/farm/sky.hdr';
const GRASS = 'assets/farm/grass_diff.jpg';
const GRASS_BUMPS = 'assets/farm/grass_nor.jpg';
const WOOD = 'assets/farm/wood_diff.jpg';
const WOOD_BUMPS = 'assets/farm/wood_nor.jpg';
const FILES = [SKY, GRASS, GRASS_BUMPS, WOOD, WOOD_BUMPS];

const degrees = (angle: number) => (angle * Math.PI) / 180;

const SUN_IN_PHOTO = { elevation: degrees(27), azimuth: degrees(36) };
const SUN_IN_YARD_AZIMUTH = degrees(140);
const SKY_BRIGHTEST = 6;
const GROUND_SIZE = 200;
const GRASS_METRES = 2.4;
const WOOD_METRES = 1.6;
const PLANKS = [158, 316, 473, 709].map((row) => 1 - row / 1024);
const POSTS_APART = 1.2;
const RAIL = { thickness: 0.06, depth: 0.1, heights: [0.4, 0.82] };
const SHADOW_REACH = 9.5;

const GROUND_NOISE = `
uniform vec2 halfYard;
varying vec2 vGround;
float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = smoothstep(0.0, 1.0, fract(p));
  return mix(mix(chance(i), chance(i + vec2(1, 0)), f.x),
    mix(chance(i + vec2(0, 1)), chance(i + vec2(1, 1)), f.x), f.y);
}
`;

const GROUND_COLOUR = `
vec2 skewed = mat2(1.0, 0.0, -0.57735027, 1.15470054) * vMapUv * 2.6;
vec2 cell = floor(skewed);
vec3 corner = vec3(fract(skewed), 0.0);
corner.z = 1.0 - corner.x - corner.y;
float flip = step(corner.z, 0.0);
vec3 weight = abs(vec3(corner.z, corner.y - flip, corner.x - flip));
if (flip > 0.5) weight.yz = 1.0 - vec2(corner.y, corner.x);
weight = pow(weight, vec3(5.0));
weight /= weight.x + weight.y + weight.z;
vec2 corners[3] = vec2[3](cell + flip, cell + vec2(flip, 1.0 - flip), cell + vec2(1.0 - flip, flip));
vec3 grass = vec3(0.0);
vec3 groundNormal = vec3(0.0);
for (int i = 0; i < 3; i++) {
  float angle = 6.2832 * chance(corners[i]);
  mat2 turn = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
  vec2 at = turn * vMapUv + vec2(chance(corners[i] + 7.0), chance(corners[i] + 13.0));
  vec2 dx = turn * dFdx(vMapUv);
  vec2 dy = turn * dFdy(vMapUv);
  grass += weight[i] * textureGrad(map, at, dx, dy).rgb;
  vec3 bump = textureGrad(normalMap, at, dx, dy).xyz * 2.0 - 1.0;
  groundNormal += weight[i] * vec3(bump.xy * turn, bump.z);
}
float patchy = noise(vGround * 0.7) * 0.65 + noise(vGround * 2.3) * 0.35;
grass *= mix(vec3(0.68, 1.12, 0.45), vec3(1.05, 1.25, 0.5), patchy);
float fromMiddle = length(vGround / (halfYard * vec2(0.66, 0.6))) + (patchy - 0.5) * 1.1;
float worn = 1.0 - smoothstep(0.45, 1.15, fromMiddle);
float light = dot(grass, vec3(0.3, 0.6, 0.1));
grass = mix(grass, light * vec3(1.55, 1.2, 0.75), worn * 0.75);
vec2 past = abs(vGround) - halfYard;
grass *= mix(1.0, 0.68, smoothstep(0.0, 0.5, max(past.x, past.y)));
diffuseColor.rgb *= grass;
`;

function groundMesh(map: Texture, normalMap: Texture): Mesh {
  const material = new MeshStandardMaterial({ map, normalMap, roughness: 0.95 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.halfYard = { value: [YARD.width / 2, YARD.length / 2] };
    shader.vertexShader = `varying vec2 vGround;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xz;',
    );
    shader.fragmentShader = `${GROUND_NOISE}${shader.fragmentShader}`
      .replace('#include <map_fragment>', GROUND_COLOUR)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(tbn * groundNormal);');
  };
  const mesh = new Mesh(new PlaneGeometry(GROUND_SIZE, GROUND_SIZE), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}

const scatter = (seed: number) => (((Math.sin(seed * 12.9898) * 43758.5453) % 1) + 1) % 1;

function plank(size: [number, number, number], long: 0 | 1 | 2, seed: number): BufferGeometry {
  const box = new BoxGeometry(...size);
  const position = box.getAttribute('position');
  const normal = box.getAttribute('normal');
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const face = [0, 1, 2].find((axis) => Math.abs(normal.getComponent(i, axis)) > 0.5)!;
    const [along, across] = [long, (long + 1) % 3, (long + 2) % 3].filter((axis) => axis !== face);
    uv[i * 2] = position.getComponent(i, along!) / WOOD_METRES + scatter(seed);
    uv[i * 2 + 1] = position.getComponent(i, across!) / WOOD_METRES + PLANKS[seed % PLANKS.length]!;
  }
  return box.setAttribute('uv', new BufferAttribute(uv, 2));
}

function fenceMesh(map: Texture, normalMap: Texture): Mesh {
  const x = YARD.width / 2;
  const z = YARD.length / 2;
  const corners = [
    [-x, -z],
    [x, -z],
    [x, z],
    [-x, z],
  ] as const;
  const parts: BufferGeometry[] = [];
  corners.forEach(([fromX, fromZ], side) => {
    const [toX, toZ] = corners[(side + 1) % 4]!;
    const length = Math.hypot(toX - fromX, toZ - fromZ);
    const turn = Math.atan2(fromZ - toZ, toX - fromX);
    const posts = Math.ceil(length / POSTS_APART);
    for (let i = 0; i < posts; i++) {
      const seed = parts.length;
      const height = FENCE_HEIGHT - scatter(seed + 1) * 0.06;
      parts.push(
        plank([FENCE_POST_WIDTH, height, FENCE_POST_WIDTH], 1, seed)
          .rotateY(turn + (scatter(seed + 2) - 0.5) * 0.12)
          .translate(
            fromX + ((toX - fromX) * i) / posts,
            height / 2,
            fromZ + ((toZ - fromZ) * i) / posts,
          ),
      );
      for (const share of RAIL.heights) {
        const rail = parts.length;
        parts.push(
          plank([length / posts, RAIL.depth, RAIL.thickness], 0, rail)
            .rotateZ((scatter(rail + 3) - 0.5) * 0.025)
            .rotateY(turn)
            .translate(
              fromX + ((toX - fromX) * (i + 0.5)) / posts,
              FENCE_HEIGHT * share,
              fromZ + ((toZ - fromZ) * (i + 0.5)) / posts,
            ),
        );
      }
    }
  });
  const material = new MeshStandardMaterial({ map, normalMap, roughness: 0.85 });
  material.color.setRGB(2.6, 2.2, 1.8);
  const mesh = new Mesh(mergeGeometries(parts), material);
  parts.forEach((part) => part.dispose());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function skyTexture(file: ArrayBuffer): Texture {
  const { data, width, height } = new HDRLoader().setDataType(HalfFloatType).parse(file);
  const pixels = data as Uint16Array<ArrayBuffer>;
  const brightest = DataUtils.toHalfFloat(SKY_BRIGHTEST);
  for (let i = 0; i < pixels.length; i++) pixels[i] = Math.min(pixels[i]!, brightest);
  const texture = new DataTexture(pixels, width, height);
  texture.type = HalfFloatType;
  texture.colorSpace = LinearSRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.flipY = true;
  texture.mapping = EquirectangularReflectionMapping;
  texture.needsUpdate = true;
  return texture;
}

async function surfaceTexture(file: ArrayBuffer, anisotropy: number): Promise<Texture> {
  const bitmap = await createImageBitmap(new Blob([file]), { imageOrientation: 'flipY' });
  const texture = new Texture(bitmap);
  texture.flipY = false;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function sunLight(): DirectionalLight {
  const sun = new DirectionalLight(0xffe4bd, 4.6);
  const { elevation } = SUN_IN_PHOTO;
  sun.position
    .set(
      Math.cos(elevation) * Math.cos(SUN_IN_YARD_AZIMUTH),
      Math.sin(elevation),
      Math.cos(elevation) * Math.sin(SUN_IN_YARD_AZIMUTH),
    )
    .multiplyScalar(30);
  const { camera } = sun.shadow;
  camera.left = camera.bottom = -SHADOW_REACH;
  camera.right = camera.top = SHADOW_REACH;
  camera.near = 15;
  camera.far = 45;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 3;
  return sun;
}

export function createScenery(renderer: WebGLRenderer, scene: Scene): Scenery {
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const sun = sunLight();
  scene.add(sun);

  const loaded = new Map<string, Texture>();
  const meshes: Mesh[] = [];
  let pending: Promise<void> | undefined;
  let disposed = false;

  const release = () => {
    for (const texture of loaded.values()) {
      texture.dispose();
      if (texture.image instanceof ImageBitmap) texture.image.close();
    }
    loaded.clear();
  };

  const build = () => {
    const texture = (file: string) => loaded.get(file)!;
    const [grass, grassBumps, wood, woodBumps] = [
      texture(GRASS),
      texture(GRASS_BUMPS),
      texture(WOOD),
      texture(WOOD_BUMPS),
    ];
    grass.colorSpace = wood.colorSpace = SRGBColorSpace;
    for (const map of [grass, grassBumps]) map.repeat.setScalar(GROUND_SIZE / GRASS_METRES);
    scene.environment = texture(SKY);
    scene.environmentIntensity = 1.15;
    scene.environmentRotation.y = SUN_IN_PHOTO.azimuth - SUN_IN_YARD_AZIMUTH;
    meshes.push(groundMesh(grass, grassBumps), fenceMesh(wood, woodBumps));
    scene.add(...meshes);
  };

  const fetchAll = async (progress: (share: number) => void) => {
    const shares = FILES.map((file): number => (loaded.has(file) ? 1 : 0));
    const report = (i: number, share: number) => {
      shares[i] = share;
      progress(shares.reduce((sum, each) => sum + each, 0) / FILES.length);
    };
    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    await Promise.allSettled(
      FILES.map(async (file, i) => {
        if (loaded.has(file)) return;
        const loader = new FileLoader().setResponseType('arraybuffer');
        const data = (await loader.loadAsync(file, ({ loaded: got, total }) =>
          report(i, total ? Math.min(got / total, 1) : 0),
        )) as ArrayBuffer;
        loaded.set(file, file === SKY ? skyTexture(data) : await surfaceTexture(data, anisotropy));
        report(i, 1);
      }),
    );
    if (disposed) return release();
    const missing = FILES.filter((file) => !loaded.has(file));
    if (missing.length > 0) throw new MissingPictures(missing);
    build();
  };

  return {
    load(progress) {
      if (meshes.length > 0) return Promise.resolve();
      pending ??= fetchAll(progress).finally(() => (pending = undefined));
      return pending;
    },
    picture(picture) {
      const full = picture === 'full';
      sun.castShadow = full;
      if (!full) {
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, full ? FULL_PIXEL_RATIO : LIGHTER_PIXEL_RATIO),
      );
    },
    shadowed(...objects) {
      for (const object of objects) {
        object.traverse((part) => {
          part.castShadow = true;
          part.receiveShadow = true;
        });
      }
    },
    dispose() {
      disposed = true;
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh.material as MeshStandardMaterial).dispose();
      }
      scene.remove(sun, ...meshes);
      meshes.length = 0;
      scene.environment = null;
      sun.shadow.dispose();
      sun.dispose();
      release();
    },
  };
}
