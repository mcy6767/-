(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = value => Math.max(0, Math.min(1, value));
  function smooth(a, b, value) {
    const t = clamp((value - a) / (b - a));
    return t * t * (3 - 2 * t);
  }

  function hash(x, z) {
    let n = Math.imul(x ^ 93847, 1597334677) ^ Math.imul(z ^ 1723, 3812015801);
    n = Math.imul(n ^ (n >>> 16), 2246822519);
    return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
  }
  function noise(x, z) {
    const i = Math.floor(x), j = Math.floor(z);
    const u = smooth(0, 1, x - i), v = smooth(0, 1, z - j);
    const a = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
    const b = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
    return a * (1 - v) + b * v;
  }
  function fbm(x, z) {
    return noise(x, z) * 0.56 + noise(x * 2.13 + 7.1, z * 2.13 - 3.7) * 0.29 + noise(x * 4.41 - 2.3, z * 4.41 + 9.4) * 0.15;
  }

  function valleyAxis(z) {
    return -2 + 16.0 * Math.sin((z + 360) * 0.0145) + 5.0 * Math.cos((z + 75) * 0.009);
  }

  // True 560m bead-on-a-string corridor half-width: three 140-160m giant basins pinched by two dramatic 17-22m gorges.
  function corridorWidth(z) {
    const neckPass = Math.exp(-Math.pow((z + 136) / 18, 2));
    const neckCanyon = Math.exp(-Math.pow((z + 362) / 22, 2));
    const desertExpand = smooth(-152, -195, z) * (1 - smooth(-315, -342, z));
    const gobiExpand = smooth(-382, -415, z);
    return 70 + 10 * desertExpand + 6 * gobiExpand - 59 * neckPass - 61.5 * neckCanyon;
  }

  // Organic noise-warped biome transitions across the 560m+ valley.
  function snowCover(x, z) {
    const warp = (fbm(x * 0.028, z * 0.028) - 0.5) * 34 + 6.0 * Math.sin(x * 0.055);
    return smooth(-158, -108, z + warp);
  }
  function tundraCover(x, z) {
    const warp = (fbm(x * 0.036 + 4, z * 0.036 - 2) - 0.5) * 24;
    const w = z + warp;
    return smooth(-186, -138, w) * (1 - smooth(-124, -84, w));
  }
  function gobiCover(x, z) {
    const warp = (fbm(x * 0.028 - 3, z * 0.028 + 6) - 0.5) * 34 + 5.5 * Math.sin(x * 0.05 - 0.5);
    return 1 - smooth(-388, -320, z + warp);
  }

  // Asymmetric distant snow peaks & ridges surrounding the 140m snow basin & framing the horizon.
  const peaks = [
    [-110,  55, 42, 48, 60], [-132, -25, 56, 56, 72], [-102, -78, 36, 38, 48],
    [-118,-132, 40, 44, 58], [ 112,  58, 40, 44, 58], [ 138, -22, 48, 52, 68],
    [ 210,  48, 64, 68, 88], [-210,  22, 68, 72, 88], [-280, -85, 82, 86,105],
    [-195,-155, 50, 62, 74], [ 265, -75, 68, 76, 94], [-130, 185, 62, 74, 72],
    [ 130, 180, 56, 70, 68], [-240, 210, 74, 86, 86]
  ];

  function height(x, z) {
    const snow = snowCover(x, z), gobi = gobiCover(x, z), tundra = tundraCover(x, z);
    const axis = valleyAxis(z);
    const distAxis = Math.abs(x - axis);
    const halfW = corridorWidth(z);
    // Broad walkable basin floor inside halfW; climbs naturally toward sweeping outer slopes past rim.
    const side = smooth(halfW * 0.45, halfW * 1.25, distAxis) * (1 - 0.38 * smooth(150, 320, distAxis));
    const base = 0.6 + 6.5 * smooth(-510, -170, z) + 18.0 * smooth(-175, 40, z) + 8.0 * smooth(45, 160, z);
    const grain = fbm(x * 0.085, z * 0.085) - 0.5;
    let mountain = 0;
    for (const [cx, cz, rise, w, d] of peaks) {
      const dx = x - cx, dz = z - cz;
      const crest = 1 - Math.abs(dx + dz * 0.14) / w - Math.abs(dz) / d;
      if (crest > 0) mountain = Math.max(mountain, rise * crest);
    }
    const ridgeDetail = mountain * (0.92 + 0.24 * fbm(x * 0.07, z * 0.06));
    const snowDrift = Math.sin(x * 0.095 + z * 0.055) * (0.35 + side * 1.35) + grain * 0.55;
    const phase = x * 0.095 + z * 0.075 + 2.1 * Math.sin(z * 0.026) + 0.48 * Math.sin(x * 0.065);
    const dune = Math.pow(0.5 + 0.5 * Math.cos(phase), 1.55) * (0.55 + 7.2 * side);
    // Dramatic flanking gorge walls at the two bead necks so narrowing -> sudden basin opening is unmistakable!
    const neck1Walls = 16.5 * Math.exp(-Math.pow((z + 136) / 16, 2)) * smooth(11, 28, Math.abs(x - 4));
    const neck2Walls = 21.0 * Math.exp(-Math.pow((z + 362) / 21, 2)) * smooth(9.5, 26, Math.abs(x - 6));
    // Sweeping western high sand ridge parallel to the eastern caravan road across the 160m desert basin
    const westSandRidge = 3.2 * Math.exp(-Math.pow((x + 42) / 14, 2)) * smooth(-305, -268, z) * (1 - smooth(-195, -165, z));
    const gravel = grain * (0.35 + 1.05 * side) + side * (1.4 + 2.8 * fbm(x * 0.025, z * 0.032));
    const tundraShelf = tundra * (grain * 0.55 + Math.sin(x * 0.14 - z * 0.09) * 0.32);
    const sandWeight = Math.max(0, 1 - snow - gobi);
    return base + ridgeDetail + snow * snowDrift + sandWeight * dune + westSandRidge + neck1Walls + neck2Walls + gobi * gravel + tundraShelf;
  }

  function mixColor(a, b, amount) {
    const t = clamp(amount);
    return [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t);
  }
  function hex(rgb, offset = 0) {
    return '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v + offset))).toString(16).padStart(2, '0')).join('');
  }

  // Smooth analytical finite-difference normal from height(x,z) to eliminate flat low-poly terrain faceting.
  function terrainNormal(x, z, eps = 0.65) {
    const hx = height(x + eps, z) - height(x - eps, z);
    const hz = height(x, z + eps) - height(x, z - eps);
    const nx = -hx, ny = 2 * eps, nz = -hz;
    const len = Math.hypot(nx, ny, nz) || 1;
    return [nx / len, ny / len, nz / len];
  }

  // Smooth per-vertex biome coloration with alpine wind-packed snow, Journey dunes, Gobi desert-pavement & alkali flats.
  function vertexGroundRgb(x, y, z, norm) {
    const nx = norm[0], ny = norm[1], nz = norm[2];
    const steep = Math.hypot(nx, nz) / Math.max(0.001, ny);
    const grain = fbm(x * 0.075, z * 0.075);
    const macro = fbm(x * 0.022 + 5.3, z * 0.022 - 4.1);
    const micro = fbm(x * 0.16 - 3.1, z * 0.16 + 2.7);
    const snow = snowCover(x, z), tundra = tundraCover(x, z), gobi = gobiCover(x, z);

    // Snowfield: wind-packed pale glacier hollows vs warm sunlit powder crests + windward ice-blue sheen + alpine granite
    const highRidge = smooth(18, 42, y);
    const windwardIce = smooth(0.18, 0.55, -nx * 0.7 - nz * 0.7) * smooth(0.55, 0.85, macro);
    const snowPowder = mixColor([170, 204, 232], [242, 247, 252], grain * 0.72 + micro * 0.28);
    const snowPacked = mixColor(snowPowder, [188, 220, 240], windwardIce * 0.45);
    const snowTint = mixColor(snowPacked, [248, 241, 232], highRidge * 0.42);
    const exposed = smooth(0.44, 1.06, steep + grain * 0.22);
    const alpineRock = mixColor([76, 94, 118], [124, 140, 158], grain * 0.7 + micro * 0.3);
    const alpine = mixColor(snowTint, alpineRock, exposed);

    // Tundra gorge: frosted sage-lichen, golden mountain steppe & canyon slate
    const moss = mixColor([104, 126, 98], [172, 152, 102], grain * 0.65 + macro * 0.35);

    // Desert Sand Sea: Journey sunlit honey-gold crests vs deep apricot-terracotta troughs & slip-faces
    const crest = 0.5 + 0.5 * Math.cos(x * 0.14 + z * 0.11 + 1.9 * Math.sin(z * 0.042));
    const slipFace = clamp((-nx * 0.65 - nz * 0.75) * 0.5 + 0.5);
    const sandTrough = mixColor([184, 114, 72], [216, 150, 90], slipFace);
    const sandCrest = mixColor([238, 188, 118], [252, 218, 144], crest * 0.62 + grain * 0.38);
    const sand = mixColor(sandTrough, sandCrest, 0.32 + 0.68 * (crest * 0.54 + macro * 0.46));
    const redSand = mixColor(sand, [196, 124, 90], smooth(-185, -145, -z) * 0.58);

    // Canyon Rock Strata: crisp layered terracotta, warm amber sandstone, dusty mauve & pale limestone
    const strataPhase = y * 0.52 + macro * 2.5 + Math.sin(x * 0.045 - z * 0.035) * 0.75;
    const sWave1 = 0.5 + 0.5 * Math.sin(strataPhase * 2.4);
    const sWave2 = 0.5 + 0.5 * Math.cos(strataPhase * 4.9 + 1.1);
    const canyonBandA = mixColor([150, 96, 82], [218, 168, 120], sWave1);
    const canyonBandB = mixColor([128, 94, 96], [216, 186, 150], sWave2);
    const canyonStrata = mixColor(canyonBandA, canyonBandB, grain);
    const cliffWeight = smooth(0.36, 0.94, steep);

    // Gobi Basin: dark desert-pavement gravel, wind-blown ochre sand drifts & pale alkali dry-riverbed silt
    const springDist = Math.hypot(x + 10, z + 508);
    const altarDist = Math.hypot(x + 8.5, z + 459);
    const springTint = 1 - smooth(4, 28, springDist);
    const dryRiverbed = clamp((1 - smooth(6, 30, altarDist)) * 0.55 + springTint * 0.85 + smooth(0.62, 0.86, 1 - steep) * smooth(0.56, 0.82, 1 - macro) * 0.42);
    const gravelBase = mixColor([138, 102, 88], [186, 144, 114], grain * 0.68 + micro * 0.32);
    const blownOchre = mixColor(gravelBase, [214, 168, 122], smooth(0.48, 0.78, macro) * 0.58);
    const alkaliSoil = mixColor(blownOchre, [196, 176, 148], dryRiverbed * 0.52);
    const gravelOasis = mixColor(alkaliSoil, [144, 168, 156], springTint * 0.34);
    const gobiCol = mixColor(gravelOasis, canyonStrata, cliffWeight * 0.84);

    const desertFinal = mixColor(redSand, canyonStrata, cliffWeight * 0.74);

    let col = mixColor(desertFinal, alpine, snow);
    col = mixColor(col, moss, tundra * 0.68);
    col = mixColor(col, gobiCol, gobi);
    return col;
  }

  function vertexGroundColor(x, y, z, norm) {
    const col = vertexGroundRgb(x, y, z, norm);
    return [
      Math.max(0, Math.min(255, col[0])) / 255,
      Math.max(0, Math.min(255, col[1])) / 255,
      Math.max(0, Math.min(255, col[2])) / 255
    ];
  }

  function groundColor(a, b, c) {
    const x = (a[0] + b[0] + c[0]) / 3, y = (a[1] + b[1] + c[1]) / 3, z = (a[2] + b[2] + c[2]) / 3;
    const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2];
    const bx = c[0] - a[0], by = c[1] - a[1], bz = c[2] - a[2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const len = Math.hypot(nx, ny, nz) || 1;
    const col = vertexGroundRgb(x, y, z, [nx / len, ny / len, nz / len]);
    return hex(col, 0);
  }

  class SurfaceGrid {
    constructor(vertices) {
      this.cells = new Map();
      for (let i = 0; i < vertices.length; i += 27) {
        const x = vertices[i], y = vertices[i+1], z = vertices[i+2];
        const bx = vertices[i+9], by = vertices[i+10], bz = vertices[i+11];
        const cx = vertices[i+18], cy = vertices[i+19], cz = vertices[i+20];
        const face = [x,y,z,bx-x,by-y,bz-z,cx-x,cy-y,cz-z];
        for (let ix = Math.floor(Math.min(x,bx,cx)/4); ix <= Math.floor(Math.max(x,bx,cx)/4); ix++)
          for (let iz = Math.floor(Math.min(z,bz,cz)/4); iz <= Math.floor(Math.max(z,bz,cz)/4); iz++) {
            const key = ix + iz * 1024;
            if (!this.cells.has(key)) this.cells.set(key, []);
            this.cells.get(key).push(face);
          }
      }
    }

    cast(x,y,z,dx,dy,dz,limit) {
      const endX = x + dx * limit, endZ = z + dz * limit;
      let nearest = limit;
      for (let ix = Math.floor(Math.min(x,endX)/4); ix <= Math.floor(Math.max(x,endX)/4); ix++)
        for (let iz = Math.floor(Math.min(z,endZ)/4); iz <= Math.floor(Math.max(z,endZ)/4); iz++) {
          const faces = this.cells.get(ix + iz * 1024);
          if (!faces) continue;
          for (const [ax,ay,az,ex,ey,ez,fx,fy,fz] of faces) {
            const px=dy*fz-dz*fy, py=dz*fx-dx*fz, pz=dx*fy-dy*fx;
            const det=ex*px+ey*py+ez*pz;
            if (Math.abs(det)<1e-8) continue;
            const tx=x-ax, ty=y-ay, tz=z-az;
            const u=(tx*px+ty*py+tz*pz)/det;
            if (u<0 || u>1) continue;
            const qx=ty*ez-tz*ey, qy=tz*ex-tx*ez, qz=tx*ey-ty*ex;
            const v=(dx*qx+dy*qy+dz*qz)/det;
            if (v<0 || u+v>1) continue;
            const t=(fx*qx+fy*qy+fz*qz)/det;
            if (t>=0 && t<nearest) nearest=t;
          }
        }
      return nearest;
    }
  }

  let ground;
  function groundHeight(x,z) {
    if (!ground) return height(x,z);
    const hit=ground.cast(x,120,z,0,-1,0,240);
    return hit<240 ? 120-hit : height(x,z);
  }

  // Adaptive terrain grid spanning the 180m x 600m 2x-scale playable world with smooth analytical normals & vertex colors.
  function terrainGrid(builder) {
    const xs = [-620, -480, -350, -240, -165, -120];
    for (let x = -94; x <= 94; x += 2.35) xs.push(x);
    xs.push(120, 165, 240, 350, 480, 620);
    const zs = [-780, -680, -605, -568];
    for (let z = -548; z <= 58; z += 2.45) zs.push(z);
    zs.push(86, 130, 195, 280, 400);
    const grid = zs.map((z, row) => xs.map((x, col) => {
      const px = x + (hash(col + 7, row - 9) - 0.5) * 0.55;
      const pz = z + (hash(col - 5, row + 3) - 0.5) * 0.55;
      const py = height(px, pz);
      const outer = Math.abs(x) > 95 || z < -550 || z > 60;
      const n = terrainNormal(px, pz, outer ? 1.4 : 0.65);
      const c = vertexGroundColor(px, py, pz, n);
      return { p: [px, py, pz], n, c };
    }));
    const useSmooth = typeof builder.triSmooth === 'function';
    function face(a, b, c) {
      if (useSmooth) builder.triSmooth(a.p, b.p, c.p, a.n, b.n, c.n, a.c, b.c, c.c);
      else builder.tri(a.p, b.p, c.p, groundColor(a.p, b.p, c.p));
    }
    for (let row = 0; row < zs.length - 1; row++) {
      for (let col = 0; col < xs.length - 1; col++) {
        const a = grid[row][col], b = grid[row][col + 1];
        const c = grid[row + 1][col], d = grid[row + 1][col + 1];
        if ((row + col) % 2) { face(a, c, d); face(a, d, b); }
        else { face(a, c, b); face(b, c, d); }
      }
    }
  }

  // High-detail sculpted mesas (20 sides x 12 mineral strata bands).
  function mesa(builder, x, z, w, d, h, seed) {
    const sides = 20;
    const y = height(x, z) - Math.min(5, h * 0.34);
    const shape = Array.from({length:sides}, (_, i) => {
      const angle = TAU * (i + hash(i, seed) * 0.25) / sides;
      const flute = 1 + 0.08 * Math.sin(i * 3 + seed);
      const radius = (0.82 + 0.22 * hash(seed, i + 2)) * flute;
      return [Math.cos(angle) * w * radius, Math.sin(angle) * d * radius, hash(seed + 2, i)];
    });
    const bands = [
      [1.20, 0.00], [1.02, 0.14], [0.88, 0.25], [0.80, 0.35],
      [0.76, 0.44], [0.74, 0.52], [0.71, 0.59], [0.69, 0.68],
      [0.67, 0.77], [0.69, 0.84], [0.66, 0.92], [0.62, 1.00]
    ];
    const pigments = [
      [148,104, 92],[176,122, 96],[196,138,104],[152,102, 94],
      [214,168,128],[172,114, 94],[144,102, 98],[204,152,114],
      [220,174,134],[182,126,100],[208,162,126]
    ];
    const rings = bands.map(([scale, level]) => shape.map(([dx, dz, variation]) =>
      [x + dx * scale + level * w * 0.10, y + h * (level + (variation - 0.5) * 0.065), z + dz * scale]));
    const useSmooth = typeof builder.triSmooth === 'function';
    const faceN = (a, b, c) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      return [nx / l, ny / l, nz / l];
    };
    const normAdd = (u, v) => {
      const nx = u[0] + v[0], ny = u[1] + v[1], nz = u[2] + v[2];
      const l = Math.hypot(nx, ny, nz) || 1;
      return [nx / l, ny / l, nz / l];
    };
    for (let ring = 1; ring < rings.length; ring++) {
      const lo = rings[ring - 1], hi = rings[ring];
      const quadN = Array.from({ length: sides }, (_, i) => faceN(lo[i], hi[i], hi[(i + 1) % sides]));
      const sideN = Array.from({ length: sides }, (_, i) => normAdd(quadN[(i + sides - 1) % sides], quadN[i]));
      const colLo = pigments[ring - 1];
      const colHi = pigments[Math.min(ring, pigments.length - 1)];
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        const tintI = (shape[i][2] - 0.5) * 10, tintJ = (shape[j][2] - 0.5) * 10;
        if (useSmooth) {
          const c00 = colLo.map(v => Math.max(0, Math.min(255, v + tintI)) / 255);
          const c01 = colLo.map(v => Math.max(0, Math.min(255, v + tintJ)) / 255);
          const c10 = mixColor(colLo, colHi, 0.35).map(v => Math.max(0, Math.min(255, v + tintI)) / 255);
          const c11 = mixColor(colLo, colHi, 0.35).map(v => Math.max(0, Math.min(255, v + tintJ)) / 255);
          builder.triSmooth(lo[i], hi[i], hi[j], sideN[i], sideN[i], sideN[j], c00, c10, c11);
          builder.triSmooth(lo[i], hi[j], lo[j], sideN[i], sideN[j], sideN[j], c00, c11, c01);
        } else {
          builder.tri(lo[i], hi[i], hi[j], hex(colLo, tintI));
          builder.tri(lo[i], hi[j], lo[j], hex(colLo, tintI - 3));
        }
      }
    }
    const top = rings[rings.length - 1];
    const center = [x + w * 0.1, y + h * 1.016, z];
    for (let i = 0; i < sides; i++) {
      builder.tri(center, top[(i + 1) % sides], top[i], hex([224, 180, 140], shape[i][2] * 6));
    }
  }

  // Faceted multi-tier rock outcrops (10 sides x 3 elevation rings).
  function rock(builder, x, z, r, seed, snow, gobi, tundra) {
    const y = height(x, z) - r * 0.22, rise = r * (0.50 + hash(seed, 1) * 0.65);
    const angle = hash(seed, 2) * TAU, sides = 10;
    const low = [], mid = [], rim = [];
    const color = snow > 0.55 ? [96, 118, 138] : tundra > 0.45 ? [116, 124, 108] : gobi > 0.55 ? [146, 108, 96] : [192, 144, 98];
    const baseCol = snow > 0.55 ? [78, 98, 118] : tundra > 0.45 ? [98, 104, 92] : gobi > 0.55 ? [122, 88, 82] : [164, 118, 82];
    const crownCol = snow > 0.58 ? [228, 240, 248] : tundra > 0.45 ? [146, 152, 126] : gobi > 0.55 ? [184, 142, 116] : [224, 182, 128];
    for (let i = 0; i < sides; i++) {
      const t = angle + TAU * i / sides;
      const scale = r * (0.76 + 0.36 * hash(seed + 4, i));
      const dx = scale * Math.cos(t), dz = scale * Math.sin(t) * 0.78;
      low.push([x + dx, y, z + dz]);
      mid.push([x + dx * 0.88, y + rise * (0.34 + 0.14 * hash(seed + 8, i)), z + dz * 0.84]);
      rim.push([x + dx * 0.58, y + rise * (0.68 + 0.20 * hash(seed + 5, i)), z + dz * 0.54]);
    }
    const crown = [x + r * 0.10, y + rise, z - r * 0.06];
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides, tone = (hash(seed + 7, i) - 0.5) * 16;
      builder.tri(low[i], mid[i], mid[j], hex(baseCol, tone - 2));
      builder.tri(low[i], mid[j], low[j], hex(baseCol, tone - 6));
      builder.tri(mid[i], rim[i], rim[j], hex(color, tone + 4));
      builder.tri(mid[i], rim[j], mid[j], hex(color, tone));
      builder.tri(crown, rim[j], rim[i], hex(crownCol, tone + 8));
    }
  }

  // High-detail snow pine trunk with 5 root buttresses and bark flutes.
  function pineTrunk(builder, x, z, size, seed) {
    const base = height(x, z), y = base - size * 0.34;
    builder.column(x, y, z, 0.145 * size, 0.048 * size, size * 1.75, 10, '#5a4e45', seed);
    for (let i = 0; i < 5; i++) {
      const a = TAU * i / 5 + seed * 0.6;
      const rx = x + Math.cos(a) * size * 0.23, rz = z + Math.sin(a) * size * 0.23;
      const ry = height(rx, rz) - 0.18;
      builder.beam([x, y + size * 0.48, z], [rx, ry, rz], size * 0.09, '#4c4139');
    }
  }

  // 6-tier x 14-radial drooping snow-laden boughs (~500+ tris per tree).
  function pineCanopy(builder, x, z, size, seed) {
    const base = height(x, z), y = base - size * 0.34;
    for (let level = 0; level < 6; level++) {
      const tLvl = level / 5;
      const bottom = y + size * (0.44 + level * 0.42);
      const radius = size * (0.64 - tLvl * 0.42);
      const apex = [x + 0.025 * size, bottom + size * (0.86 - tLvl * 0.24), z];
      const branches = 14;
      const tips = [], mids = [];
      for (let i = 0; i < branches; i++) {
        const a = TAU * i / branches + seed + level * 0.26;
        const r = radius * (0.78 + hash(seed + level * 3, i) * 0.38);
        const droop = (0.08 + 0.10 * hash(seed + 9, i)) * size;
        tips.push([x + r * Math.cos(a), bottom - droop, z + r * Math.sin(a)]);
        mids.push([x + r * 0.56 * Math.cos(a), bottom + size * 0.26 * (1 - tLvl * 0.25), z + r * 0.56 * Math.sin(a)]);
      }
      const wBot = 0.14 + tLvl * 0.62, wMid = 0.22 + tLvl * 0.68, wTop = 0.30 + tLvl * 0.70;
      for (let i = 0; i < branches; i++) {
        const j = (i + 1) % branches;
        const frost = tLvl > 0.55 ? (i % 2 ? '#e3f1f8' : '#d2e6f2') : (i % 2 ? '#cce0ec' : '#bdd5e4');
        const needle = tLvl > 0.5 ? (i % 2 ? '#446867' : '#4e726e') : (i % 2 ? '#365456' : '#3f5f5e');
        if (builder.setSway) builder.setSway([wTop, wMid, wMid], seed * 0.7);
        builder.tri(apex, mids[j], mids[i], frost);
        if (builder.setSway) builder.setSway([wMid, wBot, wBot], seed * 0.7);
        builder.tri(mids[i], mids[j], tips[j], frost);
        builder.tri(mids[i], tips[j], tips[i], needle);
        builder.tri(mids[i], tips[i], tips[j], needle);
      }
    }
  }

  // Multi-segment curved grass / tundra / desert scrub tuft (~90 tris each) with root-to-tip sunlight gradation.
  function buildTuft(builder, x, z, scale, seed, modeKind) {
    const y = height(x, z) - 0.03;
    const palettes = {
      alpine: { base: ['#3b544c', '#456157', '#547065'], mid: ['#587868', '#6b8c76', '#7fa18b'], tip: ['#8fb39e', '#a9c7b2', '#c8ded4'] },
      tundra: { base: ['#5c6948', '#6b754f', '#7a734c'], mid: ['#7f8f5c', '#989f68', '#b2a26a'], tip: ['#aeb874', '#c9be7c', '#dfc986'] },
      desert: { base: ['#846c42', '#947a4a', '#78603a'], mid: ['#ab8f52', '#c2a35e', '#9c824c'], tip: ['#d2b56e', '#e3c77e', '#c9a966'] },
      gobi:   { base: ['#69573f', '#786448', '#5e4d3a'], mid: ['#8c7652', '#a2885e', '#7c674a'], tip: ['#b59c6e', '#c9ae7a', '#a48d64'] }
    }[modeKind];
    const blades = 11;
    for (let i = 0; i < blades; i++) {
      const a = TAU * i / blades + hash(seed, i) * 0.65;
      const spread = (0.12 + 0.26 * hash(seed + 2, i)) * scale;
      const h = (0.38 + 0.34 * hash(seed + 5, i)) * scale;
      const w = 0.048 * scale;
      const ox = (hash(seed + 11, i) - 0.5) * 0.24 * scale;
      const oz = (hash(seed + 13, i) - 0.5) * 0.24 * scale;
      const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
      const cx = Math.cos(a), cz = Math.sin(a);
      const p0L = [x + ox - px, y, z + oz - pz], p0R = [x + ox + px, y, z + oz + pz];
      const p1L = [x + ox + cx * spread * .38 - px * .7, y + h * .48, z + oz + cz * spread * .38 - pz * .7];
      const p1R = [x + ox + cx * spread * .38 + px * .7, y + h * .48, z + oz + cz * spread * .38 + pz * .7];
      const p2L = [x + ox + cx * spread * .80 - px * .3, y + h * .82, z + oz + cz * spread * .80 - pz * .3];
      const p2R = [x + ox + cx * spread * .80 + px * .3, y + h * .82, z + oz + cz * spread * .80 + pz * .3];
      const tip = [x + ox + cx * spread, y + h, z + oz + cz * spread];
      const idx = (i + (seed % 3)) % 3;
      const colBase = palettes.base[idx], colMid = palettes.mid[idx], colTip = palettes.tip[idx];
      const ph = seed * 0.8 + i * 0.37;
      if (builder.setSway) builder.setSway([0, 0, .42], ph);
      builder.tri(p0L, p0R, p1R, colBase);
      if (builder.setSway) builder.setSway([0, .42, .42], ph);
      builder.tri(p0L, p1R, p1L, colBase);
      if (builder.setSway) builder.setSway([.42, .42, .82], ph);
      builder.tri(p1L, p1R, p2R, colMid);
      if (builder.setSway) builder.setSway([.42, .82, .82], ph);
      builder.tri(p1L, p2R, p2L, colMid);
      if (builder.setSway) builder.setSway([.82, .82, 1.0], ph);
      builder.tri(p2L, p2R, tip, colTip);
      builder.tri(p2R, p2L, tip, colTip);
    }
  }

  // Keep all trails, ruins, relics, campfire, sundial, steles, and POIs free of accidental rocks/trees.
  // The first tracks start in the open east of the tower steps. The route
  // passes west of the flag posts, east of the broken cart, then by the dial.
  const pilgrimPath = [
    [-8.0,-76],[-1.0,-88],[4.5,-106],[4.0,-124,1],[4.0,-138],
    [8.5,-160],[16.0,-186,1],[22.0,-210],[22.0,-226],[14.0,-244,1],
    [2.0,-256],[-10.5,-264],[2.0,-278],[14.0,-292,1],[20.5,-301]
  ].map(([x,z,marker])=>({x,z,marker:!!marker}));
  function nearPilgrimPath(x,z,radius){
    for(let i=1;i<pilgrimPath.length;i++){
      const a=pilgrimPath[i-1],b=pilgrimPath[i];
      if(z>Math.max(a.z,b.z)+radius||z<Math.min(a.z,b.z)-radius)continue;
      const dx=b.x-a.x,dz=b.z-a.z;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
      if(Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<radius)return true;
    }
    return false;
  }
  const clearings = [
    [-8,-445,8.0],[-8.65,-454.1,4.5],[-8.5,-459,4.5],[-9.0,-463,5.0],
    [0, 30, 7.0], [-16, -78, 8.0], [-16, -82.4, 7.2], [22, -304, 8.5],
    [6, -362, 7.0], [-10, -508, 9.0], [-6, -18, 4.5], [10, -8, 3.5],
    [-14, 6, 5.5], [12, 6, 5.8], [-12, -264, 4.8], [-18, -234, 4.0], [4, -136, 5.5],
    [22, -218, 5.0], [-16, -278, 5.0], [16, -452, 5.0], [6, -432, 4.0],
    [-34, -225, 16.0], [-36, -46, 5.5], [32, -210, 5.0], [-42, -454, 5.5],
    [-28, -44, 4.0], [20, -46, 4.0], [-34, -206, 4.0], [26, -452, 4.0]
  ];
  const clear = (x, z, pad = 0) => clearings.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + pad);

  const grassPatches = [];
  const pinePositions = [];
  for (let i = 0; i < 88; i++) {
    const side = i % 2 ? -1 : 1;
    const z = -126 + hash(i, 88) * 185;
    const x = valleyAxis(z) + side * (16 + 52 * hash(i, 87));
    if (!clear(x, z, 2.5) && !nearPilgrimPath(x,z,3.6) && Math.abs(z + 46) > 5.5) pinePositions.push([x, z, 2.8 + hash(i, 89) * 2.6, i + 30]);
  }
  for (let i = 0; i < 290; i++) {
    const z = -525 + hash(i, 113) * 568;
    const w = corridorWidth(z);
    const offset = (hash(i, 114) - 0.5) * Math.min(120, w * 1.5);
    const x = valleyAxis(z) + offset;
    if (clear(x, z, 0.5) || nearPilgrimPath(x,z,1.5)) continue;
    if (z > -385 && z < -340 && Math.abs(x - 6) < 4.5) continue;
    const snow = snowCover(x, z), tundra = tundraCover(x, z), gobi = gobiCover(x, z);
    if (snow > 0.72 && hash(i, 119) > 0.25) continue;
    const kind = snow > 0.42 ? 'alpine' : tundra > 0.28 ? 'tundra' : gobi > 0.45 ? 'gobi' : 'desert';
    const scale = (0.9 + hash(i, 117) * 0.9) * (kind === 'alpine' ? 1.15 : 1);
    grassPatches.push({ x, z, scale, seed: i + 200, kind, r: 0.75 * scale });
  }

  function build(builder) {
    terrainGrid(builder);
    ground = new SurfaceGrid(builder.data);
    const plateaus = [
      [-98,-330,28,42,24], [ 96,-352,32,38,28], [-92,-438,26,38,22],
      [-125,-488,42,38,34], [116,-502,44,36,38], [168,-400,56,58,44],
      [-178,-368,54,62,46],[-88,-585,48,42,38], [ 32,-620,58,40,52],
      [165,-600,68,64,58], [-190,-605,76,68,62], [240,-275,60,58,48],
      [-245,-340,64,62,52], [285,-720,88,82,72], [-300,-740,92,86,76]
    ];
    plateaus.forEach(([x,z,w,d,h], i) => mesa(builder,x,z,w,d,h,400 + i));
    for (let i = 0; i < 820; i++) {
      const z = -542 + hash(i, 51) * 590;
      const x = valleyAxis(z) + (hash(i, 50) - 0.5) * 190;
      if (clear(x,z)) continue;
      const snow = snowCover(x,z), gobi = gobiCover(x,z), tundra = tundraCover(x,z);
      if (snow < 0.22 && gobi < 0.45 && tundra < 0.25 && hash(i, 59) > 0.28) continue;
      const outer = Math.abs(x - valleyAxis(z)) > corridorWidth(z) * 0.55;
      const r = 0.16 + Math.pow(hash(i, 54), 2.1) * (outer ? 3.2 : 0.48);
      if (nearPilgrimPath(x,z,r+1.5)) continue;
      rock(builder,x,z,r,i+82,snow,gobi,tundra);
      if (gobi > 0.65 && r > 0.6) {
        rock(builder,x + r * 1.24,z + r * 0.55,r * 0.36,i+502,snow,gobi,tundra);
      }
    }
    for (const [x, z, size, seed] of pinePositions) {
      if (height(x, z) < 42) pineTrunk(builder, x, z, size, seed);
    }
  }

  function buildFoliage(builder) {
    for (const [x, z, size, seed] of pinePositions) {
      if (height(x, z) < 42) pineCanopy(builder, x, z, size, seed);
    }
    for (const gp of grassPatches) {
      buildTuft(builder, gp.x, gp.z, gp.scale, gp.seed, gp.kind);
    }
    if (builder.setSway) builder.setSway(0, 0);
  }

  window.TracesTerrain = {height:groundHeight, build, buildFoliage, SurfaceGrid, grassPatches, snowCover, gobiCover, corridorWidth, pilgrimPath};
})();
