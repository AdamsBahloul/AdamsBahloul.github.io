import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { applyTheme, readTheme, type Theme } from '../../utils/theme';
import PaperHero from '../../components/sections/PaperHero/PaperHero';
import LiquidHeadline from '../../components/common/LiquidHeadline/LiquidHeadline';
import ProjectShowcase from '../../components/sections/ProjectShowcase/ProjectShowcase';
import WorkIntro, { WorkOutro } from '../../components/sections/WorkIntro/WorkIntro';
import AwardsRecognitions from '../../components/sections/AwardsRecognitions/AwardsRecognitions';
import TimeStatement from '../../components/sections/TimeStatement/TimeStatement';
import './Home.scss';

const nameHeadline = ['Adam', 'Bahloul'] as const;

const palettes: { name: Theme; label: string; color: string }[] = [
  { name: 'light', label: 'Light', color: '#555555' },
  { name: 'dark', label: 'Dark', color: '#111111' },
  { name: 'white', label: 'White', color: '#ffffff' },
  { name: 'red', label: 'Red', color: '#ee1717' },
  { name: 'orange', label: 'Orange', color: '#ff8500' },
];

function PaletteControls() {
  const [active, setActive] = useState<Theme>(readTheme);
  useEffect(() => {
    const sync = () => setActive(readTheme());
    window.addEventListener('portfolio:theme-changed', sync);
    return () => window.removeEventListener('portfolio:theme-changed', sync);
  }, []);

  const select = (theme: Theme) => {
    applyTheme(theme);
    setActive(theme);
  };

  return <div className="editorial-intro__palettes" role="group" aria-label="Color theme">
    {palettes.map(({ name, label, color }) => <button key={name} type="button"
      className={`editorial-intro__swatch editorial-intro__swatch--${name}`}
      aria-label={`${label} theme`} aria-pressed={active === name}
      onClick={() => select(name)} style={{ '--swatch-color': color } as CSSProperties}>
      <span aria-hidden="true" />
    </button>)}
  </div>;
}

export default function Home() {
  const heroRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const hero = heroRef.current;
    const content = contentRef.current;
    if (!hero || !content) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const update = () => {
      frame = 0;
      const progress = Math.min(1, Math.max(0, window.scrollY / hero.offsetHeight));
      const bulge = motion.matches ? 0 : Math.sin(Math.PI * progress);
      content.style.setProperty('--hero-bulge', String(bulge));
      const shrink = motion.matches ? 0 : progress;
      hero.style.setProperty('--hero-scale', String(1 - .25 * shrink));
      hero.style.setProperty('--hero-inset', String(shrink));
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    motion.addEventListener('change', schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      motion.removeEventListener('change', schedule);
      content.style.removeProperty('--hero-bulge');
      hero.style.removeProperty('--hero-scale');
      hero.style.removeProperty('--hero-inset');
    };
  }, []);

  return <>
    <section ref={heroRef} className="hero-space" id="home" aria-label="Portfolio introduction">
      <div className="hero-space__frame"><PaperHero /></div>
    </section>
    <div ref={contentRef} className="home-content">
    <svg className="home-content__bulge" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M 0 100 C 28 100 34 0 50 0 C 66 0 72 100 100 100 Z" />
    </svg>
    <section className="editorial-intro" aria-label="Introduction">
      <div className="editorial-intro__rules" aria-hidden="true">
        <i /><i /><i /><i />
      </div>
      <p className="editorial-intro__location">Embedded Systems Student<br />Based In Tunis</p>
      <LiquidHeadline className="editorial-intro__name" lines={nameHeadline} />
      <p className="editorial-intro__role">Designer<br />&amp; Developer</p>
      <h2 className="editorial-intro__products">Design<br />Digital<br />Products,</h2>
      <p className="editorial-intro__disciplines">UX/UI<br />&amp; Web-<br />flow<br /><span>dev.</span></p>
      <PaletteControls />
      <p className="editorial-intro__summary">Designs and builds websites, products<br className="editorial-intro__desktop-break" /> and digital systems with focus on clarity,<br className="editorial-intro__desktop-break" /> performance, and usability.</p>
      <p className="editorial-intro__statement"><span className="editorial-intro__the">the</span><span className="editorial-intro__best">best</span><br />ideas deserve<br />execution.</p>
      <p className="editorial-intro__copyright">© ’26</p>
    </section>
    <div className="work-preview" data-work-preview>
      <WorkIntro />
      <ProjectShowcase />
      <WorkOutro />
    </div>
    <AwardsRecognitions />
    <TimeStatement />
    </div>
  </>;
}
