# Fingroon watch together - browser extension

Fingroon rooms can only play YouTube inside the page. This extension puts any
other site (a page with a normal video player on it) into the same room: play,
pause and seek on one side land on the other within about a second.

It is a plain Chrome extension (manifest v3, no build step, no store). Load it
from this folder on a computer, or import the zip on an Android browser that
takes extensions (Lemur Browser, Mises Browser).

## How it works

- The popup joins a Fingroon **watch room** with its code (or makes one).
- The content script finds the playing video on the page, including players
  that build the video after the page loads and players driven by hls.js
  (their source is a `blob:` MediaSource).
- Play / pause / seek go to `POST /api/watch/sync` on the room server, and the
  room's state comes back over `GET /api/events` (server-sent events), the same
  protocol the web room uses. The server keeps the truth: playing or not, and
  the second it was at.
- A move that came from the room is not sent back, so nothing ping-pongs.

## Install on a computer (Chrome, Edge, Brave)

1. Unzip `fingroon-extension.zip` somewhere you will keep it (a folder called
   `extension`).
2. Open `chrome://extensions` in the address bar.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the unzipped `extension` folder.
5. Click the puzzle-piece icon and pin **Fingroon watch together** to the toolbar.

## Install on an Android phone (Lemur Browser or Mises Browser)

Chrome on Android cannot take extensions. Lemur and Mises can.

1. Save `fingroon-extension.zip` on the phone (Downloads is fine). Do not unzip it.
2. Open Lemur Browser.
3. Tap the icon with four squares at the bottom of the screen.
4. Tap **Extensions**.
5. Turn on **Developer mode** (top right).
6. Tap **Load *.zip / *.crx / *.user.js file**.
7. Pick `fingroon-extension.zip`. It now appears in the extensions list.
8. Mises Browser is the same idea: its **Extensions** page, developer mode, then
   load the zip from file.

## Using it

1. One of you opens Fingroon, starts **Watch together**, and reads the room code
   to the other. (Or click **Make a room** in the extension popup.)
2. Both open the extension, type the room code, your name and your birth date
   (the room asks for it once), then **Connect**.
3. Both open the same page with the video and press play once on each side.
4. From then on a pause, a play or a drag of the bar on either side lands on the
   other. A small line at the bottom left of the page says whether the page is
   in step with the room.

Notes:

- Both sides need the extension. The room's own YouTube player is not used.
- If the browser blocks the first automatic play, press play once on the video;
  the extension takes over from there.
- The extension talks only to `https://fingroon.onrender.com`.
