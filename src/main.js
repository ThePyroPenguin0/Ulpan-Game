import PyramidScene from './scenes/PyramidScene.js';
import MatchingScene from './scenes/MatchingScene.js';
import AssemblyScene from './scenes/AssemblyScene.js';
import ProductionScene from './scenes/ProductionScene.js';
import ContextualScene from './scenes/ContextualScene.js';
import { canvasResolution, bindCanvasResolution } from './utils/CanvasResolution.js';

const Phaser = window.Phaser;
const parent = document.getElementById('game-container');
const size = canvasResolution(parent.clientWidth || window.innerWidth || 1,
    parent.clientHeight || window.innerHeight || 1, window.devicePixelRatio);
const config = {
    type: Phaser.AUTO,
    parent: 'game-container',
    width: size.width,
    height: size.height,
    backgroundColor: '#182433',
    scale: {
        mode: Phaser.Scale.NONE,
        zoom: size.zoom
    },
    callbacks: {
        postBoot: game => bindCanvasResolution(game, parent)
    },
    scene: [PyramidScene, MatchingScene, AssemblyScene, ProductionScene, ContextualScene]
};
new Phaser.Game(config);
