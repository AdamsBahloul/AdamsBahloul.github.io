import { useRef } from 'react';
import { gsap, ScrollTrigger, useGSAP } from '../../../animations/gsapConfig';
import { createLiquidRenderer } from './liquidRenderer';
import styles from './LiquidHeadline.module.scss';

type Props = {
  lines: readonly string[];
  className?: string;
};

/** A one-time, viewport-triggered silhouette morph for the primary headline. */
export default function LiquidHeadline({ lines, className }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playedRef = useRef(false);

  useGSAP(() => {
    const heading = headingRef.current;
    const canvas = canvasRef.current;
    if (!heading || !canvas || playedRef.current) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) return;
    let disposed = false;
    let renderer: ReturnType<typeof createLiquidRenderer> = null;
    let trigger: ScrollTrigger | undefined;
    let tween: gsap.core.Tween | undefined;
    let needsPreparation = false;

    const finish = () => {
      delete heading.dataset.liquidActive;
      delete heading.dataset.liquidPlaying;
      renderer?.dispose();
      renderer = null;
    };
    const start = (self: ScrollTrigger) => {
      const bounds = heading.getBoundingClientRect();
      // Scroll jumps can cross a trigger without the heading ever being visible.
      if (playedRef.current || bounds.bottom < -1 || bounds.top > window.innerHeight + 1) return;
      playedRef.current = true;
      self.kill();
      try {
        if (!renderer || (needsPreparation && !renderer.prepareText(heading))) {
          finish();
          return;
        }
      } catch {
        finish();
        return;
      }
      heading.dataset.liquidPlaying = 'true';
      const state = { progress: 0 };
      renderer.draw(0);
      tween = gsap.to(state, {
        progress: 1,
        duration: 1.65,
        ease: 'none',
        onUpdate: () => renderer?.draw(state.progress),
        onComplete: finish,
      });
    };
    const onPreferenceChange = () => {
      if (!motion.matches) return;
      playedRef.current = true;
      trigger?.kill();
      tween?.kill();
      finish();
    };
    const onResize = () => {
      if (!playedRef.current) {
        needsPreparation = true;
        return;
      }
      if (!tween?.isActive()) return;
      tween.kill();
      finish();
    };
    const onContextLost = (event: Event) => {
      event.preventDefault();
      playedRef.current = true;
      trigger?.kill();
      tween?.kill();
      finish();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    motion.addEventListener('change', onPreferenceChange);
    window.addEventListener('resize', onResize);
    window.addEventListener('portfolio:theme-changed', onResize);

    const font = getComputedStyle(heading);
    const fontRequest = `${font.fontStyle} ${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
    document.fonts.load(fontRequest).then(() => {
      if (disposed || motion.matches || playedRef.current) return;
      renderer = createLiquidRenderer(canvas);
      if (!renderer) return;
      if (!renderer.prepareText(heading)) {
        renderer.dispose();
        renderer = null;
        return;
      }
      needsPreparation = false;
      heading.dataset.liquidActive = 'true';
      trigger = ScrollTrigger.create({
        trigger: heading,
        start: 'top bottom',
        end: 'bottom top',
        onEnter: start,
        onEnterBack: start,
      });
    }).catch(finish);

    return () => {
      disposed = true;
      trigger?.kill();
      tween?.kill();
      renderer?.dispose();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      motion.removeEventListener('change', onPreferenceChange);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('portfolio:theme-changed', onResize);
      finish();
    };
  }, { scope: headingRef, dependencies: [lines] });

  return <h1 data-liquid-owned ref={headingRef} className={`${styles.heading} ${className ?? ''}`}>
    <span className={styles.text}>
      {lines.map((line, index) => <span key={index}>
        <span data-liquid-line>{line}<i className={styles.baseline} data-baseline aria-hidden="true" /></span>
        {index < lines.length - 1 && <br />}
      </span>)}
    </span>
    <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
  </h1>;
}
