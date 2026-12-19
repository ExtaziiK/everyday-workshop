import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildFigure, buildPedestal, disposeTree, type Figure, type FigureParams } from './figure';

export interface Stage {
  update(params: FigureParams): void;
  dispose(): void;
}

const FRAME_H = 2.5; // metres of height the camera always fits, so real heights stay comparable
const FRAME_W = 1.4;
const TARGET_Y = 1.08;

export function createStage(container: HTMLElement): Stage | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null; // no WebGL: the page still shows the sheet
  }
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.55;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3160, 1.0));
  const key = new THREE.DirectionalLight(0xffffff, 2.3);
  key.position.set(-2.2, 3.6, 3.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe0c4, 2.0);
  rim.position.set(2.6, 2.4, -3.2);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xc9d6ff, 0.7);
  fill.position.set(3, 1.2, 2.4);
  scene.add(fill);

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  camera.position.set(0.9, 1.35, 6);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, TARGET_Y, 0);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minPolarAngle = 0.9;
  controls.maxPolarAngle = 1.72;
  controls.minDistance = 2.2;
  controls.maxDistance = 9;
  controls.autoRotate = !reduced;
  controls.autoRotateSpeed = 0.7;
  const stopSpin = () => (controls.autoRotate = false);
  renderer.domElement.addEventListener('pointerdown', stopSpin);
  // Let the page scroll: vertical swipes and the mouse wheel move the page,
  // horizontal drags turn the figure, and pinches (or ctrl + wheel) zoom.
  renderer.domElement.style.touchAction = 'pan-y';
  const passWheel = (e: WheelEvent) => {
    if (!e.ctrlKey) e.stopImmediatePropagation();
  };
  renderer.domElement.addEventListener('wheel', passWheel, { capture: true });

  let figure: Figure | null = null;
  let pedestal: THREE.Group | null = null;
  let aura = '';

  function fit() {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const half = THREE.MathUtils.degToRad(camera.fov / 2);
    const dist = Math.max(FRAME_H / 2 / Math.tan(half), FRAME_W / 2 / (Math.tan(half) * camera.aspect));
    const dir = camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(dir, dist);
    controls.maxDistance = dist * 1.6;
    camera.updateProjectionMatrix();
  }
  const resizer = new ResizeObserver(fit);
  resizer.observe(container);
  fit();

  const clock = new THREE.Clock();
  let raf = 0;
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.elapsedTime;
    if (figure && !reduced) {
      const breath = Math.sin(t * 1.7) * 0.006;
      figure.chest.scale.set(1 + breath, 1, 1 + breath * 1.4);
      figure.arms.forEach((a, i) => (a.pivot.rotation.z = a.base + Math.sin(t * 1.7 + i) * 0.012 * Math.sign(a.base)));
      figure.certRing.rotation.y += dt * 0.35;
      figure.langRing.position.y = Math.sin(t * 1.1) * 0.006;
    }
    controls.update();
    // Certificate tokens always show their face to the camera.
    figure?.certRing.children.forEach((token) => token.lookAt(camera.position));
    renderer.render(scene, camera);
  }
  frame();

  let last: FigureParams | null = null;
  let disposed = false;
  function build(params: FigureParams) {
    if (figure) {
      scene.remove(figure.root);
      disposeTree(figure.root);
    }
    figure = buildFigure(params);
    scene.add(figure.root);
    if (params.aura !== aura) {
      if (pedestal) {
        scene.remove(pedestal);
        disposeTree(pedestal);
      }
      pedestal = buildPedestal(params.aura);
      scene.add(pedestal);
      aura = params.aura;
    }
  }

  // Language tags are drawn on canvases, which don't wait for web fonts: redraw once the font is in.
  const fonts = document.fonts;
  fonts?.ready
    .then(() => Promise.all([fonts.load('700 46px "Barlow Condensed"'), fonts.load('600 30px "Barlow Condensed"')]))
    .then(() => {
      if (!disposed && last) build(last);
    })
    .catch(() => {});

  return {
    update(params) {
      last = params;
      build(params);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      resizer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', stopSpin);
      renderer.domElement.removeEventListener('wheel', passWheel, { capture: true });
      controls.dispose();
      if (figure) disposeTree(figure.root);
      if (pedestal) disposeTree(pedestal);
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
