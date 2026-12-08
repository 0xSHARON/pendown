# Security policy

## Supported versions
The latest release of PEN DOWN (desktop and Android) receives security fixes.

## Reporting a vulnerability
Please **do not** open a public issue. Use GitHub's [private vulnerability reporting](https://github.com/0xSHARON/pendown/security/advisories/new) instead. Include what you found, how to reproduce it and what an attacker could do. You will get a reply as soon as possible.

## How PEN DOWN handles your data
- Notes are plain files in your vault folder; nothing is uploaded unless you turn on **GitHub sync** (to your own repository) or **Ask your notes** with your own API key (only the question and the matching excerpts are sent).
- The optional API key is stored encrypted with Windows DPAPI.
- On Android, the GitHub token stays in the app's private storage and is sent only to `api.github.com`. Give it access to your vault repository only.
- Code blocks run in an isolated worker with no access to your files, and web pages open in a locked-down view.
