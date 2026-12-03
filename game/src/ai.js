// ai.js — rival kart drivers: each follows the centreline with its own
// lateral offset and target speed, brakes for tight corners, rubber-bands
// a little toward the player, and fires its held item when it makes sense.

import { pointAt, TRACK } from './track.js';

export class AiDriver {
  constructor(kart, skill) {
    this.kart = kart;
    this.skill = skill; // 0..1, higher is faster and braver
    this.offset = (Math.random() - 0.5) * 56;
    this.offsetTarget = this.offset;
    this.retarget = 0;
    this.useTimer = 2 + Math.random() * 4;
    this.lookAhead = 150 + skill * 120;
  }

  // Corner sharpness ahead: 0 on a straight, 1 on a hairpin.
  cornerAhead(distance, ahead) {
    const a = pointAt(distance + ahead * 0.5).angle;
    const b = pointAt(distance + ahead).angle;
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return Math.min(1, Math.abs(diff) * 2.2);
  }

  drive(dt, distance, lateral, onTrack) {
    const kart = this.kart;
    this.retarget -= dt;
    if (this.retarget <= 0) {
      this.retarget = 1.5 + Math.random() * 2;
      this.offsetTarget = (Math.random() - 0.5) * 56;
    }
    this.offset += (this.offsetTarget - this.offset) * Math.min(1, dt * 1.5);

    const look = pointAt(distance + this.lookAhead);
    const targetX = look.x + Math.cos(look.angle + Math.PI / 2) * this.offset;
    const targetY = look.y + Math.sin(look.angle + Math.PI / 2) * this.offset;
    const wantAngle = Math.atan2(targetY - kart.y, targetX - kart.x);
    let diff = wantAngle - kart.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    // Rubber-band: fall behind and the rival finds a little extra pace.
    const corner = this.cornerAhead(distance, this.lookAhead);
    let pace = 0.86 + this.skill * 0.1 - corner * 0.22;
    if (kart.place >= 3) pace += 0.05;
    if (kart.place === 1) pace -= 0.03;
    kart.maxSpeed = 340 * pace;

    const input = {
      up: Math.abs(diff) < 2.2,
      down: corner > 0.62 && kart.speed > 200,
      left: diff < -0.06,
      right: diff > 0.06,
      drift: false,
    };
    if (Math.abs(lateral) > 52) input.up = true; // cut back to the road
    kart.update(dt, input, onTrack);

    // Fire items: boost on a straight, oil when someone is right behind.
    this.useTimer -= dt;
    if (this.useTimer <= 0 && kart.item) {
      this.useTimer = 2.5 + Math.random() * 4;
      if (kart.item === 'boost' && corner < 0.25) return 'boost';
      if (kart.item === 'oil') return 'oil';
      if (kart.item === 'shield') return 'shield';
    }
    return null;
  }
}

