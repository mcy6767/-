// Low-poly living wayfinder wildlife: Snow Foxes (snow basin) and Luminous Sky Rays (desert & gobi basins).
(() => {
  'use strict';

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const modAng = a => Math.atan2(Math.sin(a), Math.cos(a));

  // Build crisp low-poly Snow Fox mesh (local -Z is forward, origin at paws).
  function buildFox(b) {
    const fur = '#eef6fa', shade = '#cfe2eb', glow = '#9af3e6', dark = '#243540', tip = '#ffffff';
    // Sleek torso & chest
    b.box(0, 0.42, 0.05, 0.34, 0.30, 0.72, fur);
    b.box(0, 0.44, -0.22, 0.36, 0.32, 0.28, tip);
    // Neck & pointed fox head + snout + nose
    b.beam([0, 0.48, -0.28], [0, 0.68, -0.44], 0.17, fur);
    b.box(0, 0.70, -0.50, 0.28, 0.24, 0.30, fur);
    b.box(0, 0.65, -0.68, 0.14, 0.12, 0.20, shade);
    b.box(0, 0.66, -0.78, 0.06, 0.06, 0.06, dark);
    // Tall pointed ears & glowing eyes
    for (const s of [-1, 1]) {
      b.tri([s * 0.06, 0.82, -0.44], [s * 0.15, 0.82, -0.44], [s * 0.13, 1.04, -0.48], fur);
      b.tri([s * 0.15, 0.82, -0.44], [s * 0.06, 0.82, -0.44], [s * 0.13, 1.04, -0.48], shade);
      b.box(s * 0.11, 0.72, -0.63, 0.04, 0.04, 0.03, glow);
      // Four slender paws
      b.beam([s * 0.11, 0.34, -0.24], [s * 0.12, 0.02, -0.26], 0.065, shade);
      b.beam([s * 0.11, 0.34, 0.28], [s * 0.12, 0.02, 0.30], 0.065, shade);
      b.box(s * 0.12, 0.01, -0.27, 0.08, 0.05, 0.10, dark);
      b.box(s * 0.12, 0.01, 0.29, 0.08, 0.05, 0.10, dark);
    }
    // Fluffy arched glowing-tipped tail
    b.beam([0, 0.46, 0.38], [0, 0.64, 0.66], 0.13, fur);
    b.beam([0, 0.64, 0.66], [0, 0.74, 0.92], 0.15, glow);
    b.beam([0, 0.74, 0.92], [0, 0.70, 1.08], 0.08, tip);
  }

  // Build graceful low-poly Luminous Sky Ray (manta-kite silhouette, local -Z forward).
  function buildRay(b) {
    const core = '#e7cf8e', wing = '#67d4c8', edge = '#b5fff1', tail = '#f5de9a';
    const nose = [0, 0.04, -1.05], midTop = [0, 0.20, -0.15], midBot = [0, -0.10, -0.15], rear = [0, 0.02, 0.85];
    for (const s of [-1, 1]) {
      const wMid = [s * 1.15, 0.10, -0.05], wTip = [s * 2.05, 0.18, 0.35], wBack = [s * 0.75, 0.02, 0.58];
      // Upper & lower diamond wing surfaces (double-sided for viewing from below and above)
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
    // Ribbon-like luminous tail streaming behind
    b.beam(rear, [0, -0.02, 1.75], 0.075, tail);
    b.beam([0, -0.02, 1.75], [0, 0.04, 2.55], 0.045, edge);
  }

  function buildMeshes(renderer) {
    return {
      fox: renderer.mesh(buildFox),
      ray: renderer.mesh(buildRay)
    };
  }

  function createState(world, terrain) {
    const foxRoute = [
      { x: -10, z: 6 },
      { x: -24, z: -20 },
      { x: -28, z: -40.5 }, // Snow updraft vent for Frozen Viaduct
      { x: -22, z: -60 },
      { x: -16, z: -74 },   // Observation Tower
      { x: -4, z: -104 },
      { x: 4, z: -132 }     // Neck 1 Prayer-Flag Gorge
    ];
    const foxStart = foxRoute[0];
    const foxes = [{
      x: foxStart.x, z: foxStart.z, y: terrain.height(foxStart.x, foxStart.z),
      yaw: Math.PI, wp: 0, state: 'wait', hopPhase: 0, idleLook: 0, route: foxRoute
    }];

    // Four graceful Sky Rays: two soaring over the 160m desert basin, two over the 152m gobi basin
    const rays = [
      { region: 'desert', cx: -28, cz: -222, rx: 32, rz: 24, alt: 7.5, speed: 0.24, phase: 0.4, x: -28, y: 12, z: -222, yaw: 0, bank: 0, tilt: 0, guideUntil: -10, gx: -12, gz: -264 },
      { region: 'desert', cx: 14, cz: -256, rx: 28, rz: 34, alt: 6.5, speed: -0.21, phase: 2.8, x: 14, y: 12, z: -256, yaw: 0, bank: 0, tilt: 0, guideUntil: -10, gx: 22, gz: -304 },
      { region: 'gobi', cx: 6, cz: -432, rx: 34, rz: 26, alt: 7.0, speed: 0.23, phase: 1.5, x: 6, y: 10, z: -432, yaw: 0, bank: 0, tilt: 0, guideUntil: -10, gx: -8, gz: -445 },
      { region: 'gobi', cx: -12, cz: -486, rx: 30, rz: 24, alt: 6.2, speed: -0.25, phase: 4.1, x: -12, y: 10, z: -486, yaw: 0, bank: 0, tilt: 0, guideUntil: -10, gx: -10, gz: -502 }
    ];
    for (const r of rays) r.y = terrain.height(r.x, r.z) + r.alt;

    return { foxes, rays };
  }

  function update(state, dt, ctx) {
    if (!state) return;
    const { player, world, terrain, scanAge, scanOrigin, clock, stage, particles, maxParticles } = ctx;

    // 1. Update Snow Fox wayfinder
    for (const fox of state.foxes) {
      const pDist = dist2D(fox, player);
      const scanHit = scanAge < 3.5 && Math.hypot(fox.x - scanOrigin[0], fox.z - scanOrigin[2]) < scanAge * 24 + 4;
      const target = fox.route[fox.wp];
      const tDist = dist2D(fox, target);

      if (fox.state === 'wait') {
        // Face player gently while waiting, then bound ahead when player approaches or scans!
        const toPlayer = Math.atan2(player.x - fox.x, fox.z - player.z);
        fox.yaw += modAng(toPlayer - fox.yaw) * (1 - Math.exp(-dt * 5));
        fox.hopPhase = Math.sin(clock * 3.2) * 0.03;
        if ((pDist < 22 || scanHit) && fox.wp < fox.route.length - 1) {
          fox.wp++;
          fox.state = 'run';
        }
      } else {
        const dx = target.x - fox.x, dz = target.z - fox.z;
        if (tDist < 1.6) {
          fox.state = 'wait';
        } else {
          const speed = pDist < 14 ? 11.2 : 8.6;
          const step = Math.min(tDist, speed * dt);
          fox.x += (dx / tDist) * step;
          fox.z += (dz / tDist) * step;
          const moveYaw = Math.atan2(dx, -dz);
          fox.yaw += modAng(moveYaw - fox.yaw) * (1 - Math.exp(-dt * 10));
          fox.hopPhase = Math.abs(Math.sin(clock * 11.5)) * 0.36;
          if (particles.length < maxParticles - 4 && Math.random() < dt * 14) {
            particles.push({
              x: fox.x + (Math.random() - 0.5) * 0.25, y: fox.y + 0.35, z: fox.z + (Math.random() - 0.5) * 0.25,
              vx: (Math.random() - 0.5) * 0.6, vy: 0.7 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.6,
              r: 0.68, g: 1.05, b: 1.0, size: 1.35, life: 0.85, age: 0, alpha: 0.78, grav: 0.2
            });
          }
        }
      }
      fox.y = terrain.height(fox.x, fox.z) + fox.hopPhase;
    }

    // 2. Update Luminous Sky Rays (desert & gobi aerial wayfinders)
    for (const r of state.rays) {
      const pDist = dist2D(r, player);
      const scanHit = scanAge < 3.5 && Math.hypot(r.x - scanOrigin[0], r.z - scanOrigin[2]) < scanAge * 26 + 8;
      if (pDist < 42 || scanHit) {
        r.guideUntil = clock + 5.5;
        // Pick active landmark beacon in the ray's realm
        if (r.region === 'desert') {
          const dest = stage < 2 ? (world.sundial && dist2D(player, world.sundial) > 25 ? world.sundial : world.relics[1]) : world.pass;
          r.gx = dest.x; r.gz = dest.z;
        } else {
          const dest = stage < 3 ? world.relics[2] : world.lastTrack;
          r.gx = dest.x; r.gz = dest.z;
        }
      }

      const prevX = r.x, prevZ = r.z, prevY = r.y;
      if (clock < r.guideUntil) {
        // Swoop gracefully toward the active realm landmark, then orbit near it
        const dx = r.gx - r.x, dz = r.gz - r.z, d = Math.hypot(dx, dz);
        const orbitAngle = clock * 0.9 + r.phase;
        const tx = r.gx + Math.cos(orbitAngle) * 10, tz = r.gz + Math.sin(orbitAngle) * 10;
        const gx = tx - r.x, gz = tz - r.z, gd = Math.max(0.1, Math.hypot(gx, gz));
        const spd = clamp(gd * 0.85, 6.5, 13.5);
        r.x += (gx / gd) * spd * dt;
        r.z += (gz / gd) * spd * dt;
        const wantY = terrain.height(r.x, r.z) + r.alt + Math.sin(clock * 1.9 + r.phase) * 1.2 + (d > 14 ? 1.5 : 0);
        r.y += (wantY - r.y) * (1 - Math.exp(-dt * 3));
      } else {
        const a = clock * r.speed + r.phase;
        const tx = r.cx + Math.cos(a) * r.rx, tz = r.cz + Math.sin(a) * r.rz;
        r.x += (tx - r.x) * (1 - Math.exp(-dt * 2.2));
        r.z += (tz - r.z) * (1 - Math.exp(-dt * 2.2));
        const wantY = terrain.height(r.x, r.z) + r.alt + Math.sin(clock * 1.4 + r.phase) * 1.5;
        r.y += (wantY - r.y) * (1 - Math.exp(-dt * 2.5));
      }

      const vx = r.x - prevX, vz = r.z - prevZ, vy = r.y - prevY;
      const horiz = Math.hypot(vx, vz);
      if (horiz > 0.001) {
        const targetYaw = Math.atan2(vx, -vz);
        const turn = modAng(targetYaw - r.yaw);
        r.yaw += turn * (1 - Math.exp(-dt * 6));
        r.bank += (clamp(-turn * 2.2, -0.42, 0.42) - r.bank) * (1 - Math.exp(-dt * 5));
        r.tilt += (clamp(vy / Math.max(0.05, horiz) * 0.65, -0.28, 0.28) - r.tilt) * (1 - Math.exp(-dt * 5));
      }
      if (pDist < 75 && particles.length < maxParticles - 4 && Math.random() < dt * (clock < r.guideUntil ? 16 : 6)) {
        particles.push({
          x: r.x + (Math.random() - 0.5) * 0.9, y: r.y - 0.1, z: r.z + (Math.random() - 0.5) * 0.9,
          vx: (Math.random() - 0.5) * 0.4, vy: -0.25, vz: (Math.random() - 0.5) * 0.4,
          r: 0.72, g: 1.08, b: 0.98, size: 1.6, life: 1.15, age: 0, alpha: 0.75, grav: 0.05
        });
      }
    }
  }

  function draw(state, meshes, renderer, clock, tod) {
    if (!state || !meshes) return;
    for (const fox of state.foxes) {
      renderer.draw(meshes.fox, tod >= 0.62 ? 4 : 6, [fox.x, fox.y, fox.z], -fox.yaw, 0, Math.sin(clock * 6) * 0.04);
    }
    for (const r of state.rays) {
      const mode = tod >= 0.55 ? 4 : 2;
      renderer.draw(meshes.ray, mode, [r.x, r.y, r.z], -r.yaw, r.tilt, r.bank + Math.sin(clock * 3.1 + r.phase) * 0.14);
    }
  }

  window.TracesWildlife = { buildMeshes, createState, update, draw };
})();
