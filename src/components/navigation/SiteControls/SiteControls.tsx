import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useLocation } from 'react-router-dom';
import { ArrowUp, AudioLines, ChevronDown, Palette } from 'lucide-react';
import GestureControls from '../Header/GestureControls';
import Chatbot from '../Chatbot/Chatbot';
import { playRatchetSound, playUiSound, setUiSoundEnabled } from '../../../utils/uiSound';
import { useLenis } from '../../../hooks/useLenis';
import { applyTheme, readTheme, themes, type Theme } from '../../../utils/theme';
import styles from './SiteControls.module.scss';

const themeNames: Record<Theme, string> = { light: 'Light', dark: 'Dark', white: 'White', red: 'Red', orange: 'Orange' };

function RollingFeatureLabel() {
  return <span className={styles.featureLabel} aria-hidden="true">
    {Array.from('PLAYGROUND').map((character, index) => (
      <span className={styles.featureLetterWindow} key={`${character}-${index}`}>
        <span className={styles.featureLetterTrack} style={{ '--letter-index': index } as CSSProperties}>
          <span className={styles.featureLetter}>{character}</span>
          <span className={styles.featureLetter}>{character}</span>
        </span>
      </span>
    ))}
  </span>;
}

function readSoundSetting() {
  try { return localStorage.getItem('portfolio-sound') !== 'off'; }
  catch { return true; }
}

export default function SiteControls({ inline = false, triggerClassName = '' }: { inline?: boolean; triggerClassName?: string }) {
  const lenis = useLenis();
  const { pathname } = useLocation();
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(readSoundSetting);
  const optionsRef = useRef<HTMLDivElement>(null);
  const optionsToggleRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (!optionsOpen) return;
    const position = () => {
      const rect = optionsToggleRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(17 * parseFloat(getComputedStyle(document.documentElement).fontSize), window.innerWidth - 32);
      setMenuPosition({ top: Math.min(rect.bottom + 10, Math.max(8, window.innerHeight - (menuRef.current?.offsetHeight || 260) - 8)),
        left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)) });
    };
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, { passive: true });
    return () => { window.removeEventListener('resize', position); window.removeEventListener('scroll', position); };
  }, [optionsOpen]);

  const backToTop = () => {
    if (document.querySelector('.work-canvas')) {
      window.dispatchEvent(new Event('portfolio:work-reset'));
    } else if (lenis) {
      lenis.scrollTo(0, { duration: 1.1, easing: (progress) => 1 - (1 - progress) ** 4 });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const syncTheme = () => setTheme(readTheme());
    window.addEventListener('portfolio:theme-changed', syncTheme);
    return () => window.removeEventListener('portfolio:theme-changed', syncTheme);
  }, []);

  useEffect(() => {
    setUiSoundEnabled(soundOn);
    try { localStorage.setItem('portfolio-sound', soundOn ? 'on' : 'off'); } catch { /* Sound still applies for this visit. */ }
  }, [soundOn]);

  useEffect(() => {
    const syncSound = (event: Event) => {
      const enabled = (event as CustomEvent<{ enabled?: boolean }>).detail?.enabled;
      if (typeof enabled === 'boolean') setSoundOn(enabled);
    };
    window.addEventListener('portfolio:sound-setting-changed', syncSound);
    return () => window.removeEventListener('portfolio:sound-setting-changed', syncSound);
  }, []);

  const toggleSound = () => {
    const next = !soundOn;
    setUiSoundEnabled(next);
    window.dispatchEvent(new CustomEvent('portfolio:sound-setting-changed', { detail: { enabled: next, userInitiated: next } }));
    if (next) playRatchetSound(480);
    setSoundOn(next);
  };

  useEffect(() => {
    if (!optionsOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !optionsRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setOptionsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOptionsOpen(false);
      optionsToggleRef.current?.focus();
    };
    document.addEventListener('pointerdown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [optionsOpen]);

  useEffect(() => {
    const onPointerOver = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const item = target.closest('[data-ui-sound]');
      if (!item) return;
      const previous = event.relatedTarget;
      if (previous instanceof Node && item.contains(previous)) return;
      playUiSound();
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest('[data-ui-sound]')) playUiSound();
    };
    document.addEventListener('pointerover', onPointerOver);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('pointerover', onPointerOver);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, []);

  return <>
    <div className={`${styles.options} ${inline ? styles.optionsInline : ''}`} ref={optionsRef}>
      <button ref={optionsToggleRef} className={`${styles.optionsToggle} ${inline ? triggerClassName : ''} ${optionsOpen ? styles.optionsToggleOpen : ''} ${pathname === '/playground' ? styles.optionsToggleActive : ''}`} type="button" aria-label="Playground features"
        aria-haspopup="true" aria-expanded={optionsOpen} aria-controls="display-options"
        onClick={() => setOptionsOpen((open) => !open)} data-ui-sound data-header-nav-item>
        <RollingFeatureLabel />
        <ChevronDown size={10} strokeWidth={1.8} aria-hidden="true" />
      </button>
      {createPortal(<div ref={menuRef} id="display-options" style={{ top: menuPosition.top, left: menuPosition.left }} className={`${styles.optionsMenu} ${optionsOpen ? styles.optionsMenuOpen : ''}`} role="group"
        aria-label="Playground and display options" aria-hidden={!optionsOpen} inert={!optionsOpen}>
        <div className={styles.optionRow} onClick={() => setOptionsOpen(false)}>
          <span className={styles.optionLabel}>Hand gesture</span>
          <GestureControls className={styles.gestureButton} />
        </div>
        <div className={styles.optionRow} onClick={() => setOptionsOpen(false)}>
          <span className={styles.optionLabel}>Chatbot</span>
          <Chatbot className={styles.gestureButton} />
        </div>
        <div className={styles.optionRow}>
          <span className={styles.optionLabel}>Sound</span>
          <button className={`${styles.soundButton} ${soundOn ? styles.soundOn : ''}`} type="button"
            aria-label={soundOn ? 'Turn interaction sounds off' : 'Turn interaction sounds on'} aria-pressed={soundOn}
            title={soundOn ? 'Turn interaction sounds off' : 'Turn interaction sounds on'}
            onClick={toggleSound}>
            <AudioLines size={20} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
        <div className={`${styles.optionRow} ${styles.themeRow}`}>
          <span className={styles.optionLabel}><Palette size={16} aria-hidden="true" /> Color theme</span>
          <div className={styles.themeChoices} role="group" aria-label={`Choose color theme, current theme ${themeNames[theme]}`}>
            {themes.map((choice) => <button key={choice} className={styles.themeChoice} type="button"
              aria-label={themeNames[choice]} aria-pressed={theme === choice} onClick={() => {
                applyTheme(choice);
                setTheme(choice);
              }}>
              <span className={`${styles.themeDot} ${styles[`themeDot_${choice}`]}`} aria-hidden="true" />
              <span>{themeNames[choice]}</span>
            </button>)}
          </div>
        </div>
        <NavLink to="/playground" className={styles.playgroundPage} data-ui-sound onClick={() => setOptionsOpen(false)}>
          Open Playground <span aria-hidden="true">↗</span>
        </NavLink>
      </div>, document.body)}
    </div>
    {!inline && <aside className={styles.controls} aria-label="Page controls">
    <button className={styles.backTop} type="button" aria-label="Back to top" title="Back to top" onClick={backToTop}>
      <ArrowUp size={22} strokeWidth={1.8} aria-hidden="true" />
      <span>Back to top</span>
    </button>
    </aside>}
  </>;
}
