import type {
  AvionicsState,
  Contact,
  DatalinkEvent,
  RadioMessage,
  StoresState,
  Vec3,
  Waypoint,
  WeaponType,
  WorldState,
} from '../types';
import {
  angleDiff,
  clamp,
  createInitialAircraft,
  DEG,
  getTerrainHeight,
  M_TO_NM,
  NM_TO_M,
  worldToCam,
  wrapAngle,
} from './flightSim';
import { MOUNTAIN_TUNNELS } from './terrainFeatures';

export interface CombatEvents {
  missileLaunched?: WeaponType;
  gunFired?: boolean;
  splashCallsign?: string;
  flarePopped?: boolean;
  enemyMissileLaunch?: boolean;
  lockAcquired?: string;
  playerHit?: boolean;
}

export function createInitialStores(): StoresState {
  return {
    gunRounds: 510,
    maxGunRounds: 510,
    aim9x: 4,
    maxAim9x: 4,
    aim120d: 6,
    maxAim120d: 6,
    gbu38: 2,
    maxGbu38: 2,
    chaff: 60,
    flares: 60,
    bayOpenTimer: 0,
    railCooldowns: [0, 0],
    stations: [
      { id: 'L1', label: '9X', weapon: 'AIM-9X', loaded: true, bay: 'LEFT' },
      { id: 'L2', label: '9X', weapon: 'AIM-9X', loaded: true, bay: 'LEFT' },
      { id: 'C1', label: '120D', weapon: 'AIM-120D', loaded: true, bay: 'CENTER' },
      { id: 'C2', label: '120D', weapon: 'AIM-120D', loaded: true, bay: 'CENTER' },
      { id: 'C3', label: '120D', weapon: 'AIM-120D', loaded: true, bay: 'CENTER' },
      { id: 'C4', label: '120D', weapon: 'AIM-120D', loaded: true, bay: 'CENTER' },
      { id: 'C5', label: '120D', weapon: 'AIM-120D', loaded: true, bay: 'CENTER' },
      { id: 'C6', label: '120D', weapon: 'AIM-120D', loaded: true, bay: 'CENTER' },
      { id: 'G1', label: 'GBU', weapon: 'GBU-38', loaded: true, bay: 'CENTER' },
      { id: 'G2', label: 'GBU', weapon: 'GBU-38', loaded: true, bay: 'CENTER' },
      { id: 'R1', label: '9X', weapon: 'AIM-9X', loaded: true, bay: 'RIGHT' },
      { id: 'R2', label: '9X', weapon: 'AIM-9X', loaded: true, bay: 'RIGHT' },
    ],
  };
}

export function createInitialAvionics(): AvionicsState {
  return {
    masterMode: 'AA',
    masterArm: true,
    selectedWeapon: 'AIM-120D',
    opticsMode: 'DUSK',
    hudColor: 'CYAN',
    units: 'IMP',
    autopilot: 'PATROL',
    mouseFlight: false,
    hudOnlyMode: false,
    radarMode: 'TWS',
    radarRangeNm: 20,
    radarAzimuth: 0,
    radarSweepDir: 1,
    leftMfdPage: 'RADAR',
    rightMfdPage: 'SMS',
    lockedTargetId: 'B1',
    lockAnim: 1,
    irLockQuality: 0,
    activeWaypoint: 0,
    lampTestTimer: 0,
    audioEnabled: false,
    missileWarning: false,
    rwrSpike: false,
    hitFlash: 0,
    shieldFlash: 0.78,
    gunVibration: 0,
    cmCooldown: 0,
    abilities: {
      empCooldown: 0,
      empMax: 12,
      empWave: 0,
      shieldCooldown: 0,
      shieldMax: 15,
      overdriveCooldown: 0,
      overdriveMax: 18,
      overdriveActive: 0,
    },
    waveNumber: 1,
    score: 0,
    killCount: 0,
    missionTime: 0,
    cruiseLock: 'OFF',
    showAxisModal: false,
    showHelp: false,
    radio: {
      speaker: 'AWACS AEGIS',
      text: '空域扫描完成 · 发现 4 架敌机与 2 处防空阵地，允许自由交战',
      tone: 'INFO',
      remaining: 5.5,
      duration: 5.5,
    },
  };
}

export function createInitialWaypoints(): Waypoint[] {
  return MOUNTAIN_TUNNELS.slice(0, 5).map((tnl, idx) => ({
    id: idx + 1,
    name: tnl.name,
    pos: { ...tnl.start },
  }));
}

