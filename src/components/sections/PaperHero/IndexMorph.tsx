import { useLayoutEffect, useRef } from 'react';
import { gsap } from '../../../animations/gsapConfig';
import { createLiquidRenderer } from '../../common/LiquidHeadline/liquidRenderer';
import styles from './IndexHero.module.scss';

/** The same liquid silhouette used by the large editorial headings. */
export default function IndexMorph({ onComplete }: { onComplete: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const heading = headingRef.current;
    const canvas = canvasRef.current;
    if (!heading || !canvas) return;
    let disposed = false;
    let renderer: ReturnType<typeof createLiquidRenderer> = null;
    let tween: gsap.core.Tween | undefined;
    const finish = () => { if (!disposed) onComplete(); };
    const start = () => {
      if (disposed) return;
      try {
        renderer = createLiquidRenderer(canvas);
        if (!renderer || !renderer.prepareText(heading)) {
          finish();
          return;
        }
        heading.dataset.morphPlaying = 'true';
        const state = { progress: 0 };
        renderer.draw(0);
        tween = gsap.to(state, {
          progress: 1, duration: 1.65, delay: .25, ease: 'none',
          onUpdate: () => renderer?.draw(state.progress),
          onComplete: finish,
        });
      } catch {
        finish();
      }
    };
    const font = getComputedStyle(heading);
    document.fonts.load(`${font.fontStyle} ${font.fontWeight} ${font.fontSize} ${font.fontFamily}`)
      .then(start, finish);
    return () => {
      disposed = true;
      tween?.kill();
      renderer?.dispose();
    };
  }, [onComplete]);

  return <div className={styles.morphScreen} aria-hidden="true">
    <h2 ref={headingRef} className={styles.morphHeading}>
      <span>Adam</span>
      <canvas ref={canvasRef} className={styles.morphCanvas} />
    </h2>
  </div>;
}
