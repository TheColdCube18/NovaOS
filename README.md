# Nova OS

![Nova OS Desktop](Screenshots/Desktop1.png)
![Nova OS Explorer](Screenshots/File-Explorer.png)
![Nova OS Settings](Screenshots/Settings.png)

**Nova OS** is a customizable desktop environment that runs inside your web browser. It turns a browser tab into a familiar desktop-style workspace, with movable app windows, desktop tools, settings, and support for custom HTML apps.

This repository contains **Nova OS Beta 0.1**, an early release intended for testing, feedback, and continued development.

## Development & Credits

**Nova OS is a vibe-coded project, with the help of ChatGPT, Claude, and Z.AI.**

AI tools were used extensively to help write, debug, optimize, and develop the code. The ideas, feature direction, design decisions, testing, and feedback come from the project creator.

Please keep this in mind when reviewing the source code or contributing. Some parts may be AI-generated or AI-assisted.

## What Nova OS is

Nova OS is not a separate operating system that replaces Windows, macOS, or Linux. It is a browser-based environment built with web technologies. You open it in a browser tab and interact with it through a desktop-style interface.

The project aims to provide:

- A desktop-style workspace inside the browser.
- App windows that can be opened, moved, resized, minimized, maximized, and closed.
- A customizable interface and desktop experience.
- Built-in tools and support for custom HTML applications.
- APIs that let custom apps interact with Nova OS features.
- A New Tab extension build for Chromium-based browsers.

## Beta 0.1

Nova OS Beta 0.1 is an early build. Features and APIs may change as the project develops. Bugs, incomplete behavior, and compatibility issues are possible.

If you find a problem, include:
1. The browser and version you are using.
2. What you were doing when the issue happened.
3. What you expected to happen.
4. What actually happened.
5. Any error shown in the browser console, if available.

## Running Nova OS as a New Tab extension

The extension uses the Chromium Manifest V3 `chrome_url_overrides` feature to open Nova OS when a new tab is created.

1. Download or clone the repository.
2. Extract the project files if they are in a ZIP archive.
3. Open your browser's extensions page:
   - Microsoft Edge: `edge://extensions/`
   - Google Chrome: `chrome://extensions/`
4. Turn on **Developer mode**.
5. Choose **Load unpacked**.
6. Select the folder containing `manifest.json`.
7. Open a new tab to launch Nova OS.

Keep the folder structure intact. The `index.html`, `manifest.json`, and `js` folder need to stay together.

## Custom app API cheat sheet

Nova OS exposes the following APIs to custom HTML apps. These APIs are available inside the custom app's own page.

> **Important:** Some operations depend on the app's permissions or the user's action. For example, file access may require the app to have the appropriate file-system permission. Handle rejected promises with `try`/`catch`.

### `NovaFS` - File system

Use `NovaFS` to work with files and folders through Nova OS.

| Method | What it does | Example |
|---|---|---|
| `readFile(path, as)` | Reads a file. The optional `as` argument selects the requested read format. | `await NovaFS.readFile("/Documents/notes.txt", "text")` |
| `writeFile(path, data, options)` | Writes data to a file. | `await NovaFS.writeFile("/Documents/notes.txt", "Hello!")` |
| `appendFile(path, data, options)` | Appends data to a file. | `await NovaFS.appendFile("/Documents/notes.txt", "\nAnother line")` |
| `mkdir(path, options)` | Creates a folder. | `await NovaFS.mkdir("/Documents/Projects")` |
| `readDir(path)` | Lists the contents of a folder. | `const items = await NovaFS.readDir("/Documents")` |
| `exists(path)` | Checks whether a path exists. | `const found = await NovaFS.exists("/Documents/notes.txt")` |
| `stat(path)` | Gets information about a file or folder. | `const info = await NovaFS.stat("/Documents/notes.txt")` |
| `remove(path, options)` | Removes a file or folder. | `await NovaFS.remove("/Documents/old.txt")` |
| `rename(from, to, options)` | Renames or moves a path. | `await NovaFS.rename("/Documents/old.txt", "/Documents/new.txt")` |
| `copy(from, to, options)` | Copies a path. | `await NovaFS.copy("/Documents/notes.txt", "/Documents/notes-copy.txt")` |
| `pickFile(options)` | Opens a file picker for one file. | `const file = await NovaFS.pickFile()` |
| `pickFiles(options)` | Opens a file picker that allows multiple files. | `const files = await NovaFS.pickFiles()` |
| `pickFolder(options)` | Opens a folder picker. | `const folder = await NovaFS.pickFolder()` |
| `pickSaveFile(options)` | Opens a save-file picker. | `const destination = await NovaFS.pickSaveFile()` |

The `options` and `as` arguments are optional where shown. Check the current implementation before depending on less common option fields.

### `NovaStorage` - App-private storage

