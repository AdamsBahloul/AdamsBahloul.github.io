import { useRef, type CSSProperties } from 'react';
import { NavLink } from 'react-router-dom';
import { gsap, ScrollTrigger, useGSAP } from '../../animations/gsapConfig';
import AboutIntro from '../../components/sections/AboutIntro/AboutIntro';
import AboutFeature from '../../components/sections/AboutFeature/AboutFeature';
import ProjectShowcase from '../../components/sections/ProjectShowcase/ProjectShowcase';
import SkillsShowcase from '../../components/sections/SkillsShowcase/SkillsShowcase';
import './Home.scss';

const images = [
  {
    src: './images/projectPic5.webp',
    alt: 'Retro-futurist poster with a central portrait and teal and red geometric shapes',
    x: -18, y: 4, rotation: -8, depth: -56, tiltX: 4, tiltY: -5,
    spreadX: -112, spreadY: -28, spreadRotation: -15, spreadDepth: -78, spreadTiltX: 5, spreadTiltY: -10,
  },
  {
    src: './images/project11.webp',
    alt: 'Sculptural concrete architecture',
    x: -9, y: -8, rotation: -4, depth: -28, tiltX: -2, tiltY: -3,
    spreadX: -60, spreadY: -42, spreadRotation: -8, spreadDepth: -38, spreadTiltX: -3, spreadTiltY: -6,
  },
  {
    src: './images/projectPic3.webp',
    alt: 'Illustrated robotic form with mechanical components and a technical layout',
    x: 0, y: 0, rotation: 0, depth: 0, tiltX: 2, tiltY: 0,
    spreadX: 0, spreadY: 22, spreadRotation: 1, spreadDepth: 0, spreadTiltX: 2, spreadTiltY: 0,
  },
  {
    src: './images/projectPic1.jpeg',
    alt: 'Black-and-white robotics poster featuring technical diagrams and typography',
    x: 9, y: -5, rotation: 4, depth: 30, tiltX: -3, tiltY: 4,
    spreadX: 58, spreadY: -30, spreadRotation: 9, spreadDepth: 42, spreadTiltX: -4, spreadTiltY: 7,
  },
  {
    src: './images/projectPic2.jpeg',
    alt: 'Colorful circuit board illustration with a winding path and circuit components',
    x: 18, y: 8, rotation: 8, depth: 60, tiltX: 3, tiltY: 5,
    spreadX: 112, spreadY: 15, spreadRotation: 15, spreadDepth: 82, spreadTiltX: 4, spreadTiltY: 11,
  },
];

