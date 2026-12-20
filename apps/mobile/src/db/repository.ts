import Storage from "@react-native-async-storage/async-storage";
import * as Secure from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { fromByteArray, toByteArray } from "base64-js";
import { Ledger } from "../types";
import { open, seal } from "./cipher";
import { seed } from "./seed";
const id = "np.current.v1",
  keyId = "np.secret.v1";
async function key(create: boolean) {
  const existing = await Secure.getItemAsync(keyId);
  if (existing) return toByteArray(existing);
  if (!create) throw Error("Missing key");
  const k = await Crypto.getRandomBytesAsync(32);
  await Secure.setItemAsync(keyId, fromByteArray(k));
  return k;
}
export async function save(l: Ledger) {
  try {
    const payload = seal(
      l,
      await key(true),
      await Crypto.getRandomBytesAsync(24),
    );
    await Storage.setItem(id, payload);
  } catch {
    throw Error("Unable to save. Check the values and available storage.");
  }
}
export async function load() {
  try {
    const payload = await Storage.getItem(id);
    if (payload !== null) return open(payload, await key(false));
    const l = seed();
    await save(l);
    return l;
  } catch {
    throw Error("Your vault could not be opened. No records were overwritten.");
  }
}
