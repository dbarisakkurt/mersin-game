/** Car paint and car windows mirror the street more strongly than walls and signs do. */
import type * as THREE from 'three';

const mirror: THREE.Material['onBeforeCompile'] = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
    #if defined( RE_IndirectSpecular )
      radiance *= 2.4;
      #ifdef USE_CLEARCOAT
        clearcoatRadiance *= 2.4;
      #endif
    #endif`);
};

export function mirrorFinish<T extends THREE.MeshStandardMaterial>(material: T): T {
  material.onBeforeCompile = mirror;
  return material;
}
