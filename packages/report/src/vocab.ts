// Shared vocabulary (PDF 6.3 and 8). Used by proof.html and the website so wording never drifts.
import type { DimKey } from "@exeetqi/core/contract";
export type Tone = "solid" | "calc" | "fail" | "unv" | "nr";
// Exact vocabulary: PDF 6.3 / 8. VALID and ATTESTED are computed-offline claims ("calc"); VERIFIED/REPRODUCED need external ground truth ("solid").
export const TONE_OF: Record<string, Tone> = { VALID: "calc", ATTESTED: "calc", VERIFIED: "solid", REPRODUCED: "solid", FAIL: "fail", UNVERIFIED: "unv", "NOT RUN": "nr" };

export const DIMS: { k: DimKey; n: string; name: string; proves: string; not: string }[] = [
  { k: "d1", n: "1", name: "Math valid", proves: "Hashes, canonical bytes, chain linkage, commitments and signature maths are consistent.", not: "Does not show who signed, or that anything was anchored." },
  { k: "d2", n: "2", name: "Registered identity", proves: "Each signer's key equals the on-chain ML-DSA key of a pinned-roster address.", not: "Needs the chain. Offline it is UNVERIFIED, not failed." },
  { k: "d3", n: "3", name: "Chain anchoring", proves: "Transaction exists with code 0, exact memo, expected sender and hybrid verification event.", not: "Needs the chain. Offline it is UNVERIFIED, not failed." },
  { k: "d4", n: "4", name: "Trustee-attested restoration", proves: "A rostered trustee signed PASS for the exact digest, commitment and test spec.", not: "An attributable claim by the trustee. It is not proof the restore works." },
  { k: "d5", n: "5", name: "Independently reproduced", proves: "The verifier re-ran the public fixture and its digest equals the anchored one.", not: "Only possible for the public synthetic fixture; otherwise NOT RUN." },
];

export const FIXED_LIMITS = [
  "The trustee can decrypt the package before release. Release is a manual act; early decryption is disclosed, not prevented.",
  "Metadata is public: addresses, timing, sizes and hashes appear on the chain and in the exchange folder.",
  "Synthetic fixture only. A restore of the public fixture does not prove production recoverability.",
  "“Valid through head X” does not prove that no other events exist.",
  "Attribution is to pinned addresses, not to legal identities. A current registry key that differs from a historical one yields historical or unknown, never a silent failure of a past signature.",
];

