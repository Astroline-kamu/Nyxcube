import type { AircraftState, OpticsMode, Vec3, WorldState } from '../types';
import { clamp, getTerrainHeight, worldToCam } from '../sim/flightSim';
import {
  getCanyonCenterX,
  isInsidePortalMouth,
  MOUNTAIN_TUNNELS,
  MountainTunnel,
  queryTunnelAt,
  sampleTunnel,
} from '../sim/terrainFeatures';
import type { CameraProjection } from './canopyRenderer';
import { projectCamPoint } from './canopyRenderer';

export interface TerrainPalette {
  gridColor: string;
  gridAlpha: number;
  ridgeHighlight: string;
  lidarColor: string;
}

// Normalized directional sunlight matching the warm dusk/day sun in canopyRenderer
const SUN_X = 0.34;
const SUN_Y = 0.44;
const SUN_Z = 0.83;

const Z_NEAR = 18;

interface ProjectedNode {
  x: number;
  y: number;
  wx: number;
  wy: number;
  wz: number;
  zCam: number;
  portalCut: boolean;
}

/**
 * Clip a 3D camera-space polygon against the near plane z = Z_NEAR and project to screen 2D.
 * Ensures mountain cave walls and arches glide smoothly past the windshield edges with zero popping.
 */
function clipAndProjectPoly(
  camPts: Vec3[],
  proj: CameraProjection
): { x: number; y: number }[] | null {
  const clipped: Vec3[] = [];
  const n = camPts.length;
  for (let i = 0; i < n; i++) {
    const a = camPts[i];
    const b = camPts[(i + 1) % n];
    const aIn = a.z >= Z_NEAR;
    const bIn = b.z >= Z_NEAR;
    if (aIn) clipped.push(a);
    if (aIn !== bIn) {
      const t = (Z_NEAR - a.z) / (b.z - a.z);
      clipped.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: Z_NEAR,
      });
    }
  }
  if (clipped.length < 3) return null;

  const out: { x: number; y: number }[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < clipped.length; i++) {
    const c = clipped[i];
    const invZ = proj.focal / c.z;
    const sx = proj.cx + c.x * invZ;
    const sy = proj.cy - c.y * invZ;
    out.push({ x: sx, y: sy });
    if (sx < minX) minX = sx;
    if (sx > maxX) maxX = sx;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
  }

  if (maxX < -160 || minX > proj.width + 160 || maxY < -160 || minY > proj.height + 160) {
    return null;
  }
  return out;
}

