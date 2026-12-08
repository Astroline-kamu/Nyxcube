import type { HudColorTheme, Vec3, WorldState } from '../types';
import {
  angleDiff,
  clamp,
  DEG,
  formatAlt,
  formatDist,
  formatSpeed,
  M_TO_FT,
  M_TO_NM,
  MPS_TO_KMH,
  MPS_TO_KTS,
  RAD,
  worldToCam,
  wrapAngle,
} from '../sim/flightSim';
import { computeCCIP, computeDLZ, getLockedTarget } from '../sim/combatSim';
import { CameraProjection, projectCamPoint } from './canopyRenderer';

interface HudThemeColors {
  primary: string;
  glow: string;
  dim: string;
  faint: string;
  accent: string;
  warn: string;
  alert: string;
  friendly: string;
}

export function getHudColors(theme: HudColorTheme): HudThemeColors {
  switch (theme) {
    case 'AMBER':
      return {
        primary: '#ffc857',
        glow: 'rgba(255, 200, 87, 0.34)',
        dim: 'rgba(255, 200, 87, 0.62)',
        faint: 'rgba(255, 200, 87, 0.2)',
        accent: '#63e8ff',
        warn: '#ff8e3c',
        alert: '#ff3e64',
        friendly: '#54e6ff',
      };
    case 'GREEN':
      return {
        primary: '#46ffa2',
        glow: 'rgba(70, 255, 162, 0.34)',
        dim: 'rgba(70, 255, 162, 0.62)',
        faint: 'rgba(70, 255, 162, 0.18)',
        accent: '#54f0ff',
        warn: '#ffbe42',
        alert: '#ff3e64',
        friendly: '#54e6ff',
      };
    case 'CYAN':
    default:
      // Star Citizen Ice-Cyan Holographic Optics
      return {
        primary: '#5cf2ff',
        glow: 'rgba(92, 242, 255, 0.32)',
        dim: 'rgba(136, 224, 248, 0.64)',
        faint: 'rgba(92, 242, 255, 0.18)',
        accent: '#9d8cff',
        warn: '#ffba42',
        alert: '#ff3e64',
        friendly: '#4effb4',
      };
  }
}

/**
 * Star Citizen Diegetic Hairline Central Optics + Everspace 2 Combat Telemetry
 */
export function renderHud(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  proj: CameraProjection
): void {
  const { aircraft: ac, avionics: av } = world;
  const col = getHudColors(av.hudColor);
  const { width, height, cx, cy, focal } = proj;

  // Expanded full-screen Star Citizen optical footprint calibrated to clear fisheye wings cleanly!
  const sideWingReserve = width < 1180 ? 255 : 378;
  const maxClearHalfW = Math.max(146, width * 0.5 - sideWingReserve - 62);
  const hudHalfW = clamp(Math.min(width * 0.195, maxClearHalfW), 144, 256);
  const hudHalfH = clamp(height * 0.275, 160, 265);

  ctx.save();
  ctx.strokeStyle = col.primary;
  ctx.fillStyle = col.primary;
  ctx.shadowColor = col.glow;
  ctx.shadowBlur = 2.0;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';

  // 1. Flight Path Marker projected from true 3D velocity vector
  const fpmWorld: Vec3 = {
    x: ac.pos.x + ac.vel.x * 20,
    y: ac.pos.y + ac.vel.y * 20,
    z: ac.pos.z + ac.vel.z * 20,
  };
  const fpmRaw = projectCamPoint(worldToCam(fpmWorld, ac), proj);
  const fpmX = fpmRaw ? clamp(fpmRaw.x, cx - hudHalfW * 0.72, cx + hudHalfW * 0.72) : cx;
  const fpmY = fpmRaw ? clamp(fpmRaw.y, cy - hudHalfH * 0.75, cy + hudHalfH * 0.75) : cy;

  // 2. Overhead Star Citizen Micro-Telemetry Bars (wider panoramic spread!)
  const locked = getLockedTarget(world);
  const wpt = world.waypoints[av.activeWaypoint] ?? world.waypoints[0];
  renderOverheadCompassAndStatus(ctx, world, cx, Math.max(102, cy - hudHalfH - 42), hudHalfW * 1.56, locked, wpt, col);

  // 3. Minimalist Wide-Open Star Citizen Pitch Ladder & Broken Horizon
  renderPitchLadder(ctx, ac.pitch, ac.roll, cx, cy, focal, hudHalfW, hudHalfH, col);

  // 4. Star Citizen Split-Cross Center Boresight (+) & Velocity Vector (-o-)
  drawStarCitizenCrosshair(ctx, cx, cy, col);
  drawFlightPathMarker(ctx, fpmX, fpmY, ac.aoa, ac.gearDown || ac.aoa > 8, col);

  // 5. Star Citizen Signature Angled Slim `VEL` (Left) & `ALT` (Right) Rails
  renderVelRail(ctx, world, cx - hudHalfW - 14, cy, hudHalfH * 1.38, col);
  renderAltRail(ctx, world, cx + hudHalfW + 14, cy, hudHalfH * 1.38, col);

  // 6. Integrated 3-Arc Diegetic Kinematics Suite (Bottom: Roll/Turn Balance | Right: Up/Down Pitch | Left: Accel)
  renderKinematicArcs(ctx, world, cx, cy, hudHalfW, hudHalfH, col);

  // 7. Star Citizen Lower-Right Mini G-Vector Gimbal & Lower-Left Attitude Disc
  renderLowerMiniGimbals(ctx, world, cx, cy + hudHalfH * 0.94, hudHalfW, col);

  // 7. 360° Off-Screen Directional Threat & Target Ring (Everspace 2 / Ace Combat style)
  renderOffscreenArrowRing(ctx, world, proj, Math.min(hudHalfW, hudHalfH) * 0.96, col);

  // 8. Combat Symbology: Snapping Hex Lock + Everspace 2 Target Shield/Hull Bars + DLZ + Gun/CCIP
  renderTacticalSymbology(ctx, world, proj, fpmX, fpmY, hudHalfW, hudHalfH, locked, wpt, col);

  // 9. Everspace 2 Live 3D Floating Damage & Kill Popups
  renderCombatPopups(ctx, world, proj);

  // 10. Clean Critical Master Warnings
  renderHudWarnings(ctx, world, cx, cy, hudHalfW, hudHalfH, col);

  // 11. G-Force Greyout / Redout & Impact Flash
  renderPhysiologicalVignette(ctx, world, width, height);

  ctx.restore();
}

/**
 * Star Citizen signature overhead status strips (Weapon Heat | Heading Tape | Capacitor Power)
 */
