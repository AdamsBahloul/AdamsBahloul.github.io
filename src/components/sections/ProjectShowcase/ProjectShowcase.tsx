import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { gsap, ScrollTrigger, useGSAP } from '../../../animations/gsapConfig';
import { useLenis } from '../../../hooks/useLenis';
import { playRatchetSound } from '../../../utils/uiSound';
import { projects } from '../../../data/projects';
import styles from './ProjectShowcase.module.scss';

const PROJECT_SCROLL_SPAN = 0.32;
const PROJECT_ENTER_THRESHOLD = 0.18;
const PROJECT_EXIT_THRESHOLD = 0.12;

export default function ProjectShowcase() {
  const sectionRef = useRef<HTMLElement>(null);
  const activeIndexRef = useRef(0);
  const directionRef = useRef<1 | -1>(1);
  const scrollVelocityRef = useRef(0);
  const touchStartY = useRef<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [scrollIntensity, setScrollIntensity] = useState(0);
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });
  const lenis = useLenis();

  useEffect(() => {
    const onResize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const updateActiveProject = (index: number, velocity = scrollVelocityRef.current) => {
    const next = Math.max(0, Math.min(projects.length - 1, index));
    if (next === activeIndexRef.current) return;
    directionRef.current = next > activeIndexRef.current ? 1 : -1;
    activeIndexRef.current = next;
    const intensity = Math.min(Math.abs(velocity) / 1500, 1);
    setScrollIntensity(intensity);
    playRatchetSound(velocity || 700);
    setActiveIndex(next);
  };

  useGSAP(() => {
    const section = sectionRef.current;
    if (!section) return;
    const media = gsap.matchMedia(section);
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const trigger = ScrollTrigger.create({
        id: 'home-project-gallery',
        trigger: section,
        start: 'top top',
        end: () => `+=${window.innerHeight * (projects.length - 1) * PROJECT_SCROLL_SPAN}`,
        pin: true,
        pinSpacing: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          scrollVelocityRef.current = self.getVelocity();
          const stepProgress = self.progress * (projects.length - 1);
          let candidate = activeIndexRef.current;
          while (candidate < projects.length - 1 && stepProgress >= candidate + PROJECT_ENTER_THRESHOLD) candidate += 1;
          while (candidate > 0 && stepProgress <= candidate - 1 + PROJECT_EXIT_THRESHOLD) candidate -= 1;
          updateActiveProject(candidate, scrollVelocityRef.current);
        },
      });
      return () => trigger.kill();
    });
    return () => media.revert();
  }, { scope: sectionRef, dependencies: [] });

  useGSAP(() => {
    const section = sectionRef.current;
    const activeImage = section?.querySelector<HTMLElement>('[data-active-image]');
    const metadata = section?.querySelectorAll<HTMLElement>('[data-gallery-copy]');
    if (!activeImage || !metadata) return;

    const intensity = scrollIntensity;
    gsap.fromTo(activeImage,
      { scale: 1.06 + intensity * 0.055, y: directionRef.current * (14 + intensity * 34), filter: `blur(${4 + intensity * 7}px)` },
      { scale: 1, y: 0, filter: 'blur(0px)', duration: 0.76 - intensity * 0.4, ease: 'power3.out', overwrite: true },
    );
    gsap.fromTo(metadata,
      { autoAlpha: 0, y: directionRef.current * (8 + intensity * 10) },
      { autoAlpha: 1, y: 0, duration: 0.42 - intensity * 0.2, stagger: 0.025, ease: 'power2.out', overwrite: true },
    );
  }, { scope: sectionRef, dependencies: [activeIndex, scrollIntensity], revertOnUpdate: true });

  const navigateToProject = (index: number) => {
    const next = (index + projects.length) % projects.length;
    const trigger = ScrollTrigger.getById('home-project-gallery');
    if (!trigger) {
      updateActiveProject(next, 700);
      return;
    }
    const progress = next / (projects.length - 1);
    const scrollPosition = trigger.start + (trigger.end - trigger.start) * progress;
    if (next !== activeIndexRef.current) directionRef.current = next > activeIndexRef.current ? 1 : -1;
    if (lenis) lenis.scrollTo(scrollPosition, { duration: 0.65, lock: true });
    else window.scrollTo({ top: scrollPosition, behavior: 'smooth' });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      navigateToProject(activeIndexRef.current + 1);
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      navigateToProject(activeIndexRef.current - 1);
    }
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    if (touchStartY.current === null) return;
    const distance = touchStartY.current - event.changedTouches[0].clientY;
    touchStartY.current = null;
    if (Math.abs(distance) > 34) navigateToProject(activeIndexRef.current + (distance > 0 ? 1 : -1));
  };

  const activeProject = projects[activeIndex];
  const activeWidth = viewport.width <= 704
    ? Math.min(viewport.width * 0.64, 416)
    : Math.min(viewport.width * 0.28, viewport.height * 0.54);
  const activeHeight = activeWidth / 1.32;
  const thumbnailWidth = Math.min(Math.max(viewport.width * 0.046, 32), 80);
  const thumbnailHalfHeight = thumbnailWidth / 1.45 / 2;
  const thumbnailStep = viewport.height * 0.095;

  return (
    <section
      ref={sectionRef}
      className={styles.section}
      style={{ '--transition-duration': `${820 - scrollIntensity * 480}ms` } as React.CSSProperties}
      id="work"
      aria-label="Selected projects"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={(event) => { touchStartY.current = event.touches[0].clientY; }}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => { touchStartY.current = null; }}
    >
      <div className={styles.gallery}>
        <div className={`${styles.metadata} ${styles.metadataLeft}`} data-gallery-copy>
          <span className={styles.index}>{String(activeIndex + 1).padStart(2, '0')} / {String(projects.length).padStart(2, '0')}</span>
          <h2 className={styles.projectName}>{activeProject.title}</h2>
        </div>

        <div className={styles.stage} aria-label="Project gallery. Scroll, click a thumbnail, or use the arrow keys to change projects.">
          <ol className={styles.track} aria-label="Projects">
            {projects.map((project, index) => {
              let offset = (index - activeIndex + projects.length) % projects.length;
              if (offset > projects.length / 2) offset -= projects.length;
              const distance = Math.abs(offset);
              const isActive = offset === 0;
              const slotY = offset === 0 ? 0 : Math.sign(offset) * (
                activeHeight / 2 + thumbnailHalfHeight + viewport.height * 0.035 + (distance - 1) * thumbnailStep
              );
              const opacity = [1, .55, .22, .075, .025][distance] ?? 0;
              const scale = [1, .9, .65, .43, .3][distance] ?? .22;
              const blur = [0, 2, 4.5, 7, 9][distance] ?? 11;
              return (
                <li
                  className={`${styles.item} ${isActive ? styles.itemActive : ''}`}
                  key={`${project.slug}-${index}`}
                  style={{ '--slot-y': `${slotY}px`, '--item-opacity': opacity, '--item-scale': scale, '--item-blur': `${blur}px`, zIndex: isActive ? 10 : 7 - distance } as React.CSSProperties}
                >
                  <Link
                    className={styles.projectLink}
                    to={`/work/${project.slug}`}
                    aria-label={isActive ? `Open ${project.title} project` : `Select ${project.title}`}
                    aria-current={isActive ? 'true' : undefined}
                    data-active-frame={isActive ? '' : undefined}
                    onClick={(event) => {
                      if (!isActive) {
                        event.preventDefault();
                        navigateToProject(index);
                      }
                    }}
                  >
                    <img
                      className={styles.image}
                      src={project.coverImage}
                      alt={isActive ? project.coverAlt : ''}
                      loading={distance < 2 ? 'eager' : 'lazy'}
                      decoding="async"
                      fetchPriority={isActive ? 'high' : 'auto'}
                      data-active-image={isActive ? '' : undefined}
                    />
                    {isActive && <span className={styles.cornerMarks} aria-hidden="true" />}
                  </Link>
                </li>
              );
            })}
          </ol>
          <span className={styles.liveStatus} aria-live="polite" aria-atomic="true">{activeProject.title}, {String(activeIndex + 1).padStart(2, '0')} of {projects.length}</span>
        </div>

        <div className={`${styles.metadata} ${styles.metadataRight}`} data-gallery-copy>
          <span className={styles.year}>{activeProject.year}</span>
          <p className={styles.category}>{activeProject.category}</p>
        </div>
      </div>
    </section>
  );
}
