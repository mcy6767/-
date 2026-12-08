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

  // Local-to-world 3D orientation helper (yaw Y, tilt X, bank Z) matching tiltedBox conventions.
  function makeXform(x, y, z, yaw = 0, tilt = 0, bank = 0) {
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const st = Math.sin(tilt), ct = Math.cos(tilt);
    const sb = Math.sin(bank), cb = Math.cos(bank);
    return (lx, ly, lz) => {
      const bx = lx * cb - ly * sb, by = lx * sb + ly * cb, bz = lz;
      const ty = by * ct - bz * st, tz = by * st + bz * ct, tx = bx;
      return [x + tx * cy + tz * sy, y + ty, z - tx * sy + tz * cy];
    };
  }

  // Oriented box anchored at bottom-center (x, y, z) with yaw (Y), tilt (X), and bank (Z).
  function tiltedBox(b, x, y, z, w, h, d, color, yaw = 0, tilt = 0, bank = 0) {
    const xf = makeXform(x, y, z, yaw, tilt, bank);
    const p = (i, j, k) => xf(i * w, j * h, k * d);
    const a = p(-.5, 0, -.5), c = p(.5, 0, -.5), e = p(.5, 0, .5), f = p(-.5, 0, .5);
    const A = p(-.5, 1, -.5), C = p(.5, 1, -.5), E = p(.5, 1, .5), F = p(-.5, 1, .5);
    b.quad(a, A, C, c, color);
    b.quad(c, C, E, e, color);
    b.quad(e, E, F, f, color);
    b.quad(f, F, A, a, color);
    b.quad(A, F, E, C, color);
    b.quad(a, c, e, f, color);
  }

  // Sculpted 3D chamfered ashlar/bronze block (44 tris): beveled vertical corner arrises + 45-deg top & bottom chamfers!
  function chamferBox(b, x, y, z, w, h, d, colMain, colBevel = null, yaw = 0, bev = 0.06, tilt = 0, bank = 0) {
    const cb = colBevel || colMain;
    const xf = makeXform(x, y, z, yaw, tilt, bank);
    const hw = w * 0.5, hd = d * 0.5;
    const ew = Math.min(bev, hw * 0.42), ed = Math.min(bev, hd * 0.42), eh = Math.min(bev, h * 0.35);
    // 8-vertex chamfered footprint (counter-clockwise in XZ when viewed from +Y: -Z -> +X -> +Z -> -X)
    const oct = (iw, id, ly) => [
      xf(-hw + iw, ly, -hd),      xf(hw - iw, ly, -hd),
      xf(hw, ly, -hd + id),       xf(hw, ly, hd - id),
      xf(hw - iw, ly, hd),        xf(-hw + iw, ly, hd),
      xf(-hw, ly, hd - id),       xf(-hw, ly, -hd + id)
    ];
    const bot = oct(ew * 1.45, ed * 1.45, 0);
    const lo = oct(ew, ed, eh * 0.65);
    const hi = oct(ew, ed, h - eh);
    const top = oct(ew * 1.65, ed * 1.65, h);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      const wallCol = (i % 2 === 1) ? cb : colMain;
      b.quad(bot[i], lo[i], lo[j], bot[j], cb);
      b.quad(lo[i], hi[i], hi[j], lo[j], wallCol);
      b.quad(hi[i], top[i], top[j], hi[j], cb);
    }
    const cTop = xf(0, h, 0), cBot = xf(0, 0, 0);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      b.tri(cTop, top[j], top[i], colMain);
      b.tri(cBot, bot[i], bot[j], cb);
    }
  }

  // Multi-ring revolved architectural lathe / fluted column / finial builder.
  // profile: [[yOff, rx, rz (optional), colOverride (optional)], ...]
  function profileLathe(b, x, y, z, profile, sides, colors, yaw = 0, fluteAmp = 0, fluteFreq = 8, tilt = 0, bank = 0, capEnds = true) {
    const xf = makeXform(x, y, z, yaw, tilt, bank);
    const rings = [];
    for (let k = 0; k < profile.length; k++) {
      const row = profile[k];
      const ly = row[0], rx = row[1], rz = (typeof row[2] === 'number') ? row[2] : rx;
      const ring = [];
      for (let i = 0; i < sides; i++) {
        const a = (i + 0.5) * tau / sides;
        const fl = fluteAmp ? (1 + fluteAmp * Math.cos(a * fluteFreq)) : 1;
        ring.push(xf(Math.cos(a) * rx * fl, ly, Math.sin(a) * rz * fl));
      }
      rings.push({ ring, ly, col: typeof row[2] === 'string' ? row[2] : row[3] });
    }
    for (let k = 0; k < rings.length - 1; k++) {
      const A = rings[k].ring, B = rings[k + 1].ring;
      const bandCol = rings[k].col || colors[k % colors.length];
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        const c = (fluteAmp && i % 2 === 1 && colors.length > 1) ? (rings[k].col || colors[(k + 1) % colors.length]) : bandCol;
        b.quad(A[i], B[i], B[j], A[j], c);
      }
    }
    if (capEnds && rings.length >= 2) {
      const first = rings[0], last = rings[rings.length - 1];
      const c0 = xf(0, first.ly, 0), c1 = xf(0, last.ly, 0);
      const col0 = first.col || colors[0], col1 = last.col || colors[(rings.length - 1) % colors.length];
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        b.tri(c0, first.ring[i], first.ring[j], col0);
        b.tri(c1, last.ring[j], last.ring[i], col1);
      }
    }
  }

  // True 3D radial wedge-voussoir stone arch (semicircular when pointed=0, Gothic lancet when pointed>0) with projecting keystone!
  function archVoussoirs(b, cx, springY, cz, spanW, riseH, thick, depth, count, yaw, pal, keystoneCol = null, pointed = 0) {
    const xf = makeXform(cx, springY, cz, yaw, 0, 0);
    const halfSpan = spanW * 0.5;
    const n = count % 2 === 1 ? count : count + 1; // odd count ensures a true central keystone
    const midIdx = (n - 1) >> 1;
    const arcPt = (u, radOff) => {
      // u in [0, 1] from left springer (-X) to right springer (+X)
      const s = u * 2 - 1; // [-1, 1]
      const ang = (1 - u) * Math.PI; // PI -> 0
      const pinch = pointed > 0 ? (1 - pointed * Math.pow(1 - Math.abs(s), 1.4)) : 1;
      const lx = -Math.cos(ang) * (halfSpan + radOff) * pinch;
      const ly = Math.sin(ang) * (riseH + radOff) + (pointed > 0 ? pointed * riseH * 0.28 * (1 - Math.abs(s)) : 0);
      return [lx, ly];
    };
    for (let i = 0; i < n; i++) {
      const isKey = i === midIdx;
      const u0 = i / n + 0.004, u1 = (i + 1) / n - 0.004;
      const rIn = isKey ? -thick * 0.08 : 0;
      const rOut = thick * (isKey ? 1.22 : (i % 2 === 0 ? 1.04 : 0.96));
      const hd = depth * (isKey ? 0.56 : 0.50);
      const [ix0, iy0] = arcPt(u0, rIn), [ix1, iy1] = arcPt(u1, rIn);
      const [ox0, oy0] = arcPt(u0, rOut), [ox1, oy1] = arcPt(u1, rOut);
      const F = [xf(ix0, iy0, hd), xf(ox0, oy0, hd), xf(ox1, oy1, hd), xf(ix1, iy1, hd)];
      const K = [xf(ix0, iy0, -hd), xf(ox0, oy0, -hd), xf(ox1, oy1, -hd), xf(ix1, iy1, -hd)];
      const col = isKey ? (keystoneCol || pal[0]) : pal[i % pal.length];
      const shade = pal[(i + 1) % pal.length];
      b.quad(F[0], F[1], F[2], F[3], col);
      b.quad(K[3], K[2], K[1], K[0], col);
      b.quad(F[1], K[1], K[2], F[2], shade); // extrados
      b.quad(F[3], K[3], K[0], F[0], shade); // intrados soffit
      b.quad(F[0], K[0], K[1], F[1], shade); // left radial joint
      b.quad(F[2], K[2], K[3], F[3], shade); // right radial joint
    }
  }

  // Swept 6-sided beveled bronze/stone torus ring in oriented 3D plane (XY plane before yaw/tilt/bank), with optional degree ticks.
  function sweptRing(b, cx, cy, cz, R, rTubeW, rTubeH, segs, yaw, tilt, bank, colOuter, colInner, colBevel, minY = -Infinity, tickEvery = 0, tickLen = 0.35, tickCol = null) {
    const xf = makeXform(cx, cy, cz, yaw, tilt, bank);
    const prof = [
      [rTubeW, 0], [rTubeW * 0.55, rTubeH], [-rTubeW * 0.55, rTubeH],
      [-rTubeW, 0], [-rTubeW * 0.55, -rTubeH], [rTubeW * 0.55, -rTubeH]
    ];
    const rings = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i % segs) * tau / segs;
      const ca = Math.cos(a), sa = Math.sin(a);
      const center = xf(ca * R, sa * R, 0);
      const pts = prof.map(([dr, dz]) => xf(ca * (R + dr), sa * (R + dr), dz));
      rings.push({ center, pts, a, ca, sa });
    }
    for (let i = 0; i < segs; i++) {
      const A = rings[i], B = rings[i + 1];
      if (A.center[1] < minY && B.center[1] < minY) continue;
      for (let k = 0; k < 6; k++) {
        const j = (k + 1) % 6;
        const c = (k === 0 || k === 5) ? (typeof colOuter === 'function' ? colOuter(i) : colOuter)
          : (k === 2 || k === 3) ? colInner : colBevel;
        b.quad(A.pts[k], B.pts[k], B.pts[j], A.pts[j], c);
      }
      if (tickEvery > 0 && i % tickEvery === 0) {
        const isMajor = i % (tickEvery * 3) === 0;
        const len = tickLen * (isMajor ? 1.45 : 0.85);
        const pIn = xf(A.ca * (R - rTubeW * 0.9), A.sa * (R - rTubeW * 0.9), 0);
        const pOut = xf(A.ca * (R + rTubeW + len), A.sa * (R + rTubeW + len), 0);
        b.beam(pIn, pOut, rTubeH * (isMajor ? 1.05 : 0.65), tickCol || colBevel);
      }
    }
  }

  // Multi-faceted asymmetric hexagonal/heptagonal quartz or glacial ice spire!
  function crystalSpire(b, x, y, z, rBase, h, sides, yaw, tilt, bank, cols) {
    const xf = makeXform(x, y, z, yaw, tilt, bank);
    const levels = [
      [0.00, 1.05], [0.28, 0.92], [0.66, 0.72], [0.84, 0.46]
    ];
    const rings = levels.map(([lv, sc], k) => {
      const pts = [];
      for (let i = 0; i < sides; i++) {
        const a = i * tau / sides + k * 0.04;
        const asym = 1 + 0.14 * Math.sin(i * 2.3 + yaw) + 0.08 * Math.cos(i * 3.7);
        pts.push(xf(Math.cos(a) * rBase * sc * asym, h * (lv + 0.03 * Math.sin(i * 1.9) * lv), Math.sin(a) * rBase * sc * asym));
      }
      return pts;
    });
    for (let k = 0; k < rings.length - 1; k++) {
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        b.quad(rings[k][i], rings[k + 1][i], rings[k + 1][j], rings[k][j], cols[(i + k) % cols.length]);
      }
    }
    const apex = xf(rBase * 0.06, h, -rBase * 0.04);
    const topRing = rings[rings.length - 1];
    for (let i = 0; i < sides; i++) {
      b.tri(apex, topRing[(i + 1) % sides], topRing[i], cols[i % 2 === 0 ? 0 : cols.length - 1]);
    }
  }

  // Flared multi-tier concave polygonal pagoda/observatory roof with standing bronze ribs, upturned eaves finials & windward snow.
  function observatoryRoof(b, x, y, z, rBase, h, sides, roofColors, snowed = false) {
    const n = Math.max(sides, 12);
    const tiers = [
      [0.00, rBase * 1.06, roofColors[0]],
      [0.10, rBase * 0.94, roofColors[0]],
      [0.26, rBase * 0.78, roofColors[1]],
      [0.45, rBase * 0.60, roofColors[0]],
      [0.64, rBase * 0.43, roofColors[1]],
      [0.82, rBase * 0.27, roofColors[2]],
      [1.00, 0.14, roofColors[2]]
    ];
    // Soffit underside eaves closure
    const baseInner = rBase * 0.72;
    for (let i = 0; i < n; i++) {
      const a0 = (i + 0.5) * tau / n, a1 = (i + 1.5) * tau / n;
      const o0 = [x + Math.cos(a0) * rBase * 1.06, y, z + Math.sin(a0) * rBase * 1.06];
      const o1 = [x + Math.cos(a1) * rBase * 1.06, y, z + Math.sin(a1) * rBase * 1.06];
      const i0 = [x + Math.cos(a0) * baseInner, y - 0.06, z + Math.sin(a0) * baseInner];
      const i1 = [x + Math.cos(a1) * baseInner, y - 0.06, z + Math.sin(a1) * baseInner];
      b.quad(i0, i1, o1, o0, slate);
    }
    const rings = [];
    for (let t = 0; t < tiers.length; t++) {
      const [lv, rad, col] = tiers[t];
      const ring = Array.from({ length: n }, (_, i) => {
        const a = (i + 0.5) * tau / n;
        // Upturned corner eaves flair on lowest tier
        const eaveLift = t === 0 ? 0.08 * Math.pow(0.5 + 0.5 * Math.cos(a * sides), 2) : 0;
        return [x + Math.cos(a) * rad, y + h * lv + eaveLift, z + Math.sin(a) * rad];
      });
      if (rings.length) {
        const prev = rings[rings.length - 1];
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const a = (i + 1.0) * tau / n;
          const windward = snowed && (Math.cos(a) < 0.18 || Math.sin(a) < 0.18);
          const faceCol = windward && t > 0 && t < tiers.length - 1 ? ((i + t) % 2 ? snow : snowShade) : col;
          b.quad(prev[i], ring[i], ring[j], prev[j], faceCol);
        }
      }
      rings.push(ring);
    }
    // Raised bronze hip-rafter standing seams + upturned corner eaves finials
    const ribStep = Math.max(1, Math.round(n / sides));
    for (let i = 0; i < n; i += ribStep) {
      const ribPts = rings.map(r => [r[i][0], r[i][1] + 0.03, r[i][2]]);
      sweptTube(b, ribPts, 0.042, 0.020, [brass, brassBright], 6);
      const eave = rings[0][i], a = (i + 0.5) * tau / n;
      const tip = [eave[0] + Math.cos(a) * 0.22, eave[1] + 0.18, eave[2] + Math.sin(a) * 0.22];
      b.beam(eave, tip, 0.055, brassBright);
      // Tiny hanging wind-bell under each eave corner
      b.column(eave[0], eave[1] - 0.18, eave[2], 0.048, 0.022, 0.12, 6, brass);
    }
    const peak = [x, y + h + 0.28, z];
    const last = rings[rings.length - 1];
    for (let i = 0; i < n; i++) b.tri(peak, last[(i + 1) % n], last[i], brassBright);
  }

  // Hammered-bronze tripod fire cauldron with curved scroll legs & riveted rim (rimH = 0.56 matches flame height!).
  function brazier(b, x, y, z, rimH = 0.56) {
    profileLathe(b, x, y - 0.14, z, [
      [0.00, 0.58, 0.58, sandstone[2]],
      [0.10, 0.50, 0.50, sandstone[0]],
      [0.16, 0.42, 0.42, verdigris[2]]
    ], 16, [sandstone[2], sandstone[0]]);
    for (let i = 0; i < 3; i++) {
      const a = tau * i / 3 + 0.35;
      const legPts = [
        [x + Math.cos(a) * 0.42, y + 0.01, z + Math.sin(a) * 0.42],
        [x + Math.cos(a) * 0.36, y + rimH * 0.38, z + Math.sin(a) * 0.36],
        [x + Math.cos(a) * 0.25, y + rimH - 0.14, z + Math.sin(a) * 0.25]
      ];
      sweptTube(b, legPts, 0.045, 0.034, [brass, '#4e3c32', brassBright], 8);
    }
    profileLathe(b, x, y + rimH - 0.26, z, [
      [0.00, 0.16, 0.16, '#4a3528'],
      [0.08, 0.34, 0.34, '#6d4c36'],
      [0.18, 0.45, 0.45, brass],
      [0.24, 0.50, 0.50, brassBright],
      [0.27, 0.44, 0.44, brass]
    ], 18, ['#6d4c36', brass], 0, 0.04, 9);
    b.column(x, y + rimH - 0.04, z, 0.38, 0.36, 0.04, 16, '#2b201c');
    b.column(x, y + rimH - 0.01, z, 0.24, 0.14, 0.04, 12, '#ff7d38');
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

    // 1. Stepped Chamfered Granite Foundation Plinth & Sculpted Wind-Drifted Snow Banks
    chamferBox(b, x, y - 1.15, z, 4.96, 1.46, 4.80, stone[3], stone[0], 0, 0.14);
    chamferBox(b, x, y + 0.26, z, 4.56, 0.30, 4.40, stone[0], stone[2], 0, 0.08);
    chamferBox(b, x - 0.32, y + 0.52, z - 2.12, 3.80, 0.30, 0.68, snowShade, snow, -0.05, 0.10);
    chamferBox(b, x - 2.16, y + 0.52, z - 0.25, 0.64, 0.28, 3.40, snow, snowShade, 0.04, 0.10);

    // 2. 21 Tapered Alpine-Slate Chamfered Masonry Courses + Alternating Dressed Corner Quoins (~21.5m Monumental Watchtower!)
    const courses = [
      4.24, 4.19, 4.14, 4.09, 4.04, 3.99, 3.94, 3.89, 3.84, 3.79, 3.74,
      3.69, 3.64, 3.59, 3.54, 3.49, 3.44, 3.39, 3.34, 3.29, 3.24
    ];
    for (let i = 0; i < courses.length; i++) {
      const h = 0.56, bottom = y + 0.52 + i * h, width = courses[i], depth = width - 0.16;
      chamferBox(b, x, bottom, z, width, h, depth, stone[i % stone.length], stone[(i + 2) % stone.length], 0, 0.055);
      // Alternating long-and-short dressed corner quoins on all 4 corners
      const qLong = i % 2 === 0 ? 0.64 : 0.42, qShort = i % 2 === 0 ? 0.42 : 0.64;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        b.box(x + sx * (width * 0.5 - qLong * 0.46), bottom + 0.03, z + sz * (depth * 0.5 - qShort * 0.46),
          qLong, h - 0.06, qShort, i % 2 ? stone[2] : stone[1]);
      }
      // Recessed ashlar vertical joints & carved stone relief medallions
      for (const sgn of [-1, 1]) {
        const line = (i % 2 === 0 ? -0.82 : 0.46) * sgn;
        b.box(x + line, bottom + 0.05, z + depth * 0.502, 0.045, h - 0.10, 0.035, stone[3]);
        b.box(x + line, bottom + 0.05, z - depth * 0.502, 0.045, h - 0.10, 0.035, stone[3]);
        b.box(x + width * 0.502, bottom + 0.05, z + line * 0.8, 0.035, h - 0.10, 0.045, stone[3]);
        b.box(x - width * 0.502, bottom + 0.05, z + line * 0.8, 0.035, h - 0.10, 0.045, stone[3]);
      }
    }

    // 3. Three Projecting Carved Cornice & Timber Tie-Beam Rings with Corbel Dentils, Brass Corner Plates & Icicles!
    for (const [idx, beltY] of [[0, 3.82], [1, 7.62], [2, 11.22]]) {
      const bw = 4.26 - idx * 0.34, bd = bw - 0.16;
      chamferBox(b, x, y + beltY - 0.12, z, bw + 0.14, 0.16, bd + 0.14, stone[1], stone[2], 0, 0.04);
      chamferBox(b, x, y + beltY + 0.03, z, bw + 0.24, 0.20, bd + 0.24, timber[2], timber[0], 0, 0.04);
      b.box(x, y + beltY + 0.23, z, bw + 0.20, 0.07, bd + 0.20, idx === 2 ? snow : snowShade);
      // Carved stone dentil corbels & hanging glacial icicles under each cornice
      for (let d = -3; d <= 3; d++) {
        const off = d * (bw * 0.125);
        for (const sgn of [-1, 1]) {
          b.box(x + off, y + beltY - 0.24, z + sgn * (bd * 0.5 + 0.04), 0.16, 0.14, 0.14, stone[3]);
          b.box(x + sgn * (bw * 0.5 + 0.04), y + beltY - 0.24, z + off * 0.92, 0.14, 0.14, 0.16, stone[3]);
        }
        if ((d + idx) % 2 === 0) {
          crystalSpire(b, x + off, y + beltY - 0.04, z - (bd * 0.5 + 0.10), 0.045, 0.36 + (Math.abs(d) % 2) * 0.16,
            5, d * 0.7, Math.PI, 0, ['#d8f6ff', '#8ad2eb']);
        }
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        chamferBox(b, x + sx * (bw * 0.5 + 0.08), y + beltY + 0.05, z + sz * (bd * 0.5 + 0.08), 0.22, 0.16, 0.22, brass, brassBright, 0, 0.03);
      }
    }

    // 4. Four Monumental 3-Tier Stepped Battered Corner Buttresses with Gablet Weatherings & Bronze Pinnacles
    for (const side of [-1, 1]) {
      for (const [fz, maxH] of [[1, 8.8], [-1, 7.9]]) {
        const bx = x + side * 2.08, bz = z + fz * 1.64;
        const tiers = [
          [0.34, maxH * 0.44, 0.84, 1.08],
          [0.34 + maxH * 0.44, maxH * 0.32, 0.68, 0.88],
          [0.34 + maxH * 0.76, maxH * 0.24, 0.52, 0.70]
        ];
        for (let t = 0; t < tiers.length; t++) {
          const [ty0, th, tw, td] = tiers[t];
          const oz = bz + fz * (1 - t * 0.12) * 0.08;
          chamferBox(b, bx, y + ty0, oz, tw, th, td, stone[(t + 3) % 4], stone[1], 0, 0.05);
          tiltedBox(b, bx, y + ty0 + th, oz, tw + 0.08, 0.22, td + 0.08, stone[2], 0, fz * 0.22, 0);
          tiltedBox(b, bx, y + ty0 + th + 0.19, oz, tw + 0.09, 0.08, td + 0.09, snow, 0, fz * 0.22, 0);
        }
        // Crowning stone & bronze Gothic spirelet atop each corner buttress
        const topY = y + 0.34 + maxH + 0.26;
        profileLathe(b, bx, topY, bz, [
          [0.00, 0.24], [0.22, 0.18], [0.75, 0.05], [0.95, 0.015]
        ], 8, [stone[1], verdigris[0], brass, brassBright]);
      }
    }

    // 5. Recessed Gothic Pointed-Arch Portal (South Face z + 1.98), Carved Astrolabe Tympanum & Twin Faceted Wall Lanterns!
    const doorZ = z + 1.98;
    chamferBox(b, x, y + 0.52, doorZ - 0.06, 1.56, 2.38, 0.22, slate, stone[3], 0, 0.04);
    chamferBox(b, x, y + 0.54, doorZ, 1.24, 2.15, 0.16, timber[2], timber[0], 0, 0.03);
    // Iron hinge straps, central astragal & ornate bronze ring-knockers
    b.box(x, y + 0.54, doorZ + 0.09, 0.06, 2.12, 0.04, timber[0]);
    for (const rowY of [0.92, 1.48, 2.04]) {
      b.box(x, y + rowY, doorZ + 0.09, 1.12, 0.065, 0.045, slate);
      for (const kx of [-0.42, -0.22, 0.22, 0.42]) b.box(x + kx, y + rowY + 0.01, doorZ + 0.11, 0.04, 0.04, 0.03, brass);
    }
    for (const sgn of [-1, 1]) {
      sweptRing(b, x + sgn * 0.24, y + 1.52, doorZ + 0.12, 0.085, 0.016, 0.016, 14, 0, 0, 0, brassBright, brass, brass);
    }
    // Fluted jamb columns + double-order 13-voussoir Gothic pointed stone arch + bronze astrolabe tympanum relief
    for (const side of [-1, 1]) {
      profileLathe(b, x + side * 0.84, y + 0.48, doorZ + 0.10, [
        [0.00, 0.24], [0.18, 0.19], [2.05, 0.17], [2.22, 0.25]
      ], 12, [stone[2], stone[0], brass], 0, 0.06, 6);
      // Wrought-iron scroll bracket & faceted hexagonal glowing amber storm lantern
      const lx = x + side * 1.24, ly = y + 2.28, lz = doorZ + 0.26;
      b.beam([x + side * 1.18, ly + 0.28, doorZ + 0.02], [lx, ly + 0.28, lz], 0.048, slate);
      b.beam([x + side * 1.18, ly + 0.04, doorZ + 0.02], [lx, ly + 0.26, lz - 0.06], 0.036, brass);
      profileLathe(b, lx, ly - 0.16, lz, [
        [0.00, 0.04, 0.04, brass],
        [0.06, 0.11, 0.11, brass],
        [0.10, 0.10, 0.10, '#f5c76e'],
        [0.32, 0.12, 0.12, '#ffe59e'],
        [0.36, 0.15, 0.15, verdigris[2]],
        [0.45, 0.03, 0.03, brassBright]
      ], 8, [brass, '#f5c76e']);
    }
    // Carved tympanum lunette & 13-voussoir Gothic pointed portal arch!
    b.column(x, y + 2.68, doorZ + 0.02, 0.72, 0.08, 0.62, 12, verdigris[2]);
    sweptRing(b, x, y + 2.86, doorZ + 0.10, 0.30, 0.035, 0.028, 18, 0, 0, 0, brassBright, brass, verdigris[1]);
    archVoussoirs(b, x, y + 2.68, doorZ + 0.12, 1.52, 0.86, 0.34, 0.42, 13, 0, [stone[1], stone[2], stone[0]], brass, 0.30);

    // 6. 11 Recessed Pointed-Arch Gothic Lancet Windows across Three Tiers (East, West, North & Upper South!)
    const winTiers = [[4.55, 3.92], [8.05, 3.62], [10.65, 3.38]];
    for (let t = 0; t < winTiers.length; t++) {
      const [winY, wAtTier] = winTiers[t];
      const dAtTier = wAtTier - 0.16;
      const faces = [
        [-wAtTier * 0.5, 0, -Math.PI * 0.5],
        [ wAtTier * 0.5, 0,  Math.PI * 0.5],
        [0, -dAtTier * 0.5, Math.PI]
      ];
      if (t >= 1) faces.push([0, dAtTier * 0.5, 0]);
      for (const [wx, wz, wyaw] of faces) {
        const xf = makeXform(x + wx, y + winY, z + wz, wyaw, 0, 0);
        const sn = Math.sin(wyaw), cs = Math.cos(wyaw);
        // Chamfered stone sill + snow drift + recessed dark reveal + glowing stained-amber lancet glass & tracery
        chamferBox(b, x + wx + sn * 0.08, y + winY - 0.10, z + wz + cs * 0.08, 0.76, 0.12, 0.24, stone[1], stone[2], wyaw, 0.03);
        b.box(x + wx + sn * 0.10, y + winY + 0.02, z + wz + cs * 0.10, 0.72, 0.05, 0.20, snow, wyaw);
        b.box(x + wx - sn * 0.02, y + winY + 0.02, z + wz - cs * 0.02, 0.54, 1.02, 0.14, slate, wyaw);
        b.box(x + wx + sn * 0.02, y + winY + 0.06, z + wz + cs * 0.02, 0.42, 0.92, 0.08, '#f5c970', wyaw);
        // Central stone mullion & glowing rose oculus at lancet head
        b.box(x + wx + sn * 0.05, y + winY + 0.06, z + wz + cs * 0.05, 0.055, 0.88, 0.08, stone[3], wyaw);
        b.box(x + wx + sn * 0.05, y + winY + 0.56, z + wz + cs * 0.05, 0.42, 0.045, 0.08, stone[3], wyaw);
        // 9-voussoir Gothic pointed arch hood molding over every lancet window!
        const archPos = xf(0, 0.94, 0.06);
        archVoussoirs(b, archPos[0], archPos[1], archPos[2], 0.52, 0.36, 0.16, 0.20, 9, wyaw, [stone[2], stone[0]], brass, 0.34);
      }
    }

    // 7. Cantilevered Stone-Corbel & Timber Observatory Gallery at y + 12.65 with Turned Stone Balustrade!
    for (const sgn of [-1, 1]) {
      for (const off of [-1.52, -0.52, 0.52, 1.52]) {
        b.beam([x + off, y + 11.75, z + sgn * 1.52], [x + off, y + 12.65, z + sgn * 2.18], 0.18, timber[1]);
        b.box(x + off, y + 12.22, z + sgn * 1.82, 0.24, 0.42, 0.68, stone[2]);
        b.beam([x + sgn * 1.58, y + 11.75, z + off * 0.95], [x + sgn * 2.24, y + 12.65, z + off * 0.95], 0.18, timber[1]);
        b.box(x + sgn * 1.88, y + 12.22, z + off * 0.95, 0.68, 0.42, 0.24, stone[2]);
      }
    }
    chamferBox(b, x, y + 12.62, z, 4.86, 0.44, 4.70, stone[3], stone[1], 0, 0.08);
    chamferBox(b, x, y + 13.05, z, 4.72, 0.15, 4.56, snow, snowShade, 0, 0.05);

    // Ornate 24-baluster perimeter gallery balustrade + 4 corner lantern piers
    for (const sgn of [-1, 1]) {
      chamferBox(b, x, y + 13.72, z + sgn * 2.14, 4.52, 0.12, 0.20, stone[1], stone[2], 0, 0.03);
      chamferBox(b, x + sgn * 2.22, y + 13.72, z, 0.20, 0.12, 4.36, stone[1], stone[2], 0, 0.03);
      for (let k = -3; k <= 3; k++) {
        if (k === 0 && sgn > 0) continue; // open south telescope bay
        profileLathe(b, x + k * 0.56, y + 13.18, z + sgn * 2.14, [
          [0.00, 0.075], [0.14, 0.048], [0.28, 0.082], [0.44, 0.045], [0.54, 0.072]
        ], 8, [stone[2], stone[0]]);
        profileLathe(b, x + sgn * 2.22, y + 13.18, z + k * 0.54, [
          [0.00, 0.075], [0.14, 0.048], [0.28, 0.082], [0.44, 0.045], [0.54, 0.072]
        ], 8, [stone[2], stone[0]]);
      }
    }
    for (const sx of [-2.22, 2.22]) for (const sz of [-2.14, 2.14]) {
      chamferBox(b, x + sx, y + 13.16, z + sz, 0.34, 0.72, 0.34, stone[0], stone[2], 0, 0.04);
      profileLathe(b, x + sx, y + 13.88, z + sz, [
        [0.00, 0.13, 0.13, brass], [0.16, 0.11, 0.11, '#ffe094'], [0.28, 0.03, 0.03, brassBright]
      ], 8, [brass, '#ffe094']);
    }

    // 8. Ornate 8-Column Arched Lantern Cupola (y + 13.16..16.20) + Gimbaled Fresnel Beacon & Brass Telescope!
    const colCoords = [
      [-1.56, -1.48], [0, -1.48], [1.56, -1.48],
      [1.56, 0], [1.56, 1.48], [-1.56, 1.48], [-1.56, 0]
    ];
    for (const [dx, dz] of colCoords) {
      chamferBox(b, x + dx, y + 13.16, z + dz, 0.54, 0.24, 0.54, stone[3], brass, 0, 0.04);
      profileLathe(b, x + dx, y + 13.40, z + dz, [
        [0.00, 0.23], [0.15, 0.20], [2.15, 0.18], [2.32, 0.25]
      ], 12, [stone[1], stone[2], brass], 0, 0.07, 6);
      chamferBox(b, x + dx, y + 15.72, z + dz, 0.56, 0.22, 0.56, stone[0], brass, 0, 0.04);
    }
    // Pointed Gothic cupola arches spanning between the cupola columns
    for (const sgn of [-1, 1]) {
      archVoussoirs(b, x - 0.78, y + 15.32, z - 1.48, 1.18, 0.54, 0.20, 0.36, 9, 0, [stone[1], stone[2]], brass, 0.25);
      archVoussoirs(b, x + 0.78, y + 15.32, z - 1.48, 1.18, 0.54, 0.20, 0.36, 9, 0, [stone[1], stone[2]], brass, 0.25);
      archVoussoirs(b, x + sgn * 1.56, y + 15.32, z - 0.74, 1.12, 0.54, 0.20, 0.36, 9, Math.PI * 0.5, [stone[1], stone[2]], brass, 0.25);
      archVoussoirs(b, x + sgn * 1.56, y + 15.32, z + 0.74, 1.12, 0.54, 0.20, 0.36, 9, Math.PI * 0.5, [stone[1], stone[2]], brass, 0.25);
    }
    archVoussoirs(b, x, y + 15.10, z + 1.48, 2.66, 0.78, 0.22, 0.38, 15, 0, [stone[1], stone[2]], brassBright, 0.22);

    // Multi-ring gimbaled brass lighthouse beacon & glowing crystal Fresnel drum centered at y + 14.55!
    profileLathe(b, x, y + 13.18, z, [
      [0.00, 0.62, 0.62, stone[3]],
      [0.24, 0.50, 0.50, slate],
      [0.58, 0.34, 0.34, brass],
      [0.78, 0.46, 0.46, brassBright]
    ], 16, [slate, brass]);
    // Faceted glowing crystal Fresnel lens drum (y + 13.98..15.14, center y + 14.55)
    profileLathe(b, x, y + 13.98, z, [
      [0.00, 0.32, 0.32, '#e39e46'],
      [0.24, 0.46, 0.46, '#ffcf75'],
      [0.57, 0.52, 0.52, '#fff0b5'],
      [0.90, 0.44, 0.44, '#ffcf75'],
      [1.14, 0.26, 0.26, brass],
      [1.30, 0.08, 0.08, brassBright]
    ], 16, ['#ffcf75', '#fff0b5'], 0, 0.06, 8);
    // Double intersecting brass gimbal rings around the beacon lens
    sweptRing(b, x, y + 14.55, z, 0.68, 0.042, 0.032, 28, 0.35, 0.28, 0, brassBright, brass, verdigris[1]);
    sweptRing(b, x, y + 14.55, z, 0.78, 0.038, 0.028, 28, -0.55, -0.35, 0, brass, verdigris[0], brassBright);

    // Detailed tripod brass surveyor's telescope aimed south over the Snow Basin
    for (let leg = 0; leg < 3; leg++) {
      const la = leg * tau / 3 + 0.5;
      b.beam([x + 0.82 + Math.cos(la) * 0.28, y + 13.18, z + 1.26 + Math.sin(la) * 0.28],
        [x + 0.82, y + 13.92, z + 1.26], 0.048, timber[0]);
    }
    sweptTube(b, [
      [x + 0.80, y + 13.98, z + 0.92],
      [x + 0.84, y + 13.88, z + 1.52],
      [x + 0.88, y + 13.78, z + 2.08]
    ], 0.055, 0.092, [brass, brassBright, verdigris[0]], 12);

    // 9. Upper Dentiled Cornice, 16-Ribbed Verdigris Observatory Roof, Cupola Lantern & 21.5m Celestial Weathervane Spire!
    chamferBox(b, x, y + 15.94, z, 4.72, 0.38, 4.56, timber[2], timber[0], 0, 0.06);
    chamferBox(b, x, y + 16.32, z, 4.86, 0.22, 4.70, stone[1], stone[2], 0, 0.05);
    observatoryRoof(b, x, y + 16.54, z, 3.28, 2.48, 8, [verdigris[2], verdigris[0], slate], true);
    // Upper belfry finial lantern & 21.55m weathervane spire (pennant attaches at y + 19.65!)
    profileLathe(b, x, y + 18.96, z, [
      [0.00, 0.42, 0.42, verdigris[2]],
      [0.18, 0.32, 0.32, brass],
      [0.48, 0.26, 0.26, '#ffe49c'],
      [0.68, 0.36, 0.36, verdigris[0]],
      [0.86, 0.10, 0.10, brass],
      [2.58, 0.028, 0.028, brassBright]
    ], 12, [brass, verdigris[0]]);
    sweptRing(b, x, y + 20.65, z, 0.34, 0.024, 0.020, 20, 0, 0, 0, brassBright, brass, verdigris[1]);
    b.beam([x, y + 20.65, z - 0.62], [x, y + 20.65, z + 0.58], 0.042, brassBright);
    // North-pointing arrow head & tail feather on weathervane + 4-cup anemometer
    b.tri([x, y + 20.65, z - 0.78], [x, y + 20.75, z - 0.54], [x, y + 20.55, z - 0.54], brassBright);
    b.quad([x, y + 20.76, z + 0.46], [x, y + 20.78, z + 0.70], [x, y + 20.52, z + 0.70], [x, y + 20.54, z + 0.46], verdigris[1]);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI * 0.5 + 0.35;
      const cx2 = x + Math.cos(a) * 0.32, cz2 = z + Math.sin(a) * 0.32;
      b.beam([x, y + 21.18, z], [cx2, y + 21.18, cz2], 0.022, brass);
      oval(b, [cx2, y + 21.18, cz2], [0.048, 0.048, 0.048], brassBright, 6, 10);
    }

    // Small doorway expedition crate & snow-measuring pole (non-blocking)
    chamferBox(b, x + 1.52, y + 0.54, z + 2.16, 0.52, 0.42, 0.46, timber[0], brass, 0.22, 0.03);
    b.beam([x + 1.26, y + 0.54, z + 2.28], [x + 1.40, y + 2.18, z + 2.12], 0.055, '#dcd6c6');

    for (const dx of [-1.02, 1.02]) block(w, x + dx, z, 1.42);
    // 10. Four Walkable Carved Stone Steps beside Tower (exact platforming heights/footprints preserved!)
    for (let i = 0; i < 4; i++) {
      const rx = x - 2.48 - i * 0.76, rz = z + 0.08, ry = w.height(rx, rz), h = 1.75 - i * 0.36;
      chamferBox(b, rx, ry - 0.28, rz, 0.84, h + 0.24, 1.16, stone[(i + 1) % 4], stone[2], 0, 0.04);
      b.box(rx, ry + h - 0.04, rz, 0.86, 0.06, 1.16, timber[2]);
      b.box(rx, ry + h + 0.02, rz, 0.84, 0.07, 1.12, snow);
    }

    // 11. Carved 16-Sided Granite & Inlaid Bronze Compass-Rose Left Eye Relic Plinth (walkable low <= 0.29m!)
    const rBaseY = w.height(relic.x, relic.z);
    profileLathe(b, relic.x, rBaseY - 0.20, relic.z, [
      [0.00, 1.06, 1.06, stone[3]],
      [0.18, 0.96, 0.96, stone[0]],
      [0.24, 0.84, 0.84, verdigris[2]],
      [0.40, 0.72, 0.72, stone[1]],
      [0.46, 0.58, 0.58, brass],
      [0.49, 0.52, 0.52, brassBright]
    ], 16, [stone[3], stone[1], brass]);
    for (let k = 0; k < 8; k++) {
      const a = k * tau / 8;
      const rLen = k % 2 === 0 ? 0.88 : 0.68;
      b.beam([relic.x + Math.cos(a) * 0.18, rBaseY + 0.28, relic.z + Math.sin(a) * 0.18],
        [relic.x + Math.cos(a) * rLen, rBaseY + 0.22, relic.z + Math.sin(a) * rLen],
        k % 2 === 0 ? 0.055 : 0.036, k % 2 === 0 ? brassBright : verdigris[1]);
    }
  }

  function gate(b, w) {
    const relic = w.relics[1], x = relic.x, z = relic.z - 0.8, y = w.height(x, z);
    for (const side of [-1, 1]) {
      const px = x + side * 2.85;
      const py = Math.min(w.height(px, z), y) - 0.60;
      // 1. Monumental Battered Sandstone Pylon Base, Turquoise Faience Dado & Outer Battered Temple Buttress Wings
      chamferBox(b, px, py, z, 2.48, y + 0.56 - py, 2.34, sandstone[2], sandstone[0], 0, 0.10);
      chamferBox(b, px, y + 0.54, z, 2.26, 0.18, 2.14, verdigris[0], brass, 0, 0.04);
      chamferBox(b, px, y + 0.72, z, 2.12, 0.20, 2.00, sandstone[1], sandstone[3], 0, 0.05);

      // Battered trapezoidal pylon buttress backing the fluted column shaft (3 setbacks with torus moldings)
      for (let t = 0; t < 3; t++) {
        const ty0 = y + 0.92 + t * 1.16, th = 1.16;
        const pw = 1.88 - t * 0.16, pd = 1.62 - t * 0.12;
        chamferBox(b, px + side * 0.16, ty0, z, pw, th, pd, sandstone[(t + 1) % 4], sandstone[3], 0, 0.06);
        chamferBox(b, px + side * 0.16, ty0 + th - 0.10, z, pw + 0.08, 0.11, pd + 0.08, t % 2 ? verdigris[0] : brass, brassBright, 0, 0.025);
      }

      // 2. 24-Sided Deeply Fluted Sandstone Column Shaft + 4 Carved Bronze & Turquoise Collar Rings!
      profileLathe(b, px - side * 0.12, y + 0.90, z, [
        [0.00, 0.96], [0.16, 0.86], [0.34, 0.79],
        [1.25, 0.76], [2.35, 0.72], [3.48, 0.68]
      ], 24, [sandstone[0], sandstone[1], sandstone[3], sandstone[2]], 0, 0.065, 12);
      for (let c = 0; c < 4; c++) {
        const cy = y + 1.42 + c * 0.74, cr = 0.77 - c * 0.024;
        sweptRing(b, px - side * 0.12, cy, z, cr, 0.048, 0.042, 24, 0, Math.PI * 0.5, 0,
          c % 2 ? brass : verdigris[0], verdigris[2], brassBright);
      }

      // 3. Sculpted 16-Petal Flared Lotus-Bell Capital & Stepped Chamfered Abacus
      profileLathe(b, px - side * 0.10, y + 4.36, z, [
        [0.00, 0.68], [0.12, 0.74], [0.28, 0.94], [0.40, 1.08], [0.46, 1.04]
      ], 24, [verdigris[0], sandstone[0], sandstone[3], brass], 0, 0.075, 16);
      chamferBox(b, px, y + 4.78, z, 2.12, 0.22, 1.98, sandstone[2], sandstone[1], 0, 0.05);
      chamferBox(b, px, y + 4.98, z, 2.30, 0.22, 2.12, sandstone[1], brass, 0, 0.05);

      // 4. Recessed Carved Hieroglyphic/Meridian Stela Niches on Front, Back & Inner Portal Faces
      for (const fz of [-1, 1]) {
        const nz = z + fz * 0.84;
        chamferBox(b, px + side * 0.14, y + 1.48, nz, 0.46, 2.52, 0.08, '#5e4031', brass, 0, 0.02);
        b.box(px + side * 0.14, y + 1.62, nz + fz * 0.04, 0.08, 2.22, 0.04, brassBright);
        for (let g = 0; g < 4; g++) {
          chamferBox(b, px + side * 0.14, y + 1.78 + g * 0.52, nz + fz * 0.045, 0.22, 0.22, 0.04,
            g % 2 ? verdigris[1] : brass, brassBright, 0, 0.01, 0, Math.PI * 0.25);
        }
      }
      block(w, px, z, 1.05, 5.8);

      // 5. Flanking Half-Buried Fluted Column Drums & Fractured Cornice Ruins
      const rx = px + side * 1.82, rz = z - 0.35, ry = w.height(rx, rz);
      profileLathe(b, rx, ry - 0.28, rz, [
        [0.00, 0.66], [0.48, 0.64], [0.96, 0.61]
      ], 18, [sandstone[0], sandstone[2], sandstone[1]], side * 0.28, 0.06, 12, 0.34, side * 0.42);
      chamferBox(b, rx + side * 0.58, ry - 0.18, rz + 0.46, 0.82, 0.76, 0.82, sandstone[2], verdigris[0], -side * 0.4, 0.06, 0.62, 0.18);
      block(w, rx, rz, 0.85, 1.05);

      // 6. Tripod Hammered-Bronze Braziers at EXACT Flame/Light Coordinates (relic.x ± 2.40, relic.z + 1.05)
      const bx = px - side * 0.45, bz = z + 1.85, by = w.height(bx, bz);
      brazier(b, bx, by, bz, 0.56);
      block(w, bx, bz, 0.45, 0.72);
    }

    // 7. Inner Portal Segmental Stone Voussoir Arch + Multi-Tiered Carved Acoustic Frieze & Stepped Pediment!
    archVoussoirs(b, x, y + 4.18, z, 3.82, 0.94, 0.42, 1.56, 15, 0,
      [sandstone[0], sandstone[1], sandstone[2]], brass, 0.12);

    // Architrave + 21 projecting stone dentils + recessed turquoise & gilded-triglyph frieze band
    chamferBox(b, x, y + 5.12, z, 8.48, 0.36, 2.04, sandstone[0], sandstone[3], 0, 0.06);
    for (let d = -9; d <= 9; d++) {
      for (const fz of [-1.02, 1.02]) {
        b.box(x + d * 0.42, y + 5.00, z + fz, 0.20, 0.14, 0.16, sandstone[2]);
      }
    }
    chamferBox(b, x, y + 5.46, z, 8.20, 0.44, 1.88, verdigris[2], verdigris[0], 0, 0.04);
    for (let k = -7; k <= 7; k++) {
      if (Math.abs(k) <= 2) continue; // central reserve for Winged Sun-Disk relief
      const fx = x + k * 0.52;
      for (const fz of [-0.96, 0.96]) {
        if (k % 2 === 0) {
          // Gilded triple-grooved triglyph block
          chamferBox(b, fx, y + 5.48, z + fz, 0.24, 0.38, 0.10, sandstone[1], brass, 0, 0.02);
          b.box(fx, y + 5.52, z + fz + Math.sign(fz) * 0.04, 0.05, 0.30, 0.04, brassBright);
        } else {
          // Turquoise acoustic diamond metope boss
          chamferBox(b, fx, y + 5.56, z + fz, 0.20, 0.20, 0.09, verdigris[1], brassBright, 0, 0.015, 0, Math.PI * 0.25);
        }
      }
    }

    // Cavetto Cornice + 3-Tier Stepped Sandstone Pediment & Asymmetric Eroded Crenellations
    chamferBox(b, x, y + 5.88, z, 8.78, 0.26, 2.22, sandstone[1], sandstone[3], 0, 0.06);
    chamferBox(b, x, y + 6.14, z, 6.40, 0.24, 1.84, sandstone[0], sandstone[2], 0, 0.05);
    chamferBox(b, x, y + 6.38, z, 4.10, 0.24, 1.62, sandstone[3], brass, 0, 0.05);
    chamferBox(b, x, y + 6.62, z, 2.10, 0.22, 1.42, sandstone[1], verdigris[0], 0, 0.04);
    for (const [mx, my, mw, mh, tilt] of [
      [-3.55, 6.14, 0.84, 0.26, -0.15], [3.55, 6.14, 0.90, 0.36, 0.06],
      [-2.35, 6.38, 0.78, 0.24, -0.08], [2.35, 6.38, 0.82, 0.30, 0.03],
      [0, 6.84, 0.86, 0.34, 0]
    ]) {
      chamferBox(b, x + mx, y + my, z, mw, mh, 1.36, sandstone[mx < 0 ? 2 : 0], sandstone[3], 0, 0.04, 0, tilt);
    }

    // 8. Ornate Winged Celestial Sun-Disk & Bronze Acoustic Seal Relief on Front and Rear Entablatures!
    for (const dir of [1, -1]) {
      const cz = z + dir * 1.02, cy = y + 5.68;
      oval(b, [x, cy, cz], [0.26, 0.26, 0.10], [brassBright, brass], 10, 18);
      sweptRing(b, x, cy, cz + dir * 0.02, 0.36, 0.038, 0.028, 22, 0, 0, 0, verdigris[1], verdigris[0], brassBright);
      for (const side of [-1, 1]) {
        for (let f = 0; f < 6; f++) {
          const yOff = 0.14 - f * 0.062;
          const span = 1.68 - f * 0.19;
          const p0 = [x + side * 0.40, cy + yOff * 0.55, cz];
          const p1 = [x + side * (0.40 + span * 0.55), cy + yOff + 0.08, cz + dir * 0.03];
          const p2 = [x + side * (0.40 + span), cy + yOff + 0.14 - f * 0.02, cz];
          sweptTube(b, [p0, p1, p2], 0.036 - f * 0.003, 0.016, f % 2 ? [brassBright, brass] : [brass, verdigris[1]], 6);
        }
      }
    }

    // 9. Carved 16-Sided Sandstone, Bronze & Turquoise Left Arm Relic Pedestal (walkable low <= 0.28m!)
    const rY = w.height(x, relic.z);
    profileLathe(b, x, rY - 0.18, relic.z, [
      [0.00, 1.02, 1.02, sandstone[2]],
      [0.16, 0.90, 0.90, sandstone[0]],
      [0.24, 0.76, 0.76, verdigris[0]],
      [0.38, 0.62, 0.62, sandstone[3]],
      [0.44, 0.50, 0.50, brass],
      [0.46, 0.44, 0.44, verdigris[1]]
    ], 16, [sandstone[2], sandstone[3], verdigris[0]]);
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
    // 1. SNOW MEGALITH: 13m-tall Frozen Viaduct (West & East Broken Stone Arch Bridges) spanning z = -46 with a 20m central chasm!
    const deckY = w.height(-4, -46) + 10.5;
    const bridgeSpans = [[-56, -14], [6, 46]];
    for (const [x0, x1] of bridgeSpans) {
      const piers = 4, stepX = (x1 - x0) / (piers - 1);
      for (let i = 0; i < piers; i++) {
        const px = x0 + i * stepX, pz = -46, gy = w.height(px, pz);
        const h = Math.max(4, deckY - gy);
        // Tapered chamfered ashlar bridge pier + pointed triangular upstream/downstream ice-breaker cutwaters!
        chamferBox(b, px, gy - 1.1, pz, 3.20, 1.85, 4.10, stone[3], stone[0], 0, 0.12);
        chamferBox(b, px, gy + 0.70, pz, 2.86, h * 0.48, 3.70, stone[3], stone[1], 0, 0.10);
        chamferBox(b, px, gy + h * 0.48, pz, 3.24, 0.46, 4.10, stone[1], stone[2], 0, 0.06);
        chamferBox(b, px, gy + h * 0.48 + 0.44, pz, 2.68, h * 0.52 - 0.95, 3.56, stone[0], stone[2], 0, 0.09);
        chamferBox(b, px, deckY - 0.88, pz, 3.36, 0.36, 4.22, verdigris[0], brass, 0, 0.06);
        chamferBox(b, px, deckY - 0.52, pz, 3.54, 0.24, 4.38, stone[2], stone[1], 0, 0.05);
        // Triangular cutwater starlings on north (-Z) and south (+Z) pier faces
        for (const sz of [-1, 1]) {
          const cutH = h * 0.62;
          profileLathe(b, px, gy - 0.6, pz + sz * 2.02, [
            [0.00, 0.95], [cutH * 0.82, 0.78], [cutH, 0.06]
          ], 4, [stone[2], stone[3], snow], sz > 0 ? 0 : Math.PI);
        }
        block(w, px, pz, 1.65, h);

        // Twin parallel 15-voussoir semicircular stone arches + recessed spandrel oculi between adjacent piers!
        if (i < piers - 1) {
          const nx = px + stepX, midX = (px + nx) * 0.5;
          const clearSpan = stepX - 2.55, riseH = Math.min(4.35, clearSpan * 0.42);
          const springY = deckY - 0.75 - riseH;
          for (const sz of [-1.52, 1.52]) {
            archVoussoirs(b, midX, springY, pz + sz, clearSpan, riseH, 0.62, 0.68, 15, 0,
              [stone[0], stone[1], stone[2], stone[3]], brass, 0.08);
          }
          // Inner barrel-vault soffit Tie ribs & circular spandrel relief oculi over the pier haunches
          for (let r = 1; r <= 5; r++) {
            const u = r / 6, ang = (1 - u) * Math.PI;
            const rx = midX - Math.cos(ang) * (clearSpan * 0.5), ry = springY + Math.sin(ang) * riseH;
            b.beam([rx, ry, pz - 1.52], [rx, ry, pz + 1.52], 0.28, stone[3]);
          }
          for (const sz of [-1.82, 1.82]) {
            for (const ox of [px + 2.25, nx - 2.25]) {
              sweptRing(b, ox, deckY - 1.55, pz + sz, 0.48, 0.12, 0.10, 14, 0, 0, 0, stone[1], stone[3], brass);
            }
          }
          // Hanging glacial icicles under the arch keystones
          for (let ic = -2; ic <= 2; ic++) {
            crystalSpire(b, midX + ic * 1.15, deckY - 0.48, pz + (ic % 2 ? 1.86 : -1.86),
              0.08, 0.65 + Math.abs(ic) * 0.22, 5, ic * 0.8, Math.PI, 0, ['#d8f6ff', '#86d0ea', '#b2ebfa']);
          }
        }
      }

      // Walkable Viaduct Deck (exact deckY + 0.08..0.20 surface & 4.0m width preserved!) + Projecting Corbel Cornice
      const cx = (x0 + x1) * 0.5, len = x1 - x0 + 2.8;
      chamferBox(b, cx, deckY - 0.48, -46, len, 0.56, 4.14, stone[2], stone[1], 0, 0.08);
      b.box(cx, deckY + 0.08, -46, len - 0.2, 0.12, 3.70, snow);
      // Corbel dentil row along north & south deck cornices
      for (let dx = x0 - 0.8; dx <= x1 + 0.8; dx += 1.65) {
        for (const sz of [-2.02, 2.02]) b.box(dx, deckY - 0.64, -46 + sz, 0.34, 0.22, 0.26, stone[3]);
      }

      // Weathered Ruined Ashlar Parapets (z = -46 ± 1.84, keeping full 3.28m clear central roadway!)
      for (const sz of [-1.84, 1.84]) {
        const segCount = 9, segLen = len / segCount;
        for (let s = 0; s < segCount; s++) {
          const sx = (cx - len * 0.5) + (s + 0.5) * segLen;
          // Leave dramatic ruined breaches in 2 parapet bays per span
          if (s === 2 || (s === 6 && sz > 0)) {
            tiltedBox(b, sx - segLen * 0.25, deckY + 0.10, -46 + sz, segLen * 0.38, 0.30, 0.38, stone[3], 0, 0, 0.12);
            continue;
          }
          const ph = (s % 3 === 1) ? 0.52 : 0.62;
          chamferBox(b, sx, deckY + 0.10, -46 + sz, segLen * 0.94, ph, 0.40, stone[s % 3], stone[2], 0, 0.04);
          b.box(sx, deckY + 0.10 + ph, -46 + sz, segLen * 0.90, 0.10, 0.42, sz < 0 ? snow : snowShade);
          if (s % 2 === 0) {
            chamferBox(b, sx, deckY + 0.08, -46 + sz, 0.46, ph + 0.18, 0.48, stone[1], brass, 0, 0.03);
          }
        }
      }

      // Shattered Chasm Cantilevered Arch Stubs & Ornate Bronze-Crystal Bridgehead Obelisks at x = -14 and x = +6!
      const lipX = x0 < 0 ? x1 : x0, dir = x0 < 0 ? 1 : -1;
      for (let v = 0; v < 4; v++) {
        const vx = lipX + dir * (0.9 + v * 0.58), vy = deckY - 3.6 + v * 0.68 - v * v * 0.06;
        for (const sz of [-1.52, 1.52]) {
          chamferBox(b, vx, vy, -46 + sz, 0.66, 0.58, 0.68, stone[v % 3], stone[2], 0, 0.05, 0, -dir * (0.38 - v * 0.08));
        }
      }
      // Twin Bridgehead Beacon Obelisks flanking the chasm edge (z = -46 ± 1.66 -> full 2.9m central star-bridge approach clear!)
      for (const sz of [-1.66, 1.66]) {
        chamferBox(b, lipX, deckY + 0.10, -46 + sz, 0.68, 0.46, 0.68, stone[1], brass, 0, 0.04);
        profileLathe(b, lipX, deckY + 0.56, -46 + sz, [
          [0.00, 0.28, 0.28, verdigris[2]],
          [0.24, 0.22, 0.22, brass],
          [1.35, 0.15, 0.15, verdigris[0]],
          [1.56, 0.26, 0.26, brassBright],
          [1.82, 0.18, 0.18, '#9ef8ee'],
          [2.16, 0.04, 0.04, brassBright]
        ], 12, [brass, verdigris[0]], 0, 0.06, 6);
        sweptRing(b, lipX, deckY + 2.35, -46 + sz, 0.30, 0.026, 0.022, 18, 0, 0, 0, brassBright, brass, '#9ef8ee');
      }
    }

    // 1.5 NECK 1 GATEHOUSE: Towering Glacier Prayer-Flag Gorge rock pillars pinching z = -136 to ~20m width
    for (const [dx, dz, rx, rz, h, seed] of [
      [-14.5, -130, 5.5, 7.5, 14.5, 11], [15.0, -132, 5.8, 7.2, 15.2, 12],
      [-15.5, -142, 6.2, 8.0, 16.5, 13], [16.2, -144, 6.0, 7.8, 15.8, 14]
    ]) outcrop(b, w, 4 + dx, dz, rx, rz, h, seed);

    // 2. DESERT MEGALITH: 36m-Diameter Terraced Sunken Bronze Astrolabe Arena & Fixed Outer Armillary Sphere at (-34, -225)!
    const ax = -34, az = -225, ay = w.height(ax, az);
    // 36-sided terraced carved sandstone & bronze amphitheater basin (all steps <= 0.16m rise for smooth walking!)
    profileLathe(b, ax, ay - 0.65, az, [
      [0.00, 17.4, 17.4, sandstone[2]],
      [0.62, 16.8, 16.8, sandstone[0]],
      [0.76, 15.6, 15.6, verdigris[2]],
      [0.88, 14.2, 14.2, sandstone[1]],
      [0.98, 12.6, 12.6, brass],
      [1.04, 11.8, 11.8, sandstone[3]]
    ], 36, [sandstone[2], sandstone[0], verdigris[0], brass]);
    // 12 Radial inlaid bronze zodiac meridian spokes across the arena floor + stepped central celestial hub
    for (let m = 0; m < 12; m++) {
      const ma = m * tau / 12;
      b.beam([ax + Math.cos(ma) * 2.4, ay + 0.40, az + Math.sin(ma) * 2.4],
        [ax + Math.cos(ma) * 14.0, ay + 0.26, az + Math.sin(ma) * 14.0],
        m % 3 === 0 ? 0.18 : 0.10, m % 3 === 0 ? brassBright : verdigris[0]);
    }
    profileLathe(b, ax, ay + 0.24, az, [
      [0.00, 2.85, 2.85, sandstone[2]],
      [0.18, 2.45, 2.45, sandstone[3]],
      [0.36, 2.05, 2.05, verdigris[0]],
      [0.54, 1.72, 1.72, brass],
      [0.72, 1.45, 1.45, sandstone[0]],
      [0.88, 1.18, 1.18, brassBright]
    ], 20, [sandstone[2], verdigris[0], brass]);
    sweptRing(b, ax, ay + 1.22, az, 1.05, 0.08, 0.06, 24, 0, Math.PI * 0.5, 0, brassBright, brass, verdigris[1], -Infinity, 2, 0.14, brassBright);

    // 8 Perimeter 16-Fluted Celestial Sandstone Columns with Lotus Capitals & Bronze Crescent Sighting Finials!
    for (let i = 0; i < 8; i++) {
      const ang = tau * i / 8 + 0.2;
      const rx = ax + Math.cos(ang) * 15.2, rz = az + Math.sin(ang) * 15.2, ry = w.height(rx, rz);
      const h = 8.2 + (i % 3) * 3.0;
      chamferBox(b, rx, ry - 0.85, rz, 2.45, 1.15, 2.45, sandstone[2], sandstone[0], ang, 0.08);
      profileLathe(b, rx, ry + 0.30, rz, [
        [0.00, 1.12], [0.35, 0.96], [h * 0.5, 0.84], [h - 0.85, 0.74],
        [h - 0.52, 0.96], [h - 0.30, 1.04], [h - 0.15, 0.88]
      ], 16, [sandstone[i % 4], sandstone[(i + 1) % 4], verdigris[0], brass], ang, 0.07, 8);
      // Bronze collar bands & crowning celestial crescent-ring finial atop each pillar
      sweptRing(b, rx, ry + h * 0.52, rz, 0.88, 0.055, 0.048, 18, ang, Math.PI * 0.5, 0, brass, verdigris[0], brassBright);
      sweptRing(b, rx, ry + h + 0.62, rz, 0.54, 0.055, 0.045, 20, ang, 0, 0, brassBright, brass, verdigris[1], -Infinity, 5, 0.12, '#ffe9a4');
      b.column(rx, ry + h - 0.15, rz, 0.20, 0.12, 0.30, 10, brass, ang);
      block(w, rx, rz, 1.15, h);
    }

    // Monumental 36m Fixed Multi-Ring Bronze Armillary Sphere (R = 18.0m outer ecliptic + R = 16.65m meridian + perpendicular colure arch!)
    const astTilt = 0.52, astYaw = 0.38;
    sweptRing(b, ax, ay + 5.8, az, 18.0, 0.44, 0.32, 72, astYaw, astTilt, 0,
      i => i % 3 === 0 ? brassBright : brass, '#8a5d2e', '#ffe699', ay - 3.2, 2, 0.65, brassBright);
    sweptRing(b, ax, ay + 5.8, az, 16.65, 0.24, 0.20, 72, astYaw, astTilt, 0,
      verdigris[0], verdigris[2], brass, ay - 3.2);
    // Radial truss struts & ornate inward celestial pointers uniting the 36m double ring
    const astXf = makeXform(ax, ay + 5.8, az, astYaw, astTilt, 0);
    for (let i = 0; i < 36; i++) {
      const a0 = i * tau / 36, a1 = (i + 0.5) * tau / 36;
      const pOut = astXf(Math.cos(a0) * 17.65, Math.sin(a0) * 17.65, 0);
      const pIn = astXf(Math.cos(a0) * 16.85, Math.sin(a0) * 16.85, 0);
      if (pOut[1] < ay - 3.0) continue;
      b.beam(pIn, pOut, 0.18, brass);
      const pDiag = astXf(Math.cos(a1) * 17.65, Math.sin(a1) * 17.65, 0);
      if (pDiag[1] >= ay - 3.0) b.beam(pIn, pDiag, 0.11, verdigris[1]);
      if (i % 3 === 0) {
        const ptrTip = astXf(Math.cos(a0) * 15.35, Math.sin(a0) * 15.35, 0);
        sweptTube(b, [pIn, ptrTip], 0.16, 0.025, [brassBright, '#9ef7ea'], 6);
      }
    }
    // Second intersecting perpendicular Colure Bronze Arch soaring overhead!
    sweptRing(b, ax, ay + 5.8, az, 17.35, 0.28, 0.22, 64, astYaw + 1.22, -0.64, 0.18,
      i => i % 2 ? brass : verdigris[0], '#6e4c2a', brassBright, ay - 2.4, 4, 0.45, brassBright);

    // 3. GOBI MEGALITH: 52m-Radius Semi-Circular Carved Stone Aqueduct Amphitheater with True 13-Voussoir Arches!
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
      chamferBox(b, px, py - 1.0, pz, 3.10, h * 0.52 + 1.0, 3.10, gobiStone[i % 4], gobiStone[2], -a, 0.12);
      chamferBox(b, px, py + h * 0.52, pz, 3.36, 0.44, 3.36, sandstone[2], brass, -a, 0.06);
      chamferBox(b, px, py + h * 0.52 + 0.42, pz, 2.76, h * 0.48 - 0.86, 2.76, gobiStone[(i + 1) % 4], sandstone[0], -a, 0.10);
      chamferBox(b, px, gDeck - 0.52, pz, 3.42, 0.38, 3.42, verdigris[0], brass, -a, 0.06);
      block(w, px, pz, 1.5, h);
      if (i < gPts.length - 1 && i !== 6) {
        const [nx, nz] = gPts[i + 1];
        const mx = (px + nx) * 0.5, mz = (pz + nz) * 0.5;
        const span = Math.hypot(nx - px, nz - pz);
        const spanYaw = -Math.atan2(nz - pz, nx - px);
        const clearSpan = span - 2.65, riseH = Math.min(4.2, clearSpan * 0.42);
        archVoussoirs(b, mx, gDeck - 0.65 - riseH, mz, clearSpan, riseH, 0.68, 2.15, 13, spanYaw,
          [gobiStone[1], sandstone[2], gobiStone[0]], brass, 0.06);
        // Carved stone aqueduct water trough & verdigris bronze parapet coping atop the arches
        chamferBox(b, mx, gDeck - 0.12, mz, span + 0.4, 0.62, 2.35, sandstone[2], gobiStone[1], spanYaw, 0.06);
        for (const side of [-0.96, 0.96]) {
          const ox = -Math.sin(spanYaw) * side, oz = Math.cos(spanYaw) * side;
          chamferBox(b, mx + ox, gDeck + 0.48, mz + oz, span + 0.2, 0.64, 0.36, gobiStone[2], verdigris[0], spanYaw, 0.04);
        }
      }
    }

    // 4. Four Sculpted Bronze Updraft Wind-Vent Turbine Rings (low walkable <= 0.30m profile!)
    if (w.updrafts) {
      for (const u of w.updrafts) {
        const uy = w.height(u.x, u.z);
        profileLathe(b, u.x, uy - 0.20, u.z, [
          [0.00, 2.65, 2.65, stone[3]],
          [0.22, 2.35, 2.35, stone[1]],
          [0.34, 2.08, 2.08, brass],
          [0.44, 1.86, 1.86, brassBright],
          [0.46, 1.56, 1.56, verdigris[1]],
          [0.32, 1.48, 1.48, slate]
        ], 24, [stone[3], brass, verdigris[1]]);
        // 12 Recessed angled bronze turbine stator vanes inside the wind-vent well
        for (let k = 0; k < 12; k++) {
          const a = k * tau / 12;
          b.beam([u.x + Math.cos(a) * 0.38, uy + 0.16, u.z + Math.sin(a) * 0.38],
            [u.x + Math.cos(a + 0.34) * 1.52, uy + 0.22, u.z + Math.sin(a + 0.34) * 1.52],
            0.075, k % 2 ? brass : verdigris[0]);
        }
        sweptRing(b, u.x, uy + 0.18, u.z, 0.42, 0.06, 0.04, 18, 0, Math.PI * 0.5, 0, brassBright, brass, verdigris[1]);
      }
    }
  }

  // Intricate Multi-Ring Rotating Golden Armillary Sphere (R = 12.5m outer ecliptic + R = 10.9m zodiac + inclined meridian + solar core!)
  function astrolabeRing(b) {
    const R = 12.5, R2 = 10.9, R3 = 9.35, R4 = 4.6;
    // 1. Primary R = 12.5m beveled hexagonal-section golden ring with 32 degree notches
    sweptRing(b, 0, 0, 0, R, 0.28, 0.22, 64, 0, 0, 0,
      i => i % 2 ? brassBright : '#96efe0', brass, '#fff1b8', -Infinity, 2, 0.48, brassBright);
    // 2. Concentric R = 10.9m verdigris-and-gold Vernier zodiac ring + 32 lattice truss struts + 8 celestial star pointers
    sweptRing(b, 0, 0, 0, R2, 0.18, 0.15, 64, 0, 0, 0,
      i => i % 4 === 0 ? brassBright : verdigris[1], verdigris[2], brass);
    for (let i = 0; i < 32; i++) {
      const a0 = i * tau / 32, a1 = (i + 0.5) * tau / 32;
      const pOut = [Math.cos(a0) * (R - 0.24), Math.sin(a0) * (R - 0.24), 0];
      const pIn = [Math.cos(a0) * (R2 + 0.16), Math.sin(a0) * (R2 + 0.16), 0];
      const pDiag = [Math.cos(a1) * (R - 0.24), Math.sin(a1) * (R - 0.24), 0];
      b.beam(pIn, pOut, 0.14, brassBright);
      b.beam(pIn, pDiag, 0.085, '#96efe0');
      if (i % 4 === 0) {
        const tip = [Math.cos(a0) * (R2 - 1.35), Math.sin(a0) * (R2 - 1.35), 0];
        sweptTube(b, [pIn, tip], 0.14, 0.025, [brassBright, '#ffe89c'], 6);
      }
    }
    // 3. Inclined out-of-plane 3D meridian ring (R = 9.35m) & inner solar ring (R = 4.6m) for breathtaking 3D gyroscopic silhouette!
    sweptRing(b, 0, 0, 0, R3, 0.17, 0.14, 56, 0.42, 1.08, 0,
      i => i % 2 ? brass : '#88ecdc', verdigris[0], brassBright, -Infinity, 4, 0.34, '#ffe89c');
    sweptRing(b, 0, 0, 0, R4, 0.13, 0.11, 36, -0.35, -0.78, 0,
      brassBright, brass, '#96efe0');
    // 4. Four cardinal openwork meridian axes + central faceted golden sun-sphere & 8-rayed star core!
    for (let i = 0; i < 4; i++) {
      const a = tau * i / 4;
      sweptTube(b, [[Math.cos(a) * R2, Math.sin(a) * R2, 0], [0, 0, 0]], 0.10, 0.075, [verdigris[1], brassBright], 6);
    }
    oval(b, [0, 0, 0], [0.78, 0.78, 0.78], [brassBright, '#ffe89c', brass], 10, 18);
    for (let k = 0; k < 8; k++) {
      const a = k * tau / 8;
      crystalSpire(b, Math.cos(a) * 0.65, Math.sin(a) * 0.65, 0, 0.18, 0.95, 5, 0, 0, -a + Math.PI * 0.5,
        ['#fff2be', brassBright, '#8ef5e6']);
    }
  }

  // Night-only solidified spectral star-bridge spanning the 20m Frozen Viaduct gap at z = -46!
  function starBridge(b, w) {
    const deckY = w.height(-4, -46) + 10.5;
    const x0 = -14, x1 = 6, cx = (x0 + x1) * 0.5, len = x1 - x0;
    // Smooth walkable crystalline starlight deck (top at deckY + 0.08..0.10, flush with viaduct snow deck!)
    b.box(cx, deckY - 0.14, -46, len, 0.22, 3.52, '#72f0dc');
    const bays = 12, bayW = len / bays;
    for (let i = 0; i < bays; i++) {
      const bx = x0 + (i + 0.5) * bayW;
      chamferBox(b, bx, deckY - 0.16, -46, bayW * 0.92, 0.25, 3.36, i % 2 ? '#8ef7e8' : '#68e6d4', '#c8fff5', 0, 0.03);
      // Flush inlaid golden-starlight diamond rune in each bay (<= 0.02m proud so zero tripping!)
      b.beam([bx, deckY + 0.095, -47.55], [bx, deckY + 0.095, -44.45], 0.075, '#d4fff6');
    }
    // Graceful under-deck starlight suspension arch ribs & floating golden filigree side rails (outside z = -46 ± 1.66!)
    for (const sz of [-1.66, 1.66]) {
      const archPts = [], railPts = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16, px = x0 + len * t;
        archPts.push([px, deckY - 0.22 - Math.sin(t * Math.PI) * 2.15, -46 + sz * 0.88]);
        railPts.push([px, deckY + 0.36 + Math.sin(t * Math.PI * 4) * 0.06, -46 + sz]);
      }
      sweptTube(b, archPts, 0.075, 0.075, ['#ffe399', '#8ef7e8'], 6);
      sweptTube(b, railPts, 0.052, 0.052, ['#ffe8a3', '#a6fff2'], 6);
      for (let i = 2; i <= 14; i += 2) {
        const px = x0 + len * (i / 16);
        const drop = deckY - 0.22 - Math.sin((i / 16) * Math.PI) * 2.15;
        b.beam([px, drop, -46 + sz * 0.88], [px, deckY - 0.12, -46 + sz * 0.88], 0.045, '#9ef8ee');
        crystalSpire(b, px, deckY + 0.10, -46 + sz, 0.085, 0.56, 6, i * 0.5, 0, 0, ['#ffe8a3', '#8ef7e8', '#ffffff']);
      }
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

  // Carved Desert Sandstone & Bronze Resonance Stone Circle: 36-sided Amphitheater Dais & 7 Sculpted Fluted Monoliths!
  function musicStoneCircleBase(b, w) {
    if (!w.musicStones) return;
    const { x, z } = w.musicStones, y = w.height(x, z);

    // 1. Terraced 36-sided circular sandstone & bronze acoustic stage (all step rises <= 0.12m for smooth walking!)
    profileLathe(b, x, y - 0.38, z, [
      [0.00, 7.15, 7.15, sandstone[2]],
      [0.44, 6.75, 6.75, sandstone[0]],
      [0.54, 6.15, 6.15, verdigris[2]],
      [0.64, 5.85, 5.85, sandstone[1]],
      [0.68, 3.85, 3.85, sandstone[3]],
      [0.71, 2.35, 2.35, verdigris[0]],
      [0.74, 1.42, 1.42, brass],
      [0.76, 0.85, 0.85, brassBright]
    ], 36, [sandstone[2], sandstone[0], verdigris[0], brass]);
    // Concentric inlaid bronze sound-wave rings flush with stage floor
    for (const [rad, col] of [[6.02, brass], [4.35, verdigris[0]], [2.75, brassBright]]) {
      sweptRing(b, x, y + 0.30, z, rad, 0.045, 0.024, 36, 0, Math.PI * 0.5, 0, col, sandstone[2], brassBright);
    }

    // 2. Three Sculpted 12-Fluted Octave Register Obelisks (Low / Mid / High) on the south rim
    for (const [ox, oz, oh, col] of [
      [-4.6, 3.6, 1.45, '#d98a42'],
      [0, 5.2, 1.15, verdigris[1]],
      [4.6, 3.6, 1.65, '#86bfe8']
    ]) {
      const px = x + ox, pz = z + oz, py = w.height(px, pz);
      chamferBox(b, px, py - 0.20, pz, 0.96, 0.36, 0.96, sandstone[2], brass, 0, 0.05);
      profileLathe(b, px, py + 0.16, pz, [
        [0.00, 0.36], [0.14, 0.28], [oh * 0.78, 0.20], [oh, 0.28], [oh + 0.10, 0.18]
      ], 12, [sandstone[1], sandstone[0], verdigris[0], brass], 0, 0.07, 6);
      crystalSpire(b, px, py + 0.26 + oh, pz, 0.15, 0.42, 6, 0.3, 0, 0, [col, brassBright, '#fff4cf']);
      sweptRing(b, px, py + 0.44 + oh, pz, 0.24, 0.022, 0.018, 18, 0, 0.25, 0, brassBright, brass, col);
      block(w, px, pz, 0.45, oh + 0.5);
    }

    // 3. Seven Sculpted Fluted Lithophone Monoliths with Tapered Capitals, Inlaid Rune Bands & Bronze Resonance Cradles!
    const stones = musicStoneLayout(w);
    for (const s of stones) {
      const sy = w.height(s.x, s.z);
      const xf = makeXform(s.x, sy, s.z, s.yaw, 0, 0);
      // Radial bronze acoustic conduit linking center conductor medallion straight to each monolith plinth
      b.beam([x, y + 0.33, z], [s.x, sy + 0.22, s.z], 0.095, s.i % 2 ? brass : verdigris[0]);

      // Stepped 12-sided carved sandstone & verdigris acoustic plinth
      profileLathe(b, s.x, sy - 0.34, s.z, [
        [0.00, 1.06, 0.86, sandstone[2]],
        [0.36, 0.92, 0.74, sandstone[0]],
        [0.48, 0.78, 0.64, verdigris[2]],
        [0.62, 0.68, 0.56, brass]
      ], 12, [sandstone[2], verdigris[2], brass], s.yaw);

      // Twin sculpted tapered outer lithophone cheeks framing a hollow bronze-lined central acoustic chamber slot!
      const h0 = 0.28, hMid = s.h * 0.56, hTop = s.h;
      for (const side of [-1, 1]) {
        const pLo = xf(side * 0.31, h0, 0);
        chamferBox(b, pLo[0], pLo[1], pLo[2], 0.34, hMid, 0.62, sandstone[s.i % 4], sandstone[3], s.yaw, 0.045);
        const pHi = xf(side * 0.27, h0 + hMid, 0);
        chamferBox(b, pHi[0], pHi[1], pHi[2], 0.28, hTop - hMid, 0.52, sandstone[(s.i + 1) % 4], sandstone[3], s.yaw, 0.040);
      }
      // Dark bronze acoustic chamber backplane & 6 vertical carved sandstone flute ribs on front and rear faces
      chamferBox(b, s.x, sy + h0 + 0.04, s.z, 0.34, s.h - 0.08, 0.36, '#3d2c24', brass, s.yaw, 0.02);
      for (const fz of [-1, 1]) {
        for (const lx of [-0.40, -0.26, -0.18, 0.18, 0.26, 0.40]) {
          const b0 = xf(lx, h0 + 0.08, fz * 0.30), b1 = xf(lx * 0.86, h0 + s.h - 0.10, fz * 0.25);
          b.beam(b0, b1, 0.042, sandstone[3]);
        }
      }

      // Three Inlaid Bronze & Turquoise Rune Collar Bands wrapping the monolith shaft + embossed geometric glyphs
      for (const [frac, bandH, colMain, colAcc] of [
        [0.20, 0.11, verdigris[0], brassBright],
        [0.54, 0.15, brass, verdigris[1]],
        [0.84, 0.11, verdigris[0], brassBright]
      ]) {
        const wAt = 1.02 - frac * 0.16, dAt = 0.68 - frac * 0.10;
        chamferBox(b, s.x, sy + h0 + s.h * frac, s.z, wAt, bandH, dAt, colMain, colAcc, s.yaw, 0.025);
        for (const fz of [-1, 1]) {
          const gp = xf(0, h0 + s.h * frac + bandH * 0.5, fz * (dAt * 0.5 + 0.015));
          chamferBox(b, gp[0], gp[1] - 0.045, gp[2], 0.09, 0.09, 0.04, colAcc, s.col, s.yaw, 0.01, 0, Math.PI * 0.25);
        }
      }

      // Tapered Lotus-Coved Capital + Openwork 4-Claw Bronze Resonance Crown cradling the floating crystal!
      chamferBox(b, s.x, sy + h0 + s.h - 0.02, s.z, 0.92, 0.16, 0.60, verdigris[0], brass, s.yaw, 0.035);
      chamferBox(b, s.x, sy + h0 + s.h + 0.14, s.z, 1.04, 0.14, 0.68, sandstone[0], brassBright, s.yaw, 0.035);
      profileLathe(b, s.x, sy + h0 + s.h + 0.28, s.z, [
        [0.00, 0.34], [0.12, 0.24], [0.22, 0.30], [0.28, 0.18]
      ], 12, [brass, brassBright], s.yaw);
      for (let c = 0; c < 4; c++) {
        const ca = s.yaw + c * Math.PI * 0.5 + Math.PI * 0.25;
        const cPts = [
          [s.x + Math.cos(ca) * 0.28, sy + h0 + s.h + 0.46, s.z + Math.sin(ca) * 0.28],
          [s.x + Math.cos(ca) * 0.36, sy + h0 + s.h + 0.72, s.z + Math.sin(ca) * 0.36],
          [s.x + Math.cos(ca) * 0.22, sy + h0 + s.h + 0.98, s.z + Math.sin(ca) * 0.22]
        ];
        sweptTube(b, cPts, 0.034, 0.018, [brass, brassBright], 6);
      }
      block(w, s.x, s.z, 0.72, s.h + 0.8);
    }
  }

  // Individual Glowing Crystalline Resonance Rune & Star-Bipyramid Crown for each of the 7 Musical Monoliths (index 0..6)
  function musicStoneGlow(b, w, index) {
    const stones = musicStoneLayout(w);
    const s = stones[index];
    if (!s) return;
    const sy = w.height(s.x, s.z);
    const xf = makeXform(s.x, sy, s.z, s.yaw, 0, 0);

    // 1. Triple glowing crystalline acoustic harp bars inside the monolith's sound-slot + glowing rune collar ring
    for (const lx of [-0.09, 0, 0.09]) {
      const p0 = xf(lx, 0.48, 0), p1 = xf(lx, 0.22 + s.h * 0.92, 0);
      sweptTube(b, [p0, p1], lx === 0 ? 0.058 : 0.034, lx === 0 ? 0.048 : 0.028, [s.col, '#fff4cf'], 6);
    }
    for (const fz of [-0.31, 0.31]) {
      const rp0 = xf(0, 0.48, fz), rp1 = xf(0, 0.16 + s.h * 0.92, fz);
      sweptTube(b, [rp0, rp1], 0.055, 0.042, [s.col, '#fff4cf'], 6);
    }
    chamferBox(b, s.x, sy + 0.28 + s.h * 0.535, s.z, 1.05, 0.17, 0.70, '#fff2c2', s.col, s.yaw, 0.03);

    // 2. Radiant Multi-Faceted Crystalline Resonance Crown & Concentric Starlight Halo hovering above the finial!
    const topY = sy + 1.02 + s.h;
    profileLathe(b, s.x, topY - 0.36, s.z, [
      [0.00, 0.015], [0.16, 0.14], [0.36, 0.25], [0.56, 0.14], [0.74, 0.015]
    ], 10, [s.col, '#fff4cf', s.col], s.yaw, 0.18, 5);
    for (let k = 0; k < 4; k++) {
      const a = s.yaw + k * Math.PI * 0.5;
      crystalSpire(b, s.x + Math.cos(a) * 0.12, topY, s.z + Math.sin(a) * 0.12, 0.048, 0.22, 5,
        a, Math.PI * 0.5, 0, ['#fff4cf', s.col]);
    }
    sweptRing(b, s.x, topY, s.z, 0.34, 0.018, 0.014, 20, s.yaw, Math.PI * 0.42, 0.22, '#fff4cf', s.col, '#ffffff');
  }

  // Three Realms Ancient Aqueduct Sluice Gates: Arched Stone-and-Bronze Gatehouses, Winch Gears & Carved Spillways!
  function sluiceGateBase(b, w) {
    if (!w.sluices) return;
    for (let i = 0; i < w.sluices.length; i++) {
      const s = w.sluices[i], y = w.height(s.x, s.z), yaw = s.yaw || 0;
      const pal = s.realm === 'snow' ? stone : s.realm === 'desert' ? sandstone : gobiStone;
      const pt = makeXform(s.x, y, s.z, yaw, 0, 0);

      // 1. Stepped Chamfered Stone Foundation & Dry Spillway Apron
      chamferBox(b, s.x, y - 0.38, s.z, 3.28, 0.54, 2.82, pal[3], pal[0], yaw, 0.08);
      chamferBox(b, s.x, y + 0.14, s.z, 2.86, 0.16, 2.42, pal[1], pal[2], yaw, 0.05);

      // 2. Twin Battered Chamfered Gatehouse Piers + Riveted Cast-Bronze T-Slot Guide Channels
      for (const side of [-1, 1]) {
        const [px, py, pz] = pt(side * 1.08, 0.16, -0.15);
        chamferBox(b, px, py, pz, 0.78, 1.38, 1.08, pal[0], pal[3], yaw, 0.05);
        chamferBox(b, px, py + 1.36, pz, 0.86, 0.18, 1.16, verdigris[0], brass, yaw, 0.03);
        chamferBox(b, px, py + 1.54, pz, 0.72, 1.14, 1.00, pal[1], pal[2], yaw, 0.05);
        chamferBox(b, px, py + 2.66, pz, 0.88, 0.24, 1.18, pal[2], brass, yaw, 0.04);
        // Inner vertical bronze shutter guide channel + rivet studs
        const [rx, ry, rz] = pt(side * 0.69, 0.20, -0.15);
        chamferBox(b, rx, ry, rz, 0.16, 2.48, 0.34, '#5e422e', brass, yaw, 0.02);
        for (let rv = 0; rv < 6; rv++) {
          const [vx, vy, vz] = pt(side * 0.78, 0.38 + rv * 0.38, 0.03);
          b.box(vx, vy, vz, 0.05, 0.05, 0.04, brassBright, yaw);
        }
      }

      // 3. True 11-Voussoir Semicircular Stone & Bronze Portal Arch + Dentiled Entablature & Bevel-Gear Winch Crown!
      const [ax, ay, az] = pt(0, 2.12, -0.15);
      archVoussoirs(b, ax, ay, az, 1.44, 0.66, 0.28, 0.92, 11, yaw, [pal[0], pal[2], verdigris[0]], brass, 0.05);
      const [lx, ly, lz] = pt(0, 2.86, -0.15);
      chamferBox(b, lx, ly, lz, 3.16, 0.38, 1.22, pal[1], pal[3], yaw, 0.05);
      chamferBox(b, lx, ly + 0.38, lz, 2.74, 0.18, 1.02, verdigris[2], brass, yaw, 0.04);
      chamferBox(b, lx, ly + 0.56, lz, 1.65, 0.16, 0.86, pal[0], brass, yaw, 0.03);
      // Overhead bronze winch drum & 12-tooth bevel crown gear
      profileLathe(b, lx, ly + 0.72, lz, [
        [0.00, 0.44, 0.44, brass],
        [0.14, 0.34, 0.34, verdigris[0]],
        [0.32, 0.26, 0.26, brassBright],
        [0.44, 0.10, 0.10, brass]
      ], 14, [brass, verdigris[0]], yaw);
      sweptRing(b, lx, ly + 0.84, lz, 0.46, 0.04, 0.035, 24, yaw, Math.PI * 0.5, 0, brassBright, brass, verdigris[1], -Infinity, 2, 0.07, brass);

      // 4. Front Gearbox Pedestal & Bronze Drive-Shaft Collar (aligns cleanly with sluiceWheel at local (0, 1.34, 0.96)!)
      const [vx, vy, vz] = pt(0, 0.16, 0.70);
      chamferBox(b, vx, vy, vz, 0.62, 1.08, 0.50, pal[2], pal[0], yaw, 0.04);
      chamferBox(b, vx, vy + 1.08, vz, 0.70, 0.16, 0.58, brass, brassBright, yaw, 0.03);
      const [sh0, sh1] = [pt(0, 1.34, -0.05), pt(0, 1.34, 0.95)];
      sweptTube(b, [sh0, sh1], 0.075, 0.068, ['#5e4330', brass, brassBright], 10);

      // 5. Carved 3.3m Stone Outflow Spillway Canal with Stepped Baffles & Bronze Gargoyle Spouts
      const [cx, cy, cz] = pt(0, 0.08, 2.22);
      chamferBox(b, cx, cy - 0.20, cz, 1.64, 0.28, 2.95, pal[3], pal[1], yaw, 0.05);
      for (let bf = 0; bf < 5; bf++) {
        const [bx, by, bz] = pt(0, 0.06, 1.10 + bf * 0.54);
        chamferBox(b, bx, by, bz, 1.08, 0.06, 0.14, pal[2], verdigris[2], yaw, 0.015);
      }
      for (const side of [-1, 1]) {
        const [wx, wy, wz] = pt(side * 0.70, 0.12, 2.22);
        chamferBox(b, wx, wy, wz, 0.26, 0.40, 2.95, pal[0], pal[2], yaw, 0.04);
        const [gx, gy, gz] = pt(side * 0.70, 0.52, 3.55);
        profileLathe(b, gx, gy - 0.12, gz, [
          [0.00, 0.18], [0.16, 0.14], [0.26, 0.06]
        ], 8, [brass, verdigris[0]], yaw);
      }
      if (s.realm === 'snow') {
        chamferBox(b, lx, ly + 0.56, lz, 2.65, 0.10, 0.96, snow, snowShade, yaw, 0.03);
      }
      block(w, s.x, s.z, 1.25, 3.1);
    }
  }

  // Rising Heavy Coffered Cast-Bronze & Verdigris Sluice Shutter Door with Toothed Rack-Gear Spindle!
  function sluiceDoor(b) {
    // Outer chamfered cast-bronze frame & arched header crest at local z = -0.15
    chamferBox(b, 0, 0.20, -0.15, 1.40, 1.76, 0.16, '#5c4130', brass, 0, 0.03);
    chamferBox(b, 0, 0.26, -0.15, 1.22, 1.62, 0.20, verdigris[2], verdigris[0], 0, 0.025);
    // 6 Recessed verdigris coffer panels & 4 riveted brass cross-beams
    for (const sx of [-0.30, 0.30]) {
      for (const sy of [0.36, 0.86, 1.36]) {
        chamferBox(b, sx, sy, -0.15, 0.46, 0.36, 0.23, verdigris[0], '#244d4e', 0, 0.02);
      }
    }
    for (const h of [0.28, 0.78, 1.28, 1.78]) {
      chamferBox(b, 0, h, -0.15, 1.38, 0.10, 0.25, brass, brassBright, 0, 0.018);
      for (const rx of [-0.54, -0.28, 0, 0.28, 0.54]) {
        b.box(rx, h + 0.025, -0.01, 0.045, 0.045, 0.035, brassBright);
        b.box(rx, h + 0.025, -0.29, 0.045, 0.045, 0.035, brassBright);
      }
    }
    b.box(0, 0.28, -0.15, 0.10, 1.60, 0.25, brass);
    // Toothed bronze rack-gear lifting spindle rising into the overhead winch
    profileLathe(b, 0, 1.92, -0.15, [
      [0.00, 0.13], [0.10, 0.085], [1.05, 0.082], [1.12, 0.11]
    ], 10, ['#7a593a', brass]);
    for (let t = 0; t < 11; t++) {
      b.box(0, 2.02 + t * 0.085, -0.05, 0.09, 0.042, 0.06, brassBright);
    }
  }

  // Rotating Geared 8-Spoked Bronze Sluice Handwheel with Ratchet Gear & Turned Brass Handgrips!
  function sluiceWheel(b) {
    const n = 8, rOuter = 0.46, rInner = 0.29;
    // Central turned brass hub + 16-tooth inner bronze ratchet gear ring (in XY plane, rotates around Z via bank!)
    profileLathe(b, 0, 0, -0.07, [
      [0.00, 0.13], [0.05, 0.15], [0.11, 0.12], [0.15, 0.07]
    ], 14, [brass, brassBright], 0, 0, 8, Math.PI * 0.5, 0);
    sweptRing(b, 0, 0, -0.02, 0.17, 0.026, 0.024, 16, 0, 0, 0, brass, verdigris[2], brassBright, -Infinity, 1, 0.042, brassBright);

    // Swept 6-sided outer bronze handwheel rim & concentric verdigris stiffener ring
    sweptRing(b, 0, 0, 0, rOuter, 0.036, 0.030, 32, 0, 0, 0, i => i % 2 ? brass : '#b8803b', verdigris[2], brassBright);
    sweptRing(b, 0, 0, 0, rInner, 0.022, 0.020, 24, 0, 0, 0, verdigris[0], verdigris[2], brass);

    // 8 Baluster-turned radial bronze spokes + 8 projecting turned brass grip handles
    for (let i = 0; i < n; i++) {
      const a = tau * i / n, ca = Math.cos(a), sa = Math.sin(a);
      sweptTube(b, [
        [ca * 0.12, sa * 0.12, 0],
        [ca * rInner, sa * rInner, 0],
        [ca * (rOuter + 0.02), sa * (rOuter + 0.02), 0]
      ], 0.028, 0.022, i % 2 ? [brassBright, brass] : [verdigris[0], brass], 8);
      // Projecting radial grip handle around outer rim
      const gx = ca * (rOuter + 0.10), gy = sa * (rOuter + 0.10);
      sweptTube(b, [[ca * rOuter, sa * rOuter, 0], [gx, gy, 0.04]], 0.024, 0.030, [brass, brassBright], 8);
    }
  }

  // Glowing Aqueduct Rune Conduits, Spillway Cascade Ribbons & Floating Crystal Crest for Sluice 0..2
  function sluiceRune(b, w, idx) {
    const s = w.sluices?.[idx];
    if (!s) return;
    const y = w.height(s.x, s.z), yaw = s.yaw || 0;
    const pt = makeXform(s.x, y, s.z, yaw, 0, 0);

    // Glowing rune conduits climbing both piers and tracing the semicircular arch extrados
    for (const side of [-1, 1]) {
      sweptTube(b, [pt(side * 1.08, 0.36, 0.40), pt(side * 1.08, 2.58, 0.40)], 0.065, 0.055, ['#72f0dc', '#a6fff3'], 6);
      sweptTube(b, [pt(side * 1.08, 0.36, -0.70), pt(side * 1.08, 2.58, -0.70)], 0.055, 0.045, ['#72f0dc', '#ffe28a'], 6);
    }
    const archPts = [];
    for (let k = 0; k <= 14; k++) {
      const ang = (1 - k / 14) * Math.PI;
      archPts.push(pt(-Math.cos(ang) * 1.02, 2.12 + Math.sin(ang) * 0.92, 0.38));
    }
    sweptTube(b, archPts, 0.058, 0.058, ['#ffe28a', '#8cf7ea'], 6);

    // Energized turquoise water cascade ribbons flowing down the carved spillway channel
    for (const lx of [-0.32, 0, 0.32]) {
      const wPts = [];
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        wPts.push(pt(lx, 0.19 + Math.sin(t * Math.PI * 5) * 0.025, 0.78 + t * 2.80));
      }
      sweptTube(b, wPts, lx === 0 ? 0.19 : 0.13, lx === 0 ? 0.16 : 0.11, ['#68e8dc', '#9efaf0'], 6);
    }

    // Floating multi-faceted turquoise-gold star crystal & halo above the winch gear crown
    const [tx, ty, tz] = pt(0, 4.02, -0.15);
    profileLathe(b, tx, ty - 0.36, tz, [
      [0.00, 0.015], [0.18, 0.16], [0.36, 0.26], [0.54, 0.16], [0.72, 0.015]
    ], 10, ['#8cf7ea', '#ffe394', '#ffffff'], yaw, 0.16, 5);
    sweptRing(b, tx, ty, tz, 0.36, 0.020, 0.016, 20, yaw, Math.PI * 0.45, 0, '#ffe394', '#8cf7ea', '#ffffff');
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

  // Snowfield Viaduct Light Prisms: Carved Bronze-and-Crystal Prism Cradles with Concentric Focus Rings!
  function snowPrismBase(b, w) {
    if (!w.snowPrisms) return;
    const deckY = w.height(-4, -46) + 10.5;
    const tx = w.relics[0].x, tz = w.relics[0].z - 4.4;
    for (const p of w.snowPrisms) {
      const aimYaw = Math.atan2(tx - p.x, -(tz - p.z));
      // 16-sided stepped granite & verdigris-bronze astrolabe plinth (compact r <= 0.84 leaves wide deck passage!)
      profileLathe(b, p.x, deckY + 0.08, p.z, [
        [0.00, 0.84, 0.84, stone[3]],
        [0.14, 0.74, 0.74, stone[1]],
        [0.24, 0.62, 0.62, verdigris[2]],
        [0.36, 0.52, 0.52, brass],
        [0.84, 0.38, 0.38, stone[0]],
        [0.98, 0.52, 0.52, verdigris[0]],
        [1.08, 0.56, 0.56, brass],
        [1.14, 0.44, 0.44, brassBright]
      ], 16, [stone[1], verdigris[0], brass], aimYaw, 0.05, 8);
      // 4 Curved sculpted bronze claw-cradle arms rising around the floating prism core (y = deckY + 1.56)
      for (let k = 0; k < 4; k++) {
        const a = aimYaw + k * Math.PI * 0.5 + Math.PI * 0.25;
        const armPts = [];
        for (let s = 0; s <= 8; s++) {
          const t = s / 8;
          const r = 0.44 + Math.sin(t * Math.PI) * 0.22 - t * 0.14;
          armPts.push([p.x + Math.cos(a) * r, deckY + 1.10 + t * 0.86, p.z + Math.sin(a) * r]);
        }
        sweptTube(b, armPts, 0.042, 0.022, [brass, brassBright, verdigris[1]], 8);
      }
      // Two concentric tilted bronze focus rings with degree notches aimed straight at the 21.5m Tower beacon!
      const cy = deckY + 1.56;
      sweptRing(b, p.x, cy, p.z, 0.62, 0.036, 0.026, 32, aimYaw, 0.12, 0,
        i => i % 2 ? brassBright : brass, verdigris[0], '#ffe79e', -Infinity, 4, 0.07, brassBright);
      sweptRing(b, p.x, cy, p.z, 0.48, 0.026, 0.020, 28, aimYaw + Math.PI * 0.5, 0.35, 0,
        verdigris[1], verdigris[2], brassBright);
    }
  }

  // Multi-faceted star-bipyramid crystal core & golden focus halo hovering on bridge prism idx (0=West, 1=East)
  function snowPrismCore(b, w, idx) {
    const p = w.snowPrisms?.[idx];
    if (!p) return;
    const cy = w.height(-4, -46) + 10.5 + 1.56;
    // Double-terminated 12-facet fluted crystal bipyramid + 6 radial star-quartz fins + floating golden focus halo
    profileLathe(b, p.x, cy - 0.42, p.z, [
      [0.00, 0.015], [0.18, 0.16], [0.42, 0.28], [0.66, 0.16], [0.86, 0.015]
    ], 12, ['#72e4d8', '#9ef8ee', '#ffe394', '#d8fff9'], 0, 0.16, 6);
    for (let k = 0; k < 6; k++) {
      const a = k * tau / 6;
      crystalSpire(b, p.x + Math.cos(a) * 0.12, cy, p.z + Math.sin(a) * 0.12, 0.055, 0.26, 5,
        a, Math.PI * 0.5, 0, ['#ffe79e', '#9ef8ee', '#ffffff']);
    }
    sweptRing(b, p.x, cy, p.z, 0.34, 0.018, 0.014, 24, 0, Math.PI * 0.5, 0, '#ffe394', '#84f5ea', '#ffffff');
  }

  // Luminous coaxial light-conduit beam shooting from bridge prism idx directly to the 21.5m Observation Tower beacon!
  function snowPrismBeam(b, w, idx) {
    const p = w.snowPrisms?.[idx];
    if (!p) return;
    const start = [p.x, w.height(-4, -46) + 10.5 + 1.56, p.z];
    const tx = w.relics[0].x, tz = w.relics[0].z - 4.4, end = [tx, w.height(tx, tz) + 14.55, tz];
    sweptTube(b, [start, end], 0.095, 0.115, ['#84f5ea'], 8);
    sweptTube(b, [start, end], 0.045, 0.055, ['#fff6c8'], 6);
    for (const t of [0.04, 0.12]) {
      const q = [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t, start[2] + (end[2] - start[2]) * t];
      sweptRing(b, q[0], q[1], q[2], 0.32 + t * 1.2, 0.022, 0.018, 18, Math.atan2(end[0] - start[0], -(end[2] - start[2])), 0, 0, '#ffe394', '#84f5ea', '#ffffff');
    }
  }

  // 21.5m Observation Tower awakened beacon crown + golden beam descending to the Left Eye plinth
  function towerAwakenBeam(b, w) {
    const r = w.relics[0], tx = r.x, tz = r.z - 4.4, ty = w.height(tx, tz) + 14.55;
    const ry = w.height(r.x, r.z) + 0.65;
    sweptTube(b, [[tx, ty, tz], [r.x, ry, r.z]], 0.135, 0.105, ['#ffe48a'], 10);
    sweptTube(b, [[tx, ty, tz], [r.x, ry, r.z]], 0.058, 0.046, ['#ffffff'], 6);
    sweptRing(b, tx, ty, tz, 1.72, 0.065, 0.048, 32, 0, Math.PI * 0.5, 0, '#ffe48a', '#8cf7ea', '#ffffff', -Infinity, 4, 0.18, '#ffffff');
    sweptRing(b, r.x, ry + 0.15, r.z, 0.85, 0.036, 0.028, 24, 0, Math.PI * 0.5, 0, '#ffe48a', '#8cf7ea', '#ffffff');
  }

  // Massive Multi-Faceted Crystalline Glacial Ice Seal encasing BOTH the Saint's Left Eye AND the 21.5m Observation Tower Base!
  function eyeIceSeal(b, w) {
    const r = w.relics[0], ry = w.height(r.x, r.z);
    const tx = r.x, tz = r.z - 4.4, ty = w.height(tx, tz);
    const iceHi = ['#ebfcff', '#c5f2ff', '#9be3f8', '#74cae8'];
    const iceDeep = ['#8ad9f2', '#64bedf', '#4ca6cb', '#b8efff'];

    // 1. Sculpted Glacial Lotus Crystal Cage encasing the Left Eye Plinth (16-facet inner dome + 14 blooming quartz-ice spires!)
    profileLathe(b, r.x, ry - 0.05, r.z, [
      [0.00, 1.05], [0.55, 0.96], [1.15, 0.78], [1.68, 0.44], [2.05, 0.08]
    ], 16, iceHi, 0.15, 0.08, 8);
    for (let i = 0; i < 14; i++) {
      const a = i * tau / 14 + 0.18;
      const isOuter = i % 2 === 0;
      const rad = isOuter ? 0.92 : 0.56;
      const spireH = isOuter ? (1.45 + (i % 3) * 0.34) : (2.15 + (i % 3) * 0.25);
      const tiltOut = isOuter ? 0.44 : 0.18;
      crystalSpire(b, r.x + Math.cos(a) * rad, ry - 0.08, r.z + Math.sin(a) * rad,
        isOuter ? 0.32 : 0.26, spireH, 6, -a + Math.PI * 0.5, tiltOut, 0, i % 3 === 0 ? iceHi : iceDeep);
    }

    // 2. Monumental Jagged Glacial Fortress & 26 Multi-Faceted Ice Crystal Spires sealing the 21.5m Tower Base & Portal!
    const sheathSegs = 20;
    for (let i = 0; i < sheathSegs; i++) {
      const a0 = i * tau / sheathSegs, a1 = (i + 1) * tau / sheathSegs;
      const rBot0 = 4.35 + (i % 3) * 0.42, rBot1 = 4.35 + ((i + 1) % 3) * 0.42;
      const rMid0 = 3.55 + ((i + 1) % 2) * 0.38, rMid1 = 3.55 + ((i + 2) % 2) * 0.38;
      const hMid0 = 3.1 + (i % 3) * 0.72, hMid1 = 3.1 + ((i + 1) % 3) * 0.72;
      const hTop = 5.4 + ((i * 5) % 4) * 0.65;
      const p0 = [tx + Math.cos(a0) * rBot0, ty - 0.40, tz + Math.sin(a0) * rBot0];
      const p1 = [tx + Math.cos(a1) * rBot1, ty - 0.40, tz + Math.sin(a1) * rBot1];
      const q0 = [tx + Math.cos(a0) * rMid0, ty + hMid0, tz + Math.sin(a0) * rMid0];
      const q1 = [tx + Math.cos(a1) * rMid1, ty + hMid1, tz + Math.sin(a1) * rMid1];
      const am = (a0 + a1) * 0.5;
      const apex = [tx + Math.cos(am) * 2.58, ty + hTop, tz + Math.sin(am) * 2.58];
      b.quad(p0, q0, q1, p1, iceDeep[i % 4]);
      b.tri(q0, apex, q1, iceHi[(i + 1) % 4]);
    }
    for (let i = 0; i < 26; i++) {
      const a = i * tau / 26 + 0.08;
      const tier = i % 3;
      const dist = tier === 0 ? 3.85 : tier === 1 ? 3.15 : 4.55;
      const h = tier === 0 ? 5.6 + (i % 4) * 0.55 : tier === 1 ? 7.1 + (i % 3) * 0.45 : 3.2 + (i % 4) * 0.48;
      const rB = tier === 2 ? 0.58 : 0.72;
      const tilt = tier === 2 ? 0.46 : tier === 0 ? 0.24 : 0.11;
      crystalSpire(b, tx + Math.cos(a) * dist, ty - 0.35, tz + Math.sin(a) * dist,
        rB, h, i % 2 ? 6 : 7, -a + Math.PI * 0.5, tilt, (i % 2 ? 0.12 : -0.12), tier === 1 ? iceHi : iceDeep);
    }

    // 3. Sweeping Multi-Shard Frozen Glacier Ridges surging from the Tower Portal right into the Left Eye Crystal Cage!
    for (const side of [-1, 1]) {
      for (let s = 0; s < 6; s++) {
        const t = s / 5;
        const sx = (tx + side * 1.95) * (1 - t) + (r.x + side * 0.72) * t;
        const sz = (tz + 2.35) * (1 - t) + (r.z - 0.15) * t;
        const sy = (ty + 0.25) * (1 - t) + (ry - 0.05) * t;
        const sh = (3.4 - t * 1.75) * (0.85 + 0.22 * (s % 2));
        crystalSpire(b, sx, sy, sz, 0.48 - t * 0.14, sh, 6, side * 0.4 + s * 0.5, 0.28 + t * 0.22, side * 0.25,
          s % 2 ? iceHi : iceDeep);
      }
    }
  }

  // Glowing 3D Bronze-and-Starlight Acoustic Mandala Relief suspended inside the Desert Gate Portal!
  function desertGateSeal(b, w) {
    const r = w.relics[1], x = r.x, z = r.z - 0.8, cy = w.height(x, z) + 2.35;
    // 4 Concentric beveled resonance rings with acoustic tuning notches
    sweptRing(b, x, cy, z, 1.70, 0.058, 0.046, 36, 0, 0, 0, '#ffe18c', '#d99e43', '#fff4c8', -Infinity, 3, 0.14, '#ffe8a8');
    sweptRing(b, x, cy, z, 1.26, 0.048, 0.038, 32, 0, 0, 0, '#72f0dc', '#43a89c', '#b8fff3', -Infinity, 4, 0.11, '#a4fff2');
    sweptRing(b, x, cy, z, 0.82, 0.042, 0.032, 28, 0, 0, 0, '#ffe8a8', '#d99e43', '#ffffff');
    sweptRing(b, x, cy, z, 0.42, 0.034, 0.028, 20, 0, 0, 0, '#8ef7e8', '#43a89c', '#ffe8a8');
    // 12 Radial acoustic tuning-fork spokes & 8 floating star-glyph crystals
    for (let i = 0; i < 12; i++) {
      const a = i * tau / 12;
      const r0 = i % 3 === 0 ? 0.22 : 0.44, r1 = 1.68;
      sweptTube(b, [
        [x + Math.cos(a) * r0, cy + Math.sin(a) * r0, z],
        [x + Math.cos(a) * r1, cy + Math.sin(a) * r1, z]
      ], 0.028, 0.020, i % 2 ? ['#a4fff2', '#ffe18c'] : ['#ffe8a8', '#72f0dc'], 6);
    }
    for (let k = 0; k < 8; k++) {
      const a = k * tau / 8 + Math.PI / 8;
      crystalSpire(b, x + Math.cos(a) * 1.04, cy + Math.sin(a) * 1.04, z - 0.10, 0.075, 0.20, 6,
        0, Math.PI * 0.5, a, ['#fff4c8', '#72f0dc', '#ffe18c']);
    }
    // Central 12-facet bipyramidal acoustic keystone core
    profileLathe(b, x, cy, z - 0.22, [
      [0.00, 0.02], [0.22, 0.24], [0.44, 0.02]
    ], 12, ['#ffe8a8', '#8ef7e8', '#ffffff'], 0, 0.15, 6, Math.PI * 0.5, 0);
  }

  // Nighttime Starlight Conduit Arc linking the 36m Sunken Astrolabe to the Desert Musical Stone Circle
  function astrolabeStarBeam(b, w) {
    if (!w.astrolabe || !w.musicStones) return;
    const ax = w.astrolabe.x, az = w.astrolabe.z, ay = w.height(ax, az) + 8.4;
    const mx = w.musicStones.x, mz = w.musicStones.z, my = w.height(mx, mz) + 3.8;
    const steps = 32, pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pts.push([ax + (mx - ax) * t, ay + (my - ay) * t + Math.sin(t * Math.PI) * 9.5, az + (mz - az) * t]);
    }
    sweptTube(b, pts, 0.095, 0.085, ['#84f5ea', '#ffe696'], 8);
    sweptTube(b, pts, 0.042, 0.038, ['#ffffff', '#fff4c8'], 6);
    const yaw = Math.atan2(mx - ax, -(mz - az));
    for (let k = 4; k <= 28; k += 6) {
      const p = pts[k];
      sweptRing(b, p[0], p[1], p[2], 0.42, 0.025, 0.020, 18, yaw, 0, 0, '#ffe696', '#84f5ea', '#ffffff');
    }
  }

  // Gobi Carved Wind-Wheel Stone Towers & Ornate 4.5m High Overlook Dais (preserving exact 15-step staircase & sightline!)
  function gobiPuzzleBase(b, w) {
    if (w.gobiWheels) {
      for (const wh of w.gobiWheels) {
        const y = w.height(wh.x, wh.z);
        const baseYaw = Math.atan2(-8.5 - wh.x, wh.z - (-459));
        // 1. 12-Sided Stepped Gobi-Stone Plinth, Battered Fluted Wind-Tower & Bronze Gear Azimuth Crown
        profileLathe(b, wh.x, y - 0.36, wh.z, [
          [0.00, 1.52, 1.52, gobiStone[3]],
          [0.34, 1.36, 1.36, gobiStone[0]],
          [0.48, 1.16, 1.16, verdigris[2]],
          [0.62, 1.02, 1.02, gobiStone[1]],
          [1.62, 0.78, 0.78, gobiStone[2]],
          [1.76, 0.96, 0.96, sandstone[1]],
          [1.90, 1.04, 1.04, verdigris[0]],
          [2.02, 0.88, 0.88, brass],
          [2.16, 0.36, 0.36, '#5e4432'],
          [2.56, 0.24, 0.24, brassBright]
        ], 16, [gobiStone[3], gobiStone[1], sandstone[2], brass], baseYaw, 0.055, 8);
        // 6 Carved stone buttress fins & recessed bronze gear-train alcoves around the tower shaft
        for (let k = 0; k < 6; k++) {
          const a = baseYaw + k * tau / 6;
          const bx = wh.x + Math.cos(a) * 0.94, bz = wh.z + Math.sin(a) * 0.94;
          chamferBox(b, bx, y + 0.14, bz, 0.28, 1.38, 0.36, k === 0 ? verdigris[0] : gobiStone[k % 4], brass, -a + Math.PI * 0.5, 0.03);
        }
        // Stationary 12-notch bronze azimuth dial ring & 3 cardinal 120-deg index lugs around the rotor mount
        sweptRing(b, wh.x, y + 1.92, wh.z, 1.02, 0.055, 0.045, 36, baseYaw, Math.PI * 0.5, 0,
          i => i % 3 === 0 ? brassBright : brass, verdigris[2], '#ffe596', -Infinity, 3, 0.14, brassBright);
        block(w, wh.x, wh.z, 1.05, 2.8);
      }
    }

    if (w.gobiOverlook) {
      const ov = w.gobiOverlook, y = w.height(ov.x, ov.z);
      const topBase = Math.min(y, w.height(ov.x, ov.z)) - 0.65;
      const daisH = y + ov.h - topBase;

      // 2. Monumental 4.5m High Overlook Dais (exact topY = y + ov.h walkable platform & unobstructed south sightline preserved!)
      chamferBox(b, ov.x, topBase, ov.z, 5.44, daisH - 0.10, 4.64, gobiStone[2], gobiStone[0], 0, 0.12);
      // Projecting carved corbel belt course & exact top deck slab (top surface at exact y + ov.h + 0.02!)
      chamferBox(b, ov.x, y + ov.h - 0.36, ov.z, 5.66, 0.22, 4.86, sandstone[2], brass, 0, 0.05);
      b.box(ov.x, y + ov.h - 0.08, ov.z, 5.52, 0.10, 4.72, sandstone[1]);

      // 4 Battered Corner Buttress Piers & Blind Pointed-Arch Wall Arcades on North, South & West Cliff Faces
      for (const sx of [-2.62, 2.62]) for (const sz of [-2.22, 2.22]) {
        chamferBox(b, ov.x + sx, topBase, ov.z + sz, 0.64, daisH - 0.12, 0.64, gobiStone[3], sandstone[1], 0, 0.05);
      }
      for (const fz of [-2.32, 2.32]) {
        for (const axOff of [-1.25, 1.25]) {
          archVoussoirs(b, ov.x + axOff, y + ov.h - 1.65, ov.z + fz, 1.65, 0.85, 0.22, 0.18, 9, 0,
            [sandstone[0], gobiStone[1]], brass, 0.24);
        }
      }
      for (const azOff of [-0.95, 0.95]) {
        archVoussoirs(b, ov.x - 2.72, y + ov.h - 1.65, ov.z + azOff, 1.45, 0.80, 0.22, 0.18, 9, Math.PI * 0.5,
          [sandstone[0], gobiStone[1]], brass, 0.24);
      }
      // Corbel dentils around the upper cornice
      for (let d = -5; d <= 5; d++) {
        for (const fz of [-2.42, 2.42]) b.box(ov.x + d * 0.46, y + ov.h - 0.50, ov.z + fz, 0.20, 0.14, 0.16, gobiStone[3]);
      }

      // 3. Exact Walkable 15-Step East Stone Staircase (exact stepTop heights & 3.6m clear tread width preserved!)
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
        // Low outer stepped stone-and-bronze stringer curbs strictly outside z ± 1.92 (never encroaching on the 3.6m stairs!)
        for (const sz of [-1.96, 1.96]) {
          chamferBox(b, sx, base, ov.z + sz, 0.74, stepTop - base + 0.14, 0.24, gobiStone[(i + 2) % 4], brass, 0, 0.03);
        }
      }
      // Twin carved bronze scroll newel posts at the foot of the staircase (outside z ± 1.96)
      const footX = ov.x + 2.7 + 0.32 + (stairCount - 1) * 0.62 + 0.42;
      for (const sz of [-1.96, 1.96]) {
        profileLathe(b, footX, footY - 0.20, ov.z + sz, [
          [0.00, 0.26], [0.45, 0.20], [0.72, 0.25], [0.92, 0.08]
        ], 10, [gobiStone[1], verdigris[0], brass, brassBright]);
      }

      // 4. Flush 24-Segment Inlaid Bronze & Turquoise Celestial Parallax Medallion on the Overlook Deck (<= +0.06m!)
      b.column(ov.x, y + ov.h + 0.015, ov.z, 1.62, 1.56, 0.03, 24, verdigris[2]);
      b.column(ov.x, y + ov.h + 0.04, ov.z, 1.38, 1.34, 0.02, 24, verdigris[0]);
      b.column(ov.x, y + ov.h + 0.055, ov.z, 0.90, 0.86, 0.02, 24, brass);
      b.column(ov.x, y + ov.h + 0.07, ov.z, 0.38, 0.35, 0.015, 16, brassBright);
      for (let k = 0; k < 8; k++) {
        const a = k * tau / 8;
        b.beam([ov.x + Math.cos(a) * 0.40, y + ov.h + 0.06, ov.z + Math.sin(a) * 0.40],
          [ov.x + Math.cos(a) * 1.52, y + ov.h + 0.04, ov.z + Math.sin(a) * 1.52], 0.045, k % 2 === 0 ? brassBright : verdigris[1]);
      }

      // 5. Low Carved North-Back Balustrade (z = ov.z + 2.18, behind player) & East/West Corner Beacon Lanterns (south view 100% clear!)
      chamferBox(b, ov.x, y + ov.h + 0.56, ov.z + 2.18, 4.72, 0.10, 0.22, sandstone[1], brass, 0, 0.025);
      for (let k = -4; k <= 4; k++) {
        profileLathe(b, ov.x + k * 0.52, y + ov.h + 0.02, ov.z + 2.18, [
          [0.00, 0.08], [0.18, 0.05], [0.36, 0.085], [0.54, 0.06]
        ], 8, [gobiStone[1], sandstone[2]]);
      }
      for (const side of [-1, 1]) {
        profileLathe(b, ov.x + side * 2.35, y + ov.h + 0.02, ov.z - 1.65, [
          [0.00, 0.30], [0.20, 0.22], [1.05, 0.17], [1.22, 0.28], [1.48, 0.18], [1.66, 0.04]
        ], 12, [gobiStone[2], verdigris[0], brass, '#ffe396', brassBright]);
      }
    }
  }

  // Intricate 12-Spoke Riveted Bronze Turbine Wind-Wheel Rotor with Curved Wind Blades, Bevel-Gear Hub & 120-Deg Pointer!
  function windWheelRotor(b) {
    const rHub = 0.38, rInner = 0.86, rOuter = 1.52;

    // 1. Multi-Tiered Central Bevel-Gear Bronze Hub & 18-Tooth Spur Gear Ring
    profileLathe(b, 0, -0.22, 0, [
      [0.00, 0.36, 0.36, '#5c4130'],
      [0.08, 0.42, 0.42, brass],
      [0.20, 0.34, 0.34, verdigris[0]],
      [0.34, 0.38, 0.38, brassBright],
      [0.46, 0.24, 0.24, brass],
      [0.58, 0.12, 0.12, '#88f2e4'],
      [0.68, 0.03, 0.03, brassBright]
    ], 18, [brass, verdigris[0], brassBright]);
    sweptRing(b, 0, -0.06, 0, 0.44, 0.045, 0.038, 18, 0, Math.PI * 0.5, 0, brass, '#5c4130', brassBright, -Infinity, 1, 0.075, brassBright);

    // 2. Double Concentric Swept Bronze Turbine Rims (R = 0.86m inner shroud + R = 1.52m outer riveted wheel rim!)
    sweptRing(b, 0, 0.04, 0, rInner, 0.045, 0.038, 36, 0, Math.PI * 0.5, 0, verdigris[0], verdigris[2], brass);
    sweptRing(b, 0, 0.08, 0, rOuter, 0.062, 0.052, 48, 0, Math.PI * 0.5, 0,
      i => i % 2 ? brass : '#b8803b', '#5e422e', brassBright);
    // 24 Raised brass rivets studded around the outer bronze wheel rim
    for (let i = 0; i < 24; i++) {
      const a = i * tau / 24;
      b.column(Math.cos(a) * rOuter, 0.13, Math.sin(a) * rOuter, 0.032, 0.020, 0.032, 6, brassBright);
    }

    // 3. 12 Radial Bronze Spokes (30 deg apart) & 12 Curved 3D Cambered Aerodynamic Wind Blades!
    for (let i = 0; i < 12; i++) {
      const a = i * tau / 12; // i=0 points along local -Z!
      const dx = Math.sin(a), dz = -Math.cos(a);
      const px = -dz, pz = dx; // perpendicular tangent vector
      const isCardinal = i % 4 === 0; // i = 0, 4, 8 -> exact 120-degree puzzle intervals!
      const isMain = i === 0;         // i = 0 -> primary local -Z Golden-Jade Pointer!

      // Radial bronze spoke from hub through inner shroud to outer turbine rim
      sweptTube(b, [
        [dx * 0.34, 0.02, dz * 0.34],
        [dx * rInner, 0.05, dz * rInner],
        [dx * rOuter, 0.08, dz * rOuter]
      ], isCardinal ? 0.055 : 0.036, isCardinal ? 0.048 : 0.028,
        isMain ? [brassBright, '#9cf8ec'] : isCardinal ? [brassBright, brass] : [brass, '#7d5938'], 8);

      // Curved 3D aerodynamic turbine wind-catcher sail (4-strip cambered & twisted airfoil between r=0.48 and r=1.46)
      const strips = 4;
      const bladePt = (u, v) => {
        // u in [0,1] radial (0.48 -> 1.44), v in [0,1] across curved blade chord/height
        const r = 0.48 + u * 0.96;
        const twist = 0.32 - u * 0.10;
        const camber = Math.sin(v * Math.PI) * 0.095;
        const tangOff = (v * 0.34 + camber) * (0.75 + 0.35 * u);
        const yOff = -0.10 + v * (0.46 + u * 0.12) * Math.cos(twist);
        return [dx * r + px * tangOff, yOff, dz * r + pz * tangOff];
      };
      const bladePal = isMain ? ['#8cf7ea', '#62dfd2', '#b8fff6']
        : (i === 4 || i === 8) ? [verdigris[1], verdigris[0], brass]
        : (i % 2 ? ['#b8833e', brass, '#8c5f2e'] : [verdigris[0], verdigris[2], '#4d8f8b']);
      for (let s = 0; s < strips; s++) {
        const v0 = s / strips, v1 = (s + 1) / strips;
        const p00 = bladePt(0, v0), p10 = bladePt(1, v0), p11 = bladePt(1, v1), p01 = bladePt(0, v1);
        const c = bladePal[s % bladePal.length];
        b.quad(p00, p10, p11, p01, c);
        b.quad(p01, p11, p10, p00, c);
      }
      // Brass leading-edge crest rib along top of each curved blade
      sweptTube(b, [bladePt(0, 1), bladePt(0.5, 1), bladePt(1, 1)], 0.018, 0.015, isMain ? ['#ffe89c', '#ffffff'] : [brassBright, brass], 6);

      // 4. Three 120-Degree Cardinal Extension Arms (i = 0, 4, 8), with Unmistakable Golden-Jade Celestial Spearhead on i = 0 (-Z)!
      if (isCardinal) {
        const extLen = isMain ? 2.18 : 1.72;
        sweptTube(b, [[dx * rOuter, 0.08, dz * rOuter], [dx * extLen, 0.14, dz * extLen]],
          isMain ? 0.068 : 0.048, isMain ? 0.042 : 0.030, isMain ? [brassBright, '#ffe89c'] : [brass, verdigris[0]], 8);
        if (isMain) {
          // Concentric golden sighting ring + 3D multi-faceted spearhead pointer at the -Z tip!
          sweptRing(b, dx * 1.82, 0.14, dz * 1.82, 0.22, 0.026, 0.020, 18, 0, Math.PI * 0.5, 0, '#ffe89c', '#78efe2', '#ffffff');
          const tip = [dx * 2.56, 0.15, dz * 2.56];
          const baseC = [dx * 2.02, 0.14, dz * 2.02];
          const wL = [dx * 2.08 + px * 0.26, 0.14, dz * 2.08 + pz * 0.26];
          const wR = [dx * 2.08 - px * 0.26, 0.14, dz * 2.08 - pz * 0.26];
          const topC = [dx * 2.16, 0.24, dz * 2.16];
          const botC = [dx * 2.16, 0.04, dz * 2.16];
          b.tri(tip, topC, wL, '#ffe89c'); b.tri(tip, wR, topC, '#fff4c8');
          b.tri(tip, wL, botC, '#78efe2'); b.tri(tip, botC, wR, '#78efe2');
          b.tri(baseC, wL, topC, brassBright); b.tri(baseC, topC, wR, brassBright);
          b.tri(baseC, botC, wL, brass);       b.tri(baseC, wR, botC, brass);
        } else {
          crystalSpire(b, dx * extLen, 0.14, dz * extLen, 0.09, 0.24, 6, -a, Math.PI * 0.5, 0, [brass, verdigris[1]]);
        }
      }
    }
  }

  // Target Alignment Rune Pedestal & Ground Wind-Vein Conduit from Wheel idx toward the Blooming Bronze Altar!
  function windWheelVein(b, w, idx) {
    const wh = w.gobiWheels?.[idx];
    if (!wh) return;
    const tx = -8.5, tz = -459;
    const dx = tx - wh.x, dz = tz - wh.z, dist = Math.hypot(dx, dz);
    const ux = dx / dist, uz = dz / dist, aimYaw = Math.atan2(ux, -uz);

    // Sculpted floating target alignment crystal & golden focus ring right in front of the primary pointer tip!
    const mx = wh.x + ux * 2.32, mz = wh.z + uz * 2.32, my = w.height(wh.x, wh.z) + 2.46;
    crystalSpire(b, mx, my - 0.34, mz, 0.16, 0.68, 6, aimYaw, 0, 0, ['#84f5ea', '#ffe38e', '#ffffff']);
    sweptRing(b, mx, my, mz, 0.28, 0.024, 0.018, 20, aimYaw, 0, 0, '#ffe38e', '#84f5ea', '#ffffff');

    // 16-segment faceted starlight-and-gold wind-vein ground conduit connecting wheel to the Blooming Bronze Altar
    const segs = 16;
    for (let i = 1; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 0.64) / segs;
      const x0 = wh.x + dx * t0, z0 = wh.z + dz * t0;
      const x1 = wh.x + dx * t1, z1 = wh.z + dz * t1;
      const xm = (x0 + x1) * 0.5, zm = (z0 + z1) * 0.5;
      sweptTube(b, [
        [x0, w.height(x0, z0) + 0.16, z0],
        [xm, w.height(xm, zm) + 0.20, zm],
        [x1, w.height(x1, z1) + 0.16, z1]
      ], 0.075, 0.065, i % 2 ? ['#84f5ea', '#c2fff6'] : ['#ffe38e', '#fff4c8'], 6);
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

  // High-resolution faceted ellipsoid / reliquary gem helper.
  function oval(b, center, radii, color, rows = 10, cols = 20) {
    const [cx, cy, cz] = center, [rx, ry, rz] = radii;
    const at = (lat, lon) => [cx + rx * Math.cos(lat) * Math.cos(lon), cy + ry * Math.sin(lat), cz + rz * Math.cos(lat) * Math.sin(lon)];
    for (let row = 0; row < rows; row++) for (let i = 0; i < cols; i++) {
      const a = (row / rows - 0.5) * Math.PI, beta = a + Math.PI / rows, l = i * tau / cols, m = (i + 1) * tau / cols;
      b.quad(at(a, l), at(beta, l), at(beta, m), at(a, m), Array.isArray(color) ? color[(row + i) % color.length] : color);
    }
  }

  // Swept 6-sided tube along arbitrary 3D polyline points (smooth parallel-frame transport).
  function sweptTube(b, pts, r0, r1, colors, sides = 6) {
    const n = pts.length;
    if (n < 2) return;
    const rings = [];
    for (let i = 0; i < n; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(n - 1, i + 1)];
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
      const dl = Math.hypot(dx, dy, dz) || 1;
      const tang = [dx / dl, dy / dl, dz / dl];
      const ref = Math.abs(tang[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
      let ux = tang[1] * ref[2] - tang[2] * ref[1];
      let uy = tang[2] * ref[0] - tang[0] * ref[2];
      let uz = tang[0] * ref[1] - tang[1] * ref[0];
      const ul = Math.hypot(ux, uy, uz) || 1;
      ux /= ul; uy /= ul; uz /= ul;
      const vx = uy * tang[2] - uz * tang[1];
      const vy = uz * tang[0] - ux * tang[2];
      const vz = ux * tang[1] - uy * tang[0];
      const t = i / (n - 1), rad = r0 + (r1 - r0) * t;
      const ring = [];
      for (let s = 0; s < sides; s++) {
        const a = s * tau / sides;
        const ca = Math.cos(a) * rad, sa = Math.sin(a) * rad;
        ring.push([pts[i][0] + ux * ca + vx * sa, pts[i][1] + uy * ca + vy * sa, pts[i][2] + uz * ca + vz * sa]);
      }
      rings.push(ring);
    }
    for (let i = 0; i < n - 1; i++) {
      const col = Array.isArray(colors) ? colors[i % colors.length] : colors;
      for (let s = 0; s < sides; s++) {
        const j = (s + 1) % sides;
        b.quad(rings[i][s], rings[i + 1][s], rings[i + 1][j], rings[i][j], col);
      }
    }
    for (let s = 0; s < sides; s++) {
      const j = (s + 1) % sides;
      const c0 = Array.isArray(colors) ? colors[0] : colors;
      const c1 = Array.isArray(colors) ? colors[(n - 1) % colors.length] : colors;
      b.tri(pts[0], rings[0][j], rings[0][s], c0);
      b.tri(pts[n - 1], rings[n - 1][s], rings[n - 1][j], c1);
    }
  }

  // Radiant Multi-Faceted Saint Reliquary I: The Saint's Left Eye (Ocular Astrolabe Chalice)
  function saintEye(b) {
    // 1. Floating gilded lotus-bronze chalice cradle beneath the sacred eye
    profileLathe(b, 0, 0.08, 0, [
      [0.00, 0.24, 0.20, '#9e7238'],
      [0.05, 0.28, 0.22, brass],
      [0.10, 0.14, 0.12, verdigris[0]],
      [0.18, 0.11, 0.10, brassBright],
      [0.24, 0.26, 0.18, brass]
    ], 20, [brass, brassBright]);
    for (let k = 0; k < 10; k++) {
      const a = k * tau / 10;
      crystalSpire(b, Math.cos(a) * 0.22, 0.20, Math.sin(a) * 0.16, 0.042, 0.16, 6, a, 0.42, 0,
        ['#f5d282', '#d3974b', '#539e99']);
    }

    // 2. Concentric outer golden astrolabe halo ring with 24 degree notches & cardinal star rays (lifted to y=0.60 for clean plinth float!)
    sweptRing(b, 0, 0.60, 0, 0.48, 0.032, 0.024, 40, 0, 0, 0,
      i => i % 2 ? brassBright : brass, verdigris[1], '#ffe9a8', -Infinity, 2, 0.055, '#ffe9a8');
    for (let k = 0; k < 8; k++) {
      const a = k * tau / 8;
      const rIn = 0.50, rOut = k % 2 === 0 ? 0.66 : 0.58;
      const cx = Math.cos(a), sy = Math.sin(a);
      const tip = [cx * rOut, 0.60 + sy * rOut, 0];
      const pL = [Math.cos(a + 0.07) * rIn, 0.60 + Math.sin(a + 0.07) * rIn, 0.028];
      const pR = [Math.cos(a - 0.07) * rIn, 0.60 + Math.sin(a - 0.07) * rIn, 0.028];
      const pLb = [pL[0], pL[1], -0.028], pRb = [pR[0], pR[1], -0.028];
      const rayCol = k % 2 === 0 ? '#ffe79e' : '#80eadc';
      b.tri(tip, pL, pR, rayCol);
      b.tri(tip, pRb, pLb, rayCol);
      b.tri(tip, pR, pRb, brass);
      b.tri(tip, pLb, pL, brass);
    }

    // 3. Sculpted ivory-and-gold ocular globe (front +Z & back -Z faceted emerald-jade iris!)
    oval(b, [0, 0.60, 0], [0.39, 0.255, 0.26], ['#f5e6c4', '#ebd6ac', '#faf0d7'], 16, 28);
    for (const dir of [1, -1]) {
      oval(b, [0, 0.60, dir * 0.195], [0.21, 0.21, 0.09], ['#276e6a', '#358c86'], 12, 24);
      oval(b, [0, 0.60, dir * 0.235], [0.155, 0.165, 0.065], ['#49b8af', '#74ede0'], 10, 20);
      // 16 radial golden iris crystal filaments
      for (let i = 0; i < 16; i++) {
        const a = i * tau / 16;
        b.beam([Math.cos(a) * 0.075, 0.60 + Math.sin(a) * 0.08, dir * 0.285],
          [Math.cos(a) * 0.185, 0.60 + Math.sin(a) * 0.19, dir * 0.235], 0.015, i % 2 ? '#ffe9a4' : '#9cfcf0');
      }
      oval(b, [0, 0.60, dir * 0.285], [0.078, 0.092, 0.032], '#172b30', 8, 16);
      oval(b, [-0.042 * dir, 0.65, dir * 0.312], [0.032, 0.036, 0.014], '#fffbe0', 6, 12);
      oval(b, [0.032 * dir, 0.56, dir * 0.308], [0.018, 0.020, 0.010], '#c2fff6', 6, 10);
    }

    // 4. Sweeping sculpted golden upper & lower eyelids + feathered bronze eyelash rays
    for (const side of [-1, 1]) {
      const lidPts = [], innerPts = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24, x = -0.45 + 0.90 * t;
        const arch = Math.sin(Math.PI * t);
        lidPts.push([x, 0.60 + side * 0.268 * arch, 0.09 * arch]);
        innerPts.push([x * 0.96, 0.60 + side * 0.235 * arch, -0.09 * arch]);
      }
      sweptTube(b, lidPts, 0.022, 0.022, [brassBright, brass], 8);
      sweptTube(b, innerPts, 0.020, 0.020, [brass, '#b8833e'], 8);
      for (let i = 3; i <= 21; i += 2) {
        const p = lidPts[i];
        const ang = ((i / 24) - 0.5) * 1.15;
        const tip = [p[0] + Math.sin(ang) * 0.11, p[1] + side * Math.cos(ang) * 0.11, p[2] * 0.6];
        b.beam(p, tip, 0.018, i % 4 === 1 ? '#ffe79e' : brass);
      }
    }
  }

  // Radiant Multi-Faceted Saint Reliquary II: The Saint's Left Arm (Gilded Vambrace & Spiraling Wind Hand)
  function saintArm(b) {
    const ivory = '#e9d7b4', ivoryHi = '#f7ebd2', shade = '#bfa57e';
    // 1. Floating stepped sacred bronze & turquoise base ring
    profileLathe(b, 0.01, 0.04, 0.03, [
      [0.00, 0.22, 0.22, brass],
      [0.04, 0.17, 0.17, verdigris[0]],
      [0.09, 0.12, 0.12, brassBright]
    ], 18, [brass, verdigris[0]]);

    // 2. Sculpted anatomical forearm & openwork gilded-bronze sacred vambrace (rising from wrist y=0.32 to elbow y=1.08)
    const armSpine = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      armSpine.push([0.022 - 0.088 * t, 0.28 + 0.80 * t, 0.045 * (1 - t)]);
    }
    sweptTube(b, armSpine, 0.068, 0.112, [ivory, ivoryHi, shade], 16);
    // Ornate gilded bronze vambrace cuff & inlaid turquoise diamond plates wrapping mid-forearm
    profileLathe(b, -0.025, 0.46, 0.02, [
      [0.00, 0.090, 0.086, brassBright],
      [0.05, 0.098, 0.094, verdigris[0]],
      [0.18, 0.112, 0.106, brass],
      [0.32, 0.124, 0.118, verdigris[1]],
      [0.38, 0.132, 0.125, brassBright],
      [0.42, 0.116, 0.112, brass]
    ], 20, [brass, verdigris[0]], 0, 0.06, 8, -0.06, -0.11);
    // Crowned shoulder/elbow reliquary finial cap at top (y = 1.08)
    oval(b, [-0.066, 1.09, 0], [0.132, 0.135, 0.118], [ivoryHi, ivory], 12, 20);
    sweptRing(b, -0.066, 1.09, 0, 0.152, 0.022, 0.018, 24, 0, Math.PI * 0.5, 0.12, brassBright, brass, verdigris[1]);

    // 3. Expressive sculpted palm & 5 multi-jointed blessing fingers (gracefully poised at y = 0.06..0.32)
    oval(b, [0.018, 0.245, 0.048], [0.114, 0.108, 0.064], [ivoryHi, ivory, shade], 12, 20);
    sweptRing(b, 0.020, 0.295, 0.045, 0.088, 0.018, 0.016, 20, 0, Math.PI * 0.48, 0, brassBright, verdigris[1], brass);
    const fingerSpecs = [
      // [xBase, yBase, zBase, spreadX, curlZ, len, rad]
      [-0.076, 0.195, 0.052, -0.028, 0.026, 0.155, 0.021], // pinky
      [-0.030, 0.182, 0.058, -0.012, 0.034, 0.188, 0.024], // ring
      [ 0.018, 0.178, 0.060,  0.004, 0.036, 0.202, 0.025], // middle
      [ 0.064, 0.188, 0.056,  0.020, 0.028, 0.182, 0.024], // index
    ];
    for (const [fx, fy, fz, sx, cz, len, rad] of fingerSpecs) {
      const j0 = [fx, fy, fz];
      const j1 = [fx + sx * 0.45, fy - len * 0.42, fz + cz * 0.65];
      const j2 = [fx + sx * 0.82, fy - len * 0.76, fz + cz * 0.85];
      const j3 = [fx + sx, fy - len, fz + cz * 0.45];
      sweptTube(b, [j0, j1, j2, j3], rad, rad * 0.62, [ivoryHi, ivory, shade, brassBright], 10);
      oval(b, j1, [rad * 0.95, rad * 0.85, rad * 0.95], brass, 6, 10);
    }
    // Opposable sculpted thumb
    const thPts = [[0.098, 0.275, 0.052], [0.145, 0.232, 0.082], [0.175, 0.182, 0.096], [0.186, 0.142, 0.086]];
    sweptTube(b, thPts, 0.030, 0.018, [ivoryHi, ivory, brassBright], 10);

    // 4. Twin double-helix spiraling golden & jade wind ribbons + floating wind-feather crystals
    for (let strand = 0; strand < 2; strand++) {
      const helix = [];
      const steps = 60;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, a = t * tau * 2.35 + strand * Math.PI;
        const r = 0.148 + 0.028 * Math.sin(t * Math.PI);
        helix.push([0.035 - 0.075 * t + r * Math.cos(a), 0.22 + t * 0.84, 0.02 + r * 0.86 * Math.sin(a)]);
      }
      sweptTube(b, helix, 0.015, 0.010, strand === 0 ? ['#ffe38e', '#d69d45'] : ['#80f2e4', '#439e96'], 6);
      for (let k = 8; k <= 52; k += 11) {
        const p = helix[k];
        crystalSpire(b, p[0], p[1] - 0.03, p[2], 0.026, 0.085, 5, k * 0.7, 0.35, 0,
          strand === 0 ? ['#fff2ba', '#e0a64c'] : ['#b0fff4', '#4eb8ae']);
      }
    }
    // 5. Sacred Astrolabe Wind-Halo & Lotus Petal Ring framing the Saint's Left Arm!
    sweptRing(b, -0.01, 0.62, 0.01, 0.44, 0.026, 0.020, 40, 0.18, 0.12, 0,
      i => i % 2 ? brassBright : brass, verdigris[1], '#ffe9a4', -Infinity, 2, 0.055, '#8cf7ea');
    sweptRing(b, -0.01, 0.62, 0.01, 0.35, 0.018, 0.015, 32, -0.45, 0.36, 0,
      verdigris[1], verdigris[0], brassBright);
    for (let k = 0; k < 10; k++) {
      const a = k * tau / 10;
      crystalSpire(b, 0.01 + Math.cos(a) * 0.20, 0.05, 0.03 + Math.sin(a) * 0.20, 0.038, 0.15, 6,
        a, 0.48, 0, ['#ffe9a4', brass, verdigris[1]]);
    }
  }

  // Radiant Multi-Faceted Saint Reliquary III: The Saint's Heart (Crystalline Ruby Core & Gilded Filigree Rib-Cradle)
  function saintHeart(b) {
    // 1. Blooming golden lotus pedestal & sacred sun-halo framing the heart
    profileLathe(b, 0, 0.06, 0, [
      [0.00, 0.18, 0.18, brass],
      [0.04, 0.23, 0.23, brassBright],
      [0.09, 0.10, 0.10, '#8c3542']
    ], 18, [brass, brassBright]);
    for (let k = 0; k < 12; k++) {
      const a = k * tau / 12;
      crystalSpire(b, Math.cos(a) * 0.18, 0.08, Math.sin(a) * 0.18, 0.036, 0.14, 5, a, 0.55, 0,
        ['#ffe08c', '#d3974b', '#c94c57']);
    }
    sweptRing(b, 0, 0.56, -0.02, 0.44, 0.024, 0.018, 36, 0, 0.12, 0,
      i => i % 2 ? '#ffe394' : brass, '#c94c57', '#fff2be', -Infinity, 3, 0.05, '#ffe394');

    // 2. High-density sculpted ruby-cinnabar heart core + glowing inner myocardial crystal facets
    const heartProfile = [
      [0.12, 0.035, 0.035],
      [0.20, 0.115, 0.102],
      [0.32, 0.205, 0.172],
      [0.46, 0.278, 0.218],
      [0.60, 0.312, 0.236],
      [0.72, 0.295, 0.222],
      [0.81, 0.235, 0.175],
      [0.86, 0.125, 0.095]
    ];
    profileLathe(b, 0, 0, 0, heartProfile, 28,
      ['#8f2d39', '#a83946', '#c24954', '#d95f66', '#b53f4b', '#e67577'], 0.12, 0.055, 7, 0.06, -0.08);
    // Upper left & right sculpted atrial auricle lobes
    oval(b, [-0.155, 0.74, 0.02], [0.165, 0.135, 0.158], ['#c94e58', '#df686e', '#a83b47'], 12, 20);
    oval(b, [0.135, 0.72, -0.01], [0.145, 0.125, 0.142], ['#b84350', '#cf5961', '#96323e'], 12, 20);

    // 3. Three crowned aortic & pulmonary vessels sculpted as gilded-coral trumpets
    const vessels = [
      [[-0.04, 0.76, 0.00], [-0.11, 0.90, 0.01], [-0.07, 1.01, 0.02], [0.03, 1.06, 0.03], 0.095, 0.072],
      [[ 0.11, 0.75, 0.01], [ 0.18, 0.86, -0.01], [ 0.24, 0.95, -0.02], [0.27, 0.99, -0.02], 0.076, 0.058],
      [[-0.14, 0.75, -0.04], [-0.22, 0.85, -0.06], [-0.27, 0.93, -0.07], [-0.29, 0.96, -0.07], 0.064, 0.048]
    ];
    for (const [p0, p1, p2, p3, rA, rB] of vessels) {
      sweptTube(b, [p0, p1, p2, p3], rA, rB, ['#b5434e', '#cf5c63', '#e08b79', brassBright], 14);
      sweptRing(b, p3[0], p3[1], p3[2], rB * 1.08, 0.018, 0.015, 16, 0, Math.PI * 0.42, 0, brassBright, brass, '#ffeaa6');
    }

    // 4. Intricate 10-rib gilded-bronze filigree coronary cage & radiant ruby crystal clusters
    for (let k = 0; k < 10; k++) {
      const a0 = k * tau / 10;
      const ribPts = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        const a = a0 + t * 0.55;
        const y = 0.15 + t * 0.66;
        const env = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92);
        const rx = (0.05 + 0.275 * env) * 1.04, rz = (0.05 + 0.215 * env) * 1.05;
        ribPts.push([Math.cos(a) * rx, y, Math.sin(a) * rz]);
      }
      sweptTube(b, ribPts, 0.012, 0.017, k % 2 ? ['#ffe494', brass] : [brassBright, '#d49546'], 6);
    }
    for (let k = 0; k < 6; k++) {
      const a = k * tau / 6 + 0.25;
      crystalSpire(b, Math.cos(a) * 0.24, 0.48 + (k % 2) * 0.12, Math.sin(a) * 0.19, 0.042, 0.14, 6,
        a, 0.85, 0, ['#ff9ea4', '#ff5969', '#ffe39c']);
    }
  }

  function relic(b, index) {
    [saintEye, saintArm, saintHeart][index](b);
  }

  // Sculpted Journey-inspired (风之旅人) Desert- & Snow-Pilgrim Traveler + Richly Sculpted Snow Fox Hat! Local -Z is forward.
  function garment(b, rings, colors, facets = 24) {
    const point = ([y, width, depth, cz], i) => {
      const a = (i + 0.5) * tau / facets;
      return [width * Math.cos(a), y, cz + depth * Math.sin(a)];
    };
    for (let j = 1; j < rings.length; j++) for (let i = 0; i < facets; i++) {
      const lo = rings[j - 1], hi = rings[j], next = (i + 1) % facets;
      b.quad(point(lo, i), point(hi, i), point(hi, next), point(lo, next), colors[(j - 1) % colors.length]);
      if (j === 1) b.tri([0, lo[0], lo[3]], point(lo, i), point(lo, next), colors[0]);
      if (j === rings.length - 1) b.tri([0, hi[0], hi[3]], point(hi, next), point(hi, i), colors[(j - 1) % colors.length]);
    }
  }

  // Journey Pilgrim Palette: Sun-warmed Cinnabar-Crimson Cloak, Champagne-Gold Embroidery, Twilight-Indigo Lining
  const cloakRed = ['#c83d2b', '#d94d38', '#b53223', '#df5a42', '#a1291d', '#cf4431'];
  const cloakLining = '#202436';
  const tunicSlate = ['#262c40', '#2f364f', '#38405c', '#212638'];
  const gold = '#ffd678';
  const goldDeep = '#d99e3e';
  const goldPale = '#fff1be';
  const ivoryTrim = '#f7efe0';

  // Helper to embroider a raised 3D diamond/chevron rune onto a Parametric Cloak surface fn(theta, v, lift)
  function cloakDiamondRune(b, surfFn, thC, vC, dTh, dV, colOuter, colInner) {
    const top = surfFn(thC, vC - dV, 0.008), bot = surfFn(thC, vC + dV, 0.008);
    const left = surfFn(thC - dTh, vC, 0.008), right = surfFn(thC + dTh, vC, 0.008);
    const peak = surfFn(thC, vC, 0.016);
    b.tri(peak, top, right, colOuter);
    b.tri(peak, right, bot, colOuter);
    b.tri(peak, bot, left, colOuter);
    b.tri(peak, left, top, colOuter);
    if (colInner) {
      const it = surfFn(thC, vC - dV * 0.48, 0.017), ib = surfFn(thC, vC + dV * 0.48, 0.017);
      const il = surfFn(thC - dTh * 0.48, vC, 0.017), ir = surfFn(thC + dTh * 0.48, vC, 0.017);
      const ip = surfFn(thC, vC, 0.022);
      b.tri(ip, it, ir, colInner); b.tri(ip, ir, ib, colInner);
      b.tri(ip, ib, il, colInner); b.tri(ip, il, it, colInner);
    }
  }

  const traveler = {
    coat(b) {
      // 1. Inner Draped Twilight-Indigo Pilgrim Under-Tunic, Gilded Waist Sash & Front Tabard (y = 0.62..1.45)
      const innerTunic = [
        [0.64, 0.225, 0.165, 0.00],
        [0.76, 0.236, 0.174, 0.00],
        [0.88, 0.228, 0.168, 0.00],
        [0.98, 0.222, 0.164, 0.00],
        [1.14, 0.244, 0.175, 0.00],
        [1.30, 0.272, 0.186, 0.00],
        [1.43, 0.195, 0.148, 0.00]
      ];
      garment(b, innerTunic, tunicSlate, 24);
      // Gilded braided waist sash & front hanging pilgrim tabard visible through the arched front cloak opening
      garment(b, [
        [0.875, 0.238, 0.176, 0], [0.915, 0.244, 0.180, 0], [0.955, 0.236, 0.175, 0]
      ], [goldDeep, gold], 24);
      // Front embroidered tabard panel (hangs cleanly between the thighs at z = -0.17..-0.19, x in [-0.11, 0.11])
      const tabRows = 8, tabCols = 6;
      const tabPt = (u, v, zOff = 0) => {
        const lx = (u - 0.5) * (0.21 - 0.04 * v);
        const ly = 0.90 - v * 0.34 - (1 - Math.abs(u - 0.5) * 2) * 0.05 * v;
        const lz = -0.176 - 0.016 * Math.sin(v * Math.PI) - zOff;
        return [lx, ly, lz];
      };
      for (let r = 0; r < tabRows; r++) {
        const v0 = r / tabRows, v1 = (r + 1) / tabRows;
        for (let c = 0; c < tabCols; c++) {
          const u0 = c / tabCols, u1 = (c + 1) / tabCols;
          const isEdge = r === tabRows - 1 || c === 0 || c === tabCols - 1;
          const col = isEdge ? gold : ((r + c) % 2 ? '#b83526' : '#c94130');
          b.quad(tabPt(u0, v0), tabPt(u1, v0), tabPt(u1, v1), tabPt(u0, v1), col);
          b.quad(tabPt(u0, v1, -0.008), tabPt(u1, v1, -0.008), tabPt(u1, v0, -0.008), tabPt(u0, v0, -0.008), cloakLining);
        }
      }
      // Hip expedition astrolabe charm & gilded scroll case on right hip
      profileLathe(b, 0.235, 0.86, -0.02, [
        [0.00, 0.036], [0.02, 0.044], [0.16, 0.044], [0.18, 0.034]
      ], 12, [goldDeep, '#6b422b', gold], 0.2, 0, 8, 0.35, -0.18);

      // 2. Sculpted Multi-Segment Flowing Journey Cloak with 14 Harmonic Skirt Pleats & Embroidered Golden Runes!
      // Parametric cloak surface: theta = 0 is BACK (+Z), theta = PI is FRONT (-Z).
      // Front arches gracefully up to y = 0.80 so striding legs never clip; back flows down to y = 0.37 flared train!
      const cSectors = 56, cRings = 16;
      const cloakPoint = (theta, v, lift = 0) => {
        // v = 0 at neck/shoulder yoke (y = 1.46), v = 1 at undulating pleated hem
        const frontness = 0.5 - 0.5 * Math.cos(theta); // 0 at back (+Z), 1 at front (-Z)
        const backness = 1 - frontness;
        const yTop = 1.455 - 0.025 * frontness;
        // Arched front cutout peaking at front center (theta = PI) to reveal inner tunic & sash!
        const frontArch = Math.pow(frontness, 2.4) * 0.41;
        const hemWave = 0.018 * Math.cos(theta * 12) * Math.pow(v, 1.5);
        const yHem = 0.375 + frontArch + hemWave;
        const y = yTop + (yHem - yTop) * Math.pow(v, 0.94);

        // Bell/A-line flare profile + 12 deep vertical cloth pleats growing smoothly toward the hem
        const shoulderFlare = Math.sin(Math.min(1, v * 2.8) * Math.PI * 0.5);
        const skirtFlare = Math.pow(v, 1.28);
        const pleat = (0.026 * Math.cos(theta * 12) + 0.009 * Math.sin(theta * 24)) * Math.pow(v, 1.35);
        const rx = 0.145 + 0.168 * shoulderFlare + 0.125 * skirtFlare + pleat + lift;
        const rzBase = 0.132 + 0.115 * shoulderFlare + (0.175 * backness + 0.065 * frontness) * skirtFlare + pleat + lift;
        const zCenter = 0.015 * v + 0.068 * Math.pow(v, 1.6) * backness;
        return [Math.sin(theta) * rx, y, zCenter + Math.cos(theta) * rzBase];
      };

      for (let j = 0; j < cRings; j++) {
        const v0 = j / cRings, v1 = (j + 1) / cRings;
        const isGoldUpper = j === cRings - 3;
        const isGoldHem = j === cRings - 1;
        const isDarkGap = j === cRings - 2;
        for (let i = 0; i < cSectors; i++) {
          const th0 = i * tau / cSectors, th1 = (i + 1) * tau / cSectors;
          // Leave a clean narrow V-slit at dead-front bottom (v > 0.45, theta within 14 deg of PI)
          const thMid = (th0 + th1) * 0.5;
          const frontDist = Math.abs(thMid - Math.PI);
          if (v1 > 0.38 && frontDist < 0.16 + (v1 - 0.38) * 0.28) continue;

          const p00 = cloakPoint(th0, v0, 0), p10 = cloakPoint(th1, v0, 0);
          const p11 = cloakPoint(th1, v1, 0), p01 = cloakPoint(th0, v1, 0);
          const q00 = cloakPoint(th0, v0, -0.010), q10 = cloakPoint(th1, v0, -0.010);
          const q11 = cloakPoint(th1, v1, -0.010), q01 = cloakPoint(th0, v1, -0.010);

          const pleatShade = Math.cos(thMid * 12) > 0 ? 0 : 2;
          let outerCol = cloakRed[(j + pleatShade) % cloakRed.length];
          if (isGoldHem) outerCol = (i % 2 === 0) ? gold : goldPale;
          else if (isGoldUpper) outerCol = (i % 3 === 0) ? goldPale : goldDeep;
          else if (isDarkGap) outerCol = (i % 2 === 0) ? '#8f2218' : gold;

          // Outer sculpted cloak face + deep twilight-indigo inner lining
          b.quad(p00, p01, p11, p10, outerCol);
          b.quad(q00, q10, q11, q01, isGoldHem ? goldDeep : cloakLining);
          // Close the thick beveled golden hem edge at bottom ring
          if (j === cRings - 1) {
            b.quad(p01, q01, q11, p11, gold);
          }
        }
      }

      // 3. Raised 3D Golden Geometric Journey Runes & Greek-Key Meander Border around the Cloak Skirt & Sacred Back Spine!
      for (let k = 0; k < 24; k++) {
        const th = k * tau / 24;
        if (Math.abs(th - Math.PI) < 0.44) continue;
        cloakDiamondRune(b, cloakPoint, th, 0.75, 0.068, 0.052, gold, k % 2 === 0 ? goldPale : ivoryTrim);
        cloakDiamondRune(b, cloakPoint, th + tau / 48, 0.875, 0.048, 0.032, goldPale, goldDeep);
      }
      // Continuous 3D golden geometric meander key-pattern stitched above the hem!
      for (let k = 0; k < 44; k++) {
        const th0 = k * tau / 44, th1 = (k + 0.72) * tau / 44;
        if (Math.abs(th0 - Math.PI) < 0.40) continue;
        const vMeander = (k % 2 === 0) ? 0.825 : 0.915;
        b.beam(cloakPoint(th0, vMeander, 0.008), cloakPoint(th1, vMeander, 0.008), 0.014, gold);
        b.beam(cloakPoint(th1, 0.825, 0.008), cloakPoint(th1, 0.915, 0.008), 0.013, goldPale);
      }
      // Iconic vertical Journey golden spine totem down the center-back (theta = 0)
      for (const [vc, sz, innerC] of [[0.36, 0.068, goldPale], [0.51, 0.082, '#9ef7ea'], [0.66, 0.066, goldPale]]) {
        cloakDiamondRune(b, cloakPoint, 0, vc, sz * 1.25, sz * 0.85, gold, innerC);
      }
      for (const sideS of [-0.22, 0.22]) {
        for (const vc of [0.44, 0.59]) cloakDiamondRune(b, cloakPoint, sideS, vc, 0.052, 0.042, gold, goldPale);
      }
      for (let s = 0; s < 10; s++) {
        const v0 = 0.28 + s * 0.052, v1 = v0 + 0.032;
        b.beam(cloakPoint(0, v0, 0.009), cloakPoint(0, v1, 0.009), 0.016, goldPale);
      }

      // 4. Layered Scalloped Journey Shoulder Mantle / Poncho Capelet (y = 1.10..1.49)
      const mSectors = 44, mRings = 8;
      const mantlePt = (theta, v, lift = 0) => {
        // Pointed poncho drape: dips lower at back (+Z, theta=0), front (-Z, theta=PI), and over both shoulders!
        const fourPoint = 0.055 * Math.cos(theta * 2) + 0.035 * Math.cos(theta);
        const yTop = 1.475, yBot = 1.135 - fourPoint;
        const y = yTop + (yBot - yTop) * v;
        const flare = Math.sin(v * Math.PI * 0.56);
        const ripple = 0.012 * Math.cos(theta * 10) * v;
        const rx = 0.138 + 0.232 * flare + ripple + lift;
        const rz = 0.128 + 0.175 * flare + ripple + lift;
        return [Math.sin(theta) * rx, y, 0.008 * v + Math.cos(theta) * rz];
      };
      for (let j = 0; j < mRings; j++) {
        const v0 = j / mRings, v1 = (j + 1) / mRings;
        const isTrim = j >= mRings - 2;
        for (let i = 0; i < mSectors; i++) {
          const th0 = i * tau / mSectors, th1 = (i + 1) * tau / mSectors;
          const p00 = mantlePt(th0, v0, 0), p10 = mantlePt(th1, v0, 0);
          const p11 = mantlePt(th1, v1, 0), p01 = mantlePt(th0, v1, 0);
          const col = j === mRings - 1 ? (i % 2 ? gold : goldPale)
            : j === mRings - 2 ? '#912218'
            : cloakRed[(j + (i % 2)) % 4];
          b.quad(p00, p01, p11, p10, col);
          if (isTrim) {
            const q00 = mantlePt(th0, v0, -0.008), q10 = mantlePt(th1, v0, -0.008);
            const q11 = mantlePt(th1, v1, -0.008), q01 = mantlePt(th0, v1, -0.008);
            b.quad(q00, q10, q11, q01, cloakLining);
          }
        }
      }
      // Raised golden shoulder runes & throat clasp brooch
      for (const th of [0, Math.PI * 0.5, Math.PI * 1.5, Math.PI]) {
        cloakDiamondRune(b, mantlePt, th, 0.62, 0.11, 0.13, gold, goldPale);
      }
      chamferBox(b, 0, 1.38, -0.175, 0.078, 0.078, 0.036, gold, goldPale, 0, 0.015, 0, Math.PI * 0.25);

      // 5. High Draped Cowl Collar, Luminous Obsidian-Indigo Pilgrim Mask Face & Pointed Journey Hood (y = 1.46..2.04)
      garment(b, [
        [1.44, 0.165, 0.155, 0.00],
        [1.50, 0.182, 0.170, -0.005],
        [1.56, 0.175, 0.165, -0.008],
        [1.60, 0.155, 0.150, -0.005]
      ], ['#9e271c', gold, '#b83325'], 28);

      // Serene curved obsidian-indigo Journey face mask inside the hood shadow (y = 1.54..1.84, front at z ≈ -0.19)
      garment(b, [
        [1.52, 0.095, 0.105, -0.015],
        [1.58, 0.142, 0.152, -0.024],
        [1.66, 0.166, 0.178, -0.028],
        [1.75, 0.168, 0.176, -0.022],
        [1.83, 0.145, 0.155, -0.010]
      ], ['#161929', '#1d2236', '#232940', '#191d2e'], 24);
      // Gilded forehead circlet arc & central star-drop gem on the mask brow
      for (let i = -6; i < 6; i++) {
        const a0 = i * 0.16, a1 = (i + 1) * 0.16;
        const p0 = [Math.sin(a0) * 0.166, 1.745 - Math.abs(i) * 0.003, -0.022 - Math.cos(a0) * 0.178];
        const p1 = [Math.sin(a1) * 0.166, 1.745 - Math.abs(i + 1) * 0.003, -0.022 - Math.cos(a1) * 0.178];
        b.beam(p0, p1, 0.016, gold);
      }
      chamferBox(b, 0, 1.718, -0.202, 0.036, 0.052, 0.018, goldPale, gold, 0, 0.006);
      // Twin luminous warm-ivory & starlight-cyan crescent pilgrim eyes!
      for (const side of [-1, 1]) {
        const eyePts = [];
        for (let k = 0; k <= 8; k++) {
          const t = k / 8, x = side * (0.034 + t * 0.078);
          const y = 1.672 + Math.sin(t * Math.PI) * 0.020 + t * 0.010;
          const z = -0.194 + t * 0.024;
          eyePts.push([x, y, z]);
        }
        sweptTube(b, eyePts, 0.013, 0.009, [goldPale, '#ffffff'], 8);
        oval(b, [side * 0.068, 1.686, -0.196], [0.022, 0.015, 0.010], '#fffbe6', 6, 12);
      }

      // Sculpted Pointed Journey Cowl Hood (36 sectors x 14 rings, open at front face window, crowned at y = 2.02 for foxHat!)
      const hSectors = 36, hRings = 14;
      const hoodPt = (theta, v, lift = 0) => {
        // v = 0 at collar base (y = 1.52), v = 1 at soft swept-back hood peak (y = 2.025, z = +0.035)
        const frontness = 0.5 - 0.5 * Math.cos(theta);
        const y = 1.515 + 0.510 * Math.pow(v, 0.88) - 0.028 * frontness * (1 - v);
        const dome = Math.sin(Math.min(1, v * 1.06) * Math.PI * 0.78);
        const taper = 1 - Math.pow(v, 1.75) * 0.86;
        const fold = 0.010 * Math.cos(theta * 6) * (1 - v);
        const rx = (0.175 + 0.068 * dome) * taper + fold + lift;
        const rz = (0.175 + 0.076 * dome) * taper + fold + lift;
        const cz = -0.012 + 0.048 * Math.pow(v, 1.5);
        return [Math.sin(theta) * rx, y, cz + Math.cos(theta) * rz];
      };
      for (let j = 0; j < hRings; j++) {
        const v0 = j / hRings, v1 = (j + 1) / hRings;
        for (let i = 0; i < hSectors; i++) {
          const th0 = i * tau / hSectors, th1 = (i + 1) * tau / hSectors, thMid = (th0 + th1) * 0.5;
          const frontAng = Math.abs(thMid - Math.PI);
          // Sculpted oval cowl opening framing the luminous face mask (v in [0.06, 0.66], frontAng < 0.78)
          const windowWidth = v1 < 0.68 ? Math.sin(Math.max(0, (v1 - 0.04) / 0.64) * Math.PI) * 0.82 : 0;
          if (frontAng < windowWidth) continue;
          const isRim = frontAng < windowWidth + (tau / hSectors) * 1.35 && v1 < 0.72;

          const p00 = hoodPt(th0, v0, 0), p10 = hoodPt(th1, v0, 0);
          const p11 = hoodPt(th1, v1, 0), p01 = hoodPt(th0, v1, 0);
          const q00 = hoodPt(th0, v0, -0.012), q10 = hoodPt(th1, v0, -0.012);
          const q11 = hoodPt(th1, v1, -0.012), q01 = hoodPt(th0, v1, -0.012);
          const col = isRim ? gold : cloakRed[(j + (i % 2)) % cloakRed.length];
          b.quad(p00, p01, p11, p10, col);
          b.quad(q00, q10, q11, q01, isRim ? goldDeep : cloakLining);
          if (isRim) b.quad(p00, q00, q01, p01, gold);
        }
      }
      // Golden hood-peak finial ornament & trailing back hood seam piping
      profileLathe(b, 0, 2.005, 0.036, [
        [0.00, 0.046, 0.052, goldDeep],
        [0.022, 0.032, 0.036, gold],
        [0.042, 0.012, 0.014, goldPale]
      ], 14, [gold, goldPale]);
      for (let j = 0; j < 10; j++) {
        b.beam(hoodPt(0, j / 10, 0.005), hoodPt(0, (j + 1) / 10, 0.005), 0.016, gold);
      }
    },

    arm(b) {
      // Sculpted 24-facet draped wide pilgrim upper sleeve with harmonic cloth folds & golden geometric band
      const upperRings = [
        [-0.275, 0.106, 0.102, 0.005],
        [-0.245, 0.114, 0.110, 0.006],
        [-0.215, 0.108, 0.105, 0.004],
        [-0.145, 0.118, 0.112, 0.002],
        [-0.075, 0.124, 0.116, 0.000],
        [-0.015, 0.118, 0.110, 0.000],
        [ 0.045, 0.092, 0.088, 0.000]
      ];
      profileLathe(b, 0, 0, 0, upperRings.map(r => [r[0], r[1], r[2]]), 24,
        [gold, goldDeep, cloakRed[0], cloakRed[1], cloakRed[2], cloakRed[3]], 0, 0.045, 8);
      sweptRing(b, 0, -0.252, 0.005, 0.112, 0.012, 0.014, 24, 0, Math.PI * 0.5, 0, goldPale, goldDeep, gold);
    },

    forearm(b) {
      // 1. Pleated twilight-indigo under-sleeve
      profileLathe(b, 0, 0, 0, [
        [-0.235, 0.064, 0.066, gold],
        [-0.195, 0.074, 0.076, tunicSlate[0]],
        [-0.125, 0.082, 0.084, tunicSlate[1]],
        [-0.055, 0.086, 0.088, tunicSlate[2]],
        [ 0.022, 0.078, 0.080, tunicSlate[0]]
      ], 22, tunicSlate, 0, 0.035, 8);

      // 2. Ornate gilded-bronze & leather pilgrim vambrace bracer with turquoise rune gem
      profileLathe(b, 0, 0, 0, [
        [-0.246, 0.070, 0.072, gold],
        [-0.225, 0.077, 0.079, '#6e432c'],
        [-0.175, 0.083, 0.085, '#855338'],
        [-0.125, 0.087, 0.088, '#6e432c'],
        [-0.108, 0.089, 0.090, goldDeep]
      ], 20, ['#6e432c', gold]);
      for (const hy of [-0.235, -0.180, -0.120]) {
        sweptRing(b, 0, hy, 0, 0.084, 0.008, 0.010, 20, 0, Math.PI * 0.5, 0, gold, goldDeep, goldPale);
      }
      chamferBox(b, 0, -0.195, -0.082, 0.034, 0.048, 0.022, '#62ded2', gold, 0, 0.006);

      // 3. Sculpted multi-fingered wrapped pilgrim hand (palm + thumb + 4 articulated fingers)
      oval(b, [0, -0.278, -0.008], [0.048, 0.046, 0.056], [tunicSlate[1], '#3d4563'], 10, 16);
      sweptRing(b, 0, -0.268, -0.008, 0.050, 0.007, 0.009, 16, 0, Math.PI * 0.5, 0, gold, goldDeep, goldPale);
      for (let f = 0; f < 4; f++) {
        const fx = (f - 1.5) * 0.021;
        const len = 0.068 + (f === 1 || f === 2 ? 0.012 : 0);
        sweptTube(b, [
          [fx, -0.305, -0.022],
          [fx * 0.95, -0.305 - len * 0.55, -0.032],
          [fx * 0.88, -0.305 - len, -0.018]
        ], 0.012, 0.008, ['#363e59', '#272d42', gold], 8);
      }
      sweptTube(b, [
        [0.032, -0.272, -0.028],
        [0.046, -0.305, -0.046],
        [0.040, -0.336, -0.038]
      ], 0.014, 0.009, ['#363e59', gold], 8);
    },

    thigh(b) {
      // 24-facet pleated indigo-slate nomad hakama/breeches with golden side seam piping & knee-band embroidery
      profileLathe(b, 0, 0, 0, [
        [-0.43, 0.086, 0.092],
        [-0.36, 0.098, 0.106],
        [-0.28, 0.114, 0.124],
        [-0.18, 0.128, 0.138],
        [-0.08, 0.136, 0.144],
        [ 0.04, 0.132, 0.140]
      ], 24, tunicSlate, 0, 0.045, 8);
      for (const hy of [-0.38, -0.33]) {
        sweptRing(b, 0, hy, 0, 0.098, 0.007, 0.009, 20, 0, Math.PI * 0.5, 0, gold, goldDeep, goldPale);
      }
      for (const s of [-1, 1]) {
        sweptTube(b, [
          [s * 0.132, -0.04, 0], [s * 0.124, -0.20, 0], [s * 0.092, -0.40, 0]
        ], 0.010, 0.008, [gold, goldDeep], 8);
      }
    },

    shin(b) {
      // Sculpted cross-wrapped expedition leg puttees + embossed golden knee rondel
      profileLathe(b, 0, 0, 0, [
        [-0.40, 0.074, 0.082],
        [-0.31, 0.082, 0.092],
        [-0.20, 0.090, 0.102],
        [-0.10, 0.096, 0.108],
        [-0.02, 0.092, 0.102],
        [ 0.03, 0.084, 0.092]
      ], 22, ['#4a3936', '#5e4740', '#3d2f2e', '#6b5146'], 0, 0.025, 6);
      // 5 Criss-crossing spiral cloth wrap bands around the shin
      for (let k = 0; k < 5; k++) {
        const yc = -0.35 + k * 0.068;
        sweptRing(b, 0, yc, 0.004, 0.086 + k * 0.003, 0.008, 0.011, 20, 0, Math.PI * 0.5 + (k % 2 ? 0.22 : -0.22), 0,
          k === 4 ? gold : '#b89f82', '#8c755c', goldDeep);
      }
      // Embossed bronze knee-guard shield on front (-Z)
      oval(b, [0, -0.035, -0.096], [0.056, 0.068, 0.028], [gold, goldDeep], 8, 14);
      chamferBox(b, 0, -0.062, -0.112, 0.038, 0.052, 0.018, goldPale, gold, 0, 0.006);
    },

    boot(b) {
      // CRITICAL: Sole bottom preserved at exact y = -0.115 for IK footing contact!
      // 1. Sculpted chamfered expedition outsole, heel block & lugged cleats
      chamferBox(b, 0, -0.115, -0.058, 0.174, 0.030, 0.296, '#262330', '#383446', 0, 0.012);
      chamferBox(b, 0, -0.115, 0.048, 0.164, 0.038, 0.092, '#1d1a26', '#2e2a3b', 0, 0.010);
      for (let k = 0; k < 4; k++) {
        chamferBox(b, 0, -0.115, -0.16 + k * 0.042, 0.152, 0.012, 0.022, '#1c1924', '#302c3d', 0, 0.004);
      }
      // Golden welt trim tracing the boot perimeter
      profileLathe(b, 0, -0.088, -0.058, [
        [0.000, 0.090, 0.150, goldDeep],
        [0.012, 0.092, 0.152, gold]
      ], 22, [goldDeep, gold]);

      // 2. Contoured leather vamp, upturned nomad brass-reinforced toe cap & folded ankle gaiter cuff
      const vampRings = [
        [-0.084, 0.088, 0.146, -0.058],
        [-0.052, 0.091, 0.150, -0.062],
        [-0.018, 0.084, 0.130, -0.046],
        [ 0.018, 0.078, 0.106, -0.024],
        [ 0.058, 0.082, 0.088,  0.000],
        [ 0.082, 0.090, 0.094,  0.002]
      ];
      garment(b, vampRings, ['#703d37', '#874b42', '#9c594d', '#75413a', '#b53527'], 22);
      // Upturned desert-pilgrim golden toe curl & heel spur guard
      oval(b, [0, -0.064, -0.192], [0.062, 0.032, 0.042], [gold, goldDeep], 8, 14);
      sweptTube(b, [[0, -0.068, -0.206], [0, -0.045, -0.222], [0, -0.024, -0.214]], 0.020, 0.009, [gold, goldPale], 8);
      // Folded crimson-and-gold boot cuff + dual buckled instep straps
      sweptRing(b, 0, 0.068, 0.001, 0.088, 0.013, 0.018, 22, 0, Math.PI * 0.5, 0, gold, goldDeep, goldPale);
      for (const [sy, sz, r] of [[-0.022, -0.042, 0.096], [0.024, -0.012, 0.086]]) {
        sweptRing(b, 0, sy, sz, r, 0.009, 0.011, 20, 0, Math.PI * 0.42, 0, '#4f2c27', '#381f1c', gold);
        chamferBox(b, 0.082, sy - 0.008, sz, 0.020, 0.026, 0.026, goldPale, gold, 0, 0.005);
      }
      chamferBox(b, 0, -0.052, 0.096, 0.058, 0.038, 0.026, gold, goldDeep, 0, 0.008);
    },

    scarf(b) {
      // Twin Flowing Journey Rune Sashes!
      // Pivot in game.js is (+0.18, 0.95+torso, +0.092), so offsetting lx around -0.18 centers twin ribbons down the spine!
      // All vertices keep ly <= 0.04 so negative wind/glide tilt makes them billow skyward behind the traveler!
      const ribbons = [
        { xOff: -0.24, len: 0.78, w0: 0.086, w1: 0.124, zCurve: 0.34, wavePh: 0.0, rows: 22, cols: 6 },
        { xOff: -0.09, len: 0.58, w0: 0.068, w1: 0.098, zCurve: 0.27, wavePh: 1.4, rows: 18, cols: 5 }
      ];
      for (const R of ribbons) {
        const pt = (u, v, thickOff = 0) => {
          // u in [0,1] across width, v in [0,1] down ribbon length
          const notch = v > 0.84 ? (1 - Math.abs(u - 0.5) * 2) * ((v - 0.84) / 0.16) * 0.11 : 0;
          const effV = Math.max(0, v - notch);
          const w = R.w0 + (R.w1 - R.w0) * effV;
          const swayX = Math.sin(effV * 4.2 + R.wavePh) * 0.032 * effV;
          const lx = R.xOff + (u - 0.5) * w + swayX;
          const ly = 0.025 - effV * R.len;
          const lz = 0.085 + Math.pow(effV, 1.18) * R.zCurve + Math.sin(effV * 5.6 + R.wavePh) * 0.024 + thickOff;
          return [lx, ly, lz];
        };
        for (let r = 0; r < R.rows; r++) {
          const v0 = r / R.rows, v1 = (r + 1) / R.rows;
          const isRuneBand = (r % 3 === 1) && r < R.rows - 2;
          const isTipGold = r >= R.rows - 2;
          for (let c = 0; c < R.cols; c++) {
            const u0 = c / R.cols, u1 = (c + 1) / R.cols;
            const isBorder = c === 0 || c === R.cols - 1;
            const isCenterGlyph = isRuneBand && c >= 1 && c <= R.cols - 2 && ((r + c) % 2 === 0);
            const col = (isBorder || isTipGold) ? gold
              : isCenterGlyph ? goldPale
              : cloakRed[(r + c) % 3];
            const p00 = pt(u0, v0, 0.004), p10 = pt(u1, v0, 0.004), p11 = pt(u1, v1, 0.004), p01 = pt(u0, v1, 0.004);
            const q00 = pt(u0, v0, -0.004), q10 = pt(u1, v0, -0.004), q11 = pt(u1, v1, -0.004), q01 = pt(u0, v1, -0.004);
            b.quad(p00, p10, p11, p01, col);
            b.quad(q01, q11, q10, q00, col);
            if (c === 0) b.quad(q00, p00, p01, q01, goldDeep);
            if (c === R.cols - 1) b.quad(p10, q10, q11, p11, goldDeep);
          }
        }
      }
      // Golden dorsal waist brooch anchoring both sashes at the lower mantle
      chamferBox(b, -0.165, -0.01, 0.095, 0.22, 0.055, 0.032, gold, goldPale, 0, 0.012);
    },

    // Richly Sculpted Perched Snow Fox Hat (foxHat) with Multi-Tuft Ears, Cheek Ruff, Warm Shearling Trim & Plumed Tail!
    foxHat(b) {
      const y0 = 2.01;
      const fur = '#f6fbff', furPure = '#ffffff', shade = '#cfe4ef', deepShade = '#b3cfde';
      const glow = '#98f7e8', nose = '#1f2d36', innerEar = '#ffadb6', scarfRed = '#c93b2e';

      // 1. Warm braided crimson-and-gold silk wreath + fluffy cream shearling fur trim around the hood crown
      sweptRing(b, 0, y0 - 0.015, 0.02, 0.195, 0.036, 0.028, 28, 0, Math.PI * 0.5, 0,
        i => i % 2 ? scarfRed : gold, goldDeep, ivoryTrim);
      sweptRing(b, 0, y0 + 0.015, 0.02, 0.185, 0.032, 0.024, 24, 0, Math.PI * 0.5, 0,
        i => i % 2 ? ivoryTrim : furPure, shade, fur);
      // Tiny golden festive jingle bells on the side trim
      for (const s of [-1, 1]) {
        oval(b, [s * 0.195, y0 - 0.02, -0.08], [0.026, 0.026, 0.026], [gold, goldPale], 6, 10);
      }

      // 2. Smoothly sculpted curled/perched Snow Fox torso & fluffy 10-tuft chest ruff
      oval(b, [0, y0 + 0.115, 0.045], [0.125, 0.096, 0.175], [fur, furPure, shade], 12, 22);
      oval(b, [0, y0 + 0.135, -0.065], [0.118, 0.092, 0.105], [furPure, fur], 10, 18);
      for (let k = -4; k <= 4; k++) {
        const a = k * 0.24;
        crystalSpire(b, Math.sin(a) * 0.105, y0 + 0.095, -0.08 - Math.cos(a) * 0.085, 0.028, 0.075, 5,
          a, -0.75, Math.sin(a) * 0.35, [furPure, fur, shade]);
      }

      // 3. Expressive sculpted fox head dome, tapered muzzle, glossy nose & 3-layer swept cheek tufts!
      oval(b, [0, y0 + 0.235, -0.115], [0.112, 0.098, 0.108], [furPure, fur, shade], 14, 22);
      // Tapered fox snout & nose button
      profileLathe(b, 0, y0 + 0.212, -0.185, [
        [0.00, 0.062, 0.052, fur],
        [0.045, 0.042, 0.036, furPure],
        [0.082, 0.022, 0.020, shade]
      ], 14, [fur, furPure], 0, 0, 8, -Math.PI * 0.46, 0);
      oval(b, [0, y0 + 0.220, -0.272], [0.020, 0.017, 0.018], nose, 6, 12);

      for (const s of [-1, 1]) {
        // Happy glossy dark eyes + starlight catchlight + soft rosy cheek blush
        oval(b, [s * 0.056, y0 + 0.246, -0.204], [0.018, 0.020, 0.012], nose, 6, 12);
        oval(b, [s * 0.052, y0 + 0.252, -0.214], [0.007, 0.008, 0.005], furPure, 4, 8);
        oval(b, [s * 0.082, y0 + 0.218, -0.186], [0.022, 0.014, 0.010], innerEar, 6, 10);

        // 3 Layered swept cheek fur tufts flaring gracefully from each cheek!
        for (let t = 0; t < 3; t++) {
          crystalSpire(b, s * (0.092 + t * 0.010), y0 + 0.225 - t * 0.018, -0.135 + t * 0.014,
            0.026 - t * 0.003, 0.082 - t * 0.010, 5, t * 0.4, 0.18, -s * (1.15 + t * 0.16), [furPure, fur, shade]);
        }

        // Tall sculpted pointed fox ears: curved snow-white outer shell, warm rose inner hollow & fluffy white ear-tufts!
        const earXf = makeXform(s * 0.068, y0 + 0.305, -0.098, -s * 0.22, -0.12, -s * 0.24);
        const earRings = [
          [0.00, 0.044, 0.028],
          [0.05, 0.040, 0.024],
          [0.11, 0.026, 0.016],
          [0.165, 0.007, 0.006]
        ];
        const ePts = earRings.map(([ly, rx, rz]) => {
          const ring = [];
          for (let i = 0; i < 10; i++) {
            const a = i * tau / 10;
            // Flatten front (-Z) into concave inner ear cup
            const zc = Math.sin(a) < 0 ? Math.sin(a) * rz * 0.45 : Math.sin(a) * rz;
            ring.push(earXf(Math.cos(a) * rx, ly, zc));
          }
          return ring;
        });
        for (let k = 0; k < ePts.length - 1; k++) {
          for (let i = 0; i < 10; i++) {
            const j = (i + 1) % 10;
            const isFront = i >= 6 && i <= 8;
            const col = isFront ? innerEar : (k === ePts.length - 2 ? deepShade : fur);
            b.quad(ePts[k][i], ePts[k + 1][i], ePts[k + 1][j], ePts[k][j], col);
          }
        }
        const eApex = earXf(0, 0.182, -0.004);
        for (let i = 0; i < 10; i++) b.tri(eApex, ePts[ePts.length - 1][(i + 1) % 10], ePts[ePts.length - 1][i], deepShade);
        // Fluffy inner-ear white fur tuft wisp
        crystalSpire(b, s * 0.064, y0 + 0.325, -0.112, 0.016, 0.055, 5, 0, -0.45, -s * 0.35, [furPure, ivoryTrim]);

        // Four dainty 3-toed sculpted paws resting over the golden crown band
        for (const [pz, py] of [[-0.105, y0 + 0.042], [0.115, y0 + 0.045]]) {
          oval(b, [s * 0.088, py, pz], [0.034, 0.024, 0.044], [fur, shade], 6, 12);
          for (let toe = -1; toe <= 1; toe++) {
            oval(b, [s * 0.088 + toe * 0.013, py - 0.006, pz - 0.038], [0.009, 0.009, 0.014], furPure, 5, 8);
          }
        }
      }

      // 4. Luxurious 16-segment sculpted plumed Snow Fox tail curling playfully behind the hood with bioluminescent tip!
      const tailSpine = [], tailRadii = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const ang = t * 1.65;
        tailSpine.push([
          Math.sin(ang) * 0.145,
          y0 + 0.095 + Math.sin(t * Math.PI * 0.82) * 0.195,
          0.165 + t * 0.285 - Math.cos(ang) * 0.03
        ]);
        tailRadii.push(0.032 + Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.066);
      }
      // Build custom variable-radius 14-sided loft along tailSpine
      const tRings = tailSpine.map((p, idx) => {
        const p0 = tailSpine[Math.max(0, idx - 1)], p1 = tailSpine[Math.min(16, idx + 1)];
        const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2], dl = Math.hypot(dx, dy, dz) || 1;
        const tg = [dx / dl, dy / dl, dz / dl];
        let ux = tg[1] * 0 - tg[2] * 1, uy = tg[2] * 0 - tg[0] * 0, uz = tg[0] * 1 - tg[1] * 0;
        const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
        const vx = uy * tg[2] - uz * tg[1], vy = uz * tg[0] - ux * tg[2], vz = ux * tg[1] - uy * tg[0];
        const r = tailRadii[idx];
        return Array.from({ length: 14 }, (_, s) => {
          const a = s * tau / 14, fl = 1 + 0.10 * Math.cos(a * 5);
          const ca = Math.cos(a) * r * fl, sa = Math.sin(a) * r * fl;
          return [p[0] + ux * ca + vx * sa, p[1] + uy * ca + vy * sa, p[2] + uz * ca + vz * sa];
        });
      });
      for (let i = 0; i < 16; i++) {
        const t = i / 16;
        const cA = t > 0.78 ? furPure : t > 0.52 ? glow : fur;
        const cB = t > 0.78 ? glow : t > 0.52 ? '#bffbf2' : shade;
        for (let s = 0; s < 14; s++) {
          const j = (s + 1) % 14;
          b.quad(tRings[i][s], tRings[i + 1][s], tRings[i + 1][j], tRings[i][j], s % 2 ? cA : cB);
        }
      }
      const tipEnd = [tailSpine[16][0] + 0.02, tailSpine[16][1] - 0.02, tailSpine[16][2] + 0.045];
      for (let s = 0; s < 14; s++) {
        b.tri(tailSpine[0], tRings[0][(s + 1) % 14], tRings[0][s], shade);
        b.tri(tipEnd, tRings[16][s], tRings[16][(s + 1) % 14], furPure);
      }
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

