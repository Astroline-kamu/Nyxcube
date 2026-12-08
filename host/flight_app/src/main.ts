import './style.css';
import type {
  AutopilotMode,
  ControlInput,
  HudColorTheme,
  LeftMfdPage,
  MasterMode,
  OpticsMode,
  RadarMode,
  WeaponType,
  WorldState,
} from './types';
import { clamp, stepFlightSim } from './sim/flightSim';
import {
  createInitialStores,
  createInitialWorld,
  cycleTarget,
  dispenseCountermeasures,
  fireSelectedWeapon,
  pushLog,
  pushRadio,
  stepCombatSim,
  triggerEmpPulse,
  triggerOverdrive,
  triggerShieldSurge,
} from './sim/combatSim';
import { getCameraProjection, renderCanopyWorld } from './render/canopyRenderer';
import { GLWorldRenderer } from './render/glWorldRenderer';
import { renderHud } from './render/hudRenderer';
import { MfdHitTarget, renderLeftMfd } from './render/leftMfdRenderer';
import { CockpitAudio } from './audio/cockpitAudio';
import { CockpitActions, createCockpitUI } from './ui/cockpitUI';
import { StickS3Bridge } from './input/stickS3Bridge';

const appRoot = document.getElementById('app')!;
let world: WorldState = createInitialWorld();
const audio = new CockpitAudio();

// Live input state
const keys = new Set<string>();
let gunButtonHeld = false;
let stickGunPulseUntil = 0;
let mousePitch = 0;
let mouseRoll = 0;
let canvasDragging = false;
let dragOriginX = 0;
let dragOriginY = 0;
let lastLeftMfdHits: MfdHitTarget[] = [];

const stickBridge = new StickS3Bridge({
  onFire() {
    actions.firePrimary();
    if (world.avionics.selectedWeapon === 'GUN') {
      stickGunPulseUntil = performance.now() + 280;
    }
  },
  onToggleBoost() {
    actions.toggleCruiseBoost();
  },
  onCalibrated() {
    audio.playLockChirp();
    pushRadio(world, 'STICKS3', '6DoF 姿态零点已同步校平', 'INFO', 2.4);
  },
});

const RADAR_RANGES = [10, 20, 40, 80];
const RADAR_MODES: RadarMode[] = ['TWS', 'RWS', 'STT', 'STBY'];
const HUD_COLORS: HudColorTheme[] = ['CYAN', 'GREEN', 'AMBER'];
const AP_MODES: AutopilotMode[] = ['PATROL', 'ALT_HOLD', 'MANUAL'];
const OPTICS_ORDER: OpticsMode[] = ['DUSK', 'DAY', 'NVG', 'FLIR'];

