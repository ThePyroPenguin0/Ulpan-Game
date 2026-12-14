// The canvas uses backing pixels, while scenes retain their design coordinates.
export const DESIGN_WIDTH = 960;
export const DESIGN_HEIGHT = 540;

export function fitViewport(width, height) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
    return {
        width,
        height,
        zoom: Math.min(width / DESIGN_WIDTH, height / DESIGN_HEIGHT),
        centerX: DESIGN_WIDTH / 2,
        centerY: DESIGN_HEIGHT / 2
    };
}

// Text is rasterized separately from the main canvas. Allocate sufficient pixels for camera zoom.
export function textResolution(zoom) {
    return Number.isFinite(zoom) ? Math.max(1, Math.min(4, Math.ceil(zoom))) : 1;
}

// Measure the unscaled text again when switching to a shorter translation.
export function fitText(label, text, maxWidth = 920) {
    label.setText(text);
    return label.setScale(label.width > maxWidth ? maxWidth / label.width : 1);
}

// Install once per scene create(). Resizing only affects the camera, not gameplay state.
export function bindViewport(scene) {
    const resize = (gameSize) => {
        const view = fitViewport(gameSize.width, gameSize.height);
        if (!view) return;
        scene.cameras.main
            .setViewport(0, 0, view.width, view.height)
            .setZoom(view.zoom)
            .centerOn(view.centerX, view.centerY);
        const resolution = textResolution(view.zoom);
        for (const child of scene.children?.list ?? []) {
            if (child.type === 'Text' && child.style.resolution !== resolution) {
                child.setResolution(resolution);
            }
        }
    };
    scene.scale.on('resize', resize);
    const cleanup = () => {
        scene.scale.off('resize', resize);
        scene.events.off('shutdown', cleanup);
        scene.events.off('destroy', cleanup);
    };
    scene.events.once('shutdown', cleanup);
    scene.events.once('destroy', cleanup);
    resize(scene.scale.gameSize);
}
