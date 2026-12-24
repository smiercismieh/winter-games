import { networkInterfaces } from 'node:os';

const VIRTUAL = /vethernet|virtualbox|vmware|vmnet|docker|bridge|utun|tun|tap|wsl|hyper-v|loopback|tailscale|zerotier|awdl|llw/i;

/** Adresy IPv4 w sieci lokalnej, najbardziej prawdopodobny pierwszy. */
export function lanAddresses(interfaces = networkInterfaces()) {
  const found = [];
  for (const [name, list] of Object.entries(interfaces)) {
    for (const a of list ?? []) {
      if ((a.family !== 'IPv4' && a.family !== 4) || a.internal) continue;
      if (a.address.startsWith('169.254.')) continue;
      let score = 0;
      if (a.address.startsWith('192.168.')) score += 3;
      else if (a.address.startsWith('10.')) score += 2;
      else if (/^172\.(1[6-9]|2\d|3[01])\./.test(a.address)) score += 1;
      if (VIRTUAL.test(name)) score -= 10;
      if (/^(en0|wi-?fi|wlan0|ethernet)/i.test(name)) score += 2;
      found.push({ address: a.address, score });
    }
  }
  return found.sort((a, b) => b.score - a.score).map((f) => f.address);
}
