# Troubleshooting

Can’t find your problem here? [Open an issue](https://github.com/0xSHARON/pendown/issues/new/choose) and include the version from **About** (it shows the version and Windows/Android).

## Windows

**“Windows protected your PC” when opening the .exe**
PEN DOWN is not code-signed yet. Click **More info → Run anyway**.

**Where are my notes?**
In your vault folder — by default the `PEN DOWN Vault` folder next to the .exe. **Settings → General → Vault folder → Open** shows it in Explorer.

**I moved the .exe and my notes are gone**
They are still in the `PEN DOWN Vault` folder next to the *old* place. Move that folder next to the .exe, or point **Settings → Vault folder** at it.

**The app is slow or the animations are too much**
Turn off motion and backgrounds on the **Themes** page, or turn off features you don’t use in **Settings → Features**.

## Android

**“App not installed” when updating**
The new APK must be signed with the same key as the old one. If you had a test build from somewhere else, **sync first**, uninstall the old app, then install the new one and connect GitHub again — your notes come back from GitHub.

**Android blocks the install**
Allow installing apps from the app you opened the APK with (Chrome, Files or Drive): Android asks once — tap **Settings → Allow from this source**.

**No focus-timer notification**
Allow notifications for PEN DOWN in Android settings → Apps → PEN DOWN → Notifications.

## Sync

**“Bad credentials” / 401**
The token is wrong or has expired. Make a new fine-grained token (see [GitHub Sync](GitHub-Sync#3-make-a-token-for-the-phone)) and connect again.

**“Not found” / 404**
Check the repository name (`yourname/notes`) and that the token has access to **that** repository with **Contents: Read and write**.

**A note appears twice with “(from GitHub …)” in the name**
That is a conflict copy: the note changed on two devices before they synced. Keep the version you want and delete the other — nothing was lost.

**Changes from the PC don’t show on the phone**
Make sure the PC has synced (status bar), then tap the sync chip at the top of the phone app.

## Reset

- **Settings** live in your Windows user profile; icons, colours and the scratchpad live in the hidden `.jotter` folder inside your vault.
- Your notes are plain `.md` files — you can always open them in any editor, even if the app won’t start.