function renderOverheadCompassAndStatus(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  cx: number,
  y: number,
  tapeW: number,
  locked: ReturnType<typeof getLockedTarget>,
  wpt: WorldState['waypoints'][number],
  col: HudThemeColors
): void {
  const { aircraft: ac } = world;
  const hdgDeg = (wrapAngle(ac.heading) * RAD) % 360;
  const halfW = tapeW * 0.5;
  const pxPerDeg = tapeW / 72;

  ctx.save();

  // Flanking overhead Star Citizen micro-bars (left = WEAPON HEAT, right = CAPACITOR)
  const barW = 86;
  const barY = y - 22;
  // Left Heat Bar
  const leftBarX = cx - halfW * 0.72 - barW;
  ctx.strokeStyle = col.faint;
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(leftBarX, barY + 5);
  ctx.lineTo(leftBarX + 8, barY);
  ctx.lineTo(leftBarX + barW, barY);
  ctx.stroke();
  ctx.fillStyle = ac.weaponHeat > 72 ? col.alert : col.primary;
  ctx.fillRect(leftBarX + 10, barY + 3, (barW - 10) * (ac.weaponHeat / 100), 2);
  ctx.font = '500 7.5px "JetBrains Mono", monospace';
  ctx.fillStyle = col.dim;
  ctx.textAlign = 'left';
  ctx.fillText(`THERM ${Math.round(ac.weaponHeat)}%`, leftBarX + 10, barY - 3);

  // Right Capacitor Power Bar
  const rightBarX = cx + halfW * 0.72;
  ctx.strokeStyle = col.faint;
  ctx.beginPath();
  ctx.moveTo(rightBarX, barY);
  ctx.lineTo(rightBarX + barW - 8, barY);
  ctx.lineTo(rightBarX + barW, barY + 5);
  ctx.stroke();
  ctx.fillStyle = col.accent;
  ctx.fillRect(rightBarX, barY + 3, (barW - 10) * (ac.capacitor / 100), 2);
  ctx.textAlign = 'right';
  ctx.fillText(`PWR ${Math.round(ac.capacitor)}%`, rightBarX + barW - 10, barY - 3);

  // Clipped Minimalist Compass Ribbon
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - halfW, y - 18, tapeW, 30);
  ctx.clip();

  ctx.strokeStyle = col.faint;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, y);
  ctx.lineTo(cx + halfW, y);
  ctx.stroke();

  ctx.font = '500 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';

  const startDeg = Math.floor(hdgDeg / 5) * 5 - 38;
  for (let d = startDeg; d <= startDeg + 80; d += 5) {
    const x = cx + (d - hdgDeg) * pxPerDeg;
    if (x < cx - halfW || x > cx + halfW) continue;
    const major = ((d % 10) + 10) % 10 === 0;
    ctx.strokeStyle = major ? col.dim : col.faint;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - (major ? 5 : 2.5));
    ctx.stroke();

    if (major) {
      const norm = ((d % 360) + 360) % 360;
      const label =
        norm === 0
          ? 'N'
          : norm === 90
          ? 'E'
          : norm === 180
          ? 'S'
          : norm === 270
          ? 'W'
          : String(norm).padStart(3, '0');
      ctx.fillStyle = norm % 90 === 0 ? col.primary : col.dim;
      ctx.fillText(label, x, y - 7);
    }
  }

  // Waypoint caret
  const wptBrg = Math.atan2(wpt.pos.x - ac.pos.x, wpt.pos.z - ac.pos.z);
  const wptX = cx + clamp(angleDiff(wptBrg, ac.heading) * RAD, -35, 35) * pxPerDeg;
  ctx.strokeStyle = col.accent;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(wptX, y + 2);
  ctx.lineTo(wptX - 3.5, y + 6.5);
  ctx.lineTo(wptX + 3.5, y + 6.5);
  ctx.closePath();
  ctx.stroke();

  // Locked target azimuth pip
  if (locked) {
    const tBrg = Math.atan2(locked.pos.x - ac.pos.x, locked.pos.z - ac.pos.z);
    const tx = cx + clamp(angleDiff(tBrg, ac.heading) * RAD, -35, 35) * pxPerDeg;
    ctx.fillStyle = col.alert;
    ctx.beginPath();
    ctx.moveTo(tx, y + 1);
    ctx.lineTo(tx - 3.5, y + 5);
    ctx.lineTo(tx, y + 9);
    ctx.lineTo(tx + 3.5, y + 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Center Heading Readout Pointer
  const hdgNum = Math.round(hdgDeg) % 360;
  const hdgStr = String(hdgNum === 0 ? 360 : hdgNum).padStart(3, '0');
  ctx.fillStyle = 'rgba(3, 10, 18, 0.7)';
  ctx.fillRect(cx - 19, y - 24, 38, 15);
  ctx.strokeStyle = col.primary;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(cx - 14, y - 24);
  ctx.lineTo(cx - 19, y - 24);
  ctx.lineTo(cx - 19, y - 9);
  ctx.lineTo(cx - 14, y - 9);
  ctx.moveTo(cx + 14, y - 24);
  ctx.lineTo(cx + 19, y - 24);
  ctx.lineTo(cx + 19, y - 9);
  ctx.lineTo(cx + 14, y - 9);
  ctx.moveTo(cx, y - 9);
  ctx.lineTo(cx, y - 1);
  ctx.stroke();
  ctx.fillStyle = col.primary;
  ctx.font = '600 10.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(hdgStr, cx, y - 16.5);

  ctx.restore();
}

/**
 * Wide-open Star Citizen pitch ladder: delicate outer pitch ticks leaving the center crystal-clear!
 */
function renderPitchLadder(
  ctx: CanvasRenderingContext2D,
  pitch: number,
  roll: number,
  cx: number,
  cy: number,
  focal: number,
  hudHalfW: number,
  hudHalfH: number,
  col: HudThemeColors
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - hudHalfW + 14, cy - hudHalfH + 14, (hudHalfW - 14) * 2, (hudHalfH - 14) * 2);
  ctx.clip();

  ctx.translate(cx, cy);
  ctx.rotate(-roll);

  const pitchDeg = pitch * RAD;
  const pxPerDeg = focal * DEG;
  const horizonY = Math.tan(clamp(pitch, -1.32, 1.32)) * focal;

  ctx.font = '500 8.5px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';

  // Ultra-clean segmented horizon bar
  if (Math.abs(horizonY) < hudHalfH + 100) {
    ctx.strokeStyle = col.primary;
    ctx.lineWidth = 0.75;
    const gap = 42;
    const span = hudHalfW * 0.88;
    ctx.beginPath();
    ctx.moveTo(-span, horizonY);
    ctx.lineTo(-gap, horizonY);
    ctx.moveTo(gap, horizonY);
    ctx.lineTo(span, horizonY);
    ctx.stroke();
  }

  // Wide-spaced Star Citizen pitch ticks (every 5°, wide central gap so combat sightline stays spotless)
  const minStep = Math.max(-85, Math.floor((pitchDeg - 28) / 5) * 5);
  const maxStep = Math.min(85, Math.ceil((pitchDeg + 28) / 5) * 5);

  for (let deg = minStep; deg <= maxStep; deg += 5) {
    if (deg === 0) continue;
    const y = (pitchDeg - deg) * pxPerDeg;
    if (Math.abs(y) > hudHalfH + 30) continue;

    const fade = clamp(1 - Math.abs(y) / (hudHalfH * 1.08), 0.16, 0.82);
    const isNeg = deg < 0;
    const barGap = 56;
    const barLen = deg % 10 === 0 ? 22 : 11;
    const tickH = isNeg ? -4 : 4;

    ctx.globalAlpha = fade;
    ctx.strokeStyle = col.primary;
    ctx.lineWidth = deg % 10 === 0 ? 0.7 : 0.55;
    ctx.setLineDash(isNeg ? [4, 3] : []);

    ctx.beginPath();
    ctx.moveTo(-barGap, y + tickH);
    ctx.lineTo(-barGap, y);
    ctx.lineTo(-barGap - barLen, y);
    ctx.moveTo(barGap, y + tickH);
    ctx.lineTo(barGap, y);
    ctx.lineTo(barGap + barLen, y);
    ctx.stroke();

    ctx.setLineDash([]);

    if (deg % 10 === 0 || Math.abs(deg) === 5) {
      const label = `${deg > 0 ? '+' : ''}${deg}`;
      ctx.fillStyle = col.dim;
      ctx.textAlign = 'right';
      ctx.fillText(label, -barGap - barLen - 5, y);
      ctx.textAlign = 'left';
      ctx.fillText(label, barGap + barLen + 5, y);
    }
  }

  ctx.globalAlpha = 1;
  ctx.restore();
}

