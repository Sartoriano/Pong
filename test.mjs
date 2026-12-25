// Plays the game without a browser: `node test.mjs`. A stand-in for the page counts the frames.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

const source = readFileSync(new URL('game.js', import.meta.url), 'utf8');
const page = readFileSync(new URL('index.html', import.meta.url), 'utf8');

// Starts a fresh game. `ball` and `paddle` are read from what the game draws.
function open(saved = {}) {
  const listeners = {}, elements = {}, storage = { ...saved };
  const seen = { ball: null, paddle: null };
  let next = null, time = 0;
  const drawing = new Proxy({}, {
    get: (_, name) => {
      if (name === 'arc') return (x, y, r) => { seen.ball = { x, y, r }; };
      if (name === 'roundRect') return (x, y, width, height) => { seen.paddle = { x, y, width, height }; };
      if (name === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set: () => true,
  });
  const element = id => elements[id] ??= {
    id, textContent: '', width: 900, height: 560, clicks: [], names: new Set(),
    classList: {
      add: name => elements[id].names.add(name), remove: name => elements[id].names.delete(name),
      contains: name => elements[id].names.has(name),
      toggle: (name, on) => on ? elements[id].names.add(name) : elements[id].names.delete(name),
    },
    getContext: () => drawing, setAttribute() {},
    addEventListener: (type, run) => { if (type === 'click') elements[id].clicks.push(run); },
  };
  // Sound is accepted and ignored.
  const node = () => ({ connect: target => target, start() {}, stop() {}, frequency: {}, detune: {},
    gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} } });
  class AudioContext { currentTime = 0; destination = {}; createOscillator() { return node(); } createGain() { return node(); } resume() {} }
  const world = {
    document: { getElementById: id => { assert.match(page, new RegExp(`id="${id}"`), `index.html has no ${id}`); return element(id); } },
    localStorage: { getItem: key => storage[key] ?? null, setItem: (key, value) => { storage[key] = String(value); } },
    performance: { now: () => time }, requestAnimationFrame: run => { next = run; },
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {},
    addEventListener: (type, run) => (listeners[type] ??= []).push(run), AudioContext, console,
  };
  world.window = world;
  vm.runInNewContext(source, world);
  const key = (type, code) => (listeners[type] ?? []).forEach(run => run({ code, repeat: false, preventDefault() {} }));
  const step = (frames = 1) => { for (let i = 0; i < frames; i++) { time += 1000 / 60; next(time); } };
  step();
  const game = {
    seen, storage, step, press: code => key('keydown', code), release: code => key('keyup', code),
    text: id => element(id).textContent, shown: id => element(id).names.has('visible'),
    click: id => element(id).clicks.forEach(run => run({})),
    score: () => Number(element('score').textContent),
    lives: () => [...element('lives').textContent].filter(sign => sign === '●').length,
    // Plays like a person who keeps the paddle under the ball, or away from it.
    play(until, catching = true, limit = 60 * 120) {
      for (let i = 0; i < limit && !until(); i++) {
        const middle = seen.paddle.x + seen.paddle.width / 2;
        const goal = catching ? seen.ball.x : seen.ball.x < 450 ? 900 : 0;
        key(goal > middle + 12 ? 'keydown' : 'keyup', 'ArrowRight');
        key(goal < middle - 12 ? 'keydown' : 'keyup', 'ArrowLeft');
        step();
      }
      assert.ok(until(), 'This did not happen within two minutes of play.');
    },
  };
  return game;
}

test('the ball waits until the player starts', () => {
  const game = open(), before = { ...game.seen.ball };
  game.step(60);
  assert.deepEqual(game.seen.ball, before);
  game.press('Enter'); game.step(10);
  assert.notDeepEqual(game.seen.ball, before);
});

test('the button starts the game too', () => {
  const game = open(), before = { ...game.seen.ball };
  game.click('startButton'); game.step(10);
  assert.notDeepEqual(game.seen.ball, before);
});

test('the arrow keys move the paddle, and it stays on the field', () => {
  const game = open();
  game.press('Enter');
  const start = game.seen.paddle.x;
  game.press('ArrowRight'); game.step(20);
  assert.ok(game.seen.paddle.x > start + 50);
  game.step(120);
  assert.ok(game.seen.paddle.x + game.seen.paddle.width <= 900);
  game.release('ArrowRight'); game.press('ArrowLeft'); game.step(200);
  assert.ok(game.seen.paddle.x >= 0);
});

test('every return gives a point', () => {
  const game = open();
  game.press('Enter');
  game.play(() => game.score() >= 5);
  assert.equal(game.lives(), 3);
});

test('three misses end the game, and the best score is saved', () => {
  const game = open({ neonPongBest: '2' });
  game.press('Enter');
  game.play(() => game.score() >= 3);
  game.play(() => game.shown('gameOverOverlay'), false);
  assert.equal(game.lives(), 0);
  assert.ok(Number(game.storage.neonPongBest) >= 3);
  game.press('Enter'); game.step();
  assert.equal(game.lives(), 3);
  assert.equal(game.score(), 0);
});

test('the space bar stops the ball and starts it again', () => {
  const game = open();
  game.press('Enter'); game.step(10); game.press('Space'); game.step();
  const before = { ...game.seen.ball };
  game.step(60);
  assert.deepEqual(game.seen.ball, before);
  game.press('Space'); game.step(10);
  assert.notDeepEqual(game.seen.ball, before);
});
