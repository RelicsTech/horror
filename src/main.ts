import './ui/style.css';
import { Game } from './game/game';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const ui = document.getElementById('ui')!;

async function boot() {
  let g: Game;
  try {
    g = new Game(canvas, ui);
  } catch {
    ui.innerHTML = '<div class="screen veil on"><div class="panel"><h2>This needs WebGL 2</h2><p>Your browser could not start a 3D picture. In Chrome or Edge, open Settings, then System, turn on "Use graphics acceleration when available", and restart the browser.</p></div></div>';
    return;
  }
  if (import.meta.env.DEV && location.search.includes('level=')) {
    const { dev } = await import('./dev');
    return dev(g, new URLSearchParams(location.search));
  }
}
void boot();
