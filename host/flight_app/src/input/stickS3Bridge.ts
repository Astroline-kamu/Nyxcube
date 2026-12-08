/**
 * NyxCube-50 StickS3 6DoF WebSocket Bridge & Persistent Axis Binding
 *
 * Consumes pre-solved authoritative 6DoF quaternions (`cloud_frame`) from
 * `host/server.py` (V5.0 queue-decoupled solver) at O(1) cost per frame with
 * zero duplicated AHRS math in the browser.
 *
 * Maps:
 * - Body-local Y-up SO(3) rotation vector -> user-bindable Pitch / Roll / Yaw
 * - Front center blue button (BtnA):
 *     * Single click (`btn_fire` / legacy `cloud_state`) -> immediate weapon fire
 *     * Double click (`btn_boost` / 380ms legacy double-tap) -> constant speed boost lock
 */

export type AxisId = 'x' | 'y' | 'z';
export type ControlStyle = 'ATTITUDE' | 'STICK';
export type StickLinkKind = 'usb' | 'wifi' | 'offline';

export interface AxisBinding {
  enabled: boolean;
  controlStyle: ControlStyle;
  pitchSrc: AxisId;
  pitchInvert: boolean;
  rollSrc: AxisId;
  rollInvert: boolean;
  yawSrc: AxisId;
  yawInvert: boolean;
  maxTiltDeg: number;
  deadzoneDeg: number;
}

export interface AxisPreset {
  id: string;
  label: string;
  patch: Pick<
    AxisBinding,
    'pitchSrc' | 'pitchInvert' | 'rollSrc' | 'rollInvert' | 'yawSrc' | 'yawInvert'
  >;
}

export const AXIS_PRESETS: AxisPreset[] = [
  {
    id: 'flat_flipped',
    label: '上下左右翻转',
    patch: {
      pitchSrc: 'x',
      pitchInvert: true,
      rollSrc: 'z',
      rollInvert: true,
      yawSrc: 'y',
      yawInvert: true,
    },
  },
  {
    id: 'flat_std',
    label: '平握 · 屏幕朝上',
    patch: {
      pitchSrc: 'x',
      pitchInvert: false,
      rollSrc: 'z',
      rollInvert: false,
      yawSrc: 'y',
      yawInvert: false,
    },
  },
  {
    id: 'upright_hotas',
    label: '竖握 · 飞行摇杆',
    patch: {
      pitchSrc: 'x',
      pitchInvert: false,
      rollSrc: 'y',
      rollInvert: false,
      yawSrc: 'z',
      yawInvert: false,
    },
  },
];

export const DEFAULT_AXIS_BINDING: AxisBinding = {
  enabled: true,
  controlStyle: 'ATTITUDE',
  pitchSrc: 'x',
  pitchInvert: true,
  rollSrc: 'z',
  rollInvert: true,
  yawSrc: 'y',
  yawInvert: true,
  maxTiltDeg: 32,
  deadzoneDeg: 3.5,
};

const STORAGE_KEY = 'nyxcube_flight_axis_bind_v2';
const LEGACY_DOUBLE_TAP_MS = 380;
const RAD2DEG = 180 / Math.PI;
const DEG2RAD = Math.PI / 180;

type Quat = [number, number, number, number]; // [w, x, y, z]

// Coordinate transform from Z-up world frame to Y-up cockpit frame (-90 deg around X)
const SQRT_HALF = Math.SQRT1_2;
const Q_Z2Y: Quat = [SQRT_HALF, -SQRT_HALF, 0, 0];
const Q_Y2Z: Quat = [SQRT_HALF, SQRT_HALF, 0, 0];

function quatConj(q: Quat): Quat {
  return [q[0], -q[1], -q[2], -q[3]];
}

function quatMul(a: Quat, b: Quat): Quat {
  const [aw, ax, ay, az] = a;
  const [bw, bx, by, bz] = b;
  return [
    aw * bw - ax * bx - ay * by - az * bz,
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
  ];
}

