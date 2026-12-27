import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { PaperCloth } from './cloth';
import { createPaperMaterial } from './paperMaterial';
import styles from './PaperHero.module.scss';

const sheets = [
  { image: '/images/projectPic2.webp', x: -1.35, y: 1.05, z: -1.15, tilt: .075, scale: 1.3 },
  { image: '/images/project_test00008.jpeg', x: -.55, y: .12, z: 0, tilt: .16, scale: 1.42 },
  { image: '/images/project_test00001.jpeg', x: .5, y: -.92, z: 1.1, tilt: -.055, scale: 1.38 },
];

export default function PaperScene() {
  const hostRef = useRef<HTMLDivElement>(null);
  const hitRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current, hitArea = hitRef.current;
    if (!host || !hitArea) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, .1, 60);
    camera.position.z = 12;
    scene.add(new THREE.AmbientLight(0xffffff, 1.7));
    const light = new THREE.DirectionalLight(0xfff9f0, 2.1);
    light.position.set(-4, 6, 9);
    scene.add(light);
    const fill = new THREE.DirectionalLight(0xd8e7ff, .65);
    fill.position.set(5, -2, 5);
    scene.add(fill);
    const loader = new THREE.TextureLoader();
    let disposed = false;
    const papers = sheets.map((sheet, index) => {
      const cloth = new PaperCloth(index * 1.8);
      const texture = loader.load(sheet.image, (loaded) => {
        if (disposed) { loaded.dispose(); return; }
        const image = loaded.image as HTMLImageElement;
        if (!image.width || !image.height) return;
        const imageAspect = image.width / image.height;
        const paperAspect = 2.15 / 2.45;
        if (imageAspect > paperAspect) {
          loaded.repeat.x = paperAspect / imageAspect;
          loaded.offset.x = (1 - loaded.repeat.x) / 2;
        } else {
          loaded.repeat.y = imageAspect / paperAspect;
          loaded.offset.y = (1 - loaded.repeat.y) / 2;
        }
        loaded.needsUpdate = true;
      });
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      const material = createPaperMaterial(texture);
      const mesh = new THREE.Mesh(cloth.geometry, material);
      mesh.renderOrder = index + 1;
      mesh.frustumCulled = false;
      scene.add(mesh);
      return { cloth, texture, material, mesh, sheet };
    });

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const plane = new THREE.Plane();
    const intersection = new THREE.Vector3();
    const direction = new THREE.Vector3();
    let grabbed: { index: number; id: number; origin: THREE.Vector3; target: THREE.Vector3; surface: Float32Array } | null = null;
    let hovered: { index: number; point: THREE.Vector3 } | null = null;
    let frame = 0, last = 0, accumulator = 0, elapsed = 0;
    let visible = true;

    const resize = () => {
      const { width, height } = host.getBoundingClientRect();
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      const mobile = width < 700;
      const viewWidth = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z * camera.aspect;
      const leftShift = Math.min(2.1, viewWidth * .145);
      papers.forEach(({ mesh, sheet }, index) => {
        mesh.position.set(mobile ? (index - 1) * .24 : sheet.x - leftShift, mobile ? .95 - index * .65 : sheet.y, sheet.z);
        mesh.rotation.set(.025 * (index - 1), -.045 * (index - 1), sheet.tilt);
        mesh.scale.setScalar(mobile ? 1.02 : sheet.scale);
      });
      renderer.render(scene, camera);
    };
    const setRay = (event: PointerEvent) => {
      const bounds = host.getBoundingClientRect();
      pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
    };
    const findHit = () => raycaster.intersectObjects(papers.map(({ mesh }) => mesh), false)[0];
    const down = (event: PointerEvent) => {
      if (grabbed || (event.pointerType === 'mouse' && event.button !== 0)) return;
      setRay(event);
      const hit = findHit();
      if (!hit) return;
      const index = papers.findIndex(({ mesh }) => mesh === hit.object);
      const localHit = papers[index].mesh.worldToLocal(hit.point.clone());
      camera.getWorldDirection(direction);
      plane.setFromNormalAndCoplanarPoint(direction, hit.point);
      grabbed = { index, id: event.pointerId, origin: localHit,
        target: localHit.clone(), surface: papers[index].cloth.capturePositions() };
      hitArea.setPointerCapture(event.pointerId);
      hitArea.style.cursor = 'grabbing';
      hovered = null;
    };
    const move = (event: PointerEvent) => {
      setRay(event);
      if (grabbed && grabbed.id === event.pointerId) {
        if (raycaster.ray.intersectPlane(plane, intersection)) {
          grabbed.target.copy(papers[grabbed.index].mesh.worldToLocal(intersection.clone()));
        }
        return;
      }
      const hit = findHit();
      hovered = hit ? {
        index: papers.findIndex(({ mesh }) => mesh === hit.object),
        point: (hit.object as THREE.Mesh).worldToLocal(hit.point.clone()),
      } : null;
      hitArea.style.cursor = hit ? 'grab' : 'default';
    };
    const release = (event: PointerEvent) => {
      if (grabbed?.id !== event.pointerId) return;
      papers[grabbed.index].cloth.release(reduced.matches);
      grabbed = null;
      hitArea.style.cursor = 'grab';
    };
    const leave = () => { hovered = null; };
    const render = (now: number) => {
      frame = 0;
      if (!visible || disposed) return;
      const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60;
      last = now;
      accumulator += dt;
      while (accumulator >= 1 / 60) {
        elapsed += 1 / 60;
        papers.forEach(({ cloth }, index) => {
          cloth.step(reduced.matches ? 0 : elapsed,
            grabbed?.index === index ? grabbed : null,
            hovered?.index === index && !reduced.matches ? hovered.point : null);
        });
        accumulator -= 1 / 60;
      }
      papers.forEach(({ cloth }) => cloth.updateSurface());
      renderer.render(scene, camera);
      frame = requestAnimationFrame(render);
    };
    const onScroll = () => {
      const shouldRender = window.scrollY < host.clientHeight + 80 && !document.hidden;
      if (shouldRender === visible) return;
      visible = shouldRender;
      last = 0;
      if (visible && !frame) frame = requestAnimationFrame(render);
      else if (!visible && frame) { cancelAnimationFrame(frame); frame = 0; }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    hitArea.addEventListener('pointerdown', down);
    hitArea.addEventListener('pointermove', move);
    hitArea.addEventListener('pointerup', release);
    hitArea.addEventListener('pointercancel', release);
    hitArea.addEventListener('lostpointercapture', release);
    hitArea.addEventListener('pointerleave', leave);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onScroll);
    resize();
    onScroll();
    if (visible && !frame) frame = requestAnimationFrame(render);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      hitArea.removeEventListener('pointerdown', down);
      hitArea.removeEventListener('pointermove', move);
      hitArea.removeEventListener('pointerup', release);
      hitArea.removeEventListener('pointercancel', release);
      hitArea.removeEventListener('lostpointercapture', release);
      hitArea.removeEventListener('pointerleave', leave);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onScroll);
      papers.forEach(({ cloth, texture, material }) => { cloth.dispose(); texture.dispose(); material.dispose(); });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <>
    <div ref={hostRef} className={styles.renderArea} aria-hidden="true" />
    {failed ? <img className={styles.fallback} src={sheets[2].image} alt="" /> :
      <div ref={hitRef} className={styles.interaction} aria-hidden="true" />}
  </>;
}
