import type {
  AircraftState,
  Basis3,
  ControlInput,
  EngineState,
  Vec3,
  WorldState,
} from '../types';
import {
  getAlpineTerrainHeight,
  getCanyonCenterX,
  MOUNTAIN_TUNNELS,
  queryTunnelAt,
  sampleTunnel,
} from './terrainFeatures';

export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;
export const MPS_TO_KTS = 1.943844;
export const MPS_TO_KMH = 3.6;
export const M_TO_FT = 3.28084;
export const M_TO_NM = 0.000539957;
export const NM_TO_M = 1852;
export const GRAVITY = 9.80665;

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function wrapAngle(a: number): number {
  let r = a % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r;
}

export function angleDiff(target: number, current: number): number {
  let d = (target - current + Math.PI) % (Math.PI * 2);
  if (d < 0) d += Math.PI * 2;
  return d - Math.PI;
}

/**
 * Deterministic ridged alpine mountain range & winding canyon heightfield (meters MSL).
 * Delegates to terrainFeatures.ts so peaks (2800m–4300m), steep canyon walls,
 * and cavern mountain massifs stay 100% unified across rendering, physics, and GPWS.
 */
export function getTerrainHeight(x: number, z: number): number {
  return getAlpineTerrainHeight(x, z);
}

/**
 * Compute orthonormal aircraft basis (right, up, forward)
 * World: +X East, +Y Up, +Z North.
 * heading=0 -> +Z (North), heading=PI/2 -> +X (East).
 * roll>0 -> right wing down.
 */
export function computeBasis(heading: number, pitch: number, roll: number): Basis3 {
  const sh = Math.sin(heading);
  const ch = Math.cos(heading);
  const sp = Math.sin(pitch);
  const cp = Math.cos(pitch);
  const sr = Math.sin(roll);
  const cr = Math.cos(roll);

  const forward: Vec3 = {
    x: sh * cp,
    y: sp,
    z: ch * cp,
  };

  // Level-wings horizontal right vector
  const right0: Vec3 = {
    x: ch,
    y: 0,
    z: -sh,
  };

  // Level-wings up vector: forward x right0
  const up0: Vec3 = {
    x: -sh * sp,
    y: cp,
    z: -ch * sp,
  };

  // Apply bank/roll around forward axis (right wing down = +roll)
  const right: Vec3 = {
    x: right0.x * cr - up0.x * sr,
    y: right0.y * cr - up0.y * sr,
    z: right0.z * cr - up0.z * sr,
  };

  const up: Vec3 = {
    x: up0.x * cr + right0.x * sr,
    y: up0.y * cr + right0.y * sr,
    z: up0.z * cr + right0.z * sr,
  };

  return { right, up, forward };
}

export function worldToCam(point: Vec3, aircraft: AircraftState): Vec3 {
  const dx = point.x - aircraft.pos.x;
  const dy = point.y - aircraft.pos.y;
  const dz = point.z - aircraft.pos.z;
  const { right, up, forward } = aircraft.basis;
  return {
    x: dx * right.x + dy * right.y + dz * right.z,
    y: dx * up.x + dy * up.y + dz * up.z,
    z: dx * forward.x + dy * forward.y + dz * forward.z,
  };
}

/** ISA Speed of sound (m/s) & air density ratio sigma */
export function getAtmosphere(altMeters: number): { speedOfSound: number; sigma: number } {
  const h = clamp(altMeters, 0, 20000);
  const tempK = h < 11000 ? 288.15 - 0.0065 * h : 216.65;
  const speedOfSound = Math.sqrt(1.4 * 287.05 * tempK);
  const sigma = Math.exp(-h / 8500);
  return { speedOfSound, sigma };
}

export function createInitialEngine(rpm = 82): EngineState {
  return {
    rpm,
    egt: 690,
    nozzle: 44,
    fuelFlow: 6200,
    afterburner: false,
    abStage: 0,
  };
}

