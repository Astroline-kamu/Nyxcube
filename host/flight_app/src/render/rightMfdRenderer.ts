import type { WorldState } from '../types';
import { clamp } from '../sim/flightSim';

/**
 * Sci-Fi Hairline Holographic Right MFD (SMS / SYS / ENG / LOG)
 */
export function renderRightMfd(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  width: number,
  height: number
): void {
  const av = world.avionics;

  ctx.fillStyle = '#030810';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(84, 240, 255, 0.04)';
  ctx.lineWidth = 0.5;
  for (let y = 20; y < height; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  switch (av.rightMfdPage) {
    case 'SMS':
      renderSmsPage(ctx, world, width, height);
      break;
    case 'SYS':
      renderSysPage(ctx, world, width, height);
      break;
    case 'ENG':
      renderEngPage(ctx, world, width, height);
      break;
    case 'LOG':
      renderLogPage(ctx, world, width, height);
      break;
  }
}

/** Razor-thin sci-fi holographic XF-27 wireframe silhouette */
function drawFighterSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  stroke: string,
  fill: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  ctx.lineWidth = 0.85 / scale;

  ctx.beginPath();
  ctx.moveTo(0, -68);
  ctx.lineTo(10, -40);
  ctx.lineTo(18, -28);
  ctx.lineTo(66, 12);
  ctx.lineTo(62, 24);
  ctx.lineTo(24, 20);
  ctx.lineTo(42, 46);
  ctx.lineTo(36, 56);
  ctx.lineTo(16, 48);
  ctx.lineTo(14, 60);
  ctx.lineTo(5, 60);
  ctx.lineTo(3, 50);
  ctx.lineTo(-3, 50);
  ctx.lineTo(-5, 60);
  ctx.lineTo(-14, 60);
  ctx.lineTo(-16, 48);
  ctx.lineTo(-36, 56);
  ctx.lineTo(-42, 46);
  ctx.lineTo(-24, 20);
  ctx.lineTo(-62, 24);
  ctx.lineTo(-66, 12);
  ctx.lineTo(-18, -28);
  ctx.lineTo(-10, -40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Internal fuselage spine & chine lines (sci-fi blueprint look!)
  ctx.strokeStyle = 'rgba(84, 240, 255, 0.22)';
  ctx.lineWidth = 0.55 / scale;
  ctx.beginPath();
  ctx.moveTo(0, -68);
  ctx.lineTo(0, 50);
  ctx.moveTo(-18, -28);
  ctx.lineTo(-24, 20);
  ctx.moveTo(18, -28);
  ctx.lineTo(24, 20);
  ctx.stroke();

  // Canopy glass ellipse
  ctx.strokeStyle = 'rgba(157, 140, 255, 0.65)';
  ctx.lineWidth = 0.7 / scale;
  ctx.beginPath();
  ctx.ellipse(0, -34, 5.2, 13, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Canted twin vertical tails
  ctx.strokeStyle = stroke;
  ctx.beginPath();
  ctx.moveTo(15, 22);
  ctx.lineTo(23, 47);
  ctx.moveTo(-15, 22);
  ctx.lineTo(-23, 47);
  ctx.stroke();

  ctx.restore();
}

function renderSmsPage(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  w: number,
  h: number
): void {
  const { avionics: av, stores: st } = world;
  const cx = w * 0.5;
  const cy = h * 0.52;
  const scale = Math.min(w / 185, h / 170);

  ctx.save();
  ctx.font = '600 9.5px "JetBrains Mono", monospace';
  ctx.fillStyle = '#5cf2ff';
  ctx.textAlign = 'left';
  ctx.fillText('SMS // ORDNANCE', 9, 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = av.masterArm ? '#ff4a72' : '#ffba42';
  ctx.fillText(av.masterArm ? 'ARM LIVE' : 'ARM SAFE', w - 9, 14);

  drawFighterSilhouette(
    ctx,
    cx,
    cy,
    scale,
    'rgba(84, 240, 255, 0.72)',
    'rgba(12, 34, 52, 0.38)'
  );

  // Internal Stealth Weapon Bays
  const bayOpen = st.bayOpenTimer > 0;
  ctx.strokeStyle = bayOpen ? '#ffba42' : 'rgba(84, 240, 255, 0.34)';
  ctx.lineWidth = bayOpen ? 1.0 : 0.6;
  ctx.strokeRect(cx - 17 * scale, cy - 16 * scale, 34 * scale, 36 * scale);
  ctx.strokeRect(cx - 34 * scale, cy - 10 * scale, 12 * scale, 24 * scale);
  ctx.strokeRect(cx + 22 * scale, cy - 10 * scale, 12 * scale, 24 * scale);

  const coords: Record<string, [number, number]> = {
    L1: [-30, -4],
    L2: [-26, 5],
    R1: [26, -4],
    R2: [30, 5],
    C1: [-12, -8],
    C2: [-7, -8],
    C3: [-2, -8],
    C4: [2, -8],
    C5: [7, -8],
    C6: [12, -8],
    G1: [-7, 9],
    G2: [7, 9],
  };

  for (const station of st.stations) {
    const pos = coords[station.id];
    if (!pos) continue;
    const sx = cx + pos[0] * scale;
    const sy = cy + pos[1] * scale;
    const isSel = station.weapon === av.selectedWeapon;

    if (station.loaded) {
      ctx.fillStyle = isSel ? '#ffba42' : '#5cf2ff';
      const wBar = station.weapon === 'GBU-38' ? 4 : 2.2;
      const hBar = station.weapon === 'GBU-38' ? 10 : 11;
      ctx.fillRect(sx - wBar * 0.5, sy - hBar * 0.5, wBar, hBar);
    } else {
      ctx.strokeStyle = 'rgba(255, 74, 114, 0.42)';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(sx - 2, sy - 2.5);
      ctx.lineTo(sx + 2, sy + 2.5);
      ctx.moveTo(sx + 2, sy - 2.5);
      ctx.lineTo(sx - 2, sy + 2.5);
      ctx.stroke();
    }
  }

  ctx.font = '500 9px "JetBrains Mono", monospace';
  const rows: { label: string; count: string; active: boolean; empty: boolean }[] = [
    { label: '120D', count: `${st.aim120d}/${st.maxAim120d}`, active: av.selectedWeapon === 'AIM-120D', empty: st.aim120d === 0 },
    { label: '9X', count: `${st.aim9x}/${st.maxAim9x}`, active: av.selectedWeapon === 'AIM-9X', empty: st.aim9x === 0 },
    { label: 'GBU', count: `${st.gbu38}/${st.maxGbu38}`, active: av.selectedWeapon === 'GBU-38', empty: st.gbu38 === 0 },
    { label: 'M61', count: `${st.gunRounds}`, active: av.selectedWeapon === 'GUN', empty: st.gunRounds === 0 },
  ];

  rows.forEach((r, i) => {
    const y = 33 + i * 15.5;
    ctx.fillStyle = r.empty ? '#ff4a72' : r.active ? '#ffba42' : 'rgba(130, 224, 248, 0.76)';
    ctx.textAlign = 'left';
    ctx.fillText(`${r.active ? '›' : ' '}${r.label}`, 8, y);
    ctx.textAlign = 'right';
    ctx.fillText(r.count, w - 8, y);
  });

  ctx.textAlign = 'left';
  ctx.fillStyle = bayOpen ? '#ffba42' : 'rgba(120, 200, 225, 0.65)';
  ctx.fillText(bayOpen ? 'BAY: OPEN' : 'BAY: SEALED', 9, h - 6);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9d8cff';
  ctx.fillText(`SPLASH: ${av.killCount}`, w - 9, h - 6);

  ctx.restore();
}

function renderSysPage(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  w: number,
  h: number
): void {
  const ac = world.aircraft;
  ctx.save();

  ctx.font = '600 9.5px "JetBrains Mono", monospace';
  ctx.fillStyle = '#5cf2ff';
  ctx.textAlign = 'left';
  ctx.fillText('FBW // AIRFRAME', 9, 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#4effb4';
  ctx.fillText('NOMINAL', w - 9, 14);

  const cx = w * 0.32;
  const cy = h * 0.39;
  const scale = Math.min(w / 305, h / 250);
  drawFighterSilhouette(ctx, cx, cy, scale, 'rgba(84,240,255,0.52)', 'rgba(10,26,42,0.42)');

  const drawSurfBar = (x: number, y: number, val: number, label: string) => {
    ctx.fillStyle = Math.abs(val) > 0.2 ? '#ffba42' : '#5cf2ff';
    ctx.fillRect(x - 8, y - 1.5, 16, 2.5);
    ctx.font = '500 7.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${label} ${Math.round(val * 25)}°`, x, y + 9.5);
  };
  drawSurfBar(cx - 28 * scale, cy + 26 * scale, ac.elevonL, 'EL');
  drawSurfBar(cx + 28 * scale, cy + 26 * scale, ac.elevonR, 'ER');

  const rx = w * 0.61;
  const checks: [string, string, string][] = [
    ['HYD A', '4000 PSI', '#5cf2ff'],
    ['HYD B', '3980 PSI', '#5cf2ff'],
    ['BUS 1/2', '28.1 V', '#4effb4'],
    ['GEAR', ac.gearDown ? 'DOWN' : 'UP/LCK', ac.gearDown ? '#ffba42' : '#5cf2ff'],
    ['BRK', ac.airbrake ? 'EXTEND' : 'STOWED', ac.airbrake ? '#ffba42' : '#5cf2ff'],
    ['AOA', `${ac.aoa.toFixed(1)}°`, ac.stall ? '#ff3e64' : '#5cf2ff'],
  ];
  ctx.font = '500 8.5px "JetBrains Mono", monospace';
  checks.forEach(([k, v, c], idx) => {
    const yy = 32 + idx * 14;
    ctx.fillStyle = 'rgba(130, 182, 206, 0.72)';
    ctx.textAlign = 'left';
    ctx.fillText(k, rx, yy);
    ctx.fillStyle = c;
    ctx.textAlign = 'right';
    ctx.fillText(v, w - 9, yy);
  });

  // Lower Strip: Holographic G-Load Oscilloscope with Gradient Area Fill
  const gx = 10;
  const gy = h * 0.69;
  const gw = w - 20;
  const gh = h * 0.25;

  ctx.fillStyle = 'rgba(3, 12, 22, 0.75)';
  ctx.fillRect(gx, gy, gw, gh);
  ctx.strokeStyle = 'rgba(84, 240, 255, 0.24)';
  ctx.lineWidth = 0.65;
  ctx.strokeRect(gx, gy, gw, gh);

  const yOfG = (g: number) => gy + gh - clamp((g + 3) / 13, 0, 1) * gh;
  const y1G = yOfG(1);
  ctx.strokeStyle = 'rgba(84, 240, 255, 0.2)';
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(gx, y1G);
  ctx.lineTo(gx + gw, y1G);
  ctx.stroke();
  ctx.setLineDash([]);

  // Filled luminous area under G curve
  const areaGrad = ctx.createLinearGradient(0, gy, 0, gy + gh);
  areaGrad.addColorStop(0, ac.overG ? 'rgba(255, 62, 100, 0.35)' : 'rgba(84, 240, 255, 0.28)');
  areaGrad.addColorStop(1, 'rgba(84, 240, 255, 0.02)');
  ctx.fillStyle = areaGrad;
  ctx.beginPath();
  ac.gHistory.forEach((gVal, i) => {
    const px = gx + (i / Math.max(1, ac.gHistory.length - 1)) * gw;
    const py = yOfG(gVal);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.lineTo(gx + gw, gy + gh);
  ctx.lineTo(gx, gy + gh);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = ac.overG ? '#ff3e64' : '#5cf2ff';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ac.gHistory.forEach((gVal, i) => {
    const px = gx + (i / Math.max(1, ac.gHistory.length - 1)) * gw;
    const py = yOfG(gVal);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  ctx.fillStyle = '#8ad6eb';
  ctx.font = '500 8px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('G-ENVELOPE', gx + 4, gy + 9.5);
  ctx.textAlign = 'right';
  ctx.fillStyle = ac.overG ? '#ff3e64' : '#ffba42';
  ctx.fillText(`${ac.gLoad.toFixed(1)}G / PK ${ac.maxG.toFixed(1)}G`, gx + gw - 4, gy + 9.5);

  ctx.restore();
}

function renderEngPage(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  w: number,
  h: number
): void {
  const ac = world.aircraft;
  ctx.save();

  ctx.font = '600 9.5px "JetBrains Mono", monospace';
  ctx.fillStyle = '#5cf2ff';
  ctx.textAlign = 'left';
  ctx.fillText('PROPULSION // F119', 9, 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = ac.afterburner ? '#ff9d3b' : '#4effb4';
  ctx.fillText(ac.afterburner ? 'MAX AB' : 'DRY MIL', w - 9, 14);

  const metrics = [
    { label: 'RPM%', v1: ac.engines[0].rpm, v2: ac.engines[1].rpm, max: 108, warn: 96, fmt: (v: number) => `${v.toFixed(0)}` },
    { label: 'EGT°', v1: ac.engines[0].egt, v2: ac.engines[1].egt, max: 1150, warn: 900, fmt: (v: number) => `${Math.round(v)}` },
    { label: 'NOZ%', v1: ac.engines[0].nozzle, v2: ac.engines[1].nozzle, max: 100, warn: 85, fmt: (v: number) => `${Math.round(v)}` },
  ];

  const colW = (w - 28) / 3;
  const barTop = 28;
  const barH = h * 0.34;

  metrics.forEach((m, i) => {
    const x0 = 14 + i * colW;
    const mid = x0 + colW * 0.5;
    ctx.fillStyle = 'rgba(136, 198, 222, 0.78)';
    ctx.font = '500 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(m.label, mid, barTop - 4);

    [m.v1, m.v2].forEach((val, ei) => {
      const bx = mid + (ei === 0 ? -13 : 3);
      const bw = 10;
      const frac = clamp(val / m.max, 0, 1);
      ctx.fillStyle = 'rgba(84, 240, 255, 0.06)';
      ctx.fillRect(bx, barTop, bw, barH);
      const grad = ctx.createLinearGradient(0, barTop + barH, 0, barTop);
      grad.addColorStop(0, '#2a8cff');
      grad.addColorStop(1, val >= m.warn ? '#ff9d3b' : '#5cf2ff');
      ctx.fillStyle = grad;
      ctx.fillRect(bx, barTop + barH * (1 - frac), bw, barH * frac);
      ctx.strokeStyle = 'rgba(84, 240, 255, 0.25)';
      ctx.lineWidth = 0.6;
      ctx.strokeRect(bx, barTop, bw, barH);
    });

    ctx.fillStyle = '#d4f6ff';
    ctx.font = '500 8px "JetBrains Mono", monospace';
    ctx.fillText(`${m.fmt(m.v1)} / ${m.fmt(m.v2)}`, mid, barTop + barH + 11);
  });

  const fy = barTop + barH + 25;
  ctx.fillStyle = ac.bingoFuel ? '#ff3e64' : '#5cf2ff';
  ctx.font = '600 8.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`FUEL ${(ac.fuelLbs / 1000).toFixed(1)}K LBS`, 10, fy);
  ctx.textAlign = 'right';
  const totalFf = Math.round(ac.engines[0].fuelFlow + ac.engines[1].fuelFlow);
  ctx.fillStyle = 'rgba(145, 206, 228, 0.85)';
  ctx.fillText(`FF ${totalFf} PPH`, w - 10, fy);

  const tanks = [
    { name: 'FWD', v: ac.fuelInternalFwd },
    { name: 'AFT', v: ac.fuelInternalAft },
    { name: 'WNG', v: ac.fuelWings },
  ];
  tanks.forEach((t, idx) => {
    const ty = fy + 8 + idx * 12;
    ctx.fillStyle = 'rgba(145, 202, 224, 0.82)';
    ctx.font = '500 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(t.name, 10, ty + 6);
    const tx = 38;
    const tw = w - 76;
    ctx.fillStyle = 'rgba(84, 240, 255, 0.08)';
    ctx.fillRect(tx, ty, tw, 5.5);
    ctx.fillStyle = t.v < 0.2 ? '#ff3e64' : '#5cf2ff';
    ctx.fillRect(tx, ty, tw * t.v, 5.5);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#d4f6ff';
    ctx.fillText(`${Math.round(t.v * 100)}%`, w - 10, ty + 6);
  });

  ctx.restore();
}

function renderLogPage(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  w: number,
  h: number
): void {
  ctx.save();
  ctx.font = '600 9.5px "JetBrains Mono", monospace';
  ctx.fillStyle = '#5cf2ff';
  ctx.textAlign = 'left';
  ctx.fillText('LINK-16 // DATALINK', 9, 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9d8cff';
  ctx.fillText('SYNC OK', w - 9, 14);

  ctx.strokeStyle = 'rgba(84, 240, 255, 0.2)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(8, 21);
  ctx.lineTo(w - 8, 21);
  ctx.stroke();

  const rowH = 14.5;
  const maxRows = Math.floor((h - 30) / rowH);
  ctx.font = '500 8.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';

  world.logs.slice(0, maxRows).forEach((entry, idx) => {
    const y = 34 + idx * rowH;
    const col =
      entry.level === 'KILL'
        ? '#4effb4'
        : entry.level === 'ALERT'
        ? '#ff4a72'
        : entry.level === 'WARN'
        ? '#ffba42'
        : '#9ad8ed';
    ctx.fillStyle = 'rgba(116, 172, 198, 0.62)';
    ctx.fillText(entry.time, 8, y);
    ctx.fillStyle = col;
    const maxChars = Math.max(20, Math.floor((w - 62) / 5.3));
    const clipped =
      entry.text.length > maxChars ? `${entry.text.slice(0, maxChars - 1)}…` : entry.text;
    ctx.fillText(clipped, 56, y);
  });

  ctx.restore();
}
