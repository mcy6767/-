// High-detail low-poly wind-eroded frontier expedition landmarks, traveler, and relics. Y is up.
(() => {
  'use strict';

  const tau = Math.PI * 2;
  const stone = ['#738289', '#85949b', '#96a5ab', '#5d6b72'];
  const gobiStone = ['#8f6353', '#a6765d', '#b88b6e', '#734d44'];
  const sandstone = ['#c49166', '#dbb182', '#9e6d4f', '#e7c698'];
  const timber = ['#5f4532', '#75563e', '#493426'];
  const verdigris = ['#3c7d7c', '#539e99', '#2b5d5e'];
  const snow = '#e7f3f4';
  const snowShade = '#cfe3e8';
  const brass = '#d3974b';
  const brassBright = '#f0cd82';
  const slate = '#3e494d';
  const canvas = '#ccc3ad';
  const canvasShade = '#b0a790';

  function block(world, x, z, radius, height = 9) {
    if (typeof world.block === 'function') world.block(x, z, radius, height);
  }

  // Oriented box anchored at bottom-center (x, y, z) with yaw (Y), tilt (X), and bank (Z).
  function tiltedBox(b, x, y, z, w, h, d, color, yaw = 0, tilt = 0, bank = 0) {
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const st = Math.sin(tilt), ct = Math.cos(tilt);
    const sb = Math.sin(bank), cb = Math.cos(bank);
    const p = (i, j, k) => {
      const lx = i * w, ly = j * h, lz = k * d;
      const bx = lx * cb - ly * sb, by = lx * sb + ly * cb, bz = lz;
      const ty = by * ct - bz * st, tz = by * st + bz * ct, tx = bx;
      return [x + tx * cy + tz * sy, y + ty, z - tx * sy + tz * cy];
    };
    const a = p(-.5, 0, -.5), c = p(.5, 0, -.5), e = p(.5, 0, .5), f = p(-.5, 0, .5);
    const A = p(-.5, 1, -.5), C = p(.5, 1, -.5), E = p(.5, 1, .5), F = p(-.5, 1, .5);
    b.quad(a, A, C, c, color);
    b.quad(c, C, E, e, color);
    b.quad(e, E, F, f, color);
    b.quad(f, F, A, a, color);
    b.quad(A, F, E, C, color);
    b.quad(a, c, e, f, color);
  }

  // Flared polygonal roof with upturned eaves, finial boss, and windward snow option.
  function observatoryRoof(b, x, y, z, rBase, h, sides, roofColors, snowed = false) {
    const tiers = [
      [0, rBase, roofColors[0]],
      [0.34, rBase * 0.72, roofColors[1]],
      [0.72, rBase * 0.38, roofColors[0]],
      [1.0, 0.14, roofColors[2]]
    ];
    let prev;
    for (let t = 0; t < tiers.length; t++) {
      const [lv, rad, col] = tiers[t];
      const ring = Array.from({ length: sides }, (_, i) => {
        const a = (i + 0.5) * tau / sides;
        return [x + Math.cos(a) * rad, y + h * lv, z + Math.sin(a) * rad];
      });
      if (prev) {
        for (let i = 0; i < sides; i++) {
          const j = (i + 1) % sides;
          const a = (i + 0.5) * tau / sides;
          const windward = snowed && (Math.cos(a) < 0.15 || Math.sin(a) < 0.15);
          const faceCol = windward && t > 0 ? (i % 2 ? snow : snowShade) : col;
          b.quad(prev[i], ring[i], ring[j], prev[j], faceCol);
        }
      }
      prev = ring;
    }
    const peak = [x, y + h + 0.22, z];
    for (let i = 0; i < sides; i++) b.tri(peak, prev[(i + 1) % sides], prev[i], brass);
  }

  // Hammered-bronze tripod fire bowl for desert gate & beacons.
  function brazier(b, x, y, z, rimH = 0.56) {
    b.column(x, y - 0.12, z, 0.54, 0.44, 0.14, 12, sandstone[2]);
    for (let i = 0; i < 3; i++) {
      const a = tau * i / 3 + 0.35;
      b.beam([x + Math.cos(a) * 0.38, y + 0.02, z + Math.sin(a) * 0.38],
        [x + Math.cos(a) * 0.24, y + rimH - 0.16, z + Math.sin(a) * 0.24], 0.065, '#473830');
    }
    b.column(x, y + rimH - 0.22, z, 0.20, 0.42, 0.16, 12, '#6d4c36');
    b.column(x, y + rimH - 0.06, z, 0.42, 0.47, 0.07, 12, brass);
    b.column(x, y + rimH - 0.05, z, 0.34, 0.34, 0.04, 12, '#281f1b');
  }

  // Spoked wooden wagon wheel.
  function wagonWheel(b, cx, cy, cz, r, yaw, tilt, woodCol, rimCol) {
    const n = 10;
    const pt = (ang, rad, off) => {
      const lx = Math.cos(ang) * rad, ly = Math.sin(ang) * rad, lz = off;
      const st = Math.sin(tilt), ct = Math.cos(tilt), sy = Math.sin(yaw), cyw = Math.cos(yaw);
      const ty = ly * ct - lz * st, tz = ly * st + lz * ct;
      return [cx + lx * cyw + tz * sy, cy + ty, cz - lx * sy + tz * cyw];
    };
    b.column(cx, cy - 0.06, cz, 0.10, 0.10, 0.12, 8, rimCol, yaw);
    for (let i = 0; i < n; i++) {
      const a0 = tau * i / n, a1 = tau * (i + 1) / n;
      b.beam(pt(a0, r, 0), pt(a1, r, 0), 0.065, rimCol);
      if (i % 2 === 0) b.beam([cx, cy, cz], pt(a0, r * 0.92, 0), 0.042, woodCol);
    }
  }

  // Swaying notched pennant / prayer-flag helper for buildFoliage.
  function pennant(b, origin, dirX, dirZ, len, h0, h1, cols, rows, colors, trimCol, phaseBase, notched = true) {
    const pt = (u, v) => {
      const taper = h0 + (h1 - h0) * u;
      const center = origin[1] + h0 * 0.5 - u * 0.14;
      const notch = notched && u > 0.76 ? Math.abs(v - 0.5) * 0.36 : 0;
      const dist = len * (u - notch);
      return [origin[0] + dirX * dist, center + (v - 0.5) * taper, origin[2] + dirZ * dist + Math.sin(u * 2.6) * 0.08];
    };
    for (let i = 0; i < cols; i++) {
      const u0 = i / cols, u1 = (i + 1) / cols;
      for (let j = 0; j < rows; j++) {
        const v0 = j / rows, v1 = (j + 1) / rows;
        const p00 = pt(u0, v0), p10 = pt(u1, v0), p11 = pt(u1, v1), p01 = pt(u0, v1);
        const isTrim = trimCol && (j === 0 || j === rows - 1);
        const isStripe = !isTrim && notched && i >= 2 && i <= 3;
        const col = isTrim ? trimCol : isStripe ? '#efe6cf' : colors[(i + j) % colors.length];
        if (b.setSway) b.setSway([u0, u1, u1], phaseBase + u0 * 2.0);
        b.tri(p00, p10, p11, col);
        if (b.setSway) b.setSway([u0, u1, u0], phaseBase + u0 * 2.0);
        b.tri(p00, p11, p01, col);
        if (b.setSway) b.setSway([u1, u1, u0], phaseBase + u0 * 2.0);
        b.tri(p11, p10, p00, col);
        if (b.setSway) b.setSway([u0, u1, u0], phaseBase + u0 * 2.0);
        b.tri(p01, p11, p00, col);
      }
    }
  }

  function flag(b, w) {
    const x = w.spawn.x - 2.4, z = w.spawn.z - 0.9, y = w.height(x, z);
    // Dry-stone cairn socket with frost cap & timber base braces
    b.column(x, y - 0.24, z, 0.62, 0.48, 0.26, 10, stone[3]);
    b.column(x, y + 0.02, z, 0.46, 0.34, 0.28, 10, stone[1]);
    b.column(x, y + 0.30, z, 0.32, 0.22, 0.14, 8, snow);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.4;
      b.beam([x + Math.cos(a) * 0.32, y + 0.34, z + Math.sin(a) * 0.32], [x, y + 0.88, z], 0.055, timber[2]);
    }
    // Iron-banded timber survey mast + cross-spar yardarm + storm lantern + anemometer finial
    b.column(x, y + 0.16, z, 0.082, 0.052, 3.88, 10, timber[0]);
    for (const h of [1.15, 2.35, 3.45]) b.column(x, y + h, z, 0.088, 0.088, 0.06, 10, brass);
    b.beam([x - 0.50, y + 3.45, z], [x + 0.46, y + 3.45, z], 0.052, timber[1]);
    // Hanging brass storm lantern on west spar
    b.beam([x - 0.42, y + 3.45, z], [x - 0.42, y + 3.12, z], 0.022, slate);
    b.column(x - 0.42, y + 2.86, z, 0.09, 0.07, 0.20, 8, '#8ed8d0');
    b.column(x - 0.42, y + 3.06, z, 0.11, 0.04, 0.09, 8, brass);
    b.column(x - 0.42, y + 2.82, z, 0.09, 0.09, 0.04, 8, brass);
    // 4-cup brass anemometer & valley pointer vane at top
    b.column(x, y + 4.02, z, 0.13, 0.035, 0.26, 10, brass);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + 0.3;
      b.beam([x, y + 4.18, z], [x + Math.cos(a) * 0.24, y + 4.18, z + Math.sin(a) * 0.24], 0.018, brassBright);
      b.column(x + Math.cos(a) * 0.24, y + 4.14, z + Math.sin(a) * 0.24, 0.035, 0.035, 0.07, 6, brass);
    }
    b.beam([x, y + 3.68, z + 0.12], [x, y + 3.68, z - 0.34], 0.024, brassBright);
    block(w, x, z, 0.32, 4.1);
  }

  function flagCloth(b, w) {
    const x = w.spawn.x - 2.4, z = w.spawn.z - 0.9, y = w.height(x, z);
    pennant(b, [x + 0.06, y + 2.84, z], 1, 0, 1.72, 0.78, 0.38, 12, 4,
      ['#24736c', '#2e8c81', '#3aa193', '#205d57'], '#d6aa63', 2.4, true);
  }

  function tower(b, w) {
    const relic = w.relics[0];
    const x = relic.x, z = relic.z - 4.4, y = w.height(x, z);
    // Stepped granite foundation & wind-drifted snow banking on north/west faces
    b.box(x, y - 1.12, z, 4.68, 1.48, 4.52, stone[3]);
    b.box(x, y + 0.30, z, 4.28, 0.26, 4.14, stone[0]);
    b.box(x - 0.30, y + 0.54, z - 2.02, 3.60, 0.28, 0.58, snowShade, -0.05);
    b.box(x - 2.06, y + 0.54, z - 0.25, 0.56, 0.26, 3.20, snow, 0.04);

    // 21 tapered alpine-slate masonry courses (~21.5m towering monumental snow watchtower!)
    const courses = [
      4.22,4.17,4.12,4.07,4.02,3.97,3.92,3.87,3.82,3.77,3.72,
      3.67,3.62,3.57,3.52,3.47,3.42,3.37,3.32,3.27,3.22
    ];
    for (let i = 0; i < courses.length; i++) {
      const h = 0.56, bottom = y + 0.52 + i * h, width = courses[i];
      b.box(x, bottom, z, width, h, width - 0.16, stone[i % stone.length]);
      for (const sgn of [-1, 1]) {
        const line = (i % 2 === 0 ? -0.78 : 0.44) * sgn;
        b.box(x + line, bottom + 0.06, z + (width - 0.16) / 2, 0.045, h - 0.10, 0.045, stone[3]);
        b.box(x + (width / 2), bottom + 0.06, z + line * 0.8, 0.045, h - 0.10, 0.045, stone[3]);
      }
    }
    // Triple horizontal timber tie-beam collars & corner brass bolts
    for (const beltY of [3.8, 7.6, 11.2]) {
      b.box(x, y + beltY, z, 3.96, 0.20, 3.80, timber[2]);
      for (const sx of [-2.02, 2.02]) for (const sz of [-1.35, 1.35]) {
        b.box(x + sx, y + beltY + 0.03, z + sz, 0.14, 0.12, 0.14, brass);
      }
    }

    // Recessed arched iron-bound doorway, keystone plaque & warm amber wall sconces
    b.box(x, y + 0.54, z + 1.98, 1.24, 2.38, 0.16, timber[2]);
    for (const rowY of [0.96, 1.54, 2.12]) b.box(x, y + rowY, z + 2.07, 1.08, 0.07, 0.05, slate);
    b.box(x + 0.36, y + 1.58, z + 2.09, 0.08, 0.14, 0.06, brass);
    b.box(x, y + 2.86, z + 2.04, 1.64, 0.32, 0.38, stone[2]);
    b.box(x, y + 3.16, z + 2.06, 0.62, 0.34, 0.42, stone[0]);
    b.box(x, y + 3.20, z + 2.28, 0.26, 0.22, 0.04, brass);
    for (const side of [-1, 1]) {
      b.box(x + side * 0.78, y + 0.48, z + 2.02, 0.32, 2.44, 0.32, stone[2]);
      b.box(x + side * 1.14, y + 2.18, z + 2.04, 0.15, 0.26, 0.15, '#eab968');
      b.box(x + side * 1.14, y + 2.44, z + 2.04, 0.19, 0.08, 0.19, timber[0]);
      // Front & rear battered stone corner buttresses (scaled for 21.5m tower)
      b.box(x + side * 2.08, y + 0.34, z + 1.62, 0.72, 7.20, 1.00, stone[3]);
      tiltedBox(b, x + side * 2.08, y + 7.54, z + 1.62, 0.76, 0.28, 1.04, stone[1], 0, 0.18, 0);
      tiltedBox(b, x + side * 2.08, y + 7.80, z + 1.62, 0.78, 0.10, 1.06, snow, 0, 0.18, 0);
      b.box(x + side * 2.02, y + 0.34, z - 1.62, 0.68, 6.30, 0.90, stone[3]);
      b.box(x + side * 2.02, y + 6.64, z - 1.62, 0.72, 0.14, 0.94, snowShade);
    }
    // Narrow glowing slit windows on three levels
    for (const winY of [4.8, 8.2, 11.4]) {
      for (const [wx, wz, wW, wD] of [[-1.82, 0, 0.06, 0.26], [1.82, 0, 0.06, 0.26], [0, -1.76, 0.26, 0.06]]) {
        b.box(x + wx, y + winY, z + wz, wW * 1.5, 1.12, wD * 1.5, slate);
        b.box(x + wx * 1.02, y + winY + 0.08, z + wz * 1.02, wW, 0.90, wD, '#f0c56c');
      }
    }

    // Cantilevered timber & granite observatory deck at y + 12.65
    for (const [bx, bz, tx, tz] of [
      [-1.58, 1.58, -2.14, 2.14], [1.58, 1.58, 2.14, 2.14], [-1.58, -1.58, -2.14, -2.14], [1.58, -1.58, 2.14, -2.14],
      [0, 1.62, 0, 2.14], [0, -1.62, 0, -2.14]
    ]) {
      b.beam([x + bx, y + 11.65, z + bz], [x + tx, y + 12.65, z + tz], 0.19, timber[1]);
    }
    b.box(x, y + 12.65, z, 4.70, 0.42, 4.55, stone[3]);
    b.box(x, y + 13.06, z, 4.62, 0.15, 4.48, snow);
    for (const [rx0, rz0, rx1, rz1] of [
      [-2.10, 2.02, 2.10, 2.02], [-2.10, -2.02, 2.10, -2.02],
      [-2.10, -2.02, -2.10, 2.02], [2.10, -2.02, 2.10, 2.02]
    ]) {
      b.beam([x + rx0, y + 13.68, z + rz0], [x + rx1, y + 13.68, z + rz1], 0.095, timber[0]);
    }
    // 8-pillar cupola (2.85m tall)
    for (const dx of [-1.52, 0, 1.52]) for (const dz of [-1.46, 1.46]) {
      if (dx === 0 && dz > 0) continue;
      b.box(x + dx, y + 13.16, z + dz, 0.48, 2.85, 0.48, stone[1]);
      b.box(x + dx, y + 13.28, z + dz, 0.52, 0.16, 0.52, timber[2]);
    }
    for (const side of [-1, 1]) {
      b.beam([x + side * 1.52, y + 13.28, z - 1.46], [x + side * 1.52, y + 15.88, z + 1.46], 0.085, timber[1]);
      b.beam([x + side * 1.52, y + 13.28, z + 1.46], [x + side * 1.52, y + 15.88, z - 1.46], 0.085, timber[1]);
    }
    // Observatory cornice & flared octagonal roof + 21.5m spire
    b.box(x, y + 16.00, z, 4.60, 0.44, 4.45, timber[2]);
    b.box(x, y + 16.42, z, 4.68, 0.16, 4.52, stone[2]);
    observatoryRoof(b, x, y + 16.56, z, 3.20, 2.55, 8, [verdigris[2], verdigris[0], slate], true);
    b.column(x, y + 19.06, z, 0.07, 0.032, 1.85, 8, brass);
    b.beam([x, y + 20.35, z - 0.52], [x, y + 20.35, z + 0.50], 0.042, brassBright);

    // Lantern beacon gimbal, glowing crystal prism & south-aimed surveyor's telescope
    b.column(x, y + 13.20, z, 0.48, 0.28, 0.78, 12, slate);
    b.column(x, y + 13.98, z, 0.34, 0.46, 0.54, 10, '#dc984a');
    b.column(x, y + 14.52, z, 0.46, 0.10, 0.62, 10, '#ffe0a0');
    for (let k = 0; k < 4; k++) {
      const a = k * tau / 4;
      b.beam([x + Math.cos(a) * 0.48, y + 13.98, z + Math.sin(a) * 0.48],
        [x + Math.cos(a) * 0.35, y + 15.28, z + Math.sin(a) * 0.35], 0.055, brass);
    }
    b.beam([x + 0.80, y + 13.20, z + 1.26], [x + 0.80, y + 13.92, z + 1.26], 0.08, timber[0]);
    b.beam([x + 0.80, y + 13.96, z + 0.98], [x + 0.86, y + 13.82, z + 1.86], 0.12, brass);
    b.beam([x + 0.86, y + 13.82, z + 1.86], [x + 0.88, y + 13.78, z + 2.02], 0.15, brassBright);

    // Small doorway expedition crate & snow-measuring pole (non-blocking)
    b.box(x + 1.48, y + 0.54, z + 2.12, 0.52, 0.42, 0.46, timber[0], 0.22);
    b.beam([x + 1.24, y + 0.54, z + 2.26], [x + 1.38, y + 2.18, z + 2.10], 0.055, '#dcd6c6');

    for (const dx of [-1.02, 1.02]) block(w, x + dx, z, 1.42);
    // 4 walkable stone steps beside tower (unchanged heights/footprints for platforming)
    for (let i = 0; i < 4; i++) {
      const rx = x - 2.48 - i * 0.76, rz = z + 0.08, ry = w.height(rx, rz), h = 1.75 - i * 0.36;
      b.box(rx, ry - 0.28, rz, 0.84, h + 0.28, 1.16, stone[(i + 1) % 4]);
      b.box(rx, ry + h - 0.04, rz, 0.86, 0.07, 1.16, timber[2]);
      b.box(rx, ry + h + 0.02, rz, 0.84, 0.07, 1.12, snow);
    }
    // Carved octagonal granite & brass compass-inlaid relic plinth
    b.column(relic.x, w.height(relic.x, relic.z) - 0.18, relic.z, 0.98, 0.80, 0.24, 8, stone[3]);
    b.column(relic.x, w.height(relic.x, relic.z) + 0.06, relic.z, 0.78, 0.64, 0.20, 8, stone[1]);
    b.column(relic.x, w.height(relic.x, relic.z) + 0.26, relic.z, 0.56, 0.52, 0.03, 12, brass);
  }

  function gate(b, w) {
    const relic = w.relics[1], x = relic.x, z = relic.z - 0.8, y = w.height(x, z);
    for (const side of [-1, 1]) {
      const px = x + side * 2.85;
      const py = Math.min(w.height(px, z), y) - 0.55;
      // Battered sandstone pylon plinth with turquoise mosaic band
      b.box(px, py, z, 2.26, y + 0.72 - py, 2.16, sandstone[2]);
      b.box(px, y + 0.62, z, 2.06, 0.16, 1.98, verdigris[0]);
      b.column(px, y + 0.78, z, 0.94, 0.78, 0.38, 16, sandstone[0]);
      // 16-sided fluted sandstone shaft + 8 vertical ribs + 3 stepped collar rings
      for (let i = 0; i < 6; i++) {
        const rLo = 0.77 - i * 0.020, rHi = rLo - 0.014;
        b.column(px, y + 1.16 + i * 0.54, z, rLo, rHi, 0.54, 16, sandstone[i % 4]);
        b.column(px, y + 1.16 + i * 0.54, z, rLo + 0.032, rLo + 0.032, 0.055, 16, i % 2 ? verdigris[0] : sandstone[2]);
      }
      for (let r = 0; r < 8; r++) {
        const a = tau * r / 8;
        b.beam([px + Math.cos(a) * 0.77, y + 1.24, z + Math.sin(a) * 0.77],
          [px + Math.cos(a) * 0.69, y + 4.32, z + Math.sin(a) * 0.69], 0.09, sandstone[1]);
      }
      // Flared lotus/cushion capital & abacus
      b.column(px, y + 4.40, z, 0.68, 0.96, 0.28, 16, sandstone[0]);
      b.box(px, y + 4.68, z, 1.92, 0.24, 1.84, sandstone[2]);
      b.box(px, y + 4.90, z, 2.10, 0.22, 1.94, sandstone[1]);
      // Inner carved niche tablet with bronze/gold meridian rule
      b.box(px, y + 1.65, z + 0.78, 0.30, 2.20, 0.06, '#6d4c3b');
      b.box(px, y + 1.72, z + 0.82, 0.09, 1.92, 0.05, brassBright);
      block(w, px, z, 1.05, 5.8);

      // Flanking fallen broken column drums & fractured cornice blocks (windward erosion)
      const rx = px + side * 1.78, rz = z - 0.35, ry = w.height(rx, rz);
      tiltedBox(b, rx, ry - 0.24, rz, 1.22, 0.94, 1.22, sandstone[0], side * 0.28, 0.24, side * 0.32);
      tiltedBox(b, rx + side * 0.55, ry - 0.16, rz + 0.45, 0.76, 0.74, 0.76, sandstone[2], -side * 0.4, 0.62, 0.18);
      block(w, rx, rz, 0.85, 1.05);

      // Tripod hammered-bronze braziers at exact flame/light coordinates (relic.x ± 2.40, relic.z + 1.05)
      const bx = px - side * 0.45, bz = z + 1.85, by = w.height(bx, bz);
      brazier(b, bx, by, bz, 0.56);
      block(w, bx, bz, 0.45, 0.72);
    }

    // 3-tier corbelled entablature + turquoise faience frieze + wind-eroded broken crown parapet
    b.box(x, y + 5.10, z, 8.22, 0.56, 1.90, sandstone[0]);
    b.box(x, y + 5.24, z + 0.96, 7.60, 0.24, 0.06, verdigris[0]);
    b.box(x, y + 5.24, z - 0.96, 7.60, 0.24, 0.06, verdigris[0]);
    b.box(x, y + 5.66, z, 8.56, 0.24, 2.02, sandstone[1]);
    b.box(x, y + 5.90, z, 7.80, 0.18, 1.72, sandstone[3]);
    // Asymmetric eroded crenellation teeth (west side more weathered/shattered)
    for (const [mx, mw, mh, tilt] of [
      [-3.15, 0.82, 0.24, -0.14], [-1.75, 0.96, 0.38, 0.04], [0, 1.36, 0.48, 0],
      [1.82, 1.04, 0.42, 0], [3.20, 0.94, 0.46, 0.05]
    ]) {
      tiltedBox(b, x + mx, y + 6.08, z, mw, mh, 1.42, sandstone[mx < 0 ? 2 : 0], 0, 0, tilt);
    }

    // Winged sun-disk & turquoise astrolabe keystone on front and rear faces
    for (const dir of [1, -1]) {
      const cz = z + dir * 1.01, cy = y + 5.56;
      const diamond = [[x, cy + 0.34, cz], [x - 0.42 * dir, cy, cz], [x, cy - 0.34, cz], [x + 0.42 * dir, cy, cz]];
      b.tri(diamond[0], diamond[1], diamond[2], brass);
      b.tri(diamond[0], diamond[2], diamond[3], brassBright);
      b.box(x, cy - 0.12, cz + dir * 0.02, 0.24, 0.24, 0.04, verdigris[1]);
      for (const side of [-1, 1]) {
        b.beam([x + side * 0.46, cy + 0.04, cz], [x + side * 1.56, cy + 0.16, cz], 0.075, brass);
        b.beam([x + side * 0.46, cy - 0.08, cz], [x + side * 1.24, cy - 0.02, cz], 0.055, brassBright);
        b.beam([x + side * 0.44, cy - 0.18, cz], [x + side * 0.96, cy - 0.14, cz], 0.042, verdigris[0]);
      }
    }
    // Octagonal sandstone & turquoise-inlaid relic pedestal
    b.column(x, w.height(x, relic.z) - 0.15, relic.z, 0.92, 0.74, 0.22, 8, sandstone[2]);
    b.column(x, w.height(x, relic.z) + 0.07, relic.z, 0.70, 0.56, 0.19, 8, sandstone[3]);
    b.column(x, w.height(x, relic.z) + 0.26, relic.z, 0.48, 0.44, 0.03, 8, verdigris[0]);
  }

  // 12-sided x 13-band aeolian wind-undercut hoodoo & yardang monoliths.
  function outcrop(b, w, x, z, rx, rz, h, seed) {
    const palette = ['#966452', '#ad775c', '#bc8e70', '#7e554a', '#593e39', '#c89e7e'];
    const base = w.height(x, z) - 0.72, n = 12;
    // Saltation sand-blast scour pinches around 0.18..0.32, flaring into overhangs at 0.42..0.64.
    const profile = [
      [0.00, 1.04], [0.09, 0.92], [0.18, 0.72], [0.27, 0.64], [0.35, 0.74], [0.44, 0.70],
      [0.53, 0.56], [0.64, 0.60], [0.72, 0.50], [0.80, 0.44], [0.88, 0.39], [0.95, 0.34], [1.00, 0.28]
    ];
    let previous;
    for (let k = 0; k < profile.length; k++) {
      const [elevation, r] = profile[k], ring = [];
      for (let i = 0; i < n; i++) {
        const a = tau * i / n + seed * 0.73;
        const flute = 1 + 0.16 * Math.sin(i * 3.1 + seed) + 0.07 * Math.cos(i * 5.2 - seed);
        ring.push([
          x + Math.cos(a) * rx * r * flute + elevation * rx * 0.14,
          base + h * (elevation + Math.sin(i * 2.3 + seed) * 0.025),
          z + Math.sin(a) * rz * r * flute - elevation * rz * 0.17
        ]);
      }
      if (previous) for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const color = palette[(k === 3 || k === 7 || k === 10) ? 4 : (Math.floor(i / 2) + k + seed) % 4];
        b.tri(previous[i], ring[i], ring[j], color);
        b.tri(previous[i], ring[j], previous[j], color);
      }
      if (k === profile.length - 1) for (let i = 0; i < n; i++) {
        b.tri([x + rx * 0.14, base + h + 0.12, z - rz * 0.17], ring[(i + 1) % n], ring[i], palette[5]);
      }
      previous = ring;
    }
    block(w, x, z, Math.min(rx, rz) * 0.80);
  }

  function canyon(b, w) {
    const { x, z } = w.pass;
    for (const [dx, dz, rx, rz, h, seed] of [
      [-9.2, 3.2, 4.6, 5.8, 8.4, 1], [-11.4, -4.6, 4.9, 6.0, 7.8, 5], [-6.6, -7.2, 2.8, 3.5, 4.4, 3],
      [9.4, -1.0, 4.8, 5.6, 8.0, 2], [11.6, 5.8, 4.8, 5.4, 6.2, 4], [7.0, 5.4, 2.9, 3.1, 4.1, 6],
      [-7.8, -12.5, 3.5, 4.1, 5.6, 7], [8.4, -11.8, 3.6, 4.2, 6.0, 8]
    ]) outcrop(b, w, x + dx, z + dz, rx, rz, h, seed);

    // High overhanging stone arch ribs framing the sky slot (well above player/camera clearance)
    const yL = w.height(x - 6.5, z + 1.5), yR = w.height(x + 6.5, z - 0.8);
    b.beam([x - 7.8, yL + 5.8, z + 1.8], [x - 3.6, yL + 7.2, z + 1.0], 1.15, gobiStone[0]);
    b.beam([x + 7.8, yR + 5.5, z - 1.2], [x + 3.8, yR + 6.9, z - 0.5], 1.08, gobiStone[3]);

    // Wind-shattered timber frontier windbreak palisades wedged outside the x in [0, 8] pass corridor
    for (const [wx, wz, yaw] of [[-5.6, 0.8, 0.32], [5.8, -1.6, -0.28]]) {
      const px = x + wx, pz = z + wz, py = w.height(px, pz);
      b.beam([px, py - 0.2, pz], [px - Math.sign(wx) * 0.4, py + 2.4, pz + 0.3], 0.16, timber[2]);
      b.beam([px + 0.5, py - 0.2, pz - 0.8], [px + 0.3, py + 1.9, pz - 0.5], 0.14, timber[0]);
      b.beam([px, py + 1.4, pz], [px + 0.4, py + 1.3, pz - 0.65], 0.11, timber[1]);
    }
  }

  // The sill and the first trough share this section with the moving water surface.
  function channelPoint(w, t, across, lift) {
    const distance = 2.47 + t * 4.40;
    const x = w.spring.x + .8 * distance + .6 * across;
    const z = w.spring.z - .6 * distance + .8 * across;
    const bed = w.height(w.spring.x,w.spring.z) + .245 - .125*t;
    return [x,bed+lift,z];
  }
  function channelWater(b, w) {
    for(let i=0;i<24;i++){
      const t=i/24,next=(i+1)/24;
      b.quad(channelPoint(w,t,-.32,.027),channelPoint(w,t,.32,.027),
        channelPoint(w,next,.32,.027),channelPoint(w,next,-.32,.027),'#73ceca');
    }
  }
  function spring(b, w) {
    const { x, z } = w.spring;
    for(const mark of w.pillarMarks)window.TracesSpiral.pillar(b,w,mark);

    // Ruined ancient stone aqueduct with arched spandrel piers, channel trough & discharge spout
    for (let i = 1; i < 4; i++) {
      const ax = x + 4.4 + i * 2.2, az = z - 3.6 - i * 1.3, ay = w.height(ax, az);
      tiltedBox(b, ax, ay - 0.30, az, 1.48, 0.92 + i * 0.18, 2.15, gobiStone[i % 4], -0.52);
      const topY = ay + 0.62 + i * 0.18;
      tiltedBox(b, ax - 0.44, topY, az + 0.24, 0.24, 0.40, 2.05, stone[1], -0.52);
      tiltedBox(b, ax + 0.44, topY, az - 0.24, 0.24, 0.40, 2.05, stone[1], -0.52);
      tiltedBox(b, ax, topY - 0.04, az, 0.66, 0.08, 2.02, '#5a6b5a', -0.52);
      if (i > 0) {
        const px = x + 4.4 + (i - 0.5) * 2.2, pz = z - 3.6 - (i - 0.5) * 1.3;
        b.beam([ax, ay + 0.15, az], [px, ay + 0.55 + i * 0.09, pz], 0.24, gobiStone[3]);
      }
    }
    // Regrade the broken inlet and first bay into a continuous downhill outlet.
    for(let i=0;i<8;i++){
      const t=i/8,next=(i+1)/8;
      const slab=(a,bottom,c,top,color)=>{
        const corners=(u,side)=>channelPoint(w,u,side,bottom);
        const A=corners(t,a),B=corners(t,c),C=corners(next,c),D=corners(next,a);
        const U=channelPoint(w,t,a,top),V=channelPoint(w,t,c,top);
        const W=channelPoint(w,next,c,top),X=channelPoint(w,next,a,top);
        b.quad(U,V,W,X,color);
        b.quad(A,U,X,D,color);b.quad(B,C,W,V,color);
        b.quad(A,B,V,U,color);b.quad(C,D,X,W,color);
      };
      slab(-.38,-.28,.38,0,gobiStone[i%4]);
      if(i>0)for(const s of [-1,1])slab(.38*s,-.14,.54*s,.13+(i%2)*.02,stone[i%3]);
    }

    // 32-segment carved circular basin (inner radius 2.74 matches water mesh & shader!)
    const n = 32;
    function point(a, r, h) {
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      return [px, w.height(px, pz) + h, pz];
    }
    for (let i = 0; i < n; i++) {
      const a = i * tau / n, d = (i + 1) * tau / n;
      const center = [x, w.height(x, z) + 0.085, z], inner = point(a, 1.24, 0.055), next = point(d, 1.24, 0.055);
      const outer = point(a, 2.74, 0.09), end = point(d, 2.74, 0.09);
      const floor = ['#96785f', '#8e7159', '#9d8068', '#866b55'][i % 4];
      b.tri(center, next, inner, floor);
      b.tri(inner, end, outer, floor);
      b.tri(inner, next, end, floor);
      if ((i >= 6 && i <= 10) || i===28 || i===29) continue;
      const aa = a + 0.015, dd = d - 0.015;
      const low = [point(aa, 2.80, -0.14), point(dd, 2.80, -0.14), point(dd, 3.44, -0.14), point(aa, 3.44, -0.14)];
      const h = 0.34 + 0.11 * Math.sin(i * 1.4);
      const mid = [point(aa, 2.82, h * 0.62), point(dd, 2.82, h * 0.62), point(dd, 3.40, h * 0.62), point(aa, 3.40, h * 0.62)];
      const top = [point(aa, 2.86, h), point(dd, 2.86, h), point(dd, 3.34, h), point(aa, 3.34, h)];
      const rimCol = i % 3 === 0 ? gobiStone[2] : stone[0];
      for (let k = 0; k < 4; k++) {
        const j = (k + 1) % 4;
        b.quad(low[k], mid[k], mid[j], low[j], rimCol);
        b.quad(mid[k], top[k], top[j], mid[j], stone[2]);
      }
      b.quad(top[0], top[1], top[2], top[3], i % 4 === 0 ? '#5c6f5e' : stone[1]);

      // Carved bronze-and-stone spillway gargoyle spouts on intact rim segments
      if (i === 15 || i === 22 || i === 29) {
        const ma = (a + d) * 0.5, sp = point(ma, 3.05, h + 0.04);
        const inSp = point(ma, 2.66, h - 0.02);
        b.beam(sp, inSp, 0.18, verdigris[0]);
        b.column(sp[0], sp[1] - 0.04, sp[2], 0.16, 0.12, 0.14, 8, brass);
      }
    }
  }

  function stele(b, w, x, z, yaw, snowed) {
    const pal = snowed ? stone : z < -185 ? gobiStone : sandstone;
    const y = w.height(x, z) - 0.18;
    b.box(x, y, z, 1.34, 0.24, 1.00, pal[3], yaw);
    b.box(x, y + 0.24, z, 1.02, 0.18, 0.76, pal[0], yaw);
    b.box(x, y + 0.42, z, 0.78, 1.36, 0.34, pal[1], yaw);
    b.box(x, y + 1.78, z, 0.86, 0.20, 0.40, pal[2], yaw);
    b.box(x, y + 1.98, z, 0.50, 0.16, 0.24, pal[0], yaw);
    const sn = Math.sin(yaw), cs = Math.cos(yaw), faceZ = 0.175;
    for (const side of [-1, 1]) {
      b.box(x + side * 0.40 * cs, y + 0.42, z - side * 0.40 * sn, 0.10, 1.34, 0.38, pal[3], yaw);
    }
    b.box(x + faceZ * sn, y + 1.08, z + faceZ * cs, 0.50, 0.76, 0.036, slate, yaw);
    b.box(x + (faceZ + 0.016) * sn, y + 1.12, z + (faceZ + 0.016) * cs, 0.26, 0.26, 0.026, brass, yaw);
    b.box(x + (faceZ + 0.025) * sn, y + 1.12, z + (faceZ + 0.025) * cs, 0.11, 0.11, 0.025, brassBright, yaw);
    b.box(x + (faceZ + 0.020) * sn, y + 0.80, z + (faceZ + 0.020) * cs, 0.36, 0.04, 0.025, verdigris[1], yaw);
    if (snowed) b.box(x, y + 2.13, z, 0.54, 0.09, 0.26, snow, yaw);
    block(w, x, z, 0.66, 2.2);
  }

  function cairn(b, w, x, z, seed) {
    const y = w.height(x, z) - 0.08;
    b.column(x, y, z, 0.50, 0.38, 0.22, 8, stone[seed % 4], seed * 0.7);
    b.column(x + 0.03, y + 0.20, z - 0.02, 0.37, 0.28, 0.20, 8, stone[(seed + 1) % 4], seed * 1.1);
    b.column(x - 0.02, y + 0.38, z + 0.02, 0.27, 0.18, 0.18, 8, stone[(seed + 2) % 4], seed * 0.5);
    b.column(x, y + 0.54, z, 0.22, 0.09, 0.15, 7, snow, seed * 0.4);
    b.beam([x + 0.18, y + 0.10, z - 0.08], [x + 0.30, y + 0.92, z - 0.12], 0.045, timber[0]);
    b.box(x + 0.30, y + 0.82, z - 0.12, 0.14, 0.08, 0.04, '#d96846', seed);
    block(w, x, z, 0.42, 0.68);
  }

  function campfire(b, w, x, z) {
    const y = w.height(x, z) - 0.05;
    for (let i = 0; i < 10; i++) {
      const a = tau * i / 10;
      b.column(x + Math.cos(a) * 0.58, y, z + Math.sin(a) * 0.58, 0.17, 0.13, 0.17, 7, stone[i % 4], a);
    }
    // Ash & glowing coal core at exact flame center
    b.column(x, y + 0.01, z, 0.36, 0.24, 0.05, 10, '#2a221f');
    b.column(x, y + 0.04, z, 0.24, 0.12, 0.09, 8, '#ff7d38');
    for (let i = 0; i < 5; i++) {
      const a = i * tau / 5 + 0.2;
      b.beam([x - Math.cos(a) * 0.44, y + 0.10, z - Math.sin(a) * 0.44],
        [x + Math.cos(a) * 0.44, y + 0.21, z + Math.sin(a) * 0.44], 0.068, '#4c3424');
    }
    // Canted iron kettle arm & hanging copper pot offset from center flame
    b.beam([x - 0.58, y + 0.04, z - 0.24], [x - 0.20, y + 0.92, z - 0.10], 0.048, slate);
    b.beam([x - 0.20, y + 0.92, z - 0.10], [x - 0.20, y + 0.68, z - 0.10], 0.022, brass);
    b.column(x - 0.20, y + 0.52, z - 0.10, 0.13, 0.10, 0.16, 10, '#7d4b32');
    // Log bench & expedition storm lantern beside hearth
    tiltedBox(b, x + 0.92, y + 0.04, z + 0.48, 0.96, 0.22, 0.28, timber[1], -0.45);
    b.column(x + 0.62, y + 0.06, z - 0.48, 0.08, 0.07, 0.18, 8, '#f0c56c');
    b.column(x + 0.62, y + 0.24, z - 0.48, 0.10, 0.03, 0.08, 8, brass);
    block(w, x, z, 0.68, 0.35);
  }

  function sundial(b, w, x, z) {
    // Dial top plate kept at exact w.height(x, z) + 0.98 for sundialHand alignment!
    const y = w.height(x, z) - 0.12;
    b.column(x, y, z, 1.12, 0.96, 0.18, 8, sandstone[2]);
    b.column(x, y + 0.18, z, 0.90, 0.80, 0.14, 8, sandstone[0]);
    b.column(x, y + 0.32, z, 0.60, 0.54, 0.62, 12, sandstone[1]);
    b.column(x, y + 0.58, z, 0.60, 0.60, 0.07, 12, verdigris[0]);
    b.column(x, y + 0.94, z, 0.84, 0.84, 0.12, 16, sandstone[3]);
    b.column(x, y + 1.06, z, 0.66, 0.66, 0.04, 16, brass);
    for (let i = 0; i < 12; i++) {
      const a = tau * i / 12;
      b.beam([x + Math.cos(a) * 0.60, y + 1.08, z + Math.sin(a) * 0.60],
        [x + Math.cos(a) * 0.78, y + 1.08, z + Math.sin(a) * 0.78], 0.028, i % 3 === 0 ? verdigris[0] : '#7a5738');
    }
    block(w, x, z, 0.88, 1.10);
  }

  function sundialHand(b) {
    b.column(0, 0, 0, 0.11, 0.08, 0.08, 12, '#f0c674');
    b.beam([0, 0.02, 0.16], [0, 0.52, -0.30], 0.036, '#f5d282');
    b.beam([0, 0.02, 0.16], [0, 0.04, -0.54], 0.020, '#ffe7ad');
    b.beam([0, 0.24, -0.05], [0, 0.04, -0.24], 0.022, brass);
    b.column(0, 0.04, -0.54, 0.04, 0.01, 0.05, 6, verdigris[1]);
  }

  function midgroundRuins(b, w) {
    // Snow/Tundra east-ridge weathered buttressed arch & timber brace
    const ay = w.height(28, -34);
    b.box(26.1, ay - 0.4, -34, 1.0, 3.4, 1.0, stone[2], 0.22);
    b.box(29.9, ay - 0.4, -35, 1.0, 2.7, 1.0, stone[3], 0.22);
    b.box(27.6, ay + 2.8, -34.4, 4.1, 0.58, 1.05, stone[1], 0.22);
    b.box(27.6, ay + 3.38, -34.4, 3.8, 0.14, 0.98, snow, 0.22);

    // Desert midground: tilted tapered caravan obelisks with brass pyramidions
    for (const [ox, oz, h, tilt] of [[-34, -112, 5.6, 0.16], [38, -136, 5.0, -0.20], [-42, -168, 6.4, 0.13]]) {
      const oy = w.height(ox, oz) - 0.6;
      b.box(ox, oy, oz, 1.55, 0.85, 1.55, sandstone[2], tilt * 2);
      tiltedBox(b, ox, oy + 0.5, oz, 1.12, h, 1.12, sandstone[1], 0.2, tilt * 0.5, tilt);
      tiltedBox(b, ox + tilt * h * 0.9, oy + h + 0.4, oz, 0.72, 0.72, 0.72, brass, 0.2, tilt * 0.5, tilt);
    }

    // Broken desert caravan arch with battered piers & missing parapet corner
    const by = w.height(46, -98);
    b.box(43.8, by - 0.5, -98, 1.45, 4.5, 1.45, sandstone[0], -0.35);
    b.box(48.6, by - 0.5, -100, 1.45, 3.7, 1.45, sandstone[2], -0.35);
    b.box(45.5, by + 3.9, -98.7, 4.6, 0.78, 1.45, sandstone[3], -0.35);
    b.box(45.5, by + 4.15, -98.7, 3.8, 0.22, 1.50, verdigris[0], -0.35);

    // Gobi & Desert midground: arched aqueduct spans with angled spandrel struts
    for (const [sx, sz, dx, dz, count] of [[28, -148, 6.8, -3.2, 5], [-34, -228, -6.5, -3.8, 5], [34, -238, 7.5, -3.2, 5]]) {
      const yaw = -Math.atan2(dz, dx);
      for (let i = 0; i < count; i++) {
        const qx = sx + i * dx, qz = sz + i * dz, qy = w.height(qx, qz) - 0.6;
        const h = 4.8 - i * 0.22;
        b.box(qx, qy, qz, 1.52, h, 1.52, stone[i % 4], yaw);
        if (i % 2 === 0 && i < count - 1) {
          const spanLen = Math.hypot(dx, dz) * 0.94;
          const mx = qx + dx * 0.5, mz = qz + dz * 0.5;
          b.box(mx, qy + h - 0.35, mz, spanLen, 0.72, 1.30, stone[2], yaw);
          b.beam([qx + dx * 0.12, qy + h - 1.35, qz + dz * 0.12], [mx, qy + h - 0.30, mz], 0.42, stone[3]);
          b.beam([qx + dx * 0.88, qy + h - 1.35, qz + dz * 0.88], [mx, qy + h - 0.30, mz], 0.42, stone[3]);
        }
      }
    }

    // Distant frontier watchtowers with corbelled brazier crowns & spire silhouettes
    for (const [bx, bz, bh] of [[-46, -66, 7.4], [54, -118, 7.0], [-56, -196, 7.8]]) {
      const by2 = w.height(bx, bz) - 0.6;
      b.column(bx, by2, bz, 2.3, 1.85, bh, 8, stone[3], 0.12);
      b.box(bx, by2 + bh, bz, 4.1, 0.55, 4.1, stone[1], 0.12);
      b.box(bx, by2 + bh + 0.55, bz, 2.5, 1.25, 2.5, stone[0], 0.12);
      observatoryRoof(b, bx, by2 + bh + 1.8, bz, 2.1, 1.3, 8, [verdigris[2], slate, brass], bz > -80);
    }

    // Giant tilted half-buried caravan steles in the desert dunes
    for (const [sx, sz, tilt, yaw] of [[-29, -96, 0.24, 0.3], [34, -132, -0.22, -0.4], [-36, -152, 0.19, 0.15]]) {
      const sy = w.height(sx, sz) - 1.4;
      tiltedBox(b, sx, sy, sz, 2.1, 5.2, 0.88, sandstone[1], yaw, 0, tilt);
      tiltedBox(b, sx + tilt * 1.1, sy + 2.7, sz, 1.2, 1.8, 0.94, slate, yaw, 0, tilt);
      tiltedBox(b, sx + tilt * 1.1, sy + 2.9, sz, 0.62, 0.62, 0.98, brass, yaw, 0, tilt);
    }
    outcrop(b, w, -38, -246, 3.4, 3.6, 11.2, 9);
    outcrop(b, w, 64, -176, 3.2, 3.4, 12.5, 11);
    outcrop(b, w, -62, -274, 3.8, 4.0, 13.8, 13);
  }

  function ancientRoad(b, w) {
    // Route polyline linking spawn -> campfire -> tower -> tundra -> signs -> sundial -> gate -> pass -> spring
    const pts = [
      [0, 18], [-3.5, -14], [-10.5, -36], [-5.5, -62], [3.5, -86],
      [-5.5, -114], [-6.5, -132], [9.5, -152], [4, -194], [1.5, -226], [-6, -260]
    ];
    const roadX = z => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
        if (z <= z0 && z >= z1) {
          const t = (z0 - z) / Math.max(0.001, z0 - z1);
          const s = t * t * (3 - 2 * t);
          return x0 + (x1 - x0) * s;
        }
      }
      return 0;
    };
    const skip = [w.campfire, w.sundial, ...w.relics, ...(w.steles || []), ...(w.pois || [])].filter(Boolean);
    for (let z = 17; z >= -259; z -= 3.8) {
      if (z > -206 && z < -186) continue;
      const x = roadX(z) + Math.sin(z * 0.23) * 0.75;
      if (skip.some(p => Math.hypot(x - p.x, z - p.z) < 2.8)) continue;
      const y = w.height(x, z);
      const isSnow = z > -64, isGobi = z < -185;
      if (isSnow) {
        b.box(x, y - 0.05, z, 1.50, 0.12, 0.98, stone[3], Math.sin(z) * 0.20);
        if (Math.abs(Math.sin(z * 1.7)) > 0.72 && !skip.some(p => Math.hypot(x + 2.1 - p.x, z - p.z) < 3.0)) {
          const sy = w.height(x + 2.1, z);
          b.box(x + 2.1, sy - 0.05, z, 0.14, 0.98, 0.14, timber[2], 0.08);
          b.box(x + 2.1, sy + 0.80, z, 0.18, 0.08, 0.18, brass, 0.08);
          b.box(x + 2.1, sy + 0.93, z, 0.16, 0.06, 0.16, snow, 0.08);
        }
      } else if (!isGobi) {
        b.box(x, y - 0.06, z, 1.42, 0.10, 0.52, '#6b5038', Math.cos(z * 0.7) * 0.25);
        b.box(x + 0.45, y - 0.05, z + 0.25, 0.34, 0.09, 0.26, sandstone[2], Math.sin(z) * 0.4);
      } else {
        b.box(x, y - 0.04, z, 1.65, 0.10, 1.12, gobiStone[1], Math.sin(z * 0.5) * 0.2);
      }
    }
  }

  function microPOIs(b, w) {
    // 1. Snow abandoned expedition camp (-14, 6)
    const cx = -14, cz = 6;
    let y = w.height(cx, cz);
    b.box(cx, y + 0.02, cz, 2.30, 0.08, 1.90, timber[2], 0.18);
    b.beam([cx, y, cz - 0.95], [cx, y + 1.48, cz - 0.82], 0.08, timber[0]);
    b.beam([cx, y, cz + 0.95], [cx, y + 1.48, cz + 0.82], 0.08, timber[0]);
    b.beam([cx, y + 1.48, cz - 0.88], [cx, y + 1.48, cz + 0.88], 0.08, timber[1]);
    tiltedBox(b, cx - 0.52, y + 0.72, cz, 1.32, 0.06, 1.82, canvas, 0.02, 0, 0.92);
    tiltedBox(b, cx + 0.52, y + 0.72, cz, 1.32, 0.06, 1.82, canvasShade, 0.02, 0, -0.92);
    b.box(cx - 1.05, y + 0.04, cz, 0.35, 0.14, 1.84, snow, 0.02);
    b.box(cx + 1.5, y + 0.05, cz + 0.4, 0.64, 0.44, 0.64, '#6e5239', 0.4);
    b.box(cx + 1.5, y + 0.24, cz + 0.4, 0.66, 0.06, 0.66, brass, 0.4);
    b.beam([cx + 1.25, y + 0.04, cz + 0.10], [cx + 1.62, y + 1.25, cz + 0.35], 0.05, timber[1]);
    block(w, cx, cz, 1.05, 1.45);
    block(w, cx + 1.5, cz + 0.4, 0.44, 0.48);

    // 2. Tundra prayer-flag wooden posts framing Neck 1 Gorge (4, -136)
    const postPts = [];
    for (let i = 0; i < 4; i++) {
      const px = 6.2 + i * 1.15, pz = -134.0 - i * 1.35, py = w.height(px, pz);
      const h = 2.0 + (i % 2) * 0.38;
      b.column(px, py - 0.08, pz, 0.28, 0.18, 0.24, 7, stone[i % 4]);
      b.box(px, py, pz, 0.15, h, 0.15, timber[2], i * 0.2);
      b.box(px, py + h - 0.14, pz, 0.18, 0.07, 0.18, brass, i * 0.2);
      postPts.push([px, py + h - 0.16, pz]);
      block(w, px, pz, 0.24, 2.1);
    }
    for (let i = 0; i < postPts.length - 1; i++) {
      const a = postPts[i], c = postPts[i + 1];
      const mid = [(a[0] + c[0]) * 0.5, (a[1] + c[1]) * 0.5 - 0.16, (a[2] + c[2]) * 0.5];
      b.beam(a, mid, 0.026, '#bfa882');
      b.beam(mid, c, 0.026, '#bfa882');
    }

    // 3. Desert half-buried caravan cart wreck (22, -218)
    const wx = 22, wz = -218;
    y = w.height(wx, wz);
    tiltedBox(b, wx, y - 0.06, wz, 1.95, 0.22, 1.28, timber[0], -0.25, 0.10, -0.22);
    tiltedBox(b, wx, y + 0.14, wz - 0.55, 1.85, 0.34, 0.08, timber[2], -0.25, 0.10, -0.22);
    b.beam([wx - 0.8, y + 0.18, wz - 0.2], [wx - 1.7, y - 0.05, wz - 0.6], 0.085, timber[1]);
    wagonWheel(b, wx + 0.85, y + 0.26, wz - 0.42, 0.56, -0.25, 0.15, timber[0], slate);
    wagonWheel(b, wx - 0.55, y + 0.10, wz + 0.82, 0.50, 0.40, 1.25, timber[1], slate);
    b.box(wx - 0.75, y + 0.06, wz + 0.45, 0.52, 0.46, 0.52, '#7d5c3e', 0.5);
    b.column(wx + 0.35, y + 0.02, wz + 0.65, 0.15, 0.22, 0.34, 10, '#b56d4c');
    b.column(wx + 0.35, y + 0.36, wz + 0.65, 0.22, 0.09, 0.18, 10, '#a15d3e');
    block(w, wx, wz, 1.05, 0.65);

    // 4. Desert ancient dry well (-16, -278)
    const dx = -16, dz = -278;
    y = w.height(dx, dz);
    b.column(dx, y - 0.12, dz, 1.08, 1.00, 0.42, 12, sandstone[2]);
    b.column(dx, y + 0.30, dz, 1.00, 0.98, 0.35, 12, sandstone[0]);
    b.column(dx, y + 0.65, dz, 0.74, 0.74, 0.06, 12, '#221d1a');
    for (const side of [-1, 1]) {
      b.box(dx + side * 0.82, y + 0.60, dz, 0.15, 1.15, 0.15, timber[2]);
      b.beam([dx + side * 0.82, y + 1.02, dz], [dx + side * 0.62, y + 1.56, dz], 0.08, timber[0]);
    }
    b.beam([dx - 0.85, y + 1.66, dz], [dx + 0.85, y + 1.66, dz], 0.075, timber[1]);
    b.column(dx, y + 1.52, dz, 0.13, 0.13, 0.28, 10, '#bda478', Math.PI / 2);
    b.beam([dx, y + 1.64, dz], [dx, y + 0.92, dz], 0.025, '#bfa882');
    b.column(dx, y + 0.72, dz, 0.16, 0.19, 0.22, 8, timber[0]);
    b.box(dx - 1.35, y - 0.04, dz + 0.4, 0.56, 0.34, 1.12, sandstone[1], 0.15);
    block(w, dx, dz, 1.05, 0.72);

    // 5. Gobi wind-chime stones (16, -452)
    for (let i = 0; i < 3; i++) {
      const gx = 15.2 + i * 1.2, gz = -452 - (i % 2) * 1.0, gy = w.height(gx, gz);
      const h = 1.85 + i * 0.28;
      b.column(gx, gy - 0.10, gz, 0.32, 0.24, h, 7, gobiStone[i % 4], i * 0.4);
      b.beam([gx - 0.22, gy + h - 0.18, gz], [gx + 0.44, gy + h - 0.12, gz], 0.08, timber[2]);
      for (let t = 0; t < 2; t++) {
        const tx = gx + 0.18 + t * 0.14;
        b.beam([tx, gy + h - 0.14, gz], [tx, gy + h - 0.46 - t * 0.12, gz], 0.036, t ? brassBright : brass);
      }
      block(w, gx, gz, 0.38, 1.9);
    }
  }

  // Monumental landmarks for the 560m 2x-scale three realms: Frozen Viaduct, Glacier Gorge, Sunken Astrolabe, and Aqueduct Amphitheater.
  function monuments(b, w) {
    // 1. SNOW MEGALITH: 13m-tall Frozen Viaduct spanning the 140m snow basin at z = -46 with a 20m central gap
    const deckY = w.height(-4, -46) + 10.5;
    const bridgeSpans = [[-56, -14], [6, 46]];
    for (const [x0, x1] of bridgeSpans) {
      const piers = 4, stepX = (x1 - x0) / (piers - 1);
      for (let i = 0; i < piers; i++) {
        const px = x0 + i * stepX, pz = -46, gy = w.height(px, pz);
        const h = Math.max(4, deckY - gy);
        b.box(px, gy - 1.0, pz, 2.8, h + 1.0, 3.6, stone[3]);
        b.box(px, gy + h * 0.45, pz, 3.2, 0.44, 4.0, stone[1]);
        b.box(px, deckY - 0.6, pz, 3.3, 0.28, 4.1, verdigris[0]);
        block(w, px, pz, 1.65, h);
        if (i < piers - 1) {
          const nx = px + stepX, midX = (px + nx) * 0.5;
          for (const sz of [-1.45, 1.45]) {
            b.beam([px + 0.9, deckY - 4.2, pz + sz], [midX, deckY - 0.7, pz + sz], 0.55, stone[0]);
            b.beam([midX, deckY - 0.7, pz + sz], [nx - 0.9, deckY - 4.2, pz + sz], 0.55, stone[0]);
          }
        }
      }
      const cx = (x0 + x1) * 0.5, len = x1 - x0 + 2.8;
      b.box(cx, deckY - 0.45, -46, len, 0.54, 4.0, stone[2]);
      b.box(cx, deckY + 0.08, -46, len - 0.2, 0.12, 3.7, snow);
      for (const sz of [-1.82, 1.82]) {
        b.box(cx, deckY + 0.12, -46 + sz, len, 0.58, 0.38, stone[0]);
        b.box(cx, deckY + 0.70, -46 + sz, len, 0.10, 0.40, snowShade);
      }
      const lipX = x0 < 0 ? x1 : x0;
      for (const sz of [-1.62, 1.62]) {
        b.column(lipX, deckY + 0.14, -46 + sz, 0.25, 0.16, 1.9, 8, brass);
        b.column(lipX, deckY + 2.04, -46 + sz, 0.30, 0.06, 0.36, 8, brassBright);
      }
    }

    // 1.5 NECK 1 GATEHOUSE: Towering Glacier Prayer-Flag Gorge rock pillars pinching z = -136 to ~20m width
    for (const [dx, dz, rx, rz, h, seed] of [
      [-14.5, -130, 5.5, 7.5, 14.5, 11], [15.0, -132, 5.8, 7.2, 15.2, 12],
      [-15.5, -142, 6.2, 8.0, 16.5, 13], [16.2, -144, 6.0, 7.8, 15.8, 14]
    ]) outcrop(b, w, 4 + dx, dz, rx, rz, h, seed);

    // 2. DESERT MEGALITH: 36m-diameter Sunken Bronze Astrolabe Arena at (-34, -225)
    const ax = -34, az = -225, ay = w.height(ax, az);
    b.column(ax, ay - 0.6, az, 16.8, 16.2, 0.75, 24, sandstone[2]);
    b.column(ax, ay + 0.15, az, 14.0, 13.6, 0.25, 24, sandstone[0]);
    b.column(ax, ay + 0.40, az, 2.5, 2.0, 0.65, 12, sandstone[3]);
    b.column(ax, ay + 1.05, az, 1.8, 1.7, 0.16, 12, verdigris[0]);
    for (let i = 0; i < 8; i++) {
      const ang = tau * i / 8 + 0.2;
      const rx = ax + Math.cos(ang) * 15.2, rz = az + Math.sin(ang) * 15.2, ry = w.height(rx, rz);
      const h = 8.2 + (i % 3) * 3.0;
      b.column(rx, ry - 0.8, rz, 1.15, 0.74, h + 0.8, 8, sandstone[i % 4], ang);
      b.column(rx, ry + h - 0.22, rz, 0.86, 0.86, 0.26, 8, verdigris[0], ang);
      block(w, rx, rz, 1.15, h);
    }
    const segs = 36, R = 18.0, tilt = 0.52, yaw = 0.38;
    const ct = Math.cos(tilt), st = Math.sin(tilt), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const ringPt = (a, rad) => {
      const lx = Math.cos(a) * rad, ly = Math.sin(a) * rad;
      const ty = ly * ct, tz = ly * st;
      return [ax + lx * cy + tz * sy, ay + 5.8 + ty, az - lx * sy + tz * cy];
    };
    for (let i = 0; i < segs; i++) {
      const a0 = tau * i / segs, a1 = tau * (i + 1) / segs;
      const p0 = ringPt(a0, R), p1 = ringPt(a1, R);
      if (p0[1] < ay - 3.2 && p1[1] < ay - 3.2) continue;
      b.beam(p0, p1, 0.72, i % 3 === 0 ? brassBright : brass);
      b.beam(ringPt(a0, R - 0.95), ringPt(a1, R - 0.95), 0.30, verdigris[0]);
      if (i % 4 === 0) b.beam(ringPt(a0, R - 1.6), ringPt(a0, R + 0.8), 0.20, brassBright);
    }

    // 3. GOBI MEGALITH: 52m-radius Semi-Circular Aqueduct Amphitheater embracing the 150m oasis basin
    const gx = -10, gz = -476, gRad = 52, gDeck = w.height(gx, gz) + 12.5;
    const archCount = 13;
    const gPts = [];
    for (let i = 0; i <= archCount; i++) {
      const a = Math.PI * (0.04 + 0.92 * i / archCount);
      const px = gx + Math.cos(a) * gRad, pz = gz - Math.sin(a) * gRad;
      gPts.push([px, pz, a]);
    }
    for (let i = 0; i < gPts.length; i++) {
      const [px, pz, a] = gPts[i], py = w.height(px, pz), h = Math.max(5, gDeck - py);
      b.box(px, py - 1.0, pz, 2.7, h + 1.0, 2.7, gobiStone[i % 4], -a);
      b.box(px, py + h * 0.5, pz, 3.1, 0.42, 3.1, sandstone[2], -a);
      b.box(px, gDeck - 0.45, pz, 3.2, 0.32, 3.2, verdigris[0], -a);
      block(w, px, pz, 1.5, h);
      if (i < gPts.length - 1 && i !== 6) {
        const [nx, nz] = gPts[i + 1];
        const mx = (px + nx) * 0.5, mz = (pz + nz) * 0.5;
        b.beam([px, gDeck - 4.0, pz], [mx, gDeck - 0.6, mz], 0.62, gobiStone[1]);
        b.beam([mx, gDeck - 0.6, mz], [nx, gDeck - 4.0, nz], 0.62, gobiStone[1]);
        b.beam([px, gDeck + 0.18, pz], [nx, gDeck + 0.18, nz], 1.6, sandstone[2]);
        b.beam([px, gDeck + 1.1, pz], [nx, gDeck + 1.1, nz], 0.30, verdigris[1]);
      }
    }

    // 4. Four Bronze Updraft Wind-Vent Rings
    if (w.updrafts) {
      for (const u of w.updrafts) {
        const uy = w.height(u.x, u.z);
        b.column(u.x, uy - 0.18, u.z, 2.5, 2.2, 0.30, 16, stone[3]);
        b.column(u.x, uy + 0.12, u.z, 2.05, 1.92, 0.14, 16, brass);
        b.column(u.x, uy + 0.26, u.z, 1.55, 1.55, 0.06, 16, verdigris[1]);
      }
    }
  }

  // Rotating inner golden astrolabe ring (radius 12.5m for 2x scale)
  function astrolabeRing(b) {
    const segs = 32, R = 12.5;
    for (let i = 0; i < segs; i++) {
      const a0 = tau * i / segs, a1 = tau * (i + 1) / segs;
      const p0 = [Math.cos(a0) * R, Math.sin(a0) * R, 0], p1 = [Math.cos(a1) * R, Math.sin(a1) * R, 0];
      b.beam(p0, p1, 0.42, i % 2 ? brassBright : '#96efe0');
      if (i % 4 === 0) b.beam([Math.cos(a0) * (R - 1.4), Math.sin(a0) * (R - 1.4), 0], [Math.cos(a0) * (R + 0.5), Math.sin(a0) * (R + 0.5), 0], 0.18, brassBright);
    }
    for (let i = 0; i < 4; i++) {
      const a = tau * i / 4;
      b.beam([Math.cos(a) * R, Math.sin(a) * R, 0], [0, 0, 0], 0.15, verdigris[1]);
    }
  }

  // Night-only solidified spectral star-bridge spanning the 20m Frozen Viaduct gap at z = -46!
  function starBridge(b, w) {
    const deckY = w.height(-4, -46) + 10.5;
    const x0 = -14, x1 = 6, cx = (x0 + x1) * 0.5, len = x1 - x0;
    b.box(cx, deckY - 0.16, -46, len, 0.24, 3.5, '#72f0dc');
    for (const sz of [-1.62, 1.62]) {
      b.beam([x0, deckY + 0.18, -46 + sz], [x1, deckY + 0.18, -46 + sz], 0.13, '#ffe399');
    }
    for (let x = x0 + 1.8; x < x1; x += 2.6) {
      b.beam([x, deckY + 0.10, -47.6], [x, deckY + 0.10, -44.4], 0.09, '#c5fff2');
    }
  }

  // Jumpable stepped overlooks and outer Gobi basin aqueduct piers for the 560m micro-hubs.
  function beadOverlooks(b, w) {
    const sx = -36, sz = -46, sy = w.height(sx, sz);
    const snowSteps = [
      [sx + 2.5, sz + 1.4, 1.9, 0.72, 1.9],
      [sx + 1.3, sz + 0.6, 2.0, 1.45, 2.0],
      [sx, sz, 2.6, 2.15, 2.6]
    ];
    for (let i = 0; i < snowSteps.length; i++) {
      const [px, pz, pw, ph, pd] = snowSteps[i], base = Math.min(sy, w.height(px, pz)) - 0.6;
      b.box(px, base, pz, pw, sy + ph - base, pd, stone[i % stone.length]);
      b.box(px, sy + ph - 0.06, pz, pw + 0.08, 0.07, pd + 0.08, i === 2 ? snow : snowShade);
    }
    b.column(sx - 0.9, sy + 2.15, sz - 0.9, 0.18, 0.11, 1.45, 8, brass);

    for (const [ox, oz, dir] of [[-42, -206, 1], [32, -210, -1]]) {
      const oy = w.height(ox, oz);
      for (const [dx, dz, pw, ph] of [[dir * 1.8, 0.9, 1.8, 0.70], [0, 0, 2.5, 1.40]]) {
        const px = ox + dx, pz = oz + dz, base = Math.min(oy, w.height(px, pz)) - 0.6;
        b.box(px, base, pz, pw, oy + ph - base, pw, sandstone[ph > 1 ? 0 : 2]);
        b.box(px, oy + ph - 0.05, pz, pw * 0.84, 0.06, pw * 0.84, verdigris[0]);
      }
      b.column(ox - dir * 0.8, oy + 1.40, oz - 0.8, 0.14, 0.09, 1.25, 8, sandstone[1]);
      b.column(ox - dir * 0.8, oy + 2.65, oz - 0.8, 0.18, 0.04, 0.24, 8, brass);
    }

    const piers = [[-42, -454, 0.25], [-36, -492, -0.35], [38, -462, -0.22], [28, -498, 0.40]];
    for (let i = 0; i < piers.length; i++) {
      const [px, pz, yaw] = piers[i], py = w.height(px, pz), h = 3.2 + (i % 2) * 1.0;
      b.box(px, py - 0.5, pz, 1.8, h + 0.5, 1.5, gobiStone[i % 4], yaw);
      b.box(px, py + h - 0.14, pz, 2.0, 0.20, 1.7, verdigris[0], yaw);
      b.box(px, py + h + 0.06, pz, 1.4, 0.32, 1.25, sandstone[1], yaw);
      block(w, px, pz, 1.1, h + 0.3);
    }
  }

  // Exquisite Snowfield Christmas Tree (base & lush snow-dusted evergreen tiers + wrapped gifts)
  function christmasTreeBase(b, w) {
    if (!w.christmasTree) return;
    const { x, z } = w.christmasTree, y = w.height(x, z);
    // Octagonal timber & stone festive planter base
    b.column(x, y - 0.25, z, 1.35, 1.15, 0.42, 8, stone[2]);
    b.column(x, y + 0.17, z, 1.12, 1.05, 0.24, 8, '#7a3b32');
    b.column(x, y + 0.35, z, 0.34, 0.22, 1.45, 10, timber[0]);
    // 7 lush tiered evergreen boughs with delicate snow frosting on tips
    const tiers = [
      [1.05, 2.35, 1.35], [1.75, 2.05, 1.25], [2.42, 1.72, 1.18],
      [3.05, 1.42, 1.10], [3.65, 1.12, 1.02], [4.22, 0.82, 0.92], [4.75, 0.52, 0.86]
    ];
    for (let t = 0; t < tiers.length; t++) {
      const [bot, rad, h] = tiers[t], n = 14, apex = [x, y + bot + h, z];
      const tips = [], mids = [];
      for (let i = 0; i < n; i++) {
        const a = tau * i / n + t * 0.23;
        const r = rad * (0.86 + 0.20 * ((i + t) % 2));
        tips.push([x + Math.cos(a) * r, y + bot - 0.12, z + Math.sin(a) * r]);
        mids.push([x + Math.cos(a) * r * 0.58, y + bot + h * 0.42, z + Math.sin(a) * r * 0.58]);
      }
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const pineDark = i % 2 ? '#1f5443' : '#25614d';
        const pineMid = i % 2 ? '#2c7058' : '#327b61';
        b.tri(apex, mids[j], mids[i], t >= 4 ? '#c9e0de' : pineMid);
        b.tri(mids[i], mids[j], tips[j], i % 3 === 0 ? '#d8ecec' : pineMid);
        b.tri(mids[i], tips[j], tips[i], pineDark);
        b.tri(mids[i], tips[i], tips[j], pineDark);
      }
    }
    // Wrapped festive gift boxes tucked beneath the boughs
    const gifts = [
      [1.25, 0.95, 0.58, 0.48, 0.58, '#c9413b', '#f5d27a', 0.3],
      [-1.18, 1.05, 0.52, 0.56, 0.48, '#2d7a78', '#f7ebd0', -0.4],
      [0.35, -1.35, 0.64, 0.42, 0.52, '#d99a3e', '#b8322c', 0.15],
      [-0.95, -1.08, 0.46, 0.44, 0.46, '#4876a8', '#f5d27a', 0.6]
    ];
    for (const [dx, dz, gw, gh, gd, col, rib, yaw] of gifts) {
      const gx = x + dx, gz = z + dz, gy = w.height(gx, gz);
      b.box(gx, gy - 0.05, gz, gw, gh + 0.05, gd, col, yaw);
      b.box(gx, gy + gh * 0.5, gz, gw + 0.04, 0.07, gd + 0.04, rib, yaw);
      b.box(gx, gy - 0.02, gz, 0.08, gh + 0.06, gd + 0.04, rib, yaw);
    }
    block(w, x, z, 1.35, 5.8);
  }

  // Separate glowing ornament & fairy-light layer for the Christmas Tree (switches to emissive mode 4 when lit!)
  function christmasTreeLights(b, w) {
    if (!w.christmasTree) return;
    const { x, z } = w.christmasTree, y = w.height(x, z);
    // Spiral golden fairy-light garland (3.5 turns)
    const steps = 54;
    let prev = null;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, ang = t * tau * 3.6;
      const rad = (2.25 * (1 - t) + 0.24) * 0.98;
      const pt = [x + Math.cos(ang) * rad, y + 1.15 + t * 4.35, z + Math.sin(ang) * rad];
      if (prev) b.beam(prev, pt, 0.045, i % 3 === 0 ? '#fff2b0' : '#f5c25b');
      prev = pt;
    }
    // 28 colorful glass ornaments hanging around the boughs
    const orbCols = ['#ff4d4d', '#ffd257', '#6be8dc', '#ff94b8', '#fff4cc'];
    for (let i = 0; i < 28; i++) {
      const t = (i + 0.5) / 28, ang = i * 2.39996;
      const rad = 2.20 * (1 - t * 0.86) + 0.16;
      const ox = x + Math.cos(ang) * rad, oy = y + 1.25 + t * 4.05, oz = z + Math.sin(ang) * rad;
      b.box(ox, oy, oz, 0.18, 0.18, 0.18, orbCols[i % orbCols.length], ang);
    }
    // 3D 5-pointed golden star finial atop the tree
    const sy = y + 5.92;
    const centerF = [x, sy, z + 0.08], centerB = [x, sy, z - 0.08];
    const starPts = [];
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 === 0 ? 0.56 : 0.24;
      starPts.push([x + Math.cos(a) * r, sy + Math.sin(a) * r, z]);
    }
    for (let i = 0; i < 10; i++) {
      const p0 = starPts[i], p1 = starPts[(i + 1) % 10];
      b.tri(centerF, p0, p1, '#ffe47a');
      b.tri(centerB, p1, p0, '#ffd052');
    }
  }

  // Glossy red Peace Apple (平安果) carried by the traveler
  function peaceApple(b) {
    oval(b, [0, 0.16, 0], [0.15, 0.14, 0.15], '#e63939');
    oval(b, [0.05, 0.20, -0.05], [0.06, 0.05, 0.06], '#ff8888');
    b.beam([0, 0.28, 0], [0.02, 0.37, 0.01], 0.022, '#6b4226');
    b.tri([0.02, 0.34, 0], [0.13, 0.38, -0.03], [0.08, 0.30, 0.04], '#4dc46a');
    b.tri([0.02, 0.34, 0], [0.08, 0.30, 0.04], [0.13, 0.38, -0.03], '#3aa655');
  }

  // Desert Musical Stone Circle layout: 7 resonance monoliths in a 150-degree arc facing south-center.
  function musicStoneLayout(w) {
    if (!w || !w.musicStones) return [];
    const { x, z } = w.musicStones, rad = 5.4;
    const heights = [3.55, 3.30, 3.05, 2.82, 2.60, 2.38, 2.18];
    const cols = ['#e67e5e', '#ebb05c', '#e6d865', '#68d49c', '#5bcde0', '#7ca6f0', '#c78ef0'];
    const names = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
    const out = [];
    for (let i = 0; i < 7; i++) {
      // Left (west, i=0 Do) to Right (east, i=6 Si) along northern semicircle so looking north frames 1..7 left-to-right!
      const t = i / 6;
      const ang = (t - 0.5) * (Math.PI * 0.84);
      const sx = x + Math.sin(ang) * rad;
      const sz = z - Math.cos(ang) * rad;
      out.push({ i, x: sx, z: sz, h: heights[i], yaw: -ang, col: cols[i], name: names[i] });
    }
    return out;
  }

  // Carved desert sandstone & bronze resonance stone circle (static base geometry)
  function musicStoneCircleBase(b, w) {
    if (!w.musicStones) return;
    const { x, z } = w.musicStones, y = w.height(x, z);
    // Broad stepped circular sandstone acoustic dais with inlaid brass rings
    b.column(x, y - 0.35, z, 6.9, 6.5, 0.50, 24, sandstone[2]);
    b.column(x, y + 0.14, z, 6.2, 6.0, 0.16, 24, sandstone[0]);
    b.column(x, y + 0.28, z, 3.6, 3.5, 0.05, 24, sandstone[3]);
    b.column(x, y + 0.31, z, 2.2, 2.1, 0.04, 20, verdigris[0]);
    b.column(x, y + 0.33, z, 1.35, 1.30, 0.03, 16, brass);
    // Three carved octave tuning obelisks flanking the south-west & south-east rim (Low / Mid / High)
    for (const [ox, oz, oh, col] of [
      [-4.6, 3.6, 1.45, '#d98a42'],
      [0, 5.2, 1.15, verdigris[1]],
      [4.6, 3.6, 1.65, '#86bfe8']
    ]) {
      const px = x + ox, pz = z + oz, py = w.height(px, pz);
      b.column(px, py - 0.15, pz, 0.42, 0.32, 0.32, 8, sandstone[2]);
      b.column(px, py + 0.17, pz, 0.24, 0.16, oh, 8, sandstone[1]);
      b.column(px, py + 0.17 + oh, pz, 0.18, 0.05, 0.28, 8, col);
      block(w, px, pz, 0.45, oh + 0.5);
    }
    // Seven standing acoustic monoliths with bronze sound-slots & stepped plinths
    const stones = musicStoneLayout(w);
    for (const s of stones) {
      const sy = w.height(s.x, s.z);
      b.column(s.x, sy - 0.32, s.z, 0.96, 0.78, 0.44, 8, sandstone[2], s.yaw);
      b.column(s.x, sy + 0.12, s.z, 0.72, 0.62, 0.18, 8, verdigris[2], s.yaw);
      // Tapered carved stone shaft
      b.box(s.x, sy + 0.28, s.z, 0.92, s.h * 0.56, 0.58, sandstone[s.i % 4], s.yaw);
      b.box(s.x, sy + 0.28 + s.h * 0.56, s.z, 0.78, s.h * 0.44, 0.48, sandstone[(s.i + 1) % 4], s.yaw);
      // Bronze tuning collar & crowning finial cap
      b.box(s.x, sy + 0.28 + s.h * 0.54, s.z, 0.98, 0.12, 0.64, brass, s.yaw);
      b.box(s.x, sy + 0.28 + s.h, s.z, 0.86, 0.16, 0.56, verdigris[0], s.yaw);
      b.column(s.x, sy + 0.44 + s.h, s.z, 0.24, 0.06, 0.32, 8, brassBright, s.yaw);
      block(w, s.x, s.z, 0.72, s.h + 0.8);
    }
  }

  // Individual glowing crystal resonance rune & acoustic halo for each of the 7 stones (index 0..6)
  function musicStoneGlow(b, w, index) {
    const stones = musicStoneLayout(w);
    const s = stones[index];
    if (!s) return;
    const sy = w.height(s.x, s.z);
    // Inlaid glowing resonance crystal bar on front & back of the stone + floating crown prism
    b.box(s.x, sy + 0.58, s.z, 0.28, s.h * 0.66, 0.64, s.col, s.yaw);
    b.box(s.x, sy + 0.28 + s.h * 0.55, s.z, 1.02, 0.16, 0.68, '#fff2c2', s.yaw);
    // Floating diamond crystal above the finial
    const topY = sy + 0.96 + s.h;
    const r = 0.22;
    for (let k = 0; k < 4; k++) {
      const a0 = k * Math.PI / 2, a1 = (k + 1) * Math.PI / 2;
      const p0 = [s.x + Math.cos(a0) * r, topY, s.z + Math.sin(a0) * r];
      const p1 = [s.x + Math.cos(a1) * r, topY, s.z + Math.sin(a1) * r];
      b.tri([s.x, topY + 0.34, s.z], p0, p1, s.col);
      b.tri([s.x, topY - 0.30, s.z], p1, p0, '#fff4cf');
    }
  }

  // Three Realms Ancient Aqueduct Sluice Gates (static stone & bronze housing)
  function sluiceGateBase(b, w) {
    if (!w.sluices) return;
    for (let i = 0; i < w.sluices.length; i++) {
      const s = w.sluices[i], y = w.height(s.x, s.z), yaw = s.yaw || 0;
      const pal = s.realm === 'snow' ? stone : s.realm === 'desert' ? sandstone : gobiStone;
      const sn = Math.sin(yaw), cs = Math.cos(yaw);
      const pt = (lx, ly, lz) => [s.x + lx * cs + lz * sn, y + ly, s.z - lx * sn + lz * cs];
      // Stepped stone foundation & dry spillway apron
      b.box(s.x, y - 0.35, s.z, 3.0, 0.52, 2.6, pal[3], yaw);
      b.box(s.x, y + 0.14, s.z, 2.65, 0.14, 2.25, pal[1], yaw);
      // Left & right massive sluice guide piers with rusted bronze channels
      for (const side of [-1, 1]) {
        const [px, py, pz] = pt(side * 1.05, 0.16, -0.15);
        b.box(px, py, pz, 0.68, 2.65, 0.96, pal[0], yaw);
        b.box(px, py + 2.65, pz, 0.78, 0.22, 1.06, pal[2], yaw);
        const [rx, ry, rz] = pt(side * 0.70, 0.20, -0.15);
        b.box(rx, ry, rz, 0.14, 2.45, 0.30, '#6a4a33', yaw);
      }
      // Heavy stone lintel beam & bronze gear housing crown
      const [lx, ly, lz] = pt(0, 2.74, -0.15);
      b.box(lx, ly, lz, 2.95, 0.42, 1.08, pal[1], yaw);
      b.box(lx, ly + 0.42, lz, 2.60, 0.16, 0.88, verdigris[2], yaw);
      b.column(lx, ly + 0.58, lz, 0.38, 0.24, 0.34, 8, brass, yaw);
      // Front valve pedestal (where the rotating bronze wheel mounts)
      const [vx, vy, vz] = pt(0, 0.16, 0.72);
      b.box(vx, vy, vz, 0.54, 1.15, 0.46, pal[2], yaw);
      b.box(vx, vy + 1.15, vz, 0.62, 0.12, 0.52, brass, yaw);
      // Outflow stone spillway channel extending 3.2m from the gate
      const [cx, cy, cz] = pt(0, 0.08, 2.15);
      b.box(cx, cy - 0.18, cz, 1.48, 0.26, 2.75, pal[3], yaw);
      for (const side of [-1, 1]) {
        const [wx, wy, wz] = pt(side * 0.64, 0.14, 2.15);
        b.box(wx, wy, wz, 0.22, 0.34, 2.75, pal[0], yaw);
      }
      if (s.realm === 'snow') {
        b.box(lx, ly + 0.58, lz, 2.45, 0.10, 0.80, snow, yaw);
      }
      block(w, s.x, s.z, 1.25, 3.1);
    }
  }

  // Rising heavy bronze-and-verdigris sluice shutter door (local origin at gate center ground)
  function sluiceDoor(b) {
    b.box(0, 0.22, -0.15, 1.38, 1.72, 0.16, '#5c4130');
    b.box(0, 0.26, -0.15, 1.20, 1.58, 0.20, verdigris[2]);
    for (const h of [0.46, 0.96, 1.46]) b.box(0, h, -0.15, 1.36, 0.10, 0.24, brass);
    b.column(0, 1.88, -0.15, 0.08, 0.08, 1.05, 8, '#7a593a');
  }

  // Rotating 8-spoked bronze valve wheel (local origin at wheel hub)
  function sluiceWheel(b) {
    const n = 8, r = 0.44;
    b.column(0, -0.05, 0, 0.11, 0.11, 0.10, 10, brassBright);
    for (let i = 0; i < n; i++) {
      const a0 = tau * i / n, a1 = tau * (i + 1) / n;
      const p0 = [Math.cos(a0) * r, Math.sin(a0) * r, 0];
      const p1 = [Math.cos(a1) * r, Math.sin(a1) * r, 0];
      b.beam(p0, p1, 0.055, brass);
      b.beam([0, 0, 0], p0, 0.038, i % 2 ? brassBright : verdigris[0]);
    }
  }

  // Glowing aqueduct rune vein & energized spillway water strip for sluice index 0..2
  function sluiceRune(b, w, idx) {
    const s = w.sluices?.[idx];
    if (!s) return;
    const y = w.height(s.x, s.z), yaw = s.yaw || 0;
    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    const pt = (lx, ly, lz) => [s.x + lx * cs + lz * sn, y + ly, s.z - lx * sn + lz * cs];
    // Glowing rune pillars along both piers & across the lintel
    for (const side of [-1, 1]) {
      const [rx, ry, rz] = pt(side * 1.05, 0.42, 0.35);
      b.box(rx, ry, rz, 0.16, 2.15, 0.08, '#72f0dc', yaw);
    }
    const [lx, ly, lz] = pt(0, 2.86, 0.42);
    b.box(lx, ly, lz, 2.35, 0.14, 0.08, '#ffe28a', yaw);
    // Glowing water ribbon running down the outflow spillway trough
    const [wx, wy, wz] = pt(0, 0.18, 2.15);
    b.box(wx, wy, wz, 0.96, 0.08, 2.65, '#68e8dc', yaw);
    // Floating turquoise diamond crest above the gear crown
    const [tx, ty, tz] = pt(0, 3.85, -0.15);
    const cr = 0.24;
    for (let k = 0; k < 4; k++) {
      const a0 = k * Math.PI / 2, a1 = (k + 1) * Math.PI / 2;
      const p0 = [tx + Math.cos(a0) * cr, ty, tz + Math.sin(a0) * cr];
      const p1 = [tx + Math.cos(a1) * cr, ty, tz + Math.sin(a1) * cr];
      b.tri([tx, ty + 0.38, tz], p0, p1, '#8cf7ea');
      b.tri([tx, ty - 0.32, tz], p1, p0, '#ffe394');
    }
  }

  // Finale Oasis Bloom tiers (tier 0..2 unlocked by opening 1, 2, or 3 sluice gates!)
  function oasisBloom(b, w, tier) {
    const sp = w.spring;
    const count = 14 + tier * 6;
    const rMin = 3.25 + tier * 0.85, rMax = 4.25 + tier * 1.15;
    const leafCols = ['#3c8f68', '#52ab78', '#6ac48a'];
    const flowerCols = tier === 0 ? ['#ffd972', '#fff1b8'] : tier === 1 ? ['#7df5e6', '#ffd27d', '#ff9eb5'] : ['#fff4b8', '#7df5e6', '#ff96b4', '#b4e8ff'];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * tau + tier * 0.37;
      // Leave the south-west approach clear so the traveler & final track stay unobstructed
      const angNorm = ((a % tau) + tau) % tau;
      if (angNorm > 1.05 && angNorm < 1.85) continue;
      const rad = rMin + ((i * 7 + tier * 3) % 10) / 10 * (rMax - rMin);
      const fx = sp.x + Math.cos(a) * rad, fz = sp.z + Math.sin(a) * rad;
      const fy = w.height(fx, fz) - 0.04;
      // Lush emerald grass fan
      for (let k = 0; k < 4; k++) {
        const ka = a + (k - 1.5) * 0.55;
        const h = 0.42 + (k % 2) * 0.22 + tier * 0.08;
        const p0 = [fx - Math.sin(ka) * 0.06, fy, fz + Math.cos(ka) * 0.06];
        const p1 = [fx + Math.sin(ka) * 0.06, fy, fz - Math.cos(ka) * 0.06];
        const tip = [fx + Math.cos(ka) * 0.32, fy + h, fz + Math.sin(ka) * 0.32];
        b.tri(p0, p1, tip, leafCols[(i + k) % leafCols.length]);
        b.tri(p1, p0, tip, leafCols[(i + k) % leafCols.length]);
      }
      // Blooming desert lotus flower crown
      const fh = 0.50 + (i % 3) * 0.14;
      const fCol = flowerCols[i % flowerCols.length];
      b.beam([fx, fy, fz], [fx, fy + fh, fz], 0.032, '#4a9e6e');
      for (let p = 0; p < 5; p++) {
        const pa = p * tau / 5 + i;
        const tip = [fx + Math.cos(pa) * 0.18, fy + fh + 0.08, fz + Math.sin(pa) * 0.18];
        const side1 = [fx + Math.cos(pa - 0.35) * 0.08, fy + fh, fz + Math.sin(pa - 0.35) * 0.08];
        const side2 = [fx + Math.cos(pa + 0.35) * 0.08, fy + fh, fz + Math.sin(pa + 0.35) * 0.08];
        b.tri([fx, fy + fh, fz], side1, tip, fCol);
        b.tri([fx, fy + fh, fz], tip, side2, fCol);
      }
    }
  }

  // Snowfield Viaduct Light Prisms (static pedestals on West & East bridge decks)
  function snowPrismBase(b, w) {
    if (!w.snowPrisms) return;
    const deckY = w.height(-4, -46) + 10.5;
    for (const p of w.snowPrisms) {
      b.column(p.x, deckY + 0.08, p.z, 0.88, 0.72, 0.24, 8, stone[2]);
      b.column(p.x, deckY + 0.32, p.z, 0.56, 0.44, 0.72, 8, stone[0]);
      b.column(p.x, deckY + 1.04, p.z, 0.50, 0.50, 0.08, 8, brass);
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + 0.4;
        b.beam([p.x + Math.cos(a) * 0.42, deckY + 1.08, p.z + Math.sin(a) * 0.42],
          [p.x + Math.cos(a) * 0.28, deckY + 1.72, p.z + Math.sin(a) * 0.28], 0.045, brassBright);
      }
    }
  }

  // Faceted crystal core hovering on bridge prism idx (0=West, 1=East)
  function snowPrismCore(b, w, idx) {
    const p = w.snowPrisms?.[idx];
    if (!p) return;
    const cy = w.height(-4, -46) + 10.5 + 1.56;
    const r = 0.28;
    for (let k = 0; k < 6; k++) {
      const a0 = k * tau / 6, a1 = (k + 1) * tau / 6;
      const p0 = [p.x + Math.cos(a0) * r, cy, p.z + Math.sin(a0) * r];
      const p1 = [p.x + Math.cos(a1) * r, cy, p.z + Math.sin(a1) * r];
      b.tri([p.x, cy + 0.46, p.z], p0, p1, k % 2 ? '#9ef8ee' : '#ffe394');
      b.tri([p.x, cy - 0.42, p.z], p1, p0, '#72e4d8');
    }
  }

  // Luminous light beam shooting from bridge prism idx directly to the 21.5m Observation Tower beacon!
  function snowPrismBeam(b, w, idx) {
    const p = w.snowPrisms?.[idx];
    if (!p) return;
    const startY = w.height(-4, -46) + 10.5 + 1.56;
    const tx = w.relics[0].x, tz = w.relics[0].z - 4.4, ty = w.height(tx, tz) + 14.55;
    b.beam([p.x, startY, p.z], [tx, ty, tz], 0.16, '#84f5ea');
    b.beam([p.x, startY, p.z], [tx, ty, tz], 0.08, '#fff2b8');
  }

  // 21.5m Observation Tower awakened beacon crown + golden beam descending to the Left Eye plinth
  function towerAwakenBeam(b, w) {
    const r = w.relics[0], tx = r.x, tz = r.z - 4.4, ty = w.height(tx, tz) + 14.55;
    const ry = w.height(r.x, r.z) + 0.65;
    b.beam([tx, ty, tz], [r.x, ry, r.z], 0.22, '#ffe48a');
    b.beam([tx, ty, tz], [r.x, ry, r.z], 0.10, '#ffffff');
    for (let i = 0; i < 16; i++) {
      const a0 = i * tau / 16, a1 = (i + 1) * tau / 16, rad = 1.65;
      b.beam([tx + Math.cos(a0) * rad, ty, tz + Math.sin(a0) * rad],
        [tx + Math.cos(a1) * rad, ty, tz + Math.sin(a1) * rad], 0.11, '#ffe48a');
    }
  }

  // Massive crystalline glacial ice seal encasing BOTH the Saint's Left Eye AND the entire lower base of the Observation Tower!
  function eyeIceSeal(b, w) {
    const r = w.relics[0], ry = w.height(r.x, r.z);
    const tx = r.x, tz = r.z - 4.4, ty = w.height(tx, tz);
    const cols = ['#a8e4f5', '#82cde6', '#d6f5ff', '#6ebbd9'];
    // 1. Crystalline ice dome tightly encasing the Left Eye plinth
    for (let i = 0; i < 8; i++) {
      const a0 = i * tau / 8, a1 = (i + 1) * tau / 8, rad = 0.92, topR = 0.24;
      const b0 = [r.x + Math.cos(a0) * rad, ry, r.z + Math.sin(a0) * rad];
      const b1 = [r.x + Math.cos(a1) * rad, ry, r.z + Math.sin(a1) * rad];
      const m0 = [r.x + Math.cos(a0) * (rad * 0.86), ry + 0.92, r.z + Math.sin(a0) * (rad * 0.86)];
      const m1 = [r.x + Math.cos(a1) * (rad * 0.86), ry + 0.92, r.z + Math.sin(a1) * (rad * 0.86)];
      const t0 = [r.x + Math.cos(a0) * topR, ry + 1.85, r.z + Math.sin(a0) * topR];
      const t1 = [r.x + Math.cos(a1) * topR, ry + 1.85, r.z + Math.sin(a1) * topR];
      b.quad(b0, m0, m1, b1, cols[i % 4]);
      b.quad(m0, t0, t1, m1, cols[(i + 1) % 4]);
      b.tri([r.x, ry + 2.08, r.z], t1, t0, '#e6faff');
    }
    // 2. Massive glacial ice sheath & jagged frost spires sealing the entire base & doorway of the 21.5m Observation Tower!
    const ringCount = 12;
    for (let i = 0; i < ringCount; i++) {
      const a0 = i * tau / ringCount, a1 = (i + 1) * tau / ringCount;
      const rBot = 4.25 + (i % 2) * 0.55, rMid = 3.55 + ((i + 1) % 2) * 0.35, rTop = 2.65;
      const hMid = 3.2 + (i % 3) * 0.75, hTop = 5.4 + ((i + 1) % 3) * 1.15;
      const p0 = [tx + Math.cos(a0) * rBot, ty - 0.35, tz + Math.sin(a0) * rBot];
      const p1 = [tx + Math.cos(a1) * rBot, ty - 0.35, tz + Math.sin(a1) * rBot];
      const q0 = [tx + Math.cos(a0) * rMid, ty + hMid, tz + Math.sin(a0) * rMid];
      const q1 = [tx + Math.cos(a1) * rMid, ty + hMid, tz + Math.sin(a1) * rMid];
      const s0 = [tx + Math.cos(a0) * rTop, ty + hTop, tz + Math.sin(a0) * rTop];
      b.quad(p0, q0, q1, p1, cols[i % 4]);
      b.tri(q0, s0, q1, cols[(i + 2) % 4]);
    }
    // 3. Sweeping ice bridge ridges connecting the frozen tower base right into the frozen Left Eye crystal!
    for (const side of [-1, 1]) {
      b.beam([tx + side * 2.1, ty + 2.6, tz + 2.2], [r.x + side * 0.55, ry + 0.85, r.z], 0.42, '#9ce2f5');
      b.beam([tx + side * 1.4, ty + 0.6, tz + 2.6], [r.x + side * 0.85, ry + 0.25, r.z + 0.2], 0.52, '#78c9e6');
    }
  }

  // Glowing acoustic seal barrier inside the Desert Gate arch until broken by Night Musical Stone Circle
  function desertGateSeal(b, w) {
    const r = w.relics[1], x = r.x, z = r.z - 0.8, y = w.height(x, z);
    // Concentric bronze-and-cyan resonant sound rings suspended in the gate portal
    for (const [rad, col] of [[1.65, '#ffe18c'], [1.15, '#72f0dc'], [0.62, '#ffe8a8']]) {
      const segs = 16;
      for (let i = 0; i < segs; i++) {
        const a0 = i * tau / segs, a1 = (i + 1) * tau / segs;
        b.beam([x + Math.cos(a0) * rad, y + 2.35 + Math.sin(a0) * rad, z],
          [x + Math.cos(a1) * rad, y + 2.35 + Math.sin(a1) * rad], 0.08, col);
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      b.beam([x + Math.cos(a) * 0.62, y + 2.35 + Math.sin(a) * 0.62, z],
        [x + Math.cos(a) * 1.68, y + 2.35 + Math.sin(a) * 1.68, z], 0.06, '#a4fff2');
    }
  }

  // Nighttime starlight conduit arc linking the 36m Sunken Astrolabe to the Desert Musical Stone Circle
  function astrolabeStarBeam(b, w) {
    if (!w.astrolabe || !w.musicStones) return;
    const ax = w.astrolabe.x, az = w.astrolabe.z, ay = w.height(ax, az) + 8.4;
    const mx = w.musicStones.x, mz = w.musicStones.z, my = w.height(mx, mz) + 3.8;
    const steps = 16;
    let prev = [ax, ay, az];
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const px = ax + (mx - ax) * t;
      const pz = az + (mz - az) * t;
      const py = ay + (my - ay) * t + Math.sin(t * Math.PI) * 9.5;
      const cur = [px, py, pz];
      b.beam(prev, cur, 0.16, i % 2 ? '#84f5ea' : '#ffe696');
      prev = cur;
    }
  }

  // Gobi 120-degree Bronze Wind-Wheels (static pedestals) & High Overlook Dais for Stage 2 Parallax
  function gobiPuzzleBase(b, w) {
    if (w.gobiWheels) {
      for (const wh of w.gobiWheels) {
        const y = w.height(wh.x, wh.z);
        b.column(wh.x, y - 0.30, wh.z, 1.32, 1.12, 0.42, 9, gobiStone[3]);
        b.column(wh.x, y + 0.12, wh.z, 0.92, 0.72, 1.45, 9, gobiStone[1]);
        b.column(wh.x, y + 1.56, wh.z, 0.78, 0.78, 0.14, 9, brass);
        b.column(wh.x, y + 1.70, wh.z, 0.24, 0.20, 0.85, 9, '#5e4432');
        block(w, wh.x, wh.z, 1.05, 2.8);
      }
    }
    if (w.gobiOverlook) {
      const ov = w.gobiOverlook, y = w.height(ov.x, ov.z);
      // Grand 4.5m High Overlook Dais + smooth walkable 11-step stone staircase on the east side (0.40m rise per step, zero jump needed!)
      const topBase = Math.min(y, w.height(ov.x, ov.z)) - 0.65;
      b.box(ov.x, topBase, ov.z, 5.4, y + ov.h - topBase, 4.6, gobiStone[2]);
      b.box(ov.x, y + ov.h - 0.08, ov.z, 5.52, 0.10, 4.72, sandstone[1]);
      const stairCount = 15;
      const topY = y + ov.h;
      const footY = w.height(ov.x + 2.7 + stairCount * 0.62, ov.z);
      for (let i = 0; i < stairCount; i++) {
        const t = (stairCount - i) / (stairCount + 1);
        const stepTop = footY + (topY - footY) * t;
        const sx = ov.x + 2.7 + 0.32 + i * 0.62;
        const base = Math.min(footY, w.height(sx, ov.z)) - 0.65;
        b.box(sx, base, ov.z, 0.72, stepTop - base, 3.6, gobiStone[i % 4]);
        b.box(sx, stepTop - 0.05, ov.z, 0.74, 0.06, 3.68, sandstone[i % 2 ? 1 : 2]);
      }
      // Golden & turquoise elevated parallax medallion on top of the overlook dais
      b.column(ov.x, y + ov.h + 0.02, ov.z, 1.45, 1.38, 0.06, 12, verdigris[0]);
      b.column(ov.x, y + ov.h + 0.08, ov.z, 0.92, 0.88, 0.04, 12, brass);
      // Flanking low stone lanterns on east/west edges (clear of southern sightline to pillars!)
      for (const side of [-1, 1]) {
        b.column(ov.x + side * 2.2, y + ov.h + 0.02, ov.z - 1.6, 0.24, 0.18, 1.25, 8, gobiStone[2]);
        b.column(ov.x + side * 2.2, y + ov.h + 1.27, ov.z - 1.6, 0.28, 0.08, 0.30, 8, brassBright);
      }
    }
  }

  // Rotating 3-vane (120-degree) Bronze Wind-Wheel Rotor (primary gold pointer vane faces local -Z!)
  function windWheelRotor(b) {
    // Central hub & 3 radial bronze sails spaced 120 deg apart
    b.column(0, -0.14, 0, 0.34, 0.30, 0.28, 9, brassBright);
    for (let k = 0; k < 3; k++) {
      const a = k * tau / 3; // k=0 points along local -Z
      const dx = Math.sin(a), dz = -Math.cos(a);
      const isMain = k === 0;
      const len = isMain ? 1.85 : 1.35;
      b.beam([0, 0, 0], [dx * len, 0.10, dz * len], isMain ? 0.12 : 0.085, isMain ? brassBright : brass);
      // Angled wind sail blade
      const sx = -dz * 0.26, sz = dx * 0.26;
      const p0 = [dx * 0.45, -0.14, dz * 0.45];
      const p1 = [dx * len, -0.04, dz * len];
      const p2 = [dx * len + sx, 0.56, dz * len + sz];
      const p3 = [dx * 0.45 + sx, 0.42, dz * 0.45 + sz];
      const col = isMain ? '#78efe2' : verdigris[0];
      b.quad(p0, p1, p2, p3, col);
      b.quad(p3, p2, p1, p0, col);
      if (isMain) {
        // Prominent glowing spearhead tip on the main pointer vane
        b.tri([dx * (len + 0.38), 0.14, dz * (len + 0.38)],
          [dx * (len - 0.12) - dz * 0.22, 0.14, dz * (len - 0.12) + dx * 0.22],
          [dx * (len - 0.12) + dz * 0.22, 0.14, dz * (len - 0.12) - dx * 0.22], '#ffe89c');
      }
    }
  }

  // Target alignment rune & ground wind-vein from wheel idx toward the Dual Pillars (revealed by Q Left Eye or when locked!)
  function windWheelVein(b, w, idx) {
    const wh = w.gobiWheels?.[idx];
    if (!wh) return;
    const tx = -8.5, tz = -459;
    const dx = tx - wh.x, dz = tz - wh.z, dist = Math.hypot(dx, dz);
    const ux = dx / dist, uz = dz / dist;
    // Target cyan marker notch right in front of the wheel pointing toward the Dual Pillars
    const mx = wh.x + ux * 1.95, mz = wh.z + uz * 1.95, my = w.height(wh.x, wh.z) + 2.25;
    b.box(mx, my - 0.25, mz, 0.32, 0.55, 0.32, '#84f5ea', Math.atan2(ux, -uz));
    // Ground wind-vein dashed glow strip connecting wheel to Dual Pillars
    const segs = 12;
    for (let i = 1; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 0.58) / segs;
      const x0 = wh.x + dx * t0, z0 = wh.z + dz * t0;
      const x1 = wh.x + dx * t1, z1 = wh.z + dz * t1;
      b.beam([x0, w.height(x0, z0) + 0.16, z0], [x1, w.height(x1, z1) + 0.16, z1], 0.12, i % 2 ? '#84f5ea' : '#ffe38e');
    }
  }

  // Iconic 1986 Fleetwood Bounder RV parked at the Gobi badlands edge (Breaking Bad Easter Egg!)
  function breakingBadRV(b, w) {
    if (!w.rv) return;
    const { x, z, yaw = -0.58 } = w.rv, y = w.height(x, z);
    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    const pt = (lx, ly, lz) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
    const cream = '#e8dfc8', creamShade = '#d2c7ad', stripeDark = '#6b3f23', stripeMid = '#b8722c', stripeGold = '#e0a943';
    const glass = '#2a3d46', tire = '#222428', chrome = '#cfd8dc', rust = '#8f5a38';
    // Chassis & 4 dusty rubber wheels
    const [cx, cy, cz] = pt(0, 0.42, 0);
    b.box(cx, cy, cz, 2.30, 0.28, 7.10, '#36383b', yaw);
    for (const sx of [-1.18, 1.18]) for (const sz of [-2.15, 1.95]) {
      const [wx, wy, wz] = pt(sx, 0.02, sz);
      b.box(wx, wy, wz, 0.34, 0.82, 0.82, tire, yaw);
      const [hx, hy, hz] = pt(sx + Math.sign(sx) * 0.14, 0.22, sz);
      b.box(hx, hy, hz, 0.10, 0.40, 0.40, chrome, yaw);
    }
    // Main cream motorhome body
    const [bx, by, bz] = pt(0, 0.68, 0);
    b.box(bx, by, bz, 2.52, 2.48, 7.35, cream, yaw);
    // Iconic 3-band brown / ochre / gold horizontal stripes wrapping the sides
    for (const [hOff, hBand, col] of [[1.05, 0.28, stripeDark], [1.33, 0.22, stripeMid], [1.55, 0.16, stripeGold]]) {
      const [sx, sy, sz] = pt(0, hOff, 0);
      b.box(sx, sy, sz, 2.58, hBand, 7.38, col, yaw);
    }
    // Roof cap, AC unit, exhaust chimney vent & rolled side awning
    const [rx, ry, rz] = pt(0, 3.16, 0);
    b.box(rx, ry, rz, 2.46, 0.14, 7.25, creamShade, yaw);
    const [acx, acy, acz] = pt(0, 3.30, -0.65);
    b.box(acx, acy, acz, 1.25, 0.34, 1.45, '#dcd6c4', yaw);
    const [vx, vy, vz] = pt(0.45, 3.30, 1.45);
    b.column(vx, vy, vz, 0.16, 0.14, 0.56, 8, '#7a7e82', yaw);
    b.column(vx, vy + 0.54, vz, 0.22, 0.08, 0.12, 8, rust, yaw);
    const [awx, awy, awz] = pt(-1.32, 2.86, 0.35);
    b.box(awx, awy, awz, 0.16, 0.16, 4.4, '#c7b897', yaw);
    // Front windshield, chrome bumper & twin round headlights (local -Z is front)
    const [fx, fy, fz] = pt(0, 1.98, -3.69);
    b.box(fx, fy, fz, 2.12, 0.88, 0.08, glass, yaw);
    const [bmx, bmy, bmz] = pt(0, 0.68, -3.76);
    b.box(bmx, bmy, bmz, 2.58, 0.24, 0.20, chrome, yaw);
    for (const sx of [-0.88, 0.88]) {
      const [hlx, hly, hlz] = pt(sx, 1.12, -3.70);
      b.box(hlx, hly, hlz, 0.28, 0.20, 0.08, '#fff1b8', yaw);
    }
    // Side windows & basin-facing entry door on -X side (with metal entry step & tape patches!)
    for (const side of [-1, 1]) {
      for (const wz of [-2.4, 0.9, 2.5]) {
        const [wx, wy, wzz] = pt(side * 1.28, 1.96, wz);
        b.box(wx, wy, wzz, 0.06, 0.68, 1.15, glass, yaw);
      }
    }
    const [dx, dy, dz] = pt(-1.29, 0.86, -0.75);
    b.box(dx, dy, dz, 0.08, 1.92, 0.86, '#dfd5bc', yaw);
    const [dwx, dwy, dwz] = pt(-1.32, 1.98, -0.75);
    b.box(dwx, dwy, dwz, 0.06, 0.56, 0.56, glass, yaw);
    const [stx, sty, stz] = pt(-1.52, 0.42, -0.75);
    b.box(stx, sty, stz, 0.44, 0.10, 0.92, '#7d8387', yaw);
    // Collision blocks along front & rear of chassis (door side remains cleanly approachable)
    const [c1x, , c1z] = pt(0, 0, -1.8);
    const [c2x, , c2z] = pt(0, 0, 1.8);
    block(w, c1x, c1z, 1.65, 3.4);
    block(w, c2x, c2z, 1.65, 3.4);
  }

  // Glowing electric-blue crystalline powder pouch (Breaking Bad Easter Egg pickup!)
  function bluePowderPouch(b) {
    oval(b, [0, 0.16, 0], [0.18, 0.15, 0.16], '#dff2fa');
    oval(b, [0, 0.23, 0], [0.14, 0.10, 0.13], '#38c8ff');
    b.column(0, 0.30, 0, 0.08, 0.11, 0.07, 8, '#c2dce8');
    // Sparkling sky-blue crystal shards peeking out the top of the pouch
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.3;
      b.box(Math.cos(a) * 0.06, 0.34, Math.sin(a) * 0.06, 0.07, 0.10, 0.07, i % 2 ? '#5ae2ff' : '#a8f2ff', a);
    }
  }

  // Adorable miniature luminous Sky Ray companion (glides gracefully beside the traveler!)
  function miniSkyRay(b) {
    const body = '#5ad8ff', wing = '#8ef0ff', tip = '#ffe48a', belly = '#e6fbff';
    // Sleek diamond manta torso
    b.tri([0, 0.05, -0.34], [-0.14, 0.02, 0.06], [0.14, 0.02, 0.06], body);
    b.tri([-0.14, 0.02, 0.06], [0, 0.03, 0.24], [0.14, 0.02, 0.06], belly);
    // Swept glowing wings
    for (const s of [-1, 1]) {
      b.tri([0, 0.04, -0.24], [s * 0.42, 0.06, 0.02], [s * 0.12, 0.02, 0.14], wing);
      b.tri([s * 0.42, 0.06, 0.02], [s * 0.56, 0.09, 0.16], [s * 0.12, 0.02, 0.14], tip);
      b.tri([s * 0.12, 0.02, 0.14], [s * 0.42, 0.06, 0.02], [0, 0.04, -0.24], belly);
    }
    // Delicate trailing luminous whip tail
    b.beam([0, 0.02, 0.22], [0, 0.0, 0.54], 0.028, wing);
    b.beam([0, 0.0, 0.54], [0, 0.02, 0.78], 0.018, tip);
  }

  // Ancient Desert Sandstone Sarcophagus (JoJo Part 2 Stone Mask Easter Egg!)
  function sarcophagusBase(b, w) {
    if (!w.sarcophagus) return;
    const { x, z, yaw = 0.42 } = w.sarcophagus, y = w.height(x, z);
    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    const pt = (lx, ly, lz) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
    // Stepped desert sandstone plinth
    b.box(x, y - 0.30, z, 2.25, 0.42, 3.25, sandstone[2], yaw);
    b.box(x, y + 0.12, z, 1.85, 0.16, 2.85, sandstone[0], yaw);
    // Hollow stone sarcophagus walls (left, right, head, foot) + dark recessed bed
    const [bx, by, bz] = pt(0, 0.28, 0);
    b.box(bx, by, bz, 1.32, 0.28, 2.28, '#382a24', yaw);
    for (const side of [-1, 1]) {
      const [wx, wy, wz] = pt(side * 0.62, 0.28, 0);
      b.box(wx, wy, wz, 0.22, 0.72, 2.48, sandstone[1], yaw);
      const [tx, ty, tz] = pt(side * 0.74, 0.56, 0);
      b.box(tx, ty, tz, 0.05, 0.14, 2.25, verdigris[0], yaw);
    }
    for (const end of [-1, 1]) {
      const [ex, ey, ez] = pt(0, 0.28, end * 1.14);
      b.box(ex, ey, ez, 1.46, 0.72, 0.22, sandstone[2], yaw);
    }
    // Corner bronze bosses
    for (const sx of [-0.68, 0.68]) for (const sz of [-1.18, 1.18]) {
      const [cx, cy, cz] = pt(sx, 0.96, sz);
      b.box(cx, cy, cz, 0.16, 0.12, 0.16, brass, yaw);
    }
    block(w, x, z, 1.45, 1.4);
  }

  // Heavy carved sandstone sarcophagus lid (local origin at sarcophagus center ground)
  function sarcophagusLid(b) {
    b.box(0, 0.98, 0, 1.56, 0.20, 2.60, sandstone[0]);
    b.box(0, 1.18, 0, 1.24, 0.14, 2.24, sandstone[3]);
    b.box(0, 1.32, 0, 0.44, 0.08, 1.65, brass);
    b.column(0, 1.38, -0.35, 0.26, 0.18, 0.08, 8, verdigris[0]);
    b.column(0, 1.44, -0.35, 0.12, 0.04, 0.10, 6, '#e0354b');
  }

  // JoJo Part 2 Stone Mask inlaid with the radiant crimson Red Stone of Aja! (local -Z faces forward)
  function stoneMask(b) {
    const maskStone = '#7c8482', maskShade = '#58605f', maskHi = '#9aa3a0', fang = '#e6e8e2';
    // Sculpted ancient stone faceplate & dramatic brow/cheekbones
    b.box(0, 0, 0, 0.34, 0.44, 0.10, maskStone);
    b.box(0, 0.12, -0.04, 0.36, 0.14, 0.08, maskHi);
    b.box(0, -0.14, -0.02, 0.24, 0.16, 0.10, maskShade);
    // Fierce glowing eye sockets & sculpted nose bridge
    for (const s of [-1, 1]) {
      b.box(s * 0.085, 0.06, -0.06, 0.08, 0.045, 0.04, '#1b1d20');
      b.box(s * 0.085, 0.06, -0.075, 0.04, 0.022, 0.02, '#ff6e84');
      // Carved Aztec cheek engravings & fangs
      b.beam([s * 0.15, 0.14, -0.06], [s * 0.12, -0.12, -0.06], 0.025, maskShade);
      b.tri([s * 0.055, -0.12, -0.07], [s * 0.095, -0.12, -0.07], [s * 0.075, -0.20, -0.08], fang);
    }
    b.box(0, -0.02, -0.065, 0.055, 0.14, 0.05, maskHi);
    // Radiant faceted crimson RED STONE OF AJA inlaid at the forehead!
    b.column(0, 0.14, -0.08, 0.075, 0.05, 0.05, 8, brassBright);
    b.tri([0, 0.22, -0.12], [-0.055, 0.15, -0.095], [0.055, 0.15, -0.095], '#ff2442');
    b.tri([0, 0.08, -0.12], [0.055, 0.15, -0.095], [-0.055, 0.15, -0.095], '#ff5e78');
    b.box(0, 0.15, -0.105, 0.05, 0.05, 0.05, '#ff8fa0');
  }

  function build(b, w) {
    flag(b, w);
    tower(b, w);
    gate(b, w);
    canyon(b, w);
    spring(b, w);
    midgroundRuins(b, w);
    ancientRoad(b, w);
    microPOIs(b, w);
    beadOverlooks(b, w);
    monuments(b, w);
    christmasTreeBase(b, w);
    musicStoneCircleBase(b, w);
    sluiceGateBase(b, w);
    snowPrismBase(b, w);
    gobiPuzzleBase(b, w);
    breakingBadRV(b, w);
    sarcophagusBase(b, w);
    if (w.campfire) campfire(b, w, w.campfire.x, w.campfire.z);
    if (w.sundial) sundial(b, w, w.sundial.x, w.sundial.z);
    // Low octagonal carved trail markers (keep height <= 0.28 so glowing glyph chevrons stay clear)
    for (let i = 0; i < w.signs.length; i++) {
      const { x, z } = w.signs[i], y = w.height(x, z);
      b.column(x, y - 0.16, z, 0.66, 0.56, 0.24, 8, sandstone[0], i * 0.62);
      b.column(x, y + 0.08, z, 0.52, 0.46, 0.14, 8, sandstone[3], i * 0.62);
      b.column(x, y + 0.22, z, 0.28, 0.24, 0.04, 8, verdigris[0], i * 0.62 + 0.3);
    }
    if (w.carvings) {
      for (let i = 0; i < w.carvings.length; i++) {
        const { x, z } = w.carvings[i], y = w.height(x, z);
        b.column(x, y - 0.14, z, 0.60, 0.50, 0.22, 8, gobiStone[0], i * 0.9);
        b.column(x, y + 0.08, z, 0.46, 0.40, 0.12, 8, sandstone[2], i * 0.9);
        b.column(x, y + 0.20, z, 0.24, 0.20, 0.03, 8, brass, i * 0.9);
      }
    }
    if (w.steles) {
      w.steles.forEach((s, i) => stele(b, w, s.x, s.z, s.yaw || 0, i === 0));
    }
    for (const [x, z, seed] of [[-5, 14, 1], [-12, -28, 2], [-12, -58, 3], [2, -104, 4]]) {
      cairn(b, w, x, z, seed);
    }
  }

  function buildFoliage(b, w) {
    flagCloth(b, w);
    // Observation tower roof spire survey pennant (21.5m tower height)
    const tr = w.relics[0], tx = tr.x, tz = tr.z - 4.4, ty = w.height(tx, tz);
    pennant(b, [tx + 0.05, ty + 19.65, tz], 1, 0, 2.25, 0.80, 0.34, 8, 3,
      ['#2d8e84', '#40a89b', '#226b64'], '#e5b96a', 3.4, true);

    // Tundra prayer-flag cloth banners (6 staggered flags along slung rope)
    const prayerCols = ['#d96846', '#e8b954', '#4a9e95', '#e6dec8', '#c45b44', '#5680a6'];
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const px = 6.3 + t * 3.35, pz = -134.1 - t * 3.95;
      const py = w.height(px, pz) + 1.48 - Math.sin(t * Math.PI) * 0.10;
      pennant(b, [px, py, pz], 0.72, 0.68, 0.62, 0.34, 0.28, 4, 2,
        [prayerCols[i]], null, 1.8 + i * 0.7, false);
    }

    // Gobi wind-chime cloth tassels (6.8, -236)
    for (let i = 0; i < 3; i++) {
      const gx = 6.2 + i * 1.1, gz = -236 - (i % 2) * 0.9, gy = w.height(gx, gz);
      const h = 1.72 + i * 0.26;
      pennant(b, [gx + 0.28, gy + h - 0.56, gz], 0.85, 0.52, 0.44, 0.16, 0.07, 4, 2,
        [i % 2 ? '#c85b42' : '#d69f4c'], null, 4.1 + i * 1.1, false);
    }

    // Wind-swaying oasis sedge tufts strictly outside the spring basin rim (r = 3.65..4.15)
    const sp = w.spring;
    const sedgeCols = ['#6c8056', '#849663', '#a69d6c'];
    for (let i = 0; i < 10; i++) {
      const a = 2.55 + i * 0.42;
      const rx = sp.x + Math.cos(a) * (3.72 + (i % 3) * 0.22);
      const rz = sp.z + Math.sin(a) * (3.72 + (i % 3) * 0.22);
      const ry = w.height(rx, rz) - 0.03;
      for (let k = 0; k < 5; k++) {
        const ka = a + (k - 2) * 0.36;
        const dx = Math.cos(ka) * 0.24, dz = Math.sin(ka) * 0.24, h = 0.44 + (k % 3) * 0.14;
        const p0 = [rx - Math.sin(ka) * 0.04, ry, rz + Math.cos(ka) * 0.04];
        const p1 = [rx + Math.sin(ka) * 0.04, ry, rz - Math.cos(ka) * 0.04];
        const tip = [rx + dx, ry + h, rz + dz];
        if (b.setSway) b.setSway([0, 0, 0.95], i * 0.7 + k * 0.3);
        b.tri(p0, p1, tip, sedgeCols[(i + k) % 3]);
        b.tri(p1, p0, tip, sedgeCols[(i + k) % 3]);
      }
    }
    if (b.setSway) b.setSway(0, 0);
  }

  // Small faceted reliquaries, identifiable by silhouette at walking distance.
  function oval(b,center,radii,color) {
    const [cx,cy,cz]=center,[rx,ry,rz]=radii;
    const at=(lat,lon)=>[cx+rx*Math.cos(lat)*Math.cos(lon),cy+ry*Math.sin(lat),cz+rz*Math.cos(lat)*Math.sin(lon)];
    for(let row=0;row<8;row++)for(let i=0;i<16;i++){
      const a=(row/8-.5)*Math.PI,beta=a+Math.PI/8,l=i*tau/16,m=(i+1)*tau/16;
      b.quad(at(a,l),at(beta,l),at(beta,m),at(a,m),color);
    }
  }
  function saintEye(b){
    oval(b,[0,.53,0],[.40,.26,.27],'#f0dfb8');
    oval(b,[0,.53,.21],[.18,.19,.095],'#327e79');
    oval(b,[0,.53,.29],[.083,.095,.027],'#20393e');
    oval(b,[-.042,.58,.315],[.029,.033,.009],'#fff9d5');
    for(const side of [-1,1]){
      let last=[-.43,.53,0];
      for(let i=1;i<=16;i++){
        const t=i/16,p=[-.43+.86*t,.53+side*.265*Math.sin(Math.PI*t),.07*Math.sin(Math.PI*t)];
        b.beam(last,p,.036,'#bf9657');last=p;
      }
    }
  }
  function saintArm(b){
    const ivory='#dfcaa3',shade='#b79e79';
    oval(b,[-.065,1.08,0],[.126,.136,.11],ivory);
    b.beam([-.065,1.05,0],[.04,.68,0],.143,ivory);
    oval(b,[.04,.66,0],[.10,.095,.095],shade);
    for(const side of [-1,1])b.beam([.04+side*.055,.67,0],[.025+side*.044,.32,.04],.064,ivory);
    oval(b,[.016,.248,.05],[.112,.115,.065],ivory);
    for(let i=0;i<4;i++){
      const x=-.069+i*.051,h=.075+Math.abs(i-1)*.024;
      b.beam([x,.20,.056],[x-.022,h,.073],.035,ivory);
      b.beam([x-.022,h,.073],[x-.023,h-.042,.043],.030,shade);
    }
    b.beam([.095,.28,.05],[.163,.19,.09],.045,ivory);
    let previous;
    for(let i=0;i<=38;i++){
      const t=i/38,a=t*tau*2.35;
      const p=[.035-.06*t+.145*Math.cos(a),.30+t*.73,.115*Math.sin(a)];
      if(previous)b.beam(previous,p,.023,'#d19b49');previous=p;
    }
  }
  function saintHeart(b){
    garment(b,[[.12,.045,.045,-.055],[.27,.16,.14,-.04],[.50,.285,.22,0],[.67,.31,.23,0],[.79,.255,.18,.015],[.82,.12,.10,0]],
      ['#9c424d','#ae5057','#a2424d','#ba6064','#9e4553']);
    oval(b,[-.16,.73,.018],[.16,.13,.16],'#bc6265');
    b.beam([-.05,.74,0],[-.12,.96,.015],.115,'#ad575d');
    b.beam([-.12,.96,.015],[.035,1.02,.025],.10,'#cc9676');
    b.beam([.13,.75,.01],[.22,.91,-.02],.085,'#866275');
    for(const side of [-1,1]){
      b.beam([-.025,.70,side*.222],[-.09,.51,side*.197],.033,'#ecc581');
      b.beam([-.09,.51,side*.197],[.035,.30,side*.125-.03],.023,'#d3a674');
      b.beam([-.09,.51,side*.197],[-.19,.44,side*.112],.019,'#d3a674');
    }
  }
  function relic(b,index){
    [saintEye,saintArm,saintHeart][index](b);
  }

  // 16-facet Johnny Joestar inspired frontier explorer. Local -Z is forward.
  function garment(b, rings, colors, facets = 16) {
    const point = ([y, width, depth, cz], i) => {
      const a = (i + 0.5) * tau / facets;
      return [width * Math.cos(a), y, cz + depth * Math.sin(a)];
    };
    for (let j = 1; j < rings.length; j++) for (let i = 0; i < facets; i++) {
      const lo = rings[j - 1], hi = rings[j], next = i + 1;
      b.quad(point(lo, i), point(hi, i), point(hi, next), point(lo, next), colors[(j - 1) % colors.length]);
      if (j === 1) b.tri([0, lo[0], lo[3]], point(lo, i), point(lo, next), colors[0]);
      if (j === rings.length - 1) b.tri([0, hi[0], hi[3]], point(hi, next), point(hi, i), colors[(j - 1) % colors.length]);
    }
  }

  function clothPoint(rings, angle, y, offset = 0.003, facets = 16) {
    let j = 1;
    while (j < rings.length - 1 && y > rings[j][0]) j++;
    const lo = rings[j - 1], hi = rings[j], t = Math.max(0, Math.min(1, (y - lo[0]) / (hi[0] - lo[0])));
    const mix = i => lo[i] + (hi[i] - lo[i]) * t;
    const sector = tau / facets, delta = angle - Math.round(angle / sector) * sector;
    const edge = Math.cos(sector * 0.5) / Math.cos(delta);
    return [Math.sin(angle) * (mix(1) * edge + offset), y, mix(3) + Math.cos(angle) * (mix(2) * edge + offset)];
  }

  function star(b, rings, angle, y, size, color, radius, trim = false, facets = 16) {
    function layer(scale, ink, lift) {
      const center = clothPoint(rings, angle, y, lift, facets);
      function tip(i) {
        const a = i * Math.PI / 5, r = size * scale * (i % 2 ? 0.43 : 1);
        return clothPoint(rings, angle + Math.sin(a) * r / radius, y + Math.cos(a) * r, lift, facets);
      }
      for (let i = 0; i < 10; i++) b.tri(center, tip(i), tip(i + 1), ink);
    }
    if (trim) layer(1.18, '#284e78', 0.006);
    layer(1, color, trim ? 0.012 : 0.006);
  }

  const jacket = [[.84, .238, .178, 0], [.95, .236, .172, 0], [1.09, .256, .179, 0], [1.22, .294, .194, 0],
    [1.33, .318, .202, 0], [1.41, .292, .182, 0], [1.47, .166, .136, 0]];
  const cap = [[1.77, .236, .222, -.012], [1.79, .258, .241, -.012], [1.84, .260, .244, -.010],
    [1.89, .257, .240, -.006], [1.95, .246, .228, .004], [1.99, .234, .215, .012], [2.045, .173, .168, .023], [2.078, .072, .088, .036]];
  const trouser = [[-.43, .083, .090, 0], [-.33, .100, .114, -.008], [-.18, .125, .138, 0], [-.05, .132, .140, 0], [.04, .135, .142, 0]];
  const sleeve = [[-.28, .078, .079, 0], [-.20, .092, .089, 0], [-.10, .110, .104, 0], [-.02, .118, .109, 0], [.04, .091, .090, 0]];
  const sky = '#63b9e8', ice = '#f6f5e9', ink = '#294b78', coral = '#eb837e', gold = '#ffd36d';

  const traveler = {
    coat(b) {
      // Breeches pelvis & star-trimmed jacket
      garment(b, [[.74, .235, .156, 0], [.81, .251, .184, 0], [.92, .238, .176, 0]], ['#6096c3', sky], 16);
      garment(b, jacket, ['#76c7eb', '#82cdef', sky, '#468cbd', '#519bc7', '#67b4de'], 16);
      star(b, jacket, 0, 1.235, .135, ice, .29, true, 16);
      for (const side of [-1, 1]) {
        star(b, jacket, side * .96, 1.08, .046, ice, .25, true, 16);
        star(b, jacket, Math.PI + side * .56, 1.32, .075, ice, .30, true, 16);
        const seam = [[side * .088, 1.438, -.13], [side * .054, 1.370, -.182], [side * .029, 1.32, -.193]];
        b.beam(seam[0], seam[1], .024, ink); b.beam(seam[1], seam[2], .022, ink);
        // Navy & gold shoulder piping
        b.beam([side * .15, 1.44, 0], [side * .28, 1.39, 0], .024, ink);
      }
      // Sculpted belt, brass eyelets, gold buckle & side leather pouch
      garment(b, [[.898, .249, .184, 0], [.924, .252, .187, 0], [.974, .243, .181, 0]], ['#e8bc74', ink], 16);
      b.box(0, .912, -.178, .102, .070, .026, gold);
      b.box(0, .928, -.193, .050, .036, .014, '#875337');
      b.box(.22, .91, .02, .09, .14, .14, '#7d4e34', .15);
      b.box(.225, .96, .02, .095, .05, .145, '#a8704a', .15);
      b.box(.27, .93, .02, .02, .035, .035, gold, .15);
      b.beam([.152, .948, .11], [.205, .953, .081], .026, gold);
      b.beam([0, .977, -.171], [0, 1.38, -.191], .015, '#dcecf2');

      // Frontier surveyor's lower-back bedroll & brass map scroll case (positioned below the back star!)
      b.column(-.12, 1.00, .188, .062, .062, .26, 10, '#9e8d6a', Math.PI / 2);
      for (const sx of [-.07, .07]) b.beam([sx, .95, .165], [sx, 1.05, .215], .022, '#694028');
      b.beam([-.14, .92, .185], [.14, .96, .190], .048, brass);
      // Diagonal leather cross-body strap from left shoulder to right hip pouch
      b.beam([-.17, 1.43, -.14], [.19, .96, -.15], .026, '#75462c');
      b.beam([-.17, 1.43, .14], [.19, .96, .15], .026, '#75462c');
      b.box(-.09, 1.31, -.185, .048, .048, .022, gold);

      // Shearling-trimmed high expedition collar & coral neckerchief
      garment(b, [[1.43, .136, .133, 0], [1.47, .150, .138, 0], [1.50, .144, .130, 0], [1.54, .114, .108, 0]],
        [ink, '#dfd8c5', coral], 16);
      // 16-facet head, ears, cheekbones, nose, eyes, brows, lips
      garment(b, [[1.493, .075, .085, -.012], [1.55, .134, .144, -.018], [1.62, .179, .181, -.02],
        [1.725, .196, .184, -.012], [1.81, .187, .178, 0]], ['#d89b74', '#efbb8d', '#f3c797', '#efbd91'], 16);
      for (const side of [-1, 1]) {
        b.box(side * .184, 1.665, -.02, .036, .075, .055, '#e8b086');
        b.beam([side * .148, 1.626, -.098], [side * .175, 1.69, -.060], .060, '#e6ad83');
        b.beam([side * .034, 1.695, -.191], [side * .125, 1.702, -.175], .028, '#fff4df');
        b.box(side * .077, 1.682, -.198, .032, .033, .012, '#346775', side * .18);
        b.box(side * .077, 1.682, -.203, .014, .015, .008, '#172830', side * .18);
        b.beam([side * .031, 1.726, -.194], [side * .129, 1.738, -.170], .020, '#9e753c');
      }
      b.tri([-.020, 1.686, -.192], [0, 1.635, -.232], [.030, 1.633, -.188], '#dea57e');
      b.beam([-.048, 1.603, -.184], [.045, 1.603, -.183], .012, '#aa705f');

      // 15 multi-segment layered golden curls peeking under beanie
      for (let i = -7; i <= 7; i++) {
        const a = i * 0.24, sn = Math.sin(a), cs = Math.cos(a), h = 1.532 + 0.028 * Math.cos(i * 1.6);
        const curl = (r, t, y) => [sn * r + cs * t, y, cs * r - sn * t];
        const root = curl(.158, 0, 1.80), crest = curl(.192, .014, 1.665);
        const bend = curl(.196, .035, h + .05), tip = curl(.208, -.006, h);
        b.beam(root, crest, .062, '#d9a14b');
        b.beam(crest, bend, .052, '#ffdc88');
        b.beam(bend, tip, .038, '#f9ca6c');
        b.beam(tip, curl(.192, -.026, h + .025), .026, '#e5ac52');
      }
      for (const side of [-1, 1]) {
        b.beam([side * .114, 1.80, -.16], [side * .158, 1.745, -.168], .064, '#ffdb83');
        b.beam([side * .158, 1.75, -.168], [side * .148, 1.692, -.152], .048, '#dfae55');
      }
      // 16-facet ribbed knit beanie + 3 trimmed stars + 16-segment beveled gold horseshoe
      garment(b, cap, [ink, '#66b1dc', '#84cbe9', '#95d6f0', '#9dddf2', '#88cbe9', '#75bce0'], 16);
      for (let i = 0; i < 40; i++) {
        const a = i * tau / 40;
        b.beam(clothPoint(cap, a, 1.796, .003, 16), clothPoint(cap, a, 1.868, .003, 16), .009, '#a1dafa');
      }
      for (const a of [-1.38, 1.38, 0]) star(b, cap, a, 1.933, .062, ice, .24, true, 16);
      for (const [width, color, z] of [[.046, ink, -.246], [.028, gold, -.258]]) {
        const arc = [];
        for (let i = 0; i <= 14; i++) {
          const t = i / 14, ang = -0.35 + t * (Math.PI + 0.70);
          arc.push([Math.cos(ang) * 0.072, 1.862 - Math.sin(ang) * 0.068]);
        }
        for (let i = 1; i < arc.length; i++) b.beam([...arc[i - 1], z], [...arc[i], z], width, color);
        for (const side of [-1, 1]) b.beam([side * .048, 1.918, z], [side * .076, 1.916, z], width, color);
      }
    },
    arm(b) {
      garment(b, sleeve, ['#4c91be', '#5fa8d3', sky, '#76c5ea'], 14);
      for (const a of [0, Math.PI, 0.5 * Math.PI, -0.5 * Math.PI]) star(b, sleeve, a, -.115, .045, ice, .11, false, 14);
    },
    forearm(b) {
      garment(b, [[-.238, .065, .067, 0], [-.202, .077, .075, 0], [-.12, .083, .082, 0], [-.05, .087, .086, 0], [.020, .079, .081, 0]],
        [ink, '#6eb9df', '#77c2e6', sky], 14);
      garment(b, [[-.248, .072, .073, 0], [-.206, .079, .078, 0]], ['#73472e', '#8c5a3c'], 12);
      b.box(0, -.226, -.072, .024, .022, .016, gold);
      garment(b, [[-.325, .046, .054, -.01], [-.284, .064, .074, -.01], [-.22, .059, .064, 0]], ['#dcae85', '#efc39a'], 12);
      b.beam([0, -.305, -.052], [0, -.348, -.036], .032, '#e3b68c');
    },
    thigh(b) {
      garment(b, trouser, ['#6da6cc', '#7db9dc', '#85c4e5', '#77b5d8'], 14);
      for (const a of [0, Math.PI, 0.5 * Math.PI, -0.5 * Math.PI]) star(b, trouser, a, -.205, .050, ice, .118, false, 14);
    },
    shin(b) {
      garment(b, [[-.40, .074, .083, 0], [-.29, .084, .095, 0], [-.16, .091, .108, .007], [-.125, .101, .113, .008],
        [-.098, .099, .109, .008], [.020, .086, .095, 0]], ['#634754', '#765056', '#634855', '#dfac72', '#83bbdd'], 14);
    },
    boot(b) {
      // Sole bottom remains at exact y = -0.115 for IK footing contact
      b.box(0, -.115, -.058, .174, .036, .295, '#3b3444');
      b.box(0, -.108, .048, .162, .044, .09, '#2e2937');
      garment(b, [[-.09, .092, .148, -.058], [-.052, .095, .154, -.064], [-.01, .086, .136, -.052],
        [.022, .079, .115, -.038], [.054, .075, .081, 0]], ['#835657', '#9a6963', '#8c5e5a', '#785155'], 14);
      b.beam([-.065, -.007, -.102], [.065, -.007, -.102], .028, '#e6ba78');
      b.beam([-.082, -.042, .078], [0, -.052, .106], .020, '#5a3a35');
      b.beam([.082, -.042, .078], [0, -.052, .106], .020, '#5a3a35');
      b.box(0, -.04, .102, .052, .032, .032, gold);
    },
    scarf(b) {
      const segs = [[-.030, 0, 0], [.034, 0, 0], [.056, -.078, .036], [-.006, -.080, .037],
        [.084, -.154, .072], [.020, -.158, .074], [.068, -.235, .122], [.004, -.228, .118]];
      for (let i = 0; i < 6; i += 2) {
        const col = i < 2 ? coral : i < 4 ? '#f0a27a' : '#e8c474';
        b.quad(segs[i], segs[i + 1], segs[i + 2], segs[i + 3], col);
        b.quad(segs[i + 3], segs[i + 2], segs[i + 1], segs[i], col);
      }
    },
    // Reward Hat: an adorable miniature Snow Fox perched right on top of the traveler's head!
    foxHat(b) {
      const y0 = 2.04;
      const fur = '#f4fafe', shade = '#cfe3ec', glow = '#9cf5e7', nose = '#23323b', cheek = '#ffb2b8', scarfRed = '#d9453e';
      // Warm festive crimson-gold trim band around the hat base
      b.column(0, y0 - 0.04, 0.01, 0.23, 0.21, 0.055, 16, scarfRed);
      b.column(0, y0 + 0.01, 0.01, 0.20, 0.19, 0.025, 16, gold);
      // Mini perched fox body sitting proudly atop the cap
      b.box(0, y0 + 0.09, 0.04, 0.19, 0.15, 0.30, fur);
      b.box(0, y0 + 0.10, -0.07, 0.20, 0.16, 0.14, '#ffffff');
      // Cute fox head, snout, rosy cheeks & tall pointed ears
      b.box(0, y0 + 0.22, -0.11, 0.19, 0.16, 0.18, fur);
      b.box(0, y0 + 0.19, -0.22, 0.09, 0.075, 0.11, shade);
      b.box(0, y0 + 0.20, -0.28, 0.036, 0.036, 0.036, nose);
      for (const s of [-1, 1]) {
        b.tri([s * 0.03, y0 + 0.30, -0.09], [s * 0.10, y0 + 0.30, -0.09], [s * 0.09, y0 + 0.44, -0.11], fur);
        b.tri([s * 0.10, y0 + 0.30, -0.09], [s * 0.03, y0 + 0.30, -0.09], [s * 0.09, y0 + 0.44, -0.11], cheek);
        b.box(s * 0.068, y0 + 0.23, -0.205, 0.028, 0.030, 0.02, nose);
        // Four tiny paws gripping the top of the beanie
        b.box(s * 0.08, y0 + 0.03, -0.09, 0.055, 0.06, 0.08, shade);
        b.box(s * 0.08, y0 + 0.03, 0.12, 0.055, 0.06, 0.08, shade);
      }
      // Fluffy glowing tail curled playfully up and over the back of the head!
      b.beam([0, y0 + 0.12, 0.18], [0.06, y0 + 0.23, 0.31], 0.08, fur);
      b.beam([0.06, y0 + 0.23, 0.31], [0.11, y0 + 0.29, 0.41], 0.09, glow);
      b.beam([0.11, y0 + 0.29, 0.41], [0.13, y0 + 0.26, 0.48], 0.05, '#ffffff');
    }
  };

  function flame(b) {
    // Multi-layered 3D tapered flame tongues for animated shader fire
    const layers = [
      { r: 0.24, h: 0.82, colBot: '#fff0a8', colMid: '#ff8a24', colTop: '#d93814', segs: 8, rot: 0 },
      { r: 0.17, h: 0.96, colBot: '#ffffff', colMid: '#ffb844', colTop: '#ff5218', segs: 6, rot: 0.5 }
    ];
    for (const L of layers) {
      for (let i = 0; i < L.segs; i++) {
        const a0 = tau * i / L.segs + L.rot, a1 = tau * (i + 1) / L.segs + L.rot;
        const x0 = Math.cos(a0) * L.r, z0 = Math.sin(a0) * L.r;
        const x1 = Math.cos(a1) * L.r, z1 = Math.sin(a1) * L.r;
        const m0 = [x0 * 0.55, L.h * 0.48, z0 * 0.55], m1 = [x1 * 0.55, L.h * 0.48, z1 * 0.55];
        const tip = [0, L.h, 0];
        b.tri([x0, 0, z0], [x1, 0, z1], m1, L.colBot);
        b.tri([x0, 0, z0], m1, m0, L.colBot);
        b.tri(m0, m1, tip, L.colTop);
      }
    }
  }

  function bird(b) {
    const body = '#2a333d', tip = '#475666';
    b.tri([0, 0, 0.34], [-0.12, 0.02, -0.18], [0.12, 0.02, -0.18], body);
    b.tri([-0.08, 0.02, -0.18], [-0.20, 0.04, -0.34], [0, 0.02, -0.30], tip);
    b.tri([0.08, 0.02, -0.18], [0, 0.02, -0.30], [0.20, 0.04, -0.34], tip);
    b.tri([0, 0, 0.16], [-0.62, 0.14, -0.02], [-0.10, 0.02, -0.14], body);
    b.tri([-0.62, 0.14, -0.02], [-1.05, 0.10, -0.18], [-0.10, 0.02, -0.14], tip);
    b.tri([0, 0, 0.16], [0.10, 0.02, -0.14], [0.62, 0.14, -0.02], body);
    b.tri([0.62, 0.14, -0.02], [0.10, 0.02, -0.14], [1.05, 0.10, -0.18], tip);
  }

  function tumbleweed(b) {
    const cols = ['#8c724c', '#a3865b', '#6d5738'];
    for (let i = 0; i < 9; i++) {
      const a = i * tau / 9, r = 0.36;
      const p0 = [Math.cos(a) * r, Math.sin(a * 2) * 0.24, Math.sin(a) * r];
      const p1 = [-Math.cos(a + 0.9) * r, -Math.sin(a * 2 + 0.7) * 0.24, -Math.sin(a + 0.9) * r];
      b.beam(p0, p1, 0.055, cols[i % 3]);
    }
  }

  function shard(b) {
    for (let i = 0; i < 4; i++) {
      const a0 = i * Math.PI / 2, a1 = (i + 1) * Math.PI / 2;
      const p0 = [Math.cos(a0) * 0.19, 0.04, Math.sin(a0) * 0.19];
      const p1 = [Math.cos(a1) * 0.19, 0.04, Math.sin(a1) * 0.19];
      const q0 = [Math.cos(a0) * 0.16, -0.04, Math.sin(a0) * 0.16];
      const q1 = [Math.cos(a1) * 0.16, -0.04, Math.sin(a1) * 0.16];
      b.tri([0, 0.50, 0], p0, p1, i % 2 ? '#a8f9ea' : '#7ae2d6');
      b.quad(q0, p0, p1, q1, '#66cec4');
      b.tri([0, -0.38, 0], q1, q0, '#4bb3af');
    }
    b.column(0, -0.02, 0, 0.21, 0.21, 0.04, 8, brassBright);
  }

  window.TracesLandmarks = { build, buildFoliage, channelWater, relic, traveler, flame, sundialHand, bird, tumbleweed, shard, astrolabeRing, starBridge, christmasTreeLights, peaceApple, musicStoneLayout, musicStoneGlow, sluiceDoor, sluiceWheel, sluiceRune, oasisBloom, snowPrismCore, snowPrismBeam, towerAwakenBeam, eyeIceSeal, desertGateSeal, astrolabeStarBeam, windWheelRotor, windWheelVein, bluePowderPouch, miniSkyRay, sarcophagusLid, stoneMask };
})();