export function createInitialAircraft(): AircraftState {
  // Spawn right inside the dramatic alpine canyon aligned toward Dragon Arch & Valkyrie Cavern!
  const startZ = -4800;
  const startX = getCanyonCenterX(startZ);
  const aimZ = -2100;
  const aimX = getCanyonCenterX(aimZ);
  const heading = Math.atan2(aimX - startX, aimZ - startZ);
  const pitch = 0.0;
  const roll = 0.0;
  const speed = 245; // ~475 kts TAS
  const basis = computeBasis(heading, pitch, roll);
  const pos: Vec3 = { x: startX, y: 540, z: startZ };
  const agl = Math.max(0, pos.y - getTerrainHeight(pos.x, pos.z));
  const atm = getAtmosphere(pos.y);

  return {
    pos,
    vel: {
      x: basis.forward.x * speed,
      y: basis.forward.y * speed,
      z: basis.forward.z * speed,
    },
    heading,
    pitch,
    roll,
    speed,
    ias: speed * Math.sqrt(atm.sigma),
    mach: speed / atm.speedOfSound,
    aoa: 2.4,
    beta: 0,
    gLoad: 1.0,
    maxG: 1.4,
    vsi: basis.forward.y * speed,
    agl,
    throttle: 0.74,
    boostEnergy: 100,
    afterburner: false,
    gearDown: false,
    airbrake: false,
    flaps: 0,
    fuelLbs: 15800,
    maxFuelLbs: 18400,
    fuelInternalFwd: 0.89,
    fuelInternalAft: 0.86,
    fuelWings: 0.81,
    shield: 100,
    shieldRegenDelay: 0,
    armor: 100,
    hull: 100,
    weaponHeat: 14,
    capacitor: 96,
    engines: [createInitialEngine(84), createInitialEngine(83.6)],
    stickPitch: 0,
    stickRoll: 0,
    stickYaw: 0,
    stall: false,
    overG: false,
    pullUp: false,
    bingoFuel: false,
    sonicFlash: 0,
    gHistory: new Array(72).fill(1.0),
    basis,
    canardDefl: 0,
    elevonL: 0,
    elevonR: 0,
    rudderDefl: 0,
    rollRateDeg: 0,
    rollAccelDeg: 0,
    turnRateDeg: 0,
    turnAccelDeg: 0,
    pitchRateDeg: 0,
    longAccel: 0,
    latAccel: 0,
    inCavern: false,
    activeTunnelName: null,
  };
}

export function formatSpeed(mps: number, units: 'IMP' | 'MET'): string {
  const val = units === 'IMP' ? mps * MPS_TO_KTS : mps * MPS_TO_KMH;
  return Math.round(val).toString().padStart(3, '0');
}

export function formatAlt(meters: number, units: 'IMP' | 'MET'): string {
  const val = units === 'IMP' ? meters * M_TO_FT : meters;
  return Math.max(0, Math.round(val)).toString();
}

export function formatDist(meters: number, units: 'IMP' | 'MET'): string {
  if (units === 'IMP') {
    const nm = meters * M_TO_NM;
    return nm >= 10 ? nm.toFixed(1) : nm.toFixed(1);
  }
  const km = meters / 1000;
  return km.toFixed(1);
}

/**
 * Step fighter fly-by-wire physics, engines, fuel, autopilot, and envelope alerts.
 */