export function createInitialContacts(): Contact[] {
  const sam1Alt = getTerrainHeight(2600, 6200) + 12;
  const sam2Alt = getTerrainHeight(-3400, 12800) + 12;

  return [
    {
      id: 'B1',
      callsign: 'BANDIT-1',
      model: 'SU-57',
      threatClass: 'STEALTH',
      iff: 'HOSTILE',
      pos: { x: 350, y: 1650, z: -600 },
      vel: { x: -45, y: 0, z: 185 },
      heading: 0.15,
      pitch: 0,
      roll: 0.22,
      speed: 225,
      alive: true,
      radarLockingUs: false,
      threatLevel: 1,
      fireCooldown: 18,
      aiPhase: 0.4,
      orbitCenter: { x: 800, y: 2050, z: 3200 },
      orbitRadius: 4200,
      orbitAlt: 2050,
      shield: 100,
      maxShield: 100,
      hp: 100,
      maxHp: 100,
      empStunTimer: 0,
      respawnTimer: 0,
    },
    {
      id: 'B2',
      callsign: 'BANDIT-2',
      model: 'J-35X',
      threatClass: 'STEALTH',
      iff: 'HOSTILE',
      pos: { x: -1600, y: 2150, z: 4800 },
      vel: { x: 140, y: 0, z: -180 },
      heading: 2.35,
      pitch: 0.03,
      roll: -0.22,
      speed: 240,
      alive: true,
      radarLockingUs: false,
      threatLevel: 1,
      fireCooldown: 26,
      aiPhase: 1.9,
      orbitCenter: { x: -1800, y: 2300, z: 6800 },
      orbitRadius: 5200,
      orbitAlt: 2300,
      shield: 100,
      maxShield: 100,
      hp: 100,
      maxHp: 100,
      empStunTimer: 0,
      respawnTimer: 0,
    },
    {
      id: 'B3',
      callsign: 'BANDIT-3',
      model: 'SU-35S',
      threatClass: 'INTERCEPTOR',
      iff: 'HOSTILE',
      pos: { x: 4600, y: 2650, z: 9800 },
      vel: { x: -160, y: 0, z: -160 },
      heading: 3.9,
      pitch: 0,
      roll: 0.15,
      speed: 245,
      alive: true,
      radarLockingUs: false,
      threatLevel: 1,
      fireCooldown: 32,
      aiPhase: 3.1,
      orbitCenter: { x: 3600, y: 2700, z: 10500 },
      orbitRadius: 6200,
      orbitAlt: 2700,
      shield: 80,
      maxShield: 80,
      hp: 100,
      maxHp: 100,
      empStunTimer: 0,
      respawnTimer: 0,
    },
    {
      id: 'B4',
      callsign: 'BANDIT-4',
      model: 'MIG-31M',
      threatClass: 'ELITE',
      iff: 'HOSTILE',
      pos: { x: -5200, y: 3150, z: 14400 },
      vel: { x: 190, y: 0, z: -220 },
      heading: 2.4,
      pitch: -0.02,
      roll: 0.12,
      speed: 295,
      alive: true,
      radarLockingUs: false,
      threatLevel: 1,
      fireCooldown: 38,
      aiPhase: 4.5,
      orbitCenter: { x: -3800, y: 3100, z: 13500 },
      orbitRadius: 6800,
      orbitAlt: 3100,
      shield: 150,
      maxShield: 150,
      hp: 140,
      maxHp: 140,
      empStunTimer: 0,
      respawnTimer: 0,
    },
    {
      id: 'F1',
      callsign: 'VIPER-2',
      model: 'XF-27',
      threatClass: 'WINGMAN',
      iff: 'FRIENDLY',
      pos: { x: -1950, y: 3580, z: -7600 },
      vel: { x: 20, y: 0, z: 255 },
      heading: 0.08,
      pitch: 0.01,
      roll: -0.05,
      speed: 255,
      alive: true,
      radarLockingUs: false,
      threatLevel: 0,
      fireCooldown: 999,
      aiPhase: 0.9,
      orbitCenter: { x: -2400, y: 3600, z: 1500 },
      orbitRadius: 6200,
      orbitAlt: 3600,
      shield: 100,
      maxShield: 100,
      hp: 100,
      maxHp: 100,
      empStunTimer: 0,
      respawnTimer: 0,
    },
    {
      id: 'F2',
      callsign: 'VIPER-3',
      model: 'XF-27',
      threatClass: 'WINGMAN',
      iff: 'FRIENDLY',
      pos: { x: 2350, y: 3820, z: -5800 },
      vel: { x: -15, y: 0, z: 248 },
      heading: -0.06,
      pitch: 0,
      roll: 0.04,
      speed: 248,
      alive: true,
      radarLockingUs: false,
      threatLevel: 0,
      fireCooldown: 999,
      aiPhase: 2.2,
      orbitCenter: { x: 2600, y: 3850, z: 2400 },
      orbitRadius: 6500,
      orbitAlt: 3850,
      shield: 100,
      maxShield: 100,
      hp: 100,
      maxHp: 100,
      empStunTimer: 0,
      respawnTimer: 0,
    },
    {
      id: 'G1',
      callsign: 'SAM-ALPHA',
      model: 'SA-17',
      threatClass: 'SAM SITE',
      iff: 'GROUND',
      pos: { x: 2600, y: sam1Alt, z: 6200 },
      vel: { x: 0, y: 0, z: 0 },
      heading: 0,
      pitch: 0,
      roll: 0,
      speed: 0,
      alive: true,
      radarLockingUs: false,
      threatLevel: 1,
      fireCooldown: 28,
      aiPhase: 0,
      orbitCenter: { x: 2600, y: sam1Alt, z: 6200 },
      orbitRadius: 0,
      orbitAlt: sam1Alt,
      shield: 60,
      maxShield: 60,
      hp: 100,
      maxHp: 100,
      empStunTimer: 0,
      respawnTimer: 0,
    },
    {
      id: 'G2',
      callsign: 'SAM-BRAVO',
      model: 'SA-21',
      threatClass: 'SAM SITE',
      iff: 'GROUND',
      pos: { x: -3400, y: sam2Alt, z: 12800 },
      vel: { x: 0, y: 0, z: 0 },
      heading: 0,
      pitch: 0,
      roll: 0,
      speed: 0,
      alive: true,
      radarLockingUs: false,
      threatLevel: 1,
      fireCooldown: 34,
      aiPhase: 0,
      orbitCenter: { x: -3400, y: sam2Alt, z: 12800 },
      orbitRadius: 0,
      orbitAlt: sam2Alt,
      shield: 90,
      maxShield: 90,
      hp: 120,
      maxHp: 120,
      empStunTimer: 0,
      respawnTimer: 0,
    },
  ];
}

export function createInitialWorld(): WorldState {
  const world: WorldState = {
    aircraft: createInitialAircraft(),
    avionics: createInitialAvionics(),
    stores: createInitialStores(),
    contacts: createInitialContacts(),
    missiles: [],
    tracers: [],
    flares: [],
    explosions: [],
    popups: [],
    waypoints: createInitialWaypoints(),
    logs: [],
    nextLogId: 1,
  };
  pushLog(world, 'INFO', 'XF-27 VALKYRIE NEURAL COCKPIT ONLINE');
  pushLog(world, 'INFO', 'AESA TWS ACTIVE · 4 HOSTILE AIR / 2 SAM');
  pushLog(world, 'WARN', 'BANDIT-1 DESIGNATED · MASTER ARM LIVE');
  return world;
}

