# Liquid Glass Side Menu for SillyTavern

A SillyTavern extension that turns the top menu bar into a **liquid glass side menu**.

- **Computer:** a frosted glass rail on the left. Click `>` to show the labels.
- **Phone (iPhone):** one glass button at the top-left. Tap it and the menu slides in.
- **Magnify:** icons zoom in under the pointer (like the macOS Dock), with a small floating label.
  On a phone, hold a finger on the icons and slide up or down. Let go to open.
- **Liquid capsule:** the selected item sits in a glossy glass capsule. When you pick another item,
  the capsule stretches over both items, then springs back around the new one.

| Magnify | Liquid capsule | iPhone |
|---|---|---|
| ![Magnify](images/magnify.png) | ![Liquid capsule](images/capsule.png) | ![iPhone](images/iphone.png) |

Light and dark pages (the icons switch color by themselves):

![Light and dark](images/light-dark-phone.png)

## Install

1. In SillyTavern, open **Extensions** (the cubes icon).
2. Click **Install extension**.
3. Paste this address and click **Install**:
   ```
   https://github.com/hey-Nuyoah/st-side-menu
   ```
4. Reload the page.

To update later: **Extensions → Manage extensions → update** (the arrow icon next to this extension).

## Change the look

- `style.css`, at the top: glass color (`--sm-glass`), accent color (`--sm-accent`),
  width when open (`--sm-big`), animation speed (`--sm-speed`).
- `index.js`, at the top: menu labels (`ITEMS`), zoom size (`MAGNIFY`), capsule bounce (`SPRING`).

## Notes

- Tested with SillyTavern 1.19.1 in Chrome (computer) and in Chrome emulating an iPhone 14.
  It has not been tested in real Safari on a real iPhone yet.
- SillyTavern's "No Blur Effect" setting turns off blur everywhere. This menu keeps its own blur,
  so the glass still looks like glass.
- If your system's "Reduce motion" setting is on, the zoom and bounce animations are turned off.
