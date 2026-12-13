export default class TestScene extends Phaser.Scene {

    constructor() {
        super('TestScene');
    }

    create() {

        // Game title
        this.add.text(480, 100, 'Ulpan Game', {
            fontFamily: 'Arial',
            fontSize: '40px',
            color: '#ffffff'
        }).setOrigin(0.5);

        // Hebrew rendering test
        this.add.text(480, 220, 'ברוכים הבאים למשחק שלנו!', {
            fontFamily: 'Arial',
            fontSize: '36px',
            color: '#ffffff',
            rtl: true
        }).setOrigin(0.5);

        // Interactive vocabulary tile
        const tile = this.add.rectangle(
            480,
            360,
            280,
            80,
            0x3366cc
        );

        tile.setInteractive({
            useHandCursor: true
        });

        // Hebrew label
        const hebrewLabel = this.add.text(480, 360, 'התמדה', {
            fontFamily: 'Arial',
            fontSize: '32px',
            color: '#ffffff',
            rtl: true
        }).setOrigin(0.5);

        // English label
        const englishLabel = this.add.text(480, 360, 'Perseverance', {
            fontFamily: 'Arial',
            fontSize: '28px',
            color: '#ffffff'
        }).setOrigin(0.5).setVisible(false);

        let revealed = false;

        // Toggle translation
        tile.on('pointerdown', () => {

            revealed = !revealed;

            hebrewLabel.setVisible(!revealed);
            englishLabel.setVisible(revealed);

            tile.setFillStyle(
                revealed ? 0x339966 : 0x3366cc
            );

        });

        // Instructions
        this.add.text(480, 440, 'Click or tap the word', {
            fontFamily: 'Arial',
            fontSize: '20px',
            color: '#aaaaaa'
        }).setOrigin(0.5);

    }

}