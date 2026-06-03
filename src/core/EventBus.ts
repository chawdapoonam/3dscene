type Handler = (...args: unknown[]) => void;

class Bus {
  private map = new Map<string, Handler[]>();

  on(event: string, fn: Handler): void {
    if (!this.map.has(event)) this.map.set(event, []);
    this.map.get(event)!.push(fn);
  }

  once(event: string, fn: Handler): void {
    const wrap = (...args: unknown[]) => { fn(...args); this.off(event, wrap); };
    this.on(event, wrap);
  }

  off(event: string, fn: Handler): void {
    const handlers = this.map.get(event);
    if (handlers) this.map.set(event, handlers.filter(h => h !== fn));
  }

  emit(event: string, ...args: unknown[]): void {
    this.map.get(event)?.forEach(fn => fn(...args));
  }

  clear(): void { this.map.clear(); }
}

export const EventBus = new Bus();

export const Events = {
  PLAY:          'game:play',
  OVER:          'game:over',
  RESTART:       'game:restart',
  ITEM_COLLECT:  'item:collect',
  OBSTACLE_HIT:  'obstacle:hit',
  SCORE_CHANGE:  'score:change',
} as const;