export function stepFlightSim(
  world: WorldState,
  input: ControlInput,
  dt: number
): { crossedMach1: boolean; terrainCrashRecovered: boolean; enteredTunnelName: string | null } {
  const ac = world.aircraft;
  const av = world.avionics;
  const prevMach = ac.mach;
  const prevTunnelName = ac.activeTunnelName;
  let terrainCrashRecovered = false;

  // Throttle update (and double-click constant-speed cruise/boost lock)
  if (Math.abs(input.throttleDelta) > 0.001) {
    av.cruiseLock = 'OFF';
    ac.throttle = clamp(ac.throttle + input.throttleDelta * dt * 0.65, 0, 1);
  } else if (av.cruiseLock === 'BOOST') {
    ac.throttle = 1.0;
  } else if (av.cruiseLock === 'CRUISE') {
    ac.throttle = 0.72;
  }

  // Determine effective pitch / roll / yaw stick inputs (Manual vs Autopilot)
  let cmdPitch = input.pitch;
  let cmdRoll = input.roll;
  let cmdYaw = input.yaw;

  const manualActive =
    Math.abs(input.pitch) > 0.04 ||
    Math.abs(input.roll) > 0.04 ||
    Math.abs(input.yaw) > 0.04;

  if (manualActive && av.autopilot !== 'MANUAL') {
    av.autopilot = 'MANUAL';
  }

  if (av.autopilot === 'PATROL') {
    // Cinematic alpine canyon & fly-through cave run!
    // Threads straight through Dragon Arch -> Valkyrie Cavern -> Rift Arch -> Frost Spine Tunnel,
    // then loops gracefully among the towering mountain peaks and re-enters from South Gate.
    const inCanyonCorridor =
      ac.pos.z > -7500 &&
      ac.pos.z < 12600 &&
      Math.abs(ac.pos.x - getCanyonCenterX(ac.pos.z)) < 2600 &&
      Math.cos(ac.heading) > -0.15;

    let targetPos: Vec3;
    let lockTunnelAlt = false;

    if (inCanyonCorridor) {
      // Check if approaching or inside one of the canyon arches/caverns
      const lookZ = ac.pos.z + 1050;
      const proxNow = queryTunnelAt(ac.pos);
      if (proxNow && proxNow.insideLength && proxNow.normR < 1.35) {
        const ahead = sampleTunnel(proxNow.tunnel, clamp(proxNow.t + 0.16, 0, 1));
        targetPos = ahead.center;
        lockTunnelAlt = true;
      } else {
        // Aim straight for the next canyon tunnel/arch mouth ahead!
        const nextCanyonTnl = MOUNTAIN_TUNNELS.find(
          (t) =>
            Math.abs(t.start.x - getCanyonCenterX(t.start.z)) < 900 &&
            t.start.z > ac.pos.z - 200 &&
            t.start.z < ac.pos.z + 3200
        );
        if (nextCanyonTnl) {
          targetPos = nextCanyonTnl.start;
          lockTunnelAlt = true;
        } else {
          targetPos = {
            x: getCanyonCenterX(lookZ),
            y: 530 + Math.sin(lookZ * 0.0004) * 55,
            z: lookZ,
          };
          lockTunnelAlt = true;
        }
      }
    } else {
      // Scenic alpine ridge patrol loop returning smoothly toward South Canyon Gate (-6400)
      const southGate = MOUNTAIN_TUNNELS[MOUNTAIN_TUNNELS.length - 1];
      targetPos =
        ac.pos.z > 12000
          ? { x: 4200, y: 2450, z: 3200 }
          : ac.pos.x > 1600 && ac.pos.z > -4000
          ? { x: getCanyonCenterX(-7400), y: 1200, z: -7400 }
          : { x: southGate.start.x, y: southGate.start.y + 40, z: southGate.start.z };
    }

    const dx = targetPos.x - ac.pos.x;
    const dz = targetPos.z - ac.pos.z;
    const desiredHdg = Math.atan2(dx, dz);
    const hdgErr = angleDiff(desiredHdg, ac.heading);

    // Smooth responsive canyon bank (up to 38 deg)
    const desiredRoll = clamp(hdgErr * 1.35, -0.66, 0.66);
    const rollErr = desiredRoll - ac.roll;
    cmdRoll = clamp(rollErr * 1.75, -0.78, 0.78);
    cmdYaw = clamp(hdgErr * 0.65, -0.45, 0.45);

    const groundAhead = getTerrainHeight(
      ac.pos.x + ac.basis.forward.x * 1100,
      ac.pos.z + ac.basis.forward.z * 1100
    );
    const desiredAlt = lockTunnelAlt
      ? targetPos.y
      : Math.max(groundAhead + 380, clamp(targetPos.y, 1200, 3200));
    const altErr = desiredAlt - ac.pos.y;
    const desiredPitch = clamp(altErr * 0.00065, -0.22, 0.24);
    const pitchErr = desiredPitch - ac.pitch;
    cmdPitch = clamp(pitchErr * 1.6, -0.42, 0.42);

    // Auto-cruise speed around Mach 0.78 in canyon/caverns (unless pilot locked constant boost/cruise speed)
    if (av.cruiseLock === 'OFF') {
      const targetThrottle = ac.speed < 225 ? 0.78 : ac.speed > 275 ? 0.58 : 0.68;
      ac.throttle = lerp(ac.throttle, targetThrottle, dt * 0.6);
    }
  } else if (av.autopilot === 'ALT_HOLD') {
    // Wing-leveler and altitude hold
    cmdRoll = clamp(-ac.roll * 1.8, -0.6, 0.6);
    cmdPitch = clamp(-ac.pitch * 2.2, -0.5, 0.5);
  }

  // Smooth FBW stick damping
  ac.stickPitch = lerp(ac.stickPitch, cmdPitch, clamp(dt * 9.5, 0, 1));
  ac.stickRoll = lerp(ac.stickRoll, cmdRoll, clamp(dt * 11.0, 0, 1));
  ac.stickYaw = lerp(ac.stickYaw, cmdYaw, clamp(dt * 8.0, 0, 1));

  // Aerodynamics & 5th-Gen G-Command FBW Flight Envelope (speed-aware G limiter!)
  const atm = getAtmosphere(ac.pos.y);
  const iasRatio = clamp((ac.ias - 60) / 140, 0.35, 1.35);
  const safeSpeed = Math.max(ac.speed, 65);

  // Roll & speed-limited Pitch rates (true F-22 / J-20 style FBW G-command law:
  // normal stick pulls 2-5G at any airspeed; only hard full-stick pull reaches ~8.6G!)
  const maxRollRate = 2.45 * clamp(iasRatio, 0.45, 1.1); // ~140 deg/s
  const aeroPitchCap = 0.86 * clamp(iasRatio, 0.42, 1.12);
  const maxPosPitchRate = Math.min(aeroPitchCap, (7.75 * GRAVITY) / safeSpeed);
  const maxNegPitchRate = Math.min(aeroPitchCap * 0.72, (3.15 * GRAVITY) / safeSpeed);

  // Roll update
  const rollRate = ac.stickRoll * maxRollRate;
  ac.roll += rollRate * dt;
  // Normalize roll to [-PI, PI]
  if (ac.roll > Math.PI) ac.roll -= Math.PI * 2;
  if (ac.roll < -Math.PI) ac.roll += Math.PI * 2;

  // Body pitch pulls toward aircraft local UP vector (asymmetric +G / -G FBW limit)
  const bodyPitchRate =
    ac.stickPitch >= 0
      ? ac.stickPitch * maxPosPitchRate
      : ac.stickPitch * maxNegPitchRate;
  const cosR = Math.cos(ac.roll);
  const sinR = Math.sin(ac.roll);

  // World pitch rate from body pitch + slight gravity nose drop at low speed
  const stallNoseDrop = ac.ias < 82 ? -0.25 * (1 - ac.ias / 82) : 0;
  const dPitch = bodyPitchRate * cosR + stallNoseDrop;
  ac.pitch = clamp(ac.pitch + dPitch * dt, -1.42, 1.42);

  // Coordinated bank turn + body pull turn + rudder yaw
  const bankTurnRate = (GRAVITY * Math.tan(clamp(ac.roll, -1.28, 1.28))) / safeSpeed;
  const pullTurnRate = (bodyPitchRate * sinR) / Math.max(0.28, Math.cos(ac.pitch));
  const yawTurnRate = ac.stickYaw * 0.45;
  const totalTurnRate = bankTurnRate * 0.72 + pullTurnRate + yawTurnRate;
  ac.heading = wrapAngle(ac.heading + totalTurnRate * dt);

  // Real-time rotational & lateral turn velocities + smoothed angular accelerations
  const nextRollRateDeg = rollRate * RAD;
  const nextTurnRateDeg = totalTurnRate * RAD;
  const nextPitchRateDeg = dPitch * RAD;
  const invDt = 1 / Math.max(dt, 0.004);
  ac.rollAccelDeg = lerp(
    ac.rollAccelDeg,
    clamp((nextRollRateDeg - ac.rollRateDeg) * invDt, -999, 999),
    clamp(dt * 8.5, 0, 1)
  );
  ac.turnAccelDeg = lerp(
    ac.turnAccelDeg,
    clamp((nextTurnRateDeg - ac.turnRateDeg) * invDt, -300, 300),
    clamp(dt * 8.5, 0, 1)
  );
  ac.rollRateDeg = nextRollRateDeg;
  ac.turnRateDeg = nextTurnRateDeg;
  ac.pitchRateDeg = nextPitchRateDeg;

  // Twin F119 / WS-15 Engines, Boost Capacitor & Overdrive Thrust
  const fuelEmpty = ac.fuelLbs <= 10;
  const overdriveOn = av.abilities.overdriveActive > 0;
  const effectiveThrottle = fuelEmpty ? 0 : ac.throttle;
  const wantsAb = (effectiveThrottle > 0.84 || overdriveOn) && !fuelEmpty;
  ac.afterburner = wantsAb && (ac.boostEnergy > 2 || overdriveOn);
  const abStage = ac.afterburner
    ? overdriveOn
      ? 1.0
      : clamp((effectiveThrottle - 0.84) / 0.16, 0.25, 1)
    : 0;

  // Star Citizen / Everspace 2 Boost Energy drain & recharge
  // When StickS3 double-click Constant Boost Lock is active, hold sustained supersonic thrust cleanly
  if (av.cruiseLock === 'BOOST') {
    ac.boostEnergy = clamp(Math.max(ac.boostEnergy, 34) + dt * 4, 34, 100);
  } else if (ac.afterburner && !overdriveOn) {
    ac.boostEnergy = clamp(ac.boostEnergy - dt * (11 + abStage * 12), 0, 100);
  } else {
    ac.boostEnergy = clamp(ac.boostEnergy + dt * (overdriveOn ? 18 : 14), 0, 100);
  }

  // Regenerating Energy Shield & Weapon Thermal Cooling
  if (ac.shieldRegenDelay > 0) {
    ac.shieldRegenDelay = Math.max(0, ac.shieldRegenDelay - dt);
  } else if (ac.shield < 100) {
    ac.shield = clamp(ac.shield + dt * 7.5, 0, 100);
  }
  ac.weaponHeat = clamp(ac.weaponHeat - dt * 22, 8, 100);
  ac.capacitor = clamp(
    ac.capacitor + dt * (ac.afterburner ? -4 : 11),
    15,
    100
  );

  for (let i = 0; i < 2; i++) {
    const eng = ac.engines[i];
    const jitter = i === 0 ? 0.25 : -0.3;
    const targetRpm = fuelEmpty
      ? 12
      : 58 + effectiveThrottle * 42 + abStage * 4.5 + jitter;
    const targetEgt = fuelEmpty
      ? 240
      : 480 + effectiveThrottle * 360 + abStage * 245 + jitter * 14;
    const targetNoz = ac.afterburner ? 65 + abStage * 35 : 22 + (1 - effectiveThrottle) * 38;
    const targetFf = fuelEmpty
      ? 0
      : 1450 + Math.pow(effectiveThrottle, 1.7) * 9800 + abStage * 26500;

    const spoolRate = targetRpm > eng.rpm ? 2.4 : 1.7;
    eng.rpm = lerp(eng.rpm, targetRpm, clamp(dt * spoolRate, 0, 1));
    eng.egt = lerp(eng.egt, targetEgt, clamp(dt * 1.9, 0, 1));
    eng.nozzle = lerp(eng.nozzle, targetNoz, clamp(dt * 3.8, 0, 1));
    eng.fuelFlow = lerp(eng.fuelFlow, targetFf, clamp(dt * 2.5, 0, 1));
    eng.afterburner = ac.afterburner;
    eng.abStage = abStage;
  }

  // Fuel consumption (lbs/hr -> lbs/s, scaled slightly for game feel while staying realistic)
  const totalFfLbsPerSec = (ac.engines[0].fuelFlow + ac.engines[1].fuelFlow) / 3600;
  ac.fuelLbs = Math.max(0, ac.fuelLbs - totalFfLbsPerSec * dt * 2.8);
  const fuelRatio = ac.fuelLbs / ac.maxFuelLbs;
  ac.fuelWings = clamp((fuelRatio - 0.55) / 0.45, 0, 1);
  ac.fuelInternalAft = clamp((fuelRatio - 0.12) / 0.72, 0, 1);
  ac.fuelInternalFwd = clamp(fuelRatio / 0.65, 0, 1);

  // Longitudinal Acceleration (Thrust - Drag - Gravity)
  const milThrust = 17.5 * (0.45 + 0.55 * atm.sigma); // m/s^2 max dry thrust/weight
  const abThrust = 12.8 * (0.42 + 0.58 * atm.sigma);
  const thrustAccel = effectiveThrottle * milThrust + abStage * abThrust;

  // Parasitic + transonic wave drag + induced G drag + gear/airbrake drag
  const baseCd = 0.000038;
  const machDrag = Math.exp(-Math.pow((ac.mach - 1.02) / 0.14, 2)) * 2.4;
  const brakeDrag = (ac.airbrake ? 8.5 : 0) + (ac.gearDown ? 5.2 : 0);
  const inducedDrag = Math.pow(Math.max(0, Math.abs(ac.gLoad) - 1), 1.5) * 1.45;
  const dragAccel =
    baseCd * ac.speed * ac.speed * (0.4 + 0.6 * atm.sigma) +
    machDrag +
    brakeDrag +
    inducedDrag;

  const gravityAccel = -GRAVITY * Math.sin(ac.pitch);
  const accel = thrustAccel - dragAccel + gravityAccel;
  ac.longAccel = lerp(ac.longAccel, accel, clamp(dt * 9.0, 0, 1));
  ac.latAccel = lerp(ac.latAccel, totalTurnRate * ac.speed, clamp(dt * 9.0, 0, 1));

  ac.speed = clamp(ac.speed + accel * dt, 62, 740); // ~120 kts to ~Mach 2.25
  ac.ias = ac.speed * Math.sqrt(atm.sigma);
  ac.mach = ac.speed / atm.speedOfSound;

  // Compute orientation basis & velocity
  ac.basis = computeBasis(ac.heading, ac.pitch, ac.roll);

  // Angle of Attack (AoA) & G-Load
  const targetG =
    cosR * Math.cos(ac.pitch) +
    (bodyPitchRate * ac.speed) / GRAVITY +
    (Math.abs(sinR) * Math.abs(bankTurnRate) * ac.speed) / GRAVITY * 0.42;
  ac.gLoad = lerp(ac.gLoad, clamp(targetG, -3.2, 9.6), clamp(dt * 7.5, 0, 1));
  if (ac.gLoad > ac.maxG) ac.maxG = ac.gLoad;

  const targetAoa = clamp(
    2.2 + (ac.gLoad - 1) * 2.15 + (ac.ias < 120 ? (120 - ac.ias) * 0.19 : 0) + (ac.gearDown ? 1.8 : 0),
    -4.5,
    28.0
  );
  ac.aoa = lerp(ac.aoa, targetAoa, clamp(dt * 6.5, 0, 1));
  ac.beta = lerp(ac.beta, -ac.stickYaw * 6.5, clamp(dt * 6, 0, 1));

  // Velocity vector slightly trails nose by AoA & sideslip (so HUD FPM visibly lags nose in high-G pull!)
  const aoaRad = clamp(ac.aoa * 0.65, -4, 16) * DEG;
  const betaRad = ac.beta * 0.5 * DEG;
  const vx =
    ac.basis.forward.x * Math.cos(aoaRad) -
    ac.basis.up.x * Math.sin(aoaRad) +
    ac.basis.right.x * Math.sin(betaRad);
  const vy =
    ac.basis.forward.y * Math.cos(aoaRad) -
    ac.basis.up.y * Math.sin(aoaRad) +
    ac.basis.right.y * Math.sin(betaRad);
  const vz =
    ac.basis.forward.z * Math.cos(aoaRad) -
    ac.basis.up.z * Math.sin(aoaRad) +
    ac.basis.right.z * Math.sin(betaRad);
  const vLen = Math.hypot(vx, vy, vz) || 1;
  ac.vel.x = (vx / vLen) * ac.speed;
  ac.vel.y = (vy / vLen) * ac.speed;
  ac.vel.z = (vz / vLen) * ac.speed;

  // Integrate world position
  ac.pos.x += ac.vel.x * dt;
  ac.pos.y += ac.vel.y * dt;
  ac.pos.z += ac.vel.z * dt;

  // Soft ceiling at 17,500 m (~57,000 ft)
  if (ac.pos.y > 17500) {
    ac.pos.y = 17500;
    if (ac.pitch > 0) ac.pitch = lerp(ac.pitch, 0, dt * 3);
  }

  // Terrain & Mountain Cavern Fly-Through Collision Protection
  const tunnelProx = queryTunnelAt(ac.pos);
  const insideCavePassage = Boolean(
    tunnelProx && (tunnelProx.insideBore || tunnelProx.nearPortal)
  );
  ac.inCavern = Boolean(
    tunnelProx && tunnelProx.tunnel.kind === 'CAVERN' && tunnelProx.insideLength && tunnelProx.normR <= 1.2
  );
  ac.activeTunnelName =
    tunnelProx && tunnelProx.insideLength && tunnelProx.normR <= 1.25
      ? tunnelProx.tunnel.name
      : null;

  const groundH = getTerrainHeight(ac.pos.x, ac.pos.z);
  ac.vsi = ac.vel.y;

  if (insideCavePassage && tunnelProx) {
    // Flying inside or straight through a mountain cave / stone arch!
    const caveFloor = tunnelProx.floorY;
    const caveCeil = tunnelProx.ceilingY;
    ac.agl = Math.max(0, ac.pos.y - caveFloor);

    // Gentle cushion from cavern floor, ceiling & side rock walls so high-speed cave runs stay exhilarating
    if (ac.pos.y < caveFloor + 26) {
      ac.pos.y = caveFloor + 26;
      ac.pitch = Math.max(ac.pitch, 0.08);
    } else if (tunnelProx.insideLength && ac.pos.y > caveCeil - 26) {
      ac.pos.y = caveCeil - 26;
      ac.pitch = Math.min(ac.pitch, -0.06);
    }
    if (tunnelProx.insideLength && Math.abs(tunnelProx.dx) > tunnelProx.tunnel.radiusX * 0.86) {
      const s = sampleTunnel(tunnelProx.tunnel, clamp(tunnelProx.t, 0, 1));
      const maxLat = s.rx * 0.84;
      const pull = tunnelProx.dx > 0 ? maxLat - tunnelProx.dx : -maxLat - tunnelProx.dx;
      ac.pos.x += s.right.x * pull;
      ac.pos.z += s.right.z * pull;
      ac.roll = lerp(ac.roll, 0, 0.25);
    }
  } else {
    ac.agl = Math.max(0, ac.pos.y - groundH);
    if (ac.pos.y < groundH + 28) {
      ac.pos.y = groundH + 28;
      ac.pitch = Math.max(ac.pitch, 0.26);
      ac.roll = lerp(ac.roll, 0, 0.5);
      ac.agl = 28;
      terrainCrashRecovered = true;
    }
  }

  // Control surfaces deflection (for Right MFD SYS live airframe diagram)
  ac.canardDefl = clamp(ac.stickPitch * 0.9 + (ac.aoa - 4) * 0.03, -1, 1);
  ac.elevonL = clamp(-ac.stickPitch * 0.75 + ac.stickRoll * 0.75, -1, 1);
  ac.elevonR = clamp(-ac.stickPitch * 0.75 - ac.stickRoll * 0.75, -1, 1);
  ac.rudderDefl = clamp(ac.stickYaw * 0.9, -1, 1);
  ac.flaps = lerp(ac.flaps, ac.gearDown ? 1 : clamp((145 - ac.ias) / 70, 0, 0.5), dt * 2.5);

  // Envelope warnings (suppress false GPWS PULL UP while lined up inside/entering a cave mouth!)
  ac.stall = ac.aoa > 17.5 || ac.ias < 78;
  ac.overG = ac.gLoad > 8.2 || ac.gLoad < -2.6;
  const lookAheadPos: Vec3 = {
    x: ac.pos.x + ac.vel.x * 2.6,
    y: ac.pos.y + ac.vel.y * 2.6,
    z: ac.pos.z + ac.vel.z * 2.6,
  };
  const lookAheadTunnel = queryTunnelAt(lookAheadPos);
  const aimingIntoCave = Boolean(
    insideCavePassage ||
      (lookAheadTunnel && (lookAheadTunnel.insideBore || lookAheadTunnel.nearPortal))
  );
  const lookAheadH = getTerrainHeight(lookAheadPos.x, lookAheadPos.z);
  ac.pullUp =
    !ac.gearDown &&
    !aimingIntoCave &&
    (ac.agl < 130 || lookAheadPos.y < lookAheadH + 75);
  ac.bingoFuel = ac.fuelLbs < 3800;

  // Mach 1 sonic boom flash
  const crossedMach1 = prevMach < 1.0 && ac.mach >= 1.0;
  if (crossedMach1) {
    ac.sonicFlash = 1.0;
  } else {
    ac.sonicFlash = Math.max(0, ac.sonicFlash - dt * 1.8);
  }

  // Record G history ~12 times/sec
  if (Math.floor(av.missionTime * 12) !== Math.floor((av.missionTime + dt) * 12)) {
    ac.gHistory.push(ac.gLoad);
    if (ac.gHistory.length > 72) ac.gHistory.shift();
  }

  const enteredTunnelName =
    ac.activeTunnelName && ac.activeTunnelName !== prevTunnelName ? ac.activeTunnelName : null;

  return { crossedMach1, terrainCrashRecovered, enteredTunnelName };
}
