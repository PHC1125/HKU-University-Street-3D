import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { createCampusItem } from './cocreate.js';

// ============================================================================
// Constants: Time Presets, Camera Presets, Auto-Pan Loop & Lighting Zones
// ============================================================================
const TIME_ANCHORS = {
  day: 13.0,     // 13:00 Crisp diagonal afternoon sun casting louver stripes
  golden: 17.75, // 17:45 Golden late afternoon
  dusk: 18.97,   // 18:58 Dusk escalators matching ref_11
  night: 22.5,   // 22:30 Night campus
};
const TIME_ORDER = ['day', 'golden', 'dusk', 'night'];
const SPEED_OPTIONS = [1.0, 2.0, 0.5];
const RENDER_MODES = ['lit', 'unlit', 'wireframe', 'random'];

// Exact Three.js Y-up coordinates exported from HKU_University_Street.blend
const PRESETS = [
  { name: 'Promenade', pos: new THREE.Vector3(24.0, 6.35, -3.6), target: new THREE.Vector3(6.0, 6.18, -3.68) },
  { name: 'U-St Sign', pos: new THREE.Vector3(39.5, 1.78, 3.45), target: new THREE.Vector3(19.55, 3.14, 3.45) },
  { name: 'Escalators', pos: new THREE.Vector3(23.2, 2.05, 4.6), target: new THREE.Vector3(8.81, 5.85, 2.77) },
  { name: 'Podium', pos: new THREE.Vector3(-23.2, 6.35, 10.0), target: new THREE.Vector3(-37.73, 8.64, -0.38) },
  { name: 'Courtyard', pos: new THREE.Vector3(-25.2, 6.35, 2.8), target: new THREE.Vector3(-37.29, 7.12, -10.52) },
];

// Smooth closed-loop cinematic Auto Pan tour across both levels
const AUTO_POS_CURVE = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(26.0, 6.5, -3.4),
    new THREE.Vector3(0.0, 6.4, -3.6),
    new THREE.Vector3(-24.0, 6.8, 5.5),
    new THREE.Vector3(-30.0, 7.2, -3.0),
    new THREE.Vector3(-12.0, 8.8, 12.0),
    new THREE.Vector3(22.0, 3.2, 6.8),
    new THREE.Vector3(37.5, 2.2, 3.45),
    new THREE.Vector3(19.0, 2.6, 3.45),
  ],
  true,
  'catmullrom',
  0.45
);
const AUTO_TARGET_CURVE = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(-4.0, 6.1, -3.8),
    new THREE.Vector3(-24.0, 6.4, -2.5),
    new THREE.Vector3(-36.5, 8.2, -2.0),
    new THREE.Vector3(-35.0, 7.2, -11.0),
    new THREE.Vector3(-4.0, 6.2, -2.0),
    new THREE.Vector3(8.5, 5.6, 2.8),
    new THREE.Vector3(22.0, 3.2, 3.45),
    new THREE.Vector3(8.0, 4.8, 3.2),
  ],
  true,
  'catmullrom',
  0.45
);

// Accent Point Lights tied to the 4 interactive lighting zone toggles (6-9)
// Zone 0: Canopy LEDs | Zone 1: Column Sconces | Zone 2: Bollards & Uplights | Zone 3: Escalators & Chi Wah
const ACCENT_LIGHTS = [
  { row: 0, pos: [16.0, 8.1, -3.8], color: 0xffd79e, intensity: 42, distance: 26 },
  { row: 0, pos: [0.0, 8.1, -3.8], color: 0xffd79e, intensity: 42, distance: 26 },
  { row: 0, pos: [-14.0, 8.1, -3.8], color: 0xffd79e, intensity: 42, distance: 26 },
  { row: 0, pos: [29.0, 4.6, 3.45], color: 0xffd79e, intensity: 36, distance: 22 },
  { row: 1, pos: [21.6, 7.0, -3.6], color: 0xffcfa0, intensity: 22, distance: 16 },
  { row: 1, pos: [2.4, 7.0, -3.6], color: 0xffcfa0, intensity: 22, distance: 16 },
  { row: 2, pos: [13.2, 1.8, 7.6], color: 0xffc876, intensity: 28, distance: 15 },
  { row: 2, pos: [-29.8, 6.0, 8.5], color: 0xffda9e, intensity: 26, distance: 18 },
  { row: 2, pos: [-31.5, 6.0, -0.5], color: 0xffda9e, intensity: 24, distance: 18 },
  { row: 3, pos: [17.5, 4.2, 3.2], color: 0xdff5ef, intensity: 30, distance: 18 },
  { row: 3, pos: [12.6, 6.0, 3.2], color: 0xdff5ef, intensity: 30, distance: 18 },
  { row: 3, pos: [-35.5, 8.0, -13.6], color: 0xffe2b4, intensity: 118, distance: 30 },
];

// ============================================================================
// URL Query Overrides (for clean deterministic verification captures)
// ============================================================================
const URL_PARAMS = new URLSearchParams(window.location.search);
const INIT_TIME = URL_PARAMS.has('time') ? Math.max(0, Math.min(24, parseFloat(URL_PARAMS.get('time')) || 13.0)) : TIME_ANCHORS.day;
const INIT_PRESET = URL_PARAMS.has('preset') ? Math.max(0, Math.min(PRESETS.length - 1, parseInt(URL_PARAMS.get('preset'), 10) || 0)) : 0;
const INIT_COCREATE = URL_PARAMS.get('cocreate') === '1';

// ============================================================================
// Renderer, Scene, Skybox Dome & Primary Sun/Moon Lighting
// ============================================================================
const canvas = document.getElementById('webgl-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc4daf0);
scene.fog = new THREE.FogExp2(0xc4daf0, 0.0014);

const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.42;

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.12, 1600);
camera.rotation.order = 'YXZ';

const fallbackTex = new THREE.DataTexture(new Uint8Array([140, 175, 225, 255]), 1, 1);
fallbackTex.needsUpdate = true;

const skyUniforms = {
  uSkyA: { value: fallbackTex },
  uSkyB: { value: fallbackTex },
  uBlend: { value: 0.0 },
  uSunDir: { value: new THREE.Vector3(0.4, 0.65, 0.55).normalize() },
  uSunColor: { value: new THREE.Color(0xfff4e0) },
  uSunDiscVis: { value: 1.0 },
  uMoonDir: { value: new THREE.Vector3(-0.3, 0.7, -0.5).normalize() },
  uMoonDiscVis: { value: 0.0 },
};

