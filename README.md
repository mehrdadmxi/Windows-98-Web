# Windows 98 Web Edition

A faithful, interactive, browser-based Windows 98 operating system simulator built with React, TypeScript, Vite, Tailwind CSS, Zustand, HTML5 Canvas, Web Audio API, and IndexedDB.

## Included Features

- **Classic Desktop & Taskbar**: Draggable & multi-selectable icons, rename, arrange, refresh, wallpapers (classic teal, Meadow Bliss, Clouds, Deep Space, retro tiled patterns), Quick Launch toolbar, system tray with volume slider and live clock.
- **Start Menu & Window Manager**: Cascading submenus, drag by title bar, 8-direction resize, minimize/maximize/restore, double-click title bar maximize, Alt+Tab switcher, Escape closes menus, touch drag support.
- **Persistent Virtual Filesystem (IndexedDB)**: Full `C:\` tree with Recycle Bin (restore & empty), copy/cut/paste, rename, create folders/files, and properties.
- **Built-in Applications**:
  - My Computer, Windows Explorer & Recycle Bin
  - Notepad & WordPad
  - Paint (12 tools, 28-color palette, flood fill, undo/redo, PNG download & VFS save)
  - Calculator & Character Map
  - MS-DOS Prompt (safe commands over virtual filesystem)
  - Internet Explorer (simulated retro web sites, favorites, history, search)
  - Outlook Express (local offline mailbox simulator)
  - Media Player (visualizer, demo synth tracks, local audio upload)
  - Sound Recorder & Volume Control
  - Control Panel (Display, Wallpaper, Screen Saver, Color Schemes, Sounds, Taskbar, Date/Time, Mouse, Keyboard, Regional, Internet, Printers, System)
  - Network Neighborhood, My Briefcase & Windows Help
- **Classic Playable Games**:
  - Minesweeper (Beginner, Intermediate, Expert, Custom)
  - Solitaire (Klondike with Undo and Draw 1/3)
  - FreeCell
  - Hearts (4-player vs AI with passing & scoring)
  - 3D Pinball (Canvas physics, flippers, bumpers, plunger, high score)

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm install
npm run build
```

The production build outputs static assets to `dist/`.

## Cloudflare Pages Deployment

1. Push this repository to GitHub or GitLab.
2. In the Cloudflare Dashboard, go to **Workers & Pages → Create → Pages → Connect to Git**.
3. Configure the build settings:
   - **Framework preset**: Vite
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Deploy. The included `public/_redirects` file handles SPA routing automatically.
