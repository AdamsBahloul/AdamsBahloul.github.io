import { useRef, useState } from 'react';
import { AudioLines } from 'lucide-react';
import { gsap, useGSAP } from '../../../animations/gsapConfig';
import { projects } from '../../../data/projects';
import { playRatchetSound, setUiSoundEnabled } from '../../../utils/uiSound';
import styles from './HomeHero.module.scss';

const introProjectTitles = ['SENTINEL', 'VECTOR', 'KERNEL', 'WATTWISE', 'ISI ARIANA', 'NEXUS', 'AUTONOMY', 'TESTBENCH', 'SONAR'];
const introProjects = introProjectTitles
  .map((title) => projects.find((project) => project.title === title))
  .filter((project): project is (typeof projects)[number] => Boolean(project));

const nameParts = [
  { text: 'AD', name: 'ad', className: styles.leftPart },
  { text: 'AM', name: 'am', className: styles.rightPart },
];

function readSoundPreference() {
  try { return localStorage.getItem('portfolio-sound') !== 'off'; }
  catch { return true; }
}

export default function HomeHero() {
  const heroRef = useRef<HTMLElement>(null);
  const soundEnabledRef = useRef(readSoundPreference());
  const soundUnlockedRef = useRef(false);
  const [soundEnabled, setSoundEnabled] = useState(soundEnabledRef.current);
  const [soundUnlocked, setSoundUnlocked] = useState(false);

  useGSAP(() => {
    const hero = heroRef.current;
    if (!hero) return;

    const parts = Array.from(hero.querySelectorAll<HTMLElement>('[data-hero-part]'));
    const letters = Array.from(hero.querySelectorAll<HTMLElement>('[data-hero-letter]'));
    const descriptor = hero.querySelector<HTMLElement>('[data-hero-descriptor]');
    const imageReveal = hero.querySelector<HTMLElement>('[data-image-reveal]');
    const heroReveal = hero.querySelector<HTMLElement>('[data-hero-reveal]');
    const photos = Array.from(hero.querySelectorAll<HTMLElement>('[data-project-photo]'));
    const soundControl = hero.querySelector<HTMLElement>('[data-hero-sound]');
    const header = document.querySelector<HTMLElement>('[data-site-header]');
    const navItems = Array.from(header?.querySelectorAll<HTMLElement>('[data-header-nav-item]') ?? []);
    const email = header?.querySelector<HTMLElement>('[data-header-email]');
    const bottomItems = Array.from(header?.querySelectorAll<HTMLElement>('[data-header-bottom-item]') ?? []);

    if (parts.length !== 2 || !descriptor || !imageReveal || !heroReveal || photos.length !== introProjects.length) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const alreadyEntered = document.documentElement.dataset.homeIntroComplete === 'true'
      || document.documentElement.dataset.headerEntranceComplete === 'true';
    const previousOverflow = document.body.style.overflow;
    const revealStaticHero = () => {
      gsap.set(letters, { yPercent: 0, autoAlpha: 1 });
      gsap.set(parts, { x: 0, autoAlpha: 0 });
      gsap.set(descriptor, { scaleX: 0, autoAlpha: 0 });
      gsap.set(imageReveal, { xPercent: -50, yPercent: -50, width: 0, autoAlpha: 0 });
      gsap.set(heroReveal, { clipPath: 'inset(0% 0% 0% 0%)' });
      gsap.set(photos, { autoAlpha: 0 });
      gsap.set(soundControl, { autoAlpha: 0 });
      document.documentElement.dataset.homeIntroComplete = 'true';
    };

    if (reducedMotion || alreadyEntered) {
      revealStaticHero();
      return;
    }

    document.body.style.overflow = 'hidden';
    let active = true;
    let ownsIntroRun = false;
    let timeline: gsap.core.Timeline | undefined;
    gsap.set(letters, { yPercent: 112, autoAlpha: 0 });
    gsap.set(parts, { x: 0, transformOrigin: 'center center' });
    gsap.set(descriptor, { scaleX: 0, autoAlpha: 1, transformOrigin: 'center center' });
    gsap.set(imageReveal, { xPercent: -50, yPercent: -50, width: 0, autoAlpha: 1 });
    gsap.set(heroReveal, { clipPath: 'inset(50% 50% 50% 50%)' });
    gsap.set(photos, { autoAlpha: 0 });
    if (soundControl) gsap.set(soundControl, { autoAlpha: 1 });

    const start = () => {
      if (!active) return;
      if (document.documentElement.dataset.homeIntroRunning === 'true') return;
      if (document.documentElement.dataset.headerEntranceComplete === 'true') {
        revealStaticHero();
        return;
      }
      document.documentElement.dataset.homeIntroRunning = 'true';
      ownsIntroRun = true;
      const descriptorWidth = descriptor.getBoundingClientRect().width;
      const leftBounds = parts[0].getBoundingClientRect();
      const rightBounds = parts[1].getBoundingClientRect();
      const seamOffset = window.innerWidth / 2 - (leftBounds.right + rightBounds.left) / 2;
      const seamGap = Math.max(0, rightBounds.left - leftBounds.right);
      const textDistance = Math.min(window.innerWidth * .36, Math.max(48, descriptorWidth / 2 + 22));
      // Keep the photo aperture as restrained as the reference: a small,
      // centered portrait that opens only as far as the image itself.
      const imageWidth = Math.min(window.innerWidth * .1, window.innerHeight * .13 * .7);
      const imageDistance = Math.max(0, (imageWidth - seamGap) / 2);
      const imageGapWidth = imageDistance * 2 + seamGap;
      const splitText = (at: number) => {
        timeline?.to(parts[0], { x: seamOffset - textDistance, duration: .82, ease: 'sine.inOut' }, at);
        timeline?.to(parts[1], { x: seamOffset + textDistance, duration: .82, ease: 'sine.inOut' }, at);
        timeline?.to(descriptor, { scaleX: 1, duration: .82, ease: 'sine.inOut' }, at);
      };
      const closeText = (at: number) => {
        timeline?.to(parts, { x: 0, duration: .82, ease: 'sine.inOut' }, at);
        timeline?.to(descriptor, { scaleX: 0, duration: .82, ease: 'sine.inOut' }, at);
      };
      const splitForImage = (at: number) => {
        timeline?.to(parts[0], { x: seamOffset - imageDistance, duration: .92, ease: 'sine.inOut' }, at);
        timeline?.to(parts[1], { x: seamOffset + imageDistance, duration: .92, ease: 'sine.inOut' }, at);
        timeline?.to(imageReveal, { width: imageGapWidth, duration: .92, ease: 'sine.inOut' }, at);
      };
      const showPhoto = (index: number, at: number) => {
        if (index > 0) timeline?.to(photos[index - 1], { autoAlpha: 0, duration: .055, ease: 'power1.inOut' }, at);
        timeline?.to(photos[index], { autoAlpha: 1, duration: .055, ease: 'power1.inOut' }, at);
        timeline?.call(() => {
          if (soundEnabledRef.current) playRatchetSound(1100);
        }, [], at + .025);
      };
      const closeImage = (at: number) => {
        timeline?.to(parts[0], { x: seamOffset, duration: .92, ease: 'sine.inOut' }, at);
        timeline?.to(parts[1], { x: seamOffset, duration: .92, ease: 'sine.inOut' }, at);
        timeline?.to(imageReveal, { width: 0, duration: .92, ease: 'sine.inOut' }, at);
        timeline?.set(photos, { autoAlpha: 0 }, at + .92);
        timeline?.set(imageReveal, { autoAlpha: 0 }, at + .92);
        timeline?.to(parts, { x: 0, duration: .18, ease: 'sine.inOut' }, at + .92);
      };
      const finish = () => {
        if (!active) return;
        document.body.style.overflow = previousOverflow;
        delete document.documentElement.dataset.homeIntroRunning;
        document.documentElement.dataset.homeIntroComplete = 'true';
        document.documentElement.dataset.headerEntranceComplete = 'true';
        document.documentElement.dataset.loadingComplete = 'true';
        window.dispatchEvent(new Event('portfolio:header-entrance-complete'));
        window.dispatchEvent(new Event('portfolio:loading-complete'));
      };

      timeline = gsap.timeline({ onComplete: finish });
      timeline.to(letters, {
        yPercent: 0,
        autoAlpha: 1,
        duration: .32,
        stagger: { each: .12, from: 'start' },
        ease: 'power3.out',
      }, .18);

      // The reference opens with a centered project image, then reveals its
      // descriptor in a separate text-only beat.
      splitForImage(1.28);
      showPhoto(0, 1.32);
      [0.14, 0.18, 0.24, 0.32].reduce((at, interval, index) => {
        const nextAt = at + interval;
        showPhoto(index + 1, nextAt);
        return nextAt;
      }, 1.32);
      closeImage(3.66);
      [0.30, 0.22, 0.15, 0.10].reduce((at, interval, index) => {
        const nextAt = at + interval;
        showPhoto(index + 5, nextAt);
        return nextAt;
      }, 3.70);

      splitText(5.18);
      closeText(6.72);

      // The final split carries a color field across the viewport as the name exits.
      const leftExit = -leftBounds.right - 48;
      const rightExit = window.innerWidth - rightBounds.left + 48;
      const finalExitAt = 8.64;
      timeline.to(parts[0], { x: leftExit, duration: 1.08, ease: 'sine.inOut' }, finalExitAt);
      timeline.to(parts[1], { x: rightExit, duration: 1.08, ease: 'sine.inOut' }, finalExitAt);
      timeline.to(heroReveal, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.08, ease: 'sine.inOut' }, finalExitAt);

      const revealAt = 9.78;
      if (navItems.length) {
        timeline.call(() => window.dispatchEvent(new Event('portfolio:header-entrance-start')), [], revealAt);
        navItems.forEach((item, index) => timeline?.to(item, {
          autoAlpha: 1, x: 0, y: 0, duration: .68, ease: 'power3.out',
        }, revealAt + index * .035));
        if (email) timeline.to(email, { autoAlpha: 1, x: 0, y: 0, duration: .68, ease: 'power3.out' }, revealAt + .03);
        bottomItems.forEach((item, index) => timeline?.to(item, {
          autoAlpha: 1, x: 0, y: 0, duration: .62, ease: 'power3.out',
        }, revealAt + .1 + index * .04));
      }
      if (soundControl) timeline.to(soundControl, { autoAlpha: 0, duration: .22, ease: 'power1.out' }, revealAt + .08);
      timeline.to({}, { duration: .78 }, revealAt);
    };

    // The local Syne file is preloaded in index.html. Start as soon as that
    // face is ready; project images load in the background during the title hold.
    void Promise.race([
      document.fonts.load('700 12vw Syne').then(() => undefined),
      new Promise<void>((resolve) => window.setTimeout(resolve, 450)),
    ]).then(start);

    return () => {
      active = false;
      timeline?.kill();
      if (ownsIntroRun) delete document.documentElement.dataset.homeIntroRunning;
      document.body.style.overflow = previousOverflow;
    };
  }, { scope: heroRef, dependencies: [] });

  const handleSoundClick = () => {
    const next = !soundEnabledRef.current;
    soundEnabledRef.current = next;
    setSoundEnabled(next);
    soundUnlockedRef.current = next;
    setSoundUnlocked(next);
    setUiSoundEnabled(next);
    try { localStorage.setItem('portfolio-sound', next ? 'on' : 'off'); } catch { /* Sound remains available for this visit. */ }
    window.dispatchEvent(new CustomEvent('portfolio:sound-setting-changed', { detail: { enabled: next, userInitiated: next } }));
    if (next) playRatchetSound(480);
  };

  return <section ref={heroRef} id="home" className={styles.hero} aria-label="Adam portfolio introduction" data-home-intro-animation>
    <div className={styles.nameStage}>
      <div className={styles.heroReveal} data-hero-reveal aria-hidden="true" />
      <h1 className={styles.name} aria-label="Adam" data-hero-name>
        {nameParts.map((part) => <span className={`${styles.part} ${part.className}`} data-hero-part key={part.name}>
          {Array.from(part.text).map((letter, index) => <span className={styles.letterWindow} key={`${letter}-${index}`}>
            <span className={styles.letter} data-hero-letter>{letter}</span>
          </span>)}
        </span>)}
      </h1>

      <div className={styles.descriptorMask} aria-hidden="true">
        <p className={styles.descriptor} data-hero-descriptor>ENGINEERING &amp; DESIGN</p>
      </div>

      <div className={styles.imageReveal} data-image-reveal aria-hidden="true">
        {introProjects.map((project) => <img
          key={project.slug}
          src={project.coverImage}
          alt=""
          className={styles.projectPhoto}
          loading="eager"
          decoding="async"
          data-project-photo
        />)}
      </div>
    </div>

    <button
      type="button"
      className={styles.soundToggle}
      data-hero-sound
      aria-label={soundUnlocked ? (soundEnabled ? 'Turn intro sound off' : 'Enable intro sound') : 'Enable intro sound'}
      aria-pressed={soundEnabled}
      title={soundUnlocked ? (soundEnabled ? 'Sound on' : 'Enable sound') : 'Enable sound'}
      onClick={handleSoundClick}
    >
      <AudioLines size={13} strokeWidth={1.6} aria-hidden="true" />
      <span>{soundUnlocked && soundEnabled ? 'SOUND ON' : 'ENABLE SOUND'}</span>
    </button>
  </section>;
}