Use `NovaStorage` for simple values and text saved in the custom app's private storage area. This is the legacy private-storage API; use `NovaFS` when you need the Nova OS file system.

| Method | What it does | Example |
|---|---|---|
| `save(name, value)` | Saves a value. | `await NovaStorage.save("settings", { theme: "dark" })` |
| `load(name)` | Loads a saved value. | `const settings = await NovaStorage.load("settings")` |
| `saveText(name, text)` | Saves text. | `await NovaStorage.saveText("notes", "Hello!")` |
| `loadText(name)` | Loads saved text. | `const notes = await NovaStorage.loadText("notes")` |
| `list()` | Lists saved entries. | `const entries = await NovaStorage.list()` |
| `remove(name)` | Removes a saved entry. | `await NovaStorage.remove("settings")` |

### `NovaWindow` - Window management

Use `NovaWindow` to interact with Nova OS windows.

| Method | What it does |
|---|---|
| `open(options)` | Opens a window using the supplied options. |
| `close(id)` | Closes a window. |
| `focus(id)` | Brings a window to the front. |
| `setTitle(title)` or `setTitle(id, title)` | Changes a window's title. |
| `resize(width, height)` or `resize(width, height, id)` | Changes a window's size. |
| `move(x, y)` or `move(x, y, id)` | Moves a window. |
| `maximize(id)` | Maximizes a window. |
| `minimize(id)` | Minimizes a window. |
| `list()` | Returns the available window list. |
| `current()` | Gets information about the current app window. |
| `send(id, data)` | Sends a message to another window. |
| `onMessage(callback)` | Registers a callback for messages sent to this app. Returns an unsubscribe function. |
| `onClosed(callback)` | Registers a callback for when a window closes. Returns an unsubscribe function. |

Example:

```js
// Get the current window information.
const currentWindow = await NovaWindow.current();

// Listen for messages sent to this app.
const stopListening = NovaWindow.onMessage((data, from) => {
  console.log("Message received:", data, "from:", from);
});

// Later, stop listening.
stopListening();
```

### `NovaApp` - App appearance

| Method | What it does | Example |
|---|---|---|
| `setIcon(source)` | Sets the custom app's icon. | `await NovaApp.setIcon("icon.png")` |
| `resetIcon()` | Resets the app icon to its default. | `await NovaApp.resetIcon()` |

### `NovaNotify` - Notifications

| Method | What it does | Example |
|---|---|---|
| `show(options)` | Displays a notification using an options object. | `await NovaNotify.show({ title: "Saved", message: "Your file was saved." })` |
| `info(title, message, options)` | Displays an informational notification. | `await NovaNotify.info("Nova OS", "Welcome!")` |

### `NovaTray` - System tray

Use `NovaTray` to add and manage an app's system-tray item.

| Method | What it does | Example |
|---|---|---|
| `add(options)` | Adds a tray item. | `const trayId = await NovaTray.add({ title: "My App" })` |
| `update(id, options)` | Updates an existing tray item. | `await NovaTray.update(trayId, { title: "Updated" })` |
| `remove(id)` | Removes a tray item. | `await NovaTray.remove(trayId)` |

## Example: using the APIs together

```html
<button id="save">Save a note</button>

<script>
  document.querySelector("#save").addEventListener("click", async () => {
    try {
      await NovaFS.writeFile("/Documents/hello.txt", "Hello from my Nova OS app!");

      await NovaNotify.info(
        "Note saved",
        "Your note was saved to Documents."
      );
    } catch (error) {
      console.error(error);
      await NovaNotify.info("Save failed", error.message);
    }
  });
</script>
```

## API quick reference

```text
NovaFS
  readFile(path, as)
  writeFile(path, data, options)
  appendFile(path, data, options)
  mkdir(path, options)
  readDir(path)
  exists(path)
  stat(path)
  remove(path, options)
  rename(from, to, options)
  copy(from, to, options)
  pickFile(options)
  pickFiles(options)
  pickFolder(options)
  pickSaveFile(options)

NovaStorage
  save(name, value)
  load(name)
  saveText(name, text)
  loadText(name)
  list()
  remove(name)

NovaWindow
  open(options)
  close(id)
  focus(id)
  setTitle(title) / setTitle(id, title)
  resize(width, height) / resize(width, height, id)
  move(x, y) / move(x, y, id)
  maximize(id)
  minimize(id)
  list()
  current()
  send(id, data)
  onMessage(callback)
  onClosed(callback)

NovaApp
  setIcon(source)
  resetIcon()

NovaNotify
  show(options)
  info(title, message, options)

NovaTray
  add(options)
  update(id, options)
  remove(id)
```

## Project status

Nova OS is an evolving project. This README describes the Beta 0.1 build and its currently exposed custom-app APIs. If an API changes in a later release, update this document to match the shipped code.

---

**Nova OS Beta 0.1**  
*A desktop experience, inside a tab.*