export function formatMissionClock(sec: number): string {
  const total = Math.floor(sec);
  const hh = Math.floor(total / 3600) % 24;
  const mm = Math.floor(total / 60) % 60;
  const ss = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function pushLog(
  world: WorldState,
  level: DatalinkEvent['level'],
  text: string
): void {
  world.logs.unshift({
    id: world.nextLogId++,
    time: formatMissionClock(world.avionics.missionTime),
    level,
    text,
  });
  if (world.logs.length > 18) world.logs.pop();
}

export function pushRadio(
  world: WorldState,
  speaker: string,
  text: string,
  tone: RadioMessage['tone'] = 'INFO',
  duration = 4.2
): void {
  world.avionics.radio = {
    speaker,
    text,
    tone,
    remaining: duration,
    duration,
  };
}

export function pushPopup(
  world: WorldState,
  pos: Vec3,
  text: string,
  color: string,
  subtext?: string
): void {
  world.popups.push({
    id: world.nextLogId++,
    pos: { ...pos },
    text,
    subtext,
    color,
    age: 0,
    maxAge: 1.55,
  });
  if (world.popups.length > 24) world.popups.shift();
}

/** Apply damage to a contact (Shield absorbs first, then Hull, with floating Everspace 2 damage numbers!) */
function applyDamageToContact(
  world: WorldState,
  c: Contact,
  amount: number,
  hitPos: Vec3,
  sourceTag: string
): boolean {
  let rem = amount;
  if (c.shield > 0) {
    const shHit = Math.min(c.shield, rem);
    c.shield -= shHit;
    rem -= shHit;
    if (c.shield <= 0 && rem <= 0) {
      pushPopup(world, hitPos, `-${Math.round(shHit)}`, '#5cf2ff', 'SHIELD DOWN');
    } else if (rem <= 0) {
      pushPopup(world, hitPos, `-${Math.round(shHit)}`, '#5cf2ff', 'SHLD');
    }
  }
  if (rem > 0) {
    c.hp = Math.max(0, c.hp - rem);
    pushPopup(
      world,
      hitPos,
      `-${Math.round(amount)}`,
      amount >= 100 ? '#ffba42' : '#ff6a82',
      amount >= 100 ? 'CRIT' : 'HULL'
    );
  }

  if (c.hp <= 0) {
    c.alive = false;
    c.radarLockingUs = false;
    c.respawnTimer = 22;
    const pts = c.threatClass === 'ELITE' ? 2400 : c.iff === 'GROUND' ? 1500 : 1200;
    world.avionics.killCount++;
    world.avionics.score += pts;
    world.avionics.waveNumber = 1 + Math.floor(world.avionics.killCount / 4);
    world.explosions.push({ pos: { ...c.pos }, age: 0, maxAge: 1.9, radius: 195, kind: 'BLAST' });
    pushPopup(world, c.pos, 'DESTROYED', '#ffba42', `+${pts} PTS`);
    pushLog(world, 'KILL', `${sourceTag} KILL! ${c.callsign} (${c.model}) +${pts}`);
    pushRadio(
      world,
      'AWACS AEGIS',
      `命中确认！${c.callsign} (${c.model}) 击落 · +${pts} PTS`,
      'KILL',
      4.5
    );
    return true;
  }
  return false;
}

/** Cycle locked target among alive hostile/ground contacts matching mode */
export function cycleTarget(world: WorldState): Contact | null {
  const av = world.avionics;
  const ac = world.aircraft;
  const eligible = world.contacts
    .filter((c) => {
      if (!c.alive || c.iff === 'FRIENDLY') return false;
      if (av.masterMode === 'AG') return c.iff === 'GROUND';
      return c.iff === 'HOSTILE' || c.iff === 'GROUND';
    })
    .map((c) => ({
      contact: c,
      dist: Math.hypot(c.pos.x - ac.pos.x, c.pos.y - ac.pos.y, c.pos.z - ac.pos.z),
    }))
    .sort((a, b) => a.dist - b.dist);

  if (eligible.length === 0) {
    av.lockedTargetId = null;
    return null;
  }

  const idx = eligible.findIndex((e) => e.contact.id === av.lockedTargetId);
  const next = eligible[(idx + 1) % eligible.length].contact;
  av.lockedTargetId = next.id;
  av.lockAnim = 0; // trigger snappy lock-on shrink animation!
  pushLog(
    world,
    'INFO',
    `LOCK -> ${next.callsign} (${next.model}) ${(
      Math.hypot(next.pos.x - ac.pos.x, next.pos.z - ac.pos.z) * M_TO_NM
    ).toFixed(1)} NM`
  );
  return next;
}

export function getLockedTarget(world: WorldState): Contact | null {
  if (!world.avionics.lockedTargetId) return null;
  const c = world.contacts.find((t) => t.id === world.avionics.lockedTargetId);
  return c && c.alive ? c : null;
}

/** Compute Dynamic Launch Zone (DLZ) in meters */
export function computeDLZ(
  weapon: WeaponType,
  closureMps: number
): { rMax: number; rTr: number; rMin: number } {
  const closureBonus = clamp(closureMps * 14, -2200, 6500);
  if (weapon === 'AIM-120D') {
    return {
      rMax: 34 * NM_TO_M + closureBonus,
      rTr: 17 * NM_TO_M + closureBonus * 0.5,
      rMin: 1.4 * NM_TO_M,
    };
  }
  if (weapon === 'AIM-9X') {
    return {
      rMax: 9.5 * NM_TO_M + closureBonus * 0.25,
      rTr: 4.8 * NM_TO_M + closureBonus * 0.15,
      rMin: 0.45 * NM_TO_M,
    };
  }
  return { rMax: 1.6 * NM_TO_M, rTr: 0.9 * NM_TO_M, rMin: 0.15 * NM_TO_M };
}

/** Compute CCIP ground impact point */
export function computeCCIP(world: WorldState): Vec3 | null {
  const ac = world.aircraft;
  let x = ac.pos.x;
  let y = ac.pos.y;
  let z = ac.pos.z;
  let vx = ac.vel.x;
  let vy = ac.vel.y;
  let vz = ac.vel.z;
  const step = 0.25;
  for (let i = 0; i < 120; i++) {
    x += vx * step;
    y += vy * step;
    z += vz * step;
    vy -= 9.81 * step;
    const h = getTerrainHeight(x, z);
    if (y <= h) {
      return { x, y: h, z };
    }
  }
  return null;
}

/** Fire active weapon (with dual missile rail cooldown!) */
export function fireSelectedWeapon(world: WorldState): WeaponType | null {
  const av = world.avionics;
  const ac = world.aircraft;
  const st = world.stores;

  if (!av.masterArm) {
    pushLog(world, 'WARN', 'MASTER ARM SAFE — WEAPON INHIBITED');
    return null;
  }

  const weapon = av.selectedWeapon;
  if (weapon === 'GUN') return null;

  // Check dual-rail readiness
  const readyRail = st.railCooldowns[0] <= 0 ? 0 : st.railCooldowns[1] <= 0 ? 1 : -1;
  if (readyRail === -1) return null;

  const station = st.stations.find((s) => s.weapon === weapon && s.loaded);
  if (!station) {
    pushLog(world, 'WARN', `${weapon} EXPENDED — NO STORES`);
    return null;
  }

  const target = getLockedTarget(world);
  if (weapon === 'AIM-120D' && st.aim120d <= 0) return null;
  if (weapon === 'AIM-9X' && st.aim9x <= 0) return null;
  if (weapon === 'GBU-38' && st.gbu38 <= 0) return null;

  station.loaded = false;
  st.bayOpenTimer = 2.6;
  st.railCooldowns[readyRail] = av.abilities.overdriveActive > 0 ? 0.9 : 1.9;

  if (weapon === 'AIM-120D') st.aim120d--;
  if (weapon === 'AIM-9X') st.aim9x--;
  if (weapon === 'GBU-38') st.gbu38--;

  const sideOffset = station.bay === 'LEFT' ? -2.6 : station.bay === 'RIGHT' ? 2.6 : readyRail === 0 ? -1.4 : 1.4;
  const startPos: Vec3 = {
    x: ac.pos.x + ac.basis.right.x * sideOffset - ac.basis.up.x * 1.4 + ac.basis.forward.x * 4,
    y: ac.pos.y + ac.basis.right.y * sideOffset - ac.basis.up.y * 1.4 + ac.basis.forward.y * 4,
    z: ac.pos.z + ac.basis.right.z * sideOffset - ac.basis.up.z * 1.4 + ac.basis.forward.z * 4,
  };

  const launchSpeed = weapon === 'GBU-38' ? ac.speed : ac.speed + 125;
  world.missiles.push({
    id: `M-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    weapon,
    fromPlayer: true,
    targetId: target ? target.id : null,
    pos: startPos,
    vel: {
      x: ac.basis.forward.x * launchSpeed,
      y: ac.basis.forward.y * launchSpeed - (weapon === 'GBU-38' ? 8 : 0),
      z: ac.basis.forward.z * launchSpeed,
    },
    speed: launchSpeed,
    age: 0,
    maxAge: weapon === 'AIM-120D' ? 38 : weapon === 'AIM-9X' ? 20 : 32,
    active: true,
    trail: [{ ...startPos }],
  });

  const brevity =
    weapon === 'AIM-120D'
      ? 'FOX-3'
      : weapon === 'AIM-9X'
      ? 'FOX-2'
      : 'PICKLE GBU-38';
  pushLog(
    world,
    'ALERT',
    `${brevity} AWAY${target ? ` -> ${target.callsign}` : ' (MADDOG)'}`
  );
  pushRadio(
    world,
    'VALKYRIE-1',
    `${brevity} 发射${target ? ` · 追踪目标 ${target.callsign}` : ''}`,
    'INFO',
    3.0
  );
  return weapon;
}

/** Dispense Decoy Flares & Chaff */
export function dispenseCountermeasures(world: WorldState): boolean {
  const st = world.stores;
  const ac = world.aircraft;
  const av = world.avionics;
  if (av.cmCooldown > 0 || (st.flares <= 0 && st.chaff <= 0)) return false;

  if (st.flares > 0) st.flares = Math.max(0, st.flares - 2);
  if (st.chaff > 0) st.chaff = Math.max(0, st.chaff - 2);
  av.cmCooldown = 0.65;

  for (const side of [-1, 1]) {
    const startPos: Vec3 = {
      x: ac.pos.x + ac.basis.right.x * side * 2.2 - ac.basis.forward.x * 5,
      y: ac.pos.y + ac.basis.right.y * side * 2.2 - ac.basis.forward.y * 5,
      z: ac.pos.z + ac.basis.right.z * side * 2.2 - ac.basis.forward.z * 5,
    };
    world.flares.push({
      pos: startPos,
      vel: {
        x: ac.vel.x * 0.55 + ac.basis.right.x * side * 28 - ac.basis.up.x * 16,
        y: ac.vel.y * 0.55 + ac.basis.right.y * side * 28 - ac.basis.up.y * 16,
        z: ac.vel.z * 0.55 + ac.basis.right.z * side * 28 - ac.basis.up.z * 16,
      },
      age: 0,
      maxAge: 3.4,
    });
  }

  let spoofed = false;
  for (const m of world.missiles) {
    if (!m.fromPlayer && m.active && Math.random() < 0.78) {
      m.targetId = null;
      spoofed = true;
    }
  }
  for (const c of world.contacts) {
    if (c.radarLockingUs) {
      c.radarLockingUs = false;
      c.threatLevel = 1;
      c.fireCooldown = Math.max(c.fireCooldown, 9);
    }
  }

  if (spoofed) {
    av.score += 250;
    pushRadio(world, 'VALKYRIE AI', '诱饵弹生效 · 来袭导弹已成功脱锁 (+250)', 'INFO', 3.4);
  }
  pushLog(
    world,
    'INFO',
    spoofed ? 'DECOY OUT · INCOMING THREAT SPOOFED' : 'DECOY / CHAFF DISPENSED'
  );
  return true;
}

/** Everspace 2 Device 1: EMP / ECM Shockwave Pulse [F] */
export function triggerEmpPulse(world: WorldState): boolean {
  const ab = world.avionics.abilities;
  const ac = world.aircraft;
  if (ab.empCooldown > 0) return false;

  ab.empCooldown = ab.empMax;
  ab.empWave = 1.0;

  // Neutralize incoming missiles & EMP-stun nearby hostiles + strip enemy shields!
  let affected = 0;
  for (const m of world.missiles) {
    if (!m.fromPlayer && m.active) {
      m.active = false;
      world.explosions.push({ pos: { ...m.pos }, age: 0, maxAge: 1.0, radius: 90, kind: 'EMP' });
      affected++;
    }
  }
  for (const c of world.contacts) {
    if (!c.alive || c.iff === 'FRIENDLY') continue;
    const d = Math.hypot(c.pos.x - ac.pos.x, c.pos.y - ac.pos.y, c.pos.z - ac.pos.z);
    if (d < 15000) {
      c.radarLockingUs = false;
      c.empStunTimer = 6.5;
      c.fireCooldown = Math.max(c.fireCooldown, 11);
      if (c.shield > 0) {
        const drain = Math.min(c.shield, 55);
        c.shield -= drain;
        pushPopup(world, c.pos, `EMP -${Math.round(drain)}`, '#5cf2ff', 'SYSTEM JAMMED');
      }
      affected++;
    }
  }

  pushLog(world, 'INFO', `EMP / ECM PULSE DISCHARGED (${affected} TARGETS JAMMED)`);
  pushRadio(world, 'VALKYRIE AI', `电子战脉冲已释放 · ${affected} 个敌方火控链路中断`, 'INFO', 3.6);
  return true;
}

/** Everspace 2 Device 2: Emergency Shield Capacitor Surge [R] */
export function triggerShieldSurge(world: WorldState): boolean {
  const ab = world.avionics.abilities;
  const ac = world.aircraft;
  if (ab.shieldCooldown > 0) return false;

  ab.shieldCooldown = ab.shieldMax;
  ac.shield = clamp(ac.shield + 50, 0, 100);
  ac.shieldRegenDelay = 0;
  world.avionics.shieldFlash = 1.0;
  pushLog(world, 'INFO', 'SHIELD CAPACITOR SURGE +50%');
  pushRadio(world, 'VALKYRIE AI', '护盾电容紧急充能完成 · 能量屏障恢复', 'INFO', 3.2);
  return true;
}

/** Everspace 2 Device 3: Plasma Engine Overdrive [T] */
export function triggerOverdrive(world: WorldState): boolean {
  const ab = world.avionics.abilities;
  const ac = world.aircraft;
  if (ab.overdriveCooldown > 0) return false;

  ab.overdriveCooldown = ab.overdriveMax;
  ab.overdriveActive = 6.5;
  ac.boostEnergy = 100;
  ac.throttle = Math.max(ac.throttle, 0.94);
  pushLog(world, 'WARN', 'PLASMA OVERDRIVE ENGAGED · 6.5S THRUST & RELOAD BOOST');
  pushRadio(world, 'VALKYRIE AI', '超频推进已激活 · 推力与挂架装填效率提升', 'WARN', 3.6);
  return true;
}

let gunAccum = 0;

/** Step combat simulation */
export function stepCombatSim(
  world: WorldState,
  firing: boolean,
  dt: number
): CombatEvents {
  const events: CombatEvents = {};
  const ac = world.aircraft;
  const av = world.avionics;
  const st = world.stores;
  const ab = av.abilities;

  av.missionTime += dt;
  av.cmCooldown = Math.max(0, av.cmCooldown - dt);
  st.bayOpenTimer = Math.max(0, st.bayOpenTimer - dt);
  st.railCooldowns[0] = Math.max(0, st.railCooldowns[0] - dt);
  st.railCooldowns[1] = Math.max(0, st.railCooldowns[1] - dt);
  av.hitFlash = Math.max(0, av.hitFlash - dt * 1.5);
  av.shieldFlash = Math.max(0, av.shieldFlash - dt * 0.42);
  av.lampTestTimer = Math.max(0, av.lampTestTimer - dt);
  av.lockAnim = clamp(av.lockAnim + dt * 4.2, 0, 1);

  // Ability cooldowns & EMP ring decay
  ab.empCooldown = Math.max(0, ab.empCooldown - dt);
  ab.empWave = Math.max(0, ab.empWave - dt * 1.4);
  ab.shieldCooldown = Math.max(0, ab.shieldCooldown - dt);
  ab.overdriveCooldown = Math.max(0, ab.overdriveCooldown - dt);
  ab.overdriveActive = Math.max(0, ab.overdriveActive - dt);

  // Radio subtitle decay
  if (av.radio) {
    av.radio.remaining -= dt;
    if (av.radio.remaining <= 0) av.radio = null;
  }

  // AESA Radar Azimuth Sweep
  if (av.radarMode !== 'STBY') {
    const sweepSpeed = av.radarMode === 'STT' ? 0 : 1.75;
    av.radarAzimuth += av.radarSweepDir * sweepSpeed * dt;
    if (av.radarAzimuth > 1.05) {
      av.radarAzimuth = 1.05;
      av.radarSweepDir = -1;
    } else if (av.radarAzimuth < -1.05) {
      av.radarAzimuth = -1.05;
      av.radarSweepDir = 1;
    }
  }

  // 20mm M61A2 Vulcan Rotary Cannon
  if (firing && av.masterArm && av.selectedWeapon === 'GUN' && st.gunRounds > 0 && ac.weaponHeat < 98) {
    gunAccum += dt;
    av.gunVibration = Math.min(1, av.gunVibration + dt * 8);
    const fireInterval = ab.overdriveActive > 0 ? 0.036 : 0.048;
    while (gunAccum >= fireInterval && st.gunRounds > 0) {
      gunAccum -= fireInterval;
      st.gunRounds = Math.max(0, st.gunRounds - 2);
      ac.weaponHeat = clamp(ac.weaponHeat + 2.8, 0, 100);
      const spreadX = (Math.random() - 0.5) * 0.011;
      const spreadY = (Math.random() - 0.5) * 0.011;
      const muzzleSpeed = 1080;
      const vx =
        ac.vel.x +
        (ac.basis.forward.x + ac.basis.right.x * spreadX + ac.basis.up.x * spreadY) *
          muzzleSpeed;
      const vy =
        ac.vel.y +
        (ac.basis.forward.y + ac.basis.right.y * spreadX + ac.basis.up.y * spreadY) *
          muzzleSpeed;
      const vz =
        ac.vel.z +
        (ac.basis.forward.z + ac.basis.right.z * spreadX + ac.basis.up.z * spreadY) *
          muzzleSpeed;

      world.tracers.push({
        pos: {
          x: ac.pos.x + ac.basis.right.x * 1.1 + ac.basis.forward.x * 6,
          y: ac.pos.y + ac.basis.right.y * 1.1 + ac.basis.forward.y * 6,
          z: ac.pos.z + ac.basis.right.z * 1.1 + ac.basis.forward.z * 6,
        },
        vel: { x: vx, y: vy, z: vz },
        age: 0,
        maxAge: 2.2,
      });
      events.gunFired = true;
    }
  } else {
    gunAccum = 0;
    av.gunVibration = Math.max(0, av.gunVibration - dt * 9);
  }

  // Update Contacts
  let anySpike = false;
  for (const c of world.contacts) {
    if (!c.alive) {
      c.respawnTimer -= dt;
      if (c.respawnTimer <= 0 && c.iff === 'HOSTILE') {
        const angle = ac.heading + (Math.random() - 0.5) * 1.1;
        const dist = 14000 + Math.random() * 12000;
        c.pos = {
          x: ac.pos.x + Math.sin(angle) * dist,
          y: 3400 + Math.random() * 2400,
          z: ac.pos.z + Math.cos(angle) * dist,
        };
        c.orbitCenter = { ...c.pos };
        c.heading = wrapAngle(angle + Math.PI);
        c.alive = true;
        c.shield = c.maxShield;
        c.hp = c.maxHp;
        c.empStunTimer = 0;
        c.radarLockingUs = false;
        c.fireCooldown = 20 + Math.random() * 15;
        pushLog(world, 'WARN', `REINFORCEMENT: ${c.callsign} (${c.model}) INBOUND`);
      }
      continue;
    }

    if (c.empStunTimer > 0) {
      c.empStunTimer = Math.max(0, c.empStunTimer - dt);
    }

    const distToPlayer = Math.hypot(
      c.pos.x - ac.pos.x,
      c.pos.y - ac.pos.y,
      c.pos.z - ac.pos.z
    );

    if (c.iff === 'GROUND') {
      if (distToPlayer < 16000 && c.empStunTimer <= 0) {
        c.threatLevel = distToPlayer < 9500 ? 2 : 1;
        c.radarLockingUs = distToPlayer < 9500;
        if (c.radarLockingUs) anySpike = true;
        c.fireCooldown -= dt;
        if (c.radarLockingUs && c.fireCooldown <= 0 && ac.agl > 180) {
          c.fireCooldown = 26 + Math.random() * 12;
          launchEnemyMissile(world, c);
          events.enemyMissileLaunch = true;
        }
      } else {
        c.threatLevel = 0;
        c.radarLockingUs = false;
      }
      continue;
    }

    c.aiPhase += dt * (c.iff === 'FRIENDLY' ? 0.085 : 0.11);

    let desiredX: number;
    let desiredZ: number;
    let desiredAlt: number;

    if (c.iff === 'FRIENDLY') {
      const side = c.id === 'F1' ? -1 : 1;
      desiredX = ac.pos.x + ac.basis.right.x * side * 2400 + ac.basis.forward.x * 1600;
      desiredZ = ac.pos.z + ac.basis.right.z * side * 2400 + ac.basis.forward.z * 1600;
      desiredAlt = clamp(ac.pos.y + side * 240, 2000, 7500);
    } else {
      const anchorX = ac.pos.x * 0.25 + c.orbitCenter.x * 0.75;
      const anchorZ = ac.pos.z * 0.25 + c.orbitCenter.z * 0.75;
      desiredX = anchorX + Math.sin(c.aiPhase) * c.orbitRadius;
      desiredZ = anchorZ + Math.cos(c.aiPhase * 0.85) * c.orbitRadius;
      desiredAlt = c.orbitAlt + Math.sin(c.aiPhase * 1.4) * 520;
    }

    const targetHdg = Math.atan2(desiredX - c.pos.x, desiredZ - c.pos.z);
    const hdgDiff = angleDiff(targetHdg, c.heading);
    const turnRate = clamp(hdgDiff * 0.85, -0.45, 0.45);
    c.heading = wrapAngle(c.heading + turnRate * dt);
    c.roll = clamp(turnRate * 1.45, -0.78, 0.78);

    const altDiff = desiredAlt - c.pos.y;
    c.pitch = clamp(altDiff * 0.0005, -0.24, 0.24);

    c.vel.x = Math.sin(c.heading) * Math.cos(c.pitch) * c.speed;
    c.vel.y = Math.sin(c.pitch) * c.speed;
    c.vel.z = Math.cos(c.heading) * Math.cos(c.pitch) * c.speed;

    c.pos.x += c.vel.x * dt;
    c.pos.y = Math.max(getTerrainHeight(c.pos.x, c.pos.z) + 450, c.pos.y + c.vel.y * dt);
    c.pos.z += c.vel.z * dt;

    if (c.iff === 'HOSTILE' && c.empStunTimer <= 0) {
      const bearingToPlayer = Math.atan2(ac.pos.x - c.pos.x, ac.pos.z - c.pos.z);
      const offNose = Math.abs(angleDiff(bearingToPlayer, c.heading));
      if (distToPlayer < 17500 && offNose < 55 * DEG) {
        c.radarLockingUs = distToPlayer < 11500;
        c.threatLevel = c.radarLockingUs ? 2 : 1;
        if (c.radarLockingUs) anySpike = true;
        c.fireCooldown -= dt;
        if (c.radarLockingUs && c.fireCooldown <= 0) {
          c.fireCooldown = 28 + Math.random() * 16;
          launchEnemyMissile(world, c);
          events.enemyMissileLaunch = true;
        }
      } else {
        c.radarLockingUs = false;
        c.threatLevel = distToPlayer < 26000 ? 1 : 0;
      }
    } else if (c.empStunTimer > 0) {
      c.radarLockingUs = false;
    }
  }

  // IR Seeker Lock Quality
  const locked = getLockedTarget(world);
  if (locked && locked.iff !== 'FRIENDLY') {
    const cam = worldToCam(locked.pos, ac);
    const dist = Math.hypot(cam.x, cam.y, cam.z);
    const offBoresight = Math.atan2(Math.hypot(cam.x, cam.y), Math.max(1, cam.z));
    if (cam.z > 0 && offBoresight < 24 * DEG && dist < 11.5 * NM_TO_M) {
      av.irLockQuality = clamp(av.irLockQuality + dt * 2.2, 0, 1);
    } else {
      av.irLockQuality = clamp(av.irLockQuality - dt * 2.6, 0, 1);
    }
  } else {
    if (av.lockedTargetId) {
      const nearest = world.contacts.find((c) => c.alive && c.iff === 'HOSTILE');
      av.lockedTargetId = nearest ? nearest.id : null;
      av.lockAnim = 0;
    }
    av.irLockQuality = clamp(av.irLockQuality - dt * 3, 0, 1);
  }

  // Update Missiles
  let incomingMissile = false;
  for (const m of world.missiles) {
    if (!m.active) continue;
    m.age += dt;
    if (m.age > m.maxAge) {
      m.active = false;
      continue;
    }

    if (m.weapon === 'GBU-38') {
      m.vel.y -= 9.81 * dt;
      if (m.targetId) {
        const tgt = world.contacts.find((c) => c.id === m.targetId && c.alive);
        if (tgt) {
          const dx = tgt.pos.x - m.pos.x;
          const dz = tgt.pos.z - m.pos.z;
          const hDist = Math.hypot(dx, dz) || 1;
          m.vel.x += ((dx / hDist) * 260 - m.vel.x) * dt * 1.4;
          m.vel.z += ((dz / hDist) * 260 - m.vel.z) * dt * 1.4;
        }
      }
      m.pos.x += m.vel.x * dt;
      m.pos.y += m.vel.y * dt;
      m.pos.z += m.vel.z * dt;

      const ground = getTerrainHeight(m.pos.x, m.pos.z);
      if (m.pos.y <= ground + 12) {
        m.active = false;
        world.explosions.push({ pos: { x: m.pos.x, y: ground + 10, z: m.pos.z }, age: 0, maxAge: 2.2, radius: 240, kind: 'BLAST' });
        for (const c of world.contacts) {
          if (c.alive && c.iff === 'GROUND') {
            const d = Math.hypot(c.pos.x - m.pos.x, c.pos.z - m.pos.z);
            if (d < 420) {
              if (applyDamageToContact(world, c, 240, c.pos, 'GBU-38')) {
                events.splashCallsign = c.callsign;
              }
            }
          }
        }
      }
    } else {
      const maxSpd = m.weapon === 'AIM-120D' ? 1180 : m.weapon === 'AIM-9X' ? 920 : 780;
      const accel = m.age < 7 ? 240 : -18;
      m.speed = clamp(m.speed + accel * dt, 240, maxSpd);

      let targetPos: Vec3 | null = null;
      let targetVel: Vec3 | null = null;

      if (m.fromPlayer && m.targetId) {
        const tgt = world.contacts.find((c) => c.id === m.targetId && c.alive);
        if (tgt) {
          targetPos = tgt.pos;
          targetVel = tgt.vel;
        }
      } else if (!m.fromPlayer && m.targetId === 'PLAYER') {
        incomingMissile = true;
        targetPos = ac.pos;
        targetVel = ac.vel;
      }

      if (targetPos && targetVel) {
        const dx = targetPos.x - m.pos.x;
        const dy = targetPos.y - m.pos.y;
        const dz = targetPos.z - m.pos.z;
        const dist = Math.hypot(dx, dy, dz) || 1;
        const tti = clamp(dist / Math.max(m.speed, 200), 0, 8);
        const ix = targetPos.x + targetVel.x * tti - m.pos.x;
        const iy = targetPos.y + targetVel.y * tti - m.pos.y;
        const iz = targetPos.z + targetVel.z * tti - m.pos.z;
        const iLen = Math.hypot(ix, iy, iz) || 1;

        const vLen = Math.hypot(m.vel.x, m.vel.y, m.vel.z) || 1;
        const dirX = m.vel.x / vLen;
        const dirY = m.vel.y / vLen;
        const dirZ = m.vel.z / vLen;

        const turnG = m.weapon === 'AIM-9X' ? 6.5 : 4.2;
        const blend = clamp(dt * turnG, 0, 1);
        const nx = dirX + (ix / iLen - dirX) * blend;
        const ny = dirY + (iy / iLen - dirY) * blend;
        const nz = dirZ + (iz / iLen - dirZ) * blend;
        const nLen = Math.hypot(nx, ny, nz) || 1;

        m.vel.x = (nx / nLen) * m.speed;
        m.vel.y = (ny / nLen) * m.speed;
        m.vel.z = (nz / nLen) * m.speed;

        const hitRadius = m.fromPlayer ? 150 : 75;
        if (dist < hitRadius) {
          m.active = false;
          world.explosions.push({ pos: { ...m.pos }, age: 0, maxAge: 1.8, radius: 190, kind: 'BLAST' });

          if (m.fromPlayer && m.targetId) {
            const tgt = world.contacts.find((c) => c.id === m.targetId);
            if (tgt && tgt.alive) {
              const dmg = m.weapon === 'AIM-120D' ? 210 : 185;
              if (applyDamageToContact(world, tgt, dmg, m.pos, m.weapon)) {
                events.splashCallsign = tgt.callsign;
              }
            }
          } else if (!m.fromPlayer) {
            // Player layered Shield -> Armor -> Hull damage (Everspace 2 style)
            let dmg = 34;
            ac.shieldRegenDelay = 4.5;
            if (ac.shield > 0) {
              const shAbs = Math.min(ac.shield, dmg);
              ac.shield -= shAbs;
              dmg -= shAbs;
            }
            if (dmg > 0 && ac.armor > 0) {
              const arAbs = Math.min(ac.armor, dmg);
              ac.armor -= arAbs;
              dmg -= arAbs;
            }
            if (dmg > 0) {
              ac.hull = Math.max(15, ac.hull - dmg);
            }
            av.hitFlash = 1.0;
            events.playerHit = true;
            pushLog(world, 'ALERT', `SHIELD IMPACT · SHLD ${Math.round(ac.shield)}% / ARMOR ${Math.round(ac.armor)}%`);
            pushRadio(world, 'VALKYRIE AI', '遭受导弹冲击！护盾吸收伤害，建议按 [R] 护盾充能', 'WARN', 3.8);
          }
        }
      }

      m.pos.x += m.vel.x * dt;
      m.pos.y += m.vel.y * dt;
      m.pos.z += m.vel.z * dt;
    }

    const last = m.trail[m.trail.length - 1];
    if (!last || Math.hypot(m.pos.x - last.x, m.pos.y - last.y, m.pos.z - last.z) > 85) {
      m.trail.push({ ...m.pos });
      if (m.trail.length > 26) m.trail.shift();
    }
  }
  world.missiles = world.missiles.filter((m) => m.active);

  av.missileWarning = incomingMissile;
  av.rwrSpike = anySpike || incomingMissile;

  // Update Tracers & Gun Hit Detection
  for (const t of world.tracers) {
    t.age += dt;
    t.pos.x += t.vel.x * dt;
    t.pos.y += t.vel.y * dt;
    t.pos.z += t.vel.z * dt;
    t.vel.y -= 9.81 * dt;

    for (const c of world.contacts) {
      if (!c.alive || c.iff === 'FRIENDLY') continue;
      const d = Math.hypot(c.pos.x - t.pos.x, c.pos.y - t.pos.y, c.pos.z - t.pos.z);
      if (d < 115) {
        t.age = t.maxAge;
        world.explosions.push({ pos: { ...t.pos }, age: 0, maxAge: 0.55, radius: 48, kind: 'BLAST' });
        if (applyDamageToContact(world, c, 42, t.pos, 'VULCAN')) {
          events.splashCallsign = c.callsign;
        }
        break;
      }
    }
  }
  world.tracers = world.tracers.filter((t) => t.age < t.maxAge);

  // Update Flares
  for (const f of world.flares) {
    f.age += dt;
    f.pos.x += f.vel.x * dt;
    f.pos.y += f.vel.y * dt;
    f.pos.z += f.vel.z * dt;
    f.vel.y -= 12 * dt;
    f.vel.x *= 1 - dt * 0.45;
    f.vel.z *= 1 - dt * 0.45;
  }
  world.flares = world.flares.filter((f) => f.age < f.maxAge);

  // Update Explosions
  for (const ex of world.explosions) ex.age += dt;
  world.explosions = world.explosions.filter((ex) => ex.age < ex.maxAge);

  // Update Floating 3D Combat Damage Popups
  for (const pop of world.popups) {
    pop.age += dt;
    pop.pos.y += 55 * dt;
  }
  world.popups = world.popups.filter((p) => p.age < p.maxAge);

  return events;
}

function launchEnemyMissile(world: WorldState, shooter: Contact): void {
  const ac = world.aircraft;
  const dx = ac.pos.x - shooter.pos.x;
  const dy = ac.pos.y - shooter.pos.y;
  const dz = ac.pos.z - shooter.pos.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  const spd = 460;
  world.missiles.push({
    id: `EM-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    weapon: 'ENEMY_SAM',
    fromPlayer: false,
    targetId: 'PLAYER',
    pos: { ...shooter.pos },
    vel: { x: (dx / len) * spd, y: (dy / len) * spd, z: (dz / len) * spd },
    speed: spd,
    age: 0,
    maxAge: 16,
    active: true,
    trail: [{ ...shooter.pos }],
  });
  pushLog(world, 'ALERT', `MISSILE LAUNCH — ${shooter.callsign} · DECOY [X] OR EMP [F]`);
  pushRadio(world, 'WARNING', `敌方导弹来袭 (${shooter.callsign}) · 按 [X] 诱饵或 [F] EMP 脉冲！`, 'WARN', 3.6);
}
