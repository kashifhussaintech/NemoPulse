import Storage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import { Ledger } from "../types";
import { open, seal } from "../db/cipher";
const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, "");
const cloud = base?.startsWith("https://");
const hex = (b: Uint8Array) =>
  Array.from(b, (n) => n.toString(16).padStart(2, "0")).join("");
const local = "np.snapshot.";
async function request(id: string, payload?: string) {
  const ctrl = new AbortController(),
    timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    if (!cloud) throw Error();
    const response = await fetch(base + "/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, payload }),
      signal: ctrl.signal,
    });
    if (!response.ok) throw Error();
    const body = await response.json();
    if (payload ? body.saved !== true : typeof body.payload !== "string")
      throw Error();
    return body.payload as string;
  } catch {
    throw Error("Cloud unavailable or snapshot missing.");
  } finally {
    clearTimeout(timer);
  }
}
export async function backup(l: Ledger, upload: boolean) {
  try {
    const key = await Crypto.getRandomBytesAsync(32),
      code = hex(key);
    const id = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      code,
    );
    const payload = seal(l, key, await Crypto.getRandomBytesAsync(24));
    await Storage.setItem(local + id, payload);
    if (upload && cloud) {
      try {
        await request(id, payload);
        return { code, message: "Saved on device and in cloud." };
      } catch {
        return {
          code,
          message: "Cloud unavailable. Saved on this device only.",
        };
      }
    }
    return {
      code,
      message: upload
        ? "No HTTPS server configured. Local snapshot only."
        : "Saved on this device only.",
    };
  } catch {
    throw Error("Unable to create an encrypted snapshot.");
  }
}
export async function restore(raw: string, download: boolean) {
  try {
    const code = raw.trim().toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(code)) throw Error();
    const id = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      code,
    );
    const payload =
      (await Storage.getItem(local + id)) ??
      (download ? await request(id) : null);
    if (!payload) throw Error();
    return open(
      payload,
      Uint8Array.from(code.match(/../g)!, (v) => parseInt(v, 16)),
    );
  } catch {
    throw Error(
      "Check the code, cloud setting and connection. Ledger unchanged.",
    );
  }
}
export async function purge() {
  try {
    const keys = (await Storage.getAllKeys()).filter((k) =>
      k.startsWith(local),
    );
    if (keys.length) await Storage.multiRemove(keys);
  } catch {
    throw Error("Unable to clear local snapshots.");
  }
}
