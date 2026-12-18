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

  function rawHeight(x, z) {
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

  // Carved terrace pads: the desert astronomical arena is cut level into the dune so its
  // stepped plinth, the 8 perimeter columns and the armillary rings all share one datum.
  // Without this the western sand ridge rises through the arena floor and buries the steps.
  const pads = [
    [-34, -225, 19.5, 33, rawHeight(-34, -225) - 0.55],
    [-10, -508, 6.8, 11, rawHeight(-10, -508)]
  ];
  function height(x, z) {
    let h = rawHeight(x, z);
    for (let i = 0; i < pads.length; i++) {
      const [px, pz, r0, r1, padLevel] = pads[i];
      const d = Math.hypot(x - px, z - pz);
      if (d < r1) h = padLevel + (h - padLevel) * smooth(r0, r1, d);
    }
    return h;
  }

  function mixColor(a, b, amount) {
    const t = clamp(amount);
    return [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t);
  }
  function hex(rgb, offset = 0) {
    return '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v + offset))).toString(16).padStart(2, '0')).join('');
  }

  // Sample terrain elevation across an object's full footprint so rocks, mesas & trees never float on steep slopes.
  function sampleFootprint(x, z, rx, rz, samples = 8) {
    const centerY = height(x, z);
    let minY = centerY, maxY = centerY;
    for (let i = 0; i < samples; i++) {
      const a = TAU * i / samples;
      const ca = Math.cos(a), sa = Math.sin(a);
      const h1 = height(x + ca * rx, z + sa * rz);
      const h2 = height(x + ca * rx * 0.55, z + sa * rz * 0.55);
      if (h1 < minY) minY = h1;
      if (h1 > maxY) maxY = h1;
      if (h2 < minY) minY = h2;
      if (h2 > maxY) maxY = h2;
    }
    return { minY, maxY, centerY };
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

    const highRidge = smooth(18, 42, y);
    const windwardIce = smooth(0.18, 0.55, -nx * 0.7 - nz * 0.7) * smooth(0.55, 0.85, macro);
    const snowPowder = mixColor([170, 204, 232], [242, 247, 252], grain * 0.72 + micro * 0.28);
    const snowPacked = mixColor(snowPowder, [188, 220, 240], windwardIce * 0.45);
    const snowTint = mixColor(snowPacked, [248, 241, 232], highRidge * 0.42);
    const exposed = smooth(0.44, 1.06, steep + grain * 0.22);
    const alpineRock = mixColor([76, 94, 118], [124, 140, 158], grain * 0.7 + micro * 0.3);
    const alpine = mixColor(snowTint, alpineRock, exposed);

    const moss = mixColor([104, 126, 98], [172, 152, 102], grain * 0.65 + macro * 0.35);

    const crest = 0.5 + 0.5 * Math.cos(x * 0.14 + z * 0.11 + 1.9 * Math.sin(z * 0.042));
    const slipFace = clamp((-nx * 0.65 - nz * 0.75) * 0.5 + 0.5);
    const sandTrough = mixColor([184, 114, 72], [216, 150, 90], slipFace);
    const sandCrest = mixColor([238, 188, 118], [252, 218, 144], crest * 0.62 + grain * 0.38);
    const sand = mixColor(sandTrough, sandCrest, 0.32 + 0.68 * (crest * 0.54 + macro * 0.46));
    const redSand = mixColor(sand, [196, 124, 90], smooth(-185, -145, -z) * 0.58);

    const strataPhase = y * 0.52 + macro * 2.5 + Math.sin(x * 0.045 - z * 0.035) * 0.75;
    const sWave1 = 0.5 + 0.5 * Math.sin(strataPhase * 2.4);
    const sWave2 = 0.5 + 0.5 * Math.cos(strataPhase * 4.9 + 1.1);
    const canyonBandA = mixColor([150, 96, 82], [218, 168, 120], sWave1);
    const canyonBandB = mixColor([128, 94, 96], [216, 186, 150], sWave2);
    const canyonStrata = mixColor(canyonBandA, canyonBandB, grain);
    const cliffWeight = smooth(0.36, 0.94, steep);

    const springTint = 1 - smooth(3, 13, Math.hypot(x + 10, z + 508));
    const gravelBase = mixColor([127, 108, 93], [184, 157, 127], grain * 0.62 + micro * 0.38);
    const blownOchre = mixColor(gravelBase, [203, 168, 124], smooth(0.48, 0.78, macro) * 0.48);
    const springSilt = mixColor(blownOchre, [167, 151, 128], springTint * 0.48);
    const gobiCol = mixColor(springSilt, canyonStrata, cliffWeight * 0.84);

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
    constructor(vertices,takePositions=false) {
      this.cells=new Map();
      const coords=vertices.positions||vertices,stride=vertices.positions?3:9,size=vertices.length/3;
      // Cells contain offsets, so faces shared by neighboring cells exist just once.
      const table=this.faces=takePositions&&vertices.positions?coords.subarray(0,size):new Float64Array(size);
      for(let face=0,i=0;face<size;face+=9,i+=stride*3){
        const b=i+stride,c=b+stride;
        const x=coords[i],y=coords[i+1],z=coords[i+2];
        const bx=coords[b],by=coords[b+1],bz=coords[b+2];
        const cx=coords[c],cy=coords[c+1],cz=coords[c+2];
        table[face]=x;table[face+1]=y;table[face+2]=z;
        table[face+3]=bx-x;table[face+4]=by-y;table[face+5]=bz-z;
        table[face+6]=cx-x;table[face+7]=cy-y;table[face+8]=cz-z;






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
        const a=this.faces;
        for (const j of faces) {
          const ax=a[j],ay=a[j+1],az=a[j+2],ex=a[j+3],ey=a[j+4],ez=a[j+5],fx=a[j+6],fy=a[j+7],fz=a[j+8];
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

  function faceN(a, b, c) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    return [nx / l, ny / l, nz / l];
  }
  function normAdd(u, v) {
    const nx = u[0] + v[0], ny = u[1] + v[1], nz = u[2] + v[2];
    const l = Math.hypot(nx, ny, nz) || 1;
    return [nx / l, ny / l, nz / l];
  }

  // High-detail sculpted mesas (20 sides x 13 mineral strata bands) with deep flared talus foundation so NO edge ever floats!
  function mesa(builder, x, z, w, d, h, seed) {
    const sides = 20;
    const fp = sampleFootprint(x, z, w * 1.40, d * 1.40, 16);
    const y = fp.centerY - Math.min(5, h * 0.34);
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
      [136, 94, 84],
      [148,104, 92],[176,122, 96],[196,138,104],[152,102, 94],
      [214,168,128],[172,114, 94],[144,102, 98],[204,152,114],
      [220,174,134],[182,126,100],[208,162,126]
    ];
    // Deep flared talus foundation ring sunk well below the lowest perimeter terrain elevation (fixes 14m-18m slope overhangs!)
    const skirtDepth = Math.max(6.0, h * 0.20);
    const foundationRing = shape.map(([dx, dz]) => {
      const vx = x + dx * 1.44, vz = z + dz * 1.44;
      const vy = Math.min(fp.minY, height(vx, vz), y - 2.0) - skirtDepth;
      return [vx, vy, vz];
    });
    const arid=z<-355,tilt=arid?(hash(seed,633)-.5)*.36:.10;
    const ochre=arid?(hash(seed,61)-.5)*30:0;
    if(arid)for(const c of pigments){c[0]+=ochre;c[1]+=ochre*.5;c[2]-=ochre*.52;}
    const rings = [
      foundationRing,
      ...bands.map(([scale, level]) => shape.map(([dx, dz, variation]) => {
        const vx = x + dx * scale + level * w * tilt, vz = z + dz * scale;
        let vy = y + h * (level + (variation - 0.5) * (arid?.106:.065) + (arid?Math.sin(dx*.22+level*2)*.023:0));
        // On the lower rim ring, gently follow low ground so talus flows organically into steep hillsides
        if (level === 0) vy = Math.min(vy, height(vx, vz) + 1.4);
        return [vx, vy, vz];
      }))
    ];
    const useSmooth = typeof builder.triSmooth === 'function';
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

  // Deeply-anchored sculpted rock/boulder/hoodoo builder:
  // Every perimeter skirt vertex drops -2.5m..-6m below min terrain height across the rock's footprint -> ZERO floating rocks!
  function buildRockBody(builder, x, z, r, seed, snow, gobi, tundra, isSatellite = false) {
    const fp = sampleFootprint(x, z, r * 1.32, r * 1.20, 8);
    const slopeSpan = fp.maxY - fp.minY;
    // Embed rock body naturally into hillside slope so it reads as emerging bedrock rather than perched on top
    const bodyY = Math.min(fp.centerY - r * 0.12, fp.minY + Math.max(r * 0.30, slopeSpan * 0.44));
    const skirtDepth = Math.max(2.6, r * 1.15, slopeSpan * 0.85);
    const angle = hash(seed, 2) * TAU;
    const isHoodoo = !isSatellite && snow < 0.35 && tundra < 0.35 && r > 0.82 && hash(seed, 19) > 0.32;
    const sides = isSatellite ? 8 : (r > 0.65 ? 12 : 10);

    // Biome-harmonized stratified mineral rock palettes
    const pal = snow > 0.50
      ? { skirt: [62, 78, 96], low: [76, 94, 114], mid: [96, 118, 138], hi: [122, 142, 160], cap: [232, 242, 250] }
      : tundra > 0.42
      ? { skirt: [82, 88, 78], low: [98, 104, 92], mid: [118, 126, 108], hi: [138, 144, 120], cap: [152, 158, 124] }
      : gobi > 0.50
      ? { skirt: [106, 76, 70], low: [126, 88, 80], mid: [156, 110, 94], hi: [192, 142, 110], cap: [206, 162, 126] }
      : { skirt: [148, 104, 72], low: [172, 122, 82], mid: [200, 148, 98], hi: [224, 174, 118], cap: [238, 196, 138] };

    const rise = isHoodoo
      ? r * (0.95 + hash(seed, 1) * 0.85)
      : r * (0.48 + hash(seed, 1) * 0.58);

    // Sculpted vertical profile: [radialScale, heightFrac, colorKey]
    const profile = isHoodoo
      ? [
          [1.36, -1.0, 'skirt'], // Deep buried talus foundation
          [1.14, 0.08, 'low'],   // Flared scree plinth
          [0.82, 0.30, 'low'],   // Wind-scoured saltation pinch
          [0.94, 0.56, 'mid'],   // Overhanging sandstone stratum
          [0.86, 0.78, 'hi'],    // Upper beveled ledge
          [0.62, 0.96, 'cap']    // Flat eroded hoodoo rim
        ]
      : [
          [1.34, -1.0, 'skirt'], // Deep buried bedrock skirt
          [1.10, 0.10, 'low'],   // Embedded grounded shoulder
          [0.95, 0.42, 'mid'],   // Faceted chiseled rock wall
          [0.74, 0.74, 'hi'],    // Beveled upper fracture plane
          [0.44, 0.94, 'cap']    // Crown ridge
        ];

    const rads = Array.from({ length: sides }, (_, i) => {
      const t = angle + TAU * i / sides;
      // Organic angular rock faceting (2-lobe + 3-lobe asymmetry + deterministic fracture jitter)
      const asym = 0.82 + 0.16 * Math.sin(i * 2 + seed) + 0.10 * Math.cos(i * 3 - seed * 1.3);
      const jitter = 0.84 + 0.30 * hash(seed + 4, i);
      const rx = r * asym * jitter;
      const rz = r * asym * jitter * (0.76 + 0.18 * hash(seed + 13, 0));
      return [Math.cos(t) * rx, Math.sin(t) * rz, hash(seed + 7, i)];
    });

    const tiltX = (hash(seed + 15, 1) - 0.5) * r * 0.24;
    const tiltZ = (hash(seed + 15, 2) - 0.5) * r * 0.24;

    const rings = profile.map(([sc, hFrac], pIdx) => rads.map(([dx, dz], i) => {
      const vx = x + dx * sc + (hFrac > 0 ? tiltX * hFrac : 0);
      const vz = z + dz * sc + (hFrac > 0 ? tiltZ * hFrac : 0);
      if (hFrac < 0) {
        // Deep foundation ring guaranteed below EVERY terrain vertex around the perimeter!
        const vy = Math.min(fp.minY, height(vx, vz), bodyY - 0.5) - skirtDepth;
        return [vx, vy, vz];
      }
      const stepJitter = (hash(seed + 10 + pIdx * 5, i) - 0.5) * (isHoodoo ? 0.08 : 0.14);
      let vy = bodyY + rise * Math.max(0.02, hFrac + stepJitter);
      if (pIdx === 1) vy = Math.min(vy, height(vx, vz) + r * 0.26);
      return [vx, vy, vz];
    }));

    for (let k = 1; k < rings.length; k++) {
      const lo = rings[k - 1], hi = rings[k];
      const col = pal[profile[k][2]];
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        const tone = (rads[i][2] - 0.5) * 18;
        // Distinct sedimentary stripe darkening on hoodoo waist
        const strataBias = (gobi>.5?(hash(seed,47)-.5)*26:0)+(isHoodoo && k === 2 ? -14 : (isHoodoo && k === 4 ? 10 : 0));
        builder.tri(lo[i], hi[i], hi[j], hex(col, tone + strataBias));
        builder.tri(lo[i], hi[j], lo[j], hex(col, tone + strataBias - 5));
      }
    }

    const topRing = rings[rings.length - 1];
    const crown = [x + tiltX + r * 0.06, bodyY + rise * (isHoodoo ? 1.02 : 1.08), z + tiltZ - r * 0.05];
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const tone = (rads[i][2] - 0.5) * 14;
      builder.tri(crown, topRing[j], topRing[i], hex(pal.cap, tone + 6));
    }

    // Sculpted rounded snowdrift cap resting cleanly on upper facets of snowfield boulders!
    if (snow > 0.50 && r > 0.26) {
      const shoulder = rings[rings.length - 2];
      const capRim = shoulder.map((p, i) => {
        const topP = topRing[i];
        return [
          p[0] * 0.42 + topP[0] * 0.58,
          p[1] * 0.35 + topP[1] * 0.65 + r * 0.05,
          p[2] * 0.42 + topP[2] * 0.58
        ];
      });
      const snowPeak = [crown[0] - r * 0.04, crown[1] + r * (0.14 + 0.06 * hash(seed, 31)), crown[2] + r * 0.04];
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        const sCol = i % 2 ? '#eaf4fa' : '#d6e9f4';
        const edgeCol = i % 2 ? '#c4ddec' : '#b8d3e4';
        builder.tri(capRim[i], topRing[i], topRing[j], edgeCol);
        builder.tri(capRim[i], topRing[j], capRim[j], edgeCol);
        builder.tri(snowPeak, capRim[j], capRim[i], sCol);
      }
    }
  }

  // Sculpted natural boulder & stratified outcrop cluster (replaces old crude 50-tri blobs).
  function rock(builder, x, z, r, seed, snow, gobi, tundra) {
    buildRockBody(builder, x, z, r, seed, snow, gobi, tundra, false);
    // Nest 1-2 half-buried scree/talus companion boulders around medium & large outcrops for natural silhouette!
    if (r > 0.48) {
      const a1 = hash(seed, 41) * TAU;
      const d1 = r * (0.92 + 0.35 * hash(seed, 42));
      const sx1 = x + Math.cos(a1) * d1, sz1 = z + Math.sin(a1) * d1;
      if (!clear(sx1, sz1) && !nearPilgrimPath(sx1, sz1, r * 0.55 + 1.2)) {
        buildRockBody(builder, sx1, sz1, r * (0.38 + 0.16 * hash(seed, 43)), seed + 701, snow, gobi, tundra, true);
      }
    }
    if (r > 1.25) {
      const a2 = hash(seed, 41) * TAU + 2.35;
      const d2 = r * (1.05 + 0.30 * hash(seed, 44));
      const sx2 = x + Math.cos(a2) * d2, sz2 = z + Math.sin(a2) * d2;
      if (!clear(sx2, sz2) && !nearPilgrimPath(sx2, sz2, r * 0.45 + 1.2)) {
        buildRockBody(builder, sx2, sz2, r * (0.30 + 0.15 * hash(seed, 45)), seed + 919, snow, gobi, tundra, true);
      }
    }
  }

  // Sculpted 3-segment curved bark pine trunk with 6 flared snow-sunk roots, root snowdrifts & lower branch limbs.
  function pineTrunk(builder, x, z, size, seed) {
    const fp = sampleFootprint(x, z, size * 0.38, size * 0.38, 6);
    const base = fp.centerY;
    const trunkBot = fp.minY - Math.max(0.95, size * 0.32);
    const leanX = (hash(seed, 11) - 0.5) * size * 0.16;
    const leanZ = (hash(seed, 12) - 0.5) * size * 0.16;
    const sides = 10;
    const levels = [
      [trunkBot, 0.21 * size, 0, 0],
      [base + size * 0.22, 0.155 * size, leanX * 0.18, leanZ * 0.18],
      [base + size * 0.96, 0.105 * size, leanX * 0.55, leanZ * 0.55],
      [base + size * 1.95, 0.044 * size, leanX, leanZ]
    ];
    const barkCols = ['#4b3d34', '#5c4b3f', '#3f322a', '#53443a'];
    const rings = levels.map(([ly, rad, ox, oz], lv) => Array.from({ length: sides }, (_, i) => {
      const a = TAU * i / sides + seed * 0.4 + lv * 0.08;
      const flute = 1 + (lv <= 1 ? 0.14 : 0.06) * Math.sin(i * 3 + seed);
      return [x + ox + Math.cos(a) * rad * flute, ly, z + oz + Math.sin(a) * rad * flute];
    }));
    for (let lv = 1; lv < rings.length; lv++) {
      const lo = rings[lv - 1], hi = rings[lv];
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        const col = barkCols[(i + lv) % barkCols.length];
        builder.quad(lo[i], hi[i], hi[j], lo[j], col);
      }
    }
    // 6 flared gnarled root buttresses sunk deeply into sloped snow
    for (let i = 0; i < 6; i++) {
      const a = TAU * i / 6 + seed * 0.55 + (hash(seed, i + 20) - 0.5) * 0.28;
      const spread = size * (0.26 + 0.10 * hash(seed + 1, i));
      const rx = x + Math.cos(a) * spread, rz = z + Math.sin(a) * spread;
      const ry = height(rx, rz) - 0.55;
      const midX = x + Math.cos(a) * spread * 0.55, midZ = z + Math.sin(a) * spread * 0.55;
      const midY = Math.max(ry + 0.35, base + size * 0.08);
      builder.beam([x + Math.cos(a) * size * 0.08, base + size * 0.34, z + Math.sin(a) * size * 0.08], [midX, midY, midZ], size * 0.092, '#483b32');
      builder.beam([midX, midY, midZ], [rx, ry, rz], size * 0.072, '#3d3129');
    }
    // Subtle sculpted snow-drift mound embracing the trunk collar
    const collarSides = 8;
    const collarOut = Array.from({ length: collarSides }, (_, i) => {
      const a = TAU * i / collarSides + seed;
      const r = size * (0.34 + 0.08 * hash(seed + 5, i));
      const cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r;
      return [cx, height(cx, cz) - 0.18, cz];
    });
    const collarIn = Array.from({ length: collarSides }, (_, i) => {
      const a = TAU * i / collarSides + seed;
      const r = size * 0.16;
      return [x + Math.cos(a) * r, base + size * 0.14, z + Math.sin(a) * r];
    });
    for (let i = 0; i < collarSides; i++) {
      const j = (i + 1) % collarSides;
      builder.quad(collarOut[i], collarIn[i], collarIn[j], collarOut[j], i % 2 ? '#e2f0f8' : '#cee2ee');
    }
    // 6 stout inner woody branch limbs visible beneath the lower snow-laden boughs
    for (let i = 0; i < 6; i++) {
      const a = TAU * i / 6 + seed * 0.9;
      const bh = base + size * (0.48 + (i % 2) * 0.34);
      const blen = size * (0.34 + 0.08 * hash(seed + 7, i));
      builder.beam(
        [x + leanX * 0.25, bh + size * 0.08, z + leanZ * 0.25],
        [x + leanX * 0.25 + Math.cos(a) * blen, bh - size * 0.08, z + leanZ * 0.25 + Math.sin(a) * blen],
        size * 0.044, '#3e322a'
      );
    }
  }

  // Lush 7-tier sculpted alpine conifer canopy:
  // Distinct volumetric 3D drooping bough clusters with deep evergreen needle undersides + thick rounded sculptural snowcaps!
  function pineCanopy(builder, x, z, size, seed) {
    const base = height(x, z);
    const leanX = (hash(seed, 11) - 0.5) * size * 0.16;
    const leanZ = (hash(seed, 12) - 0.5) * size * 0.16;
    const tiers = 7;
    const bigTree = size > 3.9;
    const needles = ['#223d40', '#2b4c4d', '#355c5a', '#1e3639'];
    const needlesHi = ['#335a58', '#3e6864', '#2c4f4f', '#3a625f'];
    const snowTop = ['#eef7fc', '#e2f0f8', '#d5e8f4'];
    const snowSide = ['#c7dfee', '#bad5e6', '#d1e5f2'];

    for (let level = 0; level < tiers; level++) {
      const tLvl = level / (tiers - 1);
      // Smoothly tapered natural alpine silhouette (full lower skirts -> graceful slender summit)
      const tierY = base + size * (0.46 + level * 0.34 + (hash(seed+71,level)-.5)*.09);
      const cx = x + leanX * (0.2 + 0.85 * tLvl);
      const cz = z + leanZ * (0.2 + 0.85 * tLvl);
      const tierRadius = size * ((.70+.14*hash(seed,216)) * Math.pow(1 - tLvl * .815, 1.03) + .073);
      const boughs = Math.max(6, Math.round((bigTree ? 10 : 8) - tLvl * 3.2));
      const wIn = 0.10 + tLvl * 0.45;
      const wMid = 0.26 + tLvl * 0.52;
      const wOut = 0.42 + tLvl * 0.56;

      for (let i = 0; i < boughs; i++) {
        const jitterA = (hash(seed + level * 13, i) - 0.5) * (TAU / boughs) * 0.42;
        const a = TAU * i / boughs + seed * 1.13 + level * 0.52 + jitterA;
        const ca = Math.cos(a), sa = Math.sin(a);
        const px = -sa, pz = ca; // Perpendicular tangent for 3D bough width
        const len = tierRadius * (0.82 + 0.34 * hash(seed + level * 7 + 3, i));
        const halfW = len * (0.39 + 0.095 * (1 - tLvl));
        const droopMid = len * (0.12 + 0.08 * hash(seed + level * 5, i));
        const droopTip = len * (0.34 + 0.16 * hash(seed + level * 9, i));
        const thick = size * (0.095 - tLvl * 0.038);
        const snowThick = size * (0.085 - tLvl * 0.028) * (0.93 + 0.28 * hash(seed + 17, i + level) + .14*ca);

        const ph = seed * 0.7 + level * 0.4 + i * 0.25;
        const nCol = tLvl > 0.5 ? needlesHi[(i + level) % 4] : needles[(i + level) % 4];
        const nDark = needles[(i + level + 1) % 4];
        const sTop = snowTop[(i + level) % 3];
        const sEdge = snowSide[(i + level) % 3];

        // Core bough spine: root -> mid arch -> drooping tip
        const r0 = [cx + ca * size * 0.06, tierY + thick * 0.6, cz + sa * size * 0.06];
        const mC = [cx + ca * len * 0.54, tierY - droopMid, cz + sa * len * 0.54];
        const tC = [cx + ca * len, tierY - droopTip, cz + sa * len];

        // Volumetric evergreen needle body (splayed feathered side-fronds + dark underside keel)
        const rL = [r0[0] + px * halfW * 0.42, r0[1] - thick * 0.45, r0[2] + pz * halfW * 0.42];
        const rR = [r0[0] - px * halfW * 0.42, r0[1] - thick * 0.45, r0[2] - pz * halfW * 0.42];
        const mL = [mC[0] + px * halfW, mC[1] - thick * 0.55, mC[2] + pz * halfW];
        const mR = [mC[0] - px * halfW, mC[1] - thick * 0.55, mC[2] - pz * halfW];
        const mBot = [mC[0], mC[1] - thick * 1.15, mC[2]];
        const tL = [tC[0] - ca * len * 0.14 + px * halfW * 0.58, tC[1] + thick * 0.08, tC[2] - sa * len * 0.14 + pz * halfW * 0.58];
        const tR = [tC[0] - ca * len * 0.14 - px * halfW * 0.58, tC[1] + thick * 0.08, tC[2] - sa * len * 0.14 - pz * halfW * 0.58];
        const tBot = [tC[0], tC[1] - thick * 0.35, tC[2]];

        // Sculpted domed 3D snow-cushion pillow resting ON TOP of each bough!
        const sRoot = [r0[0] + ca * len * 0.06, r0[1] + snowThick * 0.95, r0[2] + sa * len * 0.06];
        const sMid = [mC[0], mC[1] + snowThick * 1.12, mC[2]];
        const sMidL = [mC[0] + px * halfW * 0.86, mC[1] + snowThick * 0.25, mC[2] + pz * halfW * 0.86];
        const sMidR = [mC[0] - px * halfW * 0.86, mC[1] + snowThick * 0.25, mC[2] - pz * halfW * 0.86];
        const sTip = [tC[0] + ca * len * 0.04, tC[1] + snowThick * 0.38, tC[2] + sa * len * 0.04];

        // 1) Evergreen needle underside & splayed frond wings
        if (builder.setSway) builder.setSway([wIn, wMid, wMid], ph);
        builder.tri(rL, mBot, mL, nDark);
        builder.tri(rR, mR, mBot, nDark);
        builder.tri(rL, mL, sMidL, nCol);
        builder.tri(rR, sMidR, mR, nCol);
        if (builder.setSway) builder.setSway([wMid, wOut, wOut], ph);
        builder.tri(mL, mBot, tBot, nDark);
        builder.tri(mR, tBot, mBot, nDark);
        builder.tri(mL, tL, sMidL, nCol);
        builder.tri(mR, sMidR, tR, nCol);
        builder.tri(tL, tBot, sTip, nCol);
        builder.tri(tR, sTip, tBot, nCol);

        // 2) Thick rounded sculptural snowcap pillow on top of the bough
        if (builder.setSway) builder.setSway([wIn, wMid, wMid], ph);
        builder.tri(sRoot, sMid, sMidL, sTop);
        builder.tri(sRoot, sMidR, sMid, sTop);
        builder.tri(sRoot, sMidL, rL, sEdge);
        builder.tri(sRoot, rR, sMidR, sEdge);
        if (builder.setSway) builder.setSway([wMid, wOut, wOut], ph);
        builder.tri(sMid, sTip, sMidL, sTop);
        builder.tri(sMid, sMidR, sTip, sTop);
        builder.tri(sMidL, sTip, tL, sEdge);
        builder.tri(sMidR, tR, sTip, sEdge);
      }
    }

    // Sculpted snow-laden conifer summit spire crown
    const topY = base + size * (0.41 + (tiers-1)*0.34);
    const tx = x + leanX * 1.05, tz = z + leanZ * 1.05;
    const crownR = size * (.21+.052*hash(seed,351)), crownH = size * (.39+.26*hash(seed,81));
    const apex = [tx + leanX * 0.24 + size*.033, topY + crownH, tz + leanZ * 0.12];
    const cSides = 8;
    const cBase = Array.from({ length: cSides }, (_, i) => {
      const a = TAU * i / cSides + seed;
      const r = crownR * (0.85 + 0.25 * hash(seed + 91, i));
      return [tx + Math.cos(a) * r, topY - size * (0.12+0.13*hash(i,seed)), tz + Math.sin(a) * r];
    });
    const cMid = Array.from({ length: cSides }, (_, i) => {
      const a = TAU * i / cSides + seed + 0.2;
      const r = crownR * (.34+.18*hash(seed+13,i));
      return [tx + Math.cos(a) * r, topY + crownH * 0.45, tz + Math.sin(a) * r];
    });
    for (let i = 0; i < cSides; i++) {
      const j = (i + 1) % cSides;
      if (builder.setSway) builder.setSway([0.92, 0.78, 0.78], seed * 0.7);
      builder.tri(apex, cMid[j], cMid[i], i % 2 ? '#f0f8fd' : '#dcebf6');
      if (builder.setSway) builder.setSway([0.78, 0.65, 0.65], seed * 0.7);
      builder.tri(cMid[i], cMid[j], cBase[j], i % 2 ? '#cfe3f0' : '#bcd5e8');
      builder.tri(cMid[i], cBase[j], cBase[i], i%2===0?'#4b7376':'#8eb4c0');
    }
  }

  // Biome-bespoke sculpted secondary foliage:
  // Alpine sedge + dwarf juniper, Tundra heather + steppe grass, Desert feather-grass plumes, Gobi sagebrush scrub.
  // Every individual blade/twig root samples local height(bx, bz) - 0.09 so ZERO blades float on slopes!
  function buildTuft(builder, x, z, scale, seed, modeKind) {
    const palettes = {
      alpine: { base: ['#2e4844', '#395750', '#44635a'], mid: ['#4e7062', '#608370', '#739682'], tip: ['#98bcae', '#b9d4c7', '#dceef2'] },
      tundra: { base: ['#526040', '#636d48', '#706844'], mid: ['#7c8c58', '#969c64', '#b49e62'], tip: ['#b8c074', '#d4c078', '#c68d68'] },
      desert: { base: ['#7d643c', '#8e7346', '#705834'], mid: ['#ad8e50', '#c7a65e', '#9c8048'], tip: ['#d8bb72', '#ecd088', '#cfa966'] },
      gobi:   { base: ['#5e4d38', '#6e5b42', '#544534'], mid: ['#7d7c5c', '#928c66', '#6e7358'], tip: ['#a8ae86', '#c2be8e', '#99a382'] }
    }[modeKind];

    const isWoodyScrub = (modeKind === 'gobi' && seed % 2 === 0) || (modeKind === 'alpine' && seed % 3 === 0) || (modeKind === 'tundra' && seed % 3 === 1);
    const blades = isWoodyScrub ? 12 : 16;

    // Gnarled woody twigs & clustered leaf-tufts for Gobi sagebrush, Tundra heather & Alpine dwarf-juniper
    if (isWoodyScrub) {
      const twigs = 7;
      const woodCol = modeKind === 'gobi' ? '#63503e' : (modeKind === 'alpine' ? '#4a3d34' : '#6c5a44');
      for (let t = 0; t < twigs; t++) {
        const a = TAU * t / twigs + hash(seed + 19, t) * 0.55;
        const ca = Math.cos(a), sa = Math.sin(a);
        const px = -sa, pz = ca;
        const len = (0.28 + 0.26 * hash(seed + 23, t)) * scale;
        const h = (0.26 + 0.24 * hash(seed + 29, t)) * scale;
        const bx = x + ca * 0.06 * scale, bz = z + sa * 0.06 * scale;
        const by = height(bx, bz) - 0.10;
        const tx = bx + ca * len, tz = bz + sa * len, ty = by + h;
        const tw = 0.024 * scale;
        const ph = seed * 0.7 + t * 0.5;
        if (builder.setSway) builder.setSway([0, 0.35, 0.35], ph);
        builder.tri([bx - px * tw, by, bz - pz * tw], [bx + px * tw, by, bz + pz * tw], [tx, ty, tz], woodCol);
        // Leafy crown rosette at twig tip
        const rLeaf = (0.14 + 0.08 * hash(seed + 31, t)) * scale;
        const colM = palettes.mid[t % 3], colT = palettes.tip[t % 3];
        if (builder.setSway) builder.setSway([0.35, 0.72, 0.72], ph);
        builder.tri([tx, ty - 0.02 * scale, tz], [tx + ca * rLeaf + px * rLeaf * 0.7, ty + rLeaf * 0.55, tz + sa * rLeaf + pz * rLeaf * 0.7], [tx + ca * rLeaf - px * rLeaf * 0.7, ty + rLeaf * 0.55, tz + sa * rLeaf - pz * rLeaf * 0.7], colM);
        builder.tri([tx, ty + 0.02 * scale, tz], [tx - px * rLeaf * 0.85, ty + rLeaf * 0.82, tz - pz * rLeaf * 0.85], [tx + px * rLeaf * 0.85, ty + rLeaf * 0.82, tz + pz * rLeaf * 0.85], colT);
      }
    }

    // Lush arched multi-segment blades rooted individually to local slope height
    for (let i = 0; i < blades; i++) {
      const a = TAU * i / blades + hash(seed, i) * 0.52;
      const spread = (0.16 + 0.32 * hash(seed + 2, i)) * scale;
      const h = (0.36 + 0.38 * hash(seed + 5, i)) * scale * (modeKind === 'desert' ? 1.15 : 1.0);
      const w = (modeKind === 'desert' ? 0.042 : 0.048) * scale;
      const ox = (hash(seed + 11, i) - 0.5) * 0.32 * scale;
      const oz = (hash(seed + 13, i) - 0.5) * 0.32 * scale;
      const bx = x + ox, bz = z + oz;
      const by = height(bx, bz) - 0.09;
      const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
      const cx = Math.cos(a), cz = Math.sin(a);
      const droop = modeKind === 'desert' ? 0.08 * h : 0.04 * h;
      const p0L = [bx - px, by, bz - pz], p0R = [bx + px, by, bz + pz];
      const p1L = [bx + cx * spread * 0.36 - px * 0.72, by + h * 0.50, bz + cz * spread * 0.36 - pz * 0.72];
      const p1R = [bx + cx * spread * 0.36 + px * 0.72, by + h * 0.50, bz + cz * spread * 0.36 + pz * 0.72];
      const p2L = [bx + cx * spread * 0.78 - px * 0.32, by + h * 0.86, bz + cz * spread * 0.78 - pz * 0.32];
      const p2R = [bx + cx * spread * 0.78 + px * 0.32, by + h * 0.86, bz + cz * spread * 0.78 + pz * 0.32];
      const tip = [bx + cx * spread * 1.12, by + h - droop, bz + cz * spread * 1.12];
      const idx = (i + (seed % 3)) % 3;
      const colBase = palettes.base[idx], colMid = palettes.mid[idx], colTip = palettes.tip[idx];
      const ph = seed * 0.8 + i * 0.37;
      if (builder.setSway) builder.setSway([0, 0, 0.40], ph);
      builder.tri(p0L, p0R, p1R, colBase);
      if (builder.setSway) builder.setSway([0, 0.40, 0.40], ph);
      builder.tri(p0L, p1R, p1L, colBase);
      if (builder.setSway) builder.setSway([0.40, 0.40, 0.82], ph);
      builder.tri(p1L, p1R, p2R, colMid);
      if (builder.setSway) builder.setSway([0.40, 0.82, 0.82], ph);
      builder.tri(p1L, p2R, p2L, colMid);
      if (builder.setSway) builder.setSway([0.82, 0.82, 1.0], ph);
      builder.tri(p2L, p2R, tip, colTip);
      builder.tri(p2R, p2L, tip, colTip);
    }
  }

  // Keep all trails, ruins, relics, campfire, sundial, steles, and POIs free of accidental rocks/trees.
  // The first tracks start in the open east of the tower steps. The route
  // passes west of the flag posts, east of the broken cart, then by the dial.
  const pilgrimPath = [
    [-8.0,-76],[-1.0,-88],[4.5,-106],[4.0,-124,1],[4.0,-138],
    [5,-154,1],[-3,-168],[-11,-182,1],[-20,-204],[-22.7,-211.65,1],[-23,-216],[-30,-221],
    [-21,-228,1],[-14,-230],[8,-237.65,1],[32,-246],[28,-269,1],[22,-302]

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
    [-29,19,5],[-27,11,5],[-23,2,4],[-7,-11,5.5],[-15,-35.5,4.8],[-13.7,-28.4,2.5],
    [0, 30, 7.0], [-16, -78, 8.0], [-16, -82.4, 7.2], [22, -304, 8.5],
    [6, -362, 7.0], [-10, -508, 11.0], [-6, -18, 4.5], [10, -8, 3.5],
    [-14, 6, 5.5], [12, 6, 5.8], [-12, -264, 4.8], [-18, -234, 4.0], [4, -136, 5.5],
    [22, -218, 5.0], [-16, -278, 5.0], [16, -452, 5.0], [6, -432, 4.0],
    [-34, -225, 21.0], [-36, -46, 5.5], [32, -210, 5.0], [-42, -454, 5.5],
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
  pinePositions.push([-16.4,-10.6,3.25,420],[2.5,-13,3.67,421],[-19.5,-16,3.6,422],
    [-19,12,3.8,423],[-36.8,18,3.55,424],[-22,23.5,4.1,425],[-36,8,4.3,426]);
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
    builder.groundEnd = builder.data.length;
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
      // Keep the whole rock body (not just its centre) clear of structures.
      if (clear(x,z,4.2)) continue;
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
    for(const [x,z,r] of [[-13.2,-9.4,1.04],[-12.6,-9.9,.4],[-2,-10.4,.58],[-1.4,-9.9,.31]])rock(builder,x,z,r,Math.round(562+x),true,false,false);
    for (const [x, z, size, seed] of pinePositions) {
      if (height(x, z) < 42) pineTrunk(builder, x, z, size, seed);
    }
  }

  function buildFoliage(builder) {
    for (const [x, z, size, seed] of pinePositions) {
      if (height(x, z) < 42) pineCanopy(builder, x, z, size, seed);
    }
    for(const [x,z,k] of [[-12.35,-8.9,1.4],[-12,-9.4,.86],[-2.2,-9.7,1.3],[-3.7,-9.35,.81],[-11.35,-13,1.45]])buildTuft(builder,x,z,k,Math.round(29+x),'alpine');
    for (const gp of grassPatches) {
      buildTuft(builder, gp.x, gp.z, gp.scale, gp.seed, gp.kind);
    }
    if (builder.setSway) builder.setSway(0, 0);
  }

  window.TracesTerrain = {height:groundHeight, build, buildFoliage, SurfaceGrid, grassPatches, snowCover, gobiCover, corridorWidth, pilgrimPath};
})();

