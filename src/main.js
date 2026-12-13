import MatchingScene from './scenes/MatchingScene.js';

const Phaser = window.Phaser;
const config = {
    type: Phaser.AUTO,
    parent: 'game-container',
    width: 960,
    height: 540,
    backgroundColor: '#182433',
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    scene: [MatchingScene]
};
new Phaser.Game(config);