/** Crisp Star Citizen segmented boresight crosshair (+) */
function drawStarCitizenCrosshair(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  col: HudThemeColors
): void {
  ctx.save();
  ctx.strokeStyle = col.primary;
  ctx.fillStyle = col.primary;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(cx - 11, cy);
  ctx.lineTo(cx - 4, cy);
  ctx.moveTo(cx + 4, cy);
  ctx.lineTo(cx + 11, cy);
  ctx.moveTo(cx, cy - 11);
  ctx.lineTo(cx, cy - 4);
  ctx.moveTo(cx, cy + 4);
  ctx.lineTo(cx, cy + 11);
  ctx.stroke();
  ctx.fillRect(cx - 0.75, cy - 0.75, 1.5, 1.5);
  ctx.restore();
}

function drawFlightPathMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  aoa: number,
  showBracket: boolean,
  col: HudThemeColors
): void {
  ctx.save();
  ctx.strokeStyle = col.dim;
  ctx.lineWidth = 0.8;
  const r = 4.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.moveTo(x - r - 8, y);
  ctx.lineTo(x - r, y);
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + r + 8, y);
  ctx.moveTo(x, y - r);
  ctx.lineTo(x, y - r - 5);
  ctx.stroke();

  if (showBracket) {
    const aoaOffset = clamp((aoa - 8.1) * 3.4, -24, 24);
    ctx.strokeStyle = aoa > 16 ? col.warn : col.faint;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(x, y + aoaOffset, 19, Math.PI * 0.78, Math.PI * 1.22);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Star Citizen signature curved/angled left VEL rail with adjacent thin crimson Boost/Speed bar!
 */
function renderVelRail(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  x: number,
  cy: number,
  tapeH: number,
  col: HudThemeColors
): void {
  const { aircraft: ac, avionics: av } = world;
  const halfH = tapeH * 0.5;
  const spdVal = av.units === 'IMP' ? ac.ias * MPS_TO_KTS : ac.ias * MPS_TO_KMH;
  const step = av.units === 'IMP' ? 20 : 40;
  const pxPerUnit = tapeH / (av.units === 'IMP' ? 185 : 350);

  ctx.save();
  // Star Citizen slanted outer glass frame hint around VEL rail
  ctx.strokeStyle = col.faint;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(x - 24, cy - halfH - 8);
  ctx.lineTo(x + 4, cy - halfH - 4);
  ctx.lineTo(x + 4, cy + halfH + 4);
  ctx.lineTo(x - 24, cy + halfH + 8);
  ctx.stroke();

  // Inner thin Star Citizen crimson/cyan velocity-limiter / AB power line!
  const limiterX = x + 9;
  const thrFrac = clamp(ac.throttle, 0, 1);
  ctx.strokeStyle = 'rgba(255, 62, 100, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(limiterX, cy - halfH);
  ctx.lineTo(limiterX, cy + halfH);
  ctx.stroke();
  ctx.strokeStyle = ac.afterburner ? '#ff3e64' : col.primary;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(limiterX, cy + halfH);
  ctx.lineTo(limiterX, cy + halfH - tapeH * thrFrac);
  ctx.stroke();

  // Clipped sliding speed ticks
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 58, cy - halfH, 64, tapeH);
  ctx.clip();

  ctx.strokeStyle = col.dim;
  ctx.fillStyle = col.dim;
  ctx.lineWidth = 0.6;
  ctx.font = '500 8.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  const base = Math.floor(spdVal / step) * step;
  for (let v = base - step * 6; v <= base + step * 6; v += step) {
    if (v < 0) continue;
    const ty = cy - (v - spdVal) * pxPerUnit;
    if (ty < cy - halfH || ty > cy + halfH) continue;
    const major = v % (step * 2) === 0;
    ctx.beginPath();
    ctx.moveTo(x + 4, ty);
    ctx.lineTo(x + 4 - (major ? 7 : 3.5), ty);
    ctx.stroke();
    if (major) {
      ctx.fillText(String(v), x - 6, ty);
    }
  }
  ctx.restore();

  // Star Citizen cardless open laser pointer & underline for live airspeed
  ctx.strokeStyle = ac.stall ? col.alert : col.primary;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(x + 3, cy);
  ctx.lineTo(x - 4, cy + 9);
  ctx.lineTo(x - 46, cy + 9);
  ctx.moveTo(x + 3, cy);
  ctx.lineTo(x - 4, cy - 9);
  ctx.stroke();

  ctx.fillStyle = ac.stall ? col.alert : '#f0fdff';
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(formatSpeed(ac.ias, av.units), x - 8, cy);

  // Header & Mach sub-readout
  ctx.fillStyle = col.dim;
  ctx.font = '600 8px "Orbitron", "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(av.units === 'IMP' ? 'VEL KTS' : 'VEL KMH', x + 4, cy - halfH - 13);

  ctx.font = '500 9.5px "JetBrains Mono", monospace';
  ctx.fillStyle = ac.mach >= 1.0 ? col.warn : col.primary;
  ctx.fillText(`M ${ac.mach.toFixed(2)}`, x + 4, cy + halfH + 17);
  ctx.fillStyle = col.dim;
  ctx.font = '500 8.5px "JetBrains Mono", monospace';
  ctx.fillText(`α ${ac.aoa.toFixed(1)}°`, x + 4, cy + halfH + 29);

  ctx.restore();
}

/**
 * Star Citizen signature right ALT rail
 */
