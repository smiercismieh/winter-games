/**
 * Szybki kanał do gry: WebRTC DataChannel bez kolejności i bez powtórek, czyli w praktyce UDP.
 * Zgubiony pakiet nie wstrzymuje następnych. W TCP jedna strata na Wi-Fi to przerwa 300 ms i więcej.
 * Biblioteka jest opcjonalna: bez niej gra działa po WebSocket.
 */
const FRESH_MS = 1000;

let lib = null;
try {
  const mod = await import('node-datachannel');
  lib = mod.default ?? mod;
  lib.initLogger?.('Fatal');
} catch {
  console.log('  (szybki kanał UDP niedostępny, gra użyje WebSocket)');
}

export const udpAvailable = lib !== null;

export class UdpLink {
  constructor({ signal, onMessage }) {
    this.heard = -Infinity;
    this.channel = null;
    this.closed = false;
    const pc = new lib.PeerConnection('gorlicjada', { iceServers: [] });
    this.pc = pc;
    pc.onLocalDescription((sdp, type) => signal({ t: 'rtc', sdp, type }));
    pc.onLocalCandidate((candidate, mid) => signal({ t: 'rtc', candidate, mid }));
    const channel = pc.createDataChannel('gra', { unordered: true, maxRetransmits: 0 });
    channel.onOpen(() => { this.channel = channel; });
    channel.onClosed(() => { this.channel = null; });
    channel.onMessage((data) => {
      if (typeof data !== 'string' || data.length > 4096) return;
      this.heard = performance.now();
      let msg;
      try { msg = JSON.parse(data); } catch { return; }
      onMessage(msg);
    });
  }

  /** Odpowiedź przeglądarki. Jej kandydaci bywają ukryci (mDNS), ale i tak odezwie się pierwsza. */
  signal({ sdp, type, candidate, mid }) {
    try {
      if (typeof sdp === 'string' && type === 'answer') this.pc.setRemoteDescription(sdp, type);
      else if (typeof candidate === 'string' && candidate && !candidate.includes('.local')) this.pc.addRemoteCandidate(candidate, String(mid ?? '0'));
    } catch { /* zły opis: zostajemy przy WebSocket */ }
  }

  /** Czy druga strona naprawdę odbiera i nadaje tym kanałem. */
  get fresh() {
    return this.channel !== null && performance.now() - this.heard < FRESH_MS;
  }

  send(text) {
    if (!this.channel) return;
    try {
      if (this.channel.bufferedAmount() < 32768) this.channel.sendMessage(text);
    } catch { this.channel = null; }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.channel = null;
    try { this.pc.close(); } catch { /* już zamknięte */ }
  }

  static cleanup() {
    lib?.cleanup?.();
  }
}
