import TestScene from './scenes/TestScene.js';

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

    scene: [

        TestScene

    ]

};

const game = new Phaser.Game(config);