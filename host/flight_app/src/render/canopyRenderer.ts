import type { AircraftState, Contact, OpticsMode, Vec3, WorldState } from '../types';
import { clamp, worldToCam } from '../sim/flightSim';
import {
  getAirbaseRunwayCenter,
  renderAlpineTerrainMesh,
  renderDistantMountainRange,
  renderTunnelsAndArches,
} from './terrainRenderer';
import { MOUNTAIN_TUNNELS, sampleTunnel } from '../sim/terrainFeatures';

export interface CameraProjection {
  cx: number;
  cy: number;
  focal: number;
  width: number;
  height: number;
}

/**
 * Full-height 1st-person Star Citizen style centered windshield optical projection!
 */
export function getCameraProjection(
  width: number,
  height: number,
  hudOnlyMode: boolean
): CameraProjection {
  return {
    cx: width * 0.5,
    cy: hudOnlyMode ? height * 0.49 : height * 0.48,
    focal: Math.min(width, height) * 0.9,
    width,
    height,
  };
}

export function projectCamPoint(
  cam: Vec3,
  proj: CameraProjection
): { x: number; y: number; scale: number } | null {
  if (cam.z <= 8) return null;
  const invZ = proj.focal / cam.z;
  return {
    x: proj.cx + cam.x * invZ,
    y: proj.cy - cam.y * invZ,
    scale: invZ,
  };
}

interface OpticsPalette {
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  horizonGlow: string;
  horizonRim: string;
  groundHorizon: string;
  groundDeep: string;
  gridColor: string;
  gridAlpha: number;
  ridgeHighlight: string;
  lidarColor: string;
  sunColor: string;
  showStars: boolean;
  scanlineAlpha: number;
}

function getOpticsPalette(mode: OpticsMode): OpticsPalette {
  switch (mode) {
    case 'DAY':
      return {
        skyZenith: '#071832',
        skyMid: '#153b66',
        skyHorizon: '#568bb8',
        horizonGlow: 'rgba(130, 224, 255, 0.30)',
        horizonRim: 'rgba(165, 240, 255, 0.45)',
        groundHorizon: '#2a465c',
        groundDeep: '#101d2b',
        gridColor: 'rgba(110, 215, 255, 0.20)',
        gridAlpha: 0.25,
        ridgeHighlight: 'rgba(155, 238, 255, 0.42)',
        lidarColor: 'rgba(115, 242, 255, 0.65)',
        sunColor: 'rgba(255, 248, 225, 0.9)',
        showStars: false,
        scanlineAlpha: 0,
      };
    case 'NVG':
      return {
        skyZenith: '#010804',
        skyMid: '#03150a',
        skyHorizon: '#0b3218',
        horizonGlow: 'rgba(66, 255, 165, 0.22)',
        horizonRim: 'rgba(85, 255, 175, 0.4)',
        groundHorizon: '#092614',
        groundDeep: '#020b05',
        gridColor: 'rgba(66, 255, 165, 0.36)',
        gridAlpha: 0.45,
        ridgeHighlight: 'rgba(120, 255, 195, 0.58)',
        lidarColor: 'rgba(135, 255, 200, 0.78)',
        sunColor: 'rgba(135, 255, 190, 0.55)',
        showStars: true,
        scanlineAlpha: 0.1,
      };
    case 'FLIR':
      return {
        skyZenith: '#06080d',
        skyMid: '#0f141d',
        skyHorizon: '#242c38',
        horizonGlow: 'rgba(210, 230, 255, 0.14)',
        horizonRim: 'rgba(235, 246, 255, 0.3)',
        groundHorizon: '#2e3744',
        groundDeep: '#0c1017',
        gridColor: 'rgba(210, 226, 245, 0.24)',
        gridAlpha: 0.32,
        ridgeHighlight: 'rgba(240, 248, 255, 0.5)',
        lidarColor: 'rgba(255, 255, 255, 0.7)',
        sunColor: 'rgba(255, 255, 255, 0.9)',
        showStars: false,
        scanlineAlpha: 0.05,
      };
    case 'DUSK':
    default:
      // Star Citizen Deep Atmospheric Space-Twilight
      return {
        skyZenith: '#02050d',
        skyMid: '#071226',
        skyHorizon: '#1b2a44',
        horizonGlow: 'rgba(72, 208, 255, 0.24)',
        horizonRim: 'rgba(248, 128, 86, 0.32)',
        groundHorizon: '#111c30',
        groundDeep: '#040811',
        gridColor: 'rgba(72, 218, 255, 0.22)',
        gridAlpha: 0.28,
        ridgeHighlight: 'rgba(136, 166, 255, 0.42)',
        lidarColor: 'rgba(84, 245, 255, 0.85)',
        sunColor: 'rgba(255, 182, 134, 0.84)',
        showStars: true,
        scanlineAlpha: 0,
      };
  }
}

