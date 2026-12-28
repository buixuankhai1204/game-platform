---
name: three
description: Write or change Three.js code in this repo - where to check the installed API, and where the view, rules, input and HUD go. Load before touching src/farm/.
---

# Three.js work

Three.js changes its API with every release, so check it before using memory or web tutorials:

- what exists and how it is called: `node_modules/@types/three/`, then `node_modules/three/src/`;
- how extras are used: `node_modules/three/examples/jsm/`.

`Clock` is deprecated (use `Timer`, or the time `setAnimationLoop` passes), `RGBELoader` too (use
`HDRLoader`), and `PCFSoftShadowMap` is removed (use `PCFShadowMap`).

In this repo:

- **Where**: `src/farm/`. `main.ts` owns the state and the one frame loop, asks `src/logic/` and tells
  the view what to draw. The view keeps no clock and decides nothing. No Phaser here.
- **Imports**: core from `three`, extras from `three/addons/`, as in
  `import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'`.
- **Rule**: a pure function in `src/logic/` with a unit test, never importing `three` or `src/farm`.
  Positions cross over as plain numbers.
- **Loop**: `renderer.setAnimationLoop`. Turn its time into a capped step and hand that to the logic.
- **Restart**: reuse the renderer, scene, geometries and materials. Set round state anew, add no second
  loop or listener, and draw however many things the new round has.
- **Free**: removing a mesh frees nothing. Call `dispose()` on each geometry, material and texture that
  is no longer used, and on an `InstancedMesh` or render target that is replaced.
- **Colour**: colour pictures get `texture.colorSpace = SRGBColorSpace`; normal and roughness maps stay
  `NoColorSpace`. Set `renderer.toneMapping`; output is sRGB by default.
- **Many alike**: share one geometry and one material, draw them as one `InstancedMesh`. After
  `setMatrixAt`, set `instanceMatrix.needsUpdate`; after they move, `computeBoundingSphere()` before
  raycasting or culling.
- **Light**: a sky in `scene.environment` with `mapping = EquirectangularReflectionMapping`; shadows need
  `renderer.shadowMap.enabled`, `castShadow`, `receiveShadow` and a shadow camera that fits the ground.
- **Size**: on resize, `renderer.setSize`, `camera.aspect` and `camera.updateProjectionMatrix()`. Cap
  `setPixelRatio` at 2.
- **Screen and ground**: `Raycaster.setFromCamera` with `ray.intersectPlane` for pixel to ground,
  `Vector3.project` for the way back.
- **HUD**: text, panels and buttons are HTML over the canvas, never drawn in 3D.
- **Input**: everything works with keys and with one pointer; phones have no keyboard.
- **No WebGL 2**: `new WebGLRenderer()` throws; catch it and show a message.
- **State for browser tests**: `document.body.dataset.state`, behind
  `import.meta.env.MODE !== 'production'`.
