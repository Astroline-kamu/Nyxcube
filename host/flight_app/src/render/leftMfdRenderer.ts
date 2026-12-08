import type { Contact, WorldState } from '../types';
import { M_TO_FT, NM_TO_M, RAD, wrapAngle } from '../sim/flightSim';

export interface MfdHitTarget {
  id: string;
  x: number;
  y: number;
}

/**
 * Background-Free Flat 2D Planar Tactical Radar / Nav Map / RWR (Lower-Left HUD)
 * - 100% transparent backdrop (zero fill, zero box, zero grid card)
 * - True 2D circular planar heading-up tactical display
 */
export function renderLeftMfd(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  width: number,
  height: number
): MfdHitTarget[] {
  const av = world.avionics;
  const hitTargets: MfdHitTarget[] = [];

  ctx.clearRect(0, 0, width, height);

  if (av.leftMfdPage === 'HSI') {
    renderPlanarHsi(ctx, world, width, height, hitTargets);
  } else if (av.leftMfdPage === 'RWR') {
    renderPlanarRwr(ctx, world, width, height);
  } else {
    renderPlanarTacticalRadar(ctx, world, width, height, hitTargets);
  }

  return hitTargets;
}

/**
 * Pure 2D Planar Circular Tactical Radar Map (background-free floating hairlines)
 */
