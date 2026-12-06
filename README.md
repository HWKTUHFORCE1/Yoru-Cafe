# Yoru Café

A cozy pixel-art café simulator built with Phaser 3, Vite, and Electron. The café, rural town, Big City and bamboo forest are played in first person, drawn by a small WebGL2 renderer (`src/view3d/`) that has no extra dependencies. Phaser still runs the game logic, menus and HUD.

## First-person 3D

| Action | Keyboard and mouse |
| --- | --- |
| Move | WASD or up/down arrows |
| Look | Mouse (click the game first) or left/right arrows |
| Interact | Look at something nearby, then E, Space, Enter or left click |
| Drop / back | Q or Backspace |
| Hotbar | 1–5 |
| Switch 2D / 3D | V (also on the title screen and in the pause menu; the choice is saved) |
| Release mouse / pause | Esc releases the mouse; P, or Esc again, pauses |
| Chat (in a room) | T |
| Graphics | G cycles Anime (default), Smooth, High, Battery saver and Retro pixel (also in Pause > Graphics) |
| Frame rate limit | F switches between 60 and 30 FPS |
| FPS counter | H shows or hides it |
| Mouse speed | `[` and `]` |

Controller and touch controls are listed under [Controls](#controls).

## 2D and 3D

Press **V** to switch. 3D is first person. 2D is the original top-down view. In 3D, buildings have real depth (side walls, back doors, roofs, recessed doorways) and are solid all the way back; the 2D map keeps its original collision.

## Anime look

The default **Anime** preset uses two-tone shading with blue-violet shadows, a bright rim light and dark outlines on silhouettes, a painted night sky (big moon, star sparkles, layered clouds) and flat-banded water with foam and glints. If it runs slowly on your laptop, press G for Smooth or Battery saver.

## Co-op

- Everyone in a room shares one café: money, stock, boxes, pets and the season. Changes are sent as differences, so two players acting at once no longer overwrite each other. A visitor's own café is put away and restored when they leave.
- Customers are shared. One player in the café runs them and everyone else sees and serves the same ones. If that player leaves, someone else takes over.
- Leaving a room (Save and quit, Continue, closing the tab) removes you from it straight away. The server also drops silent connections after about 40 seconds, so no ghost rooms or players stay behind.

## Train and animations

Pick a train ticket at either station: the train pulls in, you board, and you ride in the carriage to the other station. Press E, click, controller A or touch SKIP to skip the ride. The ride also plays in 2D.

In 3D there are also sliding shop doors, swaying paper lanterns, beckoning cats, koi in the ponds (not in winter), a bamboo water rocker by the waterfall, ceiling fans and a clock pendulum in the café, and an airship over the Big City.

All areas use the 2D coordinates directly (2D x = world X, 2D y = world Z). Outdoor areas are generated from each scene's `mapDef()` by `view3d/outdoorModel.js`, so moving a building or tree there moves it in 3D too (the bamboo groves, waterfall and trail gate are positioned in `outdoorModel.js`). Moving a café station also needs the matching change in `view3d/cafeModel.js` and the `FOCUS` table in `view3d/View3D.js`. If WebGL2 is unavailable, the original 2D game is shown.

Menus, text and the HUD are flat overlays. The drink or pastry you are making and the item selected in a shop are shown as turning 3D models.

## Performance on integrated graphics (e.g. ASUS ZenBook UX330UAR, Intel HD 620)

- **Smooth** is the default preset. It moves the 3D resolution between 360p and 810p to try to hold the chosen frame rate; menus and text are not affected.
- The counter shows frames per second, milliseconds per frame and the current 3D height. Green means it is at the limit.
- If it cannot hold 60, press **F** for a 30 FPS limit, which also usually gives a sharper picture. Battery saver (**G**) is the lightest option besides Retro pixel.
- A red **SOFTWARE RENDERING** line means the graphics chip is not being used. On Arch, check that `mesa` is installed and that `chrome://gpu` (in a Chromium browser) reports hardware-accelerated WebGL2.
- Frame rates have not yet been measured on this hardware.

## Local development

```bash
npm install
npm run dev
```

This starts both the Vite game (`http://localhost:5173`) and a local Node.js WebSocket server (`ws://localhost:8787`). By default the game connects to `wss://yoru-cafe-multiplayer.onrender.com`; to use the local server, put `VITE_YORU_SERVER=ws://localhost:8787` in a `.env` file. Open two browser windows to test rooms together. Press `Ctrl+C` to stop both processes.

Useful commands:

- `npm run dev` — start the game and local WebSocket server together.
- `npm run server` — start only the WebSocket server.
- `npm run build` — build the static game into `dist/` for Vercel.
- `npm run preview` — preview the production build locally.

**Important:** `npm run build` intentionally does not start the multiplayer server. Vercel build jobs are temporary and cannot host a persistent WebSocket process. Render runs the WebSocket server as a separate long-lived service.

## Deploy online: Vercel + Render

### 1. Deploy the multiplayer server to Render

This repository includes `render.yaml` for a Render Blueprint deployment.

1. Push this project to a GitHub repository.
2. In Render, choose **New → Blueprint** and connect the repository.
3. Render reads `render.yaml` and creates the `yoru-cafe-multiplayer` web service.
4. Wait for it to deploy, then copy its public hostname, for example `yoru-cafe-multiplayer.onrender.com`.
5. Check `https://YOUR-RENDER-HOST/health`. It should return JSON with `ok: true`.

The server accepts WebSocket connections at the service root (`wss://YOUR-RENDER-HOST/`). The same service also exposes `/health` for health checks.

### 2. Deploy the game to Vercel

1. In Vercel, import the same GitHub repository.
2. Vercel detects the included `vercel.json`; the build command is `npm run build` and the output directory is `dist`.
3. In the Vercel project settings, add this environment variable for **Production** (and Preview too, if desired):

   `VITE_YORU_SERVER` = `wss://YOUR-RENDER-HOST/`

   Replace `YOUR-RENDER-HOST` with the Render hostname. Use `wss://`, not `ws://`, for the public HTTPS website.
4. Redeploy Vercel after adding the variable. Vite embeds this value during the build.

### Free-tier notes

Render's free web service can sleep after inactivity, so the first player after a quiet period may wait for the service to wake. Rooms are held in server memory: they are temporary and can be lost when Render restarts or redeploys the service. This setup is suitable for trying online co-op, not permanent accounts or always-on official rooms.

## Controls

Pause > **Controls** sets the input mode (Auto, Keyboard + mouse, Controller or Touch), right stick speed, inverted look, mouse and touch look speed, and touch button size. Auto follows whatever you used last. The input mode is also on the title screen.

### Controller

| Action | Button |
| --- | --- |
| Move | Left stick or D-pad |
| Look | Right stick |
| Interact / confirm | A |
| Drop / back | B |
| Previous / next hotbar slot | LB / RB |
| Chat (in a room) | X |
| Pause | Start |

Text boxes open an on-screen keyboard: A types, X deletes, B cancels, Start confirms.

If a controller misbehaves, open Pause > Controls. It shows the controller's name, layout, stick values and raw axes as you move them.

### Touch

- Left stick moves; drag anywhere else on the 3D view to look.
- **ACT** interacts, **DROP** puts things down, **MENU** pauses, **CHAT** appears in a room, and the numbers along the bottom pick a hotbar slot.
- Menus show arrows, **OK**, **BACK** and a close button. Drink making shows a **WORK** button, and the train ride shows **SKIP**.

## Gameplay

- Prepare espresso, tea, and boba drinks; bake pastries and stock the pastry case.
- Serve customer orders, track the in-game clock, and close each shift at the register.
- Order deliveries from the supply General Store in town and store them on the supply shelves.
- Visit the rural town and Big City for pets, upgrades, recipes, and region-exclusive ingredients.
- Care for café pets, manage stock, and use the five-slot quick inventory.

Supply ordering: visit the General Store in town, place an order, then return to the café. Shipments arrive in boxes near the entrance after a short in-game delay. Carry each box to STORAGE and interact to unpack it. The old in-café supply computer has been removed.

## Online rooms, names, and chat

The title screen includes **Create public room**, **Create private room**, **Join with room code**, **Browse public rooms**, and a display-name setting. In a room, player positions and names are relayed live in the café, town, Big City and bamboo forest (the bottom-right corner lists where everyone is; all players need this version, and the existing server works unchanged), room members can chat with **T**, controller **X** or the touch CHAT button (both open a small typing menu with quick lines and an on-screen keyboard), and the café is shared (see below). The WebSocket server also coordinates crafting locks so two players cannot use the same crafting mode simultaneously.

This is an early multiplayer layer: room creation/joining, player-name tags, movement relay, chat, crafting locks, and save-state snapshots are implemented. The café's customer AI and every interaction are not yet fully server-authoritative. Persistent accounts, moderation tools, anti-cheat, durable room storage, and robust reconnect recovery remain future work.

## Bamboo Forest

Visit the marked Bamboo Trail in the rural town to enter a quiet exploration area with bamboo groves, a waterfall, a pool, drifting mist, and animated water highlights. Use the same movement and interaction controls as the other outdoor areas to return to town.

## Input support status

Controller and touch support have been tested with a simulated gamepad and emulated multi-touch, not yet on physical hardware.
