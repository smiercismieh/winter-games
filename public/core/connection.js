/** WebSocket z automatycznym wznawianiem. */
export class Connection {
  constructor({ onMessage, onStatus, hello }) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.hello = hello;
    this.online = false;
    this.dead = false;
    this.open();
  }

  open() {
    const ws = new WebSocket(`ws://${location.host}/ws`);
    this.ws = ws;
    ws.onopen = () => {
      this.online = true;
      this.greet();
      this.onStatus(true);
    };
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.t === 'replaced') this.dead = true;
      this.onMessage(msg);
    };
    ws.onclose = () => {
      this.online = false;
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
}
