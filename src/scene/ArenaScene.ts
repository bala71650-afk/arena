import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { ArenaData } from '../data/arenaData';
import type { CameraMode, HoveredInfo, LightingMood, SeatData, TierId } from '../types/booking';
import { buildArenaShell, type ArenaShell } from './buildArena';
import { buildSeatSystem, type SeatSystem } from './buildSeats';
import { buildStageSystem, type StageSystem } from './buildStage';

export interface ArenaSceneCallbacks {
  onHoverChange: (info: HoveredInfo | null) => void;
  onSeatClick: (seat: SeatData, isOverviewJump: boolean) => void;
  onCameraModeChange: (mode: CameraMode) => void;
}

interface CameraTween {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  startFov: number;
  endFov: number;
  elapsed: number;
  duration: number;
  onDone?: () => void;
}

// Iconic opening top-down arena view matching the uploaded video
export const OVERVIEW_CAMERA = {
  pos: new THREE.Vector3(-1.5, 148, 11.5),
  target: new THREE.Vector3(1.5, 0, 0),
  fov: 46,
};

export const STAGE_HERO_CAMERA = {
  pos: new THREE.Vector3(-38, 16.5, 22),
  target: new THREE.Vector3(22, 6, 0),
  fov: 50,
};

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class ArenaScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private arenaShell: ArenaShell;
  private stageSystem: StageSystem;
  private seatSystem: SeatSystem;
  private arenaData: ArenaData;
  private callbacks: ArenaSceneCallbacks;

  private rafId: number | null = null;
  private clock = new THREE.Clock();
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(-99, -99);
  private pointerClient = { x: 0, y: 0 };
  private pointerDownPos = { x: 0, y: 0 };
  private isPointerInside = false;

  private cameraMode: CameraMode = 'overview';
  private tween: CameraTween | null = null;

  // First-person look state when in 'seat' mode
  private fpYaw = 0;
  private fpPitch = 0;
  private fpBasePos = new THREE.Vector3();
  private isDraggingFp = false;
  private lastDragPos = { x: 0, y: 0 };

  // Selection & hover state
  private selectedIds = new Set<string>();
  private hoveredSeatIdx: number | null = null;
  private hoveredSectionId: string | null = null;
  private activeTierFilter: TierId | null = null;
  private activeSectionId: string | null = null;

  // Visual marker ring above the currently focused seat
  private focusRing: THREE.Mesh;

  // Resize observer
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    arenaData: ArenaData,
    initialMood: LightingMood,
    callbacks: ArenaSceneCallbacks
  ) {
    this.container = container;
    this.arenaData = arenaData;
    this.callbacks = callbacks;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#07080b');
    this.scene.fog = new THREE.FogExp2('#07080b', 0.0046);

    // Camera
    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(OVERVIEW_CAMERA.fov, aspect, 0.2, 420);
    this.camera.position.copy(OVERVIEW_CAMERA.pos);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.target.copy(OVERVIEW_CAMERA.target);
    this.controls.maxDistance = 230;
    this.controls.minDistance = 4.5;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.panSpeed = 0.85;
    this.controls.rotateSpeed = 0.65;
    this.controls.update();

    // Lighting — moody architectural contrast matching the video
    const hemi = new THREE.HemisphereLight('#c4d2f0', '#18141c', 1.05);
    this.scene.add(hemi);

    const keyDir = new THREE.DirectionalLight('#f4f2ff', 1.45);
    keyDir.position.set(-28, 76, 32);
    this.scene.add(keyDir);

    const rimDir = new THREE.DirectionalLight('#c9b2ff', 0.85);
    rimDir.position.set(42, 48, -36);
    this.scene.add(rimDir);

    const warmBowlFill = new THREE.PointLight('#ffbf82', 65, 110, 1.3);
    warmBowlFill.position.set(-22, 26, 0);
    this.scene.add(warmBowlFill);

    // Build modular arena world
    this.arenaShell = buildArenaShell();
    this.scene.add(this.arenaShell.group);

    this.stageSystem = buildStageSystem(initialMood);
    this.scene.add(this.stageSystem.group);

    this.seatSystem = buildSeatSystem(arenaData.seats);
    this.scene.add(this.seatSystem.group);

    // Subtle floating gold indicator ring for active seat preview
    const ringGeo = new THREE.RingGeometry(0.42, 0.58, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffc675,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    this.focusRing = new THREE.Mesh(ringGeo, ringMat);
    this.focusRing.rotation.x = -Math.PI / 2;
    this.focusRing.visible = false;
    this.scene.add(this.focusRing);

    // Event bindings
    this.bindEvents();

    // ResizeObserver
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Kick off loop
    this.clock.start();
    this.animate();
  }

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
  }

  private handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private onPointerMove = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerClient.x = e.clientX;
    this.pointerClient.y = e.clientY;
    this.isPointerInside = true;

    // First-person look drag inside seat view
    if (this.cameraMode === 'seat' && this.isDraggingFp && !this.tween) {
      const dx = e.clientX - this.lastDragPos.x;
      const dy = e.clientY - this.lastDragPos.y;
      this.lastDragPos.x = e.clientX;
      this.lastDragPos.y = e.clientY;

      this.fpYaw -= dx * 0.0042;
      this.fpPitch = Math.max(-0.48, Math.min(0.62, this.fpPitch - dy * 0.0038));
      this.applyFpOrientation();
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
    if (this.cameraMode === 'seat') {
      this.isDraggingFp = true;
      this.lastDragPos.x = e.clientX;
      this.lastDragPos.y = e.clientY;
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    this.isDraggingFp = false;
    this.renderer.domElement.style.cursor = this.hoveredSeatIdx !== null ? 'pointer' : 'grab';

    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    // Ignore drags (only treat crisp clicks)
    if (dist > 6) return;

    const hitIdx = this.pickSeat();
    if (hitIdx === null) return;
    const seat = this.arenaData.seats[hitIdx];
    if (!seat) return;

    const isOverviewJump = this.cameraMode === 'overview';
    this.callbacks.onSeatClick(seat, isOverviewJump);
  };

  private onPointerLeave = () => {
    this.isPointerInside = false;
    this.isDraggingFp = false;
    this.clearHover();
  };

  private onWheel = (e: WheelEvent) => {
    if (this.cameraMode === 'seat' && !this.tween) {
      this.camera.fov = Math.max(30, Math.min(72, this.camera.fov + e.deltaY * 0.025));
      this.camera.updateProjectionMatrix();
    }
  };

  private applyFpOrientation() {
    const dir = new THREE.Vector3(0, 0, -1);
    const euler = new THREE.Euler(this.fpPitch, this.fpYaw, 0, 'YXZ');
    dir.applyEuler(euler);
    this.camera.position.copy(this.fpBasePos);
    this.camera.lookAt(this.fpBasePos.clone().add(dir.multiplyScalar(20)));
  }

  private pickSeat(): number | null {
    if (!this.isPointerInside || this.isDraggingFp) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const intersects = this.raycaster.intersectObject(this.seatSystem.hitMesh, false);
    if (intersects.length === 0) return null;
    const idx = intersects[0].instanceId;
    return typeof idx === 'number' ? idx : null;
  }

  private clearHover() {
    if (this.hoveredSeatIdx !== null || this.hoveredSectionId !== null) {
      this.hoveredSeatIdx = null;
      this.hoveredSectionId = null;
      this.refreshSeatColors();
      this.callbacks.onHoverChange(null);
      if (!this.isDraggingFp) {
        this.renderer.domElement.style.cursor = 'grab';
      }
    }
  }

  private refreshSeatColors() {
    this.seatSystem.updateColors(
      this.arenaData.seats,
      this.selectedIds,
      this.cameraMode === 'overview' ? null : this.hoveredSeatIdx,
      this.cameraMode === 'overview' ? this.hoveredSectionId : null,
      this.activeTierFilter
    );
  }

  // =========================================================
  // PUBLIC API FOR REACT APP
  // =========================================================

  public updateSelectedSeats(ids: Set<string>, focusedSeat: SeatData | null) {
    this.selectedIds = new Set(ids);
    this.refreshSeatColors();

    if (focusedSeat) {
      this.focusRing.position.set(
        focusedSeat.position[0],
        focusedSeat.position[1] + 0.08,
        focusedSeat.position[2]
      );
      this.focusRing.visible = true;
    } else {
      this.focusRing.visible = false;
    }
  }

  public setTierFilter(tier: TierId | null) {
    this.activeTierFilter = tier;
    this.refreshSeatColors();
  }

  public applyMood(mood: LightingMood) {
    this.stageSystem.applyMood(mood);
    this.arenaShell.setRibbonAccent(mood.primary);
  }

  public flyToOverview() {
    this.activeSectionId = null;
    this.cameraMode = 'overview';
    this.controls.enabled = true;
    this.callbacks.onCameraModeChange('overview');
    this.startTween(OVERVIEW_CAMERA.pos, OVERVIEW_CAMERA.target, OVERVIEW_CAMERA.fov, 1.15);
    this.refreshSeatColors();
  }

  public flyToStageView() {
    this.cameraMode = 'stage';
    this.controls.enabled = true;
    this.callbacks.onCameraModeChange('stage');
    this.startTween(STAGE_HERO_CAMERA.pos, STAGE_HERO_CAMERA.target, STAGE_HERO_CAMERA.fov, 1.15);
    this.refreshSeatColors();
  }

  public flyToSection(sectionId: string) {
    const sec = this.arenaData.sectionMap.get(sectionId);
    if (!sec) return;
    this.activeSectionId = sectionId;
    this.cameraMode = 'section';
    this.controls.enabled = true;
    this.callbacks.onCameraModeChange('section');

    const endPos = new THREE.Vector3(...sec.cameraPos);
    const endTarget = new THREE.Vector3(...sec.cameraTarget);
    this.startTween(endPos, endTarget, 48, 1.15);
    this.refreshSeatColors();
  }

  public flyToSeatView(seat: SeatData) {
    this.cameraMode = 'seat';
    this.controls.enabled = false;
    this.callbacks.onCameraModeChange('seat');

    const eyePos = new THREE.Vector3(...seat.eyePosition);
    const lookTarget = new THREE.Vector3(...seat.lookTarget);

    // Pre-compute yaw & pitch for smooth drag-to-look after landing
    const lookDir = lookTarget.clone().sub(eyePos).normalize();
    this.fpBasePos.copy(eyePos);
    this.fpYaw = Math.atan2(-lookDir.x, -lookDir.z);
    this.fpPitch = Math.asin(Math.max(-0.99, Math.min(0.99, lookDir.y)));

    this.startTween(eyePos, lookTarget, 58, 1.25, () => {
      this.applyFpOrientation();
    });
    this.refreshSeatColors();
  }

  public resetSeatViewAngle() {
    if (this.cameraMode === 'seat') {
      this.camera.fov = 58;
      this.camera.updateProjectionMatrix();
      this.applyFpOrientation();
    }
  }

  public getCameraMode(): CameraMode {
    return this.cameraMode;
  }

  private startTween(
    endPos: THREE.Vector3,
    endTarget: THREE.Vector3,
    endFov: number,
    duration: number,
    onDone?: () => void
  ) {
    const currentLook = new THREE.Vector3();
    if (this.cameraMode === 'seat' && !this.controls.enabled) {
      this.camera.getWorldDirection(currentLook);
      currentLook.multiplyScalar(20).add(this.camera.position);
    } else {
      currentLook.copy(this.controls.target);
    }

    this.tween = {
      startPos: this.camera.position.clone(),
      endPos: endPos.clone(),
      startTarget: this.controls.enabled ? this.controls.target.clone() : currentLook,
      endTarget: endTarget.clone(),
      startFov: this.camera.fov,
      endFov,
      elapsed: 0,
      duration,
      onDone,
    };
  }

  private animate = () => {
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    // Animate scrolling LED ribbon boards & stage volumetric spotlights
    this.arenaShell.updateRibbons(dt);
    this.stageSystem.update(elapsed);

    // Subtle pulse on focus seat marker
    if (this.focusRing.visible) {
      const pulse = 1 + Math.sin(elapsed * 4.5) * 0.14;
      this.focusRing.scale.set(pulse, pulse, 1);
    }

    // Smooth camera flight tween
    if (this.tween) {
      this.tween.elapsed += dt;
      const t = Math.min(1, this.tween.elapsed / this.tween.duration);
      const e = easeInOutCubic(t);

      this.camera.position.lerpVectors(this.tween.startPos, this.tween.endPos, e);
      const targetNow = new THREE.Vector3().lerpVectors(
        this.tween.startTarget,
        this.tween.endTarget,
        e
      );

      this.camera.fov = THREE.MathUtils.lerp(this.tween.startFov, this.tween.endFov, e);
      this.camera.updateProjectionMatrix();

      if (this.controls.enabled) {
        this.controls.target.copy(targetNow);
      } else {
        this.camera.lookAt(targetNow);
      }

      if (t >= 1) {
        const done = this.tween.onDone;
        this.tween = null;
        done?.();
      }
    }

    if (this.controls.enabled) {
      this.controls.update();
    }

    // Lightweight raycast hover check (skip while dragging in seat view)
    if (this.isPointerInside && !this.isDraggingFp) {
      const hitIdx = this.pickSeat();
      if (hitIdx !== this.hoveredSeatIdx) {
        if (hitIdx !== null) {
          const seat = this.arenaData.seats[hitIdx];
          this.hoveredSeatIdx = hitIdx;
          this.hoveredSectionId = seat.sectionId;
          this.renderer.domElement.style.cursor = 'pointer';
          this.refreshSeatColors();
          this.callbacks.onHoverChange({
            seat,
            screenX: this.pointerClient.x,
            screenY: this.pointerClient.y,
          });
        } else {
          this.clearHover();
        }
      } else if (hitIdx !== null) {
        // Keep tooltip tracking cursor smoothly
        this.callbacks.onHoverChange({
          seat: this.arenaData.seats[hitIdx],
          screenX: this.pointerClient.x,
          screenY: this.pointerClient.y,
        });
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointerleave', this.onPointerLeave);
    dom.removeEventListener('wheel', this.onWheel);
    this.controls.dispose();
    this.renderer.dispose();
    if (dom.parentNode) dom.parentNode.removeChild(dom);
  }
}
