import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from '../../../animations/gsapConfig';
import IndexMorph from './IndexMorph';
import ClothPhoto from './ClothPhoto';
import styles from './IndexHero.module.scss';

const panels = [
  { title: 'Masilya Beauty', image: '/images/ProjectImage00002.jpeg', number: '007' },
  { title: 'ISI Elmanar', image: '/images/ProjectImage00001.jpeg', number: '005' },
  { title: 'Emora Voice', image: '/images/ProjectImage00005.jpeg', number: '008' },
  { title: 'Neural Frontier', image: '/images/ProjectImage00003.jpeg', number: '003' },
];

/** The Index word opens around the project panels and stays open as the hero. */
export default function IndexHero() {
  const heroRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const panelsRef = useRef<HTMLDivElement>(null);
  const [introReady, setIntroReady] = useState(() => !document.documentElement.hasAttribute('data-hero-loading'));
  const finishMorph = useCallback(() => setIntroReady(true), []);

  useLayoutEffect(() => {
    const hero = heroRef.current;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!hero || motion.matches) return;
    const cloud = { x: 0, y: 0 };
    const paint = () => {
      hero.style.setProperty('--cloud-x', `${cloud.x}px`);
      hero.style.setProperty('--cloud-y', `${cloud.y}px`);
    };
    const moveX = gsap.quickTo(cloud, 'x', { duration: 1.1, ease: 'power3.out', onUpdate: paint });
    const moveY = gsap.quickTo(cloud, 'y', { duration: 1.1, ease: 'power3.out', onUpdate: paint });
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const bounds = hero.getBoundingClientRect();
      moveX(((event.clientX - bounds.left) / bounds.width - .5) * 70);
      moveY(((event.clientY - bounds.top) / bounds.height - .5) * 70);
    };
    const reset = () => { moveX(0); moveY(0); };
    hero.addEventListener('pointermove', move);
    hero.addEventListener('pointerleave', reset);
    return () => {
      hero.removeEventListener('pointermove', move);
      hero.removeEventListener('pointerleave', reset);
      moveX.tween.kill(); moveY.tween.kill();
      hero.style.removeProperty('--cloud-x'); hero.style.removeProperty('--cloud-y');
    };
  }, []);

  useLayoutEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const skipMorph = () => { if (motion.matches) setIntroReady(true); };
    skipMorph();
    motion.addEventListener('change', skipMorph);
    return () => motion.removeEventListener('change', skipMorph);
  }, []);

  useLayoutEffect(() => {
    if (!introReady) return;
    const hero = heroRef.current;
    const strip = stripRef.current;
    const panels = panelsRef.current;
    if (!hero || !strip || !panels) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const unlock = () => {
      if (!document.documentElement.hasAttribute('data-hero-loading')) return;
      delete document.documentElement.dataset.heroLoading;
      window.dispatchEvent(new Event('portfolio:hero-ready'));
    };
    if (motion.matches) {
      hero.setAttribute('data-cloth-reveal', '');
      unlock();
      return () => hero.removeAttribute('data-cloth-reveal');
    }
    const composition = strip.parentElement!;
    const words = Array.from(composition.querySelectorAll<HTMLElement>(`.${styles.word}`));
    const tiles = Array.from(panels.children) as HTMLElement[];
    const stripBounds = strip.getBoundingClientRect();
    const heroBounds = hero.getBoundingClientRect();
    const wordBounds = words.map(word => word.getBoundingClientRect());
    const gap = parseFloat(getComputedStyle(composition).columnGap) || 0;
    const centerOffsetX = window.innerWidth / 2 -
      (heroBounds.left + heroBounds.width / 2 + (wordBounds[0].width - wordBounds[1].width) / 2);
    const centerOffsetY = window.innerHeight / 2 - (stripBounds.top + stripBounds.height / 2);
    const tileBounds = tiles.map(tile => tile.getBoundingClientRect());
    const tileWidth = tileBounds[0].width;
    const tileGap = parseFloat(getComputedStyle(panels).columnGap) || 0;
    const outerShare = (2 * tileWidth + tileGap) / stripBounds.width;
    const render = (progress: number) => {
      const overlap = Math.min(1, Math.max(0, (progress - .75) / .25));
      composition.style.setProperty('--overlap-progress', String(overlap * overlap * (3 - 2 * overlap)));
      // The outer cards fill the first opening. Once full size, they move
      // apart while the inner cards grow in the space between them.
      const outerStart = .045;
      const outer = Math.min(Math.max((progress - outerStart) / (outerShare - outerStart), 0), 1);
      const inner = Math.max(0, (progress - outerShare) / (1 - outerShare));
      strip.style.width = `${stripBounds.width * progress}px`;
      composition.style.columnGap = `${gap * outer}px`;
      const stripRect = strip.getBoundingClientRect();
      const openingLeft = stripRect.left;
      const openingRight = stripRect.right;
      const stripCenter = stripRect.left + stripRect.width / 2;
      const padding = Math.min(6, Math.max(0, openingRight - openingLeft) * .04);
      const halfExtent = (tileWidth + tileGap) * (outer / 2 + inner) + tileWidth * outer / 2;
      const available = Math.max(0, openingRight - openingLeft - 2 * padding);
      const fit = halfExtent > 0 ? Math.min(1, available / (2 * halfExtent)) : 1;
      const minCenter = openingLeft + padding + halfExtent * fit;
      const maxCenter = openingRight - padding - halfExtent * fit;
      const center = Math.max(minCenter, Math.min(maxCenter, stripCenter + centerOffsetX * (1 - progress)));
      tiles.forEach((tile, index) => {
        const bounds = tileBounds[index];
        const offsetX = bounds.left + bounds.width / 2 - (stripBounds.left + stripBounds.width / 2);
        const offsetY = bounds.top + bounds.height / 2 - (stripBounds.top + stripBounds.height / 2);
        const isOuter = index === 0 || index === 3;
        const scale = isOuter ? outer : inner;
        const direction = index < 2 ? -1 : 1;
        const targetX = direction * (tileWidth + tileGap) *
          (isOuter ? outer / 2 + inner : inner / 2);
        const x = targetX * fit - offsetX + center - stripCenter;
        const y = offsetY * (scale * fit - 1) + centerOffsetY * (1 - progress);
        tile.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale * fit})`;
      });
    };
    const reset = () => {
      composition.style.removeProperty('--overlap-progress');
      strip.style.removeProperty('width');
      composition.style.removeProperty('column-gap');
      tiles.forEach(tile => tile.style.removeProperty('transform'));
    };
    render(0);
    hero.setAttribute('data-cloth-reveal', '');
    const opening = { progress: 0 };
    const releasePage = () => {
      reset();
      unlock();
    };
    const tween = gsap.to(opening, {
      progress: 1, duration: 1.35, delay: .2, ease: 'power2.inOut',
      onUpdate: () => render(opening.progress), onComplete: releasePage,
    });
    // Finish the measured reveal before the browser suspends its animation clock.
    const settleReveal = () => {
      if (tween.isActive() || opening.progress < 1) tween.progress(1);
    };
    const onVisibility = () => { if (document.hidden) settleReveal(); };
    const onPageShow = () => { if (opening.progress < 1) settleReveal(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('resize', settleReveal);
    const skipAnimation = () => {
      if (motion.matches) { tween.kill(); releasePage(); }
    };
    motion.addEventListener('change', skipAnimation);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('resize', settleReveal);
      motion.removeEventListener('change', skipAnimation);
      tween.kill();
      hero.removeAttribute('data-cloth-reveal');
      reset();
    };
  }, [introReady]);

  return <div ref={heroRef} className={styles.overlay} data-index-hero>
    <div className={styles.composition}>
      <h1 className={styles.visuallyHidden}>Adam</h1>
      <span className={styles.word} data-word="Ad" aria-hidden="true">Ad</span>
      <div ref={stripRef} className={styles.strip}>
        <div ref={panelsRef} className={styles.panels}>
          {panels.map((project, index) => <div
            key={project.title} className={`${styles.tile} ${index % 2 ? styles.lowered : ''}`}
            onDragStart={event => event.preventDefault()}>
            <ClothPhoto src={project.image} phase={index * 1.8} />
            <span className={styles.title}>
              <span>{project.title}</span>
              <small>({project.number})</small>
            </span>
          </div>)}
        </div>
      </div>
      <span className={styles.word} data-word="am" aria-hidden="true">am</span>
    </div>
    {!introReady && <IndexMorph onComplete={finishMorph} />}
    <button className={styles.scroll} type="button" onClick={() => {
      document.querySelector('.home-content')?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    }}>
      Scroll <svg viewBox="0 0 24 14" aria-hidden="true"><path d="M1 2 12 8 23 2 12 13Z" fill="currentColor" /></svg>
    </button>
  </div>;
}
