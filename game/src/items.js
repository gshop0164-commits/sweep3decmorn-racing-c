// items.js — the power-up system: floating crates on the racing line,
// three items (Turbo boost, Oil Slick dropped behind, Shield that eats one
// oil hit), plus the slicks themselves lying on the asphalt.

export const ITEM_TYPES = ['boost', 'oil', 'shield'];

export function randomItem() {
  return ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)];
}

export class ItemBox {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.active = true;
    this.respawn = 0;
    this.bob = Math.random() * Math.PI * 2;
  }

  update(dt) {
    this.bob += dt * 3;
    if (!this.active) {
      this.respawn -= dt;
      if (this.respawn <= 0) this.active = true;
    }
  }

  tryCollect(kart) {
    if (!this.active || kart.item) return false;
    const dx = kart.x - this.x;
    const dy = kart.y - this.y;
    if (dx * dx + dy * dy < 34 * 34) {
      kart.item = randomItem();
      this.active = false;
      this.respawn = 6;
      return true;
    }
    return false;
  }
}

export class OilSlick {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.age = 0;
    this.life = 14;
  }

  update(dt) {
    this.age += dt;
  }

  get dead() {
    return this.age > this.life;
  }

  tryHit(kart) {
    if (kart.spin > 0) return false;
    const dx = kart.x - this.x;
    const dy = kart.y - this.y;
    if (dx * dx + dy * dy < 26 * 26) {
      kart.hitOil();
      return true;
    }
    return false;
  }
}

// Use the kart's held item: boost fires at once, oil drops behind the kart,
// shield wraps it. Returns a short label for the floating HUD text.
export function useItem(kart, slicks) {
  if (!kart.item) return null;
  const kind = kart.item;
  kart.item = null;
  if (kind === 'boost') {
    kart.useBoost();
    return 'TURBO!';
  }
  if (kind === 'shield') {
    kart.useShield();
    return 'SHIELD UP!';
  }
  const bx = kart.x - Math.cos(kart.angle) * 26;
  const by = kart.y - Math.sin(kart.angle) * 26;
  slicks.push(new OilSlick(bx, by));
  return 'OIL DROPPED!';
}