const actions: CockpitActions = {
  setMasterMode(mode: MasterMode) {
    audio.playClick();
    world.avionics.masterMode = mode;
    if (mode === 'AG') {
      world.avionics.selectedWeapon = 'GBU-38';
    } else if (mode === 'AA' && world.avionics.selectedWeapon === 'GBU-38') {
      world.avionics.selectedWeapon = 'AIM-120D';
    }
    pushLog(world, 'INFO', `MASTER MODE -> ${mode}`);
  },

  toggleMasterArm() {
    audio.playClick();
    world.avionics.masterArm = !world.avionics.masterArm;
    pushLog(
      world,
      world.avionics.masterArm ? 'WARN' : 'INFO',
      world.avionics.masterArm ? 'MASTER ARM: LIVE' : 'MASTER ARM: SAFE'
    );
  },

  selectWeapon(weapon: WeaponType) {
    audio.playClick();
    world.avionics.selectedWeapon = weapon;
    if (weapon === 'GBU-38') {
      world.avionics.masterMode = 'AG';
    } else if (world.avionics.masterMode !== 'AA') {
      world.avionics.masterMode = 'AA';
    }
    pushLog(world, 'INFO', `STORES SELECTED: ${weapon}`);
  },

  setOptics(mode: OpticsMode) {
    audio.playClick();
    world.avionics.opticsMode = mode;
    pushLog(world, 'INFO', `EOTS / OPTICS -> ${mode}`);
  },

  cycleHudColor() {
    audio.playClick();
    const idx = HUD_COLORS.indexOf(world.avionics.hudColor);
    world.avionics.hudColor = HUD_COLORS[(idx + 1) % HUD_COLORS.length];
  },

  toggleUnits() {
    audio.playClick();
    world.avionics.units = world.avionics.units === 'IMP' ? 'MET' : 'IMP';
  },

  cycleAutopilot() {
    audio.playClick();
    const idx = AP_MODES.indexOf(world.avionics.autopilot);
    world.avionics.autopilot = AP_MODES[(idx + 1) % AP_MODES.length];
    if (world.avionics.autopilot !== 'MANUAL') {
      stickBridge.yieldToAutopilot();
    }
    pushLog(world, 'INFO', `AUTOPILOT -> ${world.avionics.autopilot}`);
  },

  toggleMouseFlight() {
    audio.playClick();
    world.avionics.mouseFlight = !world.avionics.mouseFlight;
    if (world.avionics.mouseFlight) {
      world.avionics.autopilot = 'MANUAL';
    } else {
      mousePitch = 0;
      mouseRoll = 0;
    }
  },

  toggleHudOnly() {
    audio.playClick();
    world.avionics.hudOnlyMode = !world.avionics.hudOnlyMode;
  },

  toggleGear() {
    audio.playClick();
    world.aircraft.gearDown = !world.aircraft.gearDown;
  },

  toggleAirbrake() {
    audio.playClick();
    world.aircraft.airbrake = !world.aircraft.airbrake;
  },

  firePrimary() {
    const fired = fireSelectedWeapon(world);
    if (fired) {
      audio.playMissileLaunch();
    }
  },

  setGunTrigger(held: boolean) {
    gunButtonHeld = held;
  },

  toggleCruiseBoost() {
    if (world.avionics.cruiseLock !== 'BOOST') {
      world.avionics.cruiseLock = 'BOOST';
      world.aircraft.throttle = 1.0;
      audio.playSonicBoom();
      pushLog(world, 'WARN', 'STICKS3 BOOST LOCK -> 100% MAX AFTERBURNER');
      pushRadio(
        world,
        'PROPULSION',
        '恒定高速加力已锁定（100% AB）· 再次双击中心蓝键恢复恒定巡航',
        'INFO',
        3.2
      );
    } else {
      world.avionics.cruiseLock = 'CRUISE';
      world.aircraft.throttle = 0.72;
      audio.playClick();
      pushLog(world, 'INFO', 'STICKS3 CRUISE LOCK -> 72% CONSTANT CRUISE');
      pushRadio(
        world,
        'PROPULSION',
        '已切回恒定巡航速度（72% 推力）· 再次双击开启加力',
        'INFO',
        2.8
      );
    }
  },

  dispenseCM() {
    if (dispenseCountermeasures(world)) {
      audio.playFlarePop();
    }
  },

  triggerEmp() {
    if (triggerEmpPulse(world)) {
      audio.playSonicBoom();
    }
  },

  triggerShieldSurge() {
    if (triggerShieldSurge(world)) {
      audio.playLockChirp();
    }
  },

  triggerOverdrive() {
    if (triggerOverdrive(world)) {
      audio.playMissileLaunch();
    }
  },

  triggerLampTest() {
    audio.playLockChirp();
    world.avionics.lampTestTimer = 2.6;
    pushRadio(world, 'VALKYRIE AI', '座舱全告警自检 BIT TEST 执行中 · 各子系统正常', 'INFO', 3.0);
  },

  cycleTarget() {
    const locked = cycleTarget(world);
    if (locked) {
      audio.playLockChirp();
    } else {
      audio.playClick();
    }
  },

  cycleWaypoint() {
    audio.playClick();
    world.avionics.activeWaypoint =
      (world.avionics.activeWaypoint + 1) % world.waypoints.length;
  },

  setLeftMfdPage(page: LeftMfdPage) {
    audio.playClick();
    world.avionics.leftMfdPage = page;
  },

  stepRadarRange(dir: 1 | -1) {
    audio.playClick();
    const cur = RADAR_RANGES.indexOf(world.avionics.radarRangeNm);
    const next = (cur + dir + RADAR_RANGES.length) % RADAR_RANGES.length;
    world.avionics.radarRangeNm = RADAR_RANGES[next];
  },

  cycleRadarMode() {
    audio.playClick();
    const idx = RADAR_MODES.indexOf(world.avionics.radarMode);
    world.avionics.radarMode = RADAR_MODES[(idx + 1) % RADAR_MODES.length];
  },

  setThrottle(val: number) {
    world.avionics.cruiseLock = 'OFF';
    world.aircraft.throttle = clamp(val, 0, 1);
  },

  toggleAudio() {
    world.avionics.audioEnabled = audio.toggle();
  },

  rearmStores() {
    audio.playLockChirp();
    world.stores = createInitialStores();
    world.aircraft.fuelLbs = world.aircraft.maxFuelLbs;
    world.aircraft.shield = 100;
    world.aircraft.armor = 100;
    world.aircraft.hull = 100;
    world.aircraft.boostEnergy = 100;
    pushRadio(world, 'VALKYRIE AI', '弹药、燃油与能量护盾已全部补给至 100%', 'INFO', 3.4);
  },

  resetMission() {
    const keepAudio = world.avionics.audioEnabled;
    const keepOptics = world.avionics.opticsMode;
    const keepColor = world.avionics.hudColor;
    const keepUnits = world.avionics.units;
    world = createInitialWorld();
    world.avionics.audioEnabled = keepAudio;
    world.avionics.opticsMode = keepOptics;
    world.avionics.hudColor = keepColor;
    world.avionics.units = keepUnits;
    audio.playLockChirp();
  },

  toggleHelp() {
    audio.playClick();
    world.avionics.showHelp = !world.avionics.showHelp;
    if (world.avionics.showHelp) world.avionics.showAxisModal = false;
  },

  toggleAxisModal() {
    audio.playClick();
    world.avionics.showAxisModal = !world.avionics.showAxisModal;
    if (world.avionics.showAxisModal) world.avionics.showHelp = false;
  },

  recenterStick() {
    stickBridge.recenter(true);
    audio.playLockChirp();
    pushRadio(world, 'STICKS3', '已锁零当前陀螺仪零偏并将握姿校平为水平零点', 'INFO', 2.8);
  },

  calibrateStickHardware() {
    audio.playClick();
    fetch('/api/device/cmd', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cmd: 'CALIBRATE' }),
    }).catch(() => {});
    pushRadio(world, 'STICKS3', '已触发硬件 0.6s 静止校准，请保持 StickS3 静止片刻', 'INFO', 3.0);
  },

  getAxisBinding() {
    return stickBridge.getBinding();
  },

  updateAxisBinding(patch) {
    audio.playClick();
    return stickBridge.updateBinding(patch);
  },

  applyAxisPreset(presetId) {
    audio.playLockChirp();
    return stickBridge.applyPreset(presetId);
  },

  exitCockpit() {
    window.location.href = '/cloud';
  },
};

