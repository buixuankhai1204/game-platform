import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  Material,
  MeshDepthMaterial,
  Vector3,
} from 'three';
import type { Plant } from '../logic/hens/planting';
import { GUST_SECONDS, WIND_WAY, windStrength } from '../logic/hens/wind';

export interface Wind {
  seconds: number;
  gust: number | null;
}

export interface Bend {
  lean: number;
  flutter: number;
}

export interface Sway {
  blow(wind: Wind): void;
  look<Look extends Material>(material: Look): Look;
  shadow(): MeshDepthMaterial;
}

const STEADY = 0.55;
const SWING = 0.32;
const ACROSS = 0.1;
const TREMBLE = 1 - Math.hypot(STEADY + SWING, ACROSS);

const GARDEN_REACH = 10;
const CROSSING_SECONDS = 1.2;
const NO_GUST = -100;

const float = (value: number) => value.toFixed(4);

const SWAY_PARS = `
attribute vec2 bend;
attribute vec3 rooted;
uniform float windSeconds;
uniform float breeze;
uniform float gustSeconds;

vec3 swayed(vec3 at) {
  vec2 way = vec2(${float(WIND_WAY.x)}, ${float(WIND_WAY.z)});
  float downwind = clamp(dot(rooted.xy, way) / ${float(2 * GARDEN_REACH)} + 0.5, 0.0, 1.0);
  float since = gustSeconds - downwind * ${float(CROSSING_SECONDS)};
  float rising = since / ${float(GUST_SECONDS.risen)};
  float falling = (${float(GUST_SECONDS.over - CROSSING_SECONDS)} - since) /
    ${float(GUST_SECONDS.over - GUST_SECONDS.calming)};
  float force = mix(breeze, 1.0, clamp(min(rising, falling), 0.0, 1.0));
  float liveliness = sqrt(force);
  float own = dot(rooted.xy, vec2(0.9, 1.3));
  float swing = 0.6 * sin(windSeconds * 1.7 - own) + 0.4 * sin(windSeconds * 2.9 - own * 1.7);
  float across = sin(windSeconds * 1.3 - own * 1.9 + 2.0);
  vec2 leaning = way * (force * ${float(STEADY)} + liveliness * swing * ${float(SWING)}) +
    vec2(-way.y, way.x) * liveliness * across * ${float(ACROSS)};
  float turn = own + dot(at, vec3(11.0, 7.0, 13.0));
  vec2 trembling = vec2(sin(windSeconds * 7.3 + turn), sin(windSeconds * 8.9 + turn * 1.3)) *
    liveliness * ${float(TREMBLE * Math.SQRT1_2)};
  vec2 moved = rooted.z * (bend.x * leaning + bend.y * trembling);
  return vec3(moved.x, -dot(moved, moved) / (2.0 * max(at.y, 0.01)), moved.y);
}
`;

const SWAY_VERTEX = `
#include <begin_vertex>
mat4 stands = modelMatrix;
#ifdef USE_INSTANCING
  stands = stands * instanceMatrix;
#endif
transformed += inverse(mat3(stands)) * swayed((stands * vec4(transformed, 1.0)).xyz);
`;

export function bending(
  geometry: BufferGeometry,
  height: number,
  bendAt: (heightShare: number, vertex: Vector3) => Bend,
): BufferGeometry {
  const position = geometry.getAttribute('position');
  const vertex = new Vector3();
  const bends = Array.from({ length: position.count }, (_, i) => {
    vertex.fromBufferAttribute(position, i);
    const most = Math.min(Math.max(vertex.y / height, 0), 1);
    const { lean, flutter } = bendAt(most, vertex);
    return [Math.min(lean, most), Math.min(flutter, most)];
  });
  return geometry.setAttribute('bend', new Float32BufferAttribute(bends.flat(), 2));
}

const root = ({ x, z, sway }: Plant) => [x, z, sway];

export function rootedAt(geometry: BufferGeometry, plant: Plant): BufferGeometry {
  const { count } = geometry.getAttribute('position');
  const roots = Array.from({ length: count }, () => root(plant)).flat();
  return geometry.setAttribute('rooted', new Float32BufferAttribute(roots, 3));
}

export function rootedEach(geometry: BufferGeometry, plants: readonly Plant[]): BufferGeometry {
  const roots = new Float32Array(plants.flatMap(root));
  return geometry.setAttribute('rooted', new InstancedBufferAttribute(roots, 3));
}

export function createSway(): Sway {
  const uniforms = {
    windSeconds: { value: 0 },
    breeze: { value: windStrength(0, null) },
    gustSeconds: { value: NO_GUST },
  };
  const look = <Look extends Material>(material: Look): Look => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = `${SWAY_PARS}${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        SWAY_VERTEX,
      );
    };
    material.customProgramCacheKey = () => 'sway';
    return material;
  };
  return {
    blow({ seconds, gust }) {
      uniforms.windSeconds.value = seconds;
      uniforms.breeze.value = windStrength(seconds, null);
      uniforms.gustSeconds.value = gust ?? NO_GUST;
    },
    look,
    shadow: () => look(new MeshDepthMaterial()),
  };
}
