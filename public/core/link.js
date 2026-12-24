const FRESH_MS = 1000;

/** Przeglądarkowy koniec szybkiego kanału (WebRTC bez kolejności i powtórek). Opis w server/udp.js. */
export class FastLink {
  constructor({ signal, onMessage }) {
    this.signal = signal;
    this.onMessage = onMessage;
    this.reset();
  }

  reset() {
    try { this.pc?.close(); } catch { /* już zamknięte */ }
    this.pc = null;
    this.channel = null;
    this.heard = -Infinity;
    this.waiting = [];
  }

  get fresh() {
    return this.channel?.readyState === 'open' && performance.now() - this.heard < FRESH_MS;
  }

  /** Poproś serwer o kanał. Gdy go nie da, zostajemy przy WebSocket. */
  request() {
    this.reset();
    if (typeof RTCPeerConnection === 'function') this.signal({ t: 'rtc', want: true });
  }

  async handle(msg) {
    try {
      if (msg.sdp) {
        const pc = new RTCPeerConnection({ iceServers: [] });
        this.pc = pc;
        pc.onicecandidate = (e) => { if (e.candidate?.candidate) this.signal({ t: 'rtc', candidate: e.candidate.candidate, mid: e.candidate.sdpMid }); };
        pc.ondatachannel = ({ channel }) => {
          this.channel = channel;
          channel.onmessage = (e) => {
            this.heard = performance.now();
            this.onMessage(JSON.parse(e.data));
          };
        };
        await pc.setRemoteDescription({ type: msg.type, sdp: msg.sdp });
        await pc.setLocalDescription(await pc.createAnswer());
        this.signal({ t: 'rtc', sdp: pc.localDescription.sdp, type: 'answer' });
        for (const c of this.waiting.splice(0)) await pc.addIceCandidate(c);
      } else if (msg.candidate) {
        const c = { candidate: msg.candidate, sdpMid: msg.mid };
        if (this.pc?.localDescription) await this.pc.addIceCandidate(c);
        else this.waiting.push(c);
      }
    } catch (e) {
      console.warn('Szybki kanał nie wystartował, gra użyje WebSocket.', e);
      this.reset();
    }
  }

  send(text) {
    if (this.channel?.readyState === 'open' && this.channel.bufferedAmount < 32768) this.channel.send(text);
  }
}

/** Mierzy łącze i płynność w trakcie meczu po sieci. */
export class LinkMeter {
  constructor(send) {
    this.send = send;
    this.recent = [];
    this.beat = 0;
    this.frame = 0; // najdłuższa klatka
    this.gap = 0; // najdłuższa przerwa w odbiorze z ostatnich sekund, do pokazania graczowi
  }

  /** Wołać co sekundę. */
  tick({ session, fps, udp }) {
    this.send({ t: 'p', x: performance.now() });
    if (++this.beat % 5) return;
    this.gap = session.gap;
    if (this.recent.length) this.send({ t: 'q', rtt: this.rtt, gap: session.gap, frame: this.frame, fps, udp });
    session.gap = 0;
    this.frame = 0;
  }

  receive(x) {
    this.recent.push(performance.now() - x);
    if (this.recent.length > 10) this.recent.shift();
  }

  get rtt() { return [...this.recent].sort((a, b) => a - b)[this.recent.length >> 1] ?? 0; }
}
