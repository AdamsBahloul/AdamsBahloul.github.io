import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { gsap, ScrollTrigger, useGSAP } from '../../../animations/gsapConfig';
import { createWordmarkMorph } from './createWordmarkMorph';
import styles from './WorkIntro.module.scss';

/** A centered title that opens around the incoming project gallery. */
export default function WorkIntro() {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const spacerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const linkRef = useRef<HTMLAnchorElement>(null);

  useGSAP(() => {
    const title = titleRef.current;
    const spacer = spacerRef.current;
    const canvas = canvasRef.current;
    const link = linkRef.current;
    if (!title || !spacer || !canvas || !link) return;
    const left = title.querySelector<HTMLElement>('[data-work-left]')!;
    const right = title.querySelector<HTMLElement>('[data-work-right]')!;
    const outro = spacer.closest('[data-work-preview]')?.querySelector<HTMLElement>('[data-work-outro]');
    const media = gsap.matchMedia();

    media.add('(prefers-reduced-motion: no-preference)', () => {
      let active = true;
      let morph: ReturnType<typeof createWordmarkMorph> = null;
      let entering = 0;
      let leaving = 0;
      let morphProgress = 0;
      const ease = gsap.parseEase('power1.inOut');
      const centeredX = (part: HTMLElement) => {
        const gap = parseFloat(getComputedStyle(title).columnGap) || 0;
        const firstX = (title.clientWidth - left.offsetWidth - right.offsetWidth - gap) / 2;
        return (part === left ? firstX : firstX + left.offsetWidth + gap) - part.offsetLeft;
      };
      const positionTitles = () => {
        const amount = 1 - entering + leaving;
        gsap.set(left, { x: centeredX(left) * amount });
        gsap.set(right, { x: centeredX(right) * amount });
        // The silhouette changes in place only after both halves have met.
        const showLink = morphProgress >= 1 || (!morph && morphProgress >= .5);
        title.style.visibility = morphProgress > 0 ? 'hidden' : 'visible';
        canvas.style.visibility = morph && morphProgress > 0 && !showLink ? 'visible' : 'hidden';
        link.style.visibility = showLink ? 'visible' : 'hidden';
        link.style.pointerEvents = showLink ? 'auto' : 'none';
        link.tabIndex = showLink ? 0 : -1;
        if (morph && morphProgress > 0 && morphProgress < 1) morph.draw(morphProgress);
      };
      const prepare = () => {
        if (!active) return;
        morph = createWordmarkMorph(canvas, title);
        positionTitles();
      };
      document.fonts.ready.then(prepare);
      window.addEventListener('resize', prepare);
      window.addEventListener('portfolio:theme-changed', prepare);

      const entry = ScrollTrigger.create({
        trigger: spacer, start: 'bottom bottom', end: 'bottom top',
        onUpdate: (self) => { entering = ease(self.progress); positionTitles(); },
        onRefresh: (self) => { entering = ease(self.progress); positionTitles(); },
      });
      let exit: ScrollTrigger | undefined;
      if (outro) {
        const updateExit = (self: ScrollTrigger) => {
          leaving = ease(Math.min(1, self.progress / .72));
          morphProgress = Math.max(0, Math.min(1, (self.progress - .72) / .28));
          positionTitles();
        };
        exit = ScrollTrigger.create({
          trigger: outro, start: 'top bottom', end: 'top 35%',
          onUpdate: updateExit, onRefresh: updateExit, refreshPriority: -1,
        });
      }
      positionTitles();
      return () => {
        active = false;
        window.removeEventListener('resize', prepare);
        window.removeEventListener('portfolio:theme-changed', prepare);
        entry.kill();
        exit?.kill();
        gsap.set([left, right], { clearProps: 'transform' });
        title.style.removeProperty('visibility');
        canvas.style.removeProperty('visibility');
        link.style.removeProperty('visibility');
        link.style.removeProperty('pointer-events');
      };
    });
    return () => media.revert();
  }, { dependencies: [] });

  return <>
    <div className={styles.overlay}>
      <h2 ref={titleRef} className={styles.title} data-work-title aria-label="Work 24-26">
        <span data-work-left aria-hidden="true">Work</span>
        <span data-work-right aria-hidden="true">24-26</span>
      </h2>
      <canvas ref={canvasRef} className={styles.morphCanvas} aria-hidden="true" />
      <Link ref={linkRef} className={`${styles.allWorks} ${styles.overlayLink}`} to="/work">All Works</Link>
    </div>
    <div ref={spacerRef} className={styles.spacer} aria-hidden="true" />
  </>;
}

/** Provides the closing scroll space and a static link for reduced motion. */
export function WorkOutro() {
  return <div className={styles.outro} data-work-outro>
    <Link className={styles.allWorks} to="/work">All Works</Link>
  </div>;
}
