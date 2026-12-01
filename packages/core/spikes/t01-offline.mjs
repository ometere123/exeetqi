// Spike VR-01/VR-04 (offline): QoreSeal seal/open with aad, wrong aad fails; QoreSign sign/verify, altered char fails.
import { generateMnemonic } from "@scure/bip39"; import { wordlist } from "@scure/bip39/wordlists/english.js";
import { addressFromPublicKey, deriveCanonicalPqKey, deriveClassicalKey, signMessage, verifyMessage } from "@qorechain/qoresign";
import { deriveSealKeys, recipientOf, seal, open, signRecipientCard, verifyRecipientCard } from "@qorechain/qoreseal";
const out = {};
const mk = () => { const mnemonic = generateMnemonic(wordlist, 256); const classical = deriveClassicalKey({ mnemonic }); const address = addressFromPublicKey(classical.publicKey, "secp256k1").bech32; return { mnemonic, classical, address, pq: deriveCanonicalPqKey({ mnemonic, address }), keys: deriveSealKeys({ mnemonic, index: 0 }) }; };
const t = mk(), x = mk(); const chainId = "qorechain-diana";
const aad = new TextEncoder().encode("a".repeat(64));
const card = signRecipientCard({ chainId, address: t.address, keys: t.keys, classicalKey: t.classical, pqKey: t.pq });
console.log("card keys", Object.keys(card));
const env = seal({ chainId, purpose: "exeetqi-deposit-v1", recipients: [recipientOf(t.keys)], plaintext: new TextEncoder().encode("hello"), aad });
console.log("sealArgs ok; envelope bytes", env.length);
const pt = open({ chainId, purpose: "exeetqi-deposit-v1", envelope: env, keys: t.keys, aad });
out.roundtrip = new TextDecoder().decode(pt) === "hello";
for (const [name, fn] of Object.entries({
  wrongAad: () => open({ chainId, purpose: "exeetqi-deposit-v1", envelope: env, keys: t.keys, aad: new TextEncoder().encode("b".repeat(64)) }),
  wrongPurpose: () => open({ chainId, purpose: "other", envelope: env, keys: t.keys, aad }),
  wrongKeys: () => open({ chainId, purpose: "exeetqi-deposit-v1", envelope: env, keys: x.keys, aad }),
  flipped: () => { const e = Uint8Array.from(env); e[e.length - 20] ^= 1; return open({ chainId, purpose: "exeetqi-deposit-v1", envelope: e, keys: t.keys, aad }); },
})) { try { fn(); out[name] = "OPENED (BAD)"; } catch (e) { out[name] = e.code ?? e.message; } }
const text = "Exeetqi event v1 | chain qorechain-diana | case meridian | type DEPOSIT | event sha256:" + "ab".repeat(32);
const sig = signMessage({ chainId, signer: t.address, data: text, classicalKey: t.classical, pqKey: t.pq });
verifyMessage({ chainId, signer: t.address, data: text, signature: sig, pqPublicKey: t.pq.publicKey });
out.signVerify = true;
try { verifyMessage({ chainId, signer: t.address, data: text.replace("DEPOSIT", "DEPOSIT2"), signature: sig, pqPublicKey: t.pq.publicKey }); out.alteredVerify = "VERIFIED (BAD)"; } catch (e) { out.alteredVerify = e.code ?? e.message; }
try { signMessage({ chainId, signer: t.address, data: "qorechain-x", classicalKey: t.classical, pqKey: t.pq }); out.qorechainPrefix = "accepted"; } catch (e) { out.qorechainPrefix = "rejected:" + (e.code ?? e.message); }
console.log(JSON.stringify(out, null, 1), "sig keys:", Object.keys(sig));
