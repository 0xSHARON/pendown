# Installation

PEN DOWN is free. There is no account, no sign-up and no ads. Get the files from the [latest release](https://github.com/0xSHARON/pendown/releases/latest).

## Windows 10 / 11 (64-bit)

1. Download **`PEN-DOWN-<version>-Windows-Portable.exe`** (about 95 MB).
2. Put it in any folder you like — for example `Documents\PEN DOWN` or a USB stick.
3. Double-click it. Nothing is installed.

Your notes are saved in a **`PEN DOWN Vault`** folder next to the .exe. To use another folder (for example an existing Obsidian vault), open **Settings → General → Vault folder → Change…**.

### “Windows protected your PC”

Windows shows this for new apps that are not code-signed yet. Click **More info → Run anyway**. The full source code is public in this repository.

### Updating

Download the new .exe and put it in the same folder as the old one (you can delete the old one). Your vault folder is not touched.

## Android 6.0 or newer

1. On your phone, download **`PEN-DOWN-<version>-Android.apk`** (about 6 MB).
2. Open it. Android asks to allow installing apps from that source (Chrome, Files or Drive) — allow it once.
3. Tap **Install**, then open PEN DOWN.

**With a cable:** enable USB debugging and run `adb install -r PEN-DOWN-<version>-Android.apk`.

**Updating:** install the new APK over the old one. Your notes and GitHub connection are kept.

Next: connect the phone to your PC with [GitHub Sync](GitHub-Sync).

## macOS and Linux

There are no ready downloads yet, but PEN DOWN runs from source — see [Building from Source](Building-from-Source).