function renderPlanarTacticalRadar(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  width: number,
  height: number,
  hitTargets: MfdHitTarget[]
): void {
  const { aircraft: ac, avionics: av } = world;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const r = Math.min(width, height) * 0.43;
  const maxRangeM = av.radarRangeNm * NM_TO_M;

  ctx.save();

  // Concentric 2D circular range rings (pure thin floating lines)
  ctx.lineWidth = 0.65;
  for (let i = 1; i <= 3; i++) {
    const rf = (r * i) / 3;
    ctx.strokeStyle =
      i === 3
        ? av.missileWarning
          ? 'rgba(255, 62, 100, 0.72)'
          : 'rgba(88, 240, 255, 0.38)'
        : 'rgba(88, 240, 255, 0.16)';
    ctx.setLineDash(i === 2 ? [3, 4] : []);
    ctx.beginPath();
    ctx.arc(cx, cy, rf, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Minimalist 2D compass ticks & N/E/S/W cardinal labels rotating with heading
  for (let deg = 0; deg < 360; deg += 30) {
    const ang = (deg * Math.PI) / 180 - ac.heading - Math.PI * 0.5;
    const major = deg % 90 === 0;
    const r0 = r - (major ? 5 : 2.5);
    ctx.strokeStyle = major ? 'rgba(88, 240, 255, 0.65)' : 'rgba(88, 240, 255, 0.22)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
    ctx.stroke();

    if (major) {
      const lbl = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : 'W';
      ctx.fillStyle = deg === 0 ? '#58f0ff' : 'rgba(136, 224, 248, 0.68)';
      ctx.font = '600 7.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, cx + Math.cos(ang) * (r + 8), cy + Math.sin(ang) * (r + 8));
    }
  }

  // Subtle 360° horizontal/vertical radar crosshair axes
  ctx.strokeStyle = 'rgba(88, 240, 255, 0.12)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx, cy + r);
  ctx.stroke();

  // Smooth continuous 360° clockwise radar sweep with soft angular phosphor tail
  if (av.radarMode !== 'STBY') {
    const beamAng = ((av.missionTime * 1.55) % (Math.PI * 2)) - Math.PI * 0.5;
    const slices = 14;
    const totalTrail = 0.95; // ~54° smooth fading wake
    const stepAng = totalTrail / slices;

    for (let i = 0; i < slices; i++) {
      const aEnd = beamAng - i * stepAng;
      const aStart = aEnd - stepAng - 0.004;
      const fade = Math.pow(1 - i / slices, 1.8) * 0.22;
      ctx.fillStyle = `rgba(88, 240, 255, ${fade.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, aStart, aEnd);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(150, 250, 255, 0.88)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(beamAng) * r, cy + Math.sin(beamAng) * r);
    ctx.stroke();
  }

  const ch = Math.cos(ac.heading);
  const sh = Math.sin(ac.heading);
  const toPlanar = (wx: number, wz: number) => {
    const dx = wx - ac.pos.x;
    const dz = wz - ac.pos.z;
    return {
      x: cx + ((dx * ch - dz * sh) / maxRangeM) * r,
      y: cy - ((dx * sh + dz * ch) / maxRangeM) * r,
    };
  };

  // Clip tactical symbols cleanly inside circular radar ring
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  ctx.clip();

  // Airfield Runway 36 vector line on map
  const rwyA = toPlanar(0, -800);
  const rwyB = toPlanar(0, 2400);
  ctx.strokeStyle = 'rgba(78, 255, 180, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(rwyA.x, rwyA.y);
  ctx.lineTo(rwyB.x, rwyB.y);
  ctx.stroke();

  // Plot all live 2D contacts with velocity vectors & lock brackets
  for (const c of world.contacts) {
    if (!c.alive) continue;
    const p = toPlanar(c.pos.x, c.pos.z);
    if (Math.hypot(p.x - cx, p.y - cy) > r - 3) continue;

    const isLocked = c.id === av.lockedTargetId;
    if (c.iff !== 'FRIENDLY') {
      hitTargets.push({ id: c.id, x: p.x, y: p.y });
    }
    drawPlanarContact(ctx, c, p.x, p.y, ac.heading, isLocked, av.units);
  }

  // Active Missiles
  for (const m of world.missiles) {
    const p = toPlanar(m.pos.x, m.pos.z);
    if (Math.hypot(p.x - cx, p.y - cy) > r - 2) continue;
    ctx.fillStyle = m.fromPlayer ? '#58f0ff' : '#ff3e64';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Ownship center delta icon
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#58f0ff';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 5);
  ctx.lineTo(cx + 4, cy + 3.5);
  ctx.lineTo(cx, cy + 1.5);
  ctx.lineTo(cx - 4, cy + 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawPlanarContact(
  ctx: CanvasRenderingContext2D,
  c: Contact,
  px: number,
  py: number,
  ownHdg: number,
  isLocked: boolean,
  units: 'IMP' | 'MET'
): void {
  ctx.save();
  const color =
    c.iff === 'FRIENDLY'
      ? '#4effb4'
      : c.iff === 'GROUND'
      ? '#ffba42'
      : '#ff4268';

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = isLocked ? 0.9 : 0.7;

  // Heading velocity vector line
  if (c.speed > 10) {
    const relHdg = c.heading - ownHdg;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.sin(relHdg) * 11, py - Math.cos(relHdg) * 11);
    ctx.stroke();
  }

  if (c.iff === 'HOSTILE') {
    ctx.beginPath();
    ctx.moveTo(px, py - 4);
    ctx.lineTo(px + 3.6, py + 2.5);
    ctx.lineTo(px - 3.6, py + 2.5);
    ctx.closePath();
    ctx.fill();
  } else if (c.iff === 'FRIENDLY') {
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(px, py - 3.5);
    ctx.lineTo(px + 3.5, py);
    ctx.lineTo(px, py + 3.5);
    ctx.lineTo(px - 3.5, py);
    ctx.closePath();
    ctx.stroke();
  }

  if (isLocked) {
    const b = 6.5;
    const k = 2.5;
    ctx.strokeStyle = '#ffcf54';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(px - b, py - b + k);
    ctx.lineTo(px - b, py - b);
    ctx.lineTo(px - b + k, py - b);
    ctx.moveTo(px + b - k, py - b);
    ctx.lineTo(px + b, py - b);
    ctx.lineTo(px + b, py - b + k);
    ctx.moveTo(px + b, py + b - k);
    ctx.lineTo(px + b, py + b);
    ctx.lineTo(px + b - k, py + b);
    ctx.moveTo(px - b + k, py + b);
    ctx.lineTo(px - b, py + b);
    ctx.lineTo(px - b, py + b - k);
    ctx.stroke();

    const altStr =
      units === 'IMP'
        ? String(Math.round((c.pos.y * M_TO_FT) / 1000)).padStart(2, '0')
        : (c.pos.y / 1000).toFixed(1);
    ctx.font = '500 7px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffcf54';
    ctx.fillText(altStr, px + 7.5, py + 2);
  }
  ctx.restore();
}

function renderPlanarHsi(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  w: number,
  h: number,
  hitTargets: MfdHitTarget[]
): void {
  const { aircraft: ac, avionics: av } = world;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const r = Math.min(w, h) * 0.43;
  const maxRangeM = av.radarRangeNm * NM_TO_M * 0.85;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(88, 240, 255, 0.36)';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  for (let deg = 0; deg < 360; deg += 90) {
    const ang = (deg * Math.PI) / 180 - ac.heading - Math.PI * 0.5;
    const lbl = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : 'W';
    ctx.fillStyle = '#58f0ff';
    ctx.font = '600 7.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, Math.cos(ang) * (r + 8), Math.sin(ang) * (r + 8));
  }

  const ch = Math.cos(ac.heading);
  const sh = Math.sin(ac.heading);
  const toHsi = (wx: number, wz: number) => {
    const dx = wx - ac.pos.x;
    const dz = wz - ac.pos.z;
    return {
      x: ((dx * ch - dz * sh) / maxRangeM) * r,
      y: -((dx * sh + dz * ch) / maxRangeM) * r,
    };
  };

  ctx.strokeStyle = 'rgba(154, 140, 255, 0.58)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  world.waypoints.forEach((wp, i) => {
    const p = toHsi(wp.pos.x, wp.pos.z);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();

  world.waypoints.forEach((wp, idx) => {
    const p = toHsi(wp.pos.x, wp.pos.z);
    const active = idx === av.activeWaypoint;
    ctx.strokeStyle = active ? '#ffcf54' : '#9a8cff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, active ? 4 : 2.8, 0, Math.PI * 2);
    ctx.stroke();
  });

  for (const c of world.contacts) {
    if (!c.alive) continue;
    const p = toHsi(c.pos.x, c.pos.z);
    if (Math.hypot(p.x, p.y) > r - 3) continue;
    const isLocked = c.id === av.lockedTargetId;
    if (c.iff !== 'FRIENDLY') hitTargets.push({ id: c.id, x: cx + p.x, y: cy + p.y });
    drawPlanarContact(ctx, c, p.x, p.y, ac.heading, isLocked, av.units);
  }

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(0, 5);
  ctx.moveTo(-5, 1);
  ctx.lineTo(5, 1);
  ctx.stroke();

  const hdg = String(Math.round(wrapAngle(ac.heading) * RAD) % 360).padStart(3, '0');
  ctx.fillStyle = 'rgba(136, 224, 248, 0.78)';
  ctx.font = '500 7.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`HDG ${hdg}°`, -w * 0.46, h * 0.45);
  ctx.restore();
}

function renderPlanarRwr(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  w: number,
  h: number
): void {
  const { aircraft: ac } = world;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const r = Math.min(w, h) * 0.43;

  ctx.save();
  ctx.strokeStyle = 'rgba(88, 240, 255, 0.36)';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 186, 66, 0.28)';
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255, 62, 100, 0.36)';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.25, 0, Math.PI * 2);
  ctx.stroke();

  for (const c of world.contacts) {
    if (!c.alive || c.iff === 'FRIENDLY' || c.threatLevel === 0) continue;
    const brg = Math.atan2(c.pos.x - ac.pos.x, c.pos.z - ac.pos.z) - ac.heading;
    const ring = c.radarLockingUs ? r * 0.44 : r * 0.78;
    const ex = cx + Math.sin(brg) * ring;
    const ey = cy - Math.cos(brg) * ring;
    const tag = c.iff === 'GROUND' ? c.model.replace('SA-', '') : c.model.slice(0, 2);
    const col = c.radarLockingUs ? '#ff3e64' : '#ffba42';
    if (c.radarLockingUs) {
      ctx.strokeStyle = 'rgba(255, 62, 100, 0.55)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = col;
    ctx.font = '600 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, ex, ey);
  }
  ctx.restore();
}
