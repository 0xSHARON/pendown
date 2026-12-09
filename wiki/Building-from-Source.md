# Building from Source

## Desktop (Windows, macOS, Linux)

Needs [Node.js](https://nodejs.org) 20+ and Git.

```bash
git clone https://github.com/0xSHARON/pendown.git
cd pendown
npm install
npm start               # run in development
npm run package:win     # Windows build in dist/PEN DOWN-win32-x64
```

## Android

Needs Node.js 20+, JDK 21 and the Android SDK (platform 35).

```bash
cd mobile
npm install
node build-www.js        # builds the phone app from renderer/ + mobile/android-src/
npx cap sync android
cd android && ./gradlew assembleDebug   # app/build/outputs/apk/debug
```

For a signed release build, create your own keystore and a `mobile/keystore.properties` (see [CONTRIBUTING.md](https://github.com/0xSHARON/pendown/blob/main/CONTRIBUTING.md)). Keystores are never committed.

## Website

The website in `docs/` is built from the app’s own docs:

```bash
node scripts/build-site.js
```

## Project structure

```
main.js, preload.js     Electron main process: vault files, Git sync, settings
renderer/               The app UI (plain JavaScript, no framework)
mobile/                 Android app (Capacitor): runs the same renderer/ with android-src/
test/                   Headless Electron tests
docs/                   Website (GitHub Pages)
wiki/                   These wiki pages
scripts/                Build scripts
```
