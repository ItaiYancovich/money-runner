// Prints the fingerprint of this laptop's signing key (first 6 bytes of SHA-256 of the ML-DSA-65 public key, hex).
// The seed comes in MONEY_SIGNER_SEED (base64) and is never printed.
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { createHash } from 'node:crypto';
const seed = new Uint8Array(Buffer.from(process.env.MONEY_SIGNER_SEED || '', 'base64'));
if (seed.length !== 32) { console.error('The signing seed is missing.'); process.exit(1); }
const { publicKey } = ml_dsa65.keygen(seed); seed.fill(0);
console.log(createHash('sha256').update(publicKey).digest('hex').slice(0, 12));
