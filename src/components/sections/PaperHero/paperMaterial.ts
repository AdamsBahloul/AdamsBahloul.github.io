import * as THREE from 'three';

/** Frosted, refractive finish shared by the paper surfaces. */
export function createPaperMaterial(texture: THREE.Texture, opacity = .93) {
  const material = new THREE.MeshStandardMaterial({
    map: texture, roughness: .62, metalness: 0, side: THREE.DoubleSide,
    transparent: true, opacity, depthWrite: false,
  });
  material.forceSinglePass = true;
  // View-dependent glass highlights follow the deformed surface normals.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPaperUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvPaperUv = uv;');
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>', '#include <common>\nvarying vec2 vPaperUv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec2 lensNormal = normalize(vNormal).xy;
        vec2 ripple = vec2(sin(vMapUv.y * 13.0 + vMapUv.x * 4.0),
          cos(vMapUv.x * 11.0 - vMapUv.y * 3.0)) * 0.0025;
        vec2 lensUv = clamp(vMapUv + lensNormal * 0.045 + ripple * 0.5, 0.001, 0.999);
        vec2 frost = vec2(0.004, 0.004);
        vec4 glassSample = texture2D(map, lensUv) * 0.4;
        glassSample += texture2D(map, clamp(lensUv + vec2(frost.x, 0.0), 0.001, 0.999)) * 0.15;
        glassSample += texture2D(map, clamp(lensUv - vec2(frost.x, 0.0), 0.001, 0.999)) * 0.15;
        glassSample += texture2D(map, clamp(lensUv + vec2(0.0, frost.y), 0.001, 0.999)) * 0.15;
        glassSample += texture2D(map, clamp(lensUv - vec2(0.0, frost.y), 0.001, 0.999)) * 0.15;
        glassSample.rgb = mix(glassSample.rgb, vec3(0.78, 0.82, 0.85), 0.035);
        diffuseColor *= glassSample;
      #endif
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float facing = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
      float fresnel = pow(1.0 - facing, 2.8);
      float band = pow(max(0.0, 1.0 - abs(vMapUv.x * 0.65 + vMapUv.y * 0.35
        + normal.x * 0.20 - 0.52) * 5.0), 3.0);
      float grain = fract(sin(dot(floor(vMapUv * 240.0), vec2(12.9898, 78.233))) * 43758.5453);
      float footprint = max(fwidth(vMapUv.x), fwidth(vMapUv.y)) * 240.0;
      grain *= 1.0 - smoothstep(0.5, 1.5, footprint);
      vec2 edgeDistance = min(vPaperUv, 1.0 - vPaperUv);
      float rim = 1.0 - smoothstep(0.0, 0.018, min(edgeDistance.x, edgeDistance.y));
      float streak = pow(max(0.0, 1.0 - abs(vMapUv.x * 0.8 - vMapUv.y * 0.2
        + normal.y * 0.16 - 0.31) * 22.0), 2.0);
      outgoingLight += vec3(0.88, 0.93, 0.96) *
        (fresnel * 0.22 + band * 0.07 + streak * 0.035 + grain * 0.035 + rim * 0.12);
      diffuseColor.a = mix(diffuseColor.a, 0.97, max(fresnel, rim * 0.7));
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey = () => 'paper-frosted-glass-v5';
  return material;
}
