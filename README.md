# AwitWall

Your desktop wallpaper sings along. Play a song on Spotify and its lyrics appear behind your desktop icons as moving typography, word by word and in time with the music. Pause or close Spotify and your normal wallpaper comes back.

*Awit* means "song" in Filipino.

![The five AwitWall styles](docs/preview.gif)

**[Try it in the browser](https://franks1-byte.github.io/awitwall/)** | **[Download for Windows](https://github.com/franks1-byte/awitwall/releases/latest)**

## Install

1. Download `AwitWall.exe` from the [latest release](https://github.com/franks1-byte/awitwall/releases/latest).
2. Open it. If Windows shows "Windows protected your PC", choose **More info**, then **Run anyway**. The app is new and not code-signed, so Windows does not recognise it yet.
3. Choose **Show a preview on my desktop** to see it straight away, or play a song on the Spotify desktop app.

You can close the AwitWall window; the wallpaper keeps running. It starts with Windows and waits in the system tray. Open the app again, or click its tray icon, to bring the window back. There is no Spotify login, API key or account to set up.

Requires 64-bit Windows 10 (version 1809 or later) or Windows 11, and an internet connection for lyrics.

## Styles

| | |
|---|---|
| ![Sticker](docs/sticker.jpg) | **Sticker**: chunky 3D letters over a sunset with a jeepney, a parol and flowers. When the song has a cover, the album art joins the stickers. |
| ![Paper](docs/paper.jpg) | **Paper**: the line is typed out, the key word is circled by hand, and words such as *rain*, *heart* or *ocean* bring a small picture. |
| ![Tower](docs/tower.jpg) | **Tower**: every word is set on the corner of a tower that keeps growing, with a camera that follows. |
| ![Deep](docs/deep.jpg) | **Deep**: one word at a time, while the words already sung sink into the distance. |
| ![Signboard](docs/signboard.jpg) | **Signboard**: each phrase becomes its own small poster, with letters that swell, scatter or fall. |

With **Auto**, the style changes during the song, and two monitors never show the same style at once. Colours are taken from the album cover.

## Tray menu

Right-click the AwitWall icon in the system tray to:

- choose a style for each monitor
- shift the lyrics earlier or later
- turn album cover colours on or off
- limit the animation to 30 frames per second
- follow browsers and other music players too
- hide the wallpaper, or stop it from starting with Windows

## How it works

```
Spotify -> Windows media controls -> AwitWall.exe -> lyrics from LRCLIB
                                          |
                                          v
                      one web view per monitor, behind the desktop icons
```

- **Song and position** come from the media controls built into Windows, the same source as the volume pop-up.
- **Lyrics** come from [LRCLIB](https://lrclib.net), a free and open library of timed lyrics. Each song is fetched once and then kept on your computer.
- **Word timing**: the library times each line. AwitWall spreads the words across the line by length and vowels, and uses exact word times when the file has them.
- **Drawing** is plain JavaScript with Canvas 2D and WebGL, with no libraries. Every frame depends only on the song position, so seeking always lands on the right picture.
- **Resting**: the animation stops when nothing plays, when the screen is locked, and while a full-screen game or video covers the monitor.

| Folder | Contents |
|---|---|
| `app/` | Windows app in C# (.NET 10, WinForms, WebView2) |
| `wallpaper/` | The renderer, its fonts and the browser demo |
| `.github/workflows/` | Builds and tests the exe on Windows, publishes the release and the demo |

## Build it yourself

Install the [.NET 10 SDK](https://dotnet.microsoft.com/download), then:

```
dotnet run --project app
```

To work on the styles only, serve the `wallpaper` folder with any static server and open it in a browser. A new style is one file in `wallpaper/js/styles/` with `palette`, `background` and `draw`.

## Good to know

- Songs without timed lyrics show the title and artist instead.
- If the lyrics run early or late, use **Lyric timing** in the tray menu.
- The song title, artist, album and length are sent to LRCLIB to find the lyrics. Nothing else leaves your computer.
- AwitWall is a personal project and is not affiliated with Spotify. Lyrics belong to their owners and are not stored in this repository.
- The fonts are Bowlby One, Petit Formal Script, Bodoni Moda, Archivo and Abril Fatface, all under the SIL Open Font License (see `wallpaper/fonts/licenses`).
