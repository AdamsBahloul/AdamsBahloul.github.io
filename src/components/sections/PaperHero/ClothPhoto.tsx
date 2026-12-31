import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { PaperCloth } from './cloth';
import { createPaperMaterial } from './paperMaterial';
import styles from './IndexHero.module.scss';

type Props = { src: string; phase: number };

/** A paper sheet rendered across the hero so it can travel beyond its slot. */
export default function ClothPhoto({ src, phase }: Props) {
  const hostRef = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    const hero = host?.closest<HTMLElement>('[data-index-hero]');
    if (!host || !hero) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      return;
    }
    const canvas = renderer.domElement;
    canvas.className = styles.heroClothCanvas;
    canvas.style.visibility = 'hidden';
    canvas.setAttribute('aria-hidden', 'true');
    hero.appendChild(canvas);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(0, 1, 1, 0, .1, 30000);
    camera.position.z = 10000;
    const cloth = new PaperCloth(phase, 19, 25, true);
    const aspectScale = .75 / (2.15 / 2.45);
    let disposed = false, loaded = false, contextLost = false;
    const texture = new THREE.TextureLoader().load(src, (imageTexture) => {
      if (disposed) return;
      const image = imageTexture.image as HTMLImageElement;
      if (!image.width || !image.height) return;
      const aspect = image.width / image.height;
      if (aspect > .75) {
        imageTexture.repeat.x = .75 / aspect;
        imageTexture.offset.x = (1 - imageTexture.repeat.x) / 2;
      } else {
        imageTexture.repeat.y = aspect / .75;
        imageTexture.offset.y = (1 - imageTexture.repeat.y) / 2;
      }
      imageTexture.needsUpdate = true;
      loaded = true;
    });
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const material = createPaperMaterial(texture);
    const mesh = new THREE.Mesh(cloth.geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const offset = new THREE.Vector2();
    const desiredOffset = new THREE.Vector2();
    const velocity = new THREE.Vector2();
    const returnFrom = new THREE.Vector2();
    let grab: {
      id: number; x: number; y: number; lastX: number; lastY: number; time: number;
      startOffset: THREE.Vector2; origin: THREE.Vector3; target: THREE.Vector3; surface: Float32Array;
    } | null = null;
    let hover: THREE.Vector3 | null = null;
    let releaseAge = 0, returning = false, coasting = false;
    let frame = 0, last = 0, elapsed = 0, accumulator = 0, visible = true;
    let unit = 1;

    const resize = () => {
      const width = hero.clientWidth, height = hero.clientHeight;
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25, 2400 / width));
      renderer.setSize(width, height, false);
      camera.left = 0; camera.right = width; camera.top = height; camera.bottom = 0;
      camera.updateProjectionMatrix();
    };
    const syncMesh = () => {
      const area = hero.getBoundingClientRect();
      const slot = host.getBoundingClientRect();
      mesh.visible = loaded && slot.width > .1 && slot.height > .1;
      if (!mesh.visible) return;
      // Convert viewport bounds back to canvas coordinates when the hero is scaled.
      const scaleX = hero.clientWidth / area.width || 1;
      const scaleY = hero.clientHeight / area.height || 1;
      const slotWidth = slot.width * scaleX, slotHeight = slot.height * scaleY;
      unit = slotHeight / 2.45;
      mesh.scale.set(unit * aspectScale, unit, unit);
      const baseX = (slot.left + slot.width / 2 - area.left) * scaleX;
      const baseY = (slot.top + slot.height / 2 - area.top) * scaleY;
      const x = THREE.MathUtils.clamp(baseX + offset.x, slotWidth / 2, hero.clientWidth - slotWidth / 2);
      const y = THREE.MathUtils.clamp(baseY + offset.y, slotHeight / 2, hero.clientHeight - slotHeight / 2);
      offset.set(x - baseX, y - baseY);
      mesh.position.set(x, hero.clientHeight - y, 0);
      mesh.updateMatrixWorld();
    };
    const setRay = (event: PointerEvent) => {
      const area = hero.getBoundingClientRect();
      pointer.set((event.clientX - area.left) / area.width * 2 - 1,
        -(event.clientY - area.top) / area.height * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
    };
    const down = (event: PointerEvent) => {
      if (reduced.matches || grab || event.button !== 0) return;
      syncMesh();
      setRay(event);
      const hit = raycaster.intersectObject(mesh)[0];
      if (!hit) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const origin = mesh.worldToLocal(hit.point.clone());
      grab = { id: event.pointerId, x: event.clientX, y: event.clientY,
        lastX: event.clientX, lastY: event.clientY, time: event.timeStamp,
        startOffset: offset.clone(), origin, target: origin.clone(), surface: cloth.capturePositions() };
      returning = false; coasting = false; velocity.set(0, 0);
      desiredOffset.copy(offset);
      canvas.style.zIndex = '3';
      hero.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (reduced.matches) return;
      if (grab?.id === event.pointerId) {
        const dx = event.clientX - grab.x, dy = event.clientY - grab.y;
        desiredOffset.set(grab.startOffset.x + dx, grab.startOffset.y + dy);
        const dt = Math.max(8, event.timeStamp - grab.time) / 1000;
        velocity.set((event.clientX - grab.lastX) / dt, (event.clientY - grab.lastY) / dt);
        if (velocity.length() > 1100) velocity.setLength(1100);
        grab.lastX = event.clientX; grab.lastY = event.clientY; grab.time = event.timeStamp;
      } else {
        syncMesh(); setRay(event);
        const hit = raycaster.intersectObject(mesh)[0];
        hover = hit ? mesh.worldToLocal(hit.point.clone()) : null;
      }
    };
    const up = (event: PointerEvent) => {
      if (grab?.id !== event.pointerId) return;
      if (event.timeStamp - grab.time > 80) velocity.set(0, 0);
      grab = null;
      cloth.release(reduced.matches);
      releaseAge = 0; coasting = true; returning = false;
    };
    const leave = () => { hover = null; };

    const draw = (now: number) => {
      frame = 0;
      if (disposed || !visible || document.hidden || contextLost) return;
      const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 30;
      if (last && dt < 1 / 30) { frame = requestAnimationFrame(draw); return; }
      last = now;
      if (grab) {
        // The held patch leads the sheet; the rest follows with a short lag.
        offset.lerp(desiredOffset, 1 - Math.exp(-5 * dt));
        const pull = new THREE.Vector2(
          (desiredOffset.x - offset.x) / (unit * aspectScale),
          -(desiredOffset.y - offset.y) / unit,
        );
        if (pull.length() > .9) pull.setLength(.9);
        grab.target.copy(grab.origin);
        grab.target.x += pull.x; grab.target.y += pull.y;
      } else if (coasting) {
        releaseAge += dt;
        const decay = Math.exp(-7 * dt);
        offset.addScaledVector(velocity, (1 - decay) / 7);
        velocity.multiplyScalar(decay);
        if (releaseAge >= .45) { coasting = false; returnFrom.copy(offset); }
      } else if (!grab && offset.lengthSq() > 0) {
        releaseAge += dt;
        if (releaseAge >= 1.2) returning = true;
        if (returning) {
          const t = Math.min(1, (releaseAge - 1.2) / 1.6);
          const ease = t * t * (3 - 2 * t);
          offset.copy(returnFrom).multiplyScalar(1 - ease);
          if (t === 1) { offset.set(0, 0); returning = false; canvas.style.zIndex = ''; }
        }
      }
      accumulator += dt;
      while (accumulator >= 1 / 60) {
        elapsed += 1 / 60;
        cloth.step(reduced.matches ? 0 : elapsed, grab, hover);
        cloth.anchorCenter();
        accumulator -= 1 / 60;
      }
      cloth.updateSurface();
      syncMesh();
      renderer.render(scene, camera);
      // Reveal only a freshly rendered frame at the current animated slot size.
      if (loaded && mesh.visible && hero.hasAttribute('data-cloth-reveal') && !renderer.getContext().isContextLost()) {
        canvas.style.visibility = 'visible';
        setReady(true);
      } else {
        canvas.style.visibility = 'hidden';
        setReady(false);
      }
      if (!reduced.matches) frame = requestAnimationFrame(draw);
    };
    const visibility = () => {
      if (visible && !document.hidden && !contextLost && !frame) {
        last = 0; accumulator = 0; resize(); frame = requestAnimationFrame(draw);
      } else if (!visible || document.hidden || contextLost) {
        if (frame) cancelAnimationFrame(frame);
        frame = 0; last = 0; accumulator = 0; hover = null; grab = null;
        offset.set(0, 0); desiredOffset.set(0, 0); velocity.set(0, 0);
        returnFrom.set(0, 0); coasting = false; returning = false; releaseAge = 0;
        cloth.release(true);
        canvas.style.visibility = 'hidden';
        canvas.style.zIndex = '';
        setReady(false);
      }
    };
    const loseContext = (event: Event) => {
      event.preventDefault(); contextLost = true; visibility();
    };
    const restoreContext = () => {
      contextLost = false; visibility();
    };
    canvas.addEventListener('webglcontextlost', loseContext);
    canvas.addEventListener('webglcontextrestored', restoreContext);
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting; visibility();
    });
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(hero);
    intersectionObserver.observe(hero);
    hero.addEventListener('pointerdown', down);
    hero.addEventListener('pointermove', move);
    hero.addEventListener('pointerup', up);
    hero.addEventListener('pointercancel', up);
    hero.addEventListener('lostpointercapture', up);
    hero.addEventListener('pointerleave', leave);
    document.addEventListener('visibilitychange', visibility);
    resize();
    frame = requestAnimationFrame(draw);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect(); intersectionObserver.disconnect();
      hero.removeEventListener('pointerdown', down);
      hero.removeEventListener('pointermove', move);
      hero.removeEventListener('pointerup', up);
      hero.removeEventListener('pointercancel', up);
      hero.removeEventListener('lostpointercapture', up);
      hero.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', visibility);
      canvas.removeEventListener('webglcontextlost', loseContext);
      canvas.removeEventListener('webglcontextrestored', restoreContext);
      cloth.dispose(); texture.dispose(); material.dispose(); renderer.dispose(); canvas.remove();
    };
  }, [src, phase]);

  return <span ref={hostRef} className={`${styles.photoSurface} ${ready ? styles.photoReady : ''}`}>
    <img src={src} alt="" draggable={false} />
  </span>;
}
