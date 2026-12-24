import { FastLink } from '/core/link.js';

/** WebSocket z automatycznym wznawianiem, a obok niego szybki kanał na dane z meczu. */
export class Connection {
  constructor({ onMessage, onStatus, hello }) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.hello = hello;
    this.online = false;
    this.dead = false;
    this.fastLink = new FastLink({ signal: (m) => this.send(m), onMessage });
    this.open();
  }

  open() {
    const ws = new WebSocket(`ws://${location.host}/ws`);
    this.ws = ws;
    ws.onopen = () => {
      this.online = true;
      this.greet();
      this.fastLink.request();
      this.onStatus(true);
    };
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.t === 'rtc') { this.fastLink.handle(msg); return; }
      if (msg.t === 'replaced') this.dead = true;
      this.onMessage(msg);
    };
    ws.onclose = () => {
      this.online = false;
      this.fastLink.reset();
      this.onStatus(false);
      if (!this.dead) setTimeout(() => this.open(), 1000);
    };
  }

  /** Wchodzimy do pokoju dopiero, gdy gracz ma imię. */
  greet() {
    const hello = this.hello();
    if (hello) this.send({ t: 'hello', ...hello });
  }

  send(msg) {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  /** Dane z meczu: szybkim kanałem, a dopóki się nie sprawdzi, także zwykłym. */
  fast(msg) {
    this.fastLink.send(JSON.stringify(msg));
    if (!this.fastLink.fresh) this.send(msg);
  }
}
