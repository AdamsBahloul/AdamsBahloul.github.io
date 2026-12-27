import * as THREE from 'three';

/** Display the image directly on the deforming cloth surface. */
export function createPaperMaterial(texture: THREE.Texture) {
  return new THREE.MeshBasicMaterial({
    map: texture,
    side: THREE.DoubleSide,
    transparent: false,
    opacity: 1,
    toneMapped: false,
  });
}
