import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from '../../animations/gsapConfig';
import { projects } from '../../data/projects';
import Chatbot from '../../components/navigation/Chatbot/Chatbot';
import './Work.scss';

const covers = [
  { image: '/images/ProjectImage00002.jpeg', slug: 'interface-studies', label: 'Masilya Beauty' },
  { image: '/images/ProjectImage00001.jpeg', slug: 'field-notes', label: 'ISI Elmanar' },
  { image: '/images/ProjectImage00005.jpeg', slug: 'afterglow', label: 'Emora Voice' },
  { image: '/images/ProjectImage00003.jpeg', slug: 'form-kit', label: 'Neural Frontier' },
  { image: '/images/project_test00009.jpeg', slug: 'double-vision', label: 'Sonar' },
  { image: '/images/project_test00010.jpeg', slug: 'blue-orbit', label: 'Vector' },
  { image: '/images/project_test00007.jpeg', slug: 'nocturne', label: 'Testbench' },
];

const suggestedQuestions = [
  'How do I get in touch?',
  'Tell me about your projects.',
  'What are you working on?',
  'What are your technical skills?',
  'Are you open to collaborations?',
  'Where can I find your CV?',
];

export default function Work() {
  const stage = useRef<HTMLElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const previous = useRef<Map<string, DOMRect> | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const indexPanel = useRef<HTMLDivElement>(null);
  const indexMotion = useRef<gsap.core.Timeline | null>(null);
  const [suggestion, setSuggestion] = useState(suggestedQuestions[0]);
  useEffect(() => {
    if (!menuOpen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setSuggestion(suggestedQuestions[0]);
      return;
    }
    let index = 0;
    let length = suggestedQuestions[0].length;
    let deleting = true;
    let timer: number;
    const tick = () => {
      if (deleting) {
        length = Math.max(0, length - 1);
        setSuggestion(suggestedQuestions[index].slice(0, length));
        if (length === 0) {
          index = (index + 1) % suggestedQuestions.length;
          deleting = false;
          timer = window.setTimeout(tick, 220);
        } else timer = window.setTimeout(tick, 35);
      } else {
        length += 1;
        setSuggestion(suggestedQuestions[index].slice(0, length));
        if (length >= suggestedQuestions[index].length) {
          deleting = true;
          timer = window.setTimeout(tick, 1900);
        } else timer = window.setTimeout(tick, 65);
      }
    };
    timer = window.setTimeout(tick, 1900);
    return () => window.clearTimeout(timer);
  }, [menuOpen]);
  const indexToggle = useRef<HTMLButtonElement>(null);
  const closeIndex = () => {
    const motion = indexMotion.current;
    const finish = () => { setMenuOpen(false); requestAnimationFrame(() => indexToggle.current?.focus()); };
    if (motion && motion.progress() > 0) {
      motion.eventCallback('onReverseComplete', finish);
      motion.reverse();
    } else finish();
  };
  useLayoutEffect(() => {
    if (!menuOpen || !stage.current || !indexPanel.current) return;
    const root = stage.current;
    const panel = indexPanel.current;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const context = gsap.context(() => {
      const heading = root.querySelector<HTMLElement>('.work-strip__heading');
      const rect = panel.getBoundingClientRect();
      const from = heading?.getBoundingClientRect();
      const motion = gsap.timeline();
      indexMotion.current = motion;
      const strip = root.querySelector<HTMLElement>('.work-strip');
      const head = panel.querySelector<HTMLElement>('.work-index-panel__head')!;
      const contents = panel.querySelectorAll('.work-index-panel__chat');
      gsap.set(contents, { opacity: 0 });
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const stackThumb = root.querySelector<HTMLElement>('.work-index-panel__thumb');
      const stackBox = stackThumb?.getBoundingClientRect();
      const stackX = stackBox ? stackBox.left + stackBox.width / 2 : rect.right + 24;
      const stackY = stackBox ? stackBox.top + stackBox.height / 2 : centerY;
      const mark = root.querySelector<HTMLElement>('.work-strip__mark');
      const divider = root.querySelector<HTMLElement>('.work-strip__divider');
      const area = root.getBoundingClientRect();
      if (mark) {
        const box = mark.getBoundingClientRect();
        motion.to(mark, { x: rect.left - 16 - box.right, y: centerY - box.top - box.height / 2,
          duration: .5, ease: 'power3.inOut' }, 0);
      }
      if (divider && getComputedStyle(divider).display !== 'none') {
        const box = divider.getBoundingClientRect();
        motion.to(divider, { x: rect.right + 8 - box.left, y: centerY - box.top - box.height / 2,
          duration: .5, ease: 'power3.inOut' }, 0);
      }
      if (heading) motion.set(heading, { visibility: 'hidden' }, 0);
      const start = from ?? rect;
      const headingStyle = heading ? getComputedStyle(heading) : null;
      gsap.set(panel, { left: start.left - area.left, top: start.top - area.top,
        width: start.width, height: start.height, borderRadius: headingStyle?.borderRadius });
      gsap.set(head, {
        top: headingStyle?.paddingTop ?? 'var(--panel-padding)',
        left: headingStyle?.paddingLeft ?? 'var(--panel-padding)',
        right: headingStyle?.paddingRight ?? 'var(--panel-padding)' });
      const closeGlyph = head.querySelector('.work-index-panel__close-glyph');
      const dotsGlyph = head.querySelector('.work-index-panel__dots-glyph');
      const button = head.querySelector('button');
      const originalButton = heading?.querySelector('button');
      if (button && originalButton) {
        const style = getComputedStyle(originalButton);
        gsap.set(button, { backgroundColor: style.backgroundColor, color: style.color,
          borderRadius: style.borderRadius, width: originalButton.offsetWidth, height: originalButton.offsetHeight });
        motion.set(button, { backgroundColor: '#151515', color: '#fff', borderRadius: 8 }, 1.16);
      }
      gsap.set(closeGlyph, { opacity: 0 });
      gsap.set(dotsGlyph, { opacity: 1 });
      motion.to(panel, { left: centerX - start.width / 2 - area.left, top: centerY - start.height / 2 - area.top,
        duration: .5, ease: 'power3.inOut' }, 0);
      motion.to(panel, { left: rect.left - area.left, top: rect.top - area.top,
        width: rect.width, height: rect.height,
        borderRadius: 12, duration: .36, ease: 'power3.inOut' }, .52);
      motion.to(head, { top: 'var(--panel-padding)', left: 'var(--panel-padding)', right: 'var(--panel-padding)',
        duration: .36, ease: 'power3.inOut' }, .52);
      motion.set(dotsGlyph, { opacity: 0 }, 1.16);
      motion.set(closeGlyph, { opacity: 1 }, 1.16);
      if (strip) {
        const slots = Array.from(strip.querySelectorAll<HTMLElement>('.work-slot'));
        slots.forEach((slot, index) => {
          const box = slot.getBoundingClientRect();
          motion.to(slot, { x: stackX - box.left - box.width / 2 + index * 1.5,
            y: stackY - box.top - box.height / 2 + index * 1.2,
            scale: stackBox && box.width ? stackBox.width / box.width : .55,
            transformOrigin: 'center center', rotation: index === 0 ? -2 : (index % 2 ? 1 : -1) * (2 + index * 1.7),
            zIndex: 7 - index, duration: .36, ease: 'power3.inOut' }, index * .024);
        });
        motion.set(slots, { visibility: 'hidden' }, .52);
      }
      if (stackThumb) {
        gsap.set(stackThumb, { visibility: 'hidden', rotation: -3, transformOrigin: 'center center' });
        motion.set(stackThumb, { visibility: 'visible' }, .52);
      }
      motion.to(contents, { opacity: 1, duration: .2, stagger: .025, ease: 'power2.out' }, .82);
    }, root);
    return () => { context.revert(); indexMotion.current = null; };
  }, [menuOpen]);
  const [infoOpen, setInfoOpen] = useState(false);
  const activeCover = selected === null ? null : covers[selected];
  const detail = activeCover ? projects.find(project => project.slug === activeCover.slug) : undefined;
  const infoClose = useRef<HTMLButtonElement>(null);
  const infoTrigger = useRef<HTMLButtonElement | null>(null);
  const infoView = useRef<HTMLDivElement>(null);
  const infoMotion = useRef<gsap.core.Timeline | null>(null);
  const galleryCenter = useRef(0);
  const closeInfo = () => {
    const motion = infoMotion.current;
    const scroller = infoView.current?.querySelector<HTMLElement>('.work-info-view__scroll');
    if (scroller) scroller.scrollTop = galleryCenter.current;
    const finishClose = () => {
      setInfoOpen(false);
      select(null);
      requestAnimationFrame(() => {
        stage.current?.querySelector<HTMLButtonElement>(`[data-work-slot="${activeCover?.slug}"] button`)?.focus();
      });
    };
    if (motion && motion.progress() > 0) {
      motion.eventCallback('onReverseComplete', finishClose);
      motion.reverse();
    } else {
      finishClose();
    }
  };
  useLayoutEffect(() => {
    if (!infoOpen || !stage.current || !infoView.current) return;
    const root = stage.current;
    const view = infoView.current;
    const source = root.querySelector<HTMLElement>('.work-slot.is-selected .work-slot__image');
    const target = view.querySelector<HTMLElement>('[data-info-hero]');
    const flying = view.querySelector<HTMLElement>('.work-info-view__flight');
    const scroll = view.querySelector<HTMLElement>('.work-info-view__scroll');
    if (!source || !target || !flying || !scroll) return;
    // Start the gallery with its central image in the middle of the viewport.
    scroll.scrollTop += target.getBoundingClientRect().top - scroll.getBoundingClientRect().top
      - (scroll.clientHeight - target.offsetHeight) / 2;
    galleryCenter.current = scroll.scrollTop;
    const area = root.getBoundingClientRect();
    const from = source.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const others = Array.from(root.querySelectorAll<HTMLElement>('.work-slot:not(.is-selected)'));
    const rail = Array.from(root.querySelectorAll<HTMLElement>('.work-strip__mark, .work-strip__heading, .work-strip__divider'))
      .filter(element => getComputedStyle(element).display !== 'none');
    const railRects = rail.map(element => element.getBoundingClientRect());
    const railLeft = Math.min(...railRects.map(rect => rect.left));
    const railRight = Math.max(...railRects.map(rect => rect.right));
    const above = to.left - 16 - (railRight - railLeft) < area.left + 8;
    const railX = above ? to.left + to.width / 2 - (railLeft + railRight) / 2 : to.left - 16 - railRight;
    const railY = above ? to.top - 16 - Math.max(...railRects.map(rect => rect.bottom))
      : to.top + to.height / 2 - (railRects[0].top + railRects[0].height / 2);
    const center = from.left + from.width / 2;
    const context = gsap.context(() => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        gsap.set(rail, { x: railX, y: railY });
        gsap.set([source, ...others], { visibility: 'hidden' });
        infoClose.current?.focus();
        return;
      }
      gsap.set(view, { backgroundColor: 'transparent', animation: 'none' });
      gsap.set(flying, { display: 'block', left: from.left - area.left, top: from.top - area.top,
        width: from.width, height: from.height, borderRadius: getComputedStyle(source).borderRadius });
      gsap.set(view.querySelectorAll('.work-info-view__panel, .work-info-view__close'), { autoAlpha: 0 });
      const targetCenter = to.top + to.height / 2;
      const extras = Array.from(view.querySelectorAll<HTMLElement>('.work-info-view__extra'));
      extras.forEach(image => {
        const rect = image.getBoundingClientRect();
        gsap.set(image, { y: targetCenter - rect.top - rect.height / 2, scale: .8, autoAlpha: 0 });
      });
      gsap.set(target, { visibility: 'hidden' });
      gsap.set(source, { visibility: 'hidden' });
      const motion = gsap.timeline({
        onComplete: () => { infoClose.current?.focus(); },
      });
      infoMotion.current = motion;
      motion.to(rail, { x: railX, y: railY, duration: .48, ease: 'power3.inOut' }, .12);
      others.forEach(slot => {
        const rect = slot.getBoundingClientRect();
        motion.to(slot, { x: center - rect.left - rect.width / 2, scaleY: .85, opacity: 0,
          duration: .28, ease: 'power2.in' }, 0);
      });
      motion.to(flying, { left: to.left - area.left, top: to.top - area.top, width: to.width,
        height: to.height, borderRadius: getComputedStyle(target).borderRadius,
        duration: .48, ease: 'power3.inOut' }, .12);
      motion.to(view.querySelectorAll('.work-info-view__panel, .work-info-view__close'),
        { autoAlpha: 1, duration: .25, ease: 'power2.out' }, .55);
      motion.to(extras, { y: 0, scale: 1, autoAlpha: 1, duration: .5, stagger: .035, ease: 'power3.inOut' }, .62);
      motion.set(target, { visibility: 'visible' }, .6);
      motion.set(flying, { visibility: 'hidden' }, .6);
    }, root);
    return () => { context.revert(); infoMotion.current = null; };
  }, [infoOpen]);

  const select = (index: number | null) => {
    if (index === selected) return;
    const sizes = new Map<string, DOMRect>();
    stage.current?.querySelectorAll<HTMLElement>('[data-work-slot]').forEach(slot => {
      sizes.set(slot.dataset.workSlot!, slot.getBoundingClientRect());
    });
    stage.current?.querySelectorAll<HTMLElement>('.work-strip__mark, .work-strip__heading, .work-strip__divider').forEach((element, index) => {
      sizes.set(`rail-${index}`, element.getBoundingClientRect());
    });
    timeline.current?.kill();
    if (stage.current) gsap.set(stage.current.querySelectorAll('[data-work-slot], .work-slot__bar, .work-strip__mark, .work-strip__heading, .work-strip__divider'), { clearProps: 'transform,opacity,filter' });
    previous.current = sizes;
    setSelected(index); setInfoOpen(false); setMenuOpen(false);
  };

  useLayoutEffect(() => {
    const sizes = previous.current;
    previous.current = null;
    if (!sizes || !stage.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const slots = Array.from(stage.current.querySelectorAll<HTMLElement>('[data-work-slot]'));
    const targets = slots.map(slot => {
      const rect = slot.getBoundingClientRect();
      return { slot, rect, before: sizes.get(slot.dataset.workSlot!) };
    });
    const animation = gsap.timeline({ defaults: { duration: .48, ease: 'power3.out' } });
    timeline.current = animation;
    targets.forEach(({ slot, rect, before }) => {
      if (!before || !rect.width || !rect.height) return;
      animation.fromTo(slot, {
        x: before.left + before.width / 2 - rect.left - rect.width / 2,
        y: before.top + before.height / 2 - rect.top - rect.height / 2,
        scaleX: before.width / rect.width,
        scaleY: before.height / rect.height,
        transformOrigin: 'center center',
      }, { x: 0, y: 0, scaleX: 1, scaleY: 1, clearProps: 'transform', immediateRender: true }, 0);
    });
    stage.current.querySelectorAll<HTMLElement>('.work-strip__mark, .work-strip__heading, .work-strip__divider').forEach((element, index) => {
      const before = sizes.get(`rail-${index}`);
      const rect = element.getBoundingClientRect();
      if (!before || !rect.width) return;
      animation.fromTo(element, { x: before.left - rect.left, y: before.top - rect.top },
        { x: 0, y: 0, clearProps: 'transform', immediateRender: true }, 0);
    });
    animation.fromTo(stage.current.querySelectorAll('.work-slot__bar'), { opacity: 0, y: 3 },
      { opacity: 1, y: 0, duration: .2, clearProps: 'opacity,transform' }, .25);
    return () => { animation.kill(); };
  }, [selected]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (infoOpen) closeInfo();
        else if (menuOpen) closeIndex();
        else { select(null); setMenuOpen(false); setInfoOpen(false); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return <section ref={stage} className={`work-strip-page ${infoOpen ? 'is-info-open' : ''} ${menuOpen ? 'is-index-open' : ''}`} aria-label="Selected projects">
    <div className={`work-strip ${selected !== null ? 'work-strip--expanded' : ''}`}>
      <Link to="/" className="work-strip__mark" aria-label="Back to index">
        <img src="/images/logo.png" alt="" />
      </Link>
      <div className="work-strip__heading">
        <span>2027 Selected Projects</span>
        <button ref={indexToggle} type="button" aria-label="Open office panel" aria-expanded={menuOpen}
          onClick={() => { setSelected(null); setMenuOpen(true); }}>
          <svg viewBox="0 0 24 12" aria-hidden="true"><circle cx="4" cy="6" r="2.3" /><circle cx="12" cy="6" r="2.3" /><circle cx="20" cy="6" r="2.3" /></svg>
        </button>
      </div>
      <div className="work-strip__divider" aria-hidden="true" />
      <div className="work-strip__cards">
        {covers.map((cover, index) => <div key={cover.slug} data-work-slot={cover.slug}
          className={`work-slot ${selected === index ? 'is-selected' : ''}`}>
          {selected === index ? <>
            <div className="work-slot__bar">
              <span>{cover.label} <small>2026</small></span>
              <div>
                <button type="button" aria-label="Project information" aria-expanded={infoOpen} onClick={event => { infoTrigger.current = event.currentTarget; setInfoOpen(true); }}>i</button>
                <button type="button" aria-label="Close preview" onClick={() => select(null)}>×</button>
              </div>
            </div>
            <div className="work-slot__image">
              <img src={cover.image} alt={cover.label} />
            </div>
          </> : <button type="button" className="work-strip__card" onClick={() => select(index)} aria-label={`Preview ${cover.label}`}>
            <img src={cover.image} alt="" draggable={false} /><span>{cover.label}</span>
          </button>}
        </div>)}
      </div>
    </div>
    {menuOpen && <>
      <div ref={indexPanel} className="work-index-panel" role="dialog" aria-label="2027 Selected Projects">
        <div className="work-index-panel__head"><span>2027 Selected Projects</span>
          <button type="button" onClick={closeIndex} aria-label="Close project panel">
            <span className="work-index-panel__dots-glyph" aria-hidden="true">•••</span>
            <span className="work-index-panel__close-glyph" aria-hidden="true">×</span>
          </button></div>
        <Chatbot embedded className="work-index-panel__chat" placeholder={suggestion || ' '}>
        <div className="work-index-panel__content">
          <p>Adam Bahloul is an embedded systems engineering student exploring connected devices, robotics and intelligent systems alongside design and web development.</p>
          <p>Open to meaningful engineering collaborations.</p>
          <div><span>Contact</span><a href="mailto:adamsbahloul@gmail.com">adamsbahloul@gmail.com</a></div>
          <div><span>Follow</span><a href="https://www.linkedin.com/in/bahloul-adam/" target="_blank" rel="noreferrer">LinkedIn ↗</a><a href="https://github.com/AdamsBahloul" target="_blank" rel="noreferrer">GitHub ↗</a></div>
        </div>
        </Chatbot>
      </div>
      <div className="work-index-panel__thumbs">
        {covers.slice(0, 1).map((cover, index) => <button type="button" className="work-index-panel__thumb" key={cover.slug}
          aria-label={`Preview ${cover.label}`} onClick={() => { setMenuOpen(false); select(index); }}>
          <img src={cover.image} alt="" />
        </button>)}
      </div>
    </>}
    {infoOpen && activeCover && detail && <div ref={infoView} className="work-info-view" role="dialog" aria-modal="true" aria-label={`${activeCover.label} details`}>
      <div className="work-info-view__scroll">
        <div className="work-info-view__gallery">
          <img className="work-info-view__extra" src="/images/wide1.avif" alt="Portfolio visual study" />
          <img data-info-hero src={activeCover.image} alt={activeCover.label} />
          {detail.coverImage !== activeCover.image && <img className="work-info-view__extra" src={detail.coverImage} alt={detail.coverAlt} loading="lazy" />}
          {['/images/wide2.avif', '/images/wide3.avif'].map((image, index) =>
            <img className="work-info-view__extra" key={image} src={image} alt={`${activeCover.label} visual study ${index + 1}`} loading="lazy" />)}
        </div>
      </div>
        <aside className="work-info-view__panel">
          <p>{detail.summary}</p>
          <dl>
            <div><dt>Year</dt><dd>{detail.year}</dd></div>
            <div><dt>Services</dt><dd>{detail.services.join(' · ')}</dd></div>
            <div><dt>Category</dt><dd>{detail.category}</dd></div>
          </dl>
          <Link to={`/work/${detail.slug}`}>Open project details ↗</Link>
        </aside>
      <img className="work-info-view__flight" src={activeCover.image} alt="" aria-hidden="true" />
      <button ref={infoClose} className="work-info-view__close" type="button" aria-label="Close project information" onClick={closeInfo}>×</button>
    </div>}
  </section>;
}