const ui = createCockpitUI(appRoot, actions);

function syncCanvasSize(canvas: HTMLCanvasElement): { w: number; h: number } {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h };
}

// Click-to-lock radar contact on Left 3D Sensor Canvas
ui.leftMfdCanvas.addEventListener('click', (e) => {
  const rect = ui.leftMfdCanvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * ui.leftMfdCanvas.clientWidth;
  const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * ui.leftMfdCanvas.clientHeight;
  let bestId: string | null = null;
  let bestDist = 26;
  for (const hit of lastLeftMfdHits) {
    const d = Math.hypot(hit.x - x, hit.y - y);
    if (d < bestDist) {
      bestDist = d;
      bestId = hit.id;
    }
  }
  if (bestId) {
    world.avionics.lockedTargetId = bestId;
    world.avionics.lockAnim = 0;
    const c = world.contacts.find((t) => t.id === bestId);
    if (c) {
      audio.playLockChirp();
      pushLog(world, 'INFO', `SENSOR LOCK -> ${c.callsign} (${c.model})`);
    }
  }
});

// Direct Windshield Drag-to-Fly & Mouse-Follow Steering
ui.mainCanvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  canvasDragging = true;
  dragOriginX = e.clientX;
  dragOriginY = e.clientY;
  ui.mainCanvas.setPointerCapture(e.pointerId);
});

