// Keyboard and mouse-drag steering, normalised into one input snapshot.
export class Controls {
  constructor(canvas, hooks) {
    this.keys = new Set();
    this.drag = null;
    this.hooks = hooks;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) hooks.onKey(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('pointerdown', (e) => {
      this.drag = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
      hooks.onPointer(e);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.drag) { this.drag.x = e.clientX; this.drag.y = e.clientY; }
    });
    const end = () => { this.drag = null; };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }
  snapshot(canvas) {
    const k = this.keys;
    let pitch = (k.has('ArrowUp') || k.has('KeyI') ? 1 : 0) - (k.has('ArrowDown') || k.has('KeyK') ? 1 : 0);
    let bank = (k.has('ArrowRight') || k.has('KeyL') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyJ') ? 1 : 0);
    if (this.drag) {
      const r = canvas.getBoundingClientRect();
      bank += ((this.drag.x - r.left) / r.width - 0.5) * 2.4;
      pitch += (0.5 - (this.drag.y - r.top) / r.height) * 2.0;
    }
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    return {
      pitch: clamp(pitch), bank: clamp(bank),
      throttle: (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0),
      boost: k.has('ShiftLeft') || k.has('ShiftRight') || k.has('Space'),
      brake: k.has('KeyC') || k.has('KeyB'),
    };
  }
}