export default function Home() {
  const sectionRef = useRef<HTMLElement>(null);
  const stackRef = useRef<HTMLAnchorElement>(null);

  useGSAP(() => {
    const section = sectionRef.current;
    const stack = stackRef.current;
    if (!section || !stack) return;

    const media = gsap.matchMedia(section);
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const wordmark = section.querySelector('[data-home-wordmark]');
      const creditLine = section.querySelector('[data-home-credit-line]');
      const cards = Array.from(stack.querySelectorAll<HTMLElement>('[data-home-card]'));
      if (!wordmark || !creditLine || !cards.length) return;

      gsap.set(wordmark, { scale: 1.24, opacity: 0, transformOrigin: 'center center' });
      gsap.set(creditLine, { yPercent: 105, autoAlpha: 0 });
      gsap.set(cards, { css: { '--entrance-y': '100vh', '--scroll-y': '0px' } });

      let stackExit: gsap.core.Timeline | undefined;
      let stackReturn: gsap.core.Tween | undefined;
      let stackEntrance: gsap.core.Tween | undefined;
      let revealFallback = 0;
      let headerMotionStarted = false;
      let headerMotionComplete = false;
      let cardsRequested = false;
      let cardsStarted = false;
      let creditStarted = false;
      const revealCards = () => {
        if (!cardsRequested || !headerMotionComplete || cardsStarted) return;
        cardsStarted = true;
        stackEntrance = gsap.to(cards, {
          css: { '--entrance-y': '0px' },
          duration: 0.64,
          stagger: 0.055,
          ease: 'power3.inOut',
        });
      };
      const startHeaderMotion = () => {
        if (headerMotionStarted) return;
        headerMotionStarted = true;
        gsap.timeline({ onComplete: () => {
          headerMotionComplete = true;
          revealCards();
        } })
          .to(wordmark, { scale: 1, opacity: 1, duration: 0.62, ease: 'power3.out' }, 0);
      };
      const startCards = () => {
        cardsRequested = true;
        revealCards();
      };

      const startCredit = () => {
        if (creditStarted) return;
        creditStarted = true;
        gsap.to(creditLine, { yPercent: 0, autoAlpha: 1, duration: 0.46, ease: 'power3.out' });
      };

      const onHeaderEntranceStart = () => startHeaderMotion();
      const onHeaderEntranceComplete = () => { startCards(); startCredit(); };
      window.addEventListener('portfolio:header-entrance-start', onHeaderEntranceStart);
      window.addEventListener('portfolio:header-entrance-complete', onHeaderEntranceComplete);
      revealFallback = window.setTimeout(() => {
        startHeaderMotion();
        startCards();
        startCredit();
      }, 1800);
      if (document.documentElement.dataset.headerEntranceComplete === 'true') {
        startHeaderMotion();
        startCards();
        startCredit();
        window.clearTimeout(revealFallback);
      }

      const scrollExit = ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: '+=320',
        invalidateOnRefresh: true,
        onEnter: () => {
          stackReturn?.kill();
          stackExit?.kill();
          stackExit = gsap.timeline();
          [...cards].reverse().forEach((card, index) => {
            stackExit?.to(card, {
              css: { '--scroll-y': () => `${-window.innerHeight}px` },
              autoAlpha: 0,
              duration: 0.64,
              ease: 'power3.inOut',
            }, index * 0.055);
          });
        },
        onLeaveBack: () => {
          stackExit?.kill();
          gsap.set(cards, { css: { '--entrance-y': '0px', '--scroll-y': '100vh' }, autoAlpha: 0 });
          stackReturn = gsap.to(cards, {
            css: { '--scroll-y': '0px' },
            autoAlpha: 1,
            duration: 0.64,
            stagger: 0.055,
            ease: 'power3.inOut',
            overwrite: true,
          });
        },
      });

      const scatterCards = (expanded: boolean) => {
        cards.forEach((card, index) => {
          const image = images[index];
          gsap.to(card, {
            duration: expanded ? 0.82 : 0.72,
            ease: expanded ? 'power3.out' : 'power3.inOut',
            overwrite: 'auto',
            css: {
              '--card-x': `${expanded ? image.spreadX : image.x}px`,
              '--card-y': `${expanded ? image.spreadY : image.y}px`,
              '--card-rotation': `${expanded ? image.spreadRotation : image.rotation}deg`,
              '--card-depth': `${expanded ? image.spreadDepth : image.depth}px`,
              '--card-tilt-x': `${expanded ? image.spreadTiltX : image.tiltX}deg`,
              '--card-tilt-y': `${expanded ? image.spreadTiltY : image.tiltY}deg`,
            },
          });
        });
      };

      const onPointerEnter = () => scatterCards(true);
      const onPointerLeave = () => scatterCards(false);
      const onFocusOut = (event: Event) => {
        const relatedTarget = (event as globalThis.FocusEvent).relatedTarget;
        if (!(relatedTarget instanceof Node) || !stack.contains(relatedTarget)) {
          scatterCards(false);
        }
      };

      const supportsHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      if (supportsHover) {
        stack.addEventListener('pointerenter', onPointerEnter);
        stack.addEventListener('pointerleave', onPointerLeave);
      }
      stack.addEventListener('focusin', onPointerEnter);
      stack.addEventListener('focusout', onFocusOut);

      return () => {
        window.removeEventListener('portfolio:header-entrance-start', onHeaderEntranceStart);
        window.removeEventListener('portfolio:header-entrance-complete', onHeaderEntranceComplete);
        window.clearTimeout(revealFallback);
        if (supportsHover) {
          stack.removeEventListener('pointerenter', onPointerEnter);
          stack.removeEventListener('pointerleave', onPointerLeave);
        }
        stack.removeEventListener('focusin', onPointerEnter);
        stack.removeEventListener('focusout', onFocusOut);
        stackEntrance?.kill();
        scrollExit.kill();
        stackExit?.kill();
        stackReturn?.kill();
      };
    });

    return () => media.revert();
  }, { scope: sectionRef, dependencies: [] });

  return <>
    <section ref={sectionRef} className="home-page" id="home" aria-label="Portfolio introduction">
      <NavLink
        ref={stackRef}
        className="home-page__stack"
        to="/work"
        aria-label="Explore selected work"
        data-home-stack
        data-ui-sound
      >
        {images.map((image) => (
          <span
            className="home-page__card"
            key={image.src}
            data-home-card
            style={{
              '--card-x': `${image.x}px`,
              '--card-y': `${image.y}px`,
              '--card-rotation': `${image.rotation}deg`,
              '--card-depth': `${image.depth}px`,
              '--card-tilt-x': `${image.tiltX}deg`,
              '--card-tilt-y': `${image.tiltY}deg`,
            } as CSSProperties}
          >
            <img src={image.src} alt="" loading="eager" decoding="async" />
          </span>
        ))}
      </NavLink>

      <img
        className="home-page__wordmark"
        src="/images/biglogo.png"
        alt="Adam Bahloul"
        width="4749"
        height="1080"
        loading="eager"
        fetchPriority="high"
        data-home-wordmark
      />
      <p className="home-page__credit">
        <a className="home-page__cta" href="/#contact" data-ui-sound aria-label="Let’s talk">
          <span className="home-page__credit-clip">
            <span className="home-page__credit-line" data-home-credit-line>LET’S TALK <span aria-hidden="true">↗</span></span>
          </span>
        </a>
      </p>

    </section>
    <div className="home-page__section-gap" aria-hidden="true" />
    <AboutIntro />
    <ProjectShowcase />
    <AboutFeature id="about-profile" />
    <SkillsShowcase />
  </>;
}
