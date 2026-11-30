import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { projects } from '../../data/projects';
import './Work.scss';

const CARD = { width: 300, height: 400 };
const PERSPECTIVE = 1400;
const WORLD = { width: 1600, height: 1400 };
// A deliberately irregular image field, inspired by the reference's editorial collage.
const placements = [
  { x: 35, y: 25, scale: 1.22, orientation: 'portrait' },
  { x: 330, y: 135, scale: 0.9, orientation: 'landscape' },
  { x: 890, y: 10, scale: 0.96, orientation: 'portrait' },
  { x: 145, y: 465, scale: 0.88, orientation: 'landscape' },
  { x: 475, y: 500, scale: 1.24, orientation: 'portrait' },
  { x: 1050, y: 440, scale: 0.92, orientation: 'landscape' },
  { x: 25, y: 920, scale: 0.94, orientation: 'portrait' },
  { x: 355, y: 1000, scale: 1.18, orientation: 'landscape' },
  { x: 1040, y: 900, scale: 0.9, orientation: 'portrait' },
];
// Project depth drives perspective scale, motion speed, and distance haze.
const layouts = projects.map((_, index) => ({
  ...placements[index % placements.length],
}));
const depthLayers = [-400, -300, -210, -120, -20, 80, 180, 300, 420].map((z) => ({
  z,
  speed: PERSPECTIVE / (PERSPECTIVE - z),
}));

