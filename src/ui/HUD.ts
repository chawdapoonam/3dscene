import { GameState } from '../core/GameState';

function el(id: string): HTMLElement | null { return document.getElementById(id); }

function show(id: string): void { el(id)?.classList.remove('hidden'); }
function hide(id: string): void { el(id)?.classList.add('hidden'); }

export class HUD {
  private scoreEl    = el('hud-score');
  private progressEl = el('flight-progress');
  private distEl     = el('hud-distance');
  private applesEl   = el('hud-apples');
  private mangoesEl  = el('hud-mangoes');
  private nutsEl     = el('hud-nuts');
  private iceEl      = el('hud-ice-nuts');

  showLoading(): void {
    show('loading-screen');
    hide('start-screen');
    hide('hud');
    hide('gameover-screen');
  }

  setLoadingProgress(pct: number, label: string): void {
    const bar    = el('loading-bar');
    const status = el('loading-status');
    if (bar)    bar.style.width = `${Math.round(pct * 100)}%`;
    if (status) status.textContent = `Loading ${label}…`;
  }

  showStart(): void {
    const hs = el('start-high-score');
    if (hs) hs.textContent = String(GameState.highScore);
    hide('loading-screen');
    hide('gameover-screen');
    hide('hud');
    show('start-screen');
  }

  showHUD(): void {
    hide('start-screen');
    hide('gameover-screen');
    show('hud');
    this.update();
  }

  update(): void {
    if (this.scoreEl)    this.scoreEl.textContent    = String(GameState.score);
    if (this.applesEl)   this.applesEl.textContent   = String(GameState.apples);
    if (this.mangoesEl)  this.mangoesEl.textContent  = String(GameState.mangoes);
    if (this.nutsEl)     this.nutsEl.textContent     = String(GameState.nuts);
    if (this.iceEl)      this.iceEl.textContent      = String(GameState.iceNuts);

    const pct = GameState.progress * 100;
    if (this.progressEl) this.progressEl.style.width = `${pct.toFixed(1)}%`;
    if (this.distEl)     this.distEl.textContent     = `${Math.round(pct)}%`;
  }

  popScore(): void {
    if (!this.scoreEl) return;
    this.scoreEl.classList.remove('pop');
    void this.scoreEl.offsetWidth; // reflow
    this.scoreEl.classList.add('pop');
  }

  showGameOver(victory: boolean): void {
    hide('hud');
    show('gameover-screen');

    const title    = el('go-title');
    const subtitle = el('go-subtitle');
    if (title)    title.textContent    = victory ? 'FLIGHT COMPLETE!' : 'CRASHED!';
    if (subtitle) subtitle.textContent = victory ? 'You reached the destination!' : 'The jungle wins this time…';

    const q = (id: string) => el(id);
    const s = (id: string, v: string | number) => { const e = q(id); if (e) e.textContent = String(v); };

    s('go-score',      GameState.score);
    s('go-apples',     GameState.apples);
    s('go-mangoes',    GameState.mangoes);
    s('go-nuts',       GameState.nuts);
    s('go-ice-nuts',   GameState.iceNuts);
    s('go-crashes',    GameState.treesHit);
    s('go-high-score', GameState.highScore);
  }

  damageFlash(): void {
    const card = document.querySelector('.score-tile');
    if (card) {
      card.classList.add('damage-flash');
      setTimeout(() => card.classList.remove('damage-flash'), 900);
    }
    document.body.classList.add('damage-flash');
    setTimeout(() => document.body.classList.remove('damage-flash'), 900);
  }
}
