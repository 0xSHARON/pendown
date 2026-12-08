# Contributing to PEN DOWN

Thanks for wanting to help! PEN DOWN is made by [0xSHARON](https://github.com/0xSHARON) and is open to everyone.

## Ways to help
- ⭐ **Star the repo** and share it — the easiest help of all.
- 🐞 **Report bugs** with the [bug report form](https://github.com/0xSHARON/pendown/issues/new?template=bug_report.yml).
- 💡 **Suggest features** with the [feature request form](https://github.com/0xSHARON/pendown/issues/new?template=feature_request.yml).
- 🎨 **Add a theme** — themes live in `renderer/themes.js` (colours for light and dark, ink, fonts and a little CSS).
- 🧑‍💻 **Send a pull request** for an issue labelled `good first issue` or `help wanted`.

## Set up
```bash
git clone https://github.com/0xSHARON/pendown.git
cd pendown
npm install
npm start
```
The UI is plain JavaScript with no build step: edit a file in `renderer/` and press **Ctrl+R** in the app to reload.

### Where things are
| Area | File |
|---|---|
| Vault files, Git sync, settings, IPC | `main.js`, `preload.js` |
| State, feature list, helpers | `renderer/core.js` |
| Sidebar, note list, editor | `renderer/ui.js` |
| Dashboard, calendar, tasks, settings pages | `renderer/views.js` |
| Commands and keyboard shortcuts | `renderer/actions.js` |
| File tree, mini calendar, canvas | `renderer/tree.js`, `renderer/minical.js`, `renderer/canvas.js` |
| Themes and motion effects | `renderer/themes.js`, `renderer/bits.js` |
| In-app docs (F1) | `renderer/docs.js` |
| Phone app (storage, GitHub sync, phone layout, PDF reader) | `mobile/android-src/` |

New features go in the `FEATURES` list in `renderer/core.js` so people can switch them off, and get a section in `renderer/docs.js`.

## Tests
Tests run the real app headless:
```bash
npm test                                   # core
npx electron --no-sandbox test/tree.js     # one area
```
On Linux without a screen, prefix with `xvfb-run -a`. The phone app has `mobile/test/full.js`, which runs it at phone size against a fake GitHub API.

## Android builds
```bash
cd mobile && npm install && node build-www.js && npx cap sync android
cd android && ./gradlew assembleDebug
```
For a release build, make your own keystore (`keytool -genkeypair -keystore my.keystore -alias pendown …`) and create `mobile/keystore.properties`:
```
storeFile=../../my.keystore
storePassword=…
keyAlias=pendown
keyPassword=…
```
Never commit keystores or `keystore.properties` — they are in `.gitignore`.

## Pull requests
1. Fork, create a branch (`fix/tree-drag`, `feat/latex`).
2. Keep changes focused; match the existing style (2-space indent, single quotes, plain words in the UI).
3. Run the tests and try your change in light and dark mode.
4. Describe what changed and add a screenshot for anything visual.

By contributing you agree your work is released under the [MIT License](LICENSE).