ui.mainCanvas.addEventListener('pointermove', (e) => {
  if (canvasDragging) {
    const dx = (e.clientX - dragOriginX) / 140;
    const dy = (e.clientY - dragOriginY) / 140;
    mouseRoll = clamp(dx, -1, 1);
    mousePitch = clamp(dy, -1, 1);
  } else if (world.avionics.mouseFlight) {
    const rect = ui.mainCanvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    mouseRoll = Math.abs(nx) < 0.06 ? 0 : clamp(nx * 1.15, -1, 1);
    mousePitch = Math.abs(ny) < 0.06 ? 0 : clamp(ny * 1.15, -1, 1);
  }
});

ui.mainCanvas.addEventListener('pointerup', () => {
  if (canvasDragging) {
    canvasDragging = false;
    if (!world.avionics.mouseFlight) {
      mousePitch = 0;
      mouseRoll = 0;
    }
  }
});

window.addEventListener(
  'wheel',
  (e) => {
    if (world.avionics.showHelp || world.avionics.showAxisModal) return;
    world.avionics.cruiseLock = 'OFF';
    const delta = e.deltaY < 0 ? 0.045 : -0.045;
    world.aircraft.throttle = clamp(world.aircraft.throttle + delta, 0, 1);
  },
  { passive: true }
);

window.addEventListener('keydown', (e) => {
  const code = e.code;

  if (
    code === 'Space' ||
    code === 'Tab' ||
    code === 'ArrowUp' ||
    code === 'ArrowDown' ||
    code === 'ArrowLeft' ||
    code === 'ArrowRight'
  ) {
    e.preventDefault();
  }

  if (!e.repeat) {
    if (code === 'Space') {
      actions.firePrimary();
    } else if (code === 'Tab') {
      actions.cycleTarget();
    } else if (code === 'Digit1') {
      actions.selectWeapon('GUN');
    } else if (code === 'Digit2') {
      actions.selectWeapon('AIM-9X');
    } else if (code === 'Digit3') {
      actions.selectWeapon('AIM-120D');
    } else if (code === 'Digit4') {
      actions.selectWeapon('GBU-38');
    } else if (code === 'KeyX') {
      actions.dispenseCM();
    } else if (code === 'KeyF') {
      actions.triggerEmp();
    } else if (code === 'KeyR') {
      actions.triggerShieldSurge();
    } else if (code === 'KeyT') {
      actions.triggerOverdrive();
    } else if (code === 'KeyB') {
      actions.toggleAirbrake();
    } else if (code === 'KeyG') {
      actions.toggleGear();
    } else if (code === 'KeyP') {
      actions.cycleAutopilot();
    } else if (code === 'KeyM') {
      actions.toggleMouseFlight();
    } else if (code === 'KeyH') {
      actions.toggleHudOnly();
    } else if (code === 'KeyK' || code === 'KeyC') {
      actions.cycleHudColor();
    } else if (code === 'KeyU') {
      actions.toggleUnits();
    } else if (code === 'KeyV') {
      const idx = OPTICS_ORDER.indexOf(world.avionics.opticsMode);
      actions.setOptics(OPTICS_ORDER[(idx + 1) % OPTICS_ORDER.length]);
    } else if (code === 'KeyI') {
      actions.toggleAxisModal();
    } else if (code === 'KeyL') {
      actions.recenterStick();
    } else if (code === 'Backspace') {
      actions.toggleMasterArm();
    } else if (code === 'Slash' || e.key === '?') {
      actions.toggleHelp();
    } else if (code === 'Escape') {
      if (world.avionics.showAxisModal) {
        actions.toggleAxisModal();
      } else if (world.avionics.showHelp) {
        actions.toggleHelp();
      }
    }
  }

  keys.add(code);
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

window.addEventListener('blur', () => {
  keys.clear();
  gunButtonHeld = false;
  canvasDragging = false;
});

function gatherControlInput(): ControlInput {
  let pitch = 0;
  let roll = 0;
  let yaw = 0;
  let throttleDelta = 0;

  if (keys.has('KeyS') || keys.has('ArrowDown')) pitch += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) pitch -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) roll += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) roll -= 1;
  if (keys.has('KeyE')) yaw += 1;
  if (keys.has('KeyQ')) yaw -= 1;

  if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal')) throttleDelta += 1;
  if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus')) throttleDelta -= 1;

  if (pitch === 0 && roll === 0 && (canvasDragging || world.avionics.mouseFlight)) {
    pitch = mousePitch;
    roll = mouseRoll;
  }

  // Blend StickS3 6DoF IMU input when keyboard/mouse are idle
  const stick = stickBridge.sampleFlightInput(world.aircraft.pitch, world.aircraft.roll);
  if (pitch === 0 && roll === 0 && yaw === 0 && stick.active) {
    pitch = stick.pitch;
    roll = stick.roll;
    yaw = stick.yaw;
    if (stick.overrideAutopilot && world.avionics.autopilot !== 'MANUAL') {
      world.avionics.autopilot = 'MANUAL';
    }
  }

  return {
    pitch: clamp(pitch, -1, 1),
    roll: clamp(roll, -1, 1),
    yaw: clamp(yaw, -1, 1),
    throttleDelta,
    firing: gunButtonHeld || keys.has('Space') || performance.now() < stickGunPulseUntil,
  };
}

