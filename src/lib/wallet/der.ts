// Encodage et lecture DER minimalistes, juste ce qu'il faut pour une signature CMS (PKCS#7) de pass Apple.

export function tlv(tag: number, content: Buffer): Buffer {
  const len = content.length;
  let header: Buffer;
  if (len < 0x80) header = Buffer.from([tag, len]);
  else {
    const bytes: number[] = [];
    for (let n = len; n > 0; n = Math.floor(n / 256)) bytes.unshift(n & 0xff);
    header = Buffer.from([tag, 0x80 | bytes.length, ...bytes]);
  }
  return Buffer.concat([header, content]);
}

export const seq = (...items: Buffer[]) => tlv(0x30, Buffer.concat(items));
/** SET OF en DER : éléments triés par encodage. */
export const set = (...items: Buffer[]) => tlv(0x31, Buffer.concat([...items].sort(Buffer.compare)));
export const nul = () => Buffer.from([0x05, 0x00]);
export const octets = (b: Buffer) => tlv(0x04, b);
export const ctx = (n: number, content: Buffer, constructed = true) => tlv((constructed ? 0xa0 : 0x80) | n, content);

export function int(n: number): Buffer {
  const bytes: number[] = [];
  let v = n;
  do { bytes.unshift(v & 0xff); v = Math.floor(v / 256); } while (v > 0);
  if (bytes[0] & 0x80) bytes.unshift(0);
  return tlv(0x02, Buffer.from(bytes));
}

export function oid(dotted: string): Buffer {
  const parts = dotted.split(".").map(Number);
  const out: number[] = [parts[0] * 40 + parts[1]];
  for (const p of parts.slice(2)) {
    const chunk: number[] = [];
    let v = p;
    do { chunk.unshift(v & 0x7f); v = Math.floor(v / 128); } while (v > 0);
    for (let i = 0; i < chunk.length - 1; i++) chunk[i] |= 0x80;
    out.push(...chunk);
  }
  return tlv(0x06, Buffer.from(out));
}

export function utcTime(d: Date): Buffer {
  const p = (n: number) => String(n).padStart(2, "0");
  const s = `${p(d.getUTCFullYear() % 100)}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
  return tlv(0x17, Buffer.from(s, "ascii"));
}

/** Lit un élément TLV à la position donnée et renvoie l'élément complet et son contenu. */
export function read(buf: Buffer, pos: number) {
  const tag = buf[pos];
  let len = buf[pos + 1];
  let hdr = 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + buf[pos + 2 + i];
    hdr = 2 + n;
  }
  const start = pos + hdr;
  return { tag, whole: buf.subarray(pos, start + len), content: buf.subarray(start, start + len), next: start + len };
}

/** Émetteur (Name) et numéro de série DER d'un certificat X.509, pour IssuerAndSerialNumber. */
export function issuerAndSerial(certDer: Buffer) {
  const cert = read(certDer, 0);
  const tbs = read(cert.content, 0);
  let p = 0;
  let el = read(tbs.content, p);
  if (el.tag === 0xa0) { p = el.next; el = read(tbs.content, p); } // version explicite
  const serial = el.whole;
  const sigAlg = read(tbs.content, el.next);
  const issuer = read(tbs.content, sigAlg.next).whole;
  return { issuer, serial };
}
