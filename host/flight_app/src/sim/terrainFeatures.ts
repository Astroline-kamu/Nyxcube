import type { Vec3 } from '../types';

/**
 * Deterministic 3D Alpine Mountain Range, Winding Canyon, Natural Rock Arches,
 * and Fly-Through Mountain Cave Tunnels.
 *
 * World coordinates: +X East, +Y Up (meters MSL), +Z North.
 * Designed so the pilot spawns at ~1150m flying straight into a dramatic alpine
 * gorge flanked by 2800m–4200m jagged peaks, stone arches, and giant fly-through caverns.
 */

export interface MountainTunnel {
  id: string;
  name: string;
  kind: 'CAVERN' | 'ARCH';
  start: Vec3;
  end: Vec3;
  curveX: number;       // lateral bend amplitude (meters)
  curveY: number;       // vertical arch rise at midpoint (meters)
  radiusX: number;      // half-width of flyable bore (meters)
  radiusY: number;      // half-height of flyable bore (meters)
  overburdenAdd: number; // extra mountain massif height raised directly over cavern
  beaconColor: string;
}

export interface TunnelSample {
  center: Vec3;
  tangent: Vec3;
  right: Vec3;
  up: Vec3;
  rx: number;
  ry: number;
}

export interface TunnelProximity {
  tunnel: MountainTunnel;
  t: number;            // 0..1 along bore (<0 before entry, >1 after exit)
  insideLength: boolean;
  insideBore: boolean;
  nearPortal: boolean;
  center: Vec3;
  dx: number;           // lateral offset from centerline (m)
  dy: number;           // vertical offset from centerline (m)
  normR: number;        // elliptical radial distance (<=1 inside bore)
  floorY: number;
  ceilingY: number;
  distToStart: number;
  distToEnd: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function fract(v: number): number {
  return v - Math.floor(v);
}

/** Deterministic 2D hash in [0, 1) — identical math to GLSL terrain shader */
function hash21(ix: number, iz: number): number {
  return fract(Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123);
}

/** Smooth 2D value noise in [0, 1] */
function vnoise2(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash21(ix, iz);
  const b = hash21(ix + 1, iz);
  const c = hash21(ix, iz + 1);
  const d = hash21(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

/**
 * 4-octave rotated ridged multifractal noise (breaks all axis/grid periodicity!).
 * Uses exact (0.8, -0.6; 0.6, 0.8) Pythagorean rotation between octaves.
 */
function ridgedFbm(xIn: number, zIn: number): number {
  let x = xIn;
  let z = zIn;
  let sum = 0;
  let amp = 0.56;
  let weight = 1.0;

  for (let i = 0; i < 4; i++) {
    let n = 1.0 - Math.abs(vnoise2(x, z) * 2.0 - 1.0);
    n = n * n * weight;
    weight = clamp(n * 1.45, 0.25, 1.0);
    sum += n * amp;

    // Rotate & scale for next octave (zero parallel ridge bands!)
    const nx = (x * 0.8 - z * 0.6) * 2.07 + 17.3;
    const nz = (x * 0.6 + z * 0.8) * 2.07 - 11.9;
    x = nx;
    z = nz;
    amp *= 0.48;
  }
  return sum;
}

/** Smooth 3-octave macro continent/basin noise in [0, 1] */
function macroFbm(xIn: number, zIn: number): number {
  let x = xIn;
  let z = zIn;
  let sum = 0;
  let amp = 0.55;
  for (let i = 0; i < 3; i++) {
    sum += vnoise2(x, z) * amp;
    const nx = (x * 0.8 - z * 0.6) * 2.03 + 7.1;
    const nz = (x * 0.6 + z * 0.8) * 2.03 + 13.7;
    x = nx;
    z = nz;
    amp *= 0.48;
  }
  return clamp(sum, 0, 1);
}

/**
 * Winding main alpine canyon centerline X(z).
 * Keeps a scenic navigable river gorge meandering northward while sheer mountain
 * ridges soar on both sides.
 */
export function getCanyonCenterX(z: number): number {
  return (
    Math.sin(z * 0.00021) * 1650 +
    Math.sin(z * 0.00049 + 0.9) * 520
  );
}

/**
 * Curated set of giant fly-through mountain caverns and canyon stone arches
 * positioned right along the main canyon & surrounding alpine valleys.
 */
export const MOUNTAIN_TUNNELS: MountainTunnel[] = [
  // 1. First landmark straight ahead of spawn (-4600 -> -2100): giant stone arch rooted in gorge floor!
  {
    id: 'ARCH_DRAGON',
    name: '龙门石拱 DRAGON ARCH',
    kind: 'ARCH',
    start: { x: getCanyonCenterX(-2350), y: 540, z: -2350 },
    end: { x: getCanyonCenterX(-1700), y: 550, z: -1700 },
    curveX: 0,
    curveY: 22,
    radiusX: 480,
    radiusY: 390,
    overburdenAdd: 0,
    beaconColor: '#58f0ff',
  },
  // 2. Iconic 2.9km fly-through mountain tunnel directly ahead through a 3200m alpine massif!
  {
    id: 'CAVERN_VALKYRIE',
    name: '瓦尔基里山洞 VALKYRIE CAVERN',
    kind: 'CAVERN',
    start: { x: getCanyonCenterX(900), y: 495, z: 900 },
    end: { x: getCanyonCenterX(3750), y: 530, z: 3750 },
    curveX: 280,
    curveY: 75,
    radiusX: 345,
    radiusY: 270,
    overburdenAdd: 2850,
    beaconColor: '#58f0ff',
  },
  // 3. Second giant stone arch beyond Valkyrie Cavern exit!
  {
    id: 'ARCH_RIFT',
    name: '裂谷天桥 RIFT ARCH',
    kind: 'ARCH',
    start: { x: getCanyonCenterX(5450), y: 560, z: 5450 },
    end: { x: getCanyonCenterX(6060), y: 560, z: 6060 },
    curveX: 0,
    curveY: 26,
    radiusX: 460,
    radiusY: 380,
    overburdenAdd: 0,
    beaconColor: '#ffba42',
  },
  // 4. Deep high-speed alpine cavern further north
  {
    id: 'CAVERN_FROST',
    name: '霜脊隧道 FROST SPINE TUNNEL',
    kind: 'CAVERN',
    start: { x: getCanyonCenterX(8600), y: 525, z: 8600 },
    end: { x: getCanyonCenterX(11600), y: 565, z: 11600 },
    curveX: -320,
    curveY: 85,
    radiusX: 340,
    radiusY: 270,
    overburdenAdd: 2950,
    beaconColor: '#4effb4',
  },
  // 5. East Mountain Range Cross-Cavern (high alpine pass tunnel)
  {
    id: 'CAVERN_EAST_PASS',
    name: '东岳穿山洞 EAST MASSIF BORE',
    kind: 'CAVERN',
    start: { x: 4600, y: 1120, z: 1800 },
    end: { x: 7400, y: 1160, z: 3600 },
    curveX: 210,
    curveY: 65,
    radiusX: 330,
    radiusY: 260,
    overburdenAdd: 2650,
    beaconColor: '#ffba42',
  },
  // 6. West Ridge Cavern (for looping western dogfights)
  {
    id: 'CAVERN_WEST_ABYSS',
    name: '西渊溶洞 WEST ABYSS CAVERN',
    kind: 'CAVERN',
    start: { x: -5800, y: 1020, z: 6400 },
    end: { x: -4900, y: 980, z: 3500 },
    curveX: -230,
    curveY: 60,
    radiusX: 335,
    radiusY: 265,
    overburdenAdd: 2700,
    beaconColor: '#9a8cff',
  },
  // 7. Southern Canyon Arch (great on return approach!)
  {
    id: 'ARCH_SOUTH',
    name: '南峡石门 SOUTH GATE ARCH',
    kind: 'ARCH',
    start: { x: getCanyonCenterX(-6400), y: 530, z: -6400 },
    end: { x: getCanyonCenterX(-5820), y: 540, z: -5820 },
    curveX: 0,
    curveY: 20,
    radiusX: 460,
    radiusY: 385,
    overburdenAdd: 0,
    beaconColor: '#58f0ff',
  },
];

/**
 * Sample tunnel centerline, tangent, right, up and local bore radius at parameter t in [0, 1].
 */
export function sampleTunnel(tunnel: MountainTunnel, t: number): TunnelSample {
  const ct = clamp(t, 0, 1);
  const dx = tunnel.end.x - tunnel.start.x;
  const dy = tunnel.end.y - tunnel.start.y;
  const dz = tunnel.end.z - tunnel.start.z;
  const horizLen = Math.hypot(dx, dz) || 1;
  // Horizontal perpendicular right vector for lateral bend
  const perpX = dz / horizLen;
  const perpZ = -dx / horizLen;

  const bend = Math.sin(ct * Math.PI);
  const dBend = Math.cos(ct * Math.PI) * Math.PI;

  const center: Vec3 = {
    x: tunnel.start.x + dx * ct + perpX * tunnel.curveX * bend,
    y: tunnel.start.y + dy * ct + tunnel.curveY * bend,
    z: tunnel.start.z + dz * ct + perpZ * tunnel.curveX * bend,
  };

  const tx = dx + perpX * tunnel.curveX * dBend;
  const ty = dy + tunnel.curveY * dBend;
  const tz = dz + perpZ * tunnel.curveX * dBend;
  const tLen = Math.hypot(tx, ty, tz) || 1;
  const tangent: Vec3 = { x: tx / tLen, y: ty / tLen, z: tz / tLen };

  // Orthonormal right & up frame (world up = +Y): up = tangent x right -> up.y > 0!
  const rx0 = tangent.z;
  const rz0 = -tangent.x;
  const rLen = Math.hypot(rx0, rz0) || 1;
  const right: Vec3 = { x: rx0 / rLen, y: 0, z: rz0 / rLen };
  const up: Vec3 = {
    x: tangent.y * right.z - tangent.z * right.y,
    y: tangent.z * right.x - tangent.x * right.z,
    z: tangent.x * right.y - tangent.y * right.x,
  };

  // Slight organic widening near cavern portals
  const mouthFlare = tunnel.kind === 'CAVERN' ? 1 + 0.14 * Math.pow(Math.abs(ct - 0.5) * 2, 3) : 1;
  return {
    center,
    tangent,
    right,
    up,
    rx: tunnel.radiusX * mouthFlare,
    ry: tunnel.radiusY * mouthFlare,
  };
}

/**
 * Evaluate how strongly a point (x, z) sits over a cavern massif (raising an imposing
 * mountain peak right over the tunnel so the cave truly punches THROUGH a mountain!)
 * and whether (x, z) is right at a tunnel mouth (for portal carving).
 */
function cavernOverburdenAt(x: number, z: number): number {
  let add = 0;
  for (let i = 0; i < MOUNTAIN_TUNNELS.length; i++) {
    const tnl = MOUNTAIN_TUNNELS[i];
    if (tnl.kind !== 'CAVERN' || tnl.overburdenAdd <= 0) continue;

    // Quick AABB reject
    const minX = Math.min(tnl.start.x, tnl.end.x) - 2400;
    const maxX = Math.max(tnl.start.x, tnl.end.x) + 2400;
    const minZ = Math.min(tnl.start.z, tnl.end.z) - 2400;
    const maxZ = Math.max(tnl.start.z, tnl.end.z) + 2400;
    if (x < minX || x > maxX || z < minZ || z > maxZ) continue;

    const dx = tnl.end.x - tnl.start.x;
    const dz = tnl.end.z - tnl.start.z;
    const lenSq = dx * dx + dz * dz || 1;
    const projT = ((x - tnl.start.x) * dx + (z - tnl.start.z) * dz) / lenSq;
    if (projT < -0.25 || projT > 1.25) continue;

    const sample = sampleTunnel(tnl, clamp(projT, 0, 1));
    const latDist = Math.hypot(x - sample.center.x, z - sample.center.z);
    // Longitudinal dome profile: steep cliff mountain rising right over & immediately behind portals
    const alongMask = smoothstep(-0.04, 0.13, projT) * smoothstep(1.04, 0.87, projT);
    const latMask = 1 - smoothstep(tnl.radiusX * 0.5, tnl.radiusX * 5.8, latDist);

    // Add jagged ridge variation on top of the mountain massif
    const crag = 0.78 + 0.34 * Math.abs(Math.sin(x * 0.0011 + z * 0.0009)) + 0.16 * Math.cos(x * 0.0023 - z * 0.0019);
    const massif = tnl.overburdenAdd * alongMask * latMask * crag;
    if (massif > add) add = massif;
  }
  return add;
}

/**
 * Returns true if a ground vertex (x, z) lies inside a cavern portal cutout zone so the
 * surface mesh cleanly parts around the open cave mouth instead of blocking it.
 */
export function isInsidePortalMouth(x: number, z: number): boolean {
  for (let i = 0; i < MOUNTAIN_TUNNELS.length; i++) {
    const tnl = MOUNTAIN_TUNNELS[i];
    if (tnl.kind !== 'CAVERN') continue;
    const dStart = Math.hypot(x - tnl.start.x, z - tnl.start.z);
    if (dStart < tnl.radiusX * 1.05) return true;
    const dEnd = Math.hypot(x - tnl.end.x, z - tnl.end.z);
    if (dEnd < tnl.radiusX * 1.05) return true;
  }
  return false;
}

/**
 * Organic domain-warped tectonic alpine mountain heightfield (meters MSL).
 * Replaces periodic sine lattices with rotated non-repeating ridged multifractal FBM:
 * produces broad open basins & foothills, sweeping curved mountain chains, isolated
 * towering hero peaks (~4500m), a meandering canyon gorge, and massive mountains over caves.
 */
export function getAlpineTerrainHeight(x: number, z: number): number {
  const canyonX = getCanyonCenterX(z);
  const distFromCanyon = Math.abs(x - canyonX);

  // Winding canyon gorge: navigable floor near center, steep organic cliff walls outside
  const canyonWall = smoothstep(540, 2200, distFromCanyon);

  // Small airbase apron behind spawn around (cx(-9200), -9200)
  const baseDist = Math.hypot((x - getCanyonCenterX(-9200)) / 950, (z + 9200) / 2100);
  const baseMask = smoothstep(0.6, 1.35, baseDist);

  // 1) Low-frequency domain warp bends ridges into natural sweeping tectonic chains!
  const warpX = (vnoise2(x * 0.000085 + 3.1, z * 0.000085 - 1.7) - 0.5) * 4200;
  const warpZ = (vnoise2(x * 0.000085 - 5.4, z * 0.000085 + 4.2) - 0.5) * 4200;
  const wx = x + warpX;
  const wz = z + warpZ;

  // 2) Macro biome mask: mixes wide flat basins/plateaus, rolling foothills & towering massifs!
  const macro = macroFbm(wx * 0.000058 + 2.4, wz * 0.000058 - 3.8);
  const massifMask = smoothstep(0.24, 0.78, macro);
  const heroPeakMask = smoothstep(0.62, 0.94, macro);

  // 3) 4-octave rotated ridged multifractal alpine peaks (zero egg-carton regularity!)
  const ridges = ridgedFbm(wx * 0.000145, wz * 0.000145);
  const foothills = macroFbm(x * 0.00024 + 9.2, z * 0.00024 - 6.1) * 520;
  const alpineMass =
    foothills +
    ridges * (750 + massifMask * 2550) +
    Math.pow(clamp(ridges, 0, 1.4), 2.1) * heroPeakMask * 1950;

  // Steep irregular canyon rim escarpment framing the gorge
  const rimNoise = 0.45 + 0.95 * vnoise2(x * 0.00042 + 1.2, z * 0.00042 - 2.3);
  const rimCliff = smoothstep(480, 1550, distFromCanyon) * (540 * rimNoise);

  // Mountain overburden sitting directly over fly-through caverns
  const cavernPeak = cavernOverburdenAt(x, z);

  const floorH = 240 + (vnoise2(x * 0.0004, z * 0.0004) - 0.5) * 70;
  const raw = floorH + (alpineMass * canyonWall + rimCliff) * baseMask + cavernPeak;

  return Math.max(120, raw);
}

/**
 * Query aircraft proximity to all mountain tunnels & rock arches for fly-through physics,
 * tunnel interior lighting, HUD cues, and cavern wall collision protection.
 */
export function queryTunnelAt(pos: Vec3): TunnelProximity | null {
  let best: TunnelProximity | null = null;
  let bestMetric = Infinity;

  for (let i = 0; i < MOUNTAIN_TUNNELS.length; i++) {
    const tnl = MOUNTAIN_TUNNELS[i];
    const dx = tnl.end.x - tnl.start.x;
    const dy = tnl.end.y - tnl.start.y;
    const dz = tnl.end.z - tnl.start.z;
    const lenSq = dx * dx + dy * dy + dz * dz || 1;

    const rawT = ((pos.x - tnl.start.x) * dx + (pos.y - tnl.start.y) * dy + (pos.z - tnl.start.z) * dz) / lenSq;
    if (rawT < -0.35 || rawT > 1.35) continue;

    const clampedT = clamp(rawT, 0, 1);
    const s = sampleTunnel(tnl, clampedT);
    const relX = pos.x - s.center.x;
    const relY = pos.y - s.center.y;
    const relZ = pos.z - s.center.z;

    const lat = relX * s.right.x + relY * s.right.y + relZ * s.right.z;
    const vert = relX * s.up.x + relY * s.up.y + relZ * s.up.z;
    const normR = Math.hypot(lat / s.rx, vert / s.ry);

    const insideLength = rawT >= -0.02 && rawT <= 1.02;
    const insideBore = insideLength && normR <= 1.18;
    const distToStart = Math.hypot(pos.x - tnl.start.x, pos.y - tnl.start.y, pos.z - tnl.start.z);
    const distToEnd = Math.hypot(pos.x - tnl.end.x, pos.y - tnl.end.y, pos.z - tnl.end.z);
    const nearPortal = Math.min(distToStart, distToEnd) < 620 && normR < 1.35;

    const metric = insideBore ? normR : normR + 10 + Math.min(distToStart, distToEnd) * 0.001;
    if (metric < bestMetric) {
      bestMetric = metric;
      best = {
        tunnel: tnl,
        t: rawT,
        insideLength,
        insideBore,
        nearPortal,
        center: s.center,
        dx: lat,
        dy: vert,
        normR,
        floorY: s.center.y - s.ry,
        ceilingY: s.center.y + s.ry,
        distToStart,
        distToEnd,
      };
    }
  }

  return best;
}
