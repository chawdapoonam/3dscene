import { Game } from './core/Game';
import { AudioSystem } from './systems/AudioSystem';

async function main(): Promise<void> {
  const container = document.getElementById('scene-container')!;
  const game = new Game(container);

  await game.init();

  // ── UI wiring ────────────────────────────────────────────────────────────
  document.getElementById('btn-start')?.addEventListener('click', () => game.startGame());
  document.getElementById('btn-restart')?.addEventListener('click', () => game.startGame());

  document.getElementById('btn-sound')?.addEventListener('click', (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const enabled = AudioSystem.toggle();
    btn.setAttribute('data-muted', String(!enabled));
    if (enabled) AudioSystem.click();
  });
}

main().catch(console.error);
