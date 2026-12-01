import { createHash, randomUUID } from "node:crypto";
import { statSync } from "node:fs";
import { isAbsolute } from "node:path";
import { parseAddress } from "@qorechain/qoresign";

function nativeAddress(address) {
  if (typeof address !== "string" || !address.startsWith("qor1")) throw Error("Use a native Diana address.");
  const parsed = parseAddress(address);
  if (parsed.bech32 !== address) throw Error("Use the canonical native Diana address.");
  return address;
}

export async function openAgreements(file) {
  if (!isAbsolute(file)) throw Error("The workspace database path must be absolute.");
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(file);
  if (process.platform !== "win32" && (statSync(file).mode & 0o077) !== 0) {
    db.close();
    throw Error("The workspace database must be readable only by its owner. Use a restricted directory and umask 077.");
  }
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS agreements (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, owner TEXT NOT NULL,
      supplier TEXT NOT NULL, trustee TEXT NOT NULL, created_at TEXT NOT NULL,
      CHECK (owner <> supplier AND owner <> trustee AND supplier <> trustee)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS deposit_attestations (
      deposit_id TEXT PRIMARY KEY REFERENCES deposits(id),
      trustee TEXT NOT NULL, content_sha256 TEXT NOT NULL,
      message TEXT NOT NULL, signature TEXT NOT NULL, recorded_at TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS agreements_owner ON agreements(owner);
    CREATE INDEX IF NOT EXISTS agreements_supplier ON agreements(supplier);
    CREATE INDEX IF NOT EXISTS agreements_trustee ON agreements(trustee);
    CREATE TABLE IF NOT EXISTS deposits (
      id TEXT PRIMARY KEY, agreement_id TEXT NOT NULL REFERENCES agreements(id),
      sha256 TEXT NOT NULL, ciphertext BLOB NOT NULL, created_at TEXT NOT NULL,
      UNIQUE (agreement_id, sha256)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS deposit_recovery (
      deposit_id TEXT PRIMARY KEY REFERENCES deposits(id),
      request_message TEXT NOT NULL, request_signature TEXT NOT NULL, requested_at TEXT NOT NULL,
      release_message TEXT, release_signature TEXT, released_at TEXT, release_sha256 TEXT, release_ciphertext BLOB,
      recovery_message TEXT, recovery_signature TEXT, recovered_at TEXT
    ) STRICT;
  `);
  const list = db.prepare(`SELECT * FROM agreements WHERE owner = ? OR supplier = ? OR trustee = ? ORDER BY created_at DESC, id LIMIT 100`);
  const insert = db.prepare(`INSERT INTO agreements(id, title, owner, supplier, trustee, created_at) VALUES (?, ?, ?, ?, ?, ?)`);
  const agreement = db.prepare("SELECT * FROM agreements WHERE id = ?");
  const deposits = db.prepare(`SELECT d.id, d.sha256, d.created_at, length(d.ciphertext) AS bytes,
    a.content_sha256, a.recorded_at AS attested_at, r.requested_at, r.released_at, r.release_sha256, r.recovered_at
    FROM deposits d LEFT JOIN deposit_attestations a ON a.deposit_id = d.id LEFT JOIN deposit_recovery r ON r.deposit_id = d.id
    WHERE d.agreement_id = ? ORDER BY d.created_at DESC, d.id`);
  const getAttestation = db.prepare("SELECT * FROM deposit_attestations WHERE deposit_id = ?");
  const getRecovery = db.prepare(`SELECT requested_at, released_at, release_sha256, recovered_at FROM deposit_recovery WHERE deposit_id = ?`);
  const getRelease = db.prepare("SELECT release_ciphertext, release_sha256 FROM deposit_recovery WHERE deposit_id = ? AND released_at IS NOT NULL");
  const recoveryProof = db.prepare(`SELECT request_message, request_signature, requested_at, release_message, release_signature, released_at,
    recovery_message, recovery_signature, recovered_at FROM deposit_recovery WHERE deposit_id = ?`);
  const writeRecovery = {
    request: db.prepare(`INSERT INTO deposit_recovery(deposit_id, request_message, request_signature, requested_at)
      VALUES (?, ?, ?, ?) ON CONFLICT(deposit_id) DO NOTHING`),
    release: db.prepare(`UPDATE deposit_recovery SET release_message = ?, release_signature = ?, released_at = ?, release_sha256 = ?, release_ciphertext = ?
      WHERE deposit_id = ? AND released_at IS NULL`),
    confirm: db.prepare(`UPDATE deposit_recovery SET recovery_message = ?, recovery_signature = ?, recovered_at = ?
      WHERE deposit_id = ? AND released_at IS NOT NULL AND recovered_at IS NULL`),
  };
  const insertAttestation = db.prepare(`INSERT INTO deposit_attestations(deposit_id, trustee, content_sha256, message, signature, recorded_at)
    VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(deposit_id) DO NOTHING`);
  const existingDeposit = db.prepare("SELECT id, sha256, created_at, length(ciphertext) AS bytes FROM deposits WHERE agreement_id = ? AND sha256 = ?");
  const deposit = db.prepare("SELECT * FROM deposits WHERE id = ? AND agreement_id = ?");
  const insertDeposit = db.prepare(`INSERT INTO deposits(id, agreement_id, sha256, ciphertext, created_at)
    SELECT ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM deposits) < 64 AND (SELECT COUNT(*) FROM deposits WHERE agreement_id = ?) < 8`);
  return {
    list(address) { return list.all(address, address, address); },
    get(id) { return agreement.get(id); },
    listDeposits(id) { return deposits.all(id); },
    getDeposit(agreementId, id) { return deposit.get(id, agreementId); },
    getAttestation(id) { return getAttestation.get(id); },
    getRecovery(id) { return getRecovery.get(id); },
    getRelease(id) { return getRelease.get(id); },
    getRecoveryProof(id) { return recoveryProof.get(id); },
    recordRecovery(challenge, signature, ciphertext) {
      const { action, depositId, message, releaseDigest } = challenge;
      const signed = JSON.stringify(signature);
      const now = new Date().toISOString();
      const result = action === "request" ? writeRecovery.request.run(depositId, message, signed, now)
        : action === "release" ? writeRecovery.release.run(message, signed, now, releaseDigest, ciphertext, depositId)
        : writeRecovery.confirm.run(message, signed, now, depositId);
      return result.changes ? getRecovery.get(depositId) : null;
    },
    attest({ depositId, address, contentDigest, message }, signature) {
      const attestedAt = new Date().toISOString();
      const { changes } = insertAttestation.run(depositId, address, contentDigest, message, JSON.stringify(signature), attestedAt);
      return changes ? { content_sha256: contentDigest, attested_at: attestedAt } : null;
    },
    addDeposit(agreementId, bytes) {
      const sha = createHash("sha256").update(bytes).digest("hex");
      const previous = existingDeposit.get(agreementId, sha);
      if (previous) return previous;
      const id = randomUUID();
      const createdAt = new Date().toISOString();
      const { changes } = insertDeposit.run(id, agreementId, sha, bytes, createdAt, agreementId);
      if (!changes) throw Error("Workspace deposit limit reached.");
      return { id, sha256: sha, created_at: createdAt, bytes: bytes.length };
    },
    create(owner, payload) {
      const title = typeof payload.title === "string" ? payload.title.trim() : "";
      if (!title || title.length > 120 || /\p{C}/u.test(title)) throw Error("Enter a name with 1 to 120 visible characters.");
      const supplier = nativeAddress(payload.supplier);
      const trustee = nativeAddress(payload.trustee);
      if (new Set([owner, supplier, trustee]).size !== 3) throw Error("Use a different address for each role.");
      const id = randomUUID();
      const createdAt = new Date().toISOString();
      insert.run(id, title, owner, supplier, trustee, createdAt);
      return { id, title, owner, supplier, trustee, created_at: createdAt };
    },
    close() { db.close(); },
  };
}
