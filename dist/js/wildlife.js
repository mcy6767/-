// Living ambient desert/alpine wildlife with natural habits and organic reactions to the player.
(() => {
  'use strict';

  const tau = Math.PI * 2;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const modAng = a => Math.atan2(Math.sin(a), Math.cos(a));

  // Smooth anatomical elliptical loft along a 3D spine: stations = [[x, y, z, rx, ry, fluteAmp?], ...]
  function spineLoft(b, stations, sides, colorFn, capStart = true, capEnd = true, fluteFreq = 6) {
    const n = stations.length;
    if (n < 2) return;
    const rings = [];
    for (let i = 0; i < n; i++) {
      const p0 = stations[Math.max(0, i - 1)], p1 = stations[Math.min(n - 1, i + 1)];
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
      const dl = Math.hypot(dx, dy, dz) || 1;
      const tx = dx / dl, ty = dy / dl, tz = dz / dl;
      const ref = Math.abs(ty) > 0.93 ? [0, 0, 1] : [0, 1, 0];
      let rxVec = ty * ref[2] - tz * ref[1];
      let ryVec = tz * ref[0] - tx * ref[2];
      let rzVec = tx * ref[1] - ty * ref[0];
      const rl = Math.hypot(rxVec, ryVec, rzVec) || 1;
      rxVec /= rl; ryVec /= rl; rzVec /= rl;
      const ux = ryVec * tz - rzVec * ty;
      const uy = rzVec * tx - rxVec * tz;
      const uz = rxVec * ty - ryVec * tx;
      const [cx, cy, cz, radX, radY, flAmp = 0] = stations[i];
      const ring = [];
      for (let s = 0; s < sides; s++) {
        const a = (s + 0.5) * tau / sides;
        const fl = flAmp ? (1 + flAmp * Math.cos(a * fluteFreq)) : 1;
        const ca = Math.cos(a) * radX * fl, sa = Math.sin(a) * radY * fl;
        ring.push([cx + rxVec * ca + ux * sa, cy + ryVec * ca + uy * sa, cz + rzVec * ca + uz * sa]);
      }
      rings.push(ring);
    }
    for (let i = 0; i < n - 1; i++) {
      for (let s = 0; s < sides; s++) {
        const j = (s + 1) % sides;
        const col = typeof colorFn === 'function' ? colorFn(i, s, n, sides) : colorFn[i % colorFn.length];
        b.quad(rings[i][s], rings[i + 1][s], rings[i + 1][j], rings[i][j], col);
      }
    }
    if (capStart) {
      const c0 = stations[0].slice(0, 3);
      const col0 = typeof colorFn === 'function' ? colorFn(0, 0, n, sides) : colorFn[0];
      for (let s = 0; s < sides; s++) b.tri(c0, rings[0][s], rings[0][(s + 1) % sides], col0);
    }
    if (capEnd) {
      const c1 = stations[n - 1].slice(0, 3);
      const col1 = typeof colorFn === 'function' ? colorFn(n - 2, 0, n, sides) : colorFn[(n - 1) % colorFn.length];
      for (let s = 0; s < sides; s++) b.tri(c1, rings[n - 1][(s + 1) % sides], rings[n - 1][s], col1);
    }
  }

  // Faceted ellipsoid helper for eyes, nose pad, and joints.
  function oval(b, center, radii, cols, rows = 6, segs = 10) {
    const [cx, cy, cz] = center, [rx, ry, rz] = radii;
    const at = (lat, lon) => [
      cx + rx * Math.cos(lat) * Math.cos(lon),
      cy + ry * Math.sin(lat),
      cz + rz * Math.cos(lat) * Math.sin(lon)
    ];
    for (let r = 0; r < rows; r++) {
      const a0 = (r / rows - 0.5) * Math.PI, a1 = ((r + 1) / rows - 0.5) * Math.PI;
      for (let i = 0; i < segs; i++) {
        const l0 = i * tau / segs, l1 = (i + 1) * tau / segs;
        const col = Array.isArray(cols) ? cols[(r + i) % cols.length] : cols;
        b.quad(at(a0, l0), at(a1, l0), at(a1, l1), at(a0, l1), col);
      }
    }
  }

  // High-detail sculpted Arctic Spirit Snow Fox (local -Z forward, paws planted at y = 0).
  function buildFox(b) {
    const furPure = '#ffffff', fur = '#f0f8fc', furBack = '#e3f0f8', shade = '#c7deeb', belly = '#d8eaf4';
    const glow = '#9af3e6', glowHi = '#d4fff8', dark = '#243540', earIn = '#f3bfc6', gold = '#f0cd82';

    // 1. Contoured Anatomical Torso: Haunches -> Tucked Waist -> Deep Ribcage -> Proud Chest -> Arched Neck
    spineLoft(b, [
      [0, 0.43,  0.40, 0.085, 0.080, 0.04],
      [0, 0.46,  0.31, 0.148, 0.145, 0.04],
      [0, 0.46,  0.18, 0.156, 0.150, 0.03],
      [0, 0.45,  0.04, 0.142, 0.140, 0.03],
      [0, 0.45, -0.10, 0.165, 0.162, 0.04],
      [0, 0.46, -0.23, 0.178, 0.176, 0.05],
      [0, 0.49, -0.33, 0.164, 0.168, 0.06],
      [0, 0.56, -0.40, 0.132, 0.138, 0.05],
      [0, 0.64, -0.45, 0.114, 0.118, 0.04],
      [0, 0.69, -0.48, 0.098, 0.102, 0.02]
    ], 16, (i, s, n, sides) => {
      const a = (s + 0.5) * tau / sides;
      const sinA = Math.sin(a); // +1 dorsal top, -1 ventral belly
      if (sinA > 0.78 && i >= 1 && i <= 6) return (i + s) % 2 ? glow : furBack;
      if (sinA > 0.25) return i >= 5 ? furPure : fur;
      if (sinA < -0.45) return i >= 4 && i <= 7 ? furPure : belly;
      return (i + s) % 2 ? fur : shade;
    });

    // 2. Fluffy Winter Chest Ruff & Layered Shoulder Fur Locks
    spineLoft(b, [
      [0, 0.56, -0.30, 0.182, 0.175, 0.10],
      [0, 0.52, -0.36, 0.205, 0.195, 0.13],
      [0, 0.46, -0.39, 0.165, 0.158, 0.12],
      [0, 0.41, -0.38, 0.075, 0.070, 0.08]
    ], 14, (i, s) => (i + s) % 2 ? furPure : fur, true, true, 7);
    for (let k = 0; k < 7; k++) {
      const ang = (k / 6 - 0.5) * 2.15;
      const sx = Math.sin(ang) * 0.165, cz = -0.35 - Math.cos(ang) * 0.07;
      spineLoft(b, [
        [sx * 0.75, 0.55, cz + 0.03, 0.055, 0.045],
        [sx * 1.05, 0.45, cz - 0.02, 0.042, 0.034],
        [sx * 1.12, 0.36, cz - 0.04, 0.008, 0.008]
      ], 6, [furPure, fur, shade]);
    }

    // 3. Sculpted Fox Skull, Broad Cheek Ruffs, Tapered Delicate Snout & Obsidian Nose
    spineLoft(b, [
      [0, 0.70, -0.42, 0.105, 0.105, 0.03],
      [0, 0.72, -0.49, 0.148, 0.132, 0.05],
      [0, 0.72, -0.56, 0.142, 0.122, 0.04],
      [0, 0.69, -0.62, 0.096, 0.086, 0.02],
      [0, 0.66, -0.69, 0.064, 0.056, 0.00],
      [0, 0.65, -0.75, 0.046, 0.042, 0.00],
      [0, 0.65, -0.80, 0.024, 0.022, 0.00]
    ], 14, (i, s, n, sides) => {
      const sinA = Math.sin((s + 0.5) * tau / sides);
      if (i >= 4 && sinA < -0.2) return shade;
      if (sinA > 0.35) return i >= 3 ? fur : furPure;
      return sinA < -0.35 ? furPure : fur;
    });
    oval(b, [0, 0.658, -0.806], [0.026, 0.022, 0.024], dark, 5, 8);

    // Sweeping lateral Arctic cheek-fur tufts, glowing almond eyes & tall concave ears
    for (const s of [-1, 1]) {
      // Fluffy swept cheek tufts (3 layered fur locks per cheek)
      for (let t = 0; t < 3; t++) {
        const ty = 0.70 - t * 0.032, tz = -0.51 + t * 0.018;
        spineLoft(b, [
          [s * 0.10, ty, tz, 0.038, 0.028],
          [s * (0.175 + t * 0.012), ty - 0.015, tz + 0.025, 0.028, 0.020],
          [s * (0.225 - t * 0.010), ty - 0.028, tz + 0.055, 0.005, 0.005]
        ], 6, [furPure, fur, shade]);
      }

      // Expressive slanted spirit-cyan eye with dark upper lash ridge & bright catchlight
      oval(b, [s * 0.096, 0.722, -0.592], [0.024, 0.020, 0.024], [glow, glowHi], 5, 8);
      oval(b, [s * 0.102, 0.728, -0.604], [0.010, 0.009, 0.010], furPure, 4, 6);
      spineLoft(b, [
        [s * 0.068, 0.742, -0.608, 0.010, 0.008],
        [s * 0.102, 0.744, -0.592, 0.012, 0.009],
        [s * 0.128, 0.734, -0.568, 0.006, 0.006]
      ], 6, [dark, dark]);

      // Tall sculpted pointed fox ear: curved outer fur shell + dark tip + concave rose inner ear + white ear-tuft wisps
      const earBase = [s * 0.088, 0.79, -0.47];
      const earRings = [
        [0.00, 0.056, 0.040, 0.00, 0.00],
        [0.07, 0.062, 0.038, s * 0.018, -0.005],
        [0.15, 0.050, 0.030, s * 0.034, -0.012],
        [0.22, 0.030, 0.020, s * 0.046, -0.018],
        [0.28, 0.007, 0.006, s * 0.054, -0.022]
      ];
      const ePts = earRings.map(([dy, rx, rz, ox, oz]) => {
        const ring = [];
        for (let i = 0; i < 10; i++) {
          const a = i * tau / 10;
          // Flatten/dish the front (-Z) side of the ear for realistic concave pinna
          const zScale = Math.sin(a) < 0 ? 0.45 : 1.0;
          ring.push([earBase[0] + ox + Math.cos(a) * rx, earBase[1] + dy, earBase[2] + oz + Math.sin(a) * rz * zScale]);
        }
        return ring;
      });
      for (let k = 0; k < ePts.length - 1; k++) {
        for (let i = 0; i < 10; i++) {
          const j = (i + 1) % 10;
          const isFront = i >= 6 && i <= 8;
          const col = k >= 3 ? dark : isFront ? earIn : (i % 2 ? fur : shade);
          b.quad(ePts[k][i], ePts[k + 1][i], ePts[k + 1][j], ePts[k][j], col);
        }
      }
      const earApex = [earBase[0] + s * 0.058, earBase[1] + 0.30, earBase[2] - 0.024];
      for (let i = 0; i < 10; i++) b.tri(earApex, ePts[4][(i + 1) % 10], ePts[4][i], dark);
      // Fluffy white inner ear wisps + subtle spirit-gold ear charm highlight
      b.beam([earBase[0] + s * 0.01, earBase[1] + 0.03, earBase[2] - 0.018],
        [earBase[0] + s * 0.045, earBase[1] + 0.11, earBase[2] - 0.034], 0.022, furPure);
      if (s === 1) oval(b, [earBase[0] + 0.052, earBase[1] + 0.05, earBase[2] - 0.01], [0.014, 0.014, 0.014], gold, 4, 6);

      // 4. Articulated Foreleg (Shoulder -> Elbow -> Forearm -> Wrist -> Snowy Dark-Stocking Paw at y = 0)
      spineLoft(b, [
        [s * 0.115, 0.43, -0.23, 0.058, 0.064],
        [s * 0.118, 0.30, -0.21, 0.044, 0.048],
        [s * 0.118, 0.18, -0.24, 0.034, 0.036],
        [s * 0.120, 0.08, -0.255, 0.028, 0.030],
        [s * 0.120, 0.025, -0.270, 0.032, 0.034]
      ], 10, (i) => i >= 3 ? dark : i === 2 ? shade : fur);
      // Sculpted 3-toed forepaw embedded slightly (-0.018m) so paws stay grounded on sloped snowdrifts
      for (let toe = -1; toe <= 1; toe++) {
        spineLoft(b, [
          [s * 0.120 + toe * 0.018, 0.014, -0.255, 0.017, 0.022],
          [s * 0.120 + toe * 0.021, 0.006, -0.295, 0.016, 0.022],
          [s * 0.120 + toe * 0.022, -0.008, -0.320, 0.006, 0.010]
        ], 6, [dark, shade]);
      }

      // 5. Articulated Hindleg (Muscular Thigh -> Stifle -> Angled Hock -> Metatarsus -> Hind Paw at y = 0)
      spineLoft(b, [
        [s * 0.118, 0.44, 0.24, 0.070, 0.082],
        [s * 0.124, 0.31, 0.21, 0.052, 0.060],
        [s * 0.124, 0.20, 0.32, 0.038, 0.044],
        [s * 0.122, 0.09, 0.30, 0.029, 0.032],
        [s * 0.122, 0.025, 0.285, 0.032, 0.035]
      ], 10, (i) => i >= 3 ? dark : i === 2 ? shade : fur);
      for (let toe = -1; toe <= 1; toe++) {
        spineLoft(b, [
          [s * 0.122 + toe * 0.018, 0.014, 0.300, 0.017, 0.022],
          [s * 0.122 + toe * 0.021, 0.006, 0.260, 0.016, 0.022],
          [s * 0.122 + toe * 0.022, -0.008, 0.236, 0.006, 0.010]
        ], 6, [dark, shade]);
      }
    }

    // 6. Luxurious 14-Station Fluted Plumed Spirit Tail Sweeping Upward (Bioluminescent Cyan & Snow-White Tip!)
    const tailStations = [];
    const tailSteps = 14;
    for (let i = 0; i <= tailSteps; i++) {
      const t = i / tailSteps;
      const tz = 0.37 + t * 0.81;
      const ty = 0.45 + Math.sin(t * Math.PI * 0.78) * 0.34 - Math.pow(Math.max(0, t - 0.72), 2) * 0.45;
      const tx = Math.sin(t * Math.PI) * 0.035;
      const env = t < 0.12 ? (0.055 + t * 0.65) : Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.175 + 0.012 * (1 - t);
      tailStations.push([tx, ty, tz, env * 0.96, env * 1.04, 0.11]);
    }
    spineLoft(b, tailStations, 16, (i, s) => {
      const t = i / tailSteps;
      if (t > 0.80) return furPure;
      if (t > 0.56) return (i + s) % 2 ? glow : glowHi;
      if (t > 0.38) return (i + s) % 2 ? furPure : glow;
      return s % 2 ? fur : shade;
    }, true, true, 8);
  }

  // Majestic Journey-Inspired Gobi Sky Ray (double-curved cambered manta wings, cephalic lobes, veined ribs & twin ribbon tails; local -Z forward).
  function buildRay(b) {
    const gold = '#e8cd84', goldHi = '#fae5a5', bronze = '#c99648';
    const teal = '#55c9be', tealDeep = '#3ca89f', cyanGlow = '#aefcf0', cyanTip = '#dcfff9', belly = '#daf5f1';

    // 1. Streamlined Manta Fuselage & Arched Dorsal Thorax
    spineLoft(b, [
      [0, 0.02, -0.96, 0.19, 0.045, 0.06],
      [0, 0.05, -0.78, 0.28, 0.082, 0.05],
      [0, 0.09, -0.52, 0.34, 0.128, 0.04],
      [0, 0.11, -0.24, 0.35, 0.145, 0.04],
      [0, 0.10,  0.05, 0.30, 0.125, 0.04],
      [0, 0.07,  0.34, 0.22, 0.095, 0.03],
      [0, 0.04,  0.62, 0.14, 0.064, 0.02],
      [0, 0.02,  0.88, 0.07, 0.042, 0.00]
    ], 14, (i, s, n, sides) => {
      const sinA = Math.sin((s + 0.5) * tau / sides);
      if (sinA < -0.25) return belly;
      if (sinA > 0.65) return i % 2 ? goldHi : gold;
      return (i + s) % 2 ? teal : gold;
    });

    // Raised dorsal spine crest scutes (7 overlapping golden-jade finlets)
    for (let k = 0; k < 7; k++) {
      const t = k / 6, zc = -0.62 + t * 1.22;
      const yc = 0.14 + Math.sin((1 - Math.abs(t - 0.35)) * 1.4) * 0.075 * (1 - t * 0.45);
      spineLoft(b, [
        [0, yc - 0.02, zc - 0.08, 0.012, 0.012],
        [0, yc + 0.045, zc + 0.01, 0.026, 0.038],
        [0, yc + 0.01, zc + 0.10, 0.006, 0.010]
      ], 6, k % 2 ? [goldHi, cyanGlow] : [gold, bronze]);
    }

    // 2. Twin Forward Cephalic Horn Lobes & Luminous Lateral Spirit Eyes
    for (const s of [-1, 1]) {
      spineLoft(b, [
        [s * 0.17, 0.03, -0.78, 0.085, 0.040],
        [s * 0.22, 0.02, -0.94, 0.072, 0.034],
        [s * 0.19, 0.00, -1.09, 0.046, 0.024],
        [s * 0.13, -0.01, -1.21, 0.012, 0.010]
      ], 8, (i) => i >= 2 ? cyanGlow : goldHi);
      oval(b, [s * 0.24, 0.055, -0.82], [0.036, 0.024, 0.046], [cyanTip, goldHi], 5, 8);
    }

    // 3. Double-Curved Cambered Manta Wings (18 spanwise x 9 chordwise grid per wing, top & bottom airfoil surfaces!)
    const U = 18, V = 9, span = 2.18;
    for (const s of [-1, 1]) {
      const topGrid = [], botGrid = [];
      for (let iu = 0; iu <= U; iu++) {
        const u = iu / U;
        const wx = s * (0.16 + (span - 0.16) * u);
        // S-curved swept leading edge & gracefully scalloped trailing edge
        const zLead = -0.88 + 0.34 * Math.pow(u, 1.15) + 0.92 * Math.pow(u, 2.15);
        const scallop = Math.sin(u * Math.PI * 5.0) * 0.045 * u * (1 - u * 0.4);
        const zTrail = 0.84 - 0.16 * u + 0.18 * Math.sin(u * Math.PI * 0.85) - 0.46 * Math.pow(u, 2.6) + scallop;
        // Graceful gull-wing dihedral arch with upturned soaring wingtips
        const yArch = 0.04 + 0.15 * Math.sin(u * Math.PI * 0.82) + 0.12 * Math.pow(u, 2.4);
        const maxThick = 0.115 * Math.pow(1 - u * 0.88, 1.35) + 0.010;
        const tRow = [], bRow = [];
        for (let iv = 0; iv <= V; iv++) {
          const v = iv / V;
          const wz = zLead + (zTrail - zLead) * v;
          // Cambered airfoil profile: rounded leading edge, max camber near v=0.28, thin trailing edge
          const foil = Math.sin(Math.pow(v, 0.62) * Math.PI);
          const camber = 0.036 * (1 - u * 0.65) * Math.sin(v * Math.PI);
          tRow.push([wx, yArch + camber + maxThick * 0.58 * foil, wz]);
          bRow.push([wx, yArch + camber - maxThick * 0.42 * foil, wz]);
        }
        topGrid.push(tRow);
        botGrid.push(bRow);
      }

      for (let iu = 0; iu < U; iu++) {
        const uMid = (iu + 0.5) / U;
        for (let iv = 0; iv < V; iv++) {
          const vMid = (iv + 0.5) / V;
          const T00 = topGrid[iu][iv], T10 = topGrid[iu + 1][iv], T11 = topGrid[iu + 1][iv + 1], T01 = topGrid[iu][iv + 1];
          const B00 = botGrid[iu][iv], B10 = botGrid[iu + 1][iv], B11 = botGrid[iu + 1][iv + 1], B01 = botGrid[iu][iv + 1];

          // Journey tapestry dorsal wing pattern: golden leading border, sun-brocade inner medallion, teal mid-wing & glowing cyan trailing edge
          let topCol;
          if (vMid < 0.15) topCol = iu % 2 ? goldHi : gold;
          else if (uMid > 0.84 || vMid > 0.84) topCol = (iu + iv) % 2 ? cyanTip : cyanGlow;
          else if (Math.abs(vMid - (0.38 + 0.14 * Math.sin(uMid * 6.2))) < 0.085) topCol = goldHi;
          else if (uMid < 0.36 && vMid < 0.52) topCol = (iu + iv) % 2 ? gold : teal;
          else topCol = (iu + iv) % 2 ? teal : tealDeep;

          // Ventral belly with 5 glowing turquoise-gold gill slits near inner thorax
          const isGill = uMid > 0.08 && uMid < 0.34 && iv >= 2 && iv <= 6 && (iu + iv) % 2 === 0;
          const botCol = vMid < 0.14 ? gold : vMid > 0.85 ? cyanGlow : isGill ? bronze : belly;

          if (s === 1) {
            b.quad(T00, T01, T11, T10, topCol);
            b.quad(B00, B10, B11, B01, botCol);
          } else {
            b.quad(T00, T10, T11, T01, topCol);
            b.quad(B00, B01, B11, B10, botCol);
          }
        }
        // Seal leading & trailing edges cleanly
        if (s === 1) {
          b.quad(topGrid[iu][0], topGrid[iu + 1][0], botGrid[iu + 1][0], botGrid[iu][0], goldHi);
          b.quad(topGrid[iu][V], botGrid[iu][V], botGrid[iu + 1][V], topGrid[iu + 1][V], cyanTip);
        } else {
          b.quad(topGrid[iu][0], botGrid[iu][0], botGrid[iu + 1][0], topGrid[iu + 1][0], goldHi);
          b.quad(topGrid[iu][V], topGrid[iu + 1][V], botGrid[iu + 1][V], botGrid[iu][V], cyanTip);
        }
      }

      // 5 Raised Bioluminescent Golden-Cyan Wing-Vein Ribs + Trailing Wingtip Feather Streamers
      for (let r = 0; r < 5; r++) {
        const uTarget = 0.22 + r * 0.18;
        const iuEnd = Math.min(U, Math.round(uTarget * U));
        const veinPts = [];
        for (let step = 0; step <= 5; step++) {
          const f = step / 5;
          const iu = Math.min(U, Math.round(iuEnd * f));
          const iv = Math.min(V, Math.round((1 + f * 6.5)));
          const p = topGrid[iu][iv];
          veinPts.push([p[0], p[1] + 0.012 * (1 - f * 0.5), p[2], 0.024 * (1 - f * 0.65), 0.014 * (1 - f * 0.65)]);
        }
        spineLoft(b, veinPts, 6, (i) => i % 2 ? goldHi : cyanGlow);
      }
      for (const iuTip of [13, 15, 17, 18]) {
        const p = topGrid[iuTip][V];
        const fLen = 0.24 + (iuTip - 12) * 0.06;
        spineLoft(b, [
          [p[0], p[1], p[2], 0.022, 0.008],
          [p[0] + s * 0.05, p[1] + 0.02, p[2] + fLen * 0.55, 0.014, 0.006],
          [p[0] + s * 0.09, p[1] + 0.04, p[2] + fLen, 0.003, 0.003]
        ], 5, [goldHi, cyanTip]);
      }

      // Twin Undulating Pelvic Silk-Ribbon Streamers
      const ribStations = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        const rz = 0.76 + t * 1.68;
        const rx = s * (0.22 + Math.sin(t * Math.PI * 1.6) * 0.14 + t * 0.12);
        const ry = 0.02 + Math.cos(t * Math.PI * 2.2) * 0.06 * t;
        ribStations.push([rx, ry, rz, 0.042 * (1 - t * 0.78), 0.009 * (1 - t * 0.5)]);
      }
      spineLoft(b, ribStations, 6, (i) => i % 2 ? goldHi : cyanGlow);
    }

    // 4. Central Tapered Whip Tail & Diamond Star-Finial Tip (z = 0.82 -> 3.06)
    const whipStations = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      const wz = 0.82 + t * 2.02;
      const wy = 0.02 + Math.sin(t * Math.PI * 1.5) * 0.05;
      const rad = 0.052 * Math.pow(1 - t, 0.75) + 0.007;
      whipStations.push([0, wy, wz, rad, rad * 0.82]);
    }
    spineLoft(b, whipStations, 8, (i) => i > 8 ? cyanTip : i % 2 ? goldHi : teal);
    // Diamond star-kite tail finial
    spineLoft(b, [
      [0, 0.055, 2.78, 0.012, 0.008],
      [0, 0.062, 2.92, 0.115, 0.018],
      [0, 0.068, 3.10, 0.005, 0.005]
    ], 6, [goldHi, cyanTip]);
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
      if(fox.guiding)continue;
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
      if (pDist < 70 && particles.length < maxParticles - 4 && Math.random() < dt * (attractedByPowder ? 3 : accompanying || nightMix > 0.5 ? 1 : 0.5)) {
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
      renderer.gl.uniform2f(renderer.scene.u.foxPose,fox.look||0,fox.gait||0);
      renderer.draw(meshes.fox, 22, [fox.x, fox.y, fox.z], -fox.yaw, fox.tilt || 0, (fox.bank || 0) + Math.sin(clock * 5 + fox.seed) * 0.03);
    }
    for (const r of state.rays) {
      const mode = tod >= 0.52 ? 23 : 2;
      renderer.draw(meshes.ray, mode, [r.x, r.y, r.z], -r.yaw, r.tilt, r.bank + Math.sin(clock * 2.9 + r.phase) * 0.14);
    }
  }

  window.TracesWildlife = { buildMeshes, createState, update, draw };
})();

