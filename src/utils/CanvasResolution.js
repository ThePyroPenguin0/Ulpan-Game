// Render in backing pixels, display in CSS pixels. Limit GPU cost on dense screens.
export function canvasResolution(cssWidth, cssHeight, devicePixelRatio = 1) {
    if (![cssWidth, cssHeight].every(v => Number.isFinite(v) && v > 0)) return null;
    const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
    const ratio = Math.min(dpr, 2, 4096 / Math.max(cssWidth, cssHeight), Math.sqrt(8294400 / (cssWidth * cssHeight)));
    return { width: Math.max(1, Math.floor(cssWidth * ratio)), height: Math.max(1, Math.floor(cssHeight * ratio)), zoom: 1 / ratio };
}

// Phaser.Scale.NONE lets us resize the backing canvas independently of its CSS size.
export function bindCanvasResolution(game, parent, host = window) {
    let frame = null;
    let media = null;
    let disposed = false;
    const measure = () => {
        frame = null;
        if (disposed) return;
        const size = canvasResolution(parent.clientWidth, parent.clientHeight, host.devicePixelRatio);
        if (!size) return;
        const scale = game.scale;
        if (scale.zoom !== size.zoom) scale.setZoom(size.zoom);
        if (scale.gameSize.width !== size.width || scale.gameSize.height !== size.height) {
            scale.resize(size.width, size.height);
        }
    };
    const schedule = () => {
        if (!disposed && frame === null) frame = host.requestAnimationFrame(measure);
    };
    // A monitor or browser zoom change may change DPR without changing CSS bounds.
    const watchDensity = () => {
        media?.removeEventListener('change', densityChanged);
        media = host.matchMedia?.(`(resolution: ${host.devicePixelRatio || 1}dppx)`) ?? null;
        media?.addEventListener('change', densityChanged);
    };
    const densityChanged = () => { watchDensity(); schedule(); };
    const observer = host.ResizeObserver ? new host.ResizeObserver(schedule) : null;
    observer?.observe(parent);
    host.addEventListener('resize', schedule);
    watchDensity();
    measure();
    const cleanup = () => {
        disposed = true;
        if (frame !== null) host.cancelAnimationFrame(frame);
        observer?.disconnect();
        host.removeEventListener('resize', schedule);
        media?.removeEventListener('change', densityChanged);
    };
    game.events.once('destroy', cleanup);
    return cleanup;
}