const STARS = Array.from({ length: 95 }, (_, i) => ({
  az: ((i * 137.508) % 360) * (Math.PI / 180),
  el: (5 + ((i * 47.3) % 66)) * (Math.PI / 180),
  size: i % 4 === 0 ? 1.3 : 0.8,
  alpha: 0.22 + (i % 5) * 0.11,
}));

export function renderCanopyWorld(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  proj: CameraProjection,
  glActive = false,
  shakeX = 0,
  shakeY = 0
): void {
  const { aircraft: ac, avionics: av } = world;
  const pal = getOpticsPalette(av.opticsMode);
  const { width, height, cx, cy } = proj;

  if (glActive) {
    ctx.clearRect(0, 0, width, height);
  }

  ctx.save();
  ctx.translate(shakeX, shakeY);

  if (!glActive) {
    // Fallback 2D world path if WebGL2 is unavailable
    renderSkyAndHorizon(ctx, ac, pal, proj);
    renderDistantMountainRange(ctx, ac, av.opticsMode, proj);
    renderAlpineTerrainMesh(ctx, ac, av.opticsMode, av.missionTime, pal, proj);
    renderTunnelsAndArches(ctx, world, proj);
    renderRunway(ctx, ac, av.opticsMode, proj);
  } else {
    // Subtle cavern portal approach labels & subtle interior vignette over WebGL2 3D scene
    renderCavePortalCallouts(ctx, world, proj);
  }

  // 4. 3D Aircraft Contacts
  renderContacts(ctx, world, proj);

  // 5. Missiles & Trails
  renderMissiles(ctx, world, proj);

  // 6. Tracers, Flares & Explosions
  renderEffects(ctx, world, proj);

  // 7. Supersonic Airflow Streaks, Sonic Boom & Active EMP / Honeycomb Shield Barrier
  renderSpeedAndAbilityEffects(ctx, world, proj);
  renderHoneycombShield(ctx, world, proj);

  // 8. Optics Scanlines (NVG / FLIR)
  if (pal.scanlineAlpha > 0) {
    ctx.fillStyle = av.opticsMode === 'NVG' ? 'rgba(0, 18, 8, 0.15)' : 'rgba(0, 0, 0, 0.11)';
    for (let y = 0; y < height; y += 3) {
      ctx.fillRect(0, y, width, 1);
    }
    if (av.opticsMode === 'NVG') {
      const vig = ctx.createRadialGradient(
        cx,
        cy,
        Math.min(width, height) * 0.3,
        cx,
        cy,
        Math.max(width, height) * 0.74
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,12,6,0.56)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // 9. Diegetic 1st-Person Star Citizen Cockpit Struts & Canopy Glass
  if (!av.hudOnlyMode) {
    renderDiegeticCockpitStruts(ctx, world, width, height);
  }

  ctx.restore();
}

function renderCavePortalCallouts(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  proj: CameraProjection
): void {
  const { aircraft: ac, avionics: av } = world;

  for (const tnl of MOUNTAIN_TUNNELS) {
    const portals =
      tnl.kind === 'CAVERN'
        ? [sampleTunnel(tnl, 0), sampleTunnel(tnl, 1)]
        : [sampleTunnel(tnl, 0.5)];
    let bestCamZ = Infinity;
    let bestSample = portals[0];
    for (const s of portals) {
      const c = worldToCam(s.center, ac);
      if (c.z > 140 && c.z < bestCamZ) {
        bestCamZ = c.z;
        bestSample = s;
      }
    }
    if (bestCamZ > 6200) continue;

    const beaconCol = av.opticsMode === 'NVG' ? '#58ffaa' : tnl.beaconColor;
    const labelPt = projectCamPoint(
      worldToCam(
        {
          x: bestSample.center.x,
          y: bestSample.center.y + bestSample.ry * 1.24,
          z: bestSample.center.z,
        },
        ac
      ),
      proj
    );
    if (
      labelPt &&
      labelPt.x > 80 &&
      labelPt.x < proj.width - 80 &&
      labelPt.y > 46 &&
      labelPt.y < proj.height - 60
    ) {
      const km = (bestCamZ / 1000).toFixed(1);
      ctx.save();
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = beaconCol;
      ctx.globalAlpha = clamp(1 - bestCamZ / 6500, 0.28, 0.9);
      ctx.fillText(`▼ ${tnl.name} · ${km} KM ▼`, labelPt.x, labelPt.y);
      ctx.restore();
    }
  }

  if (ac.inCavern) {
    const vig = ctx.createRadialGradient(
      proj.cx,
      proj.cy,
      Math.min(proj.width, proj.height) * 0.24,
      proj.cx,
      proj.cy,
      Math.max(proj.width, proj.height) * 0.74
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(2, 6, 14, 0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, proj.width, proj.height);
  }
}

function renderSkyAndHorizon(
  ctx: CanvasRenderingContext2D,
  ac: AircraftState,
  pal: OpticsPalette,
  proj: CameraProjection
): void {
  const { width, height, cx, cy, focal } = proj;
  const diag = Math.hypot(width, height) * 1.45;
  const horizonOffset = Math.tan(clamp(ac.pitch, -1.32, 1.32)) * focal;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-ac.roll);

  const skyGrad = ctx.createLinearGradient(0, horizonOffset - diag * 0.65, 0, horizonOffset);
  skyGrad.addColorStop(0, pal.skyZenith);
  skyGrad.addColorStop(0.6, pal.skyMid);
  skyGrad.addColorStop(1, pal.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-diag, -diag * 1.2, diag * 2, horizonOffset + diag * 1.2 + 2);

  const gndGrad = ctx.createLinearGradient(0, horizonOffset, 0, horizonOffset + diag * 0.7);
  gndGrad.addColorStop(0, pal.groundHorizon);
  gndGrad.addColorStop(0.24, pal.groundDeep);
  gndGrad.addColorStop(1, '#02050b');
  ctx.fillStyle = gndGrad;
  ctx.fillRect(-diag, horizonOffset, diag * 2, diag * 1.4);

  const bandGrad = ctx.createLinearGradient(0, horizonOffset - 88, 0, horizonOffset + 42);
  bandGrad.addColorStop(0, 'rgba(0,0,0,0)');
  bandGrad.addColorStop(0.45, pal.horizonGlow);
  bandGrad.addColorStop(0.68, pal.horizonRim);
  bandGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(-diag, horizonOffset - 88, diag * 2, 130);

  // Subtle high-altitude orbital ring
  ctx.strokeStyle = 'rgba(98, 224, 255, 0.08)';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.arc(0, horizonOffset + diag * 0.62, diag * 0.84, -Math.PI * 0.72, -Math.PI * 0.28);
  ctx.stroke();

  ctx.restore();

  if (pal.showStars) {
    ctx.fillStyle = '#c8f0ff';
    for (const s of STARS) {
      const worldStar: Vec3 = {
        x: ac.pos.x + Math.sin(s.az) * Math.cos(s.el) * 50000,
        y: ac.pos.y + Math.sin(s.el) * 50000,
        z: ac.pos.z + Math.cos(s.az) * Math.cos(s.el) * 50000,
      };
      const p = projectCamPoint(worldToCam(worldStar, ac), proj);
      if (p && p.x > 0 && p.x < width && p.y > 0 && p.y < height) {
        ctx.globalAlpha = s.alpha;
        ctx.fillRect(p.x, p.y, s.size, s.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  const sunAz = 0.28;
  const sunEl = 0.11;
  const sunPos: Vec3 = {
    x: ac.pos.x + Math.sin(sunAz) * Math.cos(sunEl) * 60000,
    y: ac.pos.y + Math.sin(sunEl) * 60000,
    z: ac.pos.z + Math.cos(sunAz) * Math.cos(sunEl) * 60000,
  };
  const sunPt = projectCamPoint(worldToCam(sunPos, ac), proj);
  if (sunPt && sunPt.x > -180 && sunPt.x < width + 180 && sunPt.y > -180 && sunPt.y < height + 180) {
    const sunHalo = ctx.createRadialGradient(sunPt.x, sunPt.y, 2, sunPt.x, sunPt.y, 115);
    sunHalo.addColorStop(0, pal.sunColor);
    sunHalo.addColorStop(0.22, pal.horizonRim);
    sunHalo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sunHalo;
    ctx.beginPath();
    ctx.arc(sunPt.x, sunPt.y, 115, 0, Math.PI * 2);
    ctx.fill();

    const flare = ctx.createLinearGradient(sunPt.x - 165, sunPt.y, sunPt.x + 165, sunPt.y);
    flare.addColorStop(0, 'rgba(84, 240, 255, 0)');
    flare.addColorStop(0.5, 'rgba(130, 232, 255, 0.22)');
    flare.addColorStop(1, 'rgba(84, 240, 255, 0)');
    ctx.fillStyle = flare;
    ctx.fillRect(sunPt.x - 165, sunPt.y - 0.75, 330, 1.5);
  }
}

function renderRunway(
  ctx: CanvasRenderingContext2D,
  ac: AircraftState,
  optics: OpticsMode,
  proj: CameraProjection
): void {
  const base = getAirbaseRunwayCenter();
  const y = 266;
  const corners: Vec3[] = [
    { x: base.x - 65, y, z: base.z - 1400 },
    { x: base.x + 65, y, z: base.z - 1400 },
    { x: base.x + 65, y, z: base.z + 1800 },
    { x: base.x - 65, y, z: base.z + 1800 },
  ];

  const pts = corners.map((p) => projectCamPoint(worldToCam(p, ac), proj));
  if (pts.every((p) => p !== null)) {
    ctx.beginPath();
    ctx.moveTo(pts[0]!.x, pts[0]!.y);
    ctx.lineTo(pts[1]!.x, pts[1]!.y);
    ctx.lineTo(pts[2]!.x, pts[2]!.y);
    ctx.lineTo(pts[3]!.x, pts[3]!.y);
    ctx.closePath();
    ctx.fillStyle = optics === 'FLIR' ? 'rgba(180,195,210,0.4)' : 'rgba(10, 20, 32, 0.8)';
    ctx.fill();
    ctx.strokeStyle = optics === 'NVG' ? '#4cff9a' : '#54f0ff';
    ctx.lineWidth = 0.65;
    ctx.stroke();
  }

  for (let z = base.z - 1400; z <= base.z + 1800; z += 320) {
    for (const side of [-72, 72]) {
      const p = projectCamPoint(worldToCam({ x: base.x + side, y: y + 4, z }, ac), proj);
      if (!p) continue;
      ctx.fillStyle = z < base.z - 1000 ? '#ff4a72' : optics === 'NVG' ? '#6dffaa' : '#64f2ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, clamp(p.scale * 12, 1.0, 3.0), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function renderContacts(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  proj: CameraProjection
): void {
  const { aircraft: ac, avionics: av } = world;
  const isFlir = av.opticsMode === 'FLIR';
  const isNvg = av.opticsMode === 'NVG';

  const visible = world.contacts
    .filter((c) => c.alive)
    .map((c) => ({ contact: c, cam: worldToCam(c.pos, ac) }))
    .filter((item) => item.cam.z > 40)
    .sort((a, b) => b.cam.z - a.cam.z);

  for (const { contact: c, cam } of visible) {
    const p = projectCamPoint(cam, proj);
    if (!p) continue;
    if (p.x < -80 || p.x > proj.width + 80 || p.y < -80 || p.y > proj.height + 80) continue;

    if (c.iff === 'GROUND') {
      const sz = clamp(p.scale * 24, 2.5, 16);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = isFlir ? '#ffffff' : isNvg ? '#6effa8' : '#ff647c';
      ctx.fillRect(-sz * 0.45, -sz * 0.32, sz * 0.9, sz * 0.64);
      if (c.radarLockingUs) {
        const pulse = (av.missionTime * 2) % 1;
        ctx.strokeStyle = 'rgba(255, 62, 100, 0.72)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(0, 0, sz + pulse * 18, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      continue;
    }

    const bodySz = clamp(p.scale * 16, 2.0, 32);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(c.roll - ac.roll);

    const plumeRad = Math.max(2.2, bodySz * 0.6);
    const plume = ctx.createRadialGradient(0, 0, 0.4, 0, 0, plumeRad * 2.2);
    if (isFlir) {
      plume.addColorStop(0, 'rgba(255, 255, 255, 1)');
      plume.addColorStop(0.45, 'rgba(220, 240, 255, 0.65)');
      plume.addColorStop(1, 'rgba(255, 255, 255, 0)');
    } else if (isNvg) {
      plume.addColorStop(0, 'rgba(180, 255, 215, 0.95)');
      plume.addColorStop(1, 'rgba(56, 255, 165, 0)');
    } else {
      plume.addColorStop(
        0,
        c.iff === 'HOSTILE' ? 'rgba(255, 128, 108, 0.9)' : 'rgba(92, 238, 255, 0.92)'
      );
      plume.addColorStop(1, 'rgba(255, 62, 100, 0)');
    }
    ctx.fillStyle = plume;
    ctx.beginPath();
    ctx.arc(0, 0, plumeRad * 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isFlir
      ? '#f2f7ff'
      : isNvg
      ? '#95ffc8'
      : c.iff === 'HOSTILE'
      ? '#161b26'
      : '#142638';
    ctx.strokeStyle = isFlir
      ? '#ffffff'
      : c.empStunTimer > 0
      ? '#5cf2ff'
      : c.iff === 'HOSTILE'
      ? 'rgba(255, 92, 122, 0.85)'
      : 'rgba(84, 240, 255, 0.85)';
    ctx.lineWidth = 0.7;

    ctx.beginPath();
    ctx.moveTo(0, -bodySz * 0.55);
    ctx.lineTo(bodySz * 1.15, bodySz * 0.2);
    ctx.lineTo(bodySz * 0.32, bodySz * 0.35);
    ctx.lineTo(bodySz * 0.45, bodySz * 0.6);
    ctx.lineTo(0, bodySz * 0.4);
    ctx.lineTo(-bodySz * 0.45, bodySz * 0.6);
    ctx.lineTo(-bodySz * 0.32, bodySz * 0.35);
    ctx.lineTo(-bodySz * 1.15, bodySz * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawContactContrail(ctx, c, ac, proj, isFlir || isNvg);
    ctx.restore();
  }
}

function drawContactContrail(
  ctx: CanvasRenderingContext2D,
  c: Contact,
  ac: AircraftState,
  proj: CameraProjection,
  highContrast: boolean
): void {
  const tailWorld: Vec3 = {
    x: c.pos.x - c.vel.x * 1.8,
    y: c.pos.y - c.vel.y * 1.8,
    z: c.pos.z - c.vel.z * 1.8,
  };
  const headPt = projectCamPoint(worldToCam(c.pos, ac), proj);
  const tailPt = projectCamPoint(worldToCam(tailWorld, ac), proj);
  if (!headPt || !tailPt) return;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const grad = ctx.createLinearGradient(headPt.x, headPt.y, tailPt.x, tailPt.y);
  grad.addColorStop(
    0,
    highContrast
      ? 'rgba(210, 255, 240, 0.45)'
      : c.iff === 'HOSTILE'
      ? 'rgba(255, 110, 138, 0.35)'
      : 'rgba(84, 240, 255, 0.36)'
  );
  grad.addColorStop(1, 'rgba(84, 240, 255, 0)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(headPt.x, headPt.y);
  ctx.lineTo(tailPt.x, tailPt.y);
  ctx.stroke();
  ctx.restore();
}

function renderMissiles(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  proj: CameraProjection
): void {
  const ac = world.aircraft;
  const isFlir = world.avionics.opticsMode === 'FLIR';

  for (const m of world.missiles) {
    if (m.trail.length > 1) {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < m.trail.length; i++) {
        const pt = projectCamPoint(worldToCam(m.trail[i], ac), proj);
        if (!pt) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(pt.x, pt.y);
          started = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.strokeStyle = m.fromPlayer
        ? isFlir
          ? 'rgba(255, 255, 255, 0.65)'
          : 'rgba(130, 240, 255, 0.62)'
        : 'rgba(255, 76, 112, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    const pt = projectCamPoint(worldToCam(m.pos, ac), proj);
    if (!pt) continue;
    const r = clamp(pt.scale * 15, 2.2, 12);
    const glow = ctx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, r * 2.5);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.32, m.fromPlayer ? '#6df5ff' : '#ff476c');
    glow.addColorStop(1, 'rgba(84, 240, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderEffects(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  proj: CameraProjection
): void {
  const ac = world.aircraft;

  for (const t of world.tracers) {
    const head = projectCamPoint(worldToCam(t.pos, ac), proj);
    const tail = projectCamPoint(
      worldToCam(
        {
          x: t.pos.x - t.vel.x * 0.045,
          y: t.pos.y - t.vel.y * 0.045,
          z: t.pos.z - t.vel.z * 0.045,
        },
        ac
      ),
      proj
    );
    if (!head || !tail) continue;
    ctx.strokeStyle = '#92f8ff';
    ctx.lineWidth = clamp(head.scale * 1.4, 0.85, 2.0);
    ctx.beginPath();
    ctx.moveTo(tail.x, tail.y);
    ctx.lineTo(head.x, head.y);
    ctx.stroke();
  }

  for (const f of world.flares) {
    const pt = projectCamPoint(worldToCam(f.pos, ac), proj);
    if (!pt) continue;
    const life = 1 - f.age / f.maxAge;
    const r = clamp(pt.scale * 13, 2.5, 19) * life;
    const g = ctx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, r * 2.8);
    g.addColorStop(0, `rgba(255, 255, 245, ${life})`);
    g.addColorStop(0.4, `rgba(255, 184, 78, ${life * 0.85})`);
    g.addColorStop(1, 'rgba(255, 90, 42, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r * 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const ex of world.explosions) {
    const pt = projectCamPoint(worldToCam(ex.pos, ac), proj);
    if (!pt) continue;
    const t = ex.age / ex.maxAge;
    const inv = 1 - t;
    const rad = clamp(pt.scale * ex.radius * (0.35 + t * 1.15), 8, 125);

    const blast = ctx.createRadialGradient(pt.x, pt.y, 2, pt.x, pt.y, rad);
    if (ex.kind === 'EMP') {
      blast.addColorStop(0, `rgba(235, 252, 255, ${inv})`);
      blast.addColorStop(0.4, `rgba(84, 240, 255, ${inv * 0.8})`);
      blast.addColorStop(1, 'rgba(120, 90, 255, 0)');
    } else {
      blast.addColorStop(0, `rgba(255, 252, 240, ${inv})`);
      blast.addColorStop(0.32, `rgba(255, 152, 68, ${inv * 0.82})`);
      blast.addColorStop(0.68, `rgba(255, 58, 92, ${inv * 0.38})`);
      blast.addColorStop(1, 'rgba(60, 14, 30, 0)');
    }
    ctx.fillStyle = blast;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(140, 240, 255, ${inv * 0.65})`;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, rad * (0.72 + t * 0.52), 0, Math.PI * 2);
    ctx.stroke();
  }
}

function renderSpeedAndAbilityEffects(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  proj: CameraProjection
): void {
  const { aircraft: ac, avionics: av } = world;
  const { width, height, cx, cy } = proj;

  // Mach 1.0 shock ring
  if (ac.sonicFlash > 0.01) {
    const t = 1 - ac.sonicFlash;
    const r = Math.min(width, height) * (0.16 + t * 0.58);
    ctx.save();
    ctx.strokeStyle = `rgba(110, 245, 255, ${ac.sonicFlash * 0.62})`;
    ctx.lineWidth = 1.1 + ac.sonicFlash * 3.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Everspace 2 EMP / ECM Expanding Shockwave
  if (av.abilities.empWave > 0.01) {
    const t = 1 - av.abilities.empWave;
    const r = Math.hypot(width, height) * (0.08 + t * 0.62);
    ctx.save();
    ctx.strokeStyle = `rgba(92, 242, 255, ${av.abilities.empWave * 0.85})`;
    ctx.lineWidth = 1.6 + av.abilities.empWave * 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(157, 140, 255, ${av.abilities.empWave * 0.55})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Shield Surge Edge Shimmer (supplemented by 3D honeycomb tile dome in renderHoneycombShield)
  if (av.shieldFlash > 0.01) {
    const vig = ctx.createRadialGradient(cx, cy, Math.min(width, height) * 0.25, cx, cy, Math.max(width, height) * 0.74);
    vig.addColorStop(0, 'rgba(84, 240, 255, 0)');
    vig.addColorStop(1, `rgba(84, 240, 255, ${(av.shieldFlash * 0.16).toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  // Supersonic or Overdrive peripheral airflow streaks
  if (ac.mach > 0.88 || av.abilities.overdriveActive > 0) {
    const intensity = clamp(
      Math.max((ac.mach - 0.88) / 0.8, av.abilities.overdriveActive > 0 ? 0.85 : 0),
      0,
      1
    );
    const now = performance.now() * (av.abilities.overdriveActive > 0 ? 0.007 : 0.0042);
    ctx.save();
    ctx.strokeStyle =
      av.abilities.overdriveActive > 0
        ? `rgba(255, 186, 66, ${(intensity * 0.2).toFixed(3)})`
        : `rgba(110, 238, 255, ${(intensity * 0.16).toFixed(3)})`;
    ctx.lineWidth = 0.6;
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + Math.sin(i * 3.1) * 0.18;
      const phase = (now + i * 0.37) % 1;
      const r0 = Math.min(width, height) * (0.28 + phase * 0.42);
      const r1 = r0 + 38 + intensity * 65;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
      ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * Diegetic 1st-person Star Citizen style dark-carbon overhead canopy arch & slim diagonal A-pillars
 * with subtle head-inertia parallax and luminous cyan rim reflections.
 */
function renderDiegeticCockpitStruts(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  width: number,
  height: number
): void {
  const { aircraft: ac, avionics: av } = world;
  const swayX = -ac.stickRoll * 9;
  const swayY = -ac.stickPitch * 6;

  ctx.save();
  ctx.translate(swayX, swayY);

  // 1. Sleek Overhead Canopy Arch Bar (inspired by Star Citizen / Elite Dangerous upper strut)
  const topW = width * 0.34;
  const archDrop = 46;
  ctx.fillStyle = 'rgba(6, 10, 16, 0.92)';
  ctx.beginPath();
  ctx.moveTo(-20, -20);
  ctx.lineTo(width + 20, -20);
  ctx.lineTo(width + 20, archDrop + 26);
  ctx.lineTo(width - 28, archDrop + 12);
  ctx.lineTo(width * 0.5 + topW * 0.5 + 36, archDrop + 2);
  ctx.lineTo(width * 0.5 + topW * 0.5, archDrop - 8);
  ctx.lineTo(width * 0.5 - topW * 0.5, archDrop - 8);
  ctx.lineTo(width * 0.5 - topW * 0.5 - 36, archDrop + 2);
  ctx.lineTo(28, archDrop + 12);
  ctx.lineTo(-20, archDrop + 26);
  ctx.closePath();
  ctx.fill();

  // Inner metallic rim reflection along overhead arch (0.7px ice-cyan bounce light)
  ctx.strokeStyle = av.missileWarning
    ? 'rgba(255, 62, 100, 0.48)'
    : 'rgba(84, 240, 255, 0.24)';
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(28, archDrop + 12);
  ctx.lineTo(width * 0.5 - topW * 0.5 - 36, archDrop + 2);
  ctx.lineTo(width * 0.5 - topW * 0.5, archDrop - 8);
  ctx.lineTo(width * 0.5 + topW * 0.5, archDrop - 8);
  ctx.lineTo(width * 0.5 + topW * 0.5 + 36, archDrop + 2);
  ctx.lineTo(width - 28, archDrop + 12);
  ctx.stroke();

  // 2. Slim Diagonal Outer Windshield A-Pillars (framing far left/right periphery cleanly)
  ctx.fillStyle = 'rgba(5, 9, 15, 0.88)';
  // Left A-pillar strut
  ctx.beginPath();
  ctx.moveTo(-20, archDrop + 18);
  ctx.lineTo(22, archDrop + 12);
  ctx.lineTo(8, height * 0.62);
  ctx.lineTo(24, height + 20);
  ctx.lineTo(-20, height + 20);
  ctx.closePath();
  ctx.fill();

  // Right A-pillar strut
  ctx.beginPath();
  ctx.moveTo(width + 20, archDrop + 18);
  ctx.lineTo(width - 22, archDrop + 12);
  ctx.lineTo(width - 8, height * 0.62);
  ctx.lineTo(width - 24, height + 20);
  ctx.lineTo(width + 20, height + 20);
  ctx.closePath();
  ctx.fill();

  // Subtle metallic highlight edges on A-pillars
  ctx.strokeStyle = 'rgba(84, 240, 255, 0.16)';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(22, archDrop + 12);
  ctx.lineTo(8, height * 0.62);
  ctx.lineTo(24, height + 20);
  ctx.moveTo(width - 22, archDrop + 12);
  ctx.lineTo(width - 8, height * 0.62);
  ctx.lineTo(width - 24, height + 20);
  ctx.stroke();

  // 3. Subtle Low Dashboard Cowling Lip at the very bottom center (only 22px high!)
  ctx.fillStyle = 'rgba(5, 9, 15, 0.82)';
  ctx.beginPath();
  ctx.moveTo(width * 0.24, height + 20);
  ctx.lineTo(width * 0.30, height - 18);
  ctx.lineTo(width * 0.70, height - 18);
  ctx.lineTo(width * 0.76, height + 20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(84, 240, 255, 0.2)';
  ctx.beginPath();
  ctx.moveTo(width * 0.30, height - 18);
  ctx.lineTo(width * 0.70, height - 18);
  ctx.stroke();

  ctx.restore();
}

interface HexCell {
  u: number; // normalized [-1..1] horizontal
  v: number; // normalized [-1..1] vertical
  r: number; // radial distance from center
  seed: number;
  verts: [number, number][]; // dome-warped local vertex offsets in normalized units
}

const HEX_RADIUS_NORM = 0.082;
const HONEYCOMB_CELLS: HexCell[] = (() => {
  const cells: HexCell[] = [];
  const dx = HEX_RADIUS_NORM * 1.52;
  const dy = HEX_RADIUS_NORM * Math.sqrt(3) * 1.01;
  let idx = 0;

  const warpPt = (u: number, v: number): [number, number] => {
    const r2 = u * u + v * v;
    const k = 1 + 0.14 * r2;
    return [u * k, v * k];
  };

  for (let col = -11; col <= 11; col++) {
    for (let row = -8; row <= 8; row++) {
      const u = col * dx;
      const v = row * dy + (Math.abs(col) % 2 === 1 ? dy * 0.5 : 0);
      const r = Math.hypot(u * 0.85, v * 1.08);
      if (r > 1.38) continue;

      const verts: [number, number][] = [];
      const vr = HEX_RADIUS_NORM * 0.94;
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        verts.push(warpPt(u + Math.cos(a) * vr, v + Math.sin(a) * vr));
      }
      const seed = ((Math.sin(idx * 12.9898 + 78.233) * 43758.5453) % 1 + 1) % 1;
      cells.push({ u, v, r, seed, verts });
      idx++;
    }
  }
  return cells;
})();

/**
 * 3D Dome-Warped Hexagonal Honeycomb Energy Shield Overlay
 * - Always-on subtle peripheral honeycomb barrier shimmer while shield > 0%
 * - Dramatic full-canopy honeycomb surge wave on [R] Shield Charge & boot online
 * - Fractured coral-cyan honeycomb shock ripple when absorbing missile hits
 */
function renderHoneycombShield(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  proj: CameraProjection
): void {
  const { aircraft: ac, avionics: av } = world;
  if (ac.shield <= 0.5 && av.shieldFlash <= 0.01) return;

  const { width, height, cx, cy } = proj;
  const scaleX = width * 0.5;
  const scaleY = height * 0.52;
  const t = av.missionTime;
  const shieldFrac = clamp(ac.shield / 100, 0, 1);
  const lowShield = ac.shield < 35;

  const surge = av.shieldFlash; // 1 -> 0 over ~2.4s
  const surgeWaveR = (1 - surge) * 1.48;
  const hit = ac.shield > 0 ? av.hitFlash : 0;
  const hitWaveR = (1 - hit) * 1.35;

  const swayX = -ac.stickRoll * 6;
  const swayY = -ac.stickPitch * 4;

  ctx.save();
  ctx.translate(swayX, swayY);

  for (let i = 0; i < HONEYCOMB_CELLS.length; i++) {
    const cell = HONEYCOMB_CELLS[i];

    // 1. Subtle breathing ambient honeycomb perimeter when shield is online
    const edgeRim = clamp((cell.r - 0.64) / 0.44, 0, 1);
    const shimmer = 0.55 + 0.45 * Math.sin(t * 2.2 + cell.seed * 6.283 + cell.u * 2.4);
    const ambient = edgeRim * edgeRim * shimmer * 0.2 * (0.35 + 0.65 * shieldFrac);

    // 2. Full-canopy expanding honeycomb dome surge wave ([R] SHLD+ or boot online)
    let waveEnergy = 0;
    if (surge > 0.01) {
      const crest = Math.exp(-Math.pow((cell.r - surgeWaveR) / 0.22, 2));
      const trail = cell.r < surgeWaveR ? Math.exp(-(surgeWaveR - cell.r) * 2.6) * 0.42 : 0;
      const cellPulse = 0.62 + 0.38 * Math.sin(cell.seed * 24 + t * 14);
      waveEnergy = (crest + trail) * surge * cellPulse * 0.92;
    }

    // 3. Impact shockwave across hexagonal tiles
    let impactEnergy = 0;
    if (hit > 0.01) {
      const hCrest = Math.exp(-Math.pow((cell.r - hitWaveR) / 0.28, 2));
      impactEnergy = hCrest * hit * (0.55 + 0.45 * cell.seed);
    }

    const total = ambient + waveEnergy + impactEnergy;
    if (total < 0.018) continue;

    // Color blend: ice-cyan default, violet-cyan shimmer on surge, coral-amber on impact/low shield
    const isHitDominant = impactEnergy > waveEnergy * 0.7 && impactEnergy > 0.06;
    const rCol = isHitDominant ? 255 : lowShield ? 255 : cell.seed > 0.72 ? 126 : 84;
    const gCol = isHitDominant ? 104 : lowShield ? 96 : cell.seed > 0.72 ? 196 : 242;
    const bCol = isHitDominant ? 132 : lowShield ? 118 : 255;

    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const vx = cx + cell.verts[k][0] * scaleX;
      const vy = cy + cell.verts[k][1] * scaleY;
      if (k === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();

    // Translucent glowing honeycomb tile plate fill
    const fillAlpha = clamp(total * (waveEnergy > 0.15 ? 0.24 : 0.14), 0, 0.28);
    if (fillAlpha > 0.006) {
      ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${fillAlpha.toFixed(3)})`;
      ctx.fill();
    }

    // Crisp hairline hexagonal seam
    const strokeAlpha = clamp(total * 0.9, 0, 0.85);
    ctx.strokeStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${strokeAlpha.toFixed(3)})`;
    ctx.lineWidth = waveEnergy > 0.35 || impactEnergy > 0.25 ? 0.95 : 0.6;
    ctx.stroke();

    // Specular energy node glints on strongly energized hex tiles
    if (waveEnergy > 0.42 || impactEnergy > 0.35) {
      const v0x = cx + cell.verts[0][0] * scaleX;
      const v0y = cy + cell.verts[0][1] * scaleY;
      ctx.fillStyle = `rgba(235, 253, 255, ${clamp(total, 0, 0.9).toFixed(2)})`;
      ctx.fillRect(v0x - 1, v0y - 1, 2, 2);
    }
  }

  ctx.restore();
}
