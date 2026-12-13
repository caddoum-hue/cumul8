import { createHash, createPrivateKey, createSign, X509Certificate } from "node:crypto";
import { crc32 } from "node:zlib";
import { ctx, issuerAndSerial, nul, octets, oid, int, read, seq, set, utcTime } from "./der";

// Fabrication d'un fichier .pkpass : archive ZIP contenant pass.json, les images, manifest.json
// (SHA-1 de chaque fichier, exigé par Apple) et signature (CMS détachée de manifest.json, SHA-256,
// avec le certificat de pass et le certificat intermédiaire Apple WWDR).

export type PassFiles = Record<string, Buffer>;

export type SigningMaterial = { cert: string; key: string; keyPassphrase?: string; wwdr: string };

const OID = {
  data: "1.2.840.113549.1.7.1",
  signedData: "1.2.840.113549.1.7.2",
  contentType: "1.2.840.113549.1.9.3",
  messageDigest: "1.2.840.113549.1.9.4",
  signingTime: "1.2.840.113549.1.9.5",
  sha256: "2.16.840.1.101.3.4.2.1",
  rsa: "1.2.840.113549.1.1.1",
  ecdsaSha256: "1.2.840.10045.4.3.2",
};

/** Signature CMS SignedData détachée (PKCS#7) au format DER. */
export function signDetached(content: Buffer, m: SigningMaterial, now = new Date()): Buffer {
  const signer = new X509Certificate(m.cert);
  const wwdr = new X509Certificate(m.wwdr);
  const key = createPrivateKey({ key: m.key, passphrase: m.keyPassphrase });
  if (!signer.checkPrivateKey(key)) throw new Error("La clé privée ne correspond pas au certificat de pass.");

  const sha256Alg = seq(oid(OID.sha256), nul());
  const attrs = [
    seq(oid(OID.contentType), set(oid(OID.data))),
    seq(oid(OID.signingTime), set(utcTime(now))),
    seq(oid(OID.messageDigest), set(octets(createHash("sha256").update(content).digest()))),
  ];
  // La signature porte sur les attributs encodés en SET (0x31) ; ils figurent ensuite en [0] IMPLICIT.
  const signedAttrsSet = set(...attrs);
  const signature = createSign("sha256").update(signedAttrsSet).sign(key);
  const isEc = key.asymmetricKeyType === "ec";
  const sigAlg = isEc ? seq(oid(OID.ecdsaSha256)) : seq(oid(OID.rsa), nul());

  const { issuer, serial } = issuerAndSerial(signer.raw);
  const signerInfo = seq(
    int(1),
    seq(issuer, serial),
    sha256Alg,
    ctx(0, read(signedAttrsSet, 0).content),
    sigAlg,
    octets(signature),
  );
  const signedData = seq(
    int(1),
    set(sha256Alg),
    seq(oid(OID.data)),
    ctx(0, Buffer.concat([signer.raw, wwdr.raw])),
    set(signerInfo),
  );
  return seq(oid(OID.signedData), ctx(0, signedData));
}

/** Archive ZIP sans compression (méthode « stored »), suffisante et acceptée par Wallet. */
export function zip(files: PassFiles): Buffer {
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, data] of Object.entries(files)) {
    const nameBuf = Buffer.from(name, "utf8");
    const crc = crc32(data) >>> 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);       // version requise
    local.writeUInt16LE(0x0800, 6);   // noms en UTF-8
    local.writeUInt16LE(0, 8);        // stored
    local.writeUInt32LE(0, 10);       // heure/date DOS (non significatives)
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBuf, data);

    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(0, 10);
    cen.writeUInt32LE(0, 12);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(data.length, 20);
    cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt32LE(offset, 42);
    central.push(cen, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralBuf, end]);
}

export function buildPkpass(passJson: object, images: PassFiles, m: SigningMaterial, now = new Date()): Buffer {
  const files: PassFiles = { "pass.json": Buffer.from(JSON.stringify(passJson), "utf8"), ...images };
  const manifest: Record<string, string> = {};
  for (const [name, data] of Object.entries(files)) manifest[name] = createHash("sha1").update(data).digest("hex");
  const manifestBuf = Buffer.from(JSON.stringify(manifest), "utf8");
  return zip({ ...files, "manifest.json": manifestBuf, signature: signDetached(manifestBuf, m, now) });
}
