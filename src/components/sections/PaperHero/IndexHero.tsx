import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from '../../../animations/gsapConfig';
import { projects } from '../../../data/projects';
import IndexMorph from './IndexMorph';
import ClothPhoto from './ClothPhoto';
import styles from './IndexHero.module.scss';

/** The Index word opens around the project panels and stays open as the hero. */
export default function IndexHero() {
  const heroRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const panelsRef = useRef<HTMLDivElement>(null);
  const [introReady, setIntroReady] = useState(() => !document.documentElement.hasAttribute('data-hero-loading'));
  const finishMorph = useCallback(() => setIntroReady(true), []);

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
    if (motion.matches) { unlock(); return; }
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
      // The outer cards fill the first opening. Once full size, they move
      // apart while the inner cards grow in the space between them.
      const outerStart = .045;
      const outer = Math.min(Math.max((progress - outerStart) / (outerShare - outerStart), 0), 1);
      const inner = Math.max(0, (progress - outerShare) / (1 - outerShare));
      strip.style.width = `${stripBounds.width * progress}px`;
      composition.style.columnGap = `${gap * outer}px`;
      const openingLeft = words[0].getBoundingClientRect().right;
      const openingRight = words[1].getBoundingClientRect().left;
      const stripRect = strip.getBoundingClientRect();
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
      strip.style.removeProperty('width');
      composition.style.removeProperty('column-gap');
      tiles.forEach(tile => tile.style.removeProperty('transform'));
    };
    render(0);
    const opening = { progress: 0 };
    const releasePage = () => {
      reset();
      unlock();
    };
    const tween = gsap.to(opening, {
      progress: 1, duration: 1.35, delay: .2, ease: 'power2.inOut',
      onUpdate: () => render(opening.progress), onComplete: releasePage,
    });
    const skipAnimation = () => {
      if (motion.matches) { tween.kill(); releasePage(); }
    };
    motion.addEventListener('change', skipAnimation);
    return () => {
      motion.removeEventListener('change', skipAnimation);
      tween.kill();
      reset();
    };
  }, [introReady]);

  return <div ref={heroRef} className={styles.overlay} data-index-hero>
    <div className={styles.composition}>
      <h1 className={styles.visuallyHidden}>Index</h1>
      <span className={styles.word} aria-hidden="true">In</span>
      <div ref={stripRef} className={styles.strip}>
        <div ref={panelsRef} className={styles.panels}>
          {projects.slice(0, 4).map((project, index) => <div
            key={project.slug} className={`${styles.tile} ${index % 2 ? styles.lowered : ''}`}
            onDragStart={event => event.preventDefault()}>
            <ClothPhoto src={project.coverImage} phase={index * 1.8} />
            <span className={styles.title}>{project.title}</span>
          </div>)}
        </div>
      </div>
      <span className={styles.word} aria-hidden="true">dex</span>
    </div>
    {!introReady && <IndexMorph onComplete={finishMorph} />}
  </div>;
}
