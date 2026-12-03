// physics.js — one kart, arcade style: throttle and brake, steering that
// bites harder at low speed, drift on Shift that trades grip for a small
// boost when released, grass that drags, and a spin-out state for oil hits.

export const KART_HALF_LENGTH = 16;
export const KART_HALF_WIDTH = 11;

export class Kart {
  constructor(name, color, accent, isPlayer) {
    this.name = name;
    this.color = color;
    this.accent = accent;
    this.isPlayer = isPlayer;
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.speed = 0;
    this.maxSpeed = 340;
    this.accel = 260;
    this.steer = 0;
    this.drifting = false;
    this.driftTime = 0;
    this.driftBoost = 0;
    this.spin = 0; // seconds of spin-out left
    this.boost = 0; // seconds of boost left
    this.shield = 0; // seconds of shield left
    this.item = null; // 'boost' | 'oil' | 'shield'
    this.offTrack = false;
    this.progress = 0; // metres along the track this lap
    this.lap = 1;
    this.finished = false;
    this.finishTime = 0;
    this.place = 0;
    this.wrongWay = false;
    this.sparks = 0; // visual drift sparks timer
  }

  placeAt(x, y, angle) {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.speed = 0;
  }

  get speedKmh() {
    return Math.round(Math.abs(this.speed) * 0.55);
  }

  update(dt, input, onTrack) {
    this.offTrack = !onTrack;
    if (this.spin > 0) {
      this.spin -= dt;
      this.angle += dt * 9;
      this.speed *= 1 - 2.2 * dt;
      this.x += Math.cos(this.angle) * this.speed * dt;
      this.y += Math.sin(this.angle) * this.speed * dt;
      return;
    }
    const forward = input.up ? 1 : input.down ? -0.55 : 0;
    let target = this.maxSpeed;
    if (this.boost > 0) {
      this.boost -= dt;
      target *= 1.55;
    }
    if (this.offTrack) target *= 0.45;
    if (this.driftBoost > 0) {
      this.driftBoost -= dt;
      target *= 1.18;
    }
    if (forward > 0) {
      this.speed += this.accel * forward * dt * (this.speed < target ? 1 : 0.15);
    } else if (forward < 0) {
      this.speed += this.accel * forward * dt;
      if (this.speed < -120) this.speed = -120;
    } else {
      this.speed -= this.speed * 0.9 * dt;
      if (Math.abs(this.speed) < 4) this.speed = 0;
    }
    if (this.speed > target) this.speed = Math.max(target, this.speed - 320 * dt);
    if (this.speed < -140) this.speed = -140;

    // Steering: sharper when slow, looser at top speed; drift locks the
    // slide and charges a boost.
    const speedFactor = Math.max(0.35, 1 - Math.abs(this.speed) / (this.maxSpeed * 1.9));
    const wantDrift = input.drift && Math.abs(this.speed) > 120 && (input.left || input.right);
    if (wantDrift && !this.drifting) {
      this.drifting = true;
      this.driftTime = 0;
    }
    if (wantDrift) {
      this.driftTime += dt;
      this.sparks = 0.12;
    } else if (this.drifting) {
      this.drifting = false;
      if (this.driftTime > 0.55) this.driftBoost = Math.min(1.4, 0.5 + this.driftTime * 0.5);
      this.driftTime = 0;
    }
    const steerRate = 2.6 * speedFactor * (this.drifting ? 1.45 : 1);
    const dir = this.speed >= 0 ? 1 : -1;
    if (input.left) this.angle -= steerRate * dt * dir;
    if (input.right) this.angle += steerRate * dt * dir;
    if (this.sparks > 0) this.sparks -= dt;
    if (this.shield > 0) this.shield -= dt;

    const driftSlide = this.drifting ? 0.35 : 0;
    const slideAngle = this.angle + (input.left ? -driftSlide : input.right ? driftSlide : 0);
    this.x += Math.cos(slideAngle) * this.speed * dt;
    this.y += Math.sin(slideAngle) * this.speed * dt;
  }

  hitOil() {
    if (this.shield > 0) {
      this.shield = 0;
      return 'blocked';
    }
    if (this.spin <= 0) this.spin = 1.1;
    return 'spun';
  }

  useBoost() {
    this.boost = 1.25;
  }

  useShield() {
    this.shield = 9;
  }
}

// Soft circle push-apart so karts bump instead of passing through each other.
export function separateKarts(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 30;
  if (d > 0.01 && d < min) {
    const push = (min - d) / 2;
    const nx = dx / d;
    const ny = dy / d;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;
    const avg = (a.speed + b.speed) / 2;
    a.speed = avg * 0.92;
    b.speed = avg * 0.92;
  }
}
