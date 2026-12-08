import type {
  AutopilotMode,
  HudColorTheme,
  LeftMfdPage,
  MasterMode,
  OpticsMode,
  WeaponType,
  WorldState,
} from '../types';
import { formatMissionClock } from '../sim/combatSim';
import {
  AXIS_PRESETS,
  AxisBinding,
  AxisId,
  ControlStyle,
  StickS3Telemetry,
} from '../input/stickS3Bridge';
import { ICONS } from './icons';

export interface CockpitActions {
  setMasterMode: (mode: MasterMode) => void;
  toggleMasterArm: () => void;
  selectWeapon: (weapon: WeaponType) => void;
  setOptics: (mode: OpticsMode) => void;
  cycleHudColor: () => void;
  toggleUnits: () => void;
  cycleAutopilot: () => void;
  toggleMouseFlight: () => void;
  toggleHudOnly: () => void;
  toggleGear: () => void;
  toggleAirbrake: () => void;
  firePrimary: () => void;
  setGunTrigger: (held: boolean) => void;
  toggleCruiseBoost: () => void;
  dispenseCM: () => void;
  triggerEmp: () => void;
  triggerShieldSurge: () => void;
  triggerOverdrive: () => void;
  triggerLampTest: () => void;
  cycleTarget: () => void;
  cycleWaypoint: () => void;
  setLeftMfdPage: (page: LeftMfdPage) => void;
  stepRadarRange: (dir: 1 | -1) => void;
  cycleRadarMode: () => void;
  setThrottle: (val: number) => void;
  toggleAudio: () => void;
  rearmStores: () => void;
  resetMission: () => void;
  toggleHelp: () => void;
  toggleAxisModal: () => void;
  recenterStick: () => void;
  calibrateStickHardware: () => void;
  getAxisBinding: () => AxisBinding;
  updateAxisBinding: (patch: Partial<AxisBinding>) => AxisBinding;
  applyAxisPreset: (presetId: string) => AxisBinding;
  exitCockpit: () => void;
}

export interface CockpitUIHandle {
  glCanvas: HTMLCanvasElement;
  mainCanvas: HTMLCanvasElement;
  leftMfdCanvas: HTMLCanvasElement;
  update: (world: WorldState, stickTelemetry?: StickS3Telemetry) => void;
}

const OPTICS_LABEL: Record<OpticsMode, string> = {
  DUSK: 'DUSK',
  DAY: 'DAY',
  NVG: 'NVG',
  FLIR: 'FLIR',
};

const AP_SHORT: Record<AutopilotMode, string> = {
  PATROL: 'PTRL',
  ALT_HOLD: 'HOLD',
  MANUAL: 'MAN',
};

const HUD_COLOR_LABEL: Record<HudColorTheme, string> = {
  CYAN: 'CYN',
  GREEN: 'GRN',
  AMBER: 'AMB',
};

