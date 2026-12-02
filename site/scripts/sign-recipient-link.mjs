import { readFile, writeFile, stat } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { stdin, stderr } from "node:process";
import { signMessage } from "@qorechain/qoresign";
import { Profile, ROLE_FLAG, defaultHome } from "../../packages/core/dist/index.js";
import { parseLinkMessage } from "./recipient-link.mjs";

try {
  const [roleFlag, challengeFile, output] = process.argv.slice(2);
  const role = ROLE_FLAG[roleFlag];
  if (!role || !challengeFile || !output || !stdin.isTTY) throw Error("Usage in a terminal: node site/scripts/sign-recipient-link.mjs C|T CHALLENGE_JSON SIGNATURE_JSON");
  const passphraseFile = process.env.EXQ_PASSPHRASE_FILE;
  if (!passphraseFile) throw Error("Set EXQ_PASSPHRASE_FILE to your companion’s private passphrase file.");
  if (process.platform !== "win32" && ((await stat(passphraseFile)).mode & 0o077)) throw Error("The passphrase file must be accessible only to its owner.");
  if ((await stat(challengeFile)).size > 4096) throw Error("Challenge file is too large.");
  const { message } = JSON.parse(await readFile(challengeFile, "utf8"));
  const scope = parseLinkMessage(message);
  if (Date.parse(scope.expires) <= Date.now() || Date.parse(scope.issued) > Date.now() + 30_000) throw Error("Request a new, current companion challenge.");
  const profile = new Profile(defaultHome(), role);
  if (profile.address() !== scope.recipient) throw Error("This profile does not control the companion address in the challenge.");
  const prompt = createInterface({ input: stdin, output: stderr });
  let answer;
  try { answer = await prompt.question(`${message}\nSign as the encryption companion? Type yes to proceed: `); }
  finally { prompt.close(); }
  if (answer !== "yes") throw Error("Companion consent was declined.");
  const account = profile.unlock((await readFile(passphraseFile, "utf8")).trim());
  if (account.address !== scope.recipient) throw Error("The unlocked account does not match the challenge.");
  const signature = signMessage({ chainId: "qorechain-diana", signer: account.address, data: message, classicalKey: account.classical, pqKey: account.pq });
  await writeFile(output, JSON.stringify({ signature }, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  console.log("Public companion signature saved. Select this signature in the workspace.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
