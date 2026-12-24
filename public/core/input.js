import { BTN } from '/shared/constants.js';

/** Klawisze według położenia na klawiaturze (event.code), więc układ QWERTY/QWERTZ nie ma znaczenia. */
const WASD = { KeyA: BTN.left, KeyD: BTN.right, KeyW: BTN.up, KeyS: BTN.down };
const ARROWS = { ArrowLeft: BTN.left, ArrowRight: BTN.right, ArrowUp: BTN.up, ArrowDown: BTN.down };

export const SCHEMES = {
  solo: [{ ...WASD, ...ARROWS, Space: BTN.a, KeyK: BTN.a, ShiftLeft: BTN.b, ShiftRight: BTN.b, KeyL: BTN.b }],
  duo: [
    { ...WASD, Space: BTN.a, ShiftLeft: BTN.b },
    { ...ARROWS, Enter: BTN.a, ShiftRight: BTN.b },
  ],
};

export class Input {
  constructor() {
    this.scheme = SCHEMES.solo;
    this.active = false;
    this.held = [0, 0];
    this.tapped = [0, 0]; // krótkie stuknięcie między tickami też się liczy
    this.touch = 0;
    addEventListener('keydown', (e) => this.key(e, true));
    addEventListener('keyup', (e) => this.key(e, false));
    addEventListener('blur', () => this.clear());
  }

  start(schemeName) {
    this.scheme = SCHEMES[schemeName];
    this.clear();
    this.active = true;
  }

  stop() {
    this.active = false;
    this.clear();
  }

  clear() {
    this.held = [0, 0];
    this.tapped = [0, 0];
    this.touch = 0;
  }

  key(e, down) {
    if (!this.active || (down && (e.metaKey || e.ctrlKey || e.altKey))) return;
    this.scheme.forEach((map, i) => {
      const bit = map[e.code];
      if (!bit) return;
      e.preventDefault();
      if (down) {
        if (!e.repeat) this.tapped[i] |= bit;
        this.held[i] |= bit;
      } else {
        this.held[i] &= ~bit;
      }
    });
  }

  read(i = 0) {
    if (!this.active) return 0;
    let bits = this.held[i] | this.tapped[i];
    this.tapped[i] = 0;
    if (i === 0) bits |= this.touch;
    return bits;
  }

  /** Przyciski dotykowe: po lewej kierunki (można przesuwać kciuk), po prawej akcje. */
  mountTouch(root, spec) {
    root.replaceChildren();
    const shape = {
      left: 'M15 4 7 12l8 8', right: 'm9 4 8 8-8 8', up: 'm4 15 8-8 8 8', down: 'm4 9 8 8 8-8',
      a: 'M12 5v14M5 12h14', b: 'M6 6l12 12M18 6 6 18',
    };
    const bits = new Map(); // pointerId -> bity
    const sync = () => {
      this.touch = 0;
      for (const b of bits.values()) this.touch |= b;
      for (const el of root.querySelectorAll('[data-bit]')) el.classList.toggle('on', !!(this.touch & el.dataset.bit));
    };
    for (const [cls, names] of [['touch-pad', spec.pad ?? []], ['touch-actions', spec.buttons ?? []]]) {
      const group = document.createElement('div');
      const round = ['left', 'right', 'up', 'down'].every((n) => names.includes(n)); // cztery strony: okrągły pad
      group.className = round ? `${cls} round` : cls;
      for (const name of names) {
        const key = document.createElement('div');
        key.className = 'touch-key';
        key.dataset.bit = BTN[name];
        key.dataset.dir = name;
        key.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${shape[name]}"/></svg>`;
        group.append(key);
      }
      const at = (e) => {
        if (round) {
          // Osiem kierunków z kąta kciuka względem środka, w samym środku nic
          const r = group.getBoundingClientRect();
          const x = e.clientX - r.left - r.width / 2;
          const y = e.clientY - r.top - r.height / 2;
          const d = Math.hypot(x, y);
          if (d < 14) return 0;
          return (x / d > 0.42 ? BTN.right : x / d < -0.42 ? BTN.left : 0) | (y / d > 0.42 ? BTN.down : y / d < -0.42 ? BTN.up : 0);
        }
        let best = 0;
        let dist = Infinity;
        for (const el of group.children) {
          const r = el.getBoundingClientRect();
          const d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
          if (d < dist) { dist = d; best = Number(el.dataset.bit); }
        }
        return best;
      };
      group.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        group.setPointerCapture(e.pointerId);
        bits.set(e.pointerId, at(e));
        sync();
      });
      group.addEventListener('pointermove', (e) => {
        if (!bits.has(e.pointerId)) return;
        bits.set(e.pointerId, at(e));
        sync();
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        group.addEventListener(type, (e) => { bits.delete(e.pointerId); sync(); });
      }
      root.append(group);
    }
  }
}
