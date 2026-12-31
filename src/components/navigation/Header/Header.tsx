import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { gsap, useGSAP } from '../../../animations/gsapConfig';
import SiteControls from '../SiteControls/SiteControls';
import styles from './Header.module.scss';

const HEADER_ENTRANCE_EVENT = 'portfolio:header-entrance-complete';
const HEADER_ENTRANCE_START_EVENT = 'portfolio:header-entrance-start';

function RollingLabel({ label }: { label: string }) {
  return <span className={styles.label} aria-hidden="true">
    {Array.from(label).map((character, index) => (
      <span className={styles.letterWindow} key={`${character}-${index}`}>
        <span className={styles.letterTrack} style={{ '--letter-index': index } as CSSProperties}>
          <span className={styles.letter}>{character}</span>
          <span className={styles.letter}>{character}</span>
        </span>
      </span>
    ))}
  </span>;
}

export default function Header() {
  const headerRef = useRef<HTMLElement>(null);
  const legalDialogRef = useRef<HTMLDialogElement>(null);
  const legalTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [legalPage, setLegalPage] = useState<'terms' | 'privacy' | null>(null);

  useEffect(() => {
    const dialog = legalDialogRef.current;
    if (legalPage && dialog && !dialog.open) dialog.showModal();
  }, [legalPage]);

  const closeLegal = () => {
    setLegalPage(null);
    legalTriggerRef.current?.focus();
  };
  const { pathname } = useLocation();

  const completeEntrance = () => {
    document.documentElement.dataset.headerEntranceComplete = 'true';
    window.dispatchEvent(new Event(HEADER_ENTRANCE_EVENT));
  };

  useGSAP(() => {
    const header = headerRef.current;
    if (!header) return;

    const topLinks = Array.from(header.querySelectorAll<HTMLElement>('[data-header-nav-item]'));
    const email = header.querySelector<HTMLElement>('[data-header-email]');
    const bottomItems = Array.from(header.querySelectorAll<HTMLElement>('[data-header-bottom-item]'));
    const entrants = [...topLinks, email, ...bottomItems].filter((item): item is HTMLElement => Boolean(item));
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const waitingForHero = document.documentElement.hasAttribute('data-hero-loading');

    if (reduceMotion || document.documentElement.dataset.headerEntranceComplete === 'true') {
      gsap.set(entrants, { autoAlpha: 1, x: 0, y: 0 });
      if (reduceMotion) completeEntrance();
      return;
    }

    gsap.set(entrants, { autoAlpha: 0 });
    gsap.set(topLinks, { x: -18, y: -18, transformOrigin: 'top left' });
    if (email) gsap.set(email, { x: 18, y: -18, transformOrigin: 'top right' });
    bottomItems.forEach((item, index) => gsap.set(item, {
      x: index === 0 ? -18 : 18,
      y: 18,
      transformOrigin: index === 0 ? 'bottom left' : 'bottom right',
    }));

    let timeline: gsap.core.Timeline | undefined;
    const enter = () => {
    const entrance = gsap.timeline({
      onStart: () => window.dispatchEvent(new Event(HEADER_ENTRANCE_START_EVENT)),
      onComplete: completeEntrance,
    });
    timeline = entrance;
    entrance.set(entrants, { autoAlpha: 1 }, 0);
    topLinks.forEach((item, index) => entrance.to(item, {
      x: 0, y: 0, duration: .76, ease: 'power3.out',
    }, index * .035));
    if (email) entrance.to(email, { x: 0, y: 0, duration: .76, ease: 'power3.out' }, .03);
    bottomItems.forEach((item, index) => entrance.to(item, {
      x: 0, y: 0, duration: .7, ease: 'power3.out',
    }, .12 + index * .035));
    };
    if (waitingForHero) {
      const enterAfterHero = () => {
        enter();
      };
      window.addEventListener('portfolio:hero-ready', enterAfterHero, { once: true });
      return () => {
        window.removeEventListener('portfolio:hero-ready', enterAfterHero);
        timeline?.kill();
      };
    }
    enter();
    return () => timeline?.kill();
  }, { scope: headerRef, dependencies: [pathname] });

  return <header ref={headerRef} className={styles.header} data-site-header>
    {pathname === '/' && <NavLink to="/" end className={styles.monogram} aria-label="Adam Bahloul home">
      <img src="/images/logo.png" alt="" />
    </NavLink>}
    <div className={styles.topRow}>
      <nav className={styles.navigation} aria-label="Main navigation">
        <ul className={styles.navItems}>
          <li><NavLink to="/" end className={styles.link} aria-label="Index" data-header-nav-item data-ui-sound>
            <RollingLabel label="INDEX" />
          </NavLink></li>
          <li><NavLink to="/work" className={styles.link} aria-label="Work" data-header-nav-item data-ui-sound>
            <RollingLabel label="WORK" />
          </NavLink></li>
          <li><NavLink to="/about" className={styles.link} aria-label="About" data-header-nav-item data-ui-sound>
            <RollingLabel label="ABOUT" />
          </NavLink></li>
          <li><SiteControls inline triggerClassName={styles.link} /></li>
        </ul>
      </nav>
      <a className={styles.email} href="mailto:adamsbahloul@gmail.com" data-header-email>
        ADAMSBAHLOUL@GMAIL.COM
      </a>
    </div>
  </header>;
}
