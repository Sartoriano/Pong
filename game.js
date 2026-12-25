(() => {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const ui = {
    score: document.getElementById('score'),
    best: document.getElementById('best'),
    lives: document.getElementById('lives'),
    start: document.getElementById('startOverlay'),
    pause: document.getElementById('pauseOverlay'),
    over: document.getElementById('gameOverOverlay'),
    final: document.getElementById('finalScore'),
    music: document.getElementById('musicButton'),
    sound: document.getElementById('soundButton'),
  };

  const W = canvas.width;
  const H = canvas.height;
  const levelColors = ['#43f3ff', '#ff4fd8', '#ffd23f', '#7dff6a'];
  const paddle = { x: W / 2 - 65, y: H - 48, width: 130, height: 13, vx: 0 };
  const ball = { x: W / 2, y: H * .45, r: 8, vx: 235, vy: -315, trail: [] };
  const keys = { left: false, right: false };
  const sparks = [];
  let gameState = 'ready';
  let score = 0;
  let level = 0;
  let levelNoticeRemaining = 0;
  let lives = 3;
  let best = Number(localStorage.getItem('neonPongBest')) || 0;
  let last = 0;
  let sound = true;
  let music = true;
  let audio = null;

  function getAudioContext() {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    return audio;
  }

  class ChipMusic {
    constructor() {
      this.timer = null;
      this.step = 0;
      this.tempoMs = 125;
      this.lead = [76, null, 79, 81, 83, null, 81, 79, 74, null, 76, 79, 71, null, 74, null, 76, 79, 83, 86, 83, 81, 79, null, 74, 76, 79, 74, 71, null, 67, null];
      this.bass = [40, null, 40, null, 43, null, 38, null, 40, null, 36, null, 43, null, 38, null];
    }

    playVoice(note, duration, volume, type = 'square', detune = 0) {
      if (note === null || !music) return;
      const context = getAudioContext();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.value = 440 * Math.pow(2, (note - 69) / 12);
      oscillator.detune.value = detune;
      gain.gain.setValueAtTime(.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(volume, context.currentTime + .008);
      gain.gain.setValueAtTime(volume, context.currentTime + Math.max(.01, duration - .025));
      gain.gain.exponentialRampToValueAtTime(.0001, context.currentTime + duration);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + duration + .01);
    }

    tick() {
      if (!music || gameState !== 'playing') return;
      const leadNote = this.lead[this.step % this.lead.length];
      const bassNote = this.bass[this.step % this.bass.length];
      this.playVoice(leadNote, .105, .016);
      this.playVoice(leadNote, .08, .004, 'square', 7);
      if (this.step % 2 === 0) this.playVoice(bassNote, .19, .014, 'sawtooth');
      if (this.step % 4 === 0) this.playVoice(91, .025, .004);
      this.step++;
    }

    start(reset = false) {
      if (!music || this.timer || gameState !== 'playing') return;
      if (reset) this.step = 0;
      getAudioContext();
      this.tick();
      this.timer = setInterval(() => this.tick(), this.tempoMs);
    }

    stop() {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
    }
  }

  const chipMusic = new ChipMusic();

  function beep(frequency, duration = .05, wave = 'square', volume = .025) {
    if (!sound) return;
    const context = getAudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.value = frequency;
    gain.gain.value = volume;
    gain.gain.exponentialRampToValueAtTime(.0001, context.currentTime + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + duration);
  }

  function resetBall(direction = 1) {
    const angle = .35 + Math.random() * .55;
    const speed = 385;
    ball.x = W / 2;
    ball.y = H * .45;
    ball.vx = Math.sin(angle) * speed * direction;
    ball.vy = -Math.cos(angle) * speed;
    ball.trail.length = 0;
  }

  function syncUi() {
    ui.score.textContent = String(score).padStart(3, '0');
    ui.best.textContent = String(best).padStart(3, '0');
    ui.lives.textContent = [...Array(3)].map((_, index) => index < lives ? '●' : '○').join(' ');
  }

  function startGame() {
    score = 0;
    level = 0;
    levelNoticeRemaining = 0;
    lives = 3;
    paddle.x = W / 2 - paddle.width / 2;
    paddle.vx = 0;
    sparks.length = 0;
    resetBall(Math.random() < .5 ? -1 : 1);
    gameState = 'playing';
    ui.start.classList.remove('visible');
    ui.over.classList.remove('visible');
    ui.pause.classList.remove('visible');
    syncUi();
    beep(520, .08);
    chipMusic.stop();
    chipMusic.start(true);
  }

  function togglePause() {
    if (gameState === 'playing') {
      gameState = 'paused';
      chipMusic.stop();
      ui.pause.classList.add('visible');
    } else if (gameState === 'paused') {
      gameState = 'playing';
      ui.pause.classList.remove('visible');
      last = performance.now();
      chipMusic.start();
    }
  }

  function burst(x, y) {
    for (let index = 0; index < 13; index++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 170;
      sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1 });
    }
  }

  function miss() {
    lives--;
    syncUi();
    beep(105, .24, 'sawtooth', .04);
    if (lives <= 0) {
      gameState = 'over';
      chipMusic.stop();
      best = Math.max(best, score);
      localStorage.setItem('neonPongBest', best);
      syncUi();
      ui.final.textContent = `You returned ${score} signal${score === 1 ? '' : 's'}.`;
      ui.over.classList.add('visible');
    } else {
      resetBall(Math.random() < .5 ? -1 : 1);
    }
  }

  function update(dt) {
    levelNoticeRemaining = Math.max(0, levelNoticeRemaining - dt);
    const axis = Number(keys.right) - Number(keys.left);
    const targetVelocity = axis * 590;
    paddle.vx += (targetVelocity - paddle.vx) * Math.min(1, dt * 16);
    paddle.x += paddle.vx * dt;
    paddle.x = Math.max(14, Math.min(W - paddle.width - 14, paddle.x));

    ball.trail.unshift({ x: ball.x, y: ball.y });
    if (ball.trail.length > 12) ball.trail.pop();
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    if (ball.x - ball.r < 12 && ball.vx < 0) {
      ball.x = 12 + ball.r; ball.vx *= -1; beep(230, .025, 'triangle', .014);
    }
    if (ball.x + ball.r > W - 12 && ball.vx > 0) {
      ball.x = W - 12 - ball.r; ball.vx *= -1; beep(230, .025, 'triangle', .014);
    }
    if (ball.y - ball.r < 12 && ball.vy < 0) {
      ball.y = 12 + ball.r; ball.vy *= -1; beep(300, .03, 'triangle', .014);
    }

    const hitsX = ball.x + ball.r >= paddle.x && ball.x - ball.r <= paddle.x + paddle.width;
    const hitsY = ball.y + ball.r >= paddle.y && ball.y - ball.r <= paddle.y + paddle.height;
    if (ball.vy > 0 && hitsX && hitsY) {
      ball.y = paddle.y - ball.r;
      const position = (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2);
      const speed = Math.min(850, Math.hypot(ball.vx, ball.vy) * 1.045 + 5);
      ball.vx = Math.sin(position * 1.05) * speed + paddle.vx * .12;
      ball.vy = -Math.abs(Math.cos(position * 1.05) * speed);
      score++;
      const nextLevel = Math.floor(score / 5);
      if (nextLevel > level) {
        level = nextLevel;
        levelNoticeRemaining = 1.2;
      }
      best = Math.max(best, score);
      syncUi();
      burst(ball.x, paddle.y);
      beep(470 + score * 4, .055);
    }
    if (ball.y - ball.r > H) miss();

    for (let index = sparks.length - 1; index >= 0; index--) {
      const particle = sparks[index];
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 100 * dt;
      particle.life -= dt * 2.4;
      if (particle.life <= 0) sparks.splice(index, 1);
    }
  }

  function draw() {
    const levelColor = levelColors[level % levelColors.length];
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, '#0c1021');
    gradient.addColorStop(1, '#060812');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#8090ca13';
    ctx.lineWidth = 1;
    for (let x = 20; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 20; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    for (let index = ball.trail.length - 1; index >= 0; index--) {
      const point = ball.trail[index];
      const strength = (ball.trail.length - index) / ball.trail.length;
      ctx.globalAlpha = strength * .16;
      ctx.fillStyle = levelColor;
      ctx.beginPath(); ctx.arc(point.x, point.y, ball.r * strength, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowColor = levelColor;
    ctx.shadowBlur = 22;
    ctx.fillStyle = levelColor;
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 20;
    ctx.fillStyle = levelColor;
    ctx.beginPath(); ctx.roundRect(paddle.x, paddle.y, paddle.width, paddle.height, 5); ctx.fill();
    ctx.shadowBlur = 0;
    for (const particle of sparks) {
      ctx.globalAlpha = particle.life;
      ctx.fillStyle = levelColor;
      ctx.fillRect(particle.x - 2, particle.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    if (levelNoticeRemaining > 0) {
      ctx.globalAlpha = levelNoticeRemaining / 1.2;
      ctx.fillStyle = levelColor;
      ctx.font = 'bold 48px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`LEVEL ${level + 1}`, W / 2, H / 2);
      ctx.globalAlpha = 1;
    }
  }

  function frame(time) {
    const dt = Math.min(.025, (time - last) / 1000 || 0);
    last = time;
    if (gameState === 'playing') update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  addEventListener('keydown', event => {
    if (['ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.code === 'ArrowLeft') keys.left = true;
    if (event.code === 'ArrowRight') keys.right = true;
    if (event.code === 'Space' && !event.repeat) togglePause();
    if (event.code === 'Enter' && (gameState === 'ready' || gameState === 'over')) startGame();
  });
  addEventListener('keyup', event => {
    if (event.code === 'ArrowLeft') keys.left = false;
    if (event.code === 'ArrowRight') keys.right = false;
  });
  document.getElementById('startButton').addEventListener('click', startGame);
  document.getElementById('restartButton').addEventListener('click', startGame);
  ui.sound.addEventListener('click', () => {
    sound = !sound;
    ui.sound.textContent = sound ? 'SOUND ON' : 'SOUND OFF';
    ui.sound.setAttribute('aria-pressed', String(sound));
    if (sound) beep(440);
  });
  ui.music.addEventListener('click', () => {
    music = !music;
    ui.music.textContent = music ? 'MUSIC ON' : 'MUSIC OFF';
    ui.music.setAttribute('aria-pressed', String(music));
    if (music) chipMusic.start();
    else chipMusic.stop();
  });

  syncUi();
  resetBall();
  requestAnimationFrame(frame);
})();