function renderAltRail(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  x: number,
  cy: number,
  tapeH: number,
  col: HudThemeColors
): void {
  const { aircraft: ac, avionics: av } = world;
  const halfH = tapeH * 0.5;
  const altVal = av.units === 'IMP' ? ac.pos.y * M_TO_FT : ac.pos.y;
  const step = av.units === 'IMP' ? 500 : 200;
  const pxPerUnit = tapeH / (av.units === 'IMP' ? 3200 : 1200);

  ctx.save();
  ctx.strokeStyle = col.faint;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(x + 24, cy - halfH - 8);
  ctx.lineTo(x - 4, cy - halfH - 4);
  ctx.lineTo(x - 4, cy + halfH + 4);
  ctx.lineTo(x + 24, cy + halfH + 8);
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 6, cy - halfH, 68, tapeH);
  ctx.clip();

  ctx.strokeStyle = col.dim;
  ctx.fillStyle = col.dim;
  ctx.lineWidth = 0.6;
  ctx.font = '500 8.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const base = Math.floor(altVal / step) * step;
  for (let v = base - step * 5; v <= base + step * 5; v += step) {
    if (v < 0) continue;
    const ty = cy - (v - altVal) * pxPerUnit;
    if (ty < cy - halfH || ty > cy + halfH) continue;
    const major = v % (step * 2) === 0;
    ctx.beginPath();
    ctx.moveTo(x - 4, ty);
    ctx.lineTo(x - 4 + (major ? 7 : 3.5), ty);
    ctx.stroke();
    if (major) {
      const lbl = av.units === 'IMP' ? (v / 1000).toFixed(1) : String(v);
      ctx.fillText(lbl, x + 6, ty);
    }
  }
  ctx.restore();

  // VSI Caret
  const vsiY = cy - clamp(ac.vsi / 85, -1, 1) * (halfH * 0.78);
  ctx.fillStyle = col.primary;
  ctx.beginPath();
  ctx.moveTo(x - 6, vsiY);
  ctx.lineTo(x - 11.5, vsiY - 3);
  ctx.lineTo(x - 11.5, vsiY + 3);
  ctx.closePath();
  ctx.fill();

  // Star Citizen cardless open laser pointer & underline for live altitude
  ctx.strokeStyle = ac.pullUp ? col.alert : col.primary;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(x - 3, cy);
  ctx.lineTo(x + 4, cy + 9);
  ctx.lineTo(x + 56, cy + 9);
  ctx.moveTo(x - 3, cy);
  ctx.lineTo(x + 4, cy - 9);
  ctx.stroke();

  ctx.fillStyle = ac.pullUp ? col.alert : '#f0fdff';
  ctx.font = '600 12.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(formatAlt(ac.pos.y, av.units), x + 8, cy);

  ctx.fillStyle = col.dim;
  ctx.font = '600 8px "Orbitron", "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(av.units === 'IMP' ? 'ALT FT' : 'ALT M', x - 4, cy - halfH - 13);

  ctx.font = '500 9.5px "JetBrains Mono", monospace';
  ctx.fillStyle = ac.agl < 350 ? col.warn : col.primary;
  ctx.fillText(`AGL ${formatAlt(ac.agl, av.units)}`, x - 4, cy + halfH + 17);

  ctx.restore();
}

/**
 * Integrated 3-Arc Diegetic Peripheral Kinematics HUD:
 *  - Bottom Wide Arc: Roll & L/R Turn balance + angular velocity & turning acceleration
 *  - Right Tall Arc:  Up/Down pitch rate & vertical G-acceleration surge
 *  - Left Tall Arc:   Longitudinal thrust/brake acceleration (0 = center cruise balance)
 */
function renderKinematicArcs(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  cx: number,
  cy: number,
  hudHalfW: number,
  hudHalfH: number,
  col: HudThemeColors
): void {
  const ac = world.aircraft;

  ctx.save();
  ctx.lineCap = 'butt';

  // Helper: draw a balanced center-zero glowing arc with fine radial scale ticks + moving tip caret
  const drawBalancedArc = (opts: {
    radius: number;
    centerAng: number;
    halfSpan: number;
    // +1 moves clockwise (+ang) or counter-clockwise (-ang) depending on dirSign
    dirSign: 1 | -1;
    mainNorm: number;       // [-1, 1] primary fill along arc
    subNorm: number;        // [-1, 1] outer companion hairline (acceleration / turn surge)
    mainColor: string;
    subColor: string;
    ticks: number;
    label: string;
    valueText: string;
    subText: string;
    textOutwardOffset: number;
    textAlignMode: 'center' | 'left' | 'right';
  }) => {
    const {
      radius,
      centerAng,
      halfSpan,
      dirSign,
      mainNorm,
      subNorm,
      mainColor,
      subColor,
      ticks,
      label,
      valueText,
      subText,
      textOutwardOffset,
      textAlignMode,
    } = opts;

    const aMin = centerAng - halfSpan;
    const aMax = centerAng + halfSpan;

    // 1) Whisper-thin base arc track
    ctx.shadowBlur = 0;
    ctx.strokeStyle = col.faint;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, aMin, aMax, false);
    ctx.stroke();

    // Subtle outer companion track (for acceleration / turn rate)
    const outerR = radius + 6.5;
    ctx.strokeStyle = 'rgba(88, 240, 255, 0.10)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, aMin, aMax, false);
    ctx.stroke();

    // 2) Fine radial tick marks along the arc (center balance tick is longest & brightest!)
    for (let i = -ticks; i <= ticks; i++) {
      const a = centerAng + (i / ticks) * halfSpan;
      const isCenter = i === 0;
      const isEnd = Math.abs(i) === ticks;
      const len = isCenter ? 7.5 : isEnd ? 5.5 : 3.2;
      const r0 = radius - (isCenter ? 2.5 : 0);
      const r1 = radius + len;
      ctx.strokeStyle = isCenter ? '#e8fbff' : col.dim;
      ctx.lineWidth = isCenter ? 1.25 : 0.65;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }

    // 3) Glowing main dynamic fill expanding from center equilibrium
    const nMain = clamp(mainNorm, -1, 1);
    const tipAng = centerAng + dirSign * nMain * halfSpan;
    if (Math.abs(nMain) > 0.015) {
      ctx.save();
      ctx.strokeStyle = mainColor;
      ctx.shadowColor = mainColor;
      ctx.shadowBlur = 7;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, centerAng, tipAng, tipAng < centerAng);
      ctx.stroke();
      ctx.restore();
    }

    // 4) Companion outer thin glow arc (turn rate / acceleration surge)
    const nSub = clamp(subNorm, -1, 1);
    const subAng = centerAng + dirSign * nSub * halfSpan;
    if (Math.abs(nSub) > 0.02) {
      ctx.save();
      ctx.strokeStyle = subColor;
      ctx.shadowColor = subColor;
      ctx.shadowBlur = 5;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, centerAng, subAng, subAng < centerAng);
      ctx.stroke();
      ctx.restore();
    }

    // 5) Crisp diamond/caret pointer riding on the live tip of the main arc
    const tx = cx + Math.cos(tipAng) * radius;
    const ty = cy + Math.sin(tipAng) * radius;
    const nx = Math.cos(tipAng);
    const ny = Math.sin(tipAng);
    const px = -ny;
    const py = nx;
    ctx.fillStyle = Math.abs(nMain) > 0.04 ? mainColor : '#dff8ff';
    ctx.beginPath();
    ctx.moveTo(tx - nx * 5.5, ty - ny * 5.5);
    ctx.lineTo(tx + px * 3.2 - nx * 1.2, ty + py * 3.2 - ny * 1.2);
    ctx.lineTo(tx + nx * 2.5, ty + ny * 2.5);
    ctx.lineTo(tx - px * 3.2 - nx * 1.2, ty - py * 3.2 - ny * 1.2);
    ctx.closePath();
    ctx.fill();

    // 6) Whisper-clean integrated floating readout anchored right outside the center of the arc
    const lx = cx + Math.cos(centerAng) * (radius + textOutwardOffset);
    const ly = cy + Math.sin(centerAng) * (radius + textOutwardOffset);
    ctx.shadowBlur = 0;
    ctx.textBaseline = 'middle';
    ctx.textAlign = textAlignMode;

    if (textAlignMode === 'center') {
      // Bottom arc: single airy telemetry line directly beneath the equilibrium notch
      ctx.font = '600 8px "Orbitron", "JetBrains Mono", monospace';
      ctx.fillStyle = col.dim;
      ctx.fillText(label, lx, ly - 5.5);
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = Math.abs(nMain) > 0.65 ? col.warn : '#e8fbff';
      ctx.fillText(`${valueText}  ·  ${subText}`, lx, ly + 6.5);
    } else {
      // Side arcs: header perched neatly at top tip of arc; live readout rides cleanly beside moving caret
      const topAng = centerAng + dirSign * (halfSpan + 0.09);
      const hx = cx + Math.cos(topAng) * (radius + textOutwardOffset * 0.5);
      const hy = cy + Math.sin(topAng) * (radius + textOutwardOffset * 0.5);
      const tipLabelAng = centerAng + dirSign * clamp(nMain, -0.78, 0.78) * halfSpan;
      const sx = cx + Math.cos(tipLabelAng) * (radius + textOutwardOffset);
      const sy = cy + Math.sin(tipLabelAng) * (radius + textOutwardOffset);
      ctx.font = '600 7.5px "Orbitron", "JetBrains Mono", monospace';
      ctx.fillStyle = col.dim;
      ctx.fillText(label, hx, hy);
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.fillStyle = Math.abs(nMain) > 0.65 ? mainColor : '#e8fbff';
      ctx.fillText(valueText, sx, sy - 5);
      ctx.font = '500 8px "JetBrains Mono", monospace';
      ctx.fillStyle = col.dim;
      ctx.fillText(subText, sx, sy + 6);
    }
  };

  const fmtS = (v: number, d = 1) => `${v >= 0 ? '+' : ''}${v.toFixed(d)}`;

  // 1) BOTTOM WIDE SWEEPING ARC: Roll/Rotation balance (main) + L/R Turn Rate & Accel (outer companion)
  // Center = PI/2 (6 o'clock). dirSign = -1 so +Right moves toward PI/2 - span (+X right)!
  const botR = Math.min(hudHalfH * 0.98, Math.max(hudHalfW * 0.96, 175));
  const rollNorm = clamp(ac.roll / 1.15 + ac.rollRateDeg / 210, -1, 1);
  const turnNorm = clamp(ac.turnRateDeg / 26, -1, 1);
  const turnDir = ac.turnRateDeg > 0.6 ? '►' : ac.turnRateDeg < -0.6 ? '◄' : '◆';
  drawBalancedArc({
    radius: botR,
    centerAng: Math.PI * 0.5,
    halfSpan: 44 * DEG,
    dirSign: -1,
    mainNorm: rollNorm,
    subNorm: turnNorm,
    mainColor: Math.abs(ac.rollRateDeg) > 70 ? col.warn : col.primary,
    subColor: Math.abs(ac.latAccel) > 45 ? col.warn : col.accent,
    ticks: 6,
    label: 'ROLL // TURN',
    valueText: `旋 ${fmtS(ac.rollRateDeg, 0)}°/s (${fmtS(ac.rollAccelDeg, 0)}°/s²)`,
    subText: `${turnDir}${Math.abs(ac.turnRateDeg).toFixed(1)}°/s · 横${fmtS(ac.latAccel, 0)}m/s²`,
    textOutwardOffset: 24,
    textAlignMode: 'center',
  });

  // 2) RIGHT TALL SWEEPING ARC: Up/Down Pitch Rate (main) + Vertical G-Accel Surge (outer companion)
  // Center = 0 (3 o'clock). dirSign = -1 so +Up moves toward -span (-Y up)!
  const sideR = Math.min(hudHalfW - 22, hudHalfH * 0.96);
  const pitchRateNorm = clamp(ac.pitchRateDeg / 24, -1, 1);
  const pitchAccelNorm = clamp((ac.gLoad - 1.0) / 5.5, -1, 1);
  drawBalancedArc({
    radius: sideR,
    centerAng: 0,
    halfSpan: 34 * DEG,
    dirSign: -1,
    mainNorm: pitchRateNorm,
    subNorm: pitchAccelNorm,
    mainColor: Math.abs(pitchRateNorm) > 0.72 ? col.warn : col.primary,
    subColor: ac.overG ? col.alert : col.accent,
    ticks: 4,
    label: 'PITCH',
    valueText: `${fmtS(ac.pitchRateDeg, 1)}°/s`,
    subText: `${ac.gLoad.toFixed(1)}G`,
    textOutwardOffset: -14,
    textAlignMode: 'right',
  });

  // 3) LEFT TALL SWEEPING ARC: Forward / Braking Linear Acceleration (0 = center cruise balance)
  // Center = PI (9 o'clock). dirSign = +1 so +Accel moves toward PI + span (-Y up)!
  const longAccNorm = clamp(ac.longAccel / 22, -1, 1);
  const turnAccNorm = clamp(ac.turnAccelDeg / 55, -1, 1);
  const accMainCol =
    ac.longAccel < -3.5 ? col.alert : ac.longAccel > 6.5 ? col.warn : col.primary;
  drawBalancedArc({
    radius: sideR,
    centerAng: Math.PI,
    halfSpan: 34 * DEG,
    dirSign: 1,
    mainNorm: longAccNorm,
    subNorm: turnAccNorm,
    mainColor: accMainCol,
    subColor: col.accent,
    ticks: 4,
    label: 'ACCEL',
    valueText: `${fmtS(ac.longAccel, 1)}m/s²`,
    subText: `α${fmtS(ac.turnAccelDeg, 0)}°/s²`,
    textOutwardOffset: -14,
    textAlignMode: 'left',
  });

  ctx.restore();
}

