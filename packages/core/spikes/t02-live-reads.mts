import { RestChain } from "../src/chain.ts";
const c = new RestChain();
const a = "qor1wqgqequa7nyrtwt69ask92gsxmh03x0gltensg";
console.log("accountInfo(unfunded):", await c.accountInfo(a));
console.log("pqKey:", await c.pqKey(a));
console.log("kemKey:", await c.kemKey(a));
console.log("getTx(unknown):", await c.getTx("0".repeat(64)));
