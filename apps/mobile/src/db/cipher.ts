import nacl from "tweetnacl";
import { fromByteArray, toByteArray } from "base64-js";
import { Ledger } from "../types";
import { validate } from "./validate";
export function seal(data: Ledger, key: Uint8Array, nonce: Uint8Array) {
  const bytes = new TextEncoder().encode(JSON.stringify(validate(data)));
  const box = nacl.secretbox(bytes, nonce, key);
  const packed = new Uint8Array(nonce.length + box.length);
  packed.set(nonce);
  packed.set(box, nonce.length);
  if (packed.length > 1350000) throw Error("Snapshot too large");
  return fromByteArray(packed);
}
export function open(payload: string, key: Uint8Array) {
  try {
    if (payload.length > 1800000) throw Error();
    const bytes = toByteArray(payload);
    const plain = nacl.secretbox.open(bytes.slice(24), bytes.slice(0, 24), key);
    if (!plain) throw Error();
    return validate(JSON.parse(new TextDecoder().decode(plain)));
  } catch {
    throw Error("Snapshot unavailable or damaged. Check the code.");
  }
}
