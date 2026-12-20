# Android preview 1.1.1

Install the separately supplied NemoPulse-1.1.1.apk on ARM64 or x86-64 Android 7.0 or newer. The package com.nemopulse.finance uses version code 3 and target SDK 36. The file is signed with the same local preview certificate as version 1.1. Version 1.0 has a different signature, so an in-place update will fail. Preserve any real entries outside the app before uninstalling. A device-only backup cannot survive uninstall. Use one consistent private key for future releases. No signing credentials are included.

| Check | Result |
| --- | --- |
| APK SHA-256 | c77505cddd32bb4a7bb82c91d04067db43a629f9d47b10c1f55a7d746c9c8b3f |
| Size | 152,462,046 bytes |
| Local build | Expo prebuild, Gradle 9.0, JDK 17, Android SDK 36, release lint and assembleRelease passed |
| Package | Android v2 and v3 signature checks, 16 KB zip alignment, CRC and offline asset checks passed |
| TypeScript | npx tsc --noEmit exited 0 |
| Expo Doctor | 20 of 20 checks passed |
| Android export | npx expo export --platform android passed |
| React controls | Six tests passed with simulated native services |
| Financial engine | Ten tests passed |
| API | Six tests passed with SQLite |

## Emulator test

The test used a 540 × 1080 Android 11 x86-64 software emulator in airplane mode. ADB reported no active default network. The initial 1.1 installation cold-launched and showed the seeded ₹21,100 balance. Android System UI displayed a timeout dialog during the first emulator session. Choosing Wait allowed the test to continue.

Home → Import → Choose PDF opened Android's document picker. I selected the sample from Downloads with the keyboard after taps on the emulator's picker did not open it. The review showed four transactions, skipped one duplicate ₹30 Tea stall payment, and offered to save three. Importing them increased the ledger from 18 to 21 entries and left the balance unchanged.

Version 1.1.1 adds vertical space and accounts for the system inset beneath the tab bar. Installing this signed package as an update succeeded. The app opened offline with all five labels visible. The imported amounts survived the update. The dashboard showed ₹48,080 in, ₹23,108 out and ₹24,972 net.
Ledger still listed 21 entries. Plan showed a ₹1,400 shortfall for the ₹3,500 purchase on the 30-day projection and suggested waiting 12 days.


## Scope

No physical Android handset was connected. Microphone input, live receipt OCR, real notification delivery, remote sync and PostgreSQL still require device or deployment testing. Native dependencies emit deprecation and manifest merger warnings. The app uses local rules and needs no generative model tokens. Network backup is disabled until an HTTPS endpoint is configured.

For a local rebuild, use npm ci in apps/mobile, then npx expo prebuild --platform android --no-install. From the generated android directory run ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64 and sign with a key you control. The README includes EAS instructions.