export function createCockpitUI(
  root: HTMLElement,
  actions: CockpitActions
): CockpitUIHandle {
  root.innerHTML = `
    <div class="cockpit-root" id="cockpit-root">
      <canvas id="world-gl-canvas" class="world-gl-canvas"></canvas>
      <canvas id="main-canvas" class="main-canvas"></canvas>

      <!-- Overhead Canopy Strut Telemetry & Warning Annunciator Matrix -->
      <header class="overhead-bar" id="overhead-bar">
        <div class="overhead-cluster">
          <span class="pulse-pip" id="stick-pip"></span>
          <span class="ship-code">XF-27 VALKYRIE</span>
          <button class="strut-btn stick-chip" id="btn-stick-status" title="StickS3 体感飞控与轴向映射 [I]">STICK: SIM</button>
          <span class="meta-chip" id="hdr-wave">W01 · 6 TGT · 0 KILL</span>
          <span class="meta-chip" id="hdr-score">000,000</span>
          <span class="meta-chip dim" id="hdr-clock">00:00:00</span>
        </div>

        <!-- Inline Overhead Diegetic Warning Text Matrix (always legible when triggered + BIT self-test) -->
        <div class="overhead-warnings" id="overhead-warnings">
          <span class="warn-tag alert" id="w-pullup">${ICONS.warn}PULL UP</span>
          <span class="warn-tag alert" id="w-msl">${ICONS.warn}MSL LAUNCH</span>
          <span class="warn-tag warn" id="w-rwr">RWR SPIKE</span>
          <span class="warn-tag alert" id="w-stall">STALL</span>
          <span class="warn-tag warn" id="w-overg">OVER-G</span>
          <span class="warn-tag alert" id="w-shld">SHLD LOW</span>
          <span class="warn-tag warn" id="w-bingo">BINGO FUEL</span>
          <span class="warn-tag info" id="w-ab">MAX AB</span>
        </div>

        <div class="overhead-cluster">
          <button class="strut-btn accent" id="btn-axis" title="StickS3 轴向映射与反转 [I]">轴向[I]</button>
          <button class="strut-btn" id="btn-level" title="将当前握姿校平为零点 [L]">校平[L]</button>
          <button class="strut-btn" id="btn-bit" title="座舱告警自检 BIT">BIT</button>
          <button class="strut-btn" id="btn-optics" title="切换光电模式 [V]">DUSK</button>
          <button class="strut-btn" id="btn-color" title="切换全息配色 [K]">CYN</button>
          <button class="strut-btn" id="btn-units" title="英制/公制 [U]">IMP</button>
          <button class="strut-btn" id="btn-hud-only" title="隐藏侧翼 [H]">HUD</button>
          <button class="strut-btn" id="btn-audio" title="音效">SFX</button>
          <button class="strut-btn accent" id="btn-help" title="键位指南 [?]">[?]</button>
          <button class="strut-btn exit-btn" id="btn-exit" title="返回 3D 粒子云视界">← 退出</button>
        </div>
      </header>

      <!-- Floating Single-Line Radio / AI Comms Subtitle -->
      <div class="radio-toast" id="radio-toast">
        <div class="radio-eq"><i></i><i></i><i></i><i></i></div>
        <span class="radio-speaker" id="radio-speaker">AWACS</span>
        <span class="radio-text" id="radio-text"></span>
      </div>

      <!-- True Wide-Angle Fisheye 3D Perspective Cockpit Stage (Outer edges flare larger!) -->
      <div class="holo-stage" id="holo-stage">
        <!-- LEFT FISHEYE-FLARED OPEN-LINE WING (Upper-Mid Left, outer edge flares toward pilot!) -->
        <aside class="sc-wing left" id="wing-left">
          <!-- Status & Warning Header Line -->
          <div class="sc-wing-meta">
            <span>PROPULSION // DEF</span>
            <span class="sc-state-txt" id="left-state">NOMINAL</span>
          </div>

          <!-- Layered Everspace 2 Shield / Hull Hairlines with Crisp SVG Icons -->
          <div class="sc-integrity">
            <div class="sc-line-stat">
              <span class="sc-stat-id">${ICONS.shield}SHLD</span>
              <div class="sc-hair-track"><div class="sc-hair-fill shld" id="bar-shield"></div></div>
              <em id="val-shield">100</em>
            </div>
            <div class="sc-line-stat">
              <span class="sc-stat-id">${ICONS.hull}HULL</span>
              <div class="sc-hair-track"><div class="sc-hair-fill hull" id="bar-hull"></div></div>
              <em id="val-hull">100</em>
            </div>
          </div>

          <!-- Star Citizen Centerpiece: Tall White-to-Red BOOST Pillar + Interactive Red THR Rail -->
          <div class="sc-boost-zone">
            <div class="sc-boost-meta">
              <span class="sc-boost-ico">${ICONS.boost}</span>
              <span class="sc-boost-readout" id="val-boost">100</span>
              <span class="sc-thr-pct" id="val-thr">74%</span>
            </div>
            <div class="sc-boost-pair">
              <div class="sc-col-stack">
                <span class="sc-col-lbl">BOOST</span>
                <div class="sc-boost-pillar">
                  <div class="sc-boost-fill" id="bar-boost"></div>
                </div>
              </div>
              <div class="sc-col-stack">
                <span class="sc-col-lbl thr">THR</span>
                <div class="sc-thr-rail" id="thr-rail" title="拖动调节推力 (Shift/Ctrl 或滚轮)">
                  <div class="sc-thr-ab"></div>
                  <div class="sc-thr-fill" id="bar-thr"></div>
                  <div class="sc-thr-caret" id="knob-thr"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- Hollow Star Citizen Flight-Mode Pills -->
          <div class="sc-mode-strip">
            <button class="sc-pill" id="chip-ap" title="自动驾驶 [P]">PTRL</button>
            <button class="sc-pill" id="chip-cpld" title="鼠标直飞 [M]">CPLD</button>
            <button class="sc-pill" id="chip-brk" title="减速板 [B]">BRK</button>
            <button class="sc-pill" id="chip-gear" title="起落架 [G]">GEAR</button>
          </div>
        </aside>

        <!-- LOWER-LEFT DIEGETIC RECESSED IN-COCKPIT RADAR SCREEN (Projected inside angled glass screen!) -->
        <section class="diegetic-radar-screen" id="diegetic-radar-screen" title="点击雷达目标锁敌">
          <div class="screen-recess-header">
            <span class="scr-tag" id="scr-mode-tag">AESA // 3D SENSOR</span>
            <div class="scr-btns">
              <button class="disc-btn" id="btn-disc-mode">3D</button>
              <button class="disc-btn" id="btn-rng">20NM</button>
            </div>
          </div>
          <div class="screen-projection-well">
            <canvas id="left-mfd-canvas"></canvas>
            <div class="screen-scan-overlay"></div>
          </div>
          <div class="screen-recess-footer">
            <span class="scr-lock" id="scr-lock-txt">LOCK // BANDIT-1</span>
            <span class="scr-dist" id="scr-dist-txt">5.6 NM</span>
          </div>
        </section>

        <!-- RIGHT FISHEYE-FLARED OPEN-LINE WING (Full Vertical Span, outer edge flares toward pilot!) -->
        <aside class="sc-wing right" id="wing-right">
          <div class="sc-wing-meta">
            <span>ORDNANCE // TACTICAL</span>
            <span class="sc-state-txt" id="right-state">CLEAR</span>
          </div>

          <!-- Sparse 2-Column Icon + Line Layout: Left = Weapons (with ammo icons), Right = Tactical Devices (EMP/SHLD/OVRD/FIRE) -->
          <div class="sc-right-cols">
            <div class="sc-col-list">
              <button class="sc-item" data-wpn="GUN">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ICONS.gun}<span class="sc-item-name">VULCAN</span></span>
                  <span class="sc-item-num" id="cnt-gun">510</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill" id="bar-wpn-gun"></div></div>
              </button>
              <button class="sc-item" data-wpn="AIM-9X">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ICONS.aim9x}<span class="sc-item-name">AIM-9X</span></span>
                  <span class="sc-item-num" id="cnt-9x">4/4</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill" id="bar-wpn-9x"></div></div>
              </button>
              <button class="sc-item" data-wpn="AIM-120D">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ICONS.aim120d}<span class="sc-item-name">AIM-120D</span></span>
                  <span class="sc-item-num" id="cnt-120d">6/6</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill" id="bar-wpn-120d"></div></div>
              </button>
              <button class="sc-item" data-wpn="GBU-38">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ICONS.gbu38}<span class="sc-item-name">GBU-38</span></span>
                  <span class="sc-item-num" id="cnt-gbu">2/2</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill" id="bar-wpn-gbu"></div></div>
              </button>
            </div>

            <div class="sc-col-list">
              <button class="sc-item dev" id="dev-emp" title="电子战 EMP 脉冲 [F]">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ICONS.emp}<span class="sc-item-name">EMP [F]</span></span>
                  <span class="sc-item-num" id="val-emp">RDY</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill dev" id="bar-dev-emp"></div></div>
              </button>
              <button class="sc-item dev" id="dev-shld" title="护盾紧急充能 [R]">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ICONS.shield}<span class="sc-item-name">SHLD [R]</span></span>
                  <span class="sc-item-num" id="val-shld">RDY</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill dev" id="bar-dev-shld"></div></div>
              </button>
              <button class="sc-item dev" id="dev-ovrd" title="等离子超频 [T]">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ICONS.overdrive}<span class="sc-item-name">OVRD [T]</span></span>
                  <span class="sc-item-num" id="val-ovrd">RDY</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill warn" id="bar-dev-ovrd"></div></div>
              </button>
              <button class="sc-item fire blue-btn-a" id="btn-fire" title="StickS3 中心蓝键：单击发射 / 双击恒定加速 [Space]">
                <div class="sc-item-head">
                  <span class="sc-item-label">${ICONS.fire}<span class="sc-item-name">FIRE · BtnA</span></span>
                  <span class="sc-item-num" id="val-rail">RDY</span>
                </div>
                <div class="sc-item-bar"><div class="sc-item-fill fire" id="bar-rail"></div></div>
              </button>
            </div>
          </div>

          <!-- Star Citizen Bottom-Right Vertical HYD/CAP Micro-Pillars + Hollow Icon Pills -->
          <div class="sc-right-footer">
            <div class="sc-vbar-pair">
              <div class="sc-vbar">
                <div class="sc-vbar-track"><div class="sc-vbar-fill" id="mv-fuel"></div></div>
                <span>HYD</span>
              </div>
              <div class="sc-vbar">
                <div class="sc-vbar-track"><div class="sc-vbar-fill cap" id="mv-cap"></div></div>
                <span>CAP</span>
              </div>
            </div>
            <div class="sc-footer-pills">
              <button class="sc-pill ico-pill" id="chip-lock" title="切换锁定 [Tab]">${ICONS.lock}LOCK</button>
              <button class="sc-pill ico-pill" id="dev-decoy" title="诱饵干扰弹 [X]">${ICONS.decoy}<em id="val-decoy">60</em></button>
              <button class="sc-pill arm" id="chip-arm" title="武器总开关 [Backspace]">ARM</button>
            </div>
          </div>
        </aside>
      </div>

      <!-- Compact Restore Trigger when [H] Clean HUD Mode is active -->
      <button class="hud-restore-btn" id="btn-hud-restore">展开 3D 全息投影 [H]</button>

      <!-- Tactical Pilot Kneeboard Help Overlay -->
      <aside class="help-overlay" id="help-overlay" aria-hidden="true">
        <div class="help-card">
          <div class="help-header">
            <div>
              <div class="help-kicker">XF-27 VALKYRIE // WIDE-ANGLE 3D HOLOGRAPHIC COCKPIT</div>
              <h2>飞行操纵与战术系统指南</h2>
            </div>
            <button class="help-close" id="btn-help-close">✕</button>
          </div>
          <div class="help-grid">
            <div class="help-section">
              <h3>STICKS3 体感与键鼠 FLIGHT</h3>
              <ul>
                <li><kbd>倾斜 StickS3</kbd> <span>俯仰 / 滚转 / 偏航（按 <kbd>I</kbd> 绑轴）</span></li>
                <li><kbd>中心蓝键 BtnA</kbd> <span>单击发射 · 双击锁定恒定高速加速</span></li>
                <li><kbd>L</kbd> <span>将当前握姿一键校平为零点</span></li>
                <li><kbd>W/S/A/D</kbd> + <kbd>Q/E</kbd> <span>键盘俯仰 / 滚转 / 偏航</span></li>
                <li><kbd>Shift</kbd> / <kbd>Ctrl</kbd> 或滚轮 <span>微调推力与加力 Boost</span></li>
                <li><kbd>P</kbd> / <kbd>B</kbd> / <kbd>G</kbd> <span>自动驾驶 / 减速板 / 起落架</span></li>
              </ul>
            </div>
            <div class="help-section">
              <h3>武器与设备 COMBAT &amp; DEVICES</h3>
              <ul>
                <li><kbd>Tab</kbd> 或点击左下内嵌雷达屏 <span>切换锁定目标</span></li>
                <li><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd> <span>火神炮 / AIM-9X / AIM-120D / GBU-38</span></li>
                <li><kbd>Space</kbd> <span>发射导弹 / 机炮扫射</span></li>
                <li><kbd>X</kbd> / <kbd>F</kbd> <span>诱饵干扰弹 / EMP 电子战脉冲</span></li>
                <li><kbd>R</kbd> / <kbd>T</kbd> <span>护盾充能 (+50%) / 等离子超频</span></li>
                <li><kbd>V</kbd> / <kbd>K</kbd> / <kbd>H</kbd> <span>光电模式 / 配色 / 隐藏侧翼</span></li>
              </ul>
            </div>
          </div>
          <div class="help-footer">
            <button class="strut-btn" id="btn-rearm-help">全装补给 REARM</button>
            <button class="strut-btn" id="btn-reset-help">重置空域 RESET</button>
          </div>
        </div>
      </aside>

      <!-- StickS3 6DoF Axis Mapping & Inversion Modal (Persisted in localStorage) -->
      <aside class="help-overlay" id="axis-overlay" aria-hidden="true">
        <div class="help-card axis-card">
          <div class="help-header">
            <div>
              <div class="help-kicker">NYXCUBE-50 // STICKS3 6DOF 体感飞控与轴向映射</div>
              <h2>轴向绑定、反转与握姿校平</h2>
            </div>
            <div class="axis-hdr-right">
              <span class="axis-link-badge" id="axis-link-badge">离线 / 模拟模式</span>
              <button class="help-close" id="btn-axis-close">✕</button>
            </div>
          </div>

          <div class="axis-top-bar">
            <button class="axis-pill active" id="axis-toggle-en">StickS3 接管: 开</button>
            <button class="axis-pill active" id="axis-style-att">体感随动 · 自动改平 (推荐)</button>
            <button class="axis-pill" id="axis-style-stk">HOTAS 速率摇杆 (可滚筒)</button>
            <button class="axis-pill warn" id="axis-btn-level">校平当前握姿 [L]</button>
            <button class="axis-pill accent" id="axis-btn-hwcal" title="静止 0.6 秒重校 StickS3 陀螺仪零偏">硬件校准</button>
          </div>

          <div class="axis-preset-row">
            <span class="axis-row-lbl">快捷预设</span>
            <div class="axis-preset-btns">
              ${AXIS_PRESETS.map(
                (p) => `<button class="axis-pill" data-axis-preset="${p.id}">${p.label}</button>`
              ).join('')}
              <button class="axis-pill accent" id="axis-flip-ud">一键上下反向</button>
              <button class="axis-pill accent" id="axis-flip-lr">一键左右反向</button>
            </div>
          </div>

          <div class="axis-bind-table">
            <div class="axis-bind-row">
              <span class="axis-name">上下俯仰 Pitch</span>
              <select class="axis-select" id="sel-pitch-src">
                <option value="x">IMU X 轴</option>
                <option value="y">IMU Y 轴</option>
                <option value="z">IMU Z 轴</option>
              </select>
              <button class="axis-inv-btn" id="btn-pitch-inv">正向</button>
            </div>
            <div class="axis-bind-row">
              <span class="axis-name">左右滚转 Roll</span>
              <select class="axis-select" id="sel-roll-src">
                <option value="x">IMU X 轴</option>
                <option value="y">IMU Y 轴</option>
                <option value="z">IMU Z 轴</option>
              </select>
              <button class="axis-inv-btn" id="btn-roll-inv">正向</button>
            </div>
            <div class="axis-bind-row">
              <span class="axis-name">左右偏航 Yaw</span>
              <select class="axis-select" id="sel-yaw-src">
                <option value="x">IMU X 轴</option>
                <option value="y">IMU Y 轴</option>
                <option value="z">IMU Z 轴</option>
              </select>
              <button class="axis-inv-btn" id="btn-yaw-inv">正向</button>
            </div>
          </div>

          <div class="axis-sliders">
            <label class="axis-slider-row">
              <span>满偏角度（越小越灵敏）</span>
              <input type="range" id="rng-max-tilt" min="15" max="60" step="1" value="32" />
              <em id="val-max-tilt">32°</em>
            </label>
            <label class="axis-slider-row">
              <span>中心防抖死区</span>
              <input type="range" id="rng-deadzone" min="0" max="12" step="0.5" value="3.5" />
              <em id="val-deadzone">3.5°</em>
            </label>
          </div>

          <div class="axis-live-box">
            <div class="axis-live-title">实时三轴映射预览（倾斜 StickS3 即可验证上下左右方向）</div>
            <div class="axis-meter-row">
              <span>俯仰 Pitch</span>
              <div class="axis-meter-track"><div class="axis-meter-mid"></div><div class="axis-meter-fill" id="meter-pitch"></div></div>
              <em id="deg-pitch">+0.0°</em>
            </div>
            <div class="axis-meter-row">
              <span>滚转 Roll</span>
              <div class="axis-meter-track"><div class="axis-meter-mid"></div><div class="axis-meter-fill" id="meter-roll"></div></div>
              <em id="deg-roll">+0.0°</em>
            </div>
            <div class="axis-meter-row">
              <span>偏航 Yaw</span>
              <div class="axis-meter-track"><div class="axis-meter-mid"></div><div class="axis-meter-fill" id="meter-yaw"></div></div>
              <em id="deg-yaw">+0.0°</em>
            </div>
          </div>
        </div>
      </aside>
    </div>
  `;

  const glCanvas = root.querySelector<HTMLCanvasElement>('#world-gl-canvas')!;
  const mainCanvas = root.querySelector<HTMLCanvasElement>('#main-canvas')!;
  const leftMfdCanvas = root.querySelector<HTMLCanvasElement>('#left-mfd-canvas')!;
  const holoStage = root.querySelector<HTMLElement>('#holo-stage')!;
  const hudRestoreBtn = root.querySelector<HTMLButtonElement>('#btn-hud-restore')!;
  const helpOverlay = root.querySelector<HTMLElement>('#help-overlay')!;
  const axisOverlay = root.querySelector<HTMLElement>('#axis-overlay')!;

  const stickPip = root.querySelector<HTMLElement>('#stick-pip')!;
  const btnStickStatus = root.querySelector<HTMLButtonElement>('#btn-stick-status')!;
  const hdrWave = root.querySelector<HTMLElement>('#hdr-wave')!;
  const hdrScore = root.querySelector<HTMLElement>('#hdr-score')!;
  const hdrClock = root.querySelector<HTMLElement>('#hdr-clock')!;
  const btnAxis = root.querySelector<HTMLButtonElement>('#btn-axis')!;
  const btnLevel = root.querySelector<HTMLButtonElement>('#btn-level')!;
  const btnBit = root.querySelector<HTMLButtonElement>('#btn-bit')!;
  const btnOptics = root.querySelector<HTMLButtonElement>('#btn-optics')!;
  const btnColor = root.querySelector<HTMLButtonElement>('#btn-color')!;
  const btnUnits = root.querySelector<HTMLButtonElement>('#btn-units')!;
  const btnHudOnly = root.querySelector<HTMLButtonElement>('#btn-hud-only')!;
  const btnAudio = root.querySelector<HTMLButtonElement>('#btn-audio')!;
  const btnHelp = root.querySelector<HTMLButtonElement>('#btn-help')!;
  const btnExit = root.querySelector<HTMLButtonElement>('#btn-exit')!;

  btnStickStatus.addEventListener('click', actions.toggleAxisModal);
  btnAxis.addEventListener('click', actions.toggleAxisModal);
  btnLevel.addEventListener('click', actions.recenterStick);
  btnExit.addEventListener('click', actions.exitCockpit);
  btnBit.addEventListener('click', actions.triggerLampTest);
  btnOptics.addEventListener('click', () => {
    const order: OpticsMode[] = ['DUSK', 'DAY', 'NVG', 'FLIR'];
    const cur = (btnOptics.dataset.opt as OpticsMode) || 'DUSK';
    actions.setOptics(order[(order.indexOf(cur) + 1) % order.length]);
  });
  btnColor.addEventListener('click', actions.cycleHudColor);
  btnUnits.addEventListener('click', actions.toggleUnits);
  btnHudOnly.addEventListener('click', actions.toggleHudOnly);
  hudRestoreBtn.addEventListener('click', actions.toggleHudOnly);
  btnAudio.addEventListener('click', actions.toggleAudio);
  btnHelp.addEventListener('click', actions.toggleHelp);
  root.querySelector('#btn-help-close')!.addEventListener('click', actions.toggleHelp);
  root.querySelector('#btn-rearm-help')!.addEventListener('click', actions.rearmStores);
  root.querySelector('#btn-reset-help')!.addEventListener('click', actions.resetMission);
  helpOverlay.addEventListener('click', (e) => {
    if (e.target === helpOverlay) actions.toggleHelp();
  });

  // Axis Binding Modal controls
  const axisLinkBadge = root.querySelector<HTMLElement>('#axis-link-badge')!;
  const axisToggleEn = root.querySelector<HTMLButtonElement>('#axis-toggle-en')!;
  const axisStyleAtt = root.querySelector<HTMLButtonElement>('#axis-style-att')!;
  const axisStyleStk = root.querySelector<HTMLButtonElement>('#axis-style-stk')!;
  const axisBtnLevel = root.querySelector<HTMLButtonElement>('#axis-btn-level')!;
  const axisFlipUd = root.querySelector<HTMLButtonElement>('#axis-flip-ud')!;
  const axisFlipLr = root.querySelector<HTMLButtonElement>('#axis-flip-lr')!;
  const selPitchSrc = root.querySelector<HTMLSelectElement>('#sel-pitch-src')!;
  const selRollSrc = root.querySelector<HTMLSelectElement>('#sel-roll-src')!;
  const selYawSrc = root.querySelector<HTMLSelectElement>('#sel-yaw-src')!;
  const btnPitchInv = root.querySelector<HTMLButtonElement>('#btn-pitch-inv')!;
  const btnRollInv = root.querySelector<HTMLButtonElement>('#btn-roll-inv')!;
  const btnYawInv = root.querySelector<HTMLButtonElement>('#btn-yaw-inv')!;
  const rngMaxTilt = root.querySelector<HTMLInputElement>('#rng-max-tilt')!;
  const valMaxTilt = root.querySelector<HTMLElement>('#val-max-tilt')!;
  const rngDeadzone = root.querySelector<HTMLInputElement>('#rng-deadzone')!;
  const valDeadzone = root.querySelector<HTMLElement>('#val-deadzone')!;
  const meterPitch = root.querySelector<HTMLElement>('#meter-pitch')!;
  const meterRoll = root.querySelector<HTMLElement>('#meter-roll')!;
  const meterYaw = root.querySelector<HTMLElement>('#meter-yaw')!;
  const degPitch = root.querySelector<HTMLElement>('#deg-pitch')!;
  const degRoll = root.querySelector<HTMLElement>('#deg-roll')!;
  const degYaw = root.querySelector<HTMLElement>('#deg-yaw')!;

  const syncAxisModalUi = (b: AxisBinding) => {
    axisToggleEn.textContent = b.enabled ? 'StickS3 接管: 开' : 'StickS3 接管: 关';
    axisToggleEn.classList.toggle('active', b.enabled);
    axisStyleAtt.classList.toggle('active', b.controlStyle === 'ATTITUDE');
    axisStyleStk.classList.toggle('active', b.controlStyle === 'STICK');
    selPitchSrc.value = b.pitchSrc;
    selRollSrc.value = b.rollSrc;
    selYawSrc.value = b.yawSrc;
    btnPitchInv.textContent = b.pitchInvert ? '反向 (-)' : '正向 (+)';
    btnPitchInv.classList.toggle('inverted', b.pitchInvert);
    btnRollInv.textContent = b.rollInvert ? '反向 (-)' : '正向 (+)';
    btnRollInv.classList.toggle('inverted', b.rollInvert);
    btnYawInv.textContent = b.yawInvert ? '反向 (-)' : '正向 (+)';
    btnYawInv.classList.toggle('inverted', b.yawInvert);
    rngMaxTilt.value = String(b.maxTiltDeg);
    valMaxTilt.textContent = `${Math.round(b.maxTiltDeg)}°`;
    rngDeadzone.value = String(b.deadzoneDeg);
    valDeadzone.textContent = `${b.deadzoneDeg.toFixed(1)}°`;
  };

  syncAxisModalUi(actions.getAxisBinding());

  root.querySelector('#btn-axis-close')!.addEventListener('click', actions.toggleAxisModal);
  axisOverlay.addEventListener('click', (e) => {
    if (e.target === axisOverlay) actions.toggleAxisModal();
  });
  axisToggleEn.addEventListener('click', () => {
    const cur = actions.getAxisBinding();
    syncAxisModalUi(actions.updateAxisBinding({ enabled: !cur.enabled }));
  });
  const setStyle = (style: ControlStyle) => {
    syncAxisModalUi(actions.updateAxisBinding({ controlStyle: style }));
  };
  axisStyleAtt.addEventListener('click', () => setStyle('ATTITUDE'));
  axisStyleStk.addEventListener('click', () => setStyle('STICK'));
  axisBtnLevel.addEventListener('click', actions.recenterStick);
  root.querySelector('#axis-btn-hwcal')!.addEventListener('click', actions.calibrateStickHardware);
  axisFlipUd.addEventListener('click', () => {
    const cur = actions.getAxisBinding();
    syncAxisModalUi(actions.updateAxisBinding({ pitchInvert: !cur.pitchInvert }));
  });
  axisFlipLr.addEventListener('click', () => {
    const cur = actions.getAxisBinding();
    syncAxisModalUi(
      actions.updateAxisBinding({ rollInvert: !cur.rollInvert, yawInvert: !cur.yawInvert })
    );
  });
  root.querySelectorAll<HTMLButtonElement>('[data-axis-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      syncAxisModalUi(actions.applyAxisPreset(btn.dataset.axisPreset || ''));
    });
  });
  selPitchSrc.addEventListener('change', () => {
    syncAxisModalUi(actions.updateAxisBinding({ pitchSrc: selPitchSrc.value as AxisId }));
  });
  selRollSrc.addEventListener('change', () => {
    syncAxisModalUi(actions.updateAxisBinding({ rollSrc: selRollSrc.value as AxisId }));
  });
  selYawSrc.addEventListener('change', () => {
    syncAxisModalUi(actions.updateAxisBinding({ yawSrc: selYawSrc.value as AxisId }));
  });
  btnPitchInv.addEventListener('click', () => {
    const cur = actions.getAxisBinding();
    syncAxisModalUi(actions.updateAxisBinding({ pitchInvert: !cur.pitchInvert }));
  });
  btnRollInv.addEventListener('click', () => {
    const cur = actions.getAxisBinding();
    syncAxisModalUi(actions.updateAxisBinding({ rollInvert: !cur.rollInvert }));
  });
  btnYawInv.addEventListener('click', () => {
    const cur = actions.getAxisBinding();
    syncAxisModalUi(actions.updateAxisBinding({ yawInvert: !cur.yawInvert }));
  });
  rngMaxTilt.addEventListener('input', () => {
    syncAxisModalUi(actions.updateAxisBinding({ maxTiltDeg: Number(rngMaxTilt.value) }));
  });
  rngDeadzone.addEventListener('input', () => {
    syncAxisModalUi(actions.updateAxisBinding({ deadzoneDeg: Number(rngDeadzone.value) }));
  });

  // Overhead Warning Matrix refs
  const wPullup = root.querySelector<HTMLElement>('#w-pullup')!;
  const wMsl = root.querySelector<HTMLElement>('#w-msl')!;
  const wRwr = root.querySelector<HTMLElement>('#w-rwr')!;
  const wStall = root.querySelector<HTMLElement>('#w-stall')!;
  const wOverg = root.querySelector<HTMLElement>('#w-overg')!;
  const wShld = root.querySelector<HTMLElement>('#w-shld')!;
  const wBingo = root.querySelector<HTMLElement>('#w-bingo')!;
  const wAb = root.querySelector<HTMLElement>('#w-ab')!;

  const radioToast = root.querySelector<HTMLElement>('#radio-toast')!;
  const radioSpeaker = root.querySelector<HTMLElement>('#radio-speaker')!;
  const radioText = root.querySelector<HTMLElement>('#radio-text')!;

  // Left Wing refs
  const leftState = root.querySelector<HTMLElement>('#left-state')!;
  const barShield = root.querySelector<HTMLElement>('#bar-shield')!;
  const barHull = root.querySelector<HTMLElement>('#bar-hull')!;
  const valShield = root.querySelector<HTMLElement>('#val-shield')!;
  const valHull = root.querySelector<HTMLElement>('#val-hull')!;

  const valBoost = root.querySelector<HTMLElement>('#val-boost')!;
  const valThr = root.querySelector<HTMLElement>('#val-thr')!;
  const barBoost = root.querySelector<HTMLElement>('#bar-boost')!;
  const thrRail = root.querySelector<HTMLElement>('#thr-rail')!;
  const barThr = root.querySelector<HTMLElement>('#bar-thr')!;
  const knobThr = root.querySelector<HTMLElement>('#knob-thr')!;

  let draggingThr = false;
  const updateThrFromPointer = (clientY: number) => {
    const rect = thrRail.getBoundingClientRect();
    const frac = 1 - (clientY - rect.top) / rect.height;
    actions.setThrottle(Math.max(0, Math.min(1, frac)));
  };
  thrRail.addEventListener('pointerdown', (e) => {
    draggingThr = true;
    thrRail.setPointerCapture(e.pointerId);
    updateThrFromPointer(e.clientY);
  });
  thrRail.addEventListener('pointermove', (e) => {
    if (draggingThr) updateThrFromPointer(e.clientY);
  });
  thrRail.addEventListener('pointerup', () => {
    draggingThr = false;
  });

  const chipAp = root.querySelector<HTMLButtonElement>('#chip-ap')!;
  const chipCpld = root.querySelector<HTMLButtonElement>('#chip-cpld')!;
  const chipBrk = root.querySelector<HTMLButtonElement>('#chip-brk')!;
  const chipGear = root.querySelector<HTMLButtonElement>('#chip-gear')!;
  chipAp.addEventListener('click', actions.cycleAutopilot);
  chipCpld.addEventListener('click', actions.toggleMouseFlight);
  chipBrk.addEventListener('click', actions.toggleAirbrake);
  chipGear.addEventListener('click', actions.toggleGear);

  // Lower-left Diegetic Radar Screen refs
  const radarScreen = root.querySelector<HTMLElement>('#diegetic-radar-screen')!;
  const scrModeTag = root.querySelector<HTMLElement>('#scr-mode-tag')!;
  const scrLockTxt = root.querySelector<HTMLElement>('#scr-lock-txt')!;
  const scrDistTxt = root.querySelector<HTMLElement>('#scr-dist-txt')!;
  const btnDiscMode = root.querySelector<HTMLButtonElement>('#btn-disc-mode')!;
  const btnRng = root.querySelector<HTMLButtonElement>('#btn-rng')!;
  btnDiscMode.addEventListener('click', () => {
    const pages: LeftMfdPage[] = ['RADAR', 'HSI', 'RWR'];
    const cur = (btnDiscMode.dataset.page as LeftMfdPage) || 'RADAR';
    actions.setLeftMfdPage(pages[(pages.indexOf(cur) + 1) % pages.length]);
  });
  btnRng.addEventListener('click', () => actions.stepRadarRange(1));

  // Right Wing refs
  const rightState = root.querySelector<HTMLElement>('#right-state')!;
  const wpnCards = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-wpn]'));
  wpnCards.forEach((b) =>
    b.addEventListener('click', () => actions.selectWeapon(b.dataset.wpn as WeaponType))
  );

  const cntGun = root.querySelector<HTMLElement>('#cnt-gun')!;
  const cnt9x = root.querySelector<HTMLElement>('#cnt-9x')!;
  const cnt120d = root.querySelector<HTMLElement>('#cnt-120d')!;
  const cntGbu = root.querySelector<HTMLElement>('#cnt-gbu')!;
  const barWpnGun = root.querySelector<HTMLElement>('#bar-wpn-gun')!;
  const barWpn9x = root.querySelector<HTMLElement>('#bar-wpn-9x')!;
  const barWpn120d = root.querySelector<HTMLElement>('#bar-wpn-120d')!;
  const barWpnGbu = root.querySelector<HTMLElement>('#bar-wpn-gbu')!;

  const devEmp = root.querySelector<HTMLButtonElement>('#dev-emp')!;
  const devShld = root.querySelector<HTMLButtonElement>('#dev-shld')!;
  const devOvrd = root.querySelector<HTMLButtonElement>('#dev-ovrd')!;
  const btnFire = root.querySelector<HTMLButtonElement>('#btn-fire')!;
  devEmp.addEventListener('click', actions.triggerEmp);
  devShld.addEventListener('click', actions.triggerShieldSurge);
  devOvrd.addEventListener('click', actions.triggerOverdrive);
  let lastFireClickMs = 0;
  btnFire.addEventListener('pointerdown', () => {
    actions.firePrimary();
    actions.setGunTrigger(true);
    const now = performance.now();
    if (lastFireClickMs > 0 && now - lastFireClickMs <= 360) {
      lastFireClickMs = 0;
      actions.toggleCruiseBoost();
    } else {
      lastFireClickMs = now;
    }
  });
  window.addEventListener('pointerup', () => actions.setGunTrigger(false));

  const valEmp = root.querySelector<HTMLElement>('#val-emp')!;
  const valShld = root.querySelector<HTMLElement>('#val-shld')!;
  const valOvrd = root.querySelector<HTMLElement>('#val-ovrd')!;
  const valRail = root.querySelector<HTMLElement>('#val-rail')!;
  const barDevEmp = root.querySelector<HTMLElement>('#bar-dev-emp')!;
  const barDevShld = root.querySelector<HTMLElement>('#bar-dev-shld')!;
  const barDevOvrd = root.querySelector<HTMLElement>('#bar-dev-ovrd')!;
  const barRail = root.querySelector<HTMLElement>('#bar-rail')!;

  const mvFuel = root.querySelector<HTMLElement>('#mv-fuel')!;
  const mvCap = root.querySelector<HTMLElement>('#mv-cap')!;
  const chipLock = root.querySelector<HTMLButtonElement>('#chip-lock')!;
  const devDecoy = root.querySelector<HTMLButtonElement>('#dev-decoy')!;
  const valDecoy = root.querySelector<HTMLElement>('#val-decoy')!;
  const chipArm = root.querySelector<HTMLButtonElement>('#chip-arm')!;
  chipLock.addEventListener('click', actions.cycleTarget);
  devDecoy.addEventListener('click', actions.dispenseCM);
  chipArm.addEventListener('click', actions.toggleMasterArm);

  const updateBipolarMeter = (el: HTMLElement, norm: number) => {
    const pct = Math.min(50, Math.abs(norm) * 50);
    el.style.width = `${pct.toFixed(1)}%`;
    el.style.left = norm >= 0 ? '50%' : `${(50 - pct).toFixed(1)}%`;
  };

  const update = (world: WorldState, stickTelemetry?: StickS3Telemetry) => {
    const { aircraft: ac, avionics: av, stores: st } = world;
    const ab = av.abilities;
    const bit = av.lampTestTimer > 0;

    // Physical cockpit sway parallax
    holoStage.style.setProperty('--sway-x', `${(-ac.stickRoll * 8).toFixed(2)}px`);
    holoStage.style.setProperty('--sway-y', `${(-ac.stickPitch * 5).toFixed(2)}px`);

    // Live StickS3 status badge in overhead canopy strut
    if (stickTelemetry) {
      const online = stickTelemetry.link !== 'offline' || stickTelemetry.hz > 0;
      const modeLbl = stickTelemetry.link === 'wifi' ? 'WIFI' : stickTelemetry.link === 'usb' ? 'USB' : 'SIM';
      const batTxt = stickTelemetry.battery !== null ? ` ${stickTelemetry.battery}%` : '';
      btnStickStatus.textContent = online
        ? `STICK: ${modeLbl} ${stickTelemetry.hz}Hz${batTxt}`
        : 'STICK: SIM';
      btnStickStatus.classList.toggle('online', online);
      stickPip.classList.toggle('online', online);

      const pulseActive = performance.now() - stickTelemetry.lastBtnPulseMs < 180;
      btnFire.classList.toggle('btna-flash', pulseActive);

      if (av.showAxisModal) {
        axisLinkBadge.textContent = online
          ? `已连接 (${modeLbl} · ${stickTelemetry.hz}Hz)`
          : '未检测到 StickS3（支持键鼠直飞）';
        axisLinkBadge.classList.toggle('online', online);
        updateBipolarMeter(meterPitch, stickTelemetry.norm.pitch);
        updateBipolarMeter(meterRoll, stickTelemetry.norm.roll);
        updateBipolarMeter(meterYaw, stickTelemetry.norm.yaw);
        const fmtDeg = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}°`;
        degPitch.textContent = fmtDeg(stickTelemetry.mappedDeg.pitch);
        degRoll.textContent = fmtDeg(stickTelemetry.mappedDeg.roll);
        degYaw.textContent = fmtDeg(stickTelemetry.mappedDeg.yaw);
      }
    }

    btnFire.classList.toggle('boost-locked', av.cruiseLock === 'BOOST');
    btnAxis.classList.toggle('active', av.showAxisModal);

    const aliveHostiles = world.contacts.filter((c) => c.alive && c.iff !== 'FRIENDLY').length;
    hdrWave.textContent = `W0${av.waveNumber} · ${aliveHostiles} TGT · ${av.killCount} KILL`;
    hdrScore.textContent = String(av.score).padStart(6, '0').replace(/(\d{3})(\d{3})/, '$1,$2');
    hdrClock.textContent = formatMissionClock(av.missionTime);

    btnOptics.textContent = OPTICS_LABEL[av.opticsMode];
    btnOptics.dataset.opt = av.opticsMode;
    btnColor.textContent = HUD_COLOR_LABEL[av.hudColor];
    btnUnits.textContent = av.units;
    btnHudOnly.classList.toggle('active', av.hudOnlyMode);
    btnAudio.textContent = av.audioEnabled ? 'SFX ON' : 'SFX';
    btnAudio.classList.toggle('active', av.audioEnabled);

    // Overhead Warning Matrix (explicit text warnings!)
    wPullup.classList.toggle('lit', bit || ac.pullUp);
    wMsl.classList.toggle('lit', bit || av.missileWarning);
    wRwr.classList.toggle('lit', bit || av.rwrSpike);
    wStall.classList.toggle('lit', bit || ac.stall);
    wOverg.classList.toggle('lit', bit || ac.overG);
    wShld.classList.toggle('lit', bit || ac.shield < 35);
    wBingo.classList.toggle('lit', bit || ac.bingoFuel);
    wAb.classList.toggle('lit', bit || ac.afterburner);

    holoStage.classList.toggle('collapsed', av.hudOnlyMode);
    hudRestoreBtn.classList.toggle('visible', av.hudOnlyMode);
    helpOverlay.classList.toggle('open', av.showHelp);
    helpOverlay.setAttribute('aria-hidden', String(!av.showHelp));
    axisOverlay.classList.toggle('open', av.showAxisModal);
    axisOverlay.setAttribute('aria-hidden', String(!av.showAxisModal));

    if (av.radio) {
      radioToast.classList.add('visible');
      radioToast.dataset.tone = av.radio.tone;
      radioSpeaker.textContent = av.radio.speaker;
      radioText.textContent = av.radio.text;
    } else {
      radioToast.classList.remove('visible');
    }

    // LEFT WING state & warnings
    if (ac.pullUp) {
      leftState.textContent = 'PULL UP!';
      leftState.className = 'sc-state-txt alert';
    } else if (ac.stall) {
      leftState.textContent = 'STALL WARN';
      leftState.className = 'sc-state-txt alert';
    } else if (ac.shield < 35) {
      leftState.textContent = 'SHIELD LOW';
      leftState.className = 'sc-state-txt alert';
    } else if (ac.inCavern) {
      leftState.textContent = 'CAVERN RUN';
      leftState.className = 'sc-state-txt warn';
    } else if (av.cruiseLock === 'BOOST') {
      leftState.textContent = 'BOOST LOCK';
      leftState.className = 'sc-state-txt warn';
    } else if (ac.afterburner) {
      leftState.textContent = ab.overdriveActive > 0 ? 'OVERDRIVE' : 'MAX BOOST';
      leftState.className = 'sc-state-txt warn';
    } else if (av.cruiseLock === 'CRUISE') {
      leftState.textContent = 'CRUISE LOCK';
      leftState.className = 'sc-state-txt';
    } else {
      leftState.textContent = 'NOMINAL';
      leftState.className = 'sc-state-txt';
    }

    barShield.style.width = `${ac.shield}%`;
    barHull.style.width = `${Math.round((ac.armor + ac.hull) * 0.5)}%`;
    valShield.textContent = `${Math.round(ac.shield)}`;
    valHull.textContent = `${Math.round((ac.armor + ac.hull) * 0.5)}`;

    valBoost.textContent = `${Math.round(ac.boostEnergy)}`;
    barBoost.style.height = `${ac.boostEnergy}%`;
    barBoost.classList.toggle('low', ac.boostEnergy < 26);

    const thrPct = Math.round(ac.throttle * 100);
    barThr.style.height = `${thrPct}%`;
    barThr.classList.toggle('ab', ac.afterburner);
    knobThr.style.bottom = `calc(${thrPct}% - 1px)`;
    valThr.textContent = ac.afterburner ? 'AB' : `${thrPct}%`;
    valThr.classList.toggle('ab', ac.afterburner);

    chipAp.textContent = AP_SHORT[av.autopilot];
    chipAp.classList.toggle('active', av.autopilot !== 'MANUAL');
    chipCpld.classList.toggle('active', av.mouseFlight);
    chipBrk.classList.toggle('active-warn', ac.airbrake);
    chipGear.classList.toggle('active', ac.gearDown);

    // LOWER-LEFT FLAT 2D PLANAR RADAR
    radarScreen.classList.toggle('alert', av.missileWarning);
    scrModeTag.textContent =
      av.leftMfdPage === 'RADAR'
        ? 'TAC // RADAR'
        : av.leftMfdPage === 'HSI'
        ? 'HSI // NAV MAP'
        : 'ALR-94 // RWR';
    btnDiscMode.textContent = av.leftMfdPage === 'RADAR' ? 'MAP' : av.leftMfdPage;
    btnDiscMode.dataset.page = av.leftMfdPage;
    btnRng.textContent = `${av.radarRangeNm}NM`;

    const locked = world.contacts.find((c) => c.id === av.lockedTargetId && c.alive);
    if (locked) {
      const distNm = (
        Math.hypot(locked.pos.x - ac.pos.x, locked.pos.z - ac.pos.z) * 0.000539957
      ).toFixed(1);
      scrLockTxt.textContent = `LOCK // ${locked.callsign}`;
      scrDistTxt.textContent = `${distNm} NM`;
    } else {
      scrLockTxt.textContent = 'SCANNING...';
      scrDistTxt.textContent = `${av.radarRangeNm} NM`;
    }

    // RIGHT WING state & warnings
    if (av.missileWarning) {
      rightState.textContent = 'MSL INBOUND!';
      rightState.className = 'sc-state-txt alert';
    } else if (av.rwrSpike) {
      rightState.textContent = 'RWR SPIKE';
      rightState.className = 'sc-state-txt warn';
    } else {
      rightState.textContent = av.masterArm ? 'WEAPONS HOT' : 'SAFE';
      rightState.className = 'sc-state-txt';
    }

    cntGun.textContent = String(st.gunRounds);
    cnt9x.textContent = `${st.aim9x}/${st.maxAim9x}`;
    cnt120d.textContent = `${st.aim120d}/${st.maxAim120d}`;
    cntGbu.textContent = `${st.gbu38}/${st.maxGbu38}`;

    barWpnGun.style.width = `${(st.gunRounds / st.maxGunRounds) * 100}%`;
    barWpn9x.style.width = `${(st.aim9x / st.maxAim9x) * 100}%`;
    barWpn120d.style.width = `${(st.aim120d / st.maxAim120d) * 100}%`;
    barWpnGbu.style.width = `${(st.gbu38 / st.maxGbu38) * 100}%`;
    wpnCards.forEach((b) => b.classList.toggle('active', b.dataset.wpn === av.selectedWeapon));

    const empReady = ab.empCooldown <= 0;
    valEmp.textContent = empReady ? 'RDY' : `${ab.empCooldown.toFixed(0)}S`;
    barDevEmp.style.width = `${(1 - ab.empCooldown / ab.empMax) * 100}%`;
    devEmp.classList.toggle('active', empReady);

    const shldReady = ab.shieldCooldown <= 0;
    valShld.textContent = shldReady ? 'RDY' : `${ab.shieldCooldown.toFixed(0)}S`;
    barDevShld.style.width = `${(1 - ab.shieldCooldown / ab.shieldMax) * 100}%`;
    devShld.classList.toggle('active', shldReady);

    const ovrdReady = ab.overdriveCooldown <= 0;
    valOvrd.textContent =
      ab.overdriveActive > 0
        ? `${ab.overdriveActive.toFixed(1)}S`
        : ovrdReady
        ? 'RDY'
        : `${ab.overdriveCooldown.toFixed(0)}S`;
    barDevOvrd.style.width =
      ab.overdriveActive > 0
        ? `${(ab.overdriveActive / 6.5) * 100}%`
        : `${(1 - ab.overdriveCooldown / ab.overdriveMax) * 100}%`;
    devOvrd.classList.toggle('active', ovrdReady || ab.overdriveActive > 0);

    const minRail = Math.min(st.railCooldowns[0], st.railCooldowns[1]);
    const railFrac = Math.max(0, Math.min(1, 1 - minRail / 1.9));
    valRail.textContent = minRail <= 0 ? 'RDY' : `${minRail.toFixed(1)}S`;
    barRail.style.width = `${railFrac * 100}%`;

    mvFuel.style.height = `${(ac.fuelLbs / ac.maxFuelLbs) * 100}%`;
    mvCap.style.height = `${ac.capacitor}%`;
    valDecoy.textContent = String(st.flares);
    chipArm.textContent = av.masterArm ? 'ARM' : 'SAFE';
    chipArm.classList.toggle('armed', av.masterArm);
  };

  return {
    glCanvas,
    mainCanvas,
    leftMfdCanvas,
    update,
  };
}
