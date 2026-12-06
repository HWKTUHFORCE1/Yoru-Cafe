import Phaser from 'phaser';
import BootScene from './scenes/BootScene.js';
import TitleScene from './scenes/TitleScene.js';
import CafeScene from './scenes/CafeScene.js';
import TownScene from './scenes/TownScene.js';
import CityScene from './scenes/CityScene.js';
import BambooScene from './scenes/BambooScene.js';
import RideScene from './scenes/RideScene.js';
import UIScene from './scenes/UIScene.js';
import CraftScene from './scenes/CraftScene.js';
import ShopScene from './scenes/ShopScene.js';
import ListScene from './scenes/ListScene.js';
import PauseScene from './scenes/PauseScene.js';
import { Audio } from './core/Audio.js';
import { Multiplayer } from './core/Multiplayer.js';

// closing or reloading the tab leaves the room right away, so no ghost of you stays behind
window.addEventListener('pagehide', () => Multiplayer.leave());
// a page brought back by the Back button starts over: it already left its room
window.addEventListener('pageshow', (e) => { if (e.persisted) window.location.reload(); });

['pointerdown', 'keydown'].forEach((e) => window.addEventListener(e, () => Audio.init()));

new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', width: 640, height: 360, transparent: true, // the 3D café shows through the HUD canvas
  pixelArt: true, antialias: false, roundPixels: true,
  input: { gamepad: true },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { debug: false } },
  scene: [BootScene, TitleScene, CafeScene, TownScene, CityScene, BambooScene, RideScene, UIScene, CraftScene, ShopScene, ListScene, PauseScene]
});
