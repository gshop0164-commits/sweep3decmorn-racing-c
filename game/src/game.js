// game.js — Kilat Kart race director: state machine (title → countdown →
// racing → results), lap and position tracking from centreline progress,
// item crates and oil slicks, the camera, particles, and staged ?shot=
// scenes so the screenshots show the race at its best.

import { Kart, separateKarts } from './physics.js';
import { AiDriver } from './ai.js';
import { ItemBox, OilSlick, useItem } from './items.js';
import { SoundBank } from './audio.js';
import { TRACK, TRACK_WIDTH, LAP_COUNT, ITEM_SPOTS, GRID_SLOTS, pointAt, nearestOnTrack, isOnTrack } from './track.js';
import {
  drawGrass, drawTrack, drawItemBox, drawOilSlick, drawKart, drawParticles,
  drawHud, drawTitle, drawResults,
} from './render.js';

const WORLD_W = 1760;
const WORLD_H = 1120;

const RIVALS = [
  { name: 'Bimo', color: '#e33e3e', accent: '#ffd23e', skill: 0.72 },
  { name: 'Sari', color: '#2f7de1', accent: '#ffffff', skill: 0.6 },
  { name: 'Dedi', color: '#8a4fd0', accent: '#7CFC00', skill: 0.5 },
];

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.w = canvas.width;
    this.h = canvas.height;
    this.sounds = new SoundBank();
    this.keys = {};
    this.particles = [];
    this.message = '';
    this.messageUntil = 0;
    this.state = 'title';
    this.countdown = 0;
    this.lastCount = 4;
    this.raceTime = 0;
    this.bestLap = 0;
    this.lapStart = 0;
    this.shot = new URLSearchParams(window.location.search).get('shot');
    this.buildRace();
    this.bindInput();
    this.last = performance.now();
    requestAnimationFrame((t) => this.frame(t));
    if (this.shot) this.stageShot(this.shot);
  }

  buildRace() {
    this.karts = [];
    this.drivers = [];
    this.boxes = [];
    this.slicks = [];
    this.particles = [];
    this.raceTime = 0;
    this.bestLap = 0;
    this.lapStart = 0;
    this.state = 'title';
    this.countdown = 0;
    this.lastCount = 4;

    const player = new Kart('You', '#ffd23e', '#e33e3e', true);
    this.player = player;
    this.karts.push(player);
    RIVALS.forEach((r) => {
      const k = new Kart(r.name, r.color, r.accent, false);
      this.karts.push(k);
      this.drivers.push(new AiDriver(k, r.skill));
    });

    // Grid slots behind the start line, player on pole.
    this.karts.forEach((kart, i) => {
      const [frac, lat] = GRID_SLOTS[i];
      const p = pointAt(frac * TRACK.length);
      const nx = Math.cos(p.angle + Math.PI / 2);
      const ny = Math.sin(p.angle + Math.PI / 2);
      kart.placeAt(p.x + nx * lat, p.y + ny * lat, p.angle);
      kart.trackDist = frac * TRACK.length;
      kart.progress = (frac - 1) * TRACK.length; // behind the line: negative
      kart.lap = 1;
    });

    // Three crates across the road at each item spot.
    for (const spot of ITEM_SPOTS) {
      const p = pointAt(spot * TRACK.length);
      const nx = Math.cos(p.angle + Math.PI / 2);
      const ny = Math.sin(p.angle + Math.PI / 2);
      for (const lat of [-30, 0, 30]) {
        this.boxes.push(new ItemBox(p.x + nx * lat, p.y + ny * lat));
      }
    }
  }

  bindInput() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      this.keys[e.key.toLowerCase()] = true;
      this.sounds.ensure();
      if (e.key === 'Enter' && this.state === 'title') this.startRace();
      if (e.key.toLowerCase() === 'r' && this.state === 'finished') this.buildRace();
      if (e.key.toLowerCase() === 'm') this.sounds.muted = !this.sounds.muted;
      if (e.key === ' ' && this.state === 'racing') this.fireItem(this.player);
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
    });
    this.canvas.addEventListener('mousedown', () => {
      this.sounds.ensure();
      if (this.state === 'title') this.startRace();
      else if (this.state === 'finished') this.buildRace();
    });
  }

  startRace() {
    this.state = 'countdown';
    this.countdown = 3.999;
    this.lastCount = 4;
    this.raceTime = 0;
    this.lapStart = 0;
  }

  playerInput() {
    const k = this.keys;
    return {
      up: k['arrowup'] || k['w'],
      down: k['arrowdown'] || k['s'],
      left: k['arrowleft'] || k['a'],
      right: k['arrowright'] || k['d'],
      drift: k['shift'],
    };
  }

  fireItem(kart) {
    const label = useItem(kart, this.slicks);
    if (!label) return;
    if (kart.isPlayer) {
      this.showMessage(label);
      if (label === 'TURBO!') this.sounds.boost();
      if (label === 'OIL DROPPED!') this.sounds.oil();
      if (label === 'SHIELD UP!') this.sounds.shield();
      this.burst(kart.x, kart.y, '#ffd23e', 10);
    }
  }

  showMessage(text) {
    this.message = text;
    this.messageUntil = Date.now() + 1400;
  }

  burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 90;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.5, maxLife: 0.5, color,
      });
    }
  }

  updateKartProgress(kart, dt) {
    const near = nearestOnTrack(kart.x, kart.y);
    let delta = near.distance - (kart.trackDist ?? near.distance);
    if (delta > TRACK.length / 2) delta -= TRACK.length;
    if (delta < -TRACK.length / 2) delta += TRACK.length;
    kart.trackDist = near.distance;
    kart.progress += delta;
    kart.wrongWay = delta < -0.5 && kart.speed > 60;
    const lap = Math.floor(kart.progress / TRACK.length) + 1;
    if (lap > kart.lap && kart.lap < LAP_COUNT + 1) {
      const lapTime = this.raceTime - this.lapStart;
      if (kart.isPlayer) {
        if (this.lapStart > 0 && lapTime > 5 && (!this.bestLap || lapTime < this.bestLap)) this.bestLap = lapTime;
        this.lapStart = this.raceTime;
        if (lap <= LAP_COUNT) this.showMessage(`LAP ${lap}!`);
      }
      kart.lap = lap;
    }
    if (kart.progress >= TRACK.length * LAP_COUNT && !kart.finished) {
      kart.finished = true;
      kart.finishTime = this.raceTime;
      if (kart.isPlayer) {
        this.sounds.finish();
        this.showMessage('FINISH!');
      }
    }
  }

  update(dt) {
    if (this.staged) return; // staged screenshot scene holds still
    if (this.state === 'countdown') {
      this.countdown -= dt;
      const c = Math.ceil(this.countdown);
      if (c !== this.lastCount) {
        this.lastCount = c;
        this.sounds.count(c <= 0);
      }
      if (this.countdown <= 0) {
        this.state = 'racing';
        this.showMessage('GO!');
      }
      return;
    }
    if (this.state !== 'racing') return;
    this.raceTime += dt;

    // Player.
    const input = this.playerInput();
    this.player.update(dt, input, isOnTrack(this.player.x, this.player.y));
    // AI rivals.
    for (const driver of this.drivers) {
      const kart = driver.kart;
      const near = nearestOnTrack(kart.x, kart.y);
      const action = driver.drive(dt, near.distance, near.lateral, isOnTrack(kart.x, kart.y));
      if (action === 'boost') kart.useBoost();
      if (action === 'shield') kart.useShield();
      if (action === 'oil') {
        const bx = kart.x - Math.cos(kart.angle) * 26;
        const by = kart.y - Math.sin(kart.angle) * 26;
        this.slicks.push(new OilSlick(bx, by));
      }
    }
    // Kart-to-kart bumps.
    for (let i = 0; i < this.karts.length; i++) {
      for (let j = i + 1; j < this.karts.length; j++) {
        separateKarts(this.karts[i], this.karts[j]);
      }
    }
    // Progress, laps, places.
    for (const kart of this.karts) this.updateKartProgress(kart, dt);
    const order = [...this.karts].sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      return b.progress - a.progress;
    });
    order.forEach((k, i) => { k.place = i + 1; });
    this.standings = order;

    // Item crates.
    for (const box of this.boxes) {
      box.update(dt);
      for (const kart of this.karts) {
        if (box.tryCollect(kart) && kart.isPlayer) {
          this.sounds.pickup();
          this.showMessage('ITEM GET!');
          this.burst(box.x, box.y, '#ffd23e', 8);
        }
      }
    }
    // Oil slicks.
    for (const slick of this.slicks) slick.update(dt);
    this.slicks = this.slicks.filter((s) => !s.dead);
    for (const slick of this.slicks) {
      for (const kart of this.karts) {
        if (slick.tryHit(kart)) {
          if (kart.isPlayer) this.showMessage('OIL SPIN!');
          this.burst(kart.x, kart.y, '#7b4fd0', 10);
        }
      }
    }
    // Particles.
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    // Engine hum.
    this.sounds.setEngine(true, Math.abs(this.player.speed) / this.player.maxSpeed);

    // Everyone finished → results.
    if (this.karts.every((k) => k.finished)) {
      this.state = 'finished';
      this.sounds.setEngine(false, 0);
    }
  }

  camera() {
    const p = this.player;
    let x = p.x - this.w / 2;
    let y = p.y - this.h / 2;
    x = Math.max(-60, Math.min(WORLD_W - this.w + 60, x));
    y = Math.max(-60, Math.min(WORLD_H - this.h + 60, y));
    return { x, y };
  }

  draw() {
    const ctx = this.ctx;
    const cam = this.camera();
    ctx.save();
    drawGrass(ctx, cam.x, cam.y, this.w, this.h);
    ctx.translate(-cam.x, -cam.y);
    drawTrack(ctx);
    for (const slick of this.slicks) drawOilSlick(ctx, slick);
    for (const box of this.boxes) drawItemBox(ctx, box, performance.now());
    // Draw rivals first, player on top.
    const drawOrder = [...this.karts].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
    for (const kart of drawOrder) drawKart(ctx, kart, kart.isPlayer);
    drawParticles(ctx, this.particles);
    ctx.restore();

    if (this.state === 'title') {
      drawTitle(ctx, this.w, this.h);
      return;
    }
    drawHud(ctx, this.w, this.h, {
      karts: this.karts,
      player: this.player,
      raceTime: this.raceTime,
      message: this.message,
      messageUntil: this.messageUntil,
      countdown: this.state === 'countdown' ? this.countdown : 0,
    });
    if (this.state === 'finished') {
      drawResults(ctx, this.w, this.h, this.standings || this.karts, this.player, this.bestLap);
    }
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.update(dt);
    this.draw();
    requestAnimationFrame((t) => this.frame(t));
  }

  // ---- staged scenes for screenshots (?shot=race|item|finish) ----
  stageShot(shot) {
    const placeKartAt = (kart, frac, lat, speed) => {
      const p = pointAt(frac * TRACK.length);
      const nx = Math.cos(p.angle + Math.PI / 2);
      const ny = Math.sin(p.angle + Math.PI / 2);
      kart.placeAt(p.x + nx * lat, p.y + ny * lat, p.angle);
      kart.trackDist = frac * TRACK.length;
      kart.progress = frac * TRACK.length;
      kart.speed = speed;
      kart.lap = Math.min(LAP_COUNT, Math.floor(frac * LAP_COUNT) + 1);
    };
    if (shot === 'race' || shot === 'item') {
      this.state = 'racing';
      this.raceTime = 47.32;
      this.lapStart = 12.5;
      placeKartAt(this.player, 0.47, -18, 260);
      placeKartAt(this.karts[1], 0.485, 14, 250);
      placeKartAt(this.karts[2], 0.44, -30, 240);
      placeKartAt(this.karts[3], 0.425, 26, 235);
      this.karts.forEach((k) => { k.place = 1; });
      this.player.place = 2;
      this.karts[1].place = 1;
      this.karts[2].place = 3;
      this.karts[3].place = 4;
      this.player.lap = 2;
      this.standings = [this.karts[1], this.player, this.karts[2], this.karts[3]];
      if (shot === 'item') {
        this.player.item = 'boost';
        this.player.boost = 1.1;
        this.showMessage('TURBO!');
      } else {
        this.showMessage('LAP 2!');
      }
      // Freeze the action for a clean screenshot: keep rendering, but the
      // staged karts hold still until the player presses a key.
      this.staged = true;
    }
    if (shot === 'finish') {
      this.state = 'finished';
      this.player.finishTime = 148.24;
      this.player.place = 1;
      this.player.lap = 4;
      this.karts[1].finishTime = 150.91;
      this.karts[1].place = 2;
      this.karts[2].finishTime = 154.03;
      this.karts[2].place = 3;
      this.karts[3].finishTime = 159.47;
      this.karts[3].place = 4;
      this.karts.forEach((k) => { k.finished = true; });
      this.bestLap = 46.8;
      this.standings = [...this.karts];
      placeKartAt(this.player, 0.02, 0, 0);
      placeKartAt(this.karts[1], 0.99, 20, 0);
      placeKartAt(this.karts[2], 0.975, -20, 0);
      placeKartAt(this.karts[3], 0.96, 10, 0);
      // placeKartAt resets lap from the fraction: restore the finished state.
      this.raceTime = 148.24;
      this.player.lap = 3;
      this.staged = true;
    }
  }
}