function drawProjectedPoly(
  ctx: CanvasRenderingContext2D,
  pts: { x: number; y: number }[],
  fill: string,
  stroke?: string,
  lineWidth = 0.6
): void {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/**
 * 1. Distant 360-degree layered alpine mountain skyline (24km & 38km silhouette bands)
 * so towering snow-capped mountain ranges frame the entire horizon in every direction.
 */
export function renderDistantMountainRange(
  ctx: CanvasRenderingContext2D,
  ac: AircraftState,
  optics: OpticsMode,
  proj: CameraProjection
): void {
  const layers = [
    { dist: 38000, scale: 1.18, dusk: 'rgba(13, 21, 42, 0.88)', rim: 'rgba(130, 178, 255, 0.36)', day: 'rgba(38, 66, 98, 0.84)', nvg: 'rgba(6, 32, 16, 0.86)', flir: 'rgba(28, 35, 45, 0.86)' },
    { dist: 24500, scale: 1.0, dusk: 'rgba(10, 18, 34, 0.94)', rim: 'rgba(244, 146, 102, 0.34)', day: 'rgba(26, 52, 78, 0.92)', nvg: 'rgba(4, 24, 12, 0.92)', flir: 'rgba(20, 26, 35, 0.92)' },
  ];

  const samples = 56;
  const spanRad = 1.28; // wide enough to cover rolled 16:9 corners

  for (const layer of layers) {
    const ridgePts: { x: number; y: number }[] = [];
    const basePts: { x: number; y: number }[] = [];

    for (let i = 0; i <= samples; i++) {
      const relAz = ((i / samples) * 2 - 1) * spanRad;
      const az = ac.heading + relAz;
      const wx = ac.pos.x + Math.sin(az) * layer.dist;
      const wz = ac.pos.z + Math.cos(az) * layer.dist;
      const peakH =
        getTerrainHeight(wx, wz) * layer.scale +
        Math.pow(1 - Math.abs(Math.sin(az * 9.5 + layer.dist * 0.0001)), 2) * 980 +
        420;

      const pTop = projectCamPoint(worldToCam({ x: wx, y: peakH, z: wz }, ac), proj);
      const pBot = projectCamPoint(worldToCam({ x: wx, y: -1200, z: wz }, ac), proj);
      if (pTop && pBot) {
        ridgePts.push(pTop);
        basePts.push(pBot);
      }
    }

    if (ridgePts.length < 4) continue;

    ctx.beginPath();
    ctx.moveTo(ridgePts[0].x, ridgePts[0].y);
    for (let i = 1; i < ridgePts.length; i++) {
      ctx.lineTo(ridgePts[i].x, ridgePts[i].y);
    }
    for (let i = basePts.length - 1; i >= 0; i--) {
      ctx.lineTo(basePts[i].x, basePts[i].y);
    }
    ctx.closePath();

    ctx.fillStyle =
      optics === 'NVG'
        ? layer.nvg
        : optics === 'FLIR'
        ? layer.flir
        : optics === 'DAY'
        ? layer.day
        : layer.dusk;
    ctx.fill();

    // Glowing snow/atmospheric skyline ridge stroke
    ctx.beginPath();
    ctx.moveTo(ridgePts[0].x, ridgePts[0].y);
    for (let i = 1; i < ridgePts.length; i++) {
      ctx.lineTo(ridgePts[i].x, ridgePts[i].y);
    }
    ctx.strokeStyle =
      optics === 'NVG'
        ? 'rgba(85, 255, 175, 0.35)'
        : optics === 'FLIR'
        ? 'rgba(220, 236, 255, 0.28)'
        : optics === 'DAY'
        ? 'rgba(185, 236, 255, 0.45)'
        : layer.rim;
    ctx.lineWidth = 1.05;
    ctx.stroke();
  }
}

/**
 * Compute Lambert sun-shaded RGB fill color for a 3D alpine terrain triangle.
 */
function shadeAlpineTriangle(
  a: ProjectedNode,
  b: ProjectedNode,
  c: ProjectedNode,
  optics: OpticsMode,
  lidarWaveZ: number,
  fog: number
): { fill: string; stroke: string | null; lineWidth: number } {
  // Compute world-space triangle normal (e1 x e2), ensuring Y points upward
  const e1x = b.wx - a.wx;
  const e1y = b.wy - a.wy;
  const e1z = b.wz - a.wz;
  const e2x = c.wx - a.wx;
  const e2y = c.wy - a.wy;
  const e2z = c.wz - a.wz;

  let nx = e1y * e2z - e1z * e2y;
  let ny = e1z * e2x - e1x * e2z;
  let nz = e1x * e2y - e1y * e2x;
  if (ny < 0) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  const nLen = Math.hypot(nx, ny, nz) || 1;
  nx /= nLen;
  ny /= nLen;
  nz /= nLen;

  const avgH = (a.wy + b.wy + c.wy) / 3;
  const avgZ = (a.zCam + b.zCam + c.zCam) / 3;
  const sunDot = clamp(nx * SUN_X + ny * SUN_Y + nz * SUN_Z, -0.35, 1.0);
  const light = clamp(0.28 + sunDot * 0.78, 0.14, 1.12);
  const steep = clamp(1 - ny, 0, 1); // 0 = flat valley, 1 = sheer vertical cliff
  const elevNorm = clamp((avgH - 260) / 2900, 0, 1);
  const snowMask = clamp((avgH - 1950) / 950 - steep * 0.42, 0, 1);
  const isRiver = avgH < 305 && steep < 0.18;
  const lidarHit = Math.exp(-Math.pow((avgZ - lidarWaveZ) / 1450, 2));

  let r: number;
  let g: number;
  let bl: number;

  if (optics === 'NVG') {
    const base = (16 + elevNorm * 78 + snowMask * 48) * light + lidarHit * 38;
    r = Math.round(clamp(base * 0.14, 0, 255));
    g = Math.round(clamp(base * 1.15, 0, 255));
    bl = Math.round(clamp(base * 0.48, 0, 255));
  } else if (optics === 'FLIR') {
    const base = (24 + elevNorm * 95 + steep * 28 + snowMask * 45) * light + lidarHit * 24;
    r = Math.round(clamp(base, 0, 255));
    g = Math.round(clamp(base + 5, 0, 255));
    bl = Math.round(clamp(base + 12, 0, 255));
  } else if (optics === 'DAY') {
    if (isRiver) {
      r = Math.round(14 + light * 22);
      g = Math.round(58 + light * 56 + lidarHit * 30);
      bl = Math.round(88 + light * 74 + lidarHit * 36);
    } else {
      // Alpine slate rock + mossy foothills + crisp white snow caps
      const rockR = 38 + steep * 34 + elevNorm * 32;
      const rockG = 56 + (1 - steep) * 22 + elevNorm * 28;
      const rockB = 74 + elevNorm * 40;
      r = Math.round(clamp((rockR * (1 - snowMask) + 215 * snowMask) * light + lidarHit * 18, 0, 255));
      g = Math.round(clamp((rockG * (1 - snowMask) + 232 * snowMask) * light + lidarHit * 38, 0, 255));
      bl = Math.round(clamp((rockB * (1 - snowMask) + 250 * snowMask) * light + lidarHit * 44, 0, 255));
    }
  } else {
    // DUSK: Star Citizen / Ace Combat Twilight Alpine Palette!
    // Deep indigo shadowed cliffs + warm coral-amber sunlit mountain faces + glowing icy snow peaks
    if (isRiver) {
      r = Math.round(8 + light * 16 + lidarHit * 18);
      g = Math.round(32 + light * 48 + lidarHit * 58);
      bl = Math.round(58 + light * 74 + lidarHit * 68);
    } else {
      const warmSun = clamp(sunDot, 0, 1);
      const baseR = 14 + elevNorm * 38 + steep * 20 + warmSun * 54;
      const baseG = 22 + elevNorm * 40 + steep * 14 + warmSun * 30;
      const baseB = 42 + elevNorm * 62 + steep * 18 + warmSun * 22;
      r = Math.round(clamp((baseR * (1 - snowMask) + 172 * snowMask) * light + lidarHit * 16, 0, 255));
      g = Math.round(clamp((baseG * (1 - snowMask) + 208 * snowMask) * light + lidarHit * 58, 0, 255));
      bl = Math.round(clamp((baseB * (1 - snowMask) + 245 * snowMask) * light + lidarHit * 74, 0, 255));
    }
  }

  const alpha = clamp(0.95 * fog + 0.08, 0.14, 0.98);
  const fill = `rgba(${r},${g},${bl},${alpha.toFixed(2)})`;

  // Crisp holographic contour/ridge edge stroke only on LIDAR pulse, sharp ridges, or close cliffs
  let stroke: string | null = null;
  let lineWidth = 0.5;
  if (lidarHit > 0.34) {
    const aL = clamp(fog * lidarHit * 0.82, 0.08, 0.8);
    stroke = optics === 'NVG' ? `rgba(120,255,195,${aL.toFixed(2)})` : `rgba(88,245,255,${aL.toFixed(2)})`;
    lineWidth = 0.85;
  } else if (snowMask > 0.25 || (steep > 0.35 && fog > 0.28)) {
    const aR = clamp(fog * (0.14 + snowMask * 0.28 + steep * 0.16), 0.05, 0.42);
    stroke =
      optics === 'NVG'
        ? `rgba(110,255,185,${aR.toFixed(2)})`
        : optics === 'DAY'
        ? `rgba(190,235,255,${aR.toFixed(2)})`
        : `rgba(132,212,255,${aR.toFixed(2)})`;
    lineWidth = 0.55;
  } else if (fog > 0.42) {
    const aG = clamp(fog * 0.11, 0.03, 0.14);
    stroke = optics === 'NVG' ? `rgba(60,220,140,${aG.toFixed(2)})` : `rgba(74,196,240,${aG.toFixed(2)})`;
    lineWidth = 0.4;
  }

  return { fill, stroke, lineWidth };
}

/**
 * Render one world-locked axis-aligned alpine grid patch using exact O(N) 4-quadrant
 * back-to-front painter's traversal (zero diagonal cell collapse, zero sorting overhead!).
 */
function renderTerrainBand(
  ctx: CanvasRenderingContext2D,
  ac: AircraftState,
  optics: OpticsMode,
  lidarWaveZ: number,
  proj: CameraProjection,
  step: number,
  radiusCells: number,
  skipInnerDist: number
): void {
  const baseIx = Math.round(ac.pos.x / step);
  const baseIz = Math.round(ac.pos.z / step);
  const size = radiusCells * 2 + 1;
  const maxDist = radiusCells * step;

  const nodes: (ProjectedNode | null)[] = new Array(size * size).fill(null);

  for (let dz = -radiusCells; dz <= radiusCells; dz++) {
    const gz = dz + radiusCells;
    const wz = (baseIz + dz) * step;
    for (let dx = -radiusCells; dx <= radiusCells; dx++) {
      const gx = dx + radiusCells;
      const wx = (baseIx + dx) * step;
      const wy = getTerrainHeight(wx, wz);
      const cam = worldToCam({ x: wx, y: wy, z: wz }, ac);
      if (cam.z < 55) continue;
      const pt = projectCamPoint(cam, proj);
      if (!pt) continue;
      nodes[gz * size + gx] = {
        x: pt.x,
        y: pt.y,
        wx,
        wy,
        wz,
        zCam: cam.z,
        portalCut: skipInnerDist === 0 && isInsidePortalMouth(wx, wz),
      };
    }
  }

  const drawCell = (gx: number, gz: number) => {
    const p00 = nodes[gz * size + gx];
    const p10 = nodes[gz * size + gx + 1];
    const p11 = nodes[(gz + 1) * size + gx + 1];
    const p01 = nodes[(gz + 1) * size + gx];
    if (!p00 || !p10 || !p11 || !p01) return;

    // Leave open cave mouths carved cleanly in the mountain surface!
    if (p00.portalCut || p10.portalCut || p11.portalCut || p01.portalCut) return;

    // Skip inner cells when rendering the coarse outer ring so high-res canyon ring owns near field
    if (skipInnerDist > 0) {
      const midX = (p00.wx + p11.wx) * 0.5;
      const midZ = (p00.wz + p11.wz) * 0.5;
      if (Math.abs(midX - ac.pos.x) < skipInnerDist && Math.abs(midZ - ac.pos.z) < skipInnerDist) {
        return;
      }
    }

    const minX = Math.min(p00.x, p10.x, p11.x, p01.x);
    const maxX = Math.max(p00.x, p10.x, p11.x, p01.x);
    const minY = Math.min(p00.y, p10.y, p11.y, p01.y);
    const maxY = Math.max(p00.y, p10.y, p11.y, p01.y);
    if (maxX < -140 || minX > proj.width + 140 || maxY < -140 || minY > proj.height + 140) {
      return;
    }

    const avgZ = (p00.zCam + p10.zCam + p11.zCam + p01.zCam) * 0.25;
    const fog = clamp(1 - avgZ / (maxDist * 1.12), 0.08, 1);

    // Split quad into 2 crisp 3D triangles for sharp alpine peak silhouettes & Lambert shading
    const tris: [ProjectedNode, ProjectedNode, ProjectedNode][] = [
      [p00, p10, p11],
      [p00, p11, p01],
    ];
    for (let t = 0; t < 2; t++) {
      const [a, b, c] = tris[t];
      const sh = shadeAlpineTriangle(a, b, c, optics, lidarWaveZ, fog);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.closePath();
      ctx.fillStyle = sh.fill;
      ctx.fill();
      if (sh.stroke) {
        ctx.strokeStyle = sh.stroke;
        ctx.lineWidth = sh.lineWidth;
        ctx.stroke();
      }
    }
  };

  // Exact O(N) 4-quadrant painter's traversal marching strictly from outer edges toward camera cell!
  const mid = radiusCells;
  // Q1: dx >= 0, dz >= 0 (march far -> near)
  for (let gz = size - 2; gz >= mid; gz--) {
    for (let gx = size - 2; gx >= mid; gx--) drawCell(gx, gz);
  }
  // Q2: dx < 0, dz >= 0
  for (let gz = size - 2; gz >= mid; gz--) {
    for (let gx = 0; gx < mid; gx++) drawCell(gx, gz);
  }
  // Q3: dx >= 0, dz < 0
  for (let gz = 0; gz < mid; gz++) {
    for (let gx = size - 2; gx >= mid; gx--) drawCell(gx, gz);
  }
  // Q4: dx < 0, dz < 0
  for (let gz = 0; gz < mid; gz++) {
    for (let gx = 0; gx < mid; gx++) drawCell(gx, gz);
  }
}

/**
 * 2. Dual-LOD 3D Shaded Alpine Mountain & Canyon Mesh
 */
export function renderAlpineTerrainMesh(
  ctx: CanvasRenderingContext2D,
  ac: AircraftState,
  optics: OpticsMode,
  missionTime: number,
  _pal: TerrainPalette,
  proj: CameraProjection
): void {
  const lidarWaveZ = ((missionTime * 5400) % 24000) + 900;

  // Outer dramatic mountain range band (1150m grid out to ~19.5 km)
  renderTerrainBand(ctx, ac, optics, lidarWaveZ, proj, 1150, 17, 6600);

  // Inner high-detail alpine canyon & cliff band (480m grid out to ~7.6 km)
  renderTerrainBand(ctx, ac, optics, lidarWaveZ, proj, 480, 16, 0);
}

/**
 * Compute organic jagged rock arch ring points in camera space for a tunnel/arch cross-section.
 */
function buildTunnelRingCam(
  tnl: MountainTunnel,
  t: number,
  ringIdx: number,
  ac: AircraftState,
  scaleR = 1.0,
  jaggedAmp = 0.09
): Vec3[] {
  const s = sampleTunnel(tnl, t);
  const segs = 12; // 0..10 arch vault from right-bottom over top to left-bottom + floor
  const pts: Vec3[] = [];
  const seed = tnl.id.length * 1.3 + ringIdx * 1.9;

  for (let k = 0; k <= segs; k++) {
    const frac = k / segs;
    const ang = -0.06 * Math.PI + frac * 1.12 * Math.PI; // slight undercut into floor
    const crag =
      1 +
      Math.sin(ang * 5 + seed) * jaggedAmp +
      Math.cos(ang * 9 - seed * 0.7) * (jaggedAmp * 0.55);

    // Subtle hanging stalactite tooth dips along upper cavern crown
    const stalactite =
      tnl.kind === 'CAVERN' && frac > 0.25 && frac < 0.75 && (k + ringIdx) % 3 === 0
        ? -0.11 * Math.sin(frac * Math.PI)
        : 0;

    const lx = Math.cos(ang) * s.rx * scaleR * crag;
    let ly = Math.sin(ang) * s.ry * scaleR * (crag + stalactite);
    // Firmly anchor the two arch/portal base legs deep down into canyon bedrock so nothing ever floats!
    if (k === 0 || k === segs) {
      ly = Math.min(ly, -s.ry * 1.35);
    }

    const wPt: Vec3 = {
      x: s.center.x + s.right.x * lx + s.up.x * ly,
      y: s.center.y + s.right.y * lx + s.up.y * ly,
      z: s.center.z + s.right.z * lx + s.up.z * ly,
    };
    pts.push(worldToCam(wPt, ac));
  }

  return pts;
}

/**
 * Draw a giant natural sculpted canyon stone arch spanning overhead across the gorge.
 */
function renderStoneArch(
  ctx: CanvasRenderingContext2D,
  tnl: MountainTunnel,
  ac: AircraftState,
  optics: OpticsMode,
  proj: CameraProjection
): void {
  const d0 = Math.hypot(ac.pos.x - tnl.start.x, ac.pos.z - tnl.start.z);
  const d1 = Math.hypot(ac.pos.x - tnl.end.x, ac.pos.z - tnl.end.z);
  const steps = 6;
  const tVals: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    tVals.push(d0 > d1 ? frac : 1 - frac); // far -> near
  }

  const innerRings: Vec3[][] = [];
  const outerRings: Vec3[][] = [];
  for (let i = 0; i < tVals.length; i++) {
    innerRings.push(buildTunnelRingCam(tnl, tVals[i], i, ac, 1.0, 0.08));
    outerRings.push(buildTunnelRingCam(tnl, tVals[i], i + 30, ac, 1.48, 0.14));
  }

  const segs = innerRings[0].length - 1;

  for (let i = 0; i < tVals.length - 1; i++) {
    const inFar = innerRings[i];
    const inNear = innerRings[i + 1];
    const outFar = outerRings[i];
    const outNear = outerRings[i + 1];

    // 1) Dark rocky underside vault of the stone arch
    for (let k = 0; k < segs; k++) {
      const poly = clipAndProjectPoly([inFar[k], inFar[k + 1], inNear[k + 1], inNear[k]], proj);
      if (!poly) continue;
      const fill =
        optics === 'NVG'
          ? 'rgba(7, 36, 18, 0.94)'
          : optics === 'FLIR'
          ? 'rgba(26, 32, 42, 0.94)'
          : optics === 'DAY'
          ? 'rgba(28, 44, 62, 0.95)'
          : 'rgba(12, 19, 34, 0.95)';
      drawProjectedPoly(ctx, poly, fill, 'rgba(84, 210, 255, 0.14)', 0.45);
    }

    // 2) Sunlit thick rocky arch top & cliff shoulders
    for (let k = 0; k < segs; k++) {
      const poly = clipAndProjectPoly([outFar[k], outFar[k + 1], outNear[k + 1], outNear[k]], proj);
      if (!poly) continue;
      const topSun = Math.sin(((k + 0.5) / segs) * Math.PI);
      const fill =
        optics === 'NVG'
          ? `rgba(12, ${Math.round(52 + topSun * 46)}, 28, 0.96)`
          : optics === 'FLIR'
          ? `rgba(${Math.round(48 + topSun * 48)}, ${Math.round(54 + topSun * 48)}, ${Math.round(64 + topSun * 48)}, 0.96)`
          : optics === 'DAY'
          ? `rgba(${Math.round(64 + topSun * 52)}, ${Math.round(82 + topSun * 52)}, ${Math.round(104 + topSun * 52)}, 0.96)`
          : `rgba(${Math.round(28 + topSun * 48)}, ${Math.round(38 + topSun * 42)}, ${Math.round(64 + topSun * 50)}, 0.96)`;
      const rim = topSun > 0.65 ? 'rgba(135, 226, 255, 0.32)' : 'rgba(72, 168, 220, 0.16)';
      drawProjectedPoly(ctx, poly, fill, rim, 0.65);
    }
  }

  // Front arch stone face thickness (connects outer arch silhouette to inner open vault!)
  const frontIn = innerRings[innerRings.length - 1];
  const frontOut = outerRings[outerRings.length - 1];
  for (let k = 0; k < segs; k++) {
    const face = clipAndProjectPoly([frontOut[k], frontOut[k + 1], frontIn[k + 1], frontIn[k]], proj);
    if (!face) continue;
    const sunFace = Math.sin(((k + 0.5) / segs) * Math.PI);
    const fill =
      optics === 'NVG'
        ? `rgba(10, ${Math.round(42 + sunFace * 35)}, 22, 0.96)`
        : optics === 'DAY'
        ? `rgba(${Math.round(48 + sunFace * 44)}, ${Math.round(64 + sunFace * 44)}, ${Math.round(88 + sunFace * 44)}, 0.96)`
        : `rgba(${Math.round(22 + sunFace * 38)}, ${Math.round(30 + sunFace * 34)}, ${Math.round(52 + sunFace * 44)}, 0.96)`;
    drawProjectedPoly(ctx, face, fill, 'rgba(92, 236, 255, 0.25)', 0.75);
  }

  // Subtle glowing tactical arch gate rim beacons so pilot spots the stone gate from afar
  const sMid = sampleTunnel(tnl, 0.5);
  for (const ang of [0.22 * Math.PI, 0.5 * Math.PI, 0.78 * Math.PI]) {
    const wp: Vec3 = {
      x: sMid.center.x + sMid.right.x * Math.cos(ang) * sMid.rx + sMid.up.x * Math.sin(ang) * sMid.ry,
      y: sMid.center.y + sMid.right.y * Math.cos(ang) * sMid.rx + sMid.up.y * Math.sin(ang) * sMid.ry,
      z: sMid.center.z + sMid.right.z * Math.cos(ang) * sMid.rx + sMid.up.z * Math.sin(ang) * sMid.ry,
    };
    const p = projectCamPoint(worldToCam(wp, ac), proj);
    if (!p) continue;
    const rad = clamp(p.scale * 16, 1.8, 5.5);
    ctx.fillStyle = optics === 'NVG' ? '#6dffaa' : tnl.beaconColor;
    ctx.beginPath();
    ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draw a massive fly-through 3D mountain cave tunnel with:
 * - True camera-Z back-to-front segment sorting (works seamlessly entering, past midpoint, or reversing!)
 * - Jagged mountain rock portal hood framing the open cavern mouth
 * - Deep receding dark volcanic rock walls, arched ceiling, floor & hanging stalactites
 * - Glowing interior LIDAR safety arch ribs & illuminated entry approach beacons
 */
function renderMountainCavern(
  ctx: CanvasRenderingContext2D,
  tnl: MountainTunnel,
  ac: AircraftState,
  optics: OpticsMode,
  missionTime: number,
  proj: CameraProjection,
  isCurrentTunnel: boolean
): void {
  const steps = 18;
  const rings: Vec3[][] = [];
  const centersCam: Vec3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    rings.push(buildTunnelRingCam(tnl, t, i, ac, 1.0, 0.1));
    centersCam.push(worldToCam(sampleTunnel(tnl, t).center, ac));
  }

  const segs = rings[0].length - 1;
  const beaconCol = optics === 'NVG' ? '#58ffaa' : tnl.beaconColor;

  // Sort all 18 cavern barrel slices strictly from FARTHEST camera-Z to NEAREST camera-Z!
  const slices: { i: number; zMid: number; tMid: number }[] = [];
  for (let i = 0; i < steps; i++) {
    const zA = centersCam[i].z;
    const zB = centersCam[i + 1].z;
    if (zA < -320 && zB < -320) continue; // completely behind aircraft
    slices.push({ i, zMid: (zA + zB) * 0.5, tMid: (i + 0.5) / steps });
  }
  slices.sort((a, b) => b.zMid - a.zMid);

  // 1) Draw receding interior cavern walls, ceiling, floor & glowing LIDAR ribs back-to-front
  for (let sIdx = 0; sIdx < slices.length; sIdx++) {
    const { i, tMid } = slices[sIdx];
    const rA = rings[i];
    const rB = rings[i + 1];

    // Deepest darkness in center of mountain (t ≈ 0.5), atmospheric light glow near cave mouths!
    const mouthGlow = Math.pow(Math.abs(tMid - 0.5) * 2, 2.1);
    const depthShade = clamp(0.32 + mouthGlow * 0.68, 0.32, 1.0);

    // Rock cavern floor quad
    const floorPoly = clipAndProjectPoly([rA[0], rA[segs], rB[segs], rB[0]], proj);
    if (floorPoly) {
      const fr = Math.round(8 + mouthGlow * 16);
      const fg = Math.round(14 + mouthGlow * 24);
      const fb = Math.round(26 + mouthGlow * 38);
      drawProjectedPoly(
        ctx,
        floorPoly,
        optics === 'NVG'
          ? `rgba(3,${Math.round(18 + mouthGlow * 22)},9,0.97)`
          : `rgba(${fr},${fg},${fb},0.97)`,
        `rgba(84, 232, 255, ${(0.09 + mouthGlow * 0.14).toFixed(2)})`,
        0.55
      );
    }

    // Arch vault rock wall facets (right wall -> craggy ceiling + stalactites -> left wall)
    for (let k = 0; k < segs; k++) {
      const quad = clipAndProjectPoly([rA[k], rA[k + 1], rB[k + 1], rB[k]], proj);
      if (!quad) continue;
      const facetVar = (i + k) % 2 === 0 ? 1.1 : 0.88;
      let fill: string;
      if (optics === 'NVG') {
        const g = Math.round((15 + mouthGlow * 30) * facetVar);
        fill = `rgba(3, ${g}, ${Math.round(g * 0.42)}, 0.98)`;
      } else if (optics === 'FLIR') {
        const l = Math.round((20 + mouthGlow * 36) * facetVar);
        fill = `rgba(${l}, ${l + 4}, ${l + 9}, 0.98)`;
      } else {
        const rr = Math.round((12 + mouthGlow * 28) * facetVar * depthShade);
        const gg = Math.round((17 + mouthGlow * 32) * facetVar * depthShade);
        const bb = Math.round((30 + mouthGlow * 46) * facetVar * depthShade);
        fill = `rgba(${rr}, ${gg}, ${bb}, 0.98)`;
      }
      drawProjectedPoly(ctx, quad, fill, 'rgba(72, 186, 232, 0.1)', 0.42);
    }

    // Glowing holographic LIDAR safety arch ribs every 2 segments inside the cavern!
    if (i % 2 === 0) {
      const ribRing = centersCam[i].z >= centersCam[i + 1].z ? rA : rB;
      const pulse = 0.55 + 0.45 * Math.sin(missionTime * 5.2 - tMid * 16);
      ctx.beginPath();
      let started = false;
      for (let k = 0; k <= segs; k++) {
        const p = projectCamPoint(ribRing[k], proj);
        if (!p) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      }
      ctx.strokeStyle = beaconCol;
      ctx.globalAlpha = clamp(0.18 + pulse * 0.36, 0.16, 0.55);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // 2) Draw rocky mountain portal hood & approach beacons on whichever mouth faces the pilot (when outside!)
  if (!isCurrentTunnel) {
    const portals: { t: number; ringIdx: number; signOut: number }[] = [
      { t: 0, ringIdx: 0, signOut: -1 },
      { t: 1, ringIdx: steps, signOut: 1 },
    ];
    // Pick the closer portal ahead of camera
    portals.sort((a, b) => centersCam[a.ringIdx].z - centersCam[b.ringIdx].z);
    for (const portal of portals) {
      const pCam = centersCam[portal.ringIdx];
      if (pCam.z < 90 || pCam.z > 13500) continue;
      const s = sampleTunnel(tnl, portal.t);
      const innerFront = rings[portal.ringIdx];
      const outerHood = buildTunnelRingCam(tnl, portal.t, 99 + portal.ringIdx, ac, 2.25, 0.18);

      for (let k = 0; k < segs; k++) {
        const collar = clipAndProjectPoly(
          [outerHood[k], outerHood[k + 1], innerFront[k + 1], innerFront[k]],
          proj
        );
        if (!collar) continue;
        const topBias = Math.sin(((k + 0.5) / segs) * Math.PI);
        const fill =
          optics === 'NVG'
            ? `rgba(8, ${Math.round(34 + topBias * 38)}, 18, 0.96)`
            : optics === 'DAY'
            ? `rgba(${Math.round(42 + topBias * 46)}, ${Math.round(58 + topBias * 48)}, ${Math.round(80 + topBias * 48)}, 0.96)`
            : `rgba(${Math.round(18 + topBias * 38)}, ${Math.round(25 + topBias * 34)}, ${Math.round(46 + topBias * 46)}, 0.96)`;
        drawProjectedPoly(ctx, collar, fill, 'rgba(92, 232, 255, 0.3)', 0.8);
      }

      // Glowing cave-mouth approach guide beacons flanking the entrance!
      for (let b = 0; b < 3; b++) {
        const outDist = 110 + b * 240;
        const pulse = ((missionTime * 2.8 - b * 0.32) % 1 + 1) % 1;
        const alpha = clamp(0.35 + (1 - pulse) * 0.65, 0.25, 1);
        for (const side of [-1, 1]) {
          const wp: Vec3 = {
            x:
              s.center.x +
              s.tangent.x * portal.signOut * outDist +
              s.right.x * side * (s.rx * 0.96),
            y: s.center.y - s.ry * 0.15,
            z:
              s.center.z +
              s.tangent.z * portal.signOut * outDist +
              s.right.z * side * (s.rx * 0.96),
          };
          const p = projectCamPoint(worldToCam(wp, ac), proj);
          if (!p) continue;
          const rad = clamp(p.scale * 20, 2.0, 6.5);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = beaconCol;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Floating tactical cave mouth callout when within 6.5 km
      const portalPt = projectCamPoint(
        worldToCam(
          { x: s.center.x, y: s.center.y + s.ry * 1.22, z: s.center.z },
          ac
        ),
        proj
      );
      if (portalPt && pCam.z < 6500 && portalPt.x > 60 && portalPt.x < proj.width - 60) {
        const km = (pCam.z / 1000).toFixed(1);
        ctx.save();
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = beaconCol;
        ctx.globalAlpha = clamp(1 - pCam.z / 6800, 0.32, 0.95);
        ctx.fillText(`▼ ${tnl.name} · ${km} KM ▼`, portalPt.x, portalPt.y);
        ctx.restore();
      }
      break; // Only draw hood on the nearest visible mouth
    }
  }
}

/**
 * 3. Render all nearby 3D natural stone arches and fly-through mountain cave tunnels
 * sorted strictly from farthest to nearest!
 */
export function renderTunnelsAndArches(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  proj: CameraProjection
): void {
  const { aircraft: ac, avionics: av } = world;
  const activeProx = queryTunnelAt(ac.pos);

  const ranked = MOUNTAIN_TUNNELS.map((tnl) => {
    const midX = (tnl.start.x + tnl.end.x) * 0.5;
    const midZ = (tnl.start.z + tnl.end.z) * 0.5;
    const dist = Math.hypot(midX - ac.pos.x, midZ - ac.pos.z);
    const isCurrent = Boolean(activeProx && activeProx.tunnel.id === tnl.id && activeProx.insideLength);
    return { tnl, dist, isCurrent };
  })
    .filter((item) => item.dist < 15500 || item.isCurrent)
    .sort((a, b) => {
      // Render current occupied cavern LAST so its rock walls cleanly wrap around the canopy!
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? 1 : -1;
      return b.dist - a.dist;
    });

  for (const item of ranked) {
    if (item.tnl.kind === 'ARCH') {
      renderStoneArch(ctx, item.tnl, ac, av.opticsMode, proj);
    } else {
      renderMountainCavern(ctx, item.tnl, ac, av.opticsMode, av.missionTime, proj, item.isCurrent);
    }
  }

  // Subtle subterranean ambient rock-shadow vignette when physically inside a mountain cave!
  if (ac.inCavern) {
    const vig = ctx.createRadialGradient(
      proj.cx,
      proj.cy,
      Math.min(proj.width, proj.height) * 0.22,
      proj.cx,
      proj.cy,
      Math.max(proj.width, proj.height) * 0.72
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(2, 6, 14, 0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, proj.width, proj.height);
  }
}

/**
 * Helper for runway placement aligned neatly along the southern canyon airbase apron.
 */
export function getAirbaseRunwayCenter(): { x: number; z: number } {
  return { x: getCanyonCenterX(-9200), z: -9200 };
}
