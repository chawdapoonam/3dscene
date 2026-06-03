import type { CollectType } from '../core/Constants';

let ctx: AudioContext | null = null;
let enabled = true;

function getCtx(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    const AC = (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ?? window.AudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx?.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol: number): void {
  const c = getCtx();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime);
  osc.frequency.exponentialRampToValueAtTime(endFreq, c.currentTime + dur);
  gain.gain.setValueAtTime(vol, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + dur);
}

function chord(notes: number[], dur: number, vol: number): void {
  const c = getCtx();
  if (!c) return;
  const gain = c.createGain();
  gain.gain.setValueAtTime(vol, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  gain.connect(c.destination);
  notes.forEach(freq => {
    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, c.currentTime);
    osc.connect(gain);
    osc.start();
    osc.stop(c.currentTime + dur);
  });
}

export const AudioSystem = {
  toggle(): boolean {
    enabled = !enabled;
    if (!enabled && ctx) { ctx.close(); ctx = null; }
    return enabled;
  },
  isEnabled(): boolean { return enabled; },

  click()  { tone(200, 440, 0.1, 'sine', 0.14); },
  crash()  {
    tone(110, 40, 0.4, 'sawtooth', 0.35);
    tone(180, 30, 0.4, 'square',   0.15);
  },
  victory(): void {
    const notes = [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5];
    const d = 0.13;
    const c = getCtx();
    if (!c) return;
    notes.forEach((freq, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, c.currentTime + i * d);
      g.gain.setValueAtTime(0, c.currentTime + i * d);
      g.gain.linearRampToValueAtTime(0.15, c.currentTime + i * d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + i * d + 0.28);
      osc.connect(g); g.connect(c.destination);
      osc.start(c.currentTime + i * d);
      osc.stop(c.currentTime + i * d + 0.3);
    });
  },

  collect(type: CollectType): void {
    switch (type) {
      case 'apple':
        tone(523.25, 880, 0.15, 'triangle', 0.18);
        break;
      case 'mango':
        chord([659.25, 830.61], 0.22, 0.12);
        break;
      case 'nut':
        tone(392, 660, 0.14, 'triangle', 0.16);
        break;
      case 'iceAgeNut':
        chord([1046.5, 1318.51], 0.25, 0.11);
        break;
    }
  },
};
