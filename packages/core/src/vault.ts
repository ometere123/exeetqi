// Profile + encrypted keystore (scrypt + AES-256-GCM, Node built-ins). Mode 0600, always outside any git work tree.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { existsSync, readFileSync, statSync, chmodSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { generateMnemonic, validateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { addressFromPublicKey, deriveCanonicalPqKey, deriveClassicalKey } from "@qorechain/qoresign";
import { deriveSealKeys } from "@qorechain/qoreseal";
import { EXIT, fail } from "./errors.js";
import { atomicWrite, ensureDir, sha256Hex } from "./util.js";

export type Role = "vendor" | "trustee" | "customer";
export const ROLE_FLAG: Record<string, Role> = { S: "vendor", T: "trustee", C: "customer", vendor: "vendor", trustee: "trustee", customer: "customer" };

const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };
interface KeystoreFile { v: 1; kdf: "scrypt"; N: number; r: number; p: number; salt: string; iv: string; tag: string; ct: string; address: string }
interface Secret { mnemonic: string; kemIndex: number }

export function defaultHome(): string { return process.env.EXQ_HOME ?? join(homedir(), ".config", "exeetqi"); }

function insideGitWorkTree(p: string): boolean {
  let d = resolve(p);
  for (;;) { if (existsSync(join(d, ".git"))) return true; const up = dirname(d); if (up === d) return false; d = up; }
}

export class Profile {
  readonly dir: string;
  constructor(public readonly home: string, public readonly role: Role) {
    if (insideGitWorkTree(home)) fail("EXQ-100", `profile home ${home} is inside a git work tree; keys must live outside the repository`, EXIT.VALIDATION);
    this.dir = join(resolve(home), role);
  }
  get keystorePath() { return join(this.dir, "keystore.json"); }
  get journalDir() { return join(this.dir, "journal"); }
  get casesDir() { return join(this.dir, "cases"); }
  get preparedDir() { return join(this.dir, "prepared"); }
  exists() { return existsSync(this.keystorePath); }

  /** Create a fresh profile. Returns the mnemonic exactly once so the caller can show it behind a confirmation. */
  create(passphrase: string): { address: string; mnemonic: string } {
    if (this.exists()) fail("EXQ-101", `profile ${this.role} already exists`, EXIT.VALIDATION);
    if (passphrase.length < 8) fail("EXQ-102", "passphrase must be at least 8 characters", EXIT.VALIDATION);
    ensureDir(this.dir);
    const mnemonic = generateMnemonic(wordlist, 256);
    const secret: Secret = { mnemonic, kemIndex: 0 };
    const acct = accountFromSecret(secret);
    this.write(secret, passphrase, acct.address);
    return { address: acct.address, mnemonic };
  }
  private write(secret: Secret, passphrase: string, address: string) {
    const salt = randomBytes(16), iv = randomBytes(12);
    const key = scryptSync(passphrase, salt, 32, SCRYPT);
    const c = createCipheriv("aes-256-gcm", key, iv);
    const ct = Buffer.concat([c.update(JSON.stringify(secret), "utf8"), c.final()]);
    const f: KeystoreFile = { v: 1, kdf: "scrypt", N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, salt: salt.toString("base64"), iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), ct: ct.toString("base64"), address };
    atomicWrite(this.keystorePath, JSON.stringify(f), 0o600);
  }
  /** Public address without the passphrase. */
  address(): string {
    if (!this.exists()) fail("EXQ-103", `no ${this.role} profile: run init --role ${this.role[0]!.toUpperCase()}`, EXIT.VALIDATION);
    return (JSON.parse(readFileSync(this.keystorePath, "utf8")) as KeystoreFile).address;
  }
  unlock(passphrase: string): Account {
    if (!this.exists()) fail("EXQ-103", `no ${this.role} profile`, EXIT.VALIDATION);
    if ((statSync(this.keystorePath).mode & 0o077) !== 0) { try { chmodSync(this.keystorePath, 0o600); } catch { /* ignore */ } }
    const f = JSON.parse(readFileSync(this.keystorePath, "utf8")) as KeystoreFile;
    try {
      const key = scryptSync(passphrase, Buffer.from(f.salt, "base64"), 32, { N: f.N, r: f.r, p: f.p, maxmem: SCRYPT.maxmem });
      const d = createDecipheriv("aes-256-gcm", key, Buffer.from(f.iv, "base64"));
      d.setAuthTag(Buffer.from(f.tag, "base64"));
      const secret = JSON.parse(Buffer.concat([d.update(Buffer.from(f.ct, "base64")), d.final()]).toString("utf8")) as Secret;
      return accountFromSecret(secret);
    } catch { return fail("EXQ-104", "wrong passphrase or corrupted keystore", EXIT.AUTH); }
  }
}

export function accountFromSecret(secret: Secret) {
  if (!validateMnemonic(secret.mnemonic, wordlist)) fail("EXQ-105", "invalid mnemonic in keystore", EXIT.CRYPTO);
  const classical = deriveClassicalKey({ mnemonic: secret.mnemonic });
  const address = addressFromPublicKey(classical.publicKey, "secp256k1").bech32;
  const pq = deriveCanonicalPqKey({ mnemonic: secret.mnemonic, address });
  return {
    address, classical, pq, kemIndex: secret.kemIndex,
    sealKeys: (i: number = secret.kemIndex) => deriveSealKeys({ mnemonic: secret.mnemonic, index: i }),
    /** Fingerprint of the ML-DSA-87 public key (what the roster pins). */
    pqFingerprint: fingerprintOf(pq.publicKey),
  };
}
export type Account = ReturnType<typeof accountFromSecret>;
export const fingerprintOf = (publicKey: Uint8Array): string => sha256Hex(publicKey).slice(0, 32);