export default function Work() {
  const navigate = useNavigate();
  const stageRef = useRef<HTMLElement>(null);
  const camera = useRef({ x: WORLD.width / 2, y: WORLD.height / 2 });
  const target = useRef({ x: WORLD.width / 2, y: WORLD.height / 2 });
  const velocity = useRef({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; cameraX: number; cameraY: number } | null>(null);
  const [view, setView] = useState({ x: WORLD.width / 2, y: WORLD.height / 2 });
  const [hovered, setHovered] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [scribbles] = useState(() => {
    return Array.from({ length: 3 }, (_, index) => ({
      x: WORLD.width / 2 + (Math.random() - 0.5) * 900,
      y: WORLD.height / 2 + (Math.random() - 0.5) * 760,
      size: 58 + Math.random() * 50,
      angle: (Math.random() - 0.5) * 52,
      frameDelay: -Math.random() * 1.05,
      depth: depthLayers[(index * 3 + 1) % depthLayers.length],
    }));
  });
  const selectionTimer = useRef<number | undefined>(undefined);
  const scrollTimer = useRef<number | undefined>(undefined);
  const isScrolling = useRef(false);

  const moveCamera = useCallback((x: number, y: number) => {
    target.current = { x, y };
  }, []);

  const markScrolling = useCallback(() => {
    isScrolling.current = true;
    window.clearTimeout(scrollTimer.current);
    scrollTimer.current = window.setTimeout(() => { isScrolling.current = false; }, 280);
  }, []);

  useEffect(() => {
    let frame = 0;
    let previous = 0;
    const tick = (time: number) => {
      if (previous) {
        const step = Math.min((time - previous) / 16.67, 3);
        target.current.x += velocity.current.x * step;
        target.current.y += velocity.current.y * step;
        const friction = 0.91 ** step;
        velocity.current.x *= friction;
        velocity.current.y *= friction;
        if (Math.abs(velocity.current.x) < 0.03) velocity.current.x = 0;
        if (Math.abs(velocity.current.y) < 0.03) velocity.current.y = 0;
        if (!isScrolling.current && !drag.current && !selectedProject && !velocity.current.x && !velocity.current.y) {
          target.current.x -= 0.42 * step;
          target.current.y -= 0.42 * step;
        }
        camera.current.x += (target.current.x - camera.current.x) * Math.min(0.2 * step, 1);
        camera.current.y += (target.current.y - camera.current.y) * Math.min(0.2 * step, 1);
        setView((current) => Math.abs(camera.current.x - current.x) > 0.25 || Math.abs(camera.current.y - current.y) > 0.25
          ? { x: camera.current.x, y: camera.current.y }
          : current);
      }
      previous = time;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [selectedProject]);

  useEffect(() => () => {
    window.clearTimeout(selectionTimer.current);
    window.clearTimeout(scrollTimer.current);
  }, []);

  useEffect(() => {
    const resize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  useEffect(() => {
    const onGestureDrag = (event: Event) => {
      if (selectedProject) return;
      markScrolling();
      const { deltaX, deltaY } = (event as CustomEvent<{ deltaX: number; deltaY: number }>).detail;
      velocity.current = { x: 0, y: 0 };
      moveCamera(target.current.x - deltaX, target.current.y - deltaY);
    };
    const resetWorkCanvas = () => {
      if (selectedProject) return;
      velocity.current = { x: 0, y: 0 };
      moveCamera(WORLD.width / 2, WORLD.height / 2);
    };
    const onGestureScroll = (event: Event) => {
      if (selectedProject) return;
      markScrolling();
      const { deltaY } = (event as CustomEvent<{ deltaY: number }>).detail;
      velocity.current.x = 0;
      velocity.current.y = Math.max(-42, Math.min(42, velocity.current.y + deltaY * 0.3));
    };
    window.addEventListener('portfolio:gesture-drag', onGestureDrag);
    window.addEventListener('portfolio:gesture-scroll', onGestureScroll);
    window.addEventListener('portfolio:work-reset', resetWorkCanvas);
    return () => {
      window.removeEventListener('portfolio:gesture-drag', onGestureDrag);
      window.removeEventListener('portfolio:gesture-scroll', onGestureScroll);
      window.removeEventListener('portfolio:work-reset', resetWorkCanvas);
    };
  }, [markScrolling, moveCamera, selectedProject]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (selectedProject) return;
      markScrolling();
      const deltaX = Math.max(-100, Math.min(100, event.deltaX));
      const deltaY = Math.max(-100, Math.min(100, event.deltaY));
      velocity.current.x = Math.max(-26, Math.min(26, velocity.current.x + deltaX * 0.22));
      velocity.current.y = Math.max(-26, Math.min(26, velocity.current.y + deltaY * 0.22));
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [markScrolling, selectedProject]);

  const startDrag = (event: React.PointerEvent<HTMLElement>) => {
    if (selectedProject) return;
    if ((event.target as HTMLElement).closest('a')) return;
    drag.current = { x: event.clientX, y: event.clientY, cameraX: target.current.x, cameraY: target.current.y };
    velocity.current = { x: 0, y: 0 };
    stageRef.current?.setPointerCapture(event.pointerId);
    stageRef.current?.classList.add('is-dragging');
  };
  const dragMove = (event: React.PointerEvent<HTMLElement>) => {
    if (!drag.current) return;
    const dx = event.clientX - drag.current.x;
    const dy = event.clientY - drag.current.y;
    moveCamera(drag.current.cameraX - dx, drag.current.cameraY - dy);
  };
  const stopDrag = () => { drag.current = null; stageRef.current?.classList.remove('is-dragging'); };

  const openProject = (event: React.MouseEvent<HTMLAnchorElement>, slug: string) => {
    event.preventDefault();
    if (selectedProject) return;
    velocity.current = { x: 0, y: 0 };
    drag.current = null;
    stageRef.current?.classList.remove('is-dragging');
    setSelectedProject(slug);
    selectionTimer.current = window.setTimeout(() => navigate(`/work/${slug}`), 980);
  };

  const copies = [-2, -1, 0, 1, 2];
  const stageBounds = stageRef.current?.getBoundingClientRect();
  const visibleBounds = stageBounds ? {
    left: Math.max(0, -stageBounds.left),
    right: Math.min(stageBounds.width, window.innerWidth - stageBounds.left),
    top: Math.max(0, -stageBounds.top),
    bottom: Math.min(stageBounds.height, window.innerHeight - stageBounds.top),
  } : { left: 0, right: viewport.width, top: 0, bottom: viewport.height };
  return <section ref={stageRef} className={`work-canvas ${selectedProject ? 'is-piling' : ''}`} aria-label="Selected work. Scroll or drag to explore projects."
    onPointerDown={startDrag} onPointerMove={dragMove} onPointerUp={stopDrag} onPointerCancel={stopDrag}>
    <div className="work-canvas__welcome" aria-hidden="true">
      <p>Welcome to my selected work, a collection of visual studies and technical explorations shaped by curiosity, experimentation, and a desire to make complex ideas clear. Moving between UI / UX, graphic design, embedded systems, electronics, and robotics, these projects explore how thoughtful design and engineering can bring useful ideas to life.</p>
      <p>Welcome to my selected work, a collection of visual studies and technical explorations shaped by curiosity, experimentation, and a desire to make complex ideas clear. Moving between UI / UX, graphic design, embedded systems, electronics, and robotics, these projects explore how thoughtful design and engineering can bring useful ideas to life.</p>
      <p>Welcome to my selected work, a collection of visual studies and technical explorations shaped by curiosity, experimentation, and a desire to make complex ideas clear. Moving between UI / UX, graphic design, embedded systems, electronics, and robotics, these projects explore how thoughtful design and engineering can bring useful ideas to life.</p>
      <p>Welcome to my selected work, a collection of visual studies and technical explorations shaped by curiosity, experimentation, and a desire to make complex ideas clear. Moving between UI / UX, graphic design, embedded systems, electronics, and robotics, these projects explore how thoughtful design and engineering can bring useful ideas to life.</p>
    </div>
    <div className="work-canvas__word" aria-hidden="true">SELECTED PROJECTS<br />VOL . 01 — 2026 <br />DESIGN × ENGINEERING</div>

    <div className="work-canvas__items">
      {scribbles.flatMap((scribble, index) => {
        const nearestTileX = Math.round((view.x - scribble.x) / WORLD.width);
        const nearestTileY = Math.round((view.y - scribble.y) / WORLD.height);
        return copies.flatMap((tileX) => copies.map((tileY) => {
          const repeatX = nearestTileX + tileX;
          const repeatY = nearestTileY + tileY;
          // Keep coordinates in camera space: CSS perspective projects the z-depth once.
          const x = scribble.x + repeatX * WORLD.width - view.x + viewport.width / 2;
          const y = scribble.y + repeatY * WORLD.height - view.y + viewport.height / 2;
          const projectedX = viewport.width / 2 + (x - viewport.width / 2) * scribble.depth.speed;
          const projectedY = viewport.height * 0.48 + (y - viewport.height * 0.48) * scribble.depth.speed;
          if (projectedX < -scribble.size * 2 || projectedX > viewport.width + scribble.size * 2 || projectedY < -scribble.size * 2 || projectedY > viewport.height + scribble.size * 2) return null;
          return <div key={`scribble-${index}-${repeatX}-${repeatY}`} className="work-scribble" aria-hidden="true"
            style={{ left: 0, top: 0, width: scribble.size, height: scribble.size, '--scribble-x': `${x}px`, '--scribble-y': `${y}px`, '--scribble-z': `${scribble.depth.z}px`, '--scribble-angle': `${scribble.angle}deg`, '--scribble-delay': `${scribble.frameDelay}s` } as React.CSSProperties} />;
        }));
      })}
      {projects.map((project, index) => {
        const layout = layouts[index];
        const depth = depthLayers[(projects.length - index - 1) % depthLayers.length];
        const isLandscape = layout.orientation === 'landscape';
        const baseWidth = Math.min(CARD.width, viewport.width * (isLandscape ? 0.54 : 0.72));
        const tileWidth = baseWidth * (isLandscape ? 4 / 3 : 1) * layout.scale;
        const tileHeight = baseWidth * (isLandscape ? 1 : 4 / 3) * layout.scale;
        const depthScale = 0.68 + ((depth.z + 400) / 820) * 0.5;
        const nearestTileX = Math.round((view.x - layout.x) / WORLD.width);
        const nearestTileY = Math.round((view.y - layout.y) / WORLD.height);
        return copies.flatMap((tileX) => copies.map((tileY) => {
          if (selectedProject && (tileX !== 0 || tileY !== 0)) return null;
          const repeatX = nearestTileX + tileX;
          const repeatY = nearestTileY + tileY;
          // CSS perspective handles depth projection; keep the camera motion in world units.
          const x = layout.x + repeatX * WORLD.width - view.x + viewport.width / 2;
          const y = layout.y + repeatY * WORLD.height - view.y + viewport.height / 2;
          const projectedWidth = tileWidth * depthScale * depth.speed;
          const projectedHeight = tileHeight * depthScale * depth.speed;
          // Account for transform-origin scaling so mount/unmount follows the card's visible edges.
          const projectedX = viewport.width / 2 + (x + (1 - depthScale) * tileWidth / 2 - viewport.width / 2) * depth.speed;
          const projectedY = viewport.height * 0.48 + (y + (1 - depthScale) * tileHeight / 2 - viewport.height * 0.48) * depth.speed;
          const visible = projectedX + projectedWidth > visibleBounds.left && projectedX < visibleBounds.right
            && projectedY + projectedHeight > visibleBounds.top && projectedY < visibleBounds.bottom;
          if (!visible && !selectedProject) return null;
          const key = `${project.slug}-${repeatX}-${repeatY}`;
          const isSelected = selectedProject === project.slug;
          const pileOrder = projects.findIndex((item) => item.slug === selectedProject);
          const pileOffset = (index - pileOrder + projects.length) % projects.length;
          const pileWidth = Math.min(CARD.width, viewport.width * 0.72);
          const pileHeight = pileWidth * CARD.height / CARD.width;
          const pileStyle = selectedProject ? {
            left: viewport.width / 2 - pileWidth / 2 + (isSelected ? 0 : (pileOffset % 3 - 1) * 5),
            top: viewport.height / 2 - pileHeight / 2 + (isSelected ? 0 : pileOffset * 3),
            zIndex: isSelected ? projects.length + 1 : projects.length - pileOffset,
            opacity: isSelected ? 1 : Math.max(0.48, 0.9 - pileOffset * 0.045),
            scale: isSelected ? 1.08 : 0.96 - Math.min(pileOffset, 5) * 0.025,
            depth: isSelected ? 90 : -pileOffset * 12,
          } : undefined;
          const className = `work-tile ${hovered === key ? 'is-hovered' : ''} ${selectedProject ? 'is-piling' : ''} ${isSelected ? 'is-selected' : ''}`;
          return <a href={`/work/${project.slug}`} className={className} key={key}
            style={{ left: 0, top: 0, width: pileStyle ? pileWidth : tileWidth, height: pileStyle ? pileHeight : tileHeight, '--tile-x': `${pileStyle?.left ?? x}px`, '--tile-y': `${pileStyle?.top ?? y}px`, '--tile-depth': `${pileStyle?.depth ?? depth.z}px`, '--tile-scale': pileStyle?.scale ?? depthScale, '--pile-opacity': pileStyle?.opacity ?? 1, '--pile-delay': `${pileOffset * 38}ms`, zIndex: pileStyle?.zIndex, opacity: pileStyle?.opacity ?? 1 } as React.CSSProperties}
            onClick={(event) => openProject(event, project.slug)}
            onMouseEnter={() => setHovered(key)} onMouseLeave={() => setHovered(null)} aria-label={`View ${project.title}`} data-ui-sound data-work-project>
            <span className="work-tile__image"><img src={project.coverImage} alt={project.coverAlt} draggable="false" /></span>
            <span className="work-tile__caption"><span className="work-tile__title">{Array.from(project.title).map((letter, i) => <span className="work-tile__letter" key={`${letter}-${i}`}><span>{letter}</span><span>{letter}</span></span>)}</span><span className="work-tile__number">{String(index + 1).padStart(2, '0')}</span></span>
          </a>;
        }));
      })}
    </div>
  </section>;
}
