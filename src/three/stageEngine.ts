import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  AnimationAction,
  CameraAngle,
  CharacterConfig,
  EnvironmentId,
  SceneBlock,
  SceneEmotion,
  StoryPropId,
  TimeOfDay,
  WeatherType,
} from '../types/studio';
import { applyCharacterAnimation } from './animator';
import { buildCharacterRig, type CharacterRig } from './characterBuilder';
import { buildEnvironment, type BuiltEnvironment } from './environmentBuilder';
import { buildStoryProps, type BuiltStoryProps } from './propBuilder';

const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _slotPos = new THREE.Vector3();
const _partnerPos = new THREE.Vector3();
const _rainMat4 = new THREE.Matrix4();
const _rainPos = new THREE.Vector3();
const _rainQuat = new THREE.Quaternion();
const _rainScale = new THREE.Vector3(1, 1, 1);

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function detectMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  const uaMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const lowMem =
    'deviceMemory' in navigator &&
    typeof (navigator as unknown as { deviceMemory?: number }).deviceMemory ===
      'number' &&
    (navigator as unknown as { deviceMemory: number }).deviceMemory <= 4;
  return coarse || uaMobile || lowMem;
}

export class StageEngine {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;
  public readonly isSoftwareGl: boolean;
  public readonly isMobileDevice: boolean;

  private container: HTMLElement;
  private rigs: CharacterRig[] = [];
  private activeEnv: BuiltEnvironment | null = null;
  private activeProps: BuiltStoryProps | null = null;
  private activePropsKey = '';
  private pmremTexture: THREE.Texture | null = null;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private clock = new THREE.Clock();
  private rafId = 0;
  private isDisposed = false;
  private isExportingMode = false;
  private userControlling = false;

  // Live playback / preview state
  private previewPlaying = false;
  private previewTime = 0;
  private manualAction: AnimationAction = 'standing';
  private manualCamera: CameraAngle = 'medium_stage';
  private manualEnv: EnvironmentId = 'village';
  private manualTimeOfDay: TimeOfDay = 'day';
  private manualWeather: WeatherType = 'clear';
  private scenes: SceneBlock[] = [];
  private onTransitionChange?: (opacity: number) => void;
  private onTimeUpdate?: (time: number, sceneIndex: number) => void;
  private onContextLostChange?: (lost: boolean) => void;
  private fadePlane: THREE.Mesh;
  private fadeMat: THREE.MeshBasicMaterial;
  private handleVisibilityChange: () => void;
  private handleContextLost: (e: Event) => void;
  private handleContextRestored: () => void;

