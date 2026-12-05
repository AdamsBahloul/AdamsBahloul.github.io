import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Hand, MousePointer2, X } from 'lucide-react';
import type { GestureRecognizer, GestureRecognizerResult, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { useLenis } from '../../../hooks/useLenis';
import styles from './Header.module.scss';

type ControlStatus = 'off' | 'loading' | 'active' | 'error';
type Point = { x: number; y: number };
type PeaceInteraction = { origin: Point; last: Point; dragging: boolean };

const wasmUrl = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.2/wasm';
const modelUrl = 'https://storage.googleapis.com/mediapipe-tasks/gesture_recognizer/gesture_recognizer.task';
const handBones = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];

export default function GestureControls({ className }: { className?: string }) {
  const lenis = useLenis();
  const videoRef = useRef<HTMLVideoElement>(null);
  const skeletonRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognizerRef = useRef<GestureRecognizer | null>(null);
  const sessionRef = useRef(0);
  const frameRef = useRef(0);
  const activeRef = useRef(false);
  const lastFrameRef = useRef(0);
  const gestureRef = useRef({ name: '', since: 0, fired: false });
  const peaceRef = useRef<PeaceInteraction | null>(null);
  const scrollFrameRef = useRef(0);
  const gestureScrollTargetRef = useRef<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<ControlStatus>('off');
  const [message, setMessage] = useState('Camera video is processed on this device.');
  const [cursor, setCursor] = useState<Point | null>(null);

  const drawSkeleton = useCallback((landmarks?: NormalizedLandmark[]) => {
    const canvas = skeletonRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!landmarks?.length) return;
    context.lineWidth = 2.5;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = '#ff624c';
    context.shadowColor = 'rgb(0 0 0 / 55%)';
    context.shadowBlur = 4;
    handBones.forEach(([from, to]) => {
      context.beginPath();
      context.moveTo(landmarks[from].x * canvas.width, landmarks[from].y * canvas.height);
      context.lineTo(landmarks[to].x * canvas.width, landmarks[to].y * canvas.height);
      context.stroke();
    });
    context.shadowBlur = 2;
    context.fillStyle = '#fff';
    landmarks.forEach((point) => {
      context.beginPath();
      context.arc(point.x * canvas.width, point.y * canvas.height, 3.1, 0, Math.PI * 2);
      context.fill();
    });
    context.shadowBlur = 0;
  }, []);

  const stopCamera = useCallback(() => {
    sessionRef.current += 1;
    activeRef.current = false;
    cancelAnimationFrame(frameRef.current);
    peaceRef.current = null;
    cancelAnimationFrame(scrollFrameRef.current);
    scrollFrameRef.current = 0;
    gestureScrollTargetRef.current = null;
    gestureRef.current = { name: '', since: 0, fired: false };
    recognizerRef.current?.close();
    recognizerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    drawSkeleton();
    setCursor(null);
    setStatus('off');
  }, [drawSkeleton]);

  const scrollByGesture = useCallback((deltaY: number) => {
    if (Math.abs(deltaY) < 1) return;
    const workCanvas = document.querySelector<HTMLElement>('.work-canvas');
    if (workCanvas) {
      window.dispatchEvent(new CustomEvent('portfolio:gesture-scroll', { detail: { deltaY } }));
      return;
    }
    const current = lenis?.animatedScroll ?? window.scrollY;
    const limit = lenis?.limit ?? document.documentElement.scrollHeight - window.innerHeight;
    const target = gestureScrollTargetRef.current ?? current;
    gestureScrollTargetRef.current = Math.max(0, Math.min(limit, target + deltaY * 0.55));
    if (scrollFrameRef.current) return;

    const easeScroll = () => {
      const destination = gestureScrollTargetRef.current;
      if (destination === null) {
        scrollFrameRef.current = 0;
        return;
      }
      const position = lenis?.animatedScroll ?? window.scrollY;
      const distance = destination - position;
      if (Math.abs(distance) < 0.65) {
        if (lenis) lenis.scrollTo(destination, { immediate: true, force: true });
        else window.scrollTo(0, destination);
        gestureScrollTargetRef.current = null;
        scrollFrameRef.current = 0;
        return;
      }
      const next = position + distance * 0.14;
      if (lenis) lenis.scrollTo(next, { immediate: true, force: true });
      else window.scrollTo(0, next);
      scrollFrameRef.current = requestAnimationFrame(easeScroll);
    };
    scrollFrameRef.current = requestAnimationFrame(easeScroll);
  }, [lenis]);

  const panByGesture = useCallback((deltaX: number, deltaY: number) => {
    const workCanvas = document.querySelector<HTMLElement>('.work-canvas');
    if (workCanvas) {
      window.dispatchEvent(new CustomEvent('portfolio:gesture-drag', { detail: { deltaX, deltaY } }));
      return;
    }
    scrollByGesture(-deltaY);
  }, [scrollByGesture]);

  const clickAt = useCallback((point: Point) => {
    const target = document.elementFromPoint(point.x, point.y);
    if (!(target instanceof HTMLElement) || panelRef.current?.contains(target)) return;
    target.closest<HTMLElement>('a,button,[role="button"],input,select,textarea,[tabindex]')?.click();
  }, []);

  const handleResult = useCallback((result: GestureRecognizerResult, now: number) => {
    const landmarks = result.landmarks[0];
    if (!landmarks?.[8]) {
      drawSkeleton();
      setCursor(null);
      peaceRef.current = null;
      gestureRef.current = { name: '', since: 0, fired: false };
      return;
    }

    drawSkeleton(landmarks);
    const point = { x: (1 - landmarks[8].x) * window.innerWidth, y: landmarks[8].y * window.innerHeight };
    setCursor(point);
    const category = result.gestures[0]?.[0]?.categoryName ?? 'None';
    const peaceSign = category === 'Victory';

    if (peaceSign) {
      const peace = peaceRef.current;
      if (!peace) {
        peaceRef.current = { origin: point, last: point, dragging: false };
      } else {
        const moved = Math.hypot(point.x - peace.origin.x, point.y - peace.origin.y);
        if (moved > 14 && !peace.dragging) {
          peace.dragging = true;
          panByGesture(point.x - peace.origin.x, point.y - peace.origin.y);
        } else if (peace.dragging) {
          panByGesture(point.x - peace.last.x, point.y - peace.last.y);
        }
        peace.last = point;
      }
      gestureRef.current = { name: 'Peace sign', since: now, fired: true };
      return;
    }

    if (peaceRef.current) {
      const peace = peaceRef.current;
      if (!peace.dragging) clickAt(peace.last);
      peaceRef.current = null;
    }

    if (category === 'Open_Palm') {
      const handHeight = point.y / window.innerHeight;
      if (handHeight < 0.43) scrollByGesture(-Math.min(76, 14 + (0.43 - handHeight) * 180));
      else if (handHeight > 0.57) scrollByGesture(Math.min(76, 14 + (handHeight - 0.57) * 180));
    }

    if (gestureRef.current.name !== category) {
      gestureRef.current = { name: category, since: now, fired: false };
      return;
    }
    const heldFor = now - gestureRef.current.since;
    if (category === 'Closed_Fist' && heldFor > 800 && !gestureRef.current.fired) {
      gestureRef.current.fired = true;
      stopCamera();
    }
  }, [clickAt, drawSkeleton, panByGesture, scrollByGesture, stopCamera]);

  const startCamera = useCallback(async () => {
    const session = ++sessionRef.current;
    setStatus('loading');
    setMessage('Preparing camera and hand tracking…');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access requires a secure browser connection.');
      const cameraPromise = navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      });
      const recognizerPromise = (async () => {
        const { FilesetResolver, GestureRecognizer: GestureRecognizerTask } = await import('@mediapipe/tasks-vision');
        const vision = await FilesetResolver.forVisionTasks(wasmUrl);
        const options = {
          runningMode: 'VIDEO' as const,
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        };
        try {
          return await GestureRecognizerTask.createFromOptions(vision, {
            ...options,
            baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' },
          });
        } catch {
          return GestureRecognizerTask.createFromOptions(vision, {
            ...options,
            baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' },
          });
        }
      })();
      const [cameraResult, recognizerResult] = await Promise.allSettled([cameraPromise, recognizerPromise]);
      if (cameraResult.status === 'rejected') {
        if (recognizerResult.status === 'fulfilled') recognizerResult.value.close();
        throw cameraResult.reason;
      }
      if (recognizerResult.status === 'rejected') {
        cameraResult.value.getTracks().forEach((track) => track.stop());
        throw recognizerResult.reason;
      }
      const stream = cameraResult.value;
      const recognizer = recognizerResult.value;
      if (sessionRef.current !== session) {
        recognizer.close();
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const video = videoRef.current;
      if (!video) {
        recognizer.close();
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        throw new Error('Camera preview could not be initialized.');
      }
      recognizerRef.current = recognizer;
      video.srcObject = stream;
      await video.play();
      if (sessionRef.current !== session) return;
      activeRef.current = true;
      setStatus('active');
      setMessage('Show one hand in the camera preview.');

      const analyze = (time: number) => {
        if (!activeRef.current || sessionRef.current !== session) return;
        if (time - lastFrameRef.current > 60 && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
          lastFrameRef.current = time;
          const result = recognizer.recognizeForVideo(video, time);
          handleResult(result, time);
        }
        if (activeRef.current && sessionRef.current === session) frameRef.current = requestAnimationFrame(analyze);
      };
      frameRef.current = requestAnimationFrame(analyze);
    } catch (error) {
      if (sessionRef.current !== session) return;
      activeRef.current = false;
      recognizerRef.current?.close();
      recognizerRef.current = null;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      drawSkeleton();
      setCursor(null);
      setStatus('error');
      setMessage(error instanceof Error ? error.message : 'Could not start the hand controls.');
    }
  }, [drawSkeleton, handleResult]);

  useEffect(() => () => {
    activeRef.current = false;
    cancelAnimationFrame(frameRef.current);
    cancelAnimationFrame(scrollFrameRef.current);
    gestureScrollTargetRef.current = null;
    recognizerRef.current?.close();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    if (status === 'off') return;
    const onEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') stopCamera(); };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [status, stopCamera]);

  const toggleCamera = () => {
    if (status === 'off' || status === 'error') void startCamera();
    else stopCamera();
  };

  return <>
    <button className={className ?? styles.gestureToggle} type="button" onClick={toggleCamera}
      aria-label={status === 'active' ? 'Turn off hand controls' : 'Enable hand controls'} title={status === 'active' ? 'Turn off hand controls' : 'Enable hand controls'} aria-pressed={status === 'active'}>
      <Hand size={19} strokeWidth={1.8} aria-hidden="true" />
    </button>
    {typeof document !== 'undefined' && createPortal(<>
      <section ref={panelRef} className={styles.gesturePanel} hidden={status === 'off'} aria-label="Hand gesture controls">
        <div className={styles.gesturePanelHead}>
          <div><p className={styles.gesturePanelEyebrow}>Camera controls</p><h2>{status === 'active' ? 'Hands free' : status === 'loading' ? 'Starting camera' : 'Camera unavailable'}</h2></div>
          <button className={styles.gestureClose} type="button" onClick={stopCamera} aria-label="Close camera controls"><X size={18} /></button>
        </div>
        <div className={styles.gesturePanelBody}>
          <div className={styles.gesturePreview}>
            <video ref={videoRef} muted playsInline aria-label="Mirrored local camera preview" />
            <canvas ref={skeletonRef} width="320" height="240" aria-hidden="true" />
          </div>
          <div className={styles.gestureInfo}>
            <p className={styles.gestureMessage} aria-live="polite">{message}</p>
            <ul>
              <li><span>Open palm up/down</span> Scroll</li>
              <li><span>Peace sign briefly</span> Click</li>
              <li><span>Peace sign and move</span> Drag</li>
              <li><span>Closed fist</span> Turn off</li>
            </ul>
          </div>
        </div>
        {status !== 'error' && <button className={styles.gestureStop} type="button" onClick={stopCamera}>Turn off camera</button>}
        {status === 'error' && <button className={styles.gestureStop} type="button" onClick={() => void startCamera()}>Try again</button>}
      </section>
      {cursor && status === 'active' && <span className={styles.gestureCursor} style={{ left: cursor.x, top: cursor.y }} aria-hidden="true"><MousePointer2 size={26} fill="white" /></span>}
    </>, document.body)}
  </>;
}
