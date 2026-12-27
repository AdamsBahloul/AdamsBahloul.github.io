import { useLayoutEffect } from 'react';
import { gsap, ScrollTrigger } from '../../animations/gsapConfig';
import { createLiquidRenderer } from '../../components/common/LiquidHeadline/liquidRenderer';
import './textMotion.scss';

const largeCandidates = 'h1, h2, h3, h4, [data-motion-headline], .editorial-intro__disciplines, .editorial-intro__statement, .hero-space__title, [data-work-left], [data-work-right], [data-motion-wordmark]';
const candidates = `${largeCandidates}, p, [role="cell"]`;
const excluded = 'nav, button, input, textarea, select, [role="dialog"], [role="timer"], [data-liquid-owned], [data-gallery-copy], [data-home-intro-animation], [aria-hidden="true"]:not([data-work-left]):not([data-work-right])';

/** Enhances page copy without changing its document layout or scroll timelines. */
export function useTextMotion(pathname: string) {
  useLayoutEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const cleanups = new Map<HTMLElement, () => void>();
    const playedElements = new WeakSet<HTMLElement>();
    let disposed = false;
    let frame = 0;

    const register = (element: HTMLElement) => {
      if (playedElements.has(element) || cleanups.has(element) || element.closest(excluded)) return;
      if (element.closest('a, [role="button"]') && !element.hasAttribute('data-motion-wordmark')) return;
      // A split work title already has a scroll timeline on its two children.
      if (element.hasAttribute('data-work-title')) return;
      if (element.parentElement?.closest('[data-text-motion]')) return;
      if (!element.textContent?.trim()) return;
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden' || !element.getClientRects().length) return;
      const size = parseFloat(style.fontSize);
      const isLarge = element.matches(largeCandidates) && (size >= 30 || element.matches('[data-motion-headline], .editorial-intro__disciplines, .editorial-intro__statement, .hero-space__title, [data-work-left], [data-work-right], [data-motion-wordmark], .editorial-intro__products, .editorial-intro__name'));
      // The original intro uses its own liquid renderer.
      if (element.querySelector('[data-liquid-owned]')) return;
      const kind = isLarge ? 'large' : 'small';
      element.dataset.textMotion = kind;
      const needsPosition = isLarge && style.position === 'static';
      if (needsPosition) element.dataset.textMotionPosition = 'true';
      let trigger: ScrollTrigger | undefined;
      let tween: gsap.core.Tween | undefined;
      let canvas: HTMLCanvasElement | undefined;
      let renderer: ReturnType<typeof createLiquidRenderer> = null;
      let played = false;

      const finish = () => {
        delete element.dataset.textMotion;
        delete element.dataset.textMotionPosition;
        element.style.removeProperty('--text-motion-blur');
        renderer?.dispose();
        // Release the GPU context as well as the texture when the morph completes.
        canvas?.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
        canvas?.remove();
        renderer = null;
        canvas = undefined;
      };

      const start = (self: ScrollTrigger) => {
        const bounds = element.getBoundingClientRect();
        if (played || bounds.bottom < -1 || bounds.top > window.innerHeight + 1) return;
        played = true;
        playedElements.add(element);
        self.kill();
        if (kind === 'small') {
          tween = gsap.to(element, {
            '--text-motion-blur': '0px', duration: .9, ease: 'power2.out',
            onComplete: finish,
          });
          return;
        }
        try {
          canvas = document.createElement('canvas');
          canvas.dataset.textMotionCanvas = 'true';
          canvas.setAttribute('aria-hidden', 'true');
          element.appendChild(canvas);
          renderer = createLiquidRenderer(canvas);
          if (!renderer || !renderer.prepareText(element)) { finish(); return; }
          element.dataset.textMotion = 'playing';
          renderer.draw(0);
          const state = { progress: 0 };
          tween = gsap.to(state, {
            progress: 1, duration: 1.55, ease: 'none',
            onUpdate: () => renderer?.draw(state.progress),
            onComplete: finish,
          });
        } catch { finish(); }
      };

      trigger = ScrollTrigger.create({
        trigger: element, start: 'top bottom',
        end: 'bottom top', onEnter: start, onEnterBack: start,
      });
      cleanups.set(element, () => {
        trigger?.kill();
        tween?.kill();
        finish();
      });
    };

    const scan = () => {
      frame = 0;
      if (disposed || motion.matches) return;
      document.querySelectorAll<HTMLElement>('main, footer').forEach((root) => {
        root.querySelectorAll<HTMLElement>(candidates).forEach(register);
      });
      // Discard triggers belonging to an unmounted route.
      cleanups.forEach((cleanup, element) => {
        if (!element.isConnected) { cleanup(); cleanups.delete(element); }
      });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(scan); };
    const observer = new MutationObserver((records) => {
      if (records.some((record) => Array.from(record.addedNodes).some((node) =>
        !(node instanceof HTMLElement && node.hasAttribute('data-text-motion-canvas'))))) schedule();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    // Wait for the actual typefaces before capturing letter outlines.
    document.fonts.ready.then(() => { if (!disposed) schedule(); });
    const reset = () => {
      cleanups.forEach((cleanup) => cleanup());
      cleanups.clear();
      if (!motion.matches) schedule();
    };
    const finishActive = () => reset();
    motion.addEventListener('change', finishActive);
    window.addEventListener('resize', finishActive);
    window.addEventListener('portfolio:theme-changed', finishActive);
    return () => {
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      motion.removeEventListener('change', finishActive);
      window.removeEventListener('resize', finishActive);
      window.removeEventListener('portfolio:theme-changed', finishActive);
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [pathname]);
}
