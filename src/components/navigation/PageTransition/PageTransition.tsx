import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { gsap, ScrollTrigger } from '../../../animations/gsapConfig';
import { useLenis } from '../../../hooks/useLenis';
import styles from './PageTransition.module.scss';

/** Mount inside Suspense after the route so the handoff waits for its content. */
export function RouteReady() {
  const location = useLocation();
  useLayoutEffect(() => {
    window.dispatchEvent(new CustomEvent('portfolio:route-ready', { detail: location.key }));
  }, [location.key]);
  return null;
}

export default function PageTransition({ children }: { children: ReactNode }) {
  const page = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const pending = useRef(false);
  const readyKey = useRef<string | null>(null);
  const currentKey = useRef('');
  const location = useLocation();
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const lenis = useLenis();
  const lenisRef = useRef(lenis);
  lenisRef.current = lenis;
  currentKey.current = location.key;

  const cleanup = useCallback(() => {
    timeline.current?.kill();
    timeline.current = null;
    if (page.current) gsap.set(page.current, { clearProps: 'transform,opacity,borderRadius,position,inset,width,height,overflow,zIndex,boxShadow' });
    layer.current?.replaceChildren();
    pending.current = false;
    document.documentElement.classList.remove(styles.switching);
    if (!document.documentElement.hasAttribute('data-hero-loading')) lenisRef.current?.start();
  }, []);

  const capture = useCallback(() => {
    const source = page.current, host = layer.current;
    if (!source || !host) return false;
    cleanup();
    const card = document.createElement('div');
    card.className = styles.outgoing;
    card.setAttribute('aria-hidden', 'true');
    card.inert = true;
    const copy = source.cloneNode(true) as HTMLDivElement;
    copy.className = styles.snapshot;
    copy.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    const originals = source.querySelectorAll('canvas');
    copy.querySelectorAll('canvas').forEach((canvas, i) => {
      try { canvas.getContext('2d')?.drawImage(originals[i], 0, 0); } catch { /* WebGL buffers may be unavailable. */ }
    });
    card.append(copy);
    host.append(card);
    card.scrollTop = window.scrollY;
    pending.current = true;
    document.documentElement.classList.add(styles.switching);
    lenisRef.current?.stop();
    gsap.set(source, { position: 'fixed', inset: 0, width: '100%', height: '100%', overflow: 'hidden', zIndex: 1001,
      xPercent: 108, scale: .85, borderRadius: 0, opacity: .88, transformOrigin: 'center center' });
    return true;
  }, [cleanup]);

  useEffect(() => {
    const animate = () => {
      const incoming = page.current, outgoing = layer.current?.firstElementChild;
      if (!pending.current || !incoming || !outgoing || readyKey.current !== currentKey.current) return;
      timeline.current?.kill();
      timeline.current = gsap.timeline({ onComplete: () => {
        cleanup();
        ScrollTrigger.refresh();
        const hash = window.location.hash;
        const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
        if (target) {
          if (lenisRef.current) lenisRef.current.scrollTo(target, { duration: 1.15 });
          else target.scrollIntoView({ behavior: 'smooth' });
        }
      } })
        .to(outgoing, { scale: .85, borderRadius: 0, opacity: .88, duration: .32, ease: 'power2.inOut' }, 0)
        .to(outgoing, { xPercent: -112, duration: .9, ease: 'power3.inOut' }, .21)
        .to(incoming, { xPercent: 0, duration: .9, ease: 'power3.inOut' }, .29)
        .to(incoming, { scale: 1, borderRadius: 0, opacity: 1, duration: .6,
          ease: (t: number) => 1 - Math.exp(-7 * t) * Math.cos(5 * t) }, 1.04);
    };
    const ready = (event: Event) => {
      readyKey.current = (event as CustomEvent<string>).detail;
      requestAnimationFrame(animate);
    };
    const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!anchor || anchor.target || anchor.hasAttribute('download')) return;
      if (anchor.hasAttribute('data-contact-modal')) {
        event.preventDefault(); window.dispatchEvent(new Event('portfolio:open-contact')); return;
      }
      if (anchor.hasAttribute('data-work-project')) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) {
        const target = url.hash ? document.getElementById(decodeURIComponent(url.hash.slice(1))) : null;
        if (target) {
          event.preventDefault();
          window.history.pushState(null, '', url.hash);
          const top = window.scrollY + target.getBoundingClientRect().top;
          if (lenisRef.current) lenisRef.current.scrollTo(top, { immediate: reduced(), duration: 1.15 });
          else window.scrollTo({ top, behavior: reduced() ? 'auto' : 'smooth' });
        }
        return;
      }
      if (reduced()) return;
      event.preventDefault();
      if (capture()) navigateRef.current(`${url.pathname}${url.search}${url.hash}`);
    };
    const pop = () => {
      if (reduced()) { cleanup(); return; }
      capture();
    };
    const programmatic = () => { if (!reduced()) capture(); };
    window.addEventListener('portfolio:route-ready', ready);
    document.addEventListener('click', click, true);
    window.addEventListener('popstate', pop, true);
    window.addEventListener('portfolio:before-navigation', programmatic);
    return () => {
      window.removeEventListener('portfolio:route-ready', ready);
      document.removeEventListener('click', click, true);
      window.removeEventListener('popstate', pop, true);
      window.removeEventListener('portfolio:before-navigation', programmatic);
      cleanup();
    };
  }, [capture, cleanup]);

  return <>
    <div ref={page} className={styles.page}>{children}</div>
    <div ref={layer} className={styles.layer} aria-hidden="true" />
  </>;
}
