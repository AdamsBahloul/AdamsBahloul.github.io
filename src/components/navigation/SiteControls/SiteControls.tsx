import { useEffect, useRef, useState } from 'react';
import { ArrowUp, AudioLines, ChevronDown, Palette } from 'lucide-react';
import GestureControls from '../Header/GestureControls';
import Chatbot from '../Chatbot/Chatbot';
import { playUiSound, setUiSoundEnabled } from '../../../utils/uiSound';
import { useLenis } from '../../../hooks/useLenis';
import styles from './SiteControls.module.scss';

type Theme = 'light' | 'dark' | 'red';
const themeNames: Record<Theme, string> = { light: 'Light', dark: 'Dark', red: 'Red' };

function readTheme(): Theme {
  const current = document.documentElement.dataset.theme;
  if (current === 'dark' || current === 'red' || current === 'light') return current;
  const themes: Theme[] = ['light', 'dark', 'red'];
  return themes[Math.floor(Math.random() * themes.length)];
}

function readSoundSetting() {
  try { return localStorage.getItem('portfolio-sound') !== 'off'; }
  catch { return true; }
}

export default function SiteControls() {
  const lenis = useLenis();
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(readSoundSetting);
  const optionsRef = useRef<HTMLDivElement>(null);
  const optionsToggleRef = useRef<HTMLButtonElement>(null);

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
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('portfolio-theme', theme); } catch { /* Theme still applies for this visit. */ }
  }, [theme]);

  useEffect(() => {
    setUiSoundEnabled(soundOn);
    try { localStorage.setItem('portfolio-sound', soundOn ? 'on' : 'off'); } catch { /* Sound still applies for this visit. */ }
  }, [soundOn]);

  useEffect(() => {
    if (!optionsOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !optionsRef.current?.contains(event.target)) setOptionsOpen(false);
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
    <div className={styles.options} ref={optionsRef}>
      <button ref={optionsToggleRef} className={`${styles.optionsToggle} ${optionsOpen ? styles.optionsToggleOpen : ''}`} type="button" aria-label="Fun features"
        aria-haspopup="true" aria-expanded={optionsOpen} aria-controls="display-options"
        onClick={() => setOptionsOpen((open) => !open)} data-ui-sound>
        <span>FUN FEATURES</span>
        <ChevronDown size={14} strokeWidth={2} aria-hidden="true" />
      </button>
      <div id="display-options" className={`${styles.optionsMenu} ${optionsOpen ? styles.optionsMenuOpen : ''}`} role="group"
        aria-label="Display and interaction options" aria-hidden={!optionsOpen} inert={!optionsOpen}>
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
            onClick={() => setSoundOn((enabled) => !enabled)}>
            <AudioLines size={20} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
        <div className={`${styles.optionRow} ${styles.themeRow}`}>
          <span className={styles.optionLabel}><Palette size={16} aria-hidden="true" /> Color theme</span>
          <div className={styles.themeChoices} role="group" aria-label={`Choose color theme, current theme ${themeNames[theme]}`}>
            {(['light', 'dark', 'red'] as Theme[]).map((choice) => <button key={choice} className={styles.themeChoice} type="button"
              aria-label={themeNames[choice]} aria-pressed={theme === choice} onClick={() => setTheme(choice)}>
              <span className={`${styles.themeDot} ${styles[`themeDot_${choice}`]}`} aria-hidden="true" />
              <span>{themeNames[choice]}</span>
            </button>)}
          </div>
        </div>
      </div>
    </div>
    <aside className={styles.controls} aria-label="Page controls">
    <button className={styles.backTop} type="button" aria-label="Back to top" title="Back to top" onClick={backToTop}>
      <ArrowUp size={22} strokeWidth={1.8} aria-hidden="true" />
      <span>Back to top</span>
    </button>
    </aside>
  </>;
}
