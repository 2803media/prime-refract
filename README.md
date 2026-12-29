# Prime for Refract

**[Lire en français](README.fr.md)**

Sends what you watch on Prime Video (primevideo.com) to [Refract](https://getrefract.app), from Brave or Chrome.

Unofficial tool for Prime Video, works with Refract. Not affiliated with Amazon or Refract.

- Resume position on pause, on closing the page or on switching episode.
- "Watched" at 90%. A position needs 1 minute of real playback, "watched" needs 2.
- Finishing the last minutes of a film later does not count it twice.
- If Refract or TMDB rejects your key, the popup says so. Sends are kept and leave once you change it.
- Send only: resume inside Prime Video is handled by Prime.
- Catch up on what you watched elsewhere, TV included, from your Prime watch history.
- Interface in English or French. Nothing to install besides the extension.

![The extension popup during playback](docs/popup.en.png)

## Install

1. Download the [latest release](https://github.com/2803media/prime-refract/releases/latest) (Source code, zip) and unzip it somewhere you will keep.
2. Open `brave://extensions` (or `chrome://extensions`), turn on developer mode, click "Load unpacked" and pick the folder.
3. The settings page opens: choose your language and enter your two keys, then reload Prime Video.

### Keys

- **Refract**: Settings, Connections, Personal keys, "Create a key". Turn on only: see your library and the status of each title, see what you watched and when, mark episodes and movies as watched, see your public profile.
- **TMDB**: free account on themoviedb.org, then Settings, API. It turns titles into identifiers.

## Catch up from the history

Click the icon, "Import history". At the bottom right of Prime's history page, prepare the import, tick what you really finished and send.
Nothing is ticked in advance: the history also lists episodes you barely started. Scroll down first to go further back.

## Update

The extension does not update itself. When a new version is out, its icon shows a dot and the popup gives a link.

1. Download "Source code (zip)" from the [latest release](https://github.com/2803media/prime-refract/releases/latest) and unzip it.
2. Copy the **content** of the new folder into your current one, replacing the files.
3. Open `brave://extensions` (or `chrome://extensions`) and click the reload arrow of the extension.
4. Reload the Prime Video page.

Keep the same folder: loading the new one as another extension gives you two copies and asks for your keys again.
If you installed with `git clone`, run `git pull`, then steps 3 and 4.

## Limits

- primevideo.com only, not the amazon.* video pages.
- The title can only be read while the player controls are shown. The extension makes them appear briefly when needed.
- A show whose episode cannot be understood is not sent.
- Prime Video can change its pages at any time.

## Privacy

Keys are kept in the extension storage of your browser (not encrypted by the system keychain). The extension only talks to TMDB, Refract and, once a day, GitHub to look for a new version. No analytics.

## Development

`node --test`

This product uses the TMDB API but is not endorsed or certified by TMDB. Not affiliated with Amazon or Refract.
