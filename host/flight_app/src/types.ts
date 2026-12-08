export type MasterMode = 'NAV' | 'AA' | 'AG';
export type WeaponType = 'GUN' | 'AIM-9X' | 'AIM-120D' | 'GBU-38';
export type OpticsMode = 'DUSK' | 'DAY' | 'NVG' | 'FLIR';
export type HudColorTheme = 'GREEN' | 'AMBER' | 'CYAN';
export type UnitSystem = 'IMP' | 'MET';
export type AutopilotMode = 'PATROL' | 'ALT_HOLD' | 'MANUAL';
export type RadarMode = 'TWS' | 'RWS' | 'STT' | 'STBY';
export type LeftMfdPage = 'RADAR' | 'HSI' | 'RWR';
export type RightMfdPage = 'SMS' | 'SYS' | 'ENG' | 'LOG';

export interface Vec3 {
  x: number; // East (m)
  y: number; // Altitude Up MSL (m)
  z: number; // North (m)
}

export interface Basis3 {
  right: Vec3;
  up: Vec3;
  forward: Vec3;
}

export interface ControlInput {
  pitch: number; // -1 (nose down) to +1 (nose up)
  roll: number;  // -1 (left) to +1 (right)
  yaw: number;   // -1 (left) to +1 (right)
  throttleDelta: number; // -1 to +1 continuous rate
  firing: boolean;
}

export interface EngineState {
  rpm: number;       // 0 - 105 % (N2)
  egt: number;       // Exhaust Gas Temp °C
  nozzle: number;    // 0 - 100 % nozzle aperture
  fuelFlow: number;  // lbs/hr per engine
  afterburner: boolean;
  abStage: number;   // 0 - 1
}

export interface AircraftState {
  pos: Vec3;
  vel: Vec3;
  heading: number;   // radians, 0 = North, PI/2 = East
  pitch: number;     // radians, + up
  roll: number;      // radians, + right wing down
  speed: number;     // TAS m/s
  ias: number;       // IAS m/s
  mach: number;
  aoa: number;       // degrees
  beta: number;      // sideslip degrees
  gLoad: number;     // current G
  maxG: number;      // peak recorded G
  vsi: number;       // m/s vertical speed
  agl: number;       // meters above ground level
  throttle: number;  // 0.0 - 1.0 (> 0.84 = Afterburner/Boost)
  boostEnergy: number; // 0 - 100 % Star Citizen / Everspace 2 Boost Capacitor
  afterburner: boolean;
  gearDown: boolean;
  airbrake: boolean;
  flaps: number;     // 0 - 1
  fuelLbs: number;
  maxFuelLbs: number;
  fuelInternalFwd: number;
  fuelInternalAft: number;
  fuelWings: number;
  // Everspace 2 / Sci-Fi Ship Survivability Layers
  shield: number;    // 0 - 100 % regenerating energy shield
  shieldRegenDelay: number; // seconds before shield starts regenerating
  armor: number;     // 0 - 100 %
  hull: number;      // 0 - 100 %
  weaponHeat: number; // 0 - 100 % 20mm Vulcan / Laser thermal gauge
  capacitor: number; // 0 - 100 % general systems power capacitor
  engines: [EngineState, EngineState];
  stickPitch: number;
  stickRoll: number;
  stickYaw: number;
  stall: boolean;
  overG: boolean;
  pullUp: boolean;
  bingoFuel: boolean;
  sonicFlash: number;
  gHistory: number[];
  basis: Basis3;
  canardDefl: number;
  elevonL: number;
  elevonR: number;
  rudderDefl: number;
  // Real-time rotational & turning kinematics (deg/s, deg/s^2, m/s^2)
  rollRateDeg: number;
  rollAccelDeg: number;
  turnRateDeg: number;
  turnAccelDeg: number;
  pitchRateDeg: number;
  longAccel: number;
  latAccel: number;
  inCavern: boolean;
  activeTunnelName: string | null;
}

export type ContactIFF = 'HOSTILE' | 'FRIENDLY' | 'GROUND';

