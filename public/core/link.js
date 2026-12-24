/** Mierzy drogę pakietu do serwera i z powrotem, raz na sekundę. */
export class LinkMeter {
  constructor(send) {
    this.send = send;
    this.recent = [];
    this.sinceReport = [];
    this.beat = 0;
  }

  /** Wołać co sekundę w trakcie gry po sieci. */
  tick(fps) {
    this.send({ t: 'p', x: performance.now() });
    if (++this.beat % 5 === 0 && this.sinceReport.length) {
      this.send({ t: 'q', rtt: this.rtt, worst: Math.max(...this.sinceReport), fps });
      this.sinceReport = [];
    }
  }

  receive(x) {
    const ms = performance.now() - x;
    this.recent.push(ms);
    this.sinceReport.push(ms);
    if (this.recent.length > 10) this.recent.shift();
  }

  get rtt() { return [...this.recent].sort((a, b) => a - b)[this.recent.length >> 1] ?? 0; }
  get worst() { return Math.max(0, ...this.recent); }
}
