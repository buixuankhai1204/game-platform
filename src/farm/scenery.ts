import {
  AmbientLight,
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DataUtils,
  DirectionalLight,
  EquirectangularReflectionMapping,
  FileLoader,
  HalfFloatType,
  LinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Object3D,
  PCFShadowMap,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer,
} from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Light } from '../logic/hens/daylight';
import { plantGarden, type Garden } from '../logic/hens/planting';
import {
  FARMER_HEIGHT,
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
  light(light: Light): void;
  shadows(): boolean;
  shadowed(...objects: Object3D[]): void;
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
const RAIL = { thickness: 0.09, depth: 0.11, heights: [0.4, 0.82] };
const SHADOW_PIXELS_PER_METRE = 108;
const SHADOW_BIAS_METRES = 0.012;
const SHARPEST = { full: 8, lighter: 2 };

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

const GROUND_MIX = `
float patchy = noise(vGround * 0.7) * 0.65 + noise(vGround * 2.3) * 0.35;
float blade = dot(grass, vec3(0.3, 0.6, 0.1));
grass *= mix(vec3(0.68, 1.12, 0.45), vec3(1.05, 1.25, 0.5), patchy);
float fromMiddle = length(vGround / (halfYard * vec2(0.66, 0.6))) + (patchy - 0.5) * 1.1;
mat2 slant = mat2(0.8, 0.6, -0.6, 0.8);
float leaf = clamp((blade - 0.25) / 0.08, -2.0, 2.0);
float tuft = noise(slant * vGround * 5.5 + 3.0);
float fringe = fromMiddle + (noise(vGround * 4.0) - 0.5) * 0.3 + (tuft - 0.5) * 0.55 + leaf * 0.14;
float worn = 1.0 - smoothstep(0.64, 0.92, fringe);
worn *= 1.0 - smoothstep(0.66, 0.8, tuft) * smoothstep(0.25, 0.85, fromMiddle) *
  smoothstep(-0.6, 0.6, leaf);
float clods = noise(slant * vGround * 1.3) * 0.5 + noise(vGround * slant * 3.1 + 11.0) * 0.3 +
  noise(slant * vGround * 6.7) * 0.2;
vec3 earth = mix(vec3(0.42, 0.225, 0.085), vec3(0.58, 0.335, 0.135), smoothstep(0.25, 0.75, clods));
earth *= 1.0 + leaf * 0.11;
earth *= 1.0 - smoothstep(0.6, 0.85, noise(vGround * slant * 8.0 + 5.0)) * 0.34;
earth = mix(earth, vec3(0.72, 0.5, 0.2), smoothstep(0.76, 0.92, noise(slant * vGround * 12.0)) * 0.45);
grass = mix(grass, earth, worn * 0.94);
vec2 past = abs(vGround) - halfYard;
grass *= mix(1.0, 0.68, smoothstep(0.0, 0.5, max(past.x, past.y)));
diffuseColor.rgb *= grass;
`;

const LIGHT_GRASS = `
vec3 grass = mix(
  texture2D(map, vMapUv).rgb,
  texture2D(map, vMapUv.yx * 0.83 + 0.37).rgb,
  smoothstep(0.35, 0.65, noise(vGround * 0.9))
);
`;

const TURNED_GRASS = `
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
`;

type Looks = Record<Picture, MeshStandardMaterial | MeshLambertMaterial>;
type Dressed = Mesh<BufferGeometry, MeshStandardMaterial | MeshLambertMaterial>;

function patched(material: MeshStandardMaterial | MeshLambertMaterial, grass: string) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.halfYard = { value: [YARD.width / 2, YARD.length / 2] };
    shader.vertexShader = `varying vec2 vGround;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xz;',
    );
    shader.fragmentShader = `${GROUND_NOISE}${shader.fragmentShader}`.replace(
      '#include <map_fragment>',
      grass + GROUND_MIX,
    );
    if (grass === TURNED_GRASS) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        'normal = normalize(tbn * mix(groundNormal, vec3(0.0, 0.0, 1.0), worn * 0.35));',
      );
    }
  };
  material.customProgramCacheKey = () => grass;
  return material;
}

function groundLooks(map: Texture, normalMap: Texture): Looks {
  return {
    full: patched(new MeshStandardMaterial({ map, normalMap, roughness: 0.95 }), TURNED_GRASS),
    lighter: patched(new MeshLambertMaterial({ map }), LIGHT_GRASS),
  };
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

function fenceGeometry(): BufferGeometry {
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
  const fence = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return fence;
}

function fenceLooks(map: Texture, normalMap: Texture): Looks {
  const full = new MeshStandardMaterial({ map, normalMap, roughness: 0.85 });
  const lighter = new MeshLambertMaterial({ map });
  for (const material of [full, lighter]) material.color.setRGB(2.6, 2.2, 1.8);
  return { full, lighter };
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

async function surfaceTexture(file: ArrayBuffer): Promise<Texture> {
  const bitmap = await createImageBitmap(new Blob([file]), { imageOrientation: 'flipY' });
  const texture = new Texture(bitmap);
  texture.flipY = false;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function shadowCasters({ trees, bushes }: Garden): Box3[] {
  const standing = (x: number, z: number, width: number, height: number, length: number) =>
    new Box3().setFromCenterAndSize(
      new Vector3(x, height / 2, z),
      new Vector3(width, height, length),
    );
  const post = FENCE_POST_WIDTH;
  return [
    standing(0, 0, YARD.width + post, FARMER_HEIGHT, YARD.length + post),
    ...[...trees, ...bushes].map(({ x, z, height, radius, sway }) =>
      standing(x, z, 2 * (radius + sway), height, 2 * (radius + sway)),
    ),
  ];
}

function onGround(caster: Box3, towardsSun: Vector3): Box3 {
  const { min, max } = caster;
  const fall = towardsSun.clone().multiplyScalar(-max.y / towardsSun.y);
  const top = new Box3(new Vector3(min.x, max.y, min.z), max.clone());
  return top.translate(fall);
}

export function sunLight(garden: Garden = plantGarden()): DirectionalLight {
  const sun = new DirectionalLight();
  const { elevation } = SUN_IN_PHOTO;
  const towardsSun = new Vector3(
    Math.cos(elevation) * Math.cos(SUN_IN_YARD_AZIMUTH),
    Math.sin(elevation),
    Math.cos(elevation) * Math.sin(SUN_IN_YARD_AZIMUTH),
  );
  sun.position.copy(towardsSun).multiplyScalar(30);
  const { camera } = sun.shadow;
  camera.position.copy(sun.position);
  camera.lookAt(sun.target.position);
  camera.updateMatrixWorld();
  const seen = shadowCasters(garden)
    .flatMap((caster) => [caster, onGround(caster, towardsSun)])
    .map((box) => box.applyMatrix4(camera.matrixWorldInverse));
  const { min, max } = seen.reduce((all, box) => all.union(box), new Box3());
  camera.left = min.x;
  camera.right = max.x;
  camera.bottom = min.y;
  camera.top = max.y;
  camera.near = -max.z;
  camera.far = -min.z;
  sun.shadow.mapSize
    .set(max.x - min.x, max.y - min.y)
    .multiplyScalar(SHADOW_PIXELS_PER_METRE)
    .ceil();
  sun.shadow.bias = -SHADOW_BIAS_METRES / (camera.far - camera.near);
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 3;
  return sun;
}

export function shadowed(...objects: Object3D[]) {
  for (const object of objects) {
    object.traverse((part) => {
      if (part instanceof Mesh) part.castShadow = part.receiveShadow = true;
    });
  }
}

export function createScenery(renderer: WebGLRenderer, scene: Scene): Scenery {
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const sun = sunLight();
  const haze = new AmbientLight();
  scene.add(sun, haze);

  const loaded = new Map<string, Texture>();
  const dressed: { mesh: Dressed; looks: Looks }[] = [];
  const groundTint = new Color();
  let picture: Picture = 'full';
  let pending: Promise<void> | undefined;

  const dress = () => {
    for (const { mesh, looks } of dressed) mesh.material = looks[picture];
    const sharpest = Math.min(SHARPEST[picture], renderer.capabilities.getMaxAnisotropy());
    for (const [file, texture] of loaded) {
      if (file === SKY || texture.anisotropy === sharpest) continue;
      texture.anisotropy = sharpest;
      texture.needsUpdate = true;
    }
  };

  const tintGround = () => {
    const ground = dressed[0]?.looks;
    ground?.full.color.copy(groundTint);
    ground?.lighter.color.copy(groundTint);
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
    scene.environmentRotation.y = SUN_IN_PHOTO.azimuth - SUN_IN_YARD_AZIMUTH;
    const add = (geometry: BufferGeometry, looks: Looks, casts: boolean) => {
      const mesh: Dressed = new Mesh(geometry, looks.full);
      mesh.castShadow = casts;
      mesh.receiveShadow = true;
      dressed.push({ mesh, looks });
      scene.add(mesh);
    };
    add(
      new PlaneGeometry(GROUND_SIZE, GROUND_SIZE).rotateX(-Math.PI / 2),
      groundLooks(grass, grassBumps),
      false,
    );
    add(fenceGeometry(), fenceLooks(wood, woodBumps), true);
    tintGround();
    dress();
  };

  const fetchAll = async (progress: (share: number) => void) => {
    const shares = FILES.map((file): number => (loaded.has(file) ? 1 : 0));
    const report = (i: number, share: number) => {
      shares[i] = share;
      progress(shares.reduce((sum, each) => sum + each, 0) / FILES.length);
    };
    report(0, shares[0]!);
    const results = await Promise.allSettled(
      FILES.map(async (file, i) => {
        if (loaded.has(file)) return;
        const loader = new FileLoader().setResponseType('arraybuffer');
        const data = (await loader.loadAsync(file, ({ loaded: got, total }) =>
          report(i, total ? Math.min(got / total, 1) : 0),
        )) as ArrayBuffer;
        loaded.set(file, file === SKY ? skyTexture(data) : await surfaceTexture(data));
        report(i, 1);
      }),
    );
    const failures = results.flatMap((result, i) =>
      result.status === 'rejected' ? [`${FILES[i]}: ${String(result.reason)}`] : [],
    );
    if (failures.length > 0) throw new Error(`Could not load ${failures.join('; ')}`);
    build();
  };

  return {
    load(progress) {
      if (dressed.length > 0) return Promise.resolve();
      pending ??= fetchAll(progress).finally(() => (pending = undefined));
      return pending;
    },
    picture(asked) {
      picture = asked;
      const full = picture === 'full';
      sun.castShadow = full;
      if (!full) {
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, full ? FULL_PIXEL_RATIO : LIGHTER_PIXEL_RATIO),
      );
      dress();
    },
    light(next) {
      for (const [lamp, { colour, strength }] of [
        [sun, next.sun],
        [haze, next.haze],
      ] as const) {
        lamp.color.set(colour);
        lamp.intensity = strength;
      }
      groundTint.set(next.ground.colour).multiplyScalar(next.ground.strength);
      tintGround();
      sun.shadow.intensity = next.shade;
      scene.environmentIntensity = next.skyShare;
      renderer.toneMappingExposure = next.exposure;
    },
    shadows: () => renderer.shadowMap.enabled && sun.castShadow,
    shadowed,
  };
}