const skyMesh = new THREE.Mesh(
  new THREE.SphereGeometry(1200, 48, 28),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      #define PI 3.14159265359
      uniform sampler2D uSkyA;
      uniform sampler2D uSkyB;
      uniform float uBlend;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunDiscVis;
      uniform vec3 uMoonDir;
      uniform float uMoonDiscVis;
      varying vec3 vWorldDir;

      void main() {
        vec3 d = normalize(vWorldDir);
        float u = atan(d.x, -d.z) / (2.0 * PI) + 0.5;
        float v = asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5;
        vec3 colA = texture2D(uSkyA, vec2(u, v)).rgb;
        vec3 colB = texture2D(uSkyB, vec2(u, v)).rgb;
        vec3 sky = mix(colA, colB, uBlend);

        float horizonMask = smoothstep(-0.015, 0.04, d.y);
        float sunCos = max(dot(d, normalize(uSunDir)), 0.0);
        float sunCore = smoothstep(0.99935, 0.99975, sunCos);
        float sunGlow = pow(sunCos, 96.0) * 0.45 + pow(sunCos, 16.0) * 0.08;
        sky += uSunColor * (sunCore * 1.45 + sunGlow) * uSunDiscVis * horizonMask;

        float moonCos = max(dot(d, normalize(uMoonDir)), 0.0);
        float moonCore = smoothstep(0.99965, 0.99985, moonCos);
        float moonHalo = pow(moonCos, 180.0) * 0.25 + pow(moonCos, 24.0) * 0.04;
        sky += vec3(0.86, 0.91, 1.0) * (moonCore * 0.92 + moonHalo) * uMoonDiscVis * horizonMask;

        gl_FragColor = vec4(clamp(sky, 0.0, 1.0), 1.0);
      }
    `,
  })
);
scene.add(skyMesh);

const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x5c4c3c, 1.05);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff4e0, 3.0);
sunLight.position.set(35, 95, 65);
sunLight.target.position.set(0, 4.6, -2);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -62;
sunLight.shadow.camera.right = 62;
sunLight.shadow.camera.top = 48;
sunLight.shadow.camera.bottom = -48;
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 260;
sunLight.shadow.bias = -0.00045;
sunLight.shadow.normalBias = 0.025;
scene.add(sunLight);
scene.add(sunLight.target);

// Local warm accent point lights
const pointLights = ACCENT_LIGHTS.map((spec) => {
  const pl = new THREE.PointLight(spec.color, spec.intensity, spec.distance, 1.8);
  pl.position.set(...spec.pos);
  pl.userData = { row: spec.row, baseIntensity: spec.intensity };
  scene.add(pl);
  return pl;
});

// ============================================================================
// State & Registries
// ============================================================================
let modelRoot = null;
const sceneMeshes = [];
const emissiveByRow = [[], [], [], []];
const emissiveMediaWalls = [];
const origMatMap = new Map();
const unlitMatMap = new Map();
const wireMatMap = new Map();
const randomMatMap = new Map();

let skyManifest = null;
const skyTexCache = new Map();
let skyLoader = new THREE.TextureLoader();

let currentTime = INIT_TIME;
let cyclePlaying = false;
let speedIdx = 0;
let currentRenderMode = 'lit';
const lightRowState = [true, true, true, true];
let autoPan = false;
let autoT = 0;
let flyMode = false;
let sitting = false;
let hudHidden = false;
let activePreset = INIT_PRESET;
let currentLampFactor = 1.0;

// Camera Look & Tweening
let yaw = 0;
let pitch = 0;
let camTween = null;
let isDragging = false;
let dragMoved = false;
let lastMouseX = 0;
let lastMouseY = 0;
const keysPressed = new Set();

// Co-creation Studio State
let cocreateActive = false;
const placedItems = [];
let selectedItem = null;
let nextItemId = 1;
let pendingStickTex = null;
let pendingStickName = '';
let pendingStickAspect = 1.0;
const cocreateGroup = new THREE.Group();
scene.add(cocreateGroup);

const transformControls = new TransformControls(camera, renderer.domElement);
transformControls.setSize(0.85);
transformControls.addEventListener('dragging-changed', (e) => {
  if (e.value) isDragging = false;
});
transformControls.addEventListener('objectChange', () => {
  if (selectedItem) {
    const s = selectedItem.scale.x;
    const sl = document.getElementById('cc-scale-slider');
    const sv = document.getElementById('cc-scale-val');
    if (sl && sv) {
      sl.value = String(Math.max(0.2, Math.min(3.5, s)));
      sv.textContent = `${s.toFixed(2)}×`;
    }
  }
});
scene.add(transformControls.getHelper());

// Raycaster for Hover Inspector & Co-creation picking/sticking
const raycaster = new THREE.Raycaster();
const mouseNDC = new THREE.Vector2();

// ============================================================================
// DOM References
// ============================================================================
const loadingOverlay = document.getElementById('loading-overlay');
const progressFill = document.getElementById('progress-fill');
const progressText = document.getElementById('progress-text');
const toastEl = document.getElementById('scene-toast');
const toastText = document.getElementById('scene-toast-text');
const toastSpinner = document.getElementById('scene-toast-spinner');
const brandMeta = document.getElementById('brand-meta');
const inspectPill = document.getElementById('inspect-pill');
const inspectName = document.getElementById('inspect-name');
const modeBadge = document.getElementById('mode-badge');
const timeReadout = document.getElementById('time-readout');
const timeSlider = document.getElementById('time-slider');
const btnCycle = document.getElementById('btn-cycle');
const btnSpeed = document.getElementById('btn-speed');
const btnAuto = document.getElementById('btn-auto');
const btnCocreate = document.getElementById('btn-cocreate');
const btnMode = document.getElementById('btn-mode');
const btnHeight = document.getElementById('btn-height');
const btnHud = document.getElementById('btn-hud');
const btnShowHud = document.getElementById('btn-show-hud');
const btnScreenshot = document.getElementById('btn-screenshot');
const btnLightsAll = document.getElementById('btn-lights-all');
const hudEl = document.getElementById('hud');
const minimapCanvas = document.getElementById('minimap');
const mmCtx = minimapCanvas.getContext('2d');
const cocreatePanel = document.getElementById('cocreate-panel');
const stickBanner = document.getElementById('cc-stick-banner');
const selSection = document.getElementById('cc-selection');
const selNameEl = document.getElementById('cc-sel-name');
const ccList = document.getElementById('cc-items-list');
const ccCount = document.getElementById('cc-count');
const shutterFlash = document.getElementById('shutter-flash');

// ============================================================================
// Helpers: Friendly Names, Toast, Multi-Level Deck Height
// ============================================================================
function showToast(msg, spin = false, ms = 2200) {
  toastText.textContent = msg;
  toastSpinner.classList.toggle('hidden', !spin);
  toastEl.classList.remove('hidden');
  clearTimeout(showToast._t);
  if (ms > 0) showToast._t = setTimeout(() => toastEl.classList.add('hidden'), ms);
}

function friendlyName(raw) {
  if (!raw) return 'University Street';
  if (raw.startsWith('FloorSkylight_Glass_')) return `Floor Skylight #${raw.slice(-2)}`;
  if (raw.startsWith('Bench_Alcove_')) return `Timber Alcove Bench #${raw.slice(-2)}`;
  if (raw.startsWith('Bench_GraniteGlass_')) return `Granite & Glass Bench #${raw.match(/\d+/)?.[0] || ''}`;
  if (raw.startsWith('Alcove_PosterBoard_')) return `Exhibition Board #${raw.slice(-2)}`;
  if (raw.startsWith('Tree_Palm_')) return 'Royal Palm Tree';
  if (raw.startsWith('Tree_Courtyard_')) return 'Courtyard Tree';
  if (raw.startsWith('Shrub_')) return 'Subtropical Shrub Planter';
  if (raw.startsWith('WindTurbine_')) return `Wind Turbine #${raw.slice(-2)}`;
  if (raw === 'Sign_UniversityStreet_Header') return 'UNIVERSITY STREET 大學街 Header';
  if (raw === 'Sign_UniversityStreet_Directory') return 'Campus Bilingual Directory Sign';
  if (raw === 'Sign_DirectionalPlaque_East') return 'Science Building Plaque';
  if (raw === 'Sculpture_BooksApple') return 'Books & Apple Sculpture';
  if (raw.startsWith('Sculpture_Book_')) return 'Giant Book Sculpture';
  if (raw.startsWith('Escalator_Up_')) return 'Escalator (Up)';
  if (raw.startsWith('Escalator_Down_')) return 'Escalator (Down)';
  if (raw === 'Bridge_Terracotta_Skybridge') return 'Centennial Terracotta Skybridge';
  if (raw === 'Interior_ChiWah_MediaWall') return 'Chi Wah Digital Media Wall';
  if (raw.startsWith('Canopy_Upper_AluminumLouvers')) return 'White Aluminum Sun Louvers';
  if (raw.startsWith('Canopy_Upper_Glass')) return 'Upper Glass Sky Canopy';
  if (raw.startsWith('SpiderClamps_')) return 'Stainless Spider Clamps';
  if (raw.startsWith('Light_Bollard_')) return 'Campus Bollard Light';
  if (raw.startsWith('Sconce_')) return 'Column Up/Down Sconce';
  return raw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Compute exact walkable floor elevation Y(x, z) in Three.js Y-up coords. */
function getDeckHeight(x, z) {
  // Centennial L3 Podium & Courtyard (X: -46..-21.5, Z: -11.5..14.8)
  if (x <= -21.5 && x >= -46.5 && z >= -11.5 && z <= 14.8) return 4.6;
  // Upper Promenade (X: -22..34.5, Z: -7.6..0.3)
  if (x >= -22.5 && x <= 34.5 && z >= -7.7 && z <= 0.35) return 4.6;
  // Escalator & Side Staircase ramp (X: 7.6..17.6, Z: 1.0..7.2)
  if (x >= 7.4 && x <= 17.8 && z >= 0.8 && z <= 7.2) {
    const t = Math.max(0, Math.min(1, (17.6 - x) / 10.0));
    return 0.55 + t * (4.6 - 0.55);
  }
  // Upper escalator landing transition bridge (X: 4..8.5, Z: 0.2..6.8)
  if (x >= 4.0 && x < 7.6 && z >= 0.2 && z <= 6.8) return 4.6;
  // East sloped approach ramp (X: 18..35, Z: -0.5..7.5)
  if (x >= 18.0 && x <= 35.0 && z >= -0.5 && z <= 7.8) {
    const t = Math.max(0, Math.min(1, (35.0 - x) / 17.0));
    return t * 0.55;
  }
  // Lower landing under upper deck (X: -22..18.2, Z: -0.5..9.5)
  if (x >= -22.5 && x < 18.2 && z >= -0.5 && z <= 9.5) return 0.55;
  // East Plaza
  return 0.0;
}

function formatHour(h) {
  const norm = ((h % 24) + 24) % 24;
  const hh = Math.floor(norm);
  const mm = Math.floor((norm - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function setCameraLookAt(pos, target, instant = true) {
  if (instant) {
    camTween = null;
    camera.position.copy(pos);
    const dir = new THREE.Vector3().subVectors(target, pos).normalize();
    yaw = Math.atan2(-dir.x, -dir.z);
    pitch = Math.asin(Math.max(-0.98, Math.min(0.98, dir.y)));
    camera.rotation.set(pitch, yaw, 0);
  } else {
    camTween = {
      startPos: camera.position.clone(),
      endPos: pos.clone(),
      startYaw: yaw,
      startPitch: pitch,
      t: 0,
      dur: 0.72,
    };
    const dir = new THREE.Vector3().subVectors(target, pos).normalize();
    const ey = Math.atan2(-dir.x, -dir.z);
    let dy = ey - yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    camTween.endYaw = yaw + dy;
    camTween.endPitch = Math.asin(Math.max(-0.98, Math.min(0.98, dir.y)));
  }
}

// ============================================================================
// 48-Frame Physical Cycles Day-Night Skybox Loading & Interpolation
// ============================================================================
function loadSkyFrame(idx) {
  const i = ((idx % 48) + 48) % 48;
  if (skyTexCache.has(i)) return skyTexCache.get(i);
  if (!skyManifest) return fallbackTex;
  const url = `./skybox/${skyManifest.frames[i].file}`;
  const tex = skyLoader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  skyTexCache.set(i, tex);
  return tex;
}

function lerpNum(a, b, t) {
  return a + (b - a) * t;
}

function applyTimeOfDay(hour) {
  currentTime = ((hour % 24) + 24) % 24;
  timeReadout.textContent = formatHour(currentTime);
  timeSlider.value = currentTime.toFixed(2);

  // Sync top-center quick-jump pills
  let nearId = null;
  for (const id of TIME_ORDER) {
    if (Math.abs(currentTime - TIME_ANCHORS[id]) < 0.45) nearId = id;
  }
  document.querySelectorAll('.scene-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.timeId === nearId);
  });

  if (skyManifest && skyManifest.frames.length === 48) {
    const fPos = (currentTime / 24.0) * 48.0;
    const iA = Math.floor(fPos) % 48;
    const iB = (iA + 1) % 48;
    const frac = fPos - Math.floor(fPos);
    const a = skyManifest.frames[iA];
    const b = skyManifest.frames[iB];

    skyUniforms.uSkyA.value = loadSkyFrame(iA);
    skyUniforms.uSkyB.value = loadSkyFrame(iB);
    skyUniforms.uBlend.value = frac;

    const sunDir = new THREE.Vector3(
      lerpNum(a.sunDir[0], b.sunDir[0], frac),
      lerpNum(a.sunDir[1], b.sunDir[1], frac),
      lerpNum(a.sunDir[2], b.sunDir[2], frac)
    ).normalize();
    const moonDir = new THREE.Vector3(
      lerpNum(a.moonDir[0], b.moonDir[0], frac),
      lerpNum(a.moonDir[1], b.moonDir[1], frac),
      lerpNum(a.moonDir[2], b.moonDir[2], frac)
    ).normalize();

    const sunElev = lerpNum(a.sunElevationDeg, b.sunElevationDeg, frac);
    const sunCol = new THREE.Color(
      lerpNum(a.sunColor[0], b.sunColor[0], frac),
      lerpNum(a.sunColor[1], b.sunColor[1], frac),
      lerpNum(a.sunColor[2], b.sunColor[2], frac)
    );
    skyUniforms.uSunDir.value.copy(sunDir);
    skyUniforms.uSunColor.value.copy(sunCol);
    skyUniforms.uSunDiscVis.value = THREE.MathUtils.smoothstep(sunElev, -2.0, 6.0);
    skyUniforms.uMoonDir.value.copy(moonDir);
    skyUniforms.uMoonDiscVis.value = 1.0 - THREE.MathUtils.smoothstep(sunElev, -6.0, 2.0);

    // Position primary directional light (Sun by day, soft moonlight by night)
    if (sunElev > -2.0) {
      sunLight.position.copy(sunDir).multiplyScalar(115);
      sunLight.color.copy(sunCol);
      sunLight.intensity = lerpNum(a.sunIntensity, b.sunIntensity, frac) * 0.96;
    } else {
      sunLight.position.copy(moonDir).multiplyScalar(115);
      sunLight.color.setHex(0x8aa8e8);
      sunLight.intensity = 0.28;
    }

    hemiLight.color.setRGB(lerpNum(a.hemiSky[0], b.hemiSky[0], frac), lerpNum(a.hemiSky[1], b.hemiSky[1], frac), lerpNum(a.hemiSky[2], b.hemiSky[2], frac));
    hemiLight.groundColor.setRGB(lerpNum(a.hemiGround[0], b.hemiGround[0], frac), lerpNum(a.hemiGround[1], b.hemiGround[1], frac), lerpNum(a.hemiGround[2], b.hemiGround[2], frac));
    hemiLight.intensity = lerpNum(a.hemiIntensity, b.hemiIntensity, frac) * 1.12;

    const fogR = lerpNum(a.fogColor[0], b.fogColor[0], frac);
    const fogG = lerpNum(a.fogColor[1], b.fogColor[1], frac);
    const fogB = lerpNum(a.fogColor[2], b.fogColor[2], frac);
    scene.fog.color.setRGB(fogR, fogG, fogB);
    scene.fog.density = lerpNum(a.fogDensity, b.fogDensity, frac) * 0.85;
    scene.environmentIntensity = Math.max(0.18, lerpNum(a.envIntensity, b.envIntensity, frac) * 1.05);
    renderer.toneMappingExposure = lerpNum(a.exposure, b.exposure, frac) * 1.02;

    // Smooth auto activation of warm campus lighting at dusk/night!
    currentLampFactor = Math.max(0.32, lerpNum(a.lampFactor, b.lampFactor, frac));
    // Pre-warm adjacent frame
    loadSkyFrame((iB + 1) % 48);
  }
  applyLightZones();
  updateBrandMeta();
}

function applyLightZones() {
  for (let r = 0; r < 4; r++) {
    const on = lightRowState[r];
    emissiveByRow[r].forEach((mat) => {
      const base = mat.userData.baseEmissive ?? 4.0;
      mat.emissiveIntensity = on ? base * (0.65 + currentLampFactor * 1.15) : 0.0;
    });
  }
  emissiveMediaWalls.forEach((mat) => {
    mat.emissiveIntensity = lightRowState[3] ? 0.85 + Math.min(0.45, currentLampFactor * 0.25) : 0.0;
  });
  pointLights.forEach((pl) => {
    const on = lightRowState[pl.userData.row];
    pl.intensity = on ? pl.userData.baseIntensity * currentLampFactor : 0.0;
  });
  const onCount = lightRowState.filter(Boolean).length;
  btnLightsAll.textContent = onCount > 0 ? 'All Off (0)' : 'All On (0)';
  document.querySelectorAll('.light-btn').forEach((b) => {
    b.classList.toggle('active', lightRowState[parseInt(b.dataset.row, 10)]);
  });
  updateBrandMeta();
}

function updateBrandMeta() {
  const lvl = flyMode ? 'FLY' : (camera.position.y > 3.2 ? 'L3 Upper' : 'L1 Lower');
  const onCount = lightRowState.filter(Boolean).length;
  const ltxt = onCount === 4 ? 'All Lights On' : onCount === 0 ? 'Lights Off' : `${onCount}/4 Zones On`;
  brandMeta.textContent = `${formatHour(currentTime)} • ${lvl} • ${ltxt}`;
  if (autoPan) {
    modeBadge.textContent = 'AUTO';
    modeBadge.className = 'mode-badge auto';
  } else if (cocreateActive) {
    modeBadge.textContent = 'STUDIO';
    modeBadge.className = 'mode-badge cocreate';
  } else if (flyMode) {
    modeBadge.textContent = 'FLY';
    modeBadge.className = 'mode-badge fly';
  } else {
    modeBadge.textContent = camera.position.y > 3.2 ? 'L3 WALK' : 'L1 WALK';
    modeBadge.className = 'mode-badge';
  }
}

// ============================================================================
// Render Mode Switching (Lit, Unlit, Wireframe, Random)
// ============================================================================
function setRenderMode(mode) {
  currentRenderMode = mode;
  document.querySelectorAll('.mode-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.renderMode === mode);
  });
  sceneMeshes.forEach((mesh) => {
    if (mode === 'lit') {
      mesh.material = origMatMap.get(mesh);
    } else if (mode === 'unlit') {
      mesh.material = unlitMatMap.get(mesh);
    } else if (mode === 'wireframe') {
      mesh.material = wireMatMap.get(mesh);
    } else if (mode === 'random') {
      mesh.material = randomMatMap.get(mesh);
    }
  });
}

// ============================================================================
// Screenshot Capture (K)
// ============================================================================
function takeScreenshot() {
  const helper = transformControls.getHelper();
  const prevVis = helper.visible;
  helper.visible = false;
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png');
  helper.visible = prevVis;

  shutterFlash.classList.add('flash');
  setTimeout(() => shutterFlash.classList.remove('flash'), 120);

  const a = document.createElement('a');
  const tTag = formatHour(currentTime).replace(':', '');
  a.download = `HKU_University_Street_${tTag}_${Date.now()}.png`;
  a.href = url;
  a.click();
  showToast('Screenshot saved (PNG)', false, 1800);
}

// ============================================================================
// Co-creation Studio Functions (B)
// ============================================================================
function setCocreateActive(flag) {
  cocreateActive = flag;
  cocreatePanel.classList.toggle('hidden', !flag);
  btnCocreate.classList.toggle('active', flag);
  if (flag) {
    autoPan = false;
    btnAuto.classList.remove('active');
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    showToast('Co-creation Studio active — click items to move/rotate/scale', false, 2400);
  } else {
    cancelStickMode();
    selectCocreateItem(null);
  }
  updateBrandMeta();
}

function selectCocreateItem(obj) {
  selectedItem = obj;
  if (obj) {
    transformControls.attach(obj);
    selSection.classList.remove('hidden');
    selNameEl.textContent = obj.userData.ccLabel || 'Item';
    const s = obj.scale.x;
    document.getElementById('cc-scale-slider').value = String(Math.max(0.2, Math.min(3.5, s)));
    document.getElementById('cc-scale-val').textContent = `${s.toFixed(2)}×`;
    document.getElementById('btn-restick').classList.toggle('hidden', !obj.userData.isImageSticker);
  } else {
    transformControls.detach();
    selSection.classList.add('hidden');
  }
  refreshCocreateList();
}

function registerPlacedItem(obj, label, isSticker = false) {
  obj.userData.ccId = nextItemId++;
  obj.userData.ccLabel = label;
  obj.userData.isImageSticker = isSticker;
  cocreateGroup.add(obj);
  placedItems.push(obj);
  selectCocreateItem(obj);
}

function spawnDefaultItem(kind) {
  const item = createCampusItem(kind);
  // Spawn 4.2m cleanly ahead of camera snapped to deck floor
  const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const px = camera.position.x + fwd.x * 4.2;
  const pz = camera.position.z + fwd.z * 4.2;
  const py = getDeckHeight(px, pz);
  item.position.set(px, py, pz);
  item.rotation.y = yaw + Math.PI;
  registerPlacedItem(item, `${item.userData.ccLabel} #${nextItemId}`);
}

function refreshCocreateList() {
  ccCount.textContent = String(placedItems.length);
  if (placedItems.length === 0) {
    ccList.innerHTML = '<div class="cc-empty-hint">No items placed yet.</div>';
    return;
  }
  ccList.innerHTML = '';
  placedItems.forEach((it) => {
    const row = document.createElement('div');
    row.className = 'cc-item-row' + (it === selectedItem ? ' selected' : '');
    const sp = document.createElement('span');
    sp.textContent = it.userData.ccLabel;
    const del = document.createElement('button');
    del.className = 'cc-item-del';
    del.textContent = '×';
    del.onclick = (e) => {
      e.stopPropagation();
      removePlacedItem(it);
    };
    row.onclick = () => selectCocreateItem(it);
    row.appendChild(sp);
    row.appendChild(del);
    ccList.appendChild(row);
  });
}

function removePlacedItem(it) {
  const idx = placedItems.indexOf(it);
  if (idx >= 0) placedItems.splice(idx, 1);
  cocreateGroup.remove(it);
  if (selectedItem === it) selectCocreateItem(null);
  else refreshCocreateList();
}

function cancelStickMode() {
  pendingStickTex = null;
  pendingStickName = '';
  stickBanner.classList.add('hidden');
}

function importModelFiles(files) {
  Array.from(files).forEach((file) => {
    const ext = file.name.split('.').pop().toLowerCase();
    const url = URL.createObjectURL(file);
    const placeObj = (root) => {
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const scale = Math.min(2.2 / maxDim, 1.0);
      const wrap = new THREE.Group();
      root.position.set(-center.x, -box.min.y, -center.z);
      root.scale.setScalar(scale);
      root.traverse((n) => {
        if (n.isMesh) {
          n.castShadow = true;
          n.receiveShadow = true;
        }
      });
      wrap.add(root);
      const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      const px = camera.position.x + fwd.x * 4.5;
      const pz = camera.position.z + fwd.z * 4.5;
      wrap.position.set(px, getDeckHeight(px, pz), pz);
      registerPlacedItem(wrap, file.name.replace(/\.[^.]+$/, ''));
      URL.revokeObjectURL(url);
      showToast(`Imported ${file.name}`, false, 2000);
    };
    if (ext === 'glb' || ext === 'gltf') {
      new GLTFLoader().load(url, (g) => placeObj(g.scene), undefined, () => showToast('Model import failed'));
    } else if (ext === 'obj') {
      new OBJLoader().load(url, (o) => placeObj(o), undefined, () => showToast('OBJ import failed'));
    } else if (ext === 'stl') {
      new STLLoader().load(url, (geo) => {
        const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.45 }));
        placeObj(m);
      });
    }
  });
}

