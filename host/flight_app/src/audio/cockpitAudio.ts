import type { WorldState } from '../types';

/**
 * Pure Procedural Web Audio API Fighter Cockpit Synthesizer
 * - Twin afterburning turbofan hum & AB roar
 * - Authentic AIM-9X Sidewinder IR seeker growl & sharp lock tone
 * - Radar STT chirp, OSB click, Fox-2/3 launch swoosh, 20mm Vulcan BRRRT,
 *   Flare pop, Sonic boom, GPWS Pull-Up & RWR threat warning tones.
 */
export class CockpitAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private abNoiseGain: GainNode | null = null;
  private irOsc: OscillatorNode | null = null;
  private irGain: GainNode | null = null;
  private enabled = false;
  private warnCooldown = 0;

  public toggle(): boolean {
    if (!this.enabled) {
      this.init();
      this.enabled = true;
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.32, this.ctx.currentTime, 0.08);
      }
      this.playClick();
    } else {
      this.enabled = false;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
      }
    }
    return this.enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private init(): void {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);
    this.masterGain = master;

    // 1. Twin Turbofan Engine Hum
    const engOsc = ctx.createOscillator();
    engOsc.type = 'sawtooth';
    engOsc.frequency.value = 68;
    const engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 210;
    const engGain = ctx.createGain();
    engGain.gain.value = 0.14;
    engOsc.connect(engFilter);
    engFilter.connect(engGain);
    engGain.connect(master);
    engOsc.start();
    this.engineOsc = engOsc;
    this.engineGain = engGain;

    // 2. Afterburner / Airflow Filtered White Noise
    const bufSize = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;
    const abFilter = ctx.createBiquadFilter();
    abFilter.type = 'bandpass';
    abFilter.frequency.value = 340;
    abFilter.Q.value = 0.7;
    const abGain = ctx.createGain();
    abGain.gain.value = 0.03;
    noiseSrc.connect(abFilter);
    abFilter.connect(abGain);
    abGain.connect(master);
    noiseSrc.start();
    this.abNoiseGain = abGain;

    // 3. AIM-9X Sidewinder IR Seeker Growl / Lock Tone
    const irOsc = ctx.createOscillator();
    irOsc.type = 'triangle';
    irOsc.frequency.value = 380;
    const irGain = ctx.createGain();
    irGain.gain.value = 0.0001;
    irOsc.connect(irGain);
    irGain.connect(master);
    irOsc.start();
    this.irOsc = irOsc;
    this.irGain = irGain;
  }

  public update(world: WorldState, dt: number): void {
    if (!this.enabled || !this.ctx || !this.engineOsc || !this.engineGain || !this.abNoiseGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const { aircraft: ac, avionics: av } = world;

    // Update engine pitch & afterburner roar
    const rpmNorm = (ac.engines[0].rpm - 50) / 55;
    this.engineOsc.frequency.setTargetAtTime(55 + rpmNorm * 85, now, 0.1);
    this.engineGain.gain.setTargetAtTime(0.09 + ac.throttle * 0.12, now, 0.1);
    this.abNoiseGain.gain.setTargetAtTime(
      0.025 + ac.mach * 0.03 + (ac.afterburner ? 0.14 * ac.engines[0].abStage : 0),
      now,
      0.12
    );

    // Sidewinder AIM-9X IR Growl / High-Pitch Lock Tone
    if (this.irOsc && this.irGain) {
      const aim9Active = av.masterMode === 'AA' && av.selectedWeapon === 'AIM-9X' && av.masterArm;
      if (aim9Active) {
        const locked = av.irLockQuality > 0.72;
        const warble = Math.sin(av.missionTime * (locked ? 48 : 16)) * (locked ? 35 : 55);
        const freq = locked ? 1080 + warble : 390 + av.irLockQuality * 240 + warble;
        this.irOsc.frequency.setTargetAtTime(freq, now, 0.04);
        this.irGain.gain.setTargetAtTime(locked ? 0.11 : 0.045, now, 0.06);
      } else {
        this.irGain.gain.setTargetAtTime(0.0001, now, 0.05);
      }
    }

    // Periodic cockpit warnings (Missile Launch > Pull Up > Stall > RWR Spike)
    this.warnCooldown -= dt;
    if (this.warnCooldown <= 0) {
      if (av.missileWarning) {
        this.playTone(1380, 0.08, 'sawtooth', 0.18);
        setTimeout(() => this.playTone(960, 0.08, 'sawtooth', 0.18), 100);
        this.warnCooldown = 0.42;
      } else if (ac.pullUp) {
        this.playTone(880, 0.12, 'square', 0.16);
        setTimeout(() => this.playTone(1180, 0.14, 'square', 0.16), 130);
        this.warnCooldown = 0.65;
      } else if (ac.stall) {
        this.playTone(540, 0.09, 'sawtooth', 0.12);
        this.warnCooldown = 0.38;
      } else if (av.rwrSpike) {
        this.playTone(1650, 0.045, 'sine', 0.09);
        this.warnCooldown = 0.85;
      }
    }
  }

  public playClick(): void {
    this.playTone(1120, 0.025, 'square', 0.08);
  }

  public playLockChirp(): void {
    this.playTone(920, 0.04, 'sine', 0.12);
    setTimeout(() => this.playTone(1360, 0.06, 'sine', 0.12), 55);
  }

  public playMissileLaunch(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.55);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  public playGunPulse(): void {
    this.playTone(135 + Math.random() * 25, 0.036, 'sawtooth', 0.16);
  }

  public playFlarePop(): void {
    this.playTone(420, 0.045, 'triangle', 0.14);
    setTimeout(() => this.playTone(290, 0.05, 'triangle', 0.11), 60);
  }

  public playSonicBoom(): void {
    this.playTone(75, 0.28, 'sine', 0.35);
  }

  public playSplashConfirm(): void {
    this.playTone(740, 0.07, 'triangle', 0.16);
    setTimeout(() => this.playTone(987, 0.08, 'triangle', 0.16), 85);
    setTimeout(() => this.playTone(1480, 0.14, 'triangle', 0.18), 175);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    vol: number
  ): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }
}
