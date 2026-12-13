import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { fitViewport, bindViewport } from '../src/utils/Viewport.js';

test('viewport follows browser size and preserves the scene aspect ratio', () => {
    assert.deepEqual(fitViewport(1920,1080), {width:1920,height:1080,zoom:2,centerX:480,centerY:270});
    assert.equal(fitViewport(2560,1080).zoom, 2);
    assert.equal(fitViewport(800,600).zoom, 800/960);
    assert.equal(fitViewport(390,844).zoom, 390/960);
    assert.equal(fitViewport(0,600), null);
    assert.equal(fitViewport(NaN,600), null);
});

test('all design bounds fit inside the viewport at diverse sizes', () => {
    for (const [width,height] of [[1920,1080],[2560,1080],[1024,768],[390,844],[844,390],[1,1]]) {
        const v = fitViewport(width,height);
        assert.ok(960*v.zoom <= width+1e-9);
        assert.ok(540*v.zoom <= height+1e-9);
    }
});

test('scene camera resizes without rebuilding the scene and listeners are removed on exit', () => {
    const scale = new EventEmitter(); scale.gameSize = {width:960,height:540};
    const events = new EventEmitter();
    const camera = {
        setViewport(...args) {this.viewport=args;return this;},
        setZoom(zoom) {this.zoom=zoom;return this;},
        centerOn(...args) {this.center=args;return this;}
    };
    const scene = {scale,events,cameras:{main:camera}};
    bindViewport(scene);
    assert.deepEqual(camera.viewport,[0,0,960,540]);
    scale.emit('resize',{width:1920,height:1080});
    assert.deepEqual(camera.viewport,[0,0,1920,1080]);
    assert.deepEqual(camera.center,[480,270]);
    assert.equal(camera.zoom,2);
    events.emit('shutdown');
    assert.equal(scale.listenerCount('resize'),0);
    assert.equal(events.listenerCount('destroy'),0);
    bindViewport(scene);
    assert.equal(scale.listenerCount('resize'),1);
    events.emit('destroy');
    assert.equal(scale.listenerCount('resize'),0);
});

import { textResolution } from '../src/utils/Viewport.js';
import { canvasResolution, bindCanvasResolution } from '../src/utils/CanvasResolution.js';

test('backing resolution accounts for device pixel ratio and bounds GPU allocation', () => {
    assert.deepEqual(canvasResolution(1280,720,1), {width:1280,height:720,zoom:1});
    assert.deepEqual(canvasResolution(1280,720,1.5), {width:1920,height:1080,zoom:2/3});
    assert.deepEqual(canvasResolution(390,844,3), {width:780,height:1688,zoom:0.5});
    const large = canvasResolution(3840,2160,2);
    assert.ok(large.width*large.height <= 8294400);
    assert.ok(large.width <= 4096);
    assert.equal(canvasResolution(0,720,2), null);
});

test('text resolution follows backing camera zoom with a texture memory cap', () => {
    assert.equal(textResolution(0.4),1);
    assert.equal(textResolution(1.2),2);
    assert.equal(textResolution(2),2);
    assert.equal(textResolution(3.1),4);
    assert.equal(textResolution(8),4);
});

test('existing text rerasterizes on resize only when quality changes', () => {
    const scale = new EventEmitter(); scale.gameSize = {width:960,height:540};
    const events = new EventEmitter();
    const camera = {setViewport(){return this;},setZoom(){return this;},centerOn(){return this;}};
    const changes = [];
    const label = {type:'Text', style:{resolution:1}, setResolution(n){this.style.resolution=n;changes.push(n);}};
    bindViewport({scale,events,cameras:{main:camera},children:{list:[label,{type:'Rectangle'}]}});
    scale.emit('resize',{width:1920,height:1080});
    scale.emit('resize',{width:1850,height:1050});
    scale.emit('resize',{width:800,height:600});
    assert.deepEqual(changes,[2,1]);
    events.emit('shutdown');
});

test('canvas binding resizes on window changes, handles density changes and cleans up', () => {
    const parent = {clientWidth:960, clientHeight:540};
    const scale = {zoom:1,gameSize:{width:960,height:540},setZoom(v){this.zoom=v;},resize(width,height){this.gameSize={width,height};}};
    const events = new EventEmitter();
    const listeners = new Map(); let pending = null; let id = 0; let mediaListener;
    const host = {devicePixelRatio:1,
        addEventListener(n,fn){listeners.set(n,fn);},removeEventListener(n){listeners.delete(n);},
        requestAnimationFrame(fn){pending=fn;return ++id;},cancelAnimationFrame(){pending=null;},
        matchMedia(){return {addEventListener(n,fn){mediaListener=fn;},removeEventListener(){mediaListener=null;}};}};
    bindCanvasResolution({scale,events},parent,host);
    host.devicePixelRatio=2; mediaListener(); pending();
    assert.deepEqual(scale.gameSize,{width:1920,height:1080});
    assert.equal(scale.zoom,0.5);
    parent.clientWidth=800; listeners.get('resize')(); pending();
    assert.deepEqual(scale.gameSize,{width:1600,height:1080});
    host.devicePixelRatio=1; mediaListener(); pending();
    assert.deepEqual(scale.gameSize,{width:800,height:540});
    assert.equal(scale.zoom,1);
    events.emit('destroy');
    assert.equal(listeners.size,0); assert.equal(mediaListener,null);
});
