// particles.js — fireflies drifting over the hedges and bursts of sparks
// when something good happens. Pure decoration; never blocks the route.

export class ParticleField {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.sparks = [];
    this.fireflies = [];
    for (let i = 0; i < 42; i++) this.fireflies.push(this.newFirefly(true));
  }

  newFirefly(anywhere = false) {
    return {
      x: Math.random() * this.width,
      y: anywhere ? Math.random() * this.height : this.height + 6,
      phase: Math.random() * Math.PI * 2,
      speed: 4 + Math.random() * 9,
      drift: 6 + Math.random() * 14,
      size: 1.1 + Math.random() * 1.9,
    };
  }

  /** A burst of lantern sparks at a point (pickups, the gate, a win). */
  burst(x, y, { count = 22, colour = '#ffd98a', speed = 130, life = 0.8, size = 2.6 } = {}) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + Math.random() * 0.85);
      this.sparks.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 34,
        age: 0,
        life: life * (0.55 + Math.random() * 0.7),
        colour,
        size: size * (0.5 + Math.random()),
      });
    }
  }

  update(dt, time) {
    for (const f of this.fireflies) {
      f.y -= f.speed * dt;
      f.x += Math.sin(time * 0.7 + f.phase) * f.drift * dt;
      if (f.y < -8) Object.assign(f, this.newFirefly());
      if (f.x < -8) f.x = this.width + 8;
      if (f.x > this.width + 8) f.x = -8;
    }
    this.sparks = this.sparks.filter((s) => (s.age += dt) < s.life);
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 1 - 2.4 * dt;
      s.vy = s.vy * (1 - 2.4 * dt) - 26 * dt;
    }
  }

  drawFireflies(ctx, time) {
    ctx.save();
    for (const f of this.fireflies) {
      const glow = 0.35 + 0.65 * Math.max(0, Math.sin(time * 1.6 + f.phase));
      ctx.globalAlpha = 0.55 * glow;
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawSparks(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.max(0, 1 - s.age / s.life);
      ctx.fillStyle = s.colour;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