/**
 * Star Citizen signature lower mini-gimbals (Left: attitude roll disc, Right: 3D G-Force gimbal like `sc_hud.png`!)
 */
function renderLowerMiniGimbals(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  cx: number,
  y: number,
  hudHalfW: number,
  col: HudThemeColors
): void {
  const ac = world.aircraft;

  ctx.save();
  ctx.shadowBlur = 0;

  // Lower-left mini 3D roll horizon ring
  const lx = cx - hudHalfW - 4;
  ctx.save();
  ctx.translate(lx, y);
  ctx.strokeStyle = col.faint;
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = col.alert;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 14, Math.PI + ac.roll * 0.4 - 0.4, Math.PI + ac.roll * 0.4 + 0.4);
  ctx.stroke();
  ctx.restore();

  // Lower-right mini 3D G-Force Axis Gimbal (`1.4G`)
  const rx = cx + hudHalfW + 4;
  ctx.save();
  ctx.translate(rx, y);
  ctx.strokeStyle = col.dim;
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.lineTo(9, 0);
  ctx.moveTo(0, -9);
  ctx.lineTo(0, 9);
  ctx.stroke();
  // Live G vector needle
  const gx = clamp(ac.stickRoll * 7.5, -8, 8);
  const gy = clamp((ac.gLoad - 1) * 1.3, -8, 8);
  ctx.strokeStyle = ac.overG ? col.alert : col.alert;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(gx, gy);
  ctx.stroke();
  ctx.fillStyle = ac.overG ? col.alert : col.primary;
  ctx.font = '600 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${ac.gLoad.toFixed(1)}G`, 12, 3);
  ctx.restore();

  ctx.restore();
}

/**
 * 360° Off-screen directional arrows around a subtle central ring (Everspace 2 / Ace Combat situational awareness!)
 */
