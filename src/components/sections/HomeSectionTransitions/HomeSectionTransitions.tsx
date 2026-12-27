import { useId, useRef } from 'react';
import { gsap, useGSAP } from '../../../animations/gsapConfig';
import styles from './HomeSectionTransitions.module.scss';

const incomingSections = ['about', 'work', 'about-profile', 'skills', 'contact'];

export default function HomeSectionTransitions() {
  const transitionRef = useRef<HTMLDivElement>(null);
  const filterId = `section-noise-${useId().replace(/:/g, '')}`;
  const gradientId = `section-gradient-${useId().replace(/:/g, '')}`;

  useGSAP(() => {
    const stage = transitionRef.current;
    const path = stage?.querySelector<SVGPathElement>('[data-swipe-path]');
    const destinationStop = stage?.querySelector<SVGStopElement>('[data-destination-color]');
    const grainStrength = stage?.querySelector<SVGFEFuncAElement>('[data-grain-strength]');
    if (!stage || !path || !destinationStop || !grainStrength) return;

    const media = gsap.matchMedia(stage);
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const transitions = incomingSections
        .map((id) => document.getElementById(id))
        .filter((section): section is HTMLElement => Boolean(section))
        .map((section) => {
          const sweep = { progress: 0 };
          const setDestinationColor = () => {
            destinationStop.setAttribute('stop-color', getComputedStyle(section).backgroundColor);
          };
          const timeline = gsap.timeline({
            scrollTrigger: {
              trigger: section,
              start: 'top bottom',
              end: 'top top',
              scrub: 0.95,
              invalidateOnRefresh: true,
              onEnter: setDestinationColor,
              onEnterBack: setDestinationColor,
            },
          });

          timeline.set(stage, { autoAlpha: 1, yPercent: 0 }, 0);
          timeline.to(sweep, {
            progress: 1,
            duration: 1,
            ease: 'none',
            onUpdate: () => {
              const coverProgress = Math.min(sweep.progress / 0.42, 1);
              const edge = 104 - coverProgress * 122;
              const curve = -Math.sin(coverProgress * Math.PI) * 11;
              path.setAttribute('d', `M -6 100 V ${edge.toFixed(2)} Q 50 ${(edge + curve).toFixed(2)} 106 ${edge.toFixed(2)} V 100 Z`);

              const exitProgress = Math.max(0, (sweep.progress - 0.42) / 0.58);
              const grainProgress = Math.max(0, (sweep.progress - 0.72) / 0.28);
              const fadeProgress = Math.max(0, (sweep.progress - 0.965) / 0.035);
              grainStrength.setAttribute('slope', (0.025 + grainProgress * 0.24).toFixed(3));
              gsap.set(stage, {
                yPercent: -exitProgress * 122,
                autoAlpha: 1 - fadeProgress,
              });
            },
          }, 0);

          return timeline;
        });

      return () => transitions.forEach((timeline) => {
        timeline.scrollTrigger?.kill();
        timeline.kill();
      });
    });

    media.add('(prefers-reduced-motion: reduce)', () => {
      gsap.set(stage, { autoAlpha: 0, clearProps: 'transform' });
    });

    return () => media.revert();
  }, { scope: transitionRef, dependencies: [] });

  return (
    <div ref={transitionRef} className={styles.stage} aria-hidden="true">
      <svg className={styles.canvas} viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="100" x2="0" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#f11b1b" />
            <stop offset=".38" stopColor="#e20d0d" />
            <stop offset=".78" stopColor="#fff" data-destination-color />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
          <filter id={filterId} x="-8%" y="-140%" width="116%" height="280%">
            <feTurbulence type="fractalNoise" baseFrequency="1.5" numOctaves="1" seed="8" result="grain" />
            <feColorMatrix in="grain" type="saturate" values="0" result="mono-grain" />
            <feComponentTransfer in="mono-grain" result="soft-grain">
              <feFuncA data-grain-strength type="linear" slope=".025" intercept="0" />
            </feComponentTransfer>
            <feBlend in="SourceGraphic" in2="soft-grain" mode="soft-light" result="textured" />
            <feTurbulence type="fractalNoise" baseFrequency=".025" numOctaves="1" seed="5" result="warp" />
            <feDisplacementMap in="textured" in2="warp" scale=".8" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
        <path
          className={styles.sweep}
          data-swipe-path
          fill={`url(#${gradientId})`}
          filter={`url(#${filterId})`}
          d="M -6 100 V 104 Q 50 104 106 104 V 100 Z"
        />
      </svg>
    </div>
  );
}