  constructor(
    container: HTMLElement,
    callbacks?: {
      onTransitionChange?: (opacity: number) => void;
      onTimeUpdate?: (time: number, sceneIndex: number) => void;
      onContextLostChange?: (lost: boolean) => void;
    }
  ) {
    this.container = container;
    this.onTransitionChange = callbacks?.onTransitionChange;
    this.onTimeUpdate = callbacks?.onTimeUpdate;
    this.onContextLostChange = callbacks?.onContextLostChange;
    this.isSoftwareGl = detectSoftwareGl();
    this.isMobileDevice = detectMobileDevice();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: this.isMobileDevice ? 'default' : 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    const maxDpr = this.isMobileDevice ? 1.5 : 2;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxDpr)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.handleContextLost = (e: Event) => {
      e.preventDefault();
      this.onContextLostChange?.(true);
    };
    this.handleContextRestored = () => {
      this.onContextLostChange?.(false);
      this.renderer.render(this.scene, this.camera);
    };
    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      this.handleContextLost
    );
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.handleContextRestored
    );

    this.handleVisibilityChange = () => {
      if (!document.hidden) {
        this.clock.getDelta();
      }
    };
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.scene = new THREE.Scene();

    // Procedural Studio IBL
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.pmremTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.pmremTexture;
    roomEnv.dispose();
    pmrem.dispose();

    // Camera & OrbitControls
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    this.camera.position.set(0, 2.05, 5.4);

    // Camera-mounted fade veil so transitions appear in recorded video exports
    this.fadeMat = new THREE.MeshBasicMaterial({
      color: '#0B0E14',
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    });
    this.fadePlane = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), this.fadeMat);
    this.fadePlane.position.set(0, 0, -0.35);
    this.fadePlane.renderOrder = 9999;
    this.fadePlane.visible = false;
    this.camera.add(this.fadePlane);
    this.scene.add(this.camera);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 1.0, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 14;
    this.controls.addEventListener('start', () => {
      this.userControlling = true;
    });

    // Dynamic 3-point cartoon lighting rig
    this.hemiLight = new THREE.HemisphereLight('#BDE6FF', '#6F5843', 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#FFF3D6', 1.85);
    this.sunLight.position.set(6, 10, 7);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowSize = this.isMobileDevice ? 512 : 1024;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 30;
    const d = 7.5;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight('#93C5FD', 0.55);
    this.rimLight.position.set(-5, 4, -6);
    this.scene.add(this.rimLight);

    this.setEnvironment('village', 'day', 'clear');
    this.resizeToContainer();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.startLoop();
  }

  public getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public setCharacters(configs: CharacterConfig[]) {
    for (const rig of this.rigs) {
      this.scene.remove(rig.root);
      rig.dispose();
    }
    this.rigs = configs.map((c) => {
      const rig = buildCharacterRig(c);
      this.scene.add(rig.root);
      return rig;
    });
    this.positionCastInitial();
  }

  private positionCastInitial() {
    const count = this.rigs.length;
    for (let i = 0; i < count; i++) {
      const slot = this.getSlotPosition(i, count);
      this.rigs[i].root.position.set(slot.x, 0, slot.z);
    }
  }

  private getSlotPosition(index: number, count: number): THREE.Vector3 {
    if (count <= 1) {
      _slotPos.set(0, 0, 0);
    } else if (count === 2) {
      _slotPos.set(index === 0 ? -0.92 : 0.92, 0, 0);
    } else if (count === 3) {
      const xs = [-1.45, 0, 1.45];
      const zs = [0.18, -0.25, 0.18];
      _slotPos.set(xs[index], 0, zs[index]);
    } else {
      const xs = [-1.8, -0.6, 0.6, 1.8];
      const zs = [0.25, -0.22, -0.22, 0.25];
      _slotPos.set(xs[index % 4], 0, zs[index % 4]);
    }
    return _slotPos.clone();
  }

  public setEnvironment(
    envId: EnvironmentId,
    timeOfDay: TimeOfDay = 'day',
    weather: WeatherType = 'clear'
  ) {
    if (
      this.activeEnv &&
      this.activeEnv.id === envId &&
      this.activeEnv.timeOfDay === timeOfDay &&
      this.activeEnv.weather === weather
    ) {
      return;
    }

    if (this.activeEnv) {
      this.scene.remove(this.activeEnv.group);
      this.activeEnv.dispose();
    }

    const built = buildEnvironment(envId, timeOfDay, weather);
    this.activeEnv = built;
    this.scene.add(built.group);
    this.scene.background = new THREE.Color(built.skyColor);
    this.scene.fog = new THREE.FogExp2(built.fogColor, timeOfDay === 'night' ? 0.018 : 0.022);

    // Adjust lighting atmosphere to match time of day and weather
    if (timeOfDay === 'night') {
      this.hemiLight.color.set('#3B82F6');
      this.hemiLight.groundColor.set('#0F172A');
      this.hemiLight.intensity = 0.58;
      this.sunLight.color.set('#BFDBFE');
      this.sunLight.intensity = 0.78;
      this.rimLight.color.set('#60A5FA');
      this.rimLight.intensity = 0.68;
      this.renderer.toneMappingExposure = 0.94;
    } else if (timeOfDay === 'sunset') {
      this.hemiLight.color.set('#FDBA74');
      this.hemiLight.groundColor.set('#7C2D12');
      this.hemiLight.intensity = 0.85;
      this.sunLight.color.set('#FB923C');
      this.sunLight.intensity = 1.65;
      this.rimLight.color.set('#FDE68A');
      this.rimLight.intensity = 0.62;
      this.renderer.toneMappingExposure = 1.04;
    } else if (weather === 'rainy') {
      this.hemiLight.color.set('#94A3B8');
      this.hemiLight.groundColor.set('#475569');
      this.hemiLight.intensity = 0.72;
      this.sunLight.color.set('#E2E8F0');
      this.sunLight.intensity = 1.05;
      this.rimLight.color.set('#94A3B8');
      this.rimLight.intensity = 0.45;
      this.renderer.toneMappingExposure = 0.96;
    } else {
      this.hemiLight.color.set('#BDE6FF');
      this.hemiLight.groundColor.set('#6F5843');
      this.hemiLight.intensity = 0.85;
      this.sunLight.color.set('#FFF3D6');
      this.sunLight.intensity = 1.85;
      this.rimLight.color.set('#93C5FD');
      this.rimLight.intensity = 0.55;
      this.renderer.toneMappingExposure = 1.08;
    }
  }

  public setSceneProps(propIds: StoryPropId[]) {
    const key = propIds.slice().sort().join(',');
    if (key === this.activePropsKey) return;
    this.activePropsKey = key;

    if (this.activeProps) {
      this.scene.remove(this.activeProps.group);
      this.activeProps.dispose();
      this.activeProps = null;
    }

    if (propIds.length > 0) {
      const built = buildStoryProps(propIds);
      this.activeProps = built;
      this.scene.add(built.group);
    }
  }

  public setScenes(scenes: SceneBlock[]) {
    this.scenes = scenes;
  }

  public setManualPreview(
    action: AnimationAction,
    cameraAngle: CameraAngle,
    envId?: EnvironmentId,
    timeOfDay?: TimeOfDay,
    weather?: WeatherType,
    propsNeeded?: StoryPropId[]
  ) {
    this.manualAction = action;
    this.manualCamera = cameraAngle;
    if (envId) this.manualEnv = envId;
    if (timeOfDay) this.manualTimeOfDay = timeOfDay;
    if (weather) this.manualWeather = weather;
    this.userControlling = false;

    if (!this.previewPlaying && !this.isExportingMode) {
      this.setEnvironment(this.manualEnv, this.manualTimeOfDay, this.manualWeather);
      if (propsNeeded) {
        this.setSceneProps(propsNeeded);
      }
    }
  }

  public setPlaybackState(playing: boolean, currentTime: number) {
    this.previewPlaying = playing;
    this.previewTime = currentTime;
    if (playing) {
      this.userControlling = false;
    }
  }

  public seekTime(time: number) {
    this.previewTime = time;
    this.applyTimelineAtTime(time, 0.05, true);
    this.renderer.render(this.scene, this.camera);
  }

  public setExportResolution(width: number, height: number) {
    this.isExportingMode = true;
    this.userControlling = false;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  public restoreInteractiveSize() {
    this.isExportingMode = false;
    const maxDpr = this.isMobileDevice ? 1.5 : 2;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxDpr)
    );
    this.resizeToContainer();
  }

  public resizeToContainer() {
    if (this.isExportingMode) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  public renderSingleExportFrame(time: number, delta: number) {
    this.applyTimelineAtTime(time, delta, true);
    this.renderer.render(this.scene, this.camera);
  }

  private updateCameraForAngle(angle: CameraAngle, time: number, delta: number) {
    if (this.userControlling && !this.isExportingMode && !this.previewPlaying) {
      this.controls.update();
      return;
    }

    const portraitBoost = this.camera.aspect < 0.85 ? 1.35 : 1.0;

    switch (angle) {
      case 'wide_establishing':
        _targetCamPos.set(0, 2.55, 7.2 * portraitBoost);
        _targetLookAt.set(0, 1.05, 0);
        break;
      case 'medium_stage':
        _targetCamPos.set(0.25, 1.85, 5.2 * portraitBoost);
        _targetLookAt.set(0, 0.98, 0);
        break;
      case 'close_focus':
        _targetCamPos.set(-0.35, 1.55, 3.6 * portraitBoost);
        _targetLookAt.set(0, 1.15, 0);
        break;
      case 'sky_gaze':
        // Lower camera looking slightly upward so characters looking up + moon/stars are framed together
        _targetCamPos.set(0.25, 0.95, 4.75 * portraitBoost);
        _targetLookAt.set(0.55, 2.35, -3.4);
        break;
      case 'tracking_pan':
        _targetCamPos.set(
          Math.sin(time * 0.45) * 2.1,
          1.9,
          5.3 * portraitBoost
        );
        _targetLookAt.set(Math.sin(time * 0.45) * 0.55, 1.02, 0);
        break;
      case 'low_hero':
        _targetCamPos.set(1.2, 1.15, 4.6 * portraitBoost);
        _targetLookAt.set(0, 1.15, 0);
        break;
      case 'slow_orbit':
        _targetCamPos.set(
          Math.sin(time * 0.35) * 4.8 * portraitBoost,
          2.05,
          Math.cos(time * 0.35) * 4.8 * portraitBoost
        );
        _targetLookAt.set(0, 1.0, 0);
        break;
    }

    const alpha = Math.min(1, delta * 3.8);
    this.camera.position.lerp(_targetCamPos, alpha);
    this.controls.target.lerp(_targetLookAt, alpha);
    this.camera.lookAt(this.controls.target);
  }

  public applyTimelineAtTime(
    time: number,
    delta: number,
    forceSceneSync = false
  ) {
    if (this.activeEnv) {
      // Drift clouds smoothly
      this.activeEnv.clouds.children.forEach((cloud, idx) => {
        cloud.position.x += delta * (0.18 + (idx % 3) * 0.05);
        if (cloud.position.x > 22) cloud.position.x = -22;
      });

      // Animate falling raindrops when weather is rainy
      if (this.activeEnv.rainMesh) {
        const rain = this.activeEnv.rainMesh;
        const count = rain.count;
        for (let i = 0; i < count; i++) {
          rain.getMatrixAt(i, _rainMat4);
          _rainPos.setFromMatrixPosition(_rainMat4);
          _rainPos.y -= delta * (9.5 + (i % 4) * 1.4);
          if (_rainPos.y < 0.1) _rainPos.y = 7.8;
          _rainMat4.compose(_rainPos, _rainQuat, _rainScale);
          rain.setMatrixAt(i, _rainMat4);
        }
        rain.instanceMatrix.needsUpdate = true;
      }

      // Gentle moon glow pulse
      if (this.activeEnv.moonMesh) {
        const halo = this.activeEnv.moonMesh.children[1];
        if (halo) {
          const pulse = 1 + Math.sin(time * 1.5) * 0.06;
          halo.scale.setScalar(pulse);
        }
      }
    }

    let activeActionPrimary = this.manualAction;
    let activeActionSecondary = this.manualAction;
    let activeCamera = this.manualCamera;
    let activeEmotion: SceneEmotion = 'happy';
    let involvedSlots: number[] | null = null;
    let transitionOpacity = 0;

    if (
      this.scenes.length > 0 &&
      (this.previewPlaying || this.isExportingMode || forceSceneSync)
    ) {
      let sceneIdx = this.scenes.findIndex(
        (s) => time >= s.startTime && time <= s.endTime
      );
      if (sceneIdx === -1) {
        sceneIdx = time < this.scenes[0].startTime ? 0 : this.scenes.length - 1;
      }
      const currentScene = this.scenes[sceneIdx];
      this.setEnvironment(
        currentScene.environment,
        currentScene.timeOfDay,
        currentScene.weather
      );
      this.setSceneProps(currentScene.propsNeeded);
      activeActionPrimary = currentScene.primaryAction;
      activeActionSecondary = currentScene.secondaryAction;
      activeCamera = currentScene.cameraAngle;
      activeEmotion = currentScene.emotion;
      if (
        currentScene.involvedSlotIndices &&
        currentScene.involvedSlotIndices.length > 0
      ) {
        involvedSlots = currentScene.involvedSlotIndices;
      }

      if (currentScene.transition !== 'cut') {
        const fadeDur = 0.35;
        const intoScene = time - currentScene.startTime;
        const outOfScene = currentScene.endTime - time;
        if (sceneIdx > 0 && intoScene < fadeDur) {
          transitionOpacity = 1 - intoScene / fadeDur;
        } else if (sceneIdx < this.scenes.length - 1 && outOfScene < fadeDur) {
          transitionOpacity = 1 - outOfScene / fadeDur;
        }
      }

      this.onTimeUpdate?.(time, sceneIdx);
    }

    const clampedTransition = Math.max(0, Math.min(1, transitionOpacity));
    this.fadePlane.visible = clampedTransition > 0.01;
    this.fadeMat.opacity = clampedTransition;
    this.onTransitionChange?.(clampedTransition);

    const total = this.rigs.length;
    const validInvolved =
      involvedSlots?.filter((idx) => idx >= 0 && idx < total) ?? [];
    const activeIndices =
      validInvolved.length > 0 ? validInvolved : this.rigs.map((_, i) => i);

    for (let i = 0; i < total; i++) {
      const rig = this.rigs[i];
      const activePosIdx = activeIndices.indexOf(i);
      const isVisible = activePosIdx !== -1;
      rig.root.visible = isVisible;
      if (!isVisible) continue;

      const slotPos = this.getSlotPosition(activePosIdx, activeIndices.length);
      let partner: THREE.Vector3 | null = null;
      if (activeIndices.length > 1) {
        const partnerPosIdx = activePosIdx === 0 ? 1 : 0;
        const pPos = this.getSlotPosition(partnerPosIdx, activeIndices.length);
        _partnerPos.copy(pPos);
        partner = _partnerPos;
      }
      const act = activePosIdx === 0 ? activeActionPrimary : activeActionSecondary;
      applyCharacterAnimation(
        rig,
        act,
        time,
        delta,
        activePosIdx,
        activeIndices.length,
        slotPos,
        partner,
        activeEmotion
      );
    }

    this.updateCameraForAngle(activeCamera, time, delta);
  }

  private startLoop() {
    let elapsed = 0;

    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.isDisposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.rafId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.rafId = window.setTimeout(cb, 80);
        }
      };
      this.rafId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.isDisposed) return;
      const delta = Math.min(0.1, this.clock.getDelta() || 0.016);
      elapsed += delta;

      if (!this.isExportingMode && !document.hidden) {
        const animTime = this.previewPlaying ? this.previewTime : elapsed;
        this.applyTimelineAtTime(animTime, delta);
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };

    tick();
  }

  public dispose() {
    this.isDisposed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.rafId);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.removeEventListener(
      'webglcontextlost',
      this.handleContextLost
    );
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestored
    );
    for (const rig of this.rigs) {
      rig.dispose();
    }
    this.activeEnv?.dispose();
    this.activeProps?.dispose();
    this.pmremTexture?.dispose();
    this.fadePlane.geometry.dispose();
    this.fadeMat.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
