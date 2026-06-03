export interface InputVector { x: number; y: number; }

export class InputSystem {
  private keys = new Set<string>();
  private joyVec: InputVector = { x: 0, y: 0 };
  private joyActive = false;
  private activeTouchId: number | null = null;
  private readonly MAX_RADIUS = 48;

  constructor() {
    this.initKeyboard();
    this.initJoystick();
  }

  private initKeyboard(): void {
    window.addEventListener('keydown', e => this.keys.add(e.key.toLowerCase()));
    window.addEventListener('keyup',   e => this.keys.delete(e.key.toLowerCase()));
  }

  private initJoystick(): void {
    const base = document.getElementById('joystick-base');
    const knob = document.getElementById('joystick-knob');
    if (!base || !knob) return;

    const start = (cx: number, cy: number, id: number | null) => {
      if (this.joyActive) return;
      this.joyActive = true;
      this.activeTouchId = id;
      this.move(cx, cy, base, knob);
    };
    const move = (cx: number, cy: number) => {
      if (!this.joyActive) return;
      this.move(cx, cy, base, knob);
    };
    const end = () => {
      this.joyActive = false;
      this.activeTouchId = null;
      this.joyVec = { x: 0, y: 0 };
      knob.style.transform = '';
    };

    base.addEventListener('touchstart',   e => { start(e.changedTouches[0].clientX, e.changedTouches[0].clientY, e.changedTouches[0].identifier); e.preventDefault(); }, { passive: false });
    window.addEventListener('touchmove',  e => { for (let i = 0; i < e.touches.length; i++) { if (e.touches[i].identifier === this.activeTouchId) { move(e.touches[i].clientX, e.touches[i].clientY); e.preventDefault(); break; } } }, { passive: false });
    window.addEventListener('touchend',   e => { for (let i = 0; i < e.changedTouches.length; i++) { if (e.changedTouches[i].identifier === this.activeTouchId) { end(); break; } } });
    base.addEventListener('mousedown',    e => start(e.clientX, e.clientY, null));
    window.addEventListener('mousemove',  e => move(e.clientX, e.clientY));
    window.addEventListener('mouseup',    () => { if (this.joyActive) end(); });
  }

  private move(cx: number, cy: number, base: HTMLElement, knob: HTMLElement): void {
    const r = base.getBoundingClientRect();
    let dx = cx - (r.left + r.width  / 2);
    let dy = cy - (r.top  + r.height / 2);
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > this.MAX_RADIUS) {
      dx = (dx / dist) * this.MAX_RADIUS;
      dy = (dy / dist) * this.MAX_RADIUS;
    }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    this.joyVec = { x: dx / this.MAX_RADIUS, y: -dy / this.MAX_RADIUS };
  }

  getVector(): InputVector {
    if (this.joyActive) return { x: this.joyVec.x, y: this.joyVec.y };

    let x = 0, y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft'))  x = -1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x =  1;
    if (this.keys.has('w') || this.keys.has('arrowup'))    y =  1;
    if (this.keys.has('s') || this.keys.has('arrowdown'))  y = -1;
    return { x, y };
  }

  reset(): void {
    this.keys.clear();
    this.joyVec = { x: 0, y: 0 };
    this.joyActive = false;
    this.activeTouchId = null;
    const knob = document.getElementById('joystick-knob');
    if (knob) knob.style.transform = '';
  }
}
