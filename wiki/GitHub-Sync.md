# GitHub Sync

PEN DOWN syncs through a **private GitHub repository that you own**. It is free, keeps a full history of every note, and works between several PCs and the Android app. Nothing goes to any other server.

## Set it up

### 1. Make a private repository
On GitHub, click **New repository**, give it a name (for example `notes`), choose **Private**, and create it. Leave it empty.

### 2. Connect the PC
In PEN DOWN open **Settings → GitHub sync** and connect the repository. Your vault is uploaded.

### 3. Make a token for the phone
1. Open [github.com/settings/personal-access-tokens/new](https://github.com/settings/personal-access-tokens/new) (Settings → Developer settings → Fine-grained tokens → Generate new token).
2. **Repository access:** *Only select repositories* → your notes repository.
3. **Permissions → Repository permissions → Contents:** *Read and write*.
4. Generate it and copy the token.

### 4. Connect the phone
In the Android app, type the repository (`yourname/notes`), paste the token and tap **Connect**. Your vault downloads. On Android the token is stored in the secure **Android Keystore**.

## How syncing works

- **Phone:** syncs when you open the app, a few seconds after you change something, when you leave the app, and when you tap the sync chip at the top.
- **PC:** syncs on its own schedule (**Settings → GitHub sync → Sync automatically**) and when it opens and closes.
- **Everything syncs:** notes, images, PDFs, canvases, icons and colours.
- **Conflicts:** if the same note changed on two devices before syncing, **both versions are kept** — yours keeps the name, the other is saved as `Note (from GitHub <date> <time>)`.
- **Deleting** a note on one device deletes it on the others after they have synced.
- **History:** GitHub keeps every version. Open your repository on github.com → the file → **History** to get an old version back.

## Good to know

- Keep the repository **private** — it contains your notes.
- A token can expire. If sync stops with an authentication error, make a new token and connect again. See [Troubleshooting](Troubleshooting#sync).