function renderOffscreenArrowRing(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  proj: CameraProjection,
  ringR: number,
  col: HudThemeColors
): void {
  const { aircraft: ac, avionics: av } = world;
  const { cx, cy, width, height } = proj;

  ctx.save();
  ctx.shadowBlur = 0;

  // Whisper-thin guidance circle
  ctx.strokeStyle = 'rgba(92, 242, 255, 0.08)';
  ctx.lineWidth = 0.55;
  ctx.setLineDash([6, 10]);
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Arrows for all off-screen hostiles
  for (const c of world.contacts) {
    if (!c.alive || c.iff === 'FRIENDLY') continue;
    const cam = worldToCam(c.pos, ac);
    const pt = projectCamPoint(cam, proj);
    const onScreen =
      pt !== null && pt.x > 60 && pt.x < width - 60 && pt.y > 60 && pt.y < height - 60;
    if (onScreen) continue;

    const ang = Math.atan2(-cam.y, cam.x);
    const isLocked = c.id === av.lockedTargetId;
    const ax = cx + Math.cos(ang) * ringR;
    const ay = cy + Math.sin(ang) * ringR;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = isLocked ? col.warn : 'rgba(255, 62, 100, 0.65)';
    const sz = isLocked ? 9.5 : 5.5;
    ctx.beginPath();
    ctx.moveTo(sz, 0);
    ctx.lineTo(-sz * 0.45, -sz * 0.52);
    ctx.lineTo(-sz * 0.1, 0);
    ctx.lineTo(-sz * 0.45, sz * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (isLocked) {
      const offDeg = Math.round(Math.atan2(Math.hypot(cam.x, cam.y), cam.z) * RAD);
      ctx.fillStyle = col.warn;
      ctx.font = '600 8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `${offDeg}°`,
        cx + Math.cos(ang) * (ringR - 16),
        cy + Math.sin(ang) * (ringR - 16) + 3
      );
    }
  }

  // Flashing directional arrows for incoming enemy missiles!
  const flash = Math.floor(av.missionTime * 10) % 2 === 0;
  for (const m of world.missiles) {
    if (m.fromPlayer || !m.active) continue;
    const cam = worldToCam(m.pos, ac);
    const ang = Math.atan2(-cam.y, cam.x);
    const distM = Math.hypot(cam.x, cam.y, cam.z);
    const rM = ringR * 0.84;
    const ax = cx + Math.cos(ang) * rM;
    const ay = cy + Math.sin(ang) * rM;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = flash ? '#ff3e64' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-5, -6);
    ctx.lineTo(-1, 0);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ff3e64';
    ctx.font = '700 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `MSL ${(distM / 1000).toFixed(1)}K`,
      cx + Math.cos(ang) * (rM - 20),
      cy + Math.sin(ang) * (rM - 20) + 3
    );
  }

  ctx.restore();
}