function importImageFile(file) {
  const url = URL.createObjectURL(file);
  const tex = new THREE.TextureLoader().load(url, (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    pendingStickTex = t;
    pendingStickName = file.name.replace(/\.[^.]+$/, '');
    pendingStickAspect = t.image ? (t.image.width / Math.max(1, t.image.height)) : 1.0;
    stickBanner.classList.remove('hidden');
    if (!cocreateActive) setCocreateActive(true);
  });
  return tex;
}

function placeStickerAtHit(hit) {
  const h = 1.35;
  const w = h * pendingStickAspect;
  const mat = new THREE.MeshStandardMaterial({
    map: pendingStickTex,
    roughness: 0.48,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize() : new THREE.Vector3(0, 0, 1);
  mesh.position.copy(hit.point).addScaledVector(n, 0.025);
  mesh.lookAt(mesh.position.clone().add(n));
  registerPlacedItem(mesh, `${pendingStickName} (Sticker)`, true);
  cancelStickMode();
}

// ============================================================================
// Dual-Level Live 2D Minimap Renderer
// ============================================================================
function drawMinimap() {
  const W = minimapCanvas.width;
  const H = minimapCanvas.height;
  mmCtx.clearRect(0, 0, W, H);

  // Map Three.js X: [-50..+46] -> [10..W-10], Z: [-16..+15] -> [10..H-10]
  const mx = (x) => 10 + ((x + 50) / 96) * (W - 20);
  const mz = (z) => 10 + ((z + 16) / 31) * (H - 20);

  // Subtle background grid
  mmCtx.strokeStyle = 'rgba(255,255,255,0.06)';
  mmCtx.lineWidth = 1;
  for (let gx = -40; gx <= 40; gx += 20) {
    mmCtx.beginPath(); mmCtx.moveTo(mx(gx), 8); mmCtx.lineTo(mx(gx), H - 8); mmCtx.stroke();
  }

  // Centennial L3 Podium (cream)
  mmCtx.fillStyle = 'rgba(218, 206, 180, 0.25)';
  mmCtx.strokeStyle = 'rgba(218, 206, 180, 0.5)';
  mmCtx.fillRect(mx(-46), mz(-11.5), mx(-22) - mx(-46), mz(14.5) - mz(-11.5));
  mmCtx.strokeRect(mx(-46), mz(-11.5), mx(-22) - mx(-46), mz(14.5) - mz(-11.5));

  // Upper Promenade (terracotta brick)
  mmCtx.fillStyle = 'rgba(196, 108, 72, 0.38)';
  mmCtx.strokeStyle = 'rgba(232, 146, 108, 0.72)';
  mmCtx.fillRect(mx(-22), mz(-7.6), mx(34) - mx(-22), mz(0) - mz(-7.6));
  mmCtx.strokeRect(mx(-22), mz(-7.6), mx(34) - mx(-22), mz(0) - mz(-7.6));

  // Escalator atrium (cyan)
  mmCtx.fillStyle = 'rgba(56, 189, 248, 0.35)';
  mmCtx.fillRect(mx(7.6), mz(1.2), mx(17.6) - mx(7.6), mz(7.0) - mz(1.2));

  // Lower East Approach (slate-orange)
  mmCtx.fillStyle = 'rgba(180, 96, 68, 0.24)';
  mmCtx.fillRect(mx(18), mz(0), mx(44) - mx(18), mz(7.0) - mz(0));

  // Auto Pan loop (dashed amber)
  mmCtx.save();
  mmCtx.setLineDash([3, 3]);
  mmCtx.strokeStyle = autoPan ? 'rgba(52, 211, 153, 0.8)' : 'rgba(251, 191, 36, 0.38)';
  mmCtx.lineWidth = 1.2;
  mmCtx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const p = AUTO_POS_CURVE.getPointAt(i / 48);
    if (i === 0) mmCtx.moveTo(mx(p.x), mz(p.z));
    else mmCtx.lineTo(mx(p.x), mz(p.z));
  }
  mmCtx.closePath();
  mmCtx.stroke();
  mmCtx.restore();

  // Light zone status dots
  const zDots = [
    { row: 0, x: 4, z: -3.8 },
    { row: 1, x: 21.6, z: -3.8 },
    { row: 2, x: -30, z: 8.5 },
    { row: 3, x: -35, z: -13 },
  ];
  zDots.forEach((d) => {
    mmCtx.fillStyle = lightRowState[d.row] ? '#fbbf24' : '#475569';
    mmCtx.beginPath();
    mmCtx.arc(mx(d.x), mz(d.z), 2.5, 0, Math.PI * 2);
    mmCtx.fill();
  });

  // Camera position + FOV cone
  const cx = mx(camera.position.x);
  const cz = mz(camera.position.z);
  const dirX = -Math.sin(yaw);
  const dirZ = -Math.cos(yaw);
  const ang = Math.atan2(dirZ, dirX);
  mmCtx.fillStyle = 'rgba(96, 165, 250, 0.28)';
  mmCtx.beginPath();
  mmCtx.moveTo(cx, cz);
  mmCtx.arc(cx, cz, 22, ang - 0.48, ang + 0.48);
  mmCtx.closePath();
  mmCtx.fill();

  mmCtx.fillStyle = '#60a5fa';
  mmCtx.strokeStyle = '#ffffff';
  mmCtx.lineWidth = 1.5;
  mmCtx.beginPath();
  mmCtx.arc(cx, cz, 3.8, 0, Math.PI * 2);
  mmCtx.fill();
  mmCtx.stroke();

  // Level labels
  mmCtx.font = 'bold 8px sans-serif';
  mmCtx.fillStyle = 'rgba(255,255,255,0.58)';
  mmCtx.fillText('L3 PODIUM', mx(-44), mz(-9));
  mmCtx.fillText('UPPER PROMENADE', mx(-10), mz(-5.2));
  mmCtx.fillText('ESC', mx(10.5), mz(4.5));
  mmCtx.fillText('L1', mx(37), mz(4.2));
}

// ============================================================================
// Wire Events & UI Buttons
// ============================================================================
document.querySelectorAll('.scene-btn').forEach((b) => {
  b.addEventListener('click', () => {
    cyclePlaying = false;
    btnCycle.classList.remove('active');
    applyTimeOfDay(TIME_ANCHORS[b.dataset.timeId]);
  });
});

document.querySelectorAll('.mode-btn').forEach((b) => {
  b.addEventListener('click', () => setRenderMode(b.dataset.renderMode));
});

document.querySelectorAll('.light-btn').forEach((b) => {
  b.addEventListener('click', () => {
    const r = parseInt(b.dataset.row, 10);
    lightRowState[r] = !lightRowState[r];
    applyLightZones();
  });
});

btnLightsAll.addEventListener('click', () => {
  const anyOn = lightRowState.some(Boolean);
  for (let i = 0; i < 4; i++) lightRowState[i] = !anyOn;
  applyLightZones();
});

btnAuto.addEventListener('click', () => {
  autoPan = !autoPan;
  btnAuto.classList.toggle('active', autoPan);
  if (autoPan && cocreateActive) setCocreateActive(false);
  updateBrandMeta();
});

btnCocreate.addEventListener('click', () => setCocreateActive(!cocreateActive));
btnScreenshot.addEventListener('click', takeScreenshot);

btnMode.addEventListener('click', () => {
  flyMode = !flyMode;
  btnMode.classList.toggle('active', flyMode);
  btnMode.textContent = flyMode ? 'Walk Mode (F)' : 'Fly Mode (F)';
  updateBrandMeta();
});

btnHeight.addEventListener('click', () => {
  sitting = !sitting;
  btnHeight.classList.toggle('active', sitting);
  btnHeight.textContent = sitting ? 'Stand (C)' : 'Sit (C)';
});

btnHud.addEventListener('click', () => {
  hudHidden = true;
  hudEl.classList.add('hidden');
  btnShowHud.classList.remove('hidden');
});
btnShowHud.addEventListener('click', () => {
  hudHidden = false;
  hudEl.classList.remove('hidden');
  btnShowHud.classList.add('hidden');
});

btnCycle.addEventListener('click', () => {
  cyclePlaying = !cyclePlaying;
  btnCycle.classList.toggle('active', cyclePlaying);
});
timeSlider.addEventListener('input', () => {
  cyclePlaying = false;
  btnCycle.classList.remove('active');
  applyTimeOfDay(parseFloat(timeSlider.value));
});
btnSpeed.addEventListener('click', () => {
  speedIdx = (speedIdx + 1) % SPEED_OPTIONS.length;
  btnSpeed.textContent = `${SPEED_OPTIONS[speedIdx]}×`;
});

document.querySelectorAll('.preset-btn').forEach((b) => {
  b.addEventListener('click', () => {
    const idx = parseInt(b.dataset.preset, 10);
    goToPreset(idx, false);
  });
});

function goToPreset(idx, instant = false) {
  activePreset = idx;
  autoPan = false;
  btnAuto.classList.remove('active');
  document.querySelectorAll('.preset-btn').forEach((b) => {
    b.classList.toggle('active', parseInt(b.dataset.preset, 10) === idx);
  });
  setCameraLookAt(PRESETS[idx].pos, PRESETS[idx].target, instant);
  updateBrandMeta();
}

// Co-creation panel wiring
document.querySelectorAll('[data-spawn]').forEach((b) => {
  b.addEventListener('click', () => spawnDefaultItem(b.dataset.spawn));
});
document.getElementById('btn-import-model').addEventListener('click', () => document.getElementById('input-import-model').click());
document.getElementById('input-import-model').addEventListener('change', (e) => {
  if (e.target.files?.length) importModelFiles(e.target.files);
  e.target.value = '';
});
document.getElementById('btn-import-image').addEventListener('click', () => document.getElementById('input-import-image').click());
document.getElementById('input-import-image').addEventListener('change', (e) => {
  if (e.target.files?.[0]) importImageFile(e.target.files[0]);
  e.target.value = '';
});
document.getElementById('btn-cancel-stick').addEventListener('click', cancelStickMode);
document.querySelectorAll('[data-tmode]').forEach((b) => {
  b.addEventListener('click', () => {
    transformControls.setMode(b.dataset.tmode);
    document.querySelectorAll('[data-tmode]').forEach((x) => x.classList.toggle('active', x === b));
  });
});
document.getElementById('cc-scale-slider').addEventListener('input', (e) => {
  if (!selectedItem) return;
  const s = parseFloat(e.target.value);
  selectedItem.scale.setScalar(s);
  document.getElementById('cc-scale-val').textContent = `${s.toFixed(2)}×`;
});
document.querySelectorAll('[data-rot]').forEach((b) => {
  b.addEventListener('click', () => {
    if (!selectedItem) return;
    selectedItem.rotation.y += THREE.MathUtils.degToRad(parseFloat(b.dataset.rot));
  });
});
document.getElementById('btn-snap-floor').addEventListener('click', () => {
  if (!selectedItem) return;
  selectedItem.position.y = getDeckHeight(selectedItem.position.x, selectedItem.position.z);
});
document.getElementById('btn-restick').addEventListener('click', () => {
  if (!selectedItem?.userData.isImageSticker) return;
  pendingStickTex = selectedItem.material.map;
  pendingStickName = selectedItem.userData.ccLabel.replace(' (Sticker)', '');
  const g = selectedItem.geometry.parameters;
  pendingStickAspect = g ? g.width / g.height : 1.0;
  removePlacedItem(selectedItem);
  stickBanner.classList.remove('hidden');
});
document.getElementById('btn-duplicate').addEventListener('click', () => {
  if (!selectedItem) return;
  const cl = selectedItem.clone();
  cl.position.x += 0.8;
  registerPlacedItem(cl, `${selectedItem.userData.ccLabel} Copy`, selectedItem.userData.isImageSticker);
});
document.getElementById('btn-delete').addEventListener('click', () => {
  if (selectedItem) removePlacedItem(selectedItem);
});
document.getElementById('btn-clear-all').addEventListener('click', () => {
  [...placedItems].forEach((it) => removePlacedItem(it));
});

// Canvas drag & drop
canvas.addEventListener('dragover', (e) => e.preventDefault());
canvas.addEventListener('drop', (e) => {
  e.preventDefault();
  const files = Array.from(e.dataTransfer.files || []);
  const models = files.filter((f) => /\.(glb|gltf|obj|stl)$/i.test(f.name));
  const imgs = files.filter((f) => f.type.startsWith('image/'));
  if (models.length) {
    if (!cocreateActive) setCocreateActive(true);
    importModelFiles(models);
  }
  if (imgs.length) importImageFile(imgs[0]);
});

// Mouse Look, Hover Inspector & Co-creation Picking
canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || transformControls.dragging) return;
  isDragging = true;
  dragMoved = false;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
});
window.addEventListener('mouseup', (e) => {
  if (!isDragging) return;
  isDragging = false;
  if (!dragMoved && e.target === canvas) {
    mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, camera);
    if (pendingStickTex && modelRoot) {
      const hits = raycaster.intersectObject(modelRoot, true);
      if (hits.length) placeStickerAtHit(hits[0]);
    } else if (cocreateActive && placedItems.length) {
      const hits = raycaster.intersectObjects(placedItems, true);
      if (hits.length) {
        let obj = hits[0].object;
        while (obj && !placedItems.includes(obj)) obj = obj.parent;
        if (obj) selectCocreateItem(obj);
      } else {
        selectCocreateItem(null);
      }
    }
  }
});
window.addEventListener('mousemove', (e) => {
  if (transformControls.dragging) return;
  if (isDragging) {
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    if (Math.abs(dx) + Math.abs(dy) > 2) dragMoved = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    autoPan = false;
    btnAuto.classList.remove('active');
    camTween = null;
    yaw -= dx * 0.0032;
    pitch = Math.max(-1.42, Math.min(1.42, pitch - dy * 0.0032));
    camera.rotation.set(pitch, yaw, 0);
  } else if (modelRoot && e.target === canvas) {
    mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, camera);
    const hits = raycaster.intersectObjects(sceneMeshes, false);
    if (hits.length && hits[0].distance < 75) {
      inspectName.textContent = friendlyName(hits[0].object.name);
      inspectPill.classList.remove('hidden');
    } else {
      inspectPill.classList.add('hidden');
    }
  }
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
  keysPressed.add(e.code);
  document.querySelectorAll(`.keycap[data-key="${e.code}"]`).forEach((k) => k.classList.add('pressed'));

  if (e.code === 'Escape' && pendingStickTex) cancelStickMode();
  else if (e.code === 'KeyF') btnMode.click();
  else if (e.code === 'KeyC') btnHeight.click();
  else if (e.code === 'KeyH') (hudHidden ? btnShowHud : btnHud).click();
  else if (e.code === 'KeyP') btnAuto.click();
  else if (e.code === 'KeyB') btnCocreate.click();
  else if (e.code === 'KeyK') takeScreenshot();
  else if (e.code === 'KeyT') btnCycle.click();
  else if (e.code === 'KeyM') {
    const next = RENDER_MODES[(RENDER_MODES.indexOf(currentRenderMode) + 1) % RENDER_MODES.length];
    setRenderMode(next);
  } else if (e.code === 'KeyL') {
    let cur = TIME_ORDER.findIndex((id) => Math.abs(currentTime - TIME_ANCHORS[id]) < 0.5);
    applyTimeOfDay(TIME_ANCHORS[TIME_ORDER[(cur + 1) % TIME_ORDER.length]]);
  } else if (e.code === 'Digit0') btnLightsAll.click();
  else if (['Digit6', 'Digit7', 'Digit8', 'Digit9'].includes(e.code)) {
    const r = parseInt(e.code.slice(-1), 10) - 6;
    lightRowState[r] = !lightRowState[r];
    applyLightZones();
  } else if (['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].includes(e.code)) {
    goToPreset(parseInt(e.code.slice(-1), 10) - 1, false);
  } else if (cocreateActive && selectedItem) {
    if (e.code === 'KeyG') document.querySelector('[data-tmode="translate"]').click();
    if (e.code === 'KeyR') document.querySelector('[data-tmode="rotate"]').click();
    if (e.code === 'KeyU') document.querySelector('[data-tmode="scale"]').click();
    if (e.code === 'Delete' || e.code === 'Backspace') removePlacedItem(selectedItem);
  }
});
window.addEventListener('keyup', (e) => {
  keysPressed.delete(e.code);
  document.querySelectorAll(`.keycap[data-key="${e.code}"]`).forEach((k) => k.classList.remove('pressed'));
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ============================================================================
// Load Skybox Manifest & Draco-Compressed PBR GLB
// ============================================================================
async function init() {
  try {
    const resp = await fetch('./skybox/manifest.json');
    if (resp.ok) skyManifest = await resp.json();
  } catch (err) {
    console.warn('Skybox manifest unavailable:', err);
  }

  const draco = new DRACOLoader();
  draco.setDecoderPath('./draco/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);

  loader.load(
    './models/hku_university_street.glb',
    (gltf) => {
      modelRoot = gltf.scene;
      scene.add(modelRoot);

      modelRoot.traverse((node) => {
        if (!node.isMesh) return;
        sceneMeshes.push(node);
        const orig = Array.isArray(node.material) ? node.material[0] : node.material;
        const nName = node.name || '';
        const mName = orig?.name || '';

        // Optimize glass & foliage cutout rendering for crisp WebGL PBR
        if (orig) {
          if (mName.includes('Leaf') || mName.includes('Ivy')) {
            orig.alphaTest = 0.42;
            orig.transparent = false;
            orig.depthWrite = true;
            orig.side = THREE.DoubleSide;
            node.castShadow = true;
            node.receiveShadow = true;
          } else if (mName.includes('Glass')) {
            orig.transparent = true;
            orig.depthWrite = false;
            orig.side = THREE.DoubleSide;
            node.castShadow = false;
            node.receiveShadow = true;
          } else {
            node.castShadow = !nName.startsWith('Emissive_') && !nName.startsWith('Skyline_') && !nName.startsWith('Hillside_');
            node.receiveShadow = true;
          }

          // Categorize emissive lighting zone materials
          if (mName === 'M_Emissive_CanopyLED') { orig.userData.baseEmissive = 4.2; if (!emissiveByRow[0].includes(orig)) emissiveByRow[0].push(orig); }
          if (mName === 'M_Emissive_ColumnSconce') { orig.userData.baseEmissive = 4.0; if (!emissiveByRow[1].includes(orig)) emissiveByRow[1].push(orig); }
          if (mName === 'M_Emissive_PlanterUplight' || mName === 'M_Emissive_Bollard') { orig.userData.baseEmissive = 4.5; if (!emissiveByRow[2].includes(orig)) emissiveByRow[2].push(orig); }
          if (mName === 'M_Emissive_EscalatorStrip' || mName === 'M_Emissive_InteriorLobby' || mName === 'M_Emissive_OfficeWindow') {
            orig.userData.baseEmissive = mName === 'M_Emissive_OfficeWindow' ? 1.8 : 3.6;
            if (!emissiveByRow[3].includes(orig)) emissiveByRow[3].push(orig);
          }
          if (mName === 'M_ChiWahMediaWall' && !emissiveMediaWalls.includes(orig)) emissiveMediaWalls.push(orig);
        }

        // Pre-build shading mode materials
        origMatMap.set(node, orig);
        unlitMatMap.set(node, new THREE.MeshBasicMaterial({
          color: orig?.color ? orig.color.clone() : new THREE.Color(0xcccccc),
          map: orig?.map || null,
          alphaTest: orig?.alphaTest || 0,
          side: orig?.side || THREE.FrontSide,
        }));
        wireMatMap.set(node, new THREE.MeshBasicMaterial({ color: 0x60a5fa, wireframe: true }));
        const hue = ((node.id * 47) % 360) / 360;
        randomMatMap.set(node, new THREE.MeshStandardMaterial({
          color: new THREE.Color().setHSL(hue, 0.58, 0.58),
          roughness: 0.65,
        }));
      });

      goToPreset(INIT_PRESET, true);
      applyTimeOfDay(INIT_TIME);

      if (INIT_COCREATE) {
        setCocreateActive(true);
        // Spawn 2 demo items neatly on the Centennial Podium / Promenade when opened via ?cocreate=1
        const b1 = createCampusItem('expo_booth');
        b1.position.set(-29.0, 4.6, 5.2);
        b1.rotation.y = 0.35;
        registerPlacedItem(b1, 'Expo Booth #1');
        const p1 = createCampusItem('potted_palm');
        p1.position.set(-26.8, 4.6, 4.0);
        registerPlacedItem(p1, 'Potted Palm #2');
      }

      progressFill.style.width = '100%';
      progressText.textContent = '100%';
      if (URL_PARAMS.has('time') || URL_PARAMS.has('preset') || URL_PARAMS.has('cocreate')) {
        loadingOverlay.classList.add('hidden');
      } else {
        setTimeout(() => loadingOverlay.classList.add('fade-out'), 180);
        setTimeout(() => loadingOverlay.classList.add('hidden'), 680);
      }
      window.__SCENE_READY__ = true;
    },
    (xhr) => {
      if (xhr.total) {
        const pct = Math.min(99, Math.round((xhr.loaded / xhr.total) * 100));
        progressFill.style.width = `${pct}%`;
        progressText.textContent = `${pct}%`;
      }
    },
    (err) => {
      progressText.textContent = 'Failed to load 3D scene';
      console.error(err);
    }
  );
}

// ============================================================================
// Main Animation Loop
// ============================================================================
const clock = new THREE.Clock();
let prevFloorY = 4.6;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());

  if (cyclePlaying) {
    applyTimeOfDay(currentTime + dt * 0.65 * SPEED_OPTIONS[speedIdx]);
  }

  if (autoPan) {
    autoT = (autoT + dt * 0.022) % 1.0;
    const p = AUTO_POS_CURVE.getPointAt(autoT);
    const t = AUTO_TARGET_CURVE.getPointAt(autoT);
    setCameraLookAt(p, t, true);
  } else if (camTween) {
    camTween.t = Math.min(1, camTween.t + dt / camTween.dur);
    const k = 1 - Math.pow(1 - camTween.t, 3);
    camera.position.lerpVectors(camTween.startPos, camTween.endPos, k);
    yaw = lerpNum(camTween.startYaw, camTween.endYaw, k);
    pitch = lerpNum(camTween.startPitch, camTween.endPitch, k);
    camera.rotation.set(pitch, yaw, 0);
    if (camTween.t >= 1) camTween = null;
  } else {
    const speed = (keysPressed.has('ShiftLeft') || keysPressed.has('ShiftRight') ? 13.5 : 6.2) * dt;
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const move = new THREE.Vector3();
    if (keysPressed.has('KeyW') || keysPressed.has('ArrowUp')) move.add(fwd);
    if (keysPressed.has('KeyS') || keysPressed.has('ArrowDown')) move.sub(fwd);
    if (keysPressed.has('KeyD') || keysPressed.has('ArrowRight')) move.add(right);
    if (keysPressed.has('KeyA') || keysPressed.has('ArrowLeft')) move.sub(right);
    if (flyMode) {
      if (keysPressed.has('KeyE') || keysPressed.has('Space')) move.y += 1;
      if (keysPressed.has('KeyQ')) move.y -= 1;
    }
    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed);
      camera.position.add(move);
      camera.position.x = Math.max(-46.0, Math.min(45.0, camera.position.x));
      camera.position.z = Math.max(-14.5, Math.min(14.5, camera.position.z));
      if (!flyMode) {
        const targetDeck = getDeckHeight(camera.position.x, camera.position.z);
        prevFloorY = lerpNum(prevFloorY, targetDeck, Math.min(1, dt * 10));
        camera.position.y = prevFloorY + (sitting ? 1.18 : 1.72);
      }
      updateBrandMeta();
    }
  }

  skyMesh.position.copy(camera.position);
  renderer.render(scene, camera);
  drawMinimap();
}

init();
animate();