export interface Contact {
  id: string;
  callsign: string;
  model: string;
  threatClass: 'INTERCEPTOR' | 'STEALTH' | 'ELITE' | 'WINGMAN' | 'SAM SITE';
  iff: ContactIFF;
  pos: Vec3;
  vel: Vec3;
  heading: number;
  pitch: number;
  roll: number;
  speed: number;
  alive: boolean;
  radarLockingUs: boolean;
  threatLevel: number;
  fireCooldown: number;
  aiPhase: number;
  orbitCenter: Vec3;
  orbitRadius: number;
  orbitAlt: number;
  shield: number;
  maxShield: number;
  hp: number;
  maxHp: number;
  empStunTimer: number;
  respawnTimer: number;
}

export interface Missile {
  id: string;
  weapon: WeaponType | 'ENEMY_SAM';
  fromPlayer: boolean;
  targetId: string | null;
  pos: Vec3;
  vel: Vec3;
  speed: number;
  age: number;
  maxAge: number;
  active: boolean;
  trail: Vec3[];
}

export interface Tracer {
  pos: Vec3;
  vel: Vec3;
  age: number;
  maxAge: number;
}

export interface Flare {
  pos: Vec3;
  vel: Vec3;
  age: number;
  maxAge: number;
}

export interface Explosion {
  pos: Vec3;
  age: number;
  maxAge: number;
  radius: number;
  kind?: 'BLAST' | 'EMP';
}

export interface CombatPopup {
  id: number;
  pos: Vec3;
  text: string;
  subtext?: string;
  color: string;
  age: number;
  maxAge: number;
}

export interface RadioMessage {
  speaker: string;
  text: string;
  tone: 'INFO' | 'WARN' | 'KILL';
  remaining: number;
  duration: number;
}

export interface Waypoint {
  id: number;
  name: string;
  pos: Vec3;
}

export interface DatalinkEvent {
  id: number;
  time: string;
  level: 'INFO' | 'WARN' | 'ALERT' | 'KILL';
  text: string;
}

export interface StoresState {
  gunRounds: number;
  maxGunRounds: number;
  aim9x: number;
  maxAim9x: number;
  aim120d: number;
  maxAim120d: number;
  gbu38: number;
  maxGbu38: number;
  chaff: number;
  flares: number;
  bayOpenTimer: number;
  // Dual missile rail reload timers (0 = ready, >0 = reloading up to 2.2s)
  railCooldowns: [number, number];
  stations: {
    id: string;
    label: string;
    weapon: WeaponType;
    loaded: boolean;
    bay: 'LEFT' | 'CENTER' | 'RIGHT';
  }[];
}

export interface AbilityCooldowns {
  empCooldown: number;
  empMax: number;
  empWave: number; // 0..1 visual expanding pulse
  shieldCooldown: number;
  shieldMax: number;
  overdriveCooldown: number;
  overdriveMax: number;
  overdriveActive: number; // remaining seconds of overdrive buff
}

export interface AvionicsState {
  masterMode: MasterMode;
  masterArm: boolean;
  selectedWeapon: WeaponType;
  opticsMode: OpticsMode;
  hudColor: HudColorTheme;
  units: UnitSystem;
  autopilot: AutopilotMode;
  mouseFlight: boolean;
  hudOnlyMode: boolean;
  radarMode: RadarMode;
  radarRangeNm: number;
  radarAzimuth: number;
  radarSweepDir: number;
  leftMfdPage: LeftMfdPage;
  rightMfdPage: RightMfdPage;
  lockedTargetId: string | null;
  lockAnim: number; // 0..1 smooth lock-on snap animation
  irLockQuality: number;
  activeWaypoint: number;
  lampTestTimer: number;
  audioEnabled: boolean;
  missileWarning: boolean;
  rwrSpike: boolean;
  hitFlash: number;
  shieldFlash: number;
  gunVibration: number;
  cmCooldown: number;
  abilities: AbilityCooldowns;
  waveNumber: number;
  score: number;
  killCount: number;
  missionTime: number;
  cruiseLock: 'OFF' | 'CRUISE' | 'BOOST';
  showAxisModal: boolean;
  showHelp: boolean;
  radio: RadioMessage | null;
}

export interface WorldState {
  aircraft: AircraftState;
  avionics: AvionicsState;
  stores: StoresState;
  contacts: Contact[];
  missiles: Missile[];
  tracers: Tracer[];
  flares: Flare[];
  explosions: Explosion[];
  popups: CombatPopup[];
  waypoints: Waypoint[];
  logs: DatalinkEvent[];
  nextLogId: number;
}