const glWorld = new GLWorldRenderer(ui.glCanvas);
const mainCtx = ui.mainCanvas.getContext('2d')!;
const leftMfdCtx = ui.leftMfdCanvas.getContext('2d')!;
let prevTime = performance.now();

function frame(now: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
  prevTime = now;

  const input = gatherControlInput();
  const flightEv = stepFlightSim(world, input, dt);
  const combatEv = stepCombatSim(world, input.firing, dt);

  if (flightEv.crossedMach1) {
    audio.playSonicBoom();
    pushLog(world, 'INFO', 'MACH 1.00 EXCEEDED · SUPERSONIC CRUISE');
  }
  if (flightEv.enteredTunnelName) {
    audio.playLockChirp();
    pushLog(world, 'INFO', `PASSAGE ENTERED -> ${flightEv.enteredTunnelName}`);
    pushRadio(
      world,
      'TERRAIN NAV',
      `穿行中：${flightEv.enteredTunnelName} · 洞内防撞 LIDAR 导引已接管`,
      'INFO',
      3.4
    );
  }
  if (flightEv.terrainCrashRecovered) {
    pushLog(world, 'ALERT', 'AUTO-GCAS RECOVERY · PULLING CLEAR');
  }
  if (combatEv.gunFired) audio.playGunPulse();
  if (combatEv.splashCallsign) audio.playSplashConfirm();
  audio.update(world, dt);

  // Render Full-Height 1st-Person Star Citizen Windshield + Hardware Z-Buffered WebGL2 World
  const mainSize = syncCanvasSize(ui.mainCanvas);
  const proj = getCameraProjection(mainSize.w, mainSize.h, world.avionics.hudOnlyMode);
  const shakeX = world.avionics.gunVibration > 0 ? (Math.random() - 0.5) * world.avionics.gunVibration * 3.5 : 0;
  const shakeY = world.avionics.gunVibration > 0 ? (Math.random() - 0.5) * world.avionics.gunVibration * 3.5 : 0;
  if (glWorld.available) {
    glWorld.render(world, proj, shakeX, shakeY);
  }
  renderCanopyWorld(mainCtx, world, proj, glWorld.available, shakeX, shakeY);
  renderHud(mainCtx, world, proj);

  // Render Left 3D-Tilted Translucent Holographic Sensor
  if (!world.avionics.hudOnlyMode) {
    const lSize = syncCanvasSize(ui.leftMfdCanvas);
    lastLeftMfdHits = renderLeftMfd(leftMfdCtx, world, lSize.w, lSize.h);
  }

  ui.update(world, stickBridge.telemetry);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