function quatNorm(q: Quat): Quat {
  const n = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Exact SO(3) rotation vector (axis * angle in degrees) of a quaternion.
 * Continuous and completely free of Euler gimbal lock at any grip angle.
 */
function quatToRotVecDeg(qIn: Quat): { x: number; y: number; z: number } {
  const q = qIn[0] < 0 ? ([-qIn[0], -qIn[1], -qIn[2], -qIn[3]] as Quat) : qIn;
  const sinHalf = Math.hypot(q[1], q[2], q[3]);
  const scale = sinHalf > 1e-6 ? (2 * Math.atan2(sinHalf, q[0])) / sinHalf : 2;
  const k = scale * RAD2DEG;
  return { x: q[1] * k, y: q[2] * k, z: q[3] * k };
}

function applyDeadzoneNorm(deg: number, deadzone: number, maxDeg: number): number {
  const abs = Math.abs(deg);
  if (abs <= deadzone) return 0;
  const span = Math.max(8, maxDeg - deadzone);
  const mag = clamp((abs - deadzone) / span, 0, 1);
  return deg >= 0 ? mag : -mag;
}

function extractQuat(obj: Record<string, unknown> | undefined): Quat | null {
  if (!obj) return null;
  if (
    typeof obj.qw === 'number' &&
    typeof obj.qx === 'number' &&
    typeof obj.qy === 'number' &&
    typeof obj.qz === 'number'
  ) {
    return quatNorm([obj.qw, obj.qx, obj.qy, obj.qz]);
  }
  const q = obj.q;
  if (Array.isArray(q) && q.length === 4) {
    return quatNorm([Number(q[0]), Number(q[1]), Number(q[2]), Number(q[3])]);
  }
  return null;
}

export interface StickS3Callbacks {
  onFire: () => void;
  onToggleBoost: () => void;
  onCalibrated?: () => void;
}

export interface StickS3Telemetry {
  wsConnected: boolean;
  link: StickLinkKind;
  hz: number;
  battery: number | null;
  hasPose: boolean;
  resting: boolean;
  engaged: boolean;
  rawDeg: { x: number; y: number; z: number };
  mappedDeg: { pitch: number; roll: number; yaw: number };
  norm: { pitch: number; roll: number; yaw: number };
  lastBtnPulseMs: number;
}

export interface StickFlightSample {
  active: boolean;
  overrideAutopilot: boolean;
  pitch: number;
  roll: number;
  yaw: number;
}

export class StickS3Bridge {
  private binding: AxisBinding;
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private callbacks: StickS3Callbacks;

  private latestQuat: Quat = [1, 0, 0, 0];
  private refQuat: Quat = [1, 0, 0, 0];
  private hasPose = false;
  private resting = true;
  private engaged = false;
  private lastLegacyTapMs = 0;
  private lastPoseRxMs = 0;

  public telemetry: StickS3Telemetry = {
    wsConnected: false,
    link: 'offline',
    hz: 0,
    battery: null,
    hasPose: false,
    resting: true,
    engaged: false,
    rawDeg: { x: 0, y: 0, z: 0 },
    mappedDeg: { pitch: 0, roll: 0, yaw: 0 },
    norm: { pitch: 0, roll: 0, yaw: 0 },
    lastBtnPulseMs: 0,
  };

  constructor(callbacks: StickS3Callbacks) {
    this.callbacks = callbacks;
    this.binding = this.loadBinding();
    this.connect();
  }

  private loadBinding(): AxisBinding {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AxisBinding>;
        return {
          ...DEFAULT_AXIS_BINDING,
          ...parsed,
          maxTiltDeg: clamp(Number(parsed.maxTiltDeg ?? DEFAULT_AXIS_BINDING.maxTiltDeg), 14, 65),
          deadzoneDeg: clamp(Number(parsed.deadzoneDeg ?? DEFAULT_AXIS_BINDING.deadzoneDeg), 0, 14),
        };
      }
    } catch {
      // Ignore storage errors in private mode
    }
    return { ...DEFAULT_AXIS_BINDING };
  }

  private saveBinding(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.binding));
    } catch {
      // Ignore storage errors
    }
  }

  public getBinding(): AxisBinding {
    return { ...this.binding };
  }

  public updateBinding(patch: Partial<AxisBinding>): AxisBinding {
    this.binding = {
      ...this.binding,
      ...patch,
      maxTiltDeg: clamp(Number(patch.maxTiltDeg ?? this.binding.maxTiltDeg), 14, 65),
      deadzoneDeg: clamp(Number(patch.deadzoneDeg ?? this.binding.deadzoneDeg), 0, 14),
    };
    this.saveBinding();
    return this.getBinding();
  }

  public applyPreset(presetId: string): AxisBinding {
    const preset = AXIS_PRESETS.find((p) => p.id === presetId);
    if (!preset) return this.getBinding();
    return this.updateBinding(preset.patch);
  }

  public recenter(syncHost = false): void {
    this.refQuat = [...this.latestQuat];
    this.telemetry.rawDeg = { x: 0, y: 0, z: 0 };
    this.telemetry.mappedDeg = { pitch: 0, roll: 0, yaw: 0 };
    this.telemetry.norm = { pitch: 0, roll: 0, yaw: 0 };
    if (syncHost) {
      fetch('/api/solver/recenter', { method: 'POST' }).catch(() => {});
    }
  }

  /**
   * Release StickS3 autopilot override (e.g., when pilot manually selects PATROL).
   * StickS3 will re-engage seamlessly once tilted past ~10 deg.
   */
  public yieldToAutopilot(): void {
    this.engaged = false;
    this.telemetry.engaged = false;
  }

  public dispose(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // noop
      }
      this.ws = null;
    }
  }

  private connect(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      this.telemetry.wsConnected = true;
    };

    ws.onclose = () => {
      this.telemetry.wsConnected = false;
      this.telemetry.link = 'offline';
      this.telemetry.hz = 0;
      this.scheduleReconnect();
    };

    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        // noop
      }
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
        this.handleMessage(msg);
      } catch {
        // Ignore malformed packets
      }
    };
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 1600);
  }

  private handleMessage(msg: Record<string, unknown>): void {
    const evt = String(msg.event || '');

    if (evt === 'cloud_frame') {
      const nextQ = extractQuat(msg);
      if (nextQ) {
        this.latestQuat = nextQ;
        if (!this.hasPose) {
          this.refQuat = [...nextQ];
          this.hasPose = true;
          this.telemetry.hasPose = true;
        }
        this.lastPoseRxMs = performance.now();
      }
      if (typeof msg.hz === 'number') this.telemetry.hz = Math.round(msg.hz);
      if (typeof msg.still === 'number' || typeof msg.still === 'boolean') {
        this.resting = Boolean(msg.still);
        this.telemetry.resting = this.resting;
      } else if (typeof msg.resting === 'boolean') {
        this.resting = msg.resting;
        this.telemetry.resting = msg.resting;
      }
      return;
    }

    if (evt === 'status') {
      const serialOn = Boolean(msg.serial_connected);
      const udpOn = Boolean(msg.udp_connected);
      this.telemetry.link = serialOn ? 'usb' : udpOn ? 'wifi' : 'offline';
      const wifi = msg.wifi as Record<string, unknown> | undefined;
      if (wifi && typeof wifi.bat === 'number' && wifi.bat >= 0) {
        this.telemetry.battery = Math.round(wifi.bat);
      }
      return;
    }

    if (evt === 'solver_recentered' || evt === 'cloud_calibrated') {
      const frame = msg.frame as Record<string, unknown> | undefined;
      const nextQ = extractQuat(frame);
      if (nextQ) {
        this.latestQuat = nextQ;
      }
      this.recenter(false);
      this.callbacks.onCalibrated?.();
      return;
    }

    if (evt === 'btn_fire') {
      // V5.1 firmware: 0ms latency single press of front center blue button
      this.telemetry.lastBtnPulseMs = performance.now();
      this.callbacks.onFire();
      return;
    }

    if (evt === 'btn_boost') {
      // V5.1 firmware: explicit double-tap of front center blue button
      this.telemetry.lastBtnPulseMs = performance.now();
      this.callbacks.onToggleBoost();
      return;
    }

    if (evt === 'cloud_state') {
      // Backward compatibility with V4.2 firmware front center button
      const now = performance.now();
      this.telemetry.lastBtnPulseMs = now;
      this.callbacks.onFire();
      if (this.lastLegacyTapMs > 0 && now - this.lastLegacyTapMs <= LEGACY_DOUBLE_TAP_MS) {
        this.lastLegacyTapMs = 0;
        this.callbacks.onToggleBoost();
      } else {
        this.lastLegacyTapMs = now;
      }
    }
  }

  /**
   * Compute live stick/attitude flight input from the latest authoritative StickS3 quaternion.
   * Called once per animation frame inside `gatherControlInput()`.
   */
  public sampleFlightInput(acPitch: number, acRoll: number): StickFlightSample {
    const idle: StickFlightSample = {
      active: false,
      overrideAutopilot: false,
      pitch: 0,
      roll: 0,
      yaw: 0,
    };

    const now = performance.now();
    const fresh = this.hasPose && now - this.lastPoseRxMs < 1500;
    if (!fresh) {
      this.telemetry.hz = 0;
      return idle;
    }

    // Body-local quaternion relative to level reference, converted to Y-up cockpit axes
    const qRelZ = quatMul(quatConj(this.refQuat), this.latestQuat);
    const qRelY = quatNorm(quatMul(quatMul(Q_Z2Y, qRelZ), Q_Y2Z));
    const rawDeg = quatToRotVecDeg(qRelY);
    this.telemetry.rawDeg = rawDeg;

    const b = this.binding;
    const rawPitch = rawDeg[b.pitchSrc] * (b.pitchInvert ? -1 : 1);
    const rawRoll = rawDeg[b.rollSrc] * (b.rollInvert ? -1 : 1);
    const rawYaw = rawDeg[b.yawSrc] * (b.yawInvert ? -1 : 1);

    this.telemetry.mappedDeg = { pitch: rawPitch, roll: rawRoll, yaw: rawYaw };

    const normPitch = applyDeadzoneNorm(rawPitch, b.deadzoneDeg, b.maxTiltDeg);
    const normRoll = applyDeadzoneNorm(rawRoll, b.deadzoneDeg, b.maxTiltDeg);
    const normYaw = applyDeadzoneNorm(rawYaw, b.deadzoneDeg, b.maxTiltDeg);
    this.telemetry.norm = { pitch: normPitch, roll: normRoll, yaw: normYaw };

    if (!b.enabled) {
      return idle;
    }

    const peakDeg = Math.max(Math.abs(rawPitch), Math.abs(rawRoll), Math.abs(rawYaw));
    // Engage immediately as soon as pilot tilts StickS3 away from level reference
    if (!this.engaged && peakDeg > Math.max(7.5, b.deadzoneDeg + 4)) {
      this.engaged = true;
    }
    this.telemetry.engaged = this.engaged;

    if (!this.engaged) {
      return idle;
    }

    if (b.controlStyle === 'ATTITUDE') {
      // Attitude-follow FBW: hand angle maps to aircraft pitch & bank; level hand auto-levels wings!
      const pitchGain = 48 / Math.max(15, b.maxTiltDeg);
      const rollGain = 62 / Math.max(15, b.maxTiltDeg);
      const targetPitch = clamp(
        (Math.abs(rawPitch) <= b.deadzoneDeg ? 0 : rawPitch) * DEG2RAD * pitchGain,
        -1.12,
        1.12
      );
      const targetRoll = clamp(
        (Math.abs(rawRoll) <= b.deadzoneDeg ? 0 : rawRoll) * DEG2RAD * rollGain,
        -1.22,
        1.22
      );

      // Smooth, progressive FBW pitch & roll tracking (prevents small wrist tilts from slamming max G!)
      const cosR = Math.cos(acRoll);
      const bankComp = Math.abs(cosR) > 0.65 ? cosR : cosR >= 0 ? 0.65 : -0.65;
      const pitchErr = targetPitch - acPitch;
      const pitchCmd = clamp((pitchErr * 1.45) / bankComp, -1, 1);
      const rollCmd = clamp((targetRoll - acRoll) * 1.85, -1, 1);
      const yawCmd = clamp(normYaw * 1.1, -1, 1);

      return {
        active: true,
        overrideAutopilot: true,
        pitch: pitchCmd,
        roll: rollCmd,
        yaw: yawCmd,
      };
    }

    // HOTAS rate-stick mode: smooth quadratic response curve for fine center + crisp rolls/loops
    const shape = (v: number) => Math.sign(v) * (0.45 * Math.abs(v) + 0.55 * v * v);
    const pitchCmd = shape(normPitch);
    const rollCmd = shape(normRoll);
    const yawCmd = shape(normYaw);

    return {
      active: Math.abs(pitchCmd) > 0.005 || Math.abs(rollCmd) > 0.005 || Math.abs(yawCmd) > 0.005,
      overrideAutopilot:
        Math.abs(pitchCmd) > 0.04 || Math.abs(rollCmd) > 0.04 || Math.abs(yawCmd) > 0.04,
      pitch: pitchCmd,
      roll: rollCmd,
      yaw: yawCmd,
    };
  }
}
