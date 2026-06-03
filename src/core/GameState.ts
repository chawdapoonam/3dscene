export type Phase = 'LOADING' | 'START' | 'PLAYING' | 'OVER';

interface State {
  phase: Phase;
  score: number;
  apples: number;
  mangoes: number;
  nuts: number;
  iceNuts: number;
  treesHit: number;
  highScore: number;
  progress: number;
  muted: boolean;
}

const defaults: State = {
  phase: 'LOADING',
  score: 0,
  apples: 0, mangoes: 0, nuts: 0, iceNuts: 0,
  treesHit: 0,
  highScore: 0,
  progress: 0,
  muted: false,
};

class GS {
  private s: State;

  constructor() {
    this.s = { ...defaults };
    this.s.highScore = parseInt(localStorage.getItem('pf_hs') ?? '0', 10);
  }

  get phase()     { return this.s.phase; }
  get score()     { return this.s.score; }
  get apples()    { return this.s.apples; }
  get mangoes()   { return this.s.mangoes; }
  get nuts()      { return this.s.nuts; }
  get iceNuts()   { return this.s.iceNuts; }
  get treesHit()  { return this.s.treesHit; }
  get highScore() { return this.s.highScore; }
  get progress()  { return this.s.progress; }
  get muted()     { return this.s.muted; }

  setPhase(v: Phase)   { this.s.phase = v; }
  setProgress(v: number) { this.s.progress = Math.min(1, Math.max(0, v)); }
  setMuted(v: boolean) { this.s.muted = v; }

  addScore(n: number)  { this.s.score = Math.max(0, this.s.score + n); }
  addApple()           { this.s.apples++; }
  addMango()           { this.s.mangoes++; }
  addNut()             { this.s.nuts++; }
  addIceNut()          { this.s.iceNuts++; }
  addTreeHit()         { this.s.treesHit++; }

  saveHigh(): void {
    if (this.s.score > this.s.highScore) {
      this.s.highScore = this.s.score;
      localStorage.setItem('pf_hs', String(this.s.highScore));
    }
  }

  reset(): void {
    const hs = this.s.highScore;
    const mu = this.s.muted;
    this.s = { ...defaults, highScore: hs, muted: mu };
  }
}

export const GameState = new GS();
