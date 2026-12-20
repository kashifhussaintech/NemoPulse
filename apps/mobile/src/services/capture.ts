import { requireOptionalNativeModule } from "expo";
import { PermissionsAndroid } from "react-native";
import * as Docs from "expo-document-picker";
import * as Picker from "expo-image-picker";
import { File, Paths } from "expo-file-system";
import { receipt, statement } from "../engine/voiceTextParser";
interface Native {
  prepare(): Promise<boolean>;
  listen(): Promise<string>;
  pdf(uri: string): Promise<string>;
  ocr(uri: string): Promise<string>;
}
function moduleForCapture() {
  const mod = requireOptionalNativeModule<Native>("NemoCapture");
  if (!mod)
    throw Error(
      "For offline recognition use the standalone APK. You can also type or paste text.",
    );
  return mod;
}
export async function listen(status: (s: string) => void) {
  const mod = moduleForCapture();
  if (
    (await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    )) !== "granted"
  )
    throw Error(
      "Allow microphone access in Android settings, or type your note.",
    );
  try {
    status("Preparing offline speech…");
    await mod.prepare();
    status("Listening for 7 seconds…");
    const s = await mod.listen();
    if (!s) throw Error();
    return s;
  } catch {
    throw Error(
      "Could not understand that. Try a short phrase or type the amount.",
    );
  }
}
export async function scan(mode: "Camera" | "Image" | "PDF") {
  const mod = moduleForCapture();
  let uri = "";
  try {
    if (mode === "PDF") {
      const res = await Docs.getDocumentAsync({
        type: "application/pdf",
        copyToCacheDirectory: true,
      });
      if (res.canceled) return [];
      uri = res.assets[0].uri;
      const rows = statement(await mod.pdf(uri));
      if (!rows.length || rows.length > 200) throw Error();
      return rows;
    }
    if (
      mode === "Camera" &&
      !(await Picker.requestCameraPermissionsAsync()).granted
    )
      throw Error("Camera denied");
    const pick =
      mode === "Camera"
        ? Picker.launchCameraAsync
        : Picker.launchImageLibraryAsync;
    const res = await pick({ mediaTypes: ["images"], quality: 0.85 });
    if (res.canceled) return [];
    uri = res.assets[0].uri;
    const rows = receipt(await mod.ocr(uri));
    if (!rows.length) throw Error();
    return rows;
  } catch (e) {
    if (e instanceof Error && e.message === "Camera denied")
      throw Error(
        "Allow camera access in Settings or select an existing image.",
      );
    throw Error(
      mode === "PDF"
        ? "Use an unlocked text PDF under 8 MB, up to 25 pages and 200 supported rows. Or paste rows."
        : "No total found. Choose a clear image under 15 MB or enter it manually.",
    );
  } finally {
    try {
      if (uri && uri.startsWith(Paths.cache.uri)) new File(uri).delete();
    } catch {
      /* OS-managed cache */
    }
  }
}
