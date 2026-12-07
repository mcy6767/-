// Living ambient desert/alpine wildlife with natural habits and organic reactions to the player.
(() => {
  'use strict';

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const modAng = a => Math.atan2(Math.sin(a), Math.cos(a));

  // Low-poly Snow Fox mesh (local -Z forward, origin at paws).
  function buildFox(b) {
    const fur = '#eef6fa', shade = '#cfe2eb', glow = '#9af3e6', dark = '#243540', tip = '#ffffff';
    b.box(0, 0.42, 0.05, 0.34, 0.30, 0.72, fur);
    b.box(0, 0.44, -0.22, 0.36, 0.32, 0.28, tip);
    b.beam([0, 0.48, -0.28], [0, 0.68, -0.44], 0.17, fur);
    b.box(0, 0.70, -0.50, 0.28, 0.24, 0.30, fur);
    b.box(0, 0.65, -0.68, 0.14, 0.12, 0.20, shade);
    b.box(0, 0.66, -0.78, 0.06, 0.06, 0.06, dark);
    for (const s of [-1, 1]) {
      b.tri([s * 0.06, 0.82, -0.44], [s * 0.15, 0.82, -0.44], [s * 0.13, 1.04, -0.48], fur);
      b.tri([s * 0.15, 0.82, -0.44], [s * 0.06, 0.82, -0.44], [s * 0.13, 1.04, -0.48], shade);
      b.box(s * 0.11, 0.72, -0.63, 0.04, 0.04, 0.03, glow);
      b.beam([s * 0.11, 0.34, -0.24], [s * 0.12, 0.02, -0.26], 0.065, shade);
      b.beam([s * 0.11, 0.34, 0.28], [s * 0.12, 0.02, 0.30], 0.065, shade);
      b.box(s * 0.12, 0.01, -0.27, 0.08, 0.05, 0.10, dark);
      b.box(s * 0.12, 0.01, 0.29, 0.08, 0.05, 0.10, dark);
    }
    b.beam([0, 0.46, 0.38], [0, 0.64, 0.66], 0.13, fur);
    b.beam([0, 0.64, 0.66], [0, 0.74, 0.92], 0.15, glow);
    b.beam([0, 0.74, 0.92], [0, 0.70, 1.08], 0.08, tip);
  }

  // Graceful low-poly Sky Ray (manta-kite silhouette, local -Z forward).
  function buildRay(b) {
    const core = '#e7cf8e', wing = '#67d4c8', edge = '#b5fff1', tail = '#f5de9a';
    const nose = [0, 0.04, -1.05], midTop = [0, 0.20, -0.15], midBot = [0, -0.10, -0.15], rear = [0, 0.02, 0.85];
    for (const s of [-1, 1]) {
      const wMid = [s * 1.15, 0.10, -0.05], wTip = [s * 2.05, 0.18, 0.35], wBack = [s * 0.75, 0.02, 0.58];
      b.tri(nose, midTop, wMid, core);
      b.tri(nose, wMid, midTop, core);
      b.tri(midTop, rear, wBack, wing);
      b.tri(midTop, wBack, rear, wing);
      b.tri(midTop, wBack, wMid, wing);
      b.tri(midTop, wMid, wBack, wing);
      b.tri(wMid, wBack, wTip, edge);
      b.tri(wMid, wTip, wBack, edge);
      b.tri(nose, wMid, midBot, wing);
      b.tri(midBot, wMid, rear, core);
    }
    b.beam(rear, [0, -0.02, 1.75], 0.075, tail);
    b.beam([0, -0.02, 1.75], [0, 0.04, 2.55], 0.045, edge);
  }

  function buildMeshes(renderer) {
    return { fox: renderer.mesh(buildFox), ray: renderer.mesh(buildRay) };
  }

  function createState(world, terrain) {
    // Two Snow Foxes with home territories in the 140m snow basin
    const foxes = [
      { homeX: -12, homeZ: 4, radius: 18, x: -12, z: 4, y: 0, yaw: 0.4, tx: -18, tz: -2, state: 'roam', timer: 3.5, hop: 0, tilt: 0, bank: 0, seed: 1.1 },
      { homeX: 18, homeZ: -64, radius: 22, x: 18, z: -64, y: 0, yaw: -1.2, tx: 12, tz: -72, state: 'rest', timer: 4.0, hop: 0, tilt: 0, bank: 0, seed: 2.7 }
    ];
    for (const f of foxes) f.y = terrain.height(f.x, f.z);

    // Five free-soaring Sky Rays: high thermals by day, low glowing drift by night, accompany gliding players
    const rays = [
      { cx: -32, cz: -222, rx: 36, rz: 28, dayAlt: 12.0, nightAlt: 5.2, speed: 0.20, phase: 0.3, x: -32, y: 15, z: -222, yaw: 0, bank: 0, tilt: 0, rollUntil: -10, side: -1 },
      { cx: 14, cz: -252, rx: 34, rz: 36, dayAlt: 10.5, nightAlt: 4.8, speed: -0.18, phase: 2.2, x: 14, y: 14, z: -252, yaw: 0, bank: 0, tilt: 0, rollUntil: -10, side: 1 },
      { cx: -10, cz: -188, rx: 28, rz: 22, dayAlt: 13.0, nightAlt: 6.0, speed: 0.24, phase: 4.6, x: -10, y: 16, z: -188, yaw: 0, bank: 0, tilt: 0, rollUntil: -10, side: -1 },
      { cx: 8, cz: -438, rx: 38, rz: 30, dayAlt: 11.5, nightAlt: 5.0, speed: 0.21, phase: 1.4, x: 8, y: 13, z: -438, yaw: 0, bank: 0, tilt: 0, rollUntil: -10, side: 1 },
      { cx: -14, cz: -486, rx: 34, rz: 28, dayAlt: 9.8, nightAlt: 4.4, speed: -0.23, phase: 3.7, x: -14, y: 12, z: -486, yaw: 0, bank: 0, tilt: 0, rollUntil: -10, side: -1 }
    ];
    for (const r of rays) r.y = terrain.height(r.x, r.z) + r.dayAlt;

    return { foxes, rays };
  }

  function update(state, dt, ctx) {
    if (!state) return;
    const { player, terrain, tod, scanAge, scanOrigin, clock, particles, maxParticles, hasApple, hasBluePowder } = ctx;
    const playerSpeed = Math.hypot(player.vx || 0, player.vz || 0);

    // 1. Snow Fox natural habits + Peace Apple attraction & joyful celebration!
    for (const fox of state.foxes) {
      const pDist = dist2D(fox, player);
      const scanHit = scanAge < 3.5 && Math.hypot(fox.x - scanOrigin[0], fox.z - scanOrigin[2]) < scanAge * 24 + 4;
      fox.timer -= dt;

      if (fox.happyUntil && clock < fox.happyUntil) {
        fox.state = 'happy';
        fox.yaw += dt * 5.2;
        fox.hop = Math.abs(Math.sin(clock * 12)) * 0.42;
        fox.bank = Math.sin(clock * 10) * 0.18;
        fox.tilt = -0.12;
        fox.y = terrain.height(fox.x, fox.z) + fox.hop;
        if (particles.length < maxParticles - 4 && Math.random() < dt * 18) {
          particles.push({
            x: fox.x + (Math.random() - 0.5) * 0.4, y: fox.y + 0.55, z: fox.z + (Math.random() - 0.5) * 0.4,
            vx: (Math.random() - 0.5) * 1.2, vy: 1.8 + Math.random() * 1.0, vz: (Math.random() - 0.5) * 1.2,
            r: 1.05, g: 0.72, b: 0.78, size: 1.6, life: 0.9, age: 0, alpha: 0.9, grav: 1.2
          });
        }
        continue;
      }

      // Holding a Peace Apple attracts foxes within 28m instead of startling them!
      if (hasApple && pDist < 28) {
        fox.state = 'attracted';
        fox.tx = player.x;
        fox.tz = player.z;
        if (pDist > 2.3) {
          const dx = player.x - fox.x, dz = player.z - fox.z;
          const step = Math.min(pDist - 2.1, 7.8 * dt);
          fox.x += (dx / pDist) * step;
          fox.z += (dz / pDist) * step;
          const moveYaw = Math.atan2(dx, -dz);
          fox.yaw += modAng(moveYaw - fox.yaw) * (1 - Math.exp(-dt * 10));
          fox.hop = Math.abs(Math.sin(clock * 11 + fox.seed)) * 0.24;
          fox.bank = 0;
          fox.tilt = 0.05;
        } else {
          const toPlayer = Math.atan2(player.x - fox.x, fox.z - player.z);
          fox.yaw += modAng(toPlayer - fox.yaw) * (1 - Math.exp(-dt * 8));
          fox.hop = Math.abs(Math.sin(clock * 6.5 + fox.seed)) * 0.14;
          fox.bank = Math.sin(clock * 4.5 + fox.seed) * 0.16;
          fox.tilt = -0.10;
        }
        fox.y = terrain.height(fox.x, fox.z) + fox.hop;
        continue;
      }

      // Natural player proximity reactions when NOT holding a Peace Apple
      if (pDist < 7.5 || (pDist < 12 && playerSpeed > 7.5)) {
        // Startled: dash gracefully away to a safe distance within territory
        if (fox.state !== 'flee') {
          const awayX = fox.x - player.x, awayZ = fox.z - player.z;
          const len = Math.max(0.1, Math.hypot(awayX, awayZ));
          const sidestep = Math.sin(clock * 2.1 + fox.seed) * 0.45;
          const nx = awayX / len - (awayZ / len) * sidestep;
          const nz = awayZ / len + (awayX / len) * sidestep;
          const nlen = Math.max(0.1, Math.hypot(nx, nz));
          fox.tx = clamp(fox.x + (nx / nlen) * 16, fox.homeX - fox.radius, fox.homeX + fox.radius);
          fox.tz = clamp(fox.z + (nz / nlen) * 16, fox.homeZ - fox.radius, fox.homeZ + fox.radius);
          fox.state = 'flee';
          fox.timer = 2.6;
        }
      } else if (pDist < 18 && fox.state !== 'flee') {
        // Curious: pause and watch the traveler attentively, tilting head slightly
        fox.state = 'curious';
        fox.timer = 1.6;
      } else if (fox.timer <= 0) {
        if (fox.state === 'rest' || fox.state === 'curious' || fox.state === 'flee') {
          const ang = (clock * 1.37 + fox.seed * 3.1) % (Math.PI * 2);
          const rad = (0.35 + 0.65 * Math.abs(Math.sin(clock + fox.seed))) * fox.radius;
          fox.tx = fox.homeX + Math.cos(ang) * rad;
          fox.tz = fox.homeZ + Math.sin(ang) * rad;
          fox.state = 'roam';
          fox.timer = 5.5;
        } else {
          fox.state = 'rest';
          fox.timer = 3.2 + Math.abs(Math.sin(clock + fox.seed)) * 3.5;
        }
      }

      if (fox.state === 'curious' || fox.state === 'rest') {
        const targetYaw = fox.state === 'curious'
          ? Math.atan2(player.x - fox.x, fox.z - player.z)
          : fox.yaw + Math.sin(clock * 0.8 + fox.seed) * 0.015;
        fox.yaw += modAng(targetYaw - fox.yaw) * (1 - Math.exp(-dt * 5.5));
        fox.hop = scanHit || (player.gliding && pDist < 24) ? Math.abs(Math.sin(clock * 9)) * 0.28 : Math.sin(clock * 2.4 + fox.seed) * 0.015;
        fox.bank = fox.state === 'curious' ? Math.sin(clock * 2.2 + fox.seed) * 0.14 : 0;
        fox.tilt = fox.state === 'rest' ? -0.10 : 0;
      } else {
        const dx = fox.tx - fox.x, dz = fox.tz - fox.z, d = Math.hypot(dx, dz);
        if (d < 1.2) {
          fox.state = pDist < 19 ? 'curious' : 'rest';
          fox.timer = 2.8;
        } else {
          const speed = fox.state === 'flee' ? 10.2 : 4.2;
          const step = Math.min(d, speed * dt);
          fox.x += (dx / d) * step;
          fox.z += (dz / d) * step;
          const moveYaw = Math.atan2(dx, -dz);
          fox.yaw += modAng(moveYaw - fox.yaw) * (1 - Math.exp(-dt * 9));
          fox.hop = Math.abs(Math.sin(clock * (fox.state === 'flee' ? 12.5 : 7.0) + fox.seed)) * (fox.state === 'flee' ? 0.34 : 0.11);
          fox.bank = 0;
          fox.tilt = fox.state === 'flee' ? 0.08 : 0.03;
          if (fox.state === 'flee' && particles.length < maxParticles - 4 && Math.random() < dt * 12) {
            particles.push({
              x: fox.x, y: fox.y + 0.18, z: fox.z,
              vx: (Math.random() - 0.5) * 0.8, vy: 0.6 + Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.8,
              r: 0.88, g: 0.96, b: 1.0, size: 1.2, life: 0.65, age: 0, alpha: 0.68, grav: 1.4
            });
          }
        }
      }
      fox.y = terrain.height(fox.x, fox.z) + fox.hop;
    }

    // 2. Sky Rays natural habits: high thermals by day, low glowing drift by night, playful glide accompaniment
    const nightMix = clamp((tod - 0.35) / 0.45, 0, 1);
    for (const r of state.rays) {
      const pDist = dist2D(r, player);
      const scanHit = scanAge < 3.5 && Math.hypot(r.x - scanOrigin[0], r.z - scanOrigin[2]) < scanAge * 26 + 8;
      if (scanHit && clock > r.rollUntil) r.rollUntil = clock + 1.6;

      const prevX = r.x, prevZ = r.z, prevY = r.y;
      const attractedByPowder = !!hasBluePowder && pDist < 68;
      r.attracted = attractedByPowder;
      const accompanying = !attractedByPowder && player.gliding && pDist < 28;
      if (attractedByPowder) {
        // Swoop down from the sky and circle closely at shoulder height around the traveler holding Blue Powder!
        const orbAng = clock * 1.35 + r.phase;
        const tx = player.x + Math.cos(orbAng) * 2.55;
        const tz = player.z + Math.sin(orbAng) * 2.55;
        const ty = player.y + 1.55 + Math.sin(clock * 2.8 + r.phase) * 0.28;
        r.x += (tx - r.x) * (1 - Math.exp(-dt * 3.4));
        r.z += (tz - r.z) * (1 - Math.exp(-dt * 3.4));
        r.y += (ty - r.y) * (1 - Math.exp(-dt * 3.6));
      } else if (accompanying) {
        // Playfully cruise alongside the gliding traveler's wingtip!
        const sn = Math.sin(player.yaw), cs = Math.cos(player.yaw);
        const tx = player.x + cs * r.side * 5.2 + sn * 3.5;
        const tz = player.z + sn * r.side * 5.2 - cs * 3.5;
        const ty = player.y + 1.4 + Math.sin(clock * 2.5 + r.phase) * 0.8;
        r.x += (tx - r.x) * (1 - Math.exp(-dt * 2.8));
        r.z += (tz - r.z) * (1 - Math.exp(-dt * 2.8));
        r.y += (ty - r.y) * (1 - Math.exp(-dt * 3.0));
      } else {
        const a = clock * r.speed + r.phase;
        const tx = r.cx + Math.cos(a) * r.rx, tz = r.cz + Math.sin(a) * r.rz;
        r.x += (tx - r.x) * (1 - Math.exp(-dt * 1.8));
        r.z += (tz - r.z) * (1 - Math.exp(-dt * 1.8));
        const baseAlt = r.dayAlt * (1 - nightMix) + r.nightAlt * nightMix;
        const reactLift = pDist < 18 ? 2.4 : 0;
        const wantY = terrain.height(r.x, r.z) + baseAlt + reactLift + Math.sin(clock * 1.3 + r.phase) * 1.6;
        r.y += (wantY - r.y) * (1 - Math.exp(-dt * 2.2));
      }

      const vx = r.x - prevX, vz = r.z - prevZ, vy = r.y - prevY;
      const horiz = Math.hypot(vx, vz);
      if (horiz > 0.001) {
        const targetYaw = Math.atan2(vx, -vz);
        const turn = modAng(targetYaw - r.yaw);
        r.yaw += turn * (1 - Math.exp(-dt * 5.5));
        const extraRoll = clock < r.rollUntil ? Math.sin((r.rollUntil - clock) * 3.9) * 0.75 : 0;
        r.bank += (clamp(-turn * 2.0 + extraRoll, -0.85, 0.85) - r.bank) * (1 - Math.exp(-dt * 5));
        r.tilt += (clamp(vy / Math.max(0.05, horiz) * 0.6, -0.28, 0.28) - r.tilt) * (1 - Math.exp(-dt * 5));
      }
      if (pDist < 70 && particles.length < maxParticles - 4 && Math.random() < dt * (attractedByPowder ? 16 : accompanying || nightMix > 0.5 ? 10 : 4)) {
        particles.push({
          x: r.x + (Math.random() - 0.5) * 0.9, y: r.y - 0.1, z: r.z + (Math.random() - 0.5) * 0.9,
          vx: (Math.random() - 0.5) * 0.3, vy: -0.2, vz: (Math.random() - 0.5) * 0.3,
          r: attractedByPowder ? 0.35 : 0.72, g: attractedByPowder ? 0.92 : 1.06, b: attractedByPowder ? 1.2 : 0.98,
          size: 1.45, life: 1.0, age: 0, alpha: 0.72, grav: 0.04
        });
      }
    }
  }

  function draw(state, meshes, renderer, clock, tod) {
    if (!state || !meshes) return;
    for (const fox of state.foxes) {
      renderer.draw(meshes.fox, tod >= 0.65 ? 4 : 6, [fox.x, fox.y, fox.z], -fox.yaw, fox.tilt || 0, (fox.bank || 0) + Math.sin(clock * 5 + fox.seed) * 0.03);
    }
    for (const r of state.rays) {
      const mode = tod >= 0.52 ? 4 : 2;
      renderer.draw(meshes.ray, mode, [r.x, r.y, r.z], -r.yaw, r.tilt, r.bank + Math.sin(clock * 2.9 + r.phase) * 0.14);
    }
  }

  window.TracesWildlife = { buildMeshes, createState, update, draw };
})();