function renderTacticalSymbology(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  proj: CameraProjection,
  fpmX: number,
  fpmY: number,
  hudHalfW: number,
  hudHalfH: number,
  locked: ReturnType<typeof getLockedTarget>,
  wpt: WorldState['waypoints'][number],
  col: HudThemeColors
): void {
  const { aircraft: ac, avionics: av } = world;
  const { cx, cy } = proj;

  // 1. Waypoint Spatial Beacon
  const wptPt = projectCamPoint(worldToCam(wpt.pos, ac), proj);
  if (wptPt && Math.abs(wptPt.x - cx) < hudHalfW && Math.abs(wptPt.y - cy) < hudHalfH) {
    ctx.save();
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(wptPt.x, wptPt.y - 6);
    ctx.lineTo(wptPt.x + 6, wptPt.y);
    ctx.lineTo(wptPt.x, wptPt.y + 6);
    ctx.lineTo(wptPt.x - 6, wptPt.y);
    ctx.closePath();
    ctx.stroke();
    ctx.font = '500 8px "JetBrains Mono", monospace';
    ctx.fillStyle = col.accent;
    ctx.textAlign = 'center';
    ctx.fillText(`W${wpt.id}`, wptPt.x, wptPt.y + 14);
    ctx.restore();
  }

  // 2. Secondary Contacts (Minimalist diamonds + mini HP tick if damaged)
  for (const c of world.contacts) {
    if (!c.alive || c.id === av.lockedTargetId) continue;
    const cam = worldToCam(c.pos, ac);
    const pt = projectCamPoint(cam, proj);
    if (!pt || pt.x < 40 || pt.x > proj.width - 40 || pt.y < 40 || pt.y > proj.height - 40) continue;

    ctx.save();
    if (c.iff === 'FRIENDLY') {
      ctx.strokeStyle = col.friendly;
      ctx.fillStyle = col.friendly;
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '500 8px "JetBrains Mono", monospace';
      ctx.fillText(c.callsign, pt.x + 8, pt.y + 2.5);
    } else {
      ctx.strokeStyle = c.empStunTimer > 0 ? col.primary : 'rgba(255, 86, 120, 0.58)';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y - 5);
      ctx.lineTo(pt.x + 5, pt.y);
      ctx.lineTo(pt.x, pt.y + 5);
      ctx.lineTo(pt.x - 5, pt.y);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Locked Target: Snapping Star Citizen Hex Reticle + Everspace 2 Shield/Hull Info Card!
  if (locked) {
    const cam = worldToCam(locked.pos, ac);
    const dist = Math.hypot(cam.x, cam.y, cam.z);
    const relVx = ac.vel.x - locked.vel.x;
    const relVy = ac.vel.y - locked.vel.y;
    const relVz = ac.vel.z - locked.vel.z;
    const losX = (locked.pos.x - ac.pos.x) / (dist || 1);
    const losY = (locked.pos.y - ac.pos.y) / (dist || 1);
    const losZ = (locked.pos.z - ac.pos.z) / (dist || 1);
    const closureMps = relVx * losX + relVy * losY + relVz * losZ;
    const closureDisp = Math.round(
      av.units === 'IMP' ? closureMps * MPS_TO_KTS : closureMps * MPS_TO_KMH
    );

    const pt = projectCamPoint(cam, proj);
    const inView =
      pt !== null && pt.x > 40 && pt.x < proj.width - 40 && pt.y > 40 && pt.y < proj.height - 40;

    if (pt && inView) {
      ctx.save();
      const tdColor =
        locked.empStunTimer > 0
          ? col.primary
          : locked.radarLockingUs
          ? col.alert
          : '#ff5276';
      ctx.strokeStyle = tdColor;
      ctx.fillStyle = tdColor;

      // Smooth shrinking lock-on snap scale (2.1x -> 1.0x on target acquisition!)
      const snapScale = 1 + Math.pow(1 - av.lockAnim, 2) * 1.1;
      const hexR = 16 * snapScale;
      const rot = av.missionTime * 0.7;

      ctx.lineWidth = 0.85;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(rot);
      for (let i = 0; i < 6; i++) {
        const a0 = (i * Math.PI) / 3 + 0.14;
        const a1 = ((i + 1) * Math.PI) / 3 - 0.14;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a0) * hexR, Math.sin(a0) * hexR);
        ctx.lineTo(Math.cos(a1) * hexR, Math.sin(a1) * hexR);
        ctx.stroke();
      }
      ctx.restore();

      // Inner diamond pip
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y - 6);
      ctx.lineTo(pt.x + 6, pt.y);
      ctx.lineTo(pt.x, pt.y + 6);
      ctx.lineTo(pt.x - 6, pt.y);
      ctx.closePath();
      ctx.stroke();

      // Floating cardless Everspace 2 Target Telemetry directly integrated onto hairline leader!
      const lx = pt.x + 17;
      const ly = pt.y - 14;
      const lineLen = 118;
      ctx.strokeStyle = tdColor;
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(pt.x + 11, pt.y - 7);
      ctx.lineTo(lx + 4, ly);
      ctx.lineTo(lx + lineLen, ly);
      ctx.stroke();

      const unitD = av.units === 'IMP' ? 'NM' : 'KM';
      ctx.fillStyle = '#f0fcff';
      ctx.font = '600 8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${locked.callsign} // ${locked.model}`, lx + 6, ly - 4);

      // Class & Range floating directly beneath leader line (zero card fill!)
      ctx.fillStyle = locked.empStunTimer > 0 ? col.primary : col.dim;
      ctx.font = '500 7.5px "JetBrains Mono", monospace';
      const statusTag = locked.empStunTimer > 0 ? 'EMP JAM' : locked.threatClass;
      ctx.fillText(
        `${statusTag} · ${formatDist(dist, av.units)}${unitD} Vc${closureDisp >= 0 ? '+' : ''}${closureDisp}`,
        lx + 6,
        ly + 9
      );

      // Pure 2px floating Shield & Hull hairlines directly under text
      const barX = lx + 6;
      const barW = lineLen - 10;
      const shFrac = clamp(locked.shield / locked.maxShield, 0, 1);
      const hpFrac = clamp(locked.hp / locked.maxHp, 0, 1);

      ctx.fillStyle = 'rgba(88, 240, 255, 0.16)';
      ctx.fillRect(barX, ly + 14, barW, 2);
      ctx.fillStyle = '#58f0ff';
      ctx.fillRect(barX, ly + 14, barW * shFrac, 2);

      ctx.fillStyle = 'rgba(255, 62, 100, 0.18)';
      ctx.fillRect(barX, ly + 18, barW, 2);
      ctx.fillStyle = '#ff4b72';
      ctx.fillRect(barX, ly + 18, barW * hpFrac, 2);

      ctx.restore();
    }

    // DLZ Bar tucked along inner right of HUD
    if (av.masterMode === 'AA' && (av.selectedWeapon === 'AIM-120D' || av.selectedWeapon === 'AIM-9X')) {
      renderDLZ(ctx, world, dist, closureMps, cx + hudHalfW - 22, cy, hudHalfH * 0.96, col);
    }

    // AIM-9X IR Seeker
    if (av.masterMode === 'AA' && av.selectedWeapon === 'AIM-9X') {
      const seekerR = 46;
      ctx.save();
      ctx.strokeStyle = av.irLockQuality > 0.72 ? col.warn : col.faint;
      ctx.lineWidth = 0.65;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(cx, cy, seekerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const sx = pt && av.irLockQuality > 0.45 ? cx + (pt.x - cx) * av.irLockQuality : cx;
      const sy = pt && av.irLockQuality > 0.45 ? cy + (pt.y - cy) * av.irLockQuality : cy;
      const dSz = av.irLockQuality > 0.72 ? 8.5 : 5.5;
      ctx.strokeStyle = av.irLockQuality > 0.72 ? col.warn : col.primary;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(sx, sy - dSz);
      ctx.lineTo(sx + dSz, sy);
      ctx.lineTo(sx, sy + dSz);
      ctx.lineTo(sx - dSz, sy);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    if (av.selectedWeapon === 'GUN') {
      renderGunFunnel(ctx, world, proj, locked, dist, col);
    }
  } else if (av.selectedWeapon === 'GUN') {
    renderGunFunnel(ctx, world, proj, null, 0, col);
  }

  // 4. CCIP Bombing Pipper
  if (av.masterMode === 'AG' || av.selectedWeapon === 'GBU-38') {
    const impact = computeCCIP(world);
    if (impact) {
      const ip = projectCamPoint(worldToCam(impact, ac), proj);
      if (ip && ip.x > 0 && ip.x < proj.width && ip.y > 0 && ip.y < proj.height) {
        ctx.save();
        ctx.strokeStyle = col.primary;
        ctx.lineWidth = 0.7;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(fpmX, fpmY + 7);
        ctx.lineTo(ip.x, ip.y - 12);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(ip.x, ip.y, 11, 0, Math.PI * 2);
        ctx.moveTo(ip.x - 16, ip.y);
        ctx.lineTo(ip.x - 11, ip.y);
        ctx.moveTo(ip.x + 11, ip.y);
        ctx.lineTo(ip.x + 16, ip.y);
        ctx.moveTo(ip.x, ip.y - 16);
        ctx.lineTo(ip.x, ip.y - 11);
        ctx.moveTo(ip.x, ip.y + 11);
        ctx.lineTo(ip.x, ip.y + 16);
        ctx.stroke();
        ctx.font = '600 8.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('CCIP', ip.x, ip.y + 24);
        ctx.restore();
      }
    }
  }

  // 5. Active Missile Time-of-Flight Pill
  const activePlayerMissile = world.missiles.find((m) => m.fromPlayer && m.active);
  if (activePlayerMissile) {
    const tgt = world.contacts.find((c) => c.id === activePlayerMissile.targetId && c.alive);
    const ttg = tgt
      ? Math.max(
          0,
          Math.round(
            Math.hypot(
              tgt.pos.x - activePlayerMissile.pos.x,
              tgt.pos.y - activePlayerMissile.pos.y,
              tgt.pos.z - activePlayerMissile.pos.z
            ) / Math.max(activePlayerMissile.speed, 250)
          )
        )
      : Math.max(0, Math.round(activePlayerMissile.maxAge - activePlayerMissile.age));

    ctx.save();
    const badgeY = cy + hudHalfH + 14;
    ctx.strokeStyle = col.warn;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(cx - 58, badgeY + 7);
    ctx.lineTo(cx + 58, badgeY + 7);
    ctx.stroke();
    ctx.fillStyle = col.warn;
    ctx.font = '600 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`MSL ACT · TTI ${String(ttg).padStart(2, '0')}S`, cx, badgeY);
    ctx.restore();
  }
}

/** Floating Everspace 2 style 3D damage numbers & DESTROYED kill confirmations */
function renderCombatPopups(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  proj: CameraProjection
): void {
  const ac = world.aircraft;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const pop of world.popups) {
    const pt = projectCamPoint(worldToCam(pop.pos, ac), proj);
    if (!pt) continue;
    const t = pop.age / pop.maxAge;
    const alpha = clamp(1 - t * t, 0, 1);
    const driftY = -t * 26;

    ctx.globalAlpha = alpha;
    ctx.fillStyle = pop.color;
    ctx.font = '700 13px "Orbitron", "JetBrains Mono", monospace';
    ctx.fillText(pop.text, pt.x, pt.y + driftY);
    if (pop.subtext) {
      ctx.font = '600 8.5px "JetBrains Mono", monospace';
      ctx.fillStyle = '#e8fbff';
      ctx.fillText(pop.subtext, pt.x, pt.y + driftY + 13);
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function renderDLZ(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  distM: number,
  closureMps: number,
  x: number,
  cy: number,
  barH: number,
  col: HudThemeColors
): void {
  const { avionics: av } = world;
  const dlz = computeDLZ(av.selectedWeapon, closureMps);
  const scaleMax = av.selectedWeapon === 'AIM-120D' ? 42 * 1852 : 12 * 1852;
  const topY = cy - barH * 0.5;
  const botY = cy + barH * 0.5;

  const yOf = (r: number) => botY - clamp(r / scaleMax, 0, 1) * barH;
  const yMax = yOf(dlz.rMax);
  const yTr = yOf(dlz.rTr);
  const yMin = yOf(dlz.rMin);
  const yTgt = yOf(distM);

  ctx.save();
  ctx.strokeStyle = col.faint;
  ctx.fillStyle = col.primary;
  ctx.lineWidth = 0.65;

  ctx.beginPath();
  ctx.moveTo(x, topY);
  ctx.lineTo(x, botY);
  ctx.moveTo(x - 6, yMax);
  ctx.lineTo(x, yMax);
  ctx.lineTo(x, yMin);
  ctx.lineTo(x - 6, yMin);
  ctx.stroke();

  ctx.fillStyle = col.faint;
  ctx.strokeStyle = col.primary;
  ctx.fillRect(x - 6, yTr, 6, yMin - yTr);
  ctx.strokeRect(x - 6, yTr, 6, yMin - yTr);

  const inRange = distM <= dlz.rMax && distM >= dlz.rMin;
  const inNez = distM <= dlz.rTr && distM >= dlz.rMin;
  ctx.fillStyle = inNez ? col.warn : col.primary;
  ctx.beginPath();
  ctx.moveTo(x - 8, yTgt);
  ctx.lineTo(x - 14, yTgt - 3);
  ctx.lineTo(x - 14, yTgt + 3);
  ctx.closePath();
  ctx.fill();

  ctx.font = '500 8.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${(distM * M_TO_NM).toFixed(1)}`, x - 17, yTgt + 3);

  if (inRange && av.masterArm) {
    const blink = Math.floor(av.missionTime * 5) % 2 === 0;
    if (blink || inNez) {
      ctx.fillStyle = inNez ? col.warn : col.primary;
      ctx.font = '600 9.5px "Orbitron", "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(inNez ? 'SHOOT' : 'IN RNG', x - 2, topY - 10);
    }
  }

  ctx.restore();
}

function renderGunFunnel(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  proj: CameraProjection,
  locked: ReturnType<typeof getLockedTarget>,
  distM: number,
  col: HudThemeColors
): void {
  const { aircraft: ac } = world;
  const { cx, cy } = proj;

  ctx.save();
  ctx.strokeStyle = col.dim;
  ctx.lineWidth = 0.7;

  const gCurve = clamp((ac.gLoad - 1) * 14, -22, 65);
  const leftPts: [number, number][] = [];
  const rightPts: [number, number][] = [];

  for (let i = 1; i <= 7; i++) {
    const t = i / 7;
    const drop = t * t * (58 + gCurve) + t * 24;
    const halfSpan = 5.5 + (1 - t) * 28;
    leftPts.push([cx - halfSpan, cy + drop]);
    rightPts.push([cx + halfSpan, cy + drop]);
  }

  ctx.beginPath();
  leftPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.stroke();

  ctx.beginPath();
  rightPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.stroke();

  if (locked && distM < 4500) {
    const tof = distM / 1080;
    const leadPos: Vec3 = {
      x: locked.pos.x + locked.vel.x * tof,
      y: locked.pos.y + locked.vel.y * tof + 0.5 * 9.81 * tof * tof,
      z: locked.pos.z + locked.vel.z * tof,
    };
    const lp = projectCamPoint(worldToCam(leadPos, ac), proj);
    if (lp) {
      ctx.strokeStyle = distM < 1800 ? col.warn : col.primary;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillRect(lp.x - 1, lp.y - 1, 2, 2);
      const rangeFrac = clamp(1 - distM / 3500, 0, 1);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, 9.5, -Math.PI * 0.5, -Math.PI * 0.5 + rangeFrac * Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function renderHudWarnings(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  cx: number,
  cy: number,
  hudHalfW: number,
  hudHalfH: number,
  col: HudThemeColors
): void {
  const { aircraft: ac, avionics: av } = world;
  const flash = Math.floor(av.missionTime * 6) % 2 === 0;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (ac.pullUp) {
    ctx.strokeStyle = col.alert;
    ctx.shadowColor = 'rgba(255, 62, 100, 0.65)';
    ctx.lineWidth = 1.4;
    const bx = hudHalfW * 0.36;
    const by = hudHalfH * 0.36;
    if (flash) {
      ctx.beginPath();
      ctx.moveTo(cx - bx, cy - by);
      ctx.lineTo(cx + bx, cy + by);
      ctx.moveTo(cx + bx, cy - by);
      ctx.lineTo(cx - bx, cy + by);
      ctx.stroke();
    }
    ctx.fillStyle = col.alert;
    ctx.font = '600 15px "Orbitron", "JetBrains Mono", monospace';
    ctx.fillText('▲ PULL UP ▲', cx, cy - hudHalfH * 0.56);
  } else if (av.missileWarning) {
    ctx.fillStyle = flash ? col.alert : col.warn;
    ctx.shadowColor = 'rgba(255, 62, 100, 0.65)';
    ctx.font = '600 12.5px "Orbitron", "JetBrains Mono", monospace';
    ctx.fillText('! MISSILE INBOUND · [X] DECOY / [F] EMP !', cx, cy - hudHalfH * 0.56);
  } else if (ac.stall) {
    ctx.fillStyle = col.alert;
    ctx.font = '600 13px "Orbitron", "JetBrains Mono", monospace';
    if (flash) ctx.fillText('STALL · LOWER NOSE', cx, cy - hudHalfH * 0.56);
  } else if (ac.overG) {
    ctx.fillStyle = col.warn;
    ctx.font = '600 12.5px "Orbitron", "JetBrains Mono", monospace';
    ctx.fillText('! OVER-G LIMIT !', cx, cy - hudHalfH * 0.56);
  } else if (ac.shield < 35) {
    ctx.fillStyle = col.alert;
    ctx.font = '600 12px "Orbitron", "JetBrains Mono", monospace';
    if (flash) ctx.fillText('SHIELD CRITICAL · [R] SURGE', cx, cy - hudHalfH * 0.56);
  } else if (av.rwrSpike) {
    ctx.fillStyle = col.warn;
    ctx.font = '600 11px "Orbitron", "JetBrains Mono", monospace';
    ctx.fillText('RWR LOCK SPIKE · HOSTILE RADAR', cx, cy - hudHalfH * 0.56);
  } else if (av.abilities.overdriveActive > 0) {
    ctx.fillStyle = col.warn;
    ctx.font = '600 11.5px "Orbitron", "JetBrains Mono", monospace';
    ctx.fillText(`OVERDRIVE ACTIVE · ${av.abilities.overdriveActive.toFixed(1)}S`, cx, cy - hudHalfH * 0.56);
  } else if (ac.sonicFlash > 0.2) {
    ctx.fillStyle = col.primary;
    ctx.font = '600 12px "Orbitron", "JetBrains Mono", monospace';
    ctx.fillText('SUPERSONIC · MACH 1.0+', cx, cy - hudHalfH * 0.56);
  }

  ctx.restore();
}

function renderPhysiologicalVignette(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  width: number,
  height: number
): void {
  const { aircraft: ac, avionics: av } = world;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const maxR = Math.hypot(cx, cy);

  if (ac.gLoad > 7.0) {
    const gFactor = clamp((ac.gLoad - 7.0) / 2.6, 0, 0.78);
    const vig = ctx.createRadialGradient(cx, cy, maxR * (0.54 - gFactor * 0.24), cx, cy, maxR);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(0,0,0,${gFactor.toFixed(2)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  } else if (ac.gLoad < -2.1) {
    const rFactor = clamp((-ac.gLoad - 2.1) / 1.8, 0, 0.36);
    ctx.fillStyle = `rgba(180, 20, 42, ${rFactor.toFixed(2)})`;
    ctx.fillRect(0, 0, width, height);
  }

  if (av.hitFlash > 0.01) {
    ctx.fillStyle = `rgba(255, 50, 82, ${(av.hitFlash * 0.34).toFixed(2)})`;
    ctx.fillRect(0, 0, width, height);
  }
}
