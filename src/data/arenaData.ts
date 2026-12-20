import type {
  LightingMood,
  SeatData,
  SectionInfo,
  ShowDate,
  TierId,
  TierMeta,
} from '../types/booking';

export const SHOW_DATES: ShowDate[] = [
  {
    id: 'fri-nov14',
    label: 'FRI · NOV 14',
    date: 'Friday, Nov 14, 2026',
    time: '8:00 PM',
    doors: '6:30 PM',
    status: 'Selling Fast',
    themeColor: '#ff5eb8',
    accentHex: '#e8b878',
  },
  {
    id: 'sat-nov15',
    label: 'SAT · NOV 15',
    date: 'Saturday, Nov 15, 2026',
    time: '8:00 PM',
    doors: '6:30 PM',
    status: 'Low Availability',
    themeColor: '#b07dff',
    accentHex: '#f0b86c',
  },
  {
    id: 'sun-nov16',
    label: 'SUN · NOV 16',
    date: 'Sunday, Nov 16, 2026',
    time: '7:00 PM',
    doors: '5:30 PM',
    status: 'Added Date',
    themeColor: '#56b4ff',
    accentHex: '#e8b878',
  },
];

export const LIGHTING_MOODS: LightingMood[] = [
  {
    id: 'afterglow',
    name: 'Afterglow',
    primary: '#ff59b6',
    secondary: '#9c78ff',
    haze: '#c48eff',
    beamOpacity: 0.14,
  },
  {
    id: 'cobalt',
    name: 'Cobalt',
    primary: '#4da6ff',
    secondary: '#7ce0ff',
    haze: '#6fb5ff',
    beamOpacity: 0.15,
  },
  {
    id: 'amber',
    name: 'Encore',
    primary: '#ffae52',
    secondary: '#ff6e7f',
    haze: '#ffbf80',
    beamOpacity: 0.13,
  },
  {
    id: 'obsidian',
    name: 'House',
    primary: '#e8ecf5',
    secondary: '#b8c4d9',
    haze: '#cfd8e8',
    beamOpacity: 0.08,
  },
];

export const TIER_META: Record<TierId, TierMeta> = {
  floor: {
    id: 'floor',
    name: 'Floor Level',
    shortName: 'Floor',
    fromPrice: 320,
    maxPrice: 495,
    accentColor: '#f2b86d',
    seatBaseColor: '#484a52',
    description: 'Closest proximity flanking the runway catwalk & B-stage pod.',
    ribbonText: 'FLOOR VIP FROM $320',
  },
  lower: {
    id: 'lower',
    name: 'Lower Level',
    shortName: 'Lower',
    fromPrice: 185,
    maxPrice: 295,
    accentColor: '#d8dbe4',
    seatBaseColor: '#5c606a',
    description: 'Prime angled sightlines wrapping tightly around the bowl.',
    ribbonText: 'LOWER LEVEL FROM $185',
  },
  suite: {
    id: 'suite',
    name: 'Suite Level',
    shortName: 'Suite',
    fromPrice: 560,
    maxPrice: 780,
    accentColor: '#d48d59',
    seatBaseColor: '#6b4738',
    description: 'Private elevated boxes with lounge access & wide plush seating.',
    ribbonText: 'SUITE LEVEL FROM $560',
  },
  upper: {
    id: 'upper',
    name: 'Upper Level',
    shortName: 'Upper',
    fromPrice: 75,
    maxPrice: 145,
    accentColor: '#8aa4c2',
    seatBaseColor: '#3f4d5e',
    description: 'Full panoramic view of the stage rig, light beams & crowd energy.',
    ribbonText: 'UPPER LEVEL FROM $75',
  },
};

export const TIER_ORDER: TierId[] = ['floor', 'lower', 'suite', 'upper'];

// Stage focal point where seats generally face
export const STAGE_CENTER: [number, number, number] = [18, 4.2, 0];
export const MAIN_STAGE_SCREEN: [number, number, number] = [29, 7.2, 0];

/**
 * Deterministic pseudo-random generator for reproducible seat availability
 */
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Sample a true stadium rounded rectangle perimeter at normalized arc parameter u in [0, 1).
 * Returns position [x, z], outward normal [nx, nz], tangent [tx, tz], and total perimeter length.
 */
export interface PerimeterSample {
  x: number;
  z: number;
  nx: number;
  nz: number;
  tx: number;
  tz: number;
  angle: number;
}

export function getRoundedRectPerimeter(halfW: number, halfH: number, r: number): number {
  const cr = Math.min(r, halfW - 0.1, halfH - 0.1);
  const straightX = Math.max(0, 2 * (halfW - cr));
  const straightZ = Math.max(0, 2 * (halfH - cr));
  const arc = 0.5 * Math.PI * cr;
  return 2 * straightX + 2 * straightZ + 4 * arc;
}

export function sampleRoundedRect(
  dist: number,
  halfW: number,
  halfH: number,
  r: number
): PerimeterSample {
  const cr = Math.min(r, halfW - 0.1, halfH - 0.1);
  const sx = Math.max(0, halfW - cr);
  const sz = Math.max(0, halfH - cr);
  const Lx = 2 * sx;
  const Lz = 2 * sz;
  const La = 0.5 * Math.PI * cr;
  const total = 2 * Lx + 2 * Lz + 4 * La;

  let d = ((dist % total) + total) % total;

  // Start at right center (+halfW, 0) going counter-clockwise in (x, -z) -> toward top (-Z)
  const seg0 = sz; // right edge, z from 0 to -sz
  if (d < seg0) {
    const x = halfW;
    const z = -d;
    return { x, z, nx: 1, nz: 0, tx: 0, tz: -1, angle: Math.atan2(z, x) };
  }
  d -= seg0;

  // Top-right corner: center (sx, -sz), angle from 0 to -PI/2
  if (d < La) {
    const a = -(d / cr);
    const x = sx + cr * Math.cos(a);
    const z = -sz + cr * Math.sin(a);
    const nx = Math.cos(a);
    const nz = Math.sin(a);
    return { x, z, nx, nz, tx: -Math.sin(a), tz: Math.cos(a), angle: Math.atan2(z, x) };
  }
  d -= La;

  // Top edge: z = -halfH, x from +sx to -sx
  if (d < Lx) {
    const x = sx - d;
    const z = -halfH;
    return { x, z, nx: 0, nz: -1, tx: -1, tz: 0, angle: Math.atan2(z, x) };
  }
  d -= Lx;

  // Top-left corner: center (-sx, -sz), angle from -PI/2 to -PI
  if (d < La) {
    const a = -0.5 * Math.PI - d / cr;
    const x = -sx + cr * Math.cos(a);
    const z = -sz + cr * Math.sin(a);
    const nx = Math.cos(a);
    const nz = Math.sin(a);
    return { x, z, nx, nz, tx: -Math.sin(a), tz: Math.cos(a), angle: Math.atan2(z, x) };
  }
  d -= La;

  // Left edge: x = -halfW, z from -sz to +sz
  if (d < Lz) {
    const x = -halfW;
    const z = -sz + d;
    return { x, z, nx: -1, nz: 0, tx: 0, tz: 1, angle: Math.atan2(z, x) };
  }
  d -= Lz;

  // Bottom-left corner: center (-sx, +sz), angle from PI to PI/2
  if (d < La) {
    const a = Math.PI - d / cr;
    const x = -sx + cr * Math.cos(a);
    const z = sz + cr * Math.sin(a);
    const nx = Math.cos(a);
    const nz = Math.sin(a);
    return { x, z, nx, nz, tx: -Math.sin(a), tz: Math.cos(a), angle: Math.atan2(z, x) };
  }
  d -= La;

  // Bottom edge: z = +halfH, x from -sx to +sx
  if (d < Lx) {
    const x = -sx + d;
    const z = halfH;
    return { x, z, nx: 0, nz: 1, tx: 1, tz: 0, angle: Math.atan2(z, x) };
  }
  d -= Lx;

  // Bottom-right corner: center (+sx, +sz), angle from PI/2 to 0
  if (d < La) {
    const a = 0.5 * Math.PI - d / cr;
    const x = sx + cr * Math.cos(a);
    const z = sz + cr * Math.sin(a);
    const nx = Math.cos(a);
    const nz = Math.sin(a);
    return { x, z, nx, nz, tx: -Math.sin(a), tz: Math.cos(a), angle: Math.atan2(z, x) };
  }
  d -= La;

  // Remaining right edge: z from +sz back to 0
  const x = halfW;
  const z = sz - d;
  return { x, z, nx: 1, nz: 0, tx: 0, tz: -1, angle: Math.atan2(z, x) };
}

function rowToLabel(r: number): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  if (r < letters.length) return letters[r];
  return letters[Math.floor(r / letters.length) - 1] + letters[r % letters.length];
}

function faceStageAngle(x: number, z: number, targetX: number, targetZ: number): number {
  return Math.atan2(targetX - x, targetZ - z);
}

export interface ArenaData {
  seats: SeatData[];
  sections: SectionInfo[];
  sectionMap: Map<string, SectionInfo>;
  tierCounts: Record<TierId, { total: number; available: number }>;
  defaultFeaturedSeats: SeatData[];
}

// Shared arena dimensions so geometry builder matches seats accurately
export const ARENA_DIMS = {
  floorHalfW: 41,
  floorHalfH: 23,
  floorCornerR: 11,

  lowerStartHalfW: 43,
  lowerStartHalfH: 24.5,
  lowerStartCornerR: 12,
  lowerStartY: 1.5,
  lowerRows: 13,
  lowerRowStep: 0.92,
  lowerRowRise: 0.42,

  suiteStartHalfW: 56.2,
  suiteStartHalfH: 37.6,
  suiteStartCornerR: 23.5,
  suiteStartY: 8.6,
  suiteRows: 3,
  suiteRowStep: 1.25,
  suiteRowRise: 0.56,

  upperStartHalfW: 59.8,
  upperStartHalfH: 41.2,
  upperStartCornerR: 26.5,
  upperStartY: 12.8,
  upperRows: 12,
  upperRowStep: 0.95,
  upperRowRise: 0.52,

  backstageCutX: 25.0,
  backstageCutHalfZ: 15.2,
};

export function generateArenaData(showSeed = 20261114): ArenaData {
  const rand = seededRandom(showSeed);
  const seats: SeatData[] = [];
  const sections: SectionInfo[] = [];

  const tierCounts: Record<TierId, { total: number; available: number }> = {
    floor: { total: 0, available: 0 },
    lower: { total: 0, available: 0 },
    suite: { total: 0, available: 0 },
    upper: { total: 0, available: 0 },
  };

  // --- Helper to add a seat ---
  const addSeat = (
    sectionId: string,
    sectionName: string,
    tier: TierId,
    rowIdx: number,
    seatNum: number,
    x: number,
    y: number,
    z: number,
    targetX: number,
    targetY: number,
    targetZ: number,
    basePrice: number,
    soldChance: number
  ) => {
    const rowLabel = rowToLabel(rowIdx);
    const id = `${sectionId}-${rowLabel}${seatNum}`;
    const isSold = rand() < soldChance;
    const status = isSold ? 'sold' : 'available';
    const dist = Math.hypot(x - 16, z);
    const viewScore = Math.max(
      52,
      Math.min(
        99,
        Math.round(
          tier === 'floor'
            ? 99 - dist * 0.45
            : tier === 'suite'
              ? 94 - dist * 0.25
              : tier === 'lower'
                ? 96 - dist * 0.35
                : 82 - dist * 0.28
        )
      )
    );

    const rotY = faceStageAngle(x, z, targetX, targetZ);
    const eyeHeight = tier === 'suite' ? 1.56 : 1.44;
    const eyeDirX = Math.sin(rotY);
    const eyeDirZ = Math.cos(rotY);
    const seat: SeatData = {
      index: seats.length,
      id,
      sectionId,
      sectionName,
      tier,
      rowLabel,
      rowNumber: rowIdx + 1,
      seatNumber: seatNum,
      price: Math.round(basePrice),
      status,
      position: [x, y, z],
      rotationY: rotY,
      eyePosition: [x + eyeDirX * 0.14, y + eyeHeight, z + eyeDirZ * 0.14],
      lookTarget: [targetX, targetY, targetZ],
      viewScore,
    };

    seats.push(seat);
    tierCounts[tier].total += 1;
    if (status === 'available') tierCounts[tier].available += 1;
  };

  // =========================================================
  // 1. FLOOR SECTIONS (flanking runway + rear behind FOH)
  // =========================================================
  const floorBlocks: Array<{
    id: string;
    name: string;
    xStart: number; // closer to stage (higher x)
    rows: number;
    rowSpacing: number;
    zStart: number;
    zEnd: number;
    seatSpacing: number;
    price: number;
    soldChance: number;
  }> = [
    // Front blocks flanking runway catwalk
    { id: 'FL1', name: 'Floor A', xStart: 16.5, rows: 10, rowSpacing: 1.05, zStart: 4.8, zEnd: 11.4, seatSpacing: 0.72, price: 495, soldChance: 0.34 },
    { id: 'FL2', name: 'Floor B', xStart: 16.5, rows: 10, rowSpacing: 1.05, zStart: -11.4, zEnd: -4.8, seatSpacing: 0.72, price: 495, soldChance: 0.36 },
    { id: 'FL3', name: 'Floor C', xStart: 16.5, rows: 10, rowSpacing: 1.05, zStart: 12.9, zEnd: 18.8, seatSpacing: 0.74, price: 425, soldChance: 0.28 },
    { id: 'FL4', name: 'Floor D', xStart: 16.5, rows: 10, rowSpacing: 1.05, zStart: -18.8, zEnd: -12.9, seatSpacing: 0.74, price: 425, soldChance: 0.27 },
    // Mid blocks beside B-stage & FOH
    { id: 'FL5', name: 'Floor E', xStart: 4.2, rows: 9, rowSpacing: 1.05, zStart: 5.5, zEnd: 12.2, seatSpacing: 0.74, price: 390, soldChance: 0.22 },
    { id: 'FL6', name: 'Floor F', xStart: 4.2, rows: 9, rowSpacing: 1.05, zStart: -12.2, zEnd: -5.5, seatSpacing: 0.74, price: 390, soldChance: 0.24 },
    { id: 'FL7', name: 'Floor G', xStart: 4.2, rows: 9, rowSpacing: 1.05, zStart: 13.7, zEnd: 18.8, seatSpacing: 0.74, price: 350, soldChance: 0.19 },
    { id: 'FL8', name: 'Floor H', xStart: 4.2, rows: 9, rowSpacing: 1.05, zStart: -18.8, zEnd: -13.7, seatSpacing: 0.74, price: 350, soldChance: 0.20 },
    // Rear floor blocks behind FOH control booth
    { id: 'FL9', name: 'Floor J', xStart: -14.5, rows: 12, rowSpacing: 1.05, zStart: -10.8, zEnd: -1.4, seatSpacing: 0.74, price: 340, soldChance: 0.18 },
    { id: 'FL10', name: 'Floor K', xStart: -14.5, rows: 12, rowSpacing: 1.05, zStart: 1.4, zEnd: 10.8, seatSpacing: 0.74, price: 340, soldChance: 0.16 },
    { id: 'FL11', name: 'Floor L', xStart: -14.5, rows: 12, rowSpacing: 1.05, zStart: 12.3, zEnd: 18.4, seatSpacing: 0.74, price: 320, soldChance: 0.14 },
    { id: 'FL12', name: 'Floor M', xStart: -14.5, rows: 12, rowSpacing: 1.05, zStart: -18.4, zEnd: -12.3, seatSpacing: 0.74, price: 320, soldChance: 0.15 },
  ];

  for (const blk of floorBlocks) {
    const seatsPerRow = Math.max(4, Math.floor((blk.zEnd - blk.zStart) / blk.seatSpacing) + 1);
    const actualStartIdx = seats.length;

    for (let r = 0; r < blk.rows; r++) {
      const x = blk.xStart - r * blk.rowSpacing;
      // Keep clear of rounded corners at far back
      if (x < -28 && Math.abs(blk.zStart) > 12) continue;
      for (let s = 0; s < seatsPerRow; s++) {
        const z = blk.zStart + (s / Math.max(1, seatsPerRow - 1)) * (blk.zEnd - blk.zStart);
        // Subtle clearance around curved corner walls
        if (Math.hypot(Math.max(0, Math.abs(x) - 30), Math.max(0, Math.abs(z) - 12)) > 10.2) continue;
        const t = x > 6 ? 0.45 : 0.75;
        const targetX = 19 * t + 26 * (1 - t);
        addSeat(
          blk.id,
          blk.name,
          'floor',
          r,
          s + 1,
          x,
          0.08,
          z,
          targetX,
          5.0,
          0,
          blk.price - r * 4,
          blk.soldChance
        );
      }
    }

    const blkSeats = seats.slice(actualStartIdx);
    const avail = blkSeats.filter((st) => st.status === 'available').length;
    const cx = blk.xStart - (blk.rows * blk.rowSpacing) / 2;
    const cz = (blk.zStart + blk.zEnd) / 2;
    sections.push({
      id: blk.id,
      name: blk.name,
      tier: 'floor',
      price: blk.price,
      rowCount: blk.rows,
      seatsPerRow,
      availableCount: avail,
      center: [cx, 0.5, cz],
      cameraPos: [cx - 10, 6.5, cz * 1.15],
      cameraTarget: [cx + 4, 1.8, cz * 0.4],
      viewQuality: 95,
      angleDeg: Math.round((Math.atan2(cz, cx) * 180) / Math.PI),
    });
  }

  // =========================================================
  // HELPER: Build Bowl Ring (Lower / Suite / Upper)
  // =========================================================
  const buildBowlTier = (opts: {
    tier: TierId;
    prefix: string;
    sectionCount: number;
    startHalfW: number;
    startHalfH: number;
    startCornerR: number;
    startY: number;
    rows: number;
    rowStep: number;
    rowRise: number;
    seatPitch: number;
    aisleGap: number;
    basePrice: number;
    maxPrice: number;
    soldBase: number;
  }) => {
    const midPerim = getRoundedRectPerimeter(
      opts.startHalfW + (opts.rows * opts.rowStep) * 0.5,
      opts.startHalfH + (opts.rows * opts.rowStep) * 0.5,
      opts.startCornerR + (opts.rows * opts.rowStep) * 0.5
    );
    const segLen = midPerim / opts.sectionCount;

    for (let secIdx = 0; secIdx < opts.sectionCount; secIdx++) {
      const uStart = secIdx / opts.sectionCount;
      const uEnd = (secIdx + 1) / opts.sectionCount;
      const uMid = (uStart + uEnd) * 0.5;
      const testSample = sampleRoundedRect(
        uMid * midPerim,
        opts.startHalfW + (opts.rows * opts.rowStep) * 0.5,
        opts.startHalfH + (opts.rows * opts.rowStep) * 0.5,
        opts.startCornerR + (opts.rows * opts.rowStep) * 0.5
      );

      // Skip sections directly behind main stage LED wall
      if (testSample.x > ARENA_DIMS.backstageCutX + 8 && Math.abs(testSample.z) < ARENA_DIMS.backstageCutHalfZ + 4) {
        continue;
      }

      const secNumber =
        opts.tier === 'lower'
          ? 101 + secIdx
          : opts.tier === 'suite'
            ? 201 + secIdx
            : 301 + secIdx;
      const secId = `${opts.prefix}${secNumber}`;
      const secName =
        opts.tier === 'suite' ? `Suite ${secNumber}` : `Section ${secNumber}`;

      // Side-front sections facing stage closely are priced higher
      const facingFactor = Math.max(0, Math.min(1, 1 - Math.abs(testSample.x - 10) / 80));
      const secPrice = Math.round(
        opts.basePrice + (opts.maxPrice - opts.basePrice) * facingFactor * 0.85
      );

      const startIdx = seats.length;
      let maxSeatsInRow = 0;

      for (let r = 0; r < opts.rows; r++) {
        const hw = opts.startHalfW + r * opts.rowStep;
        const hh = opts.startHalfH + r * opts.rowStep;
        const cr = opts.startCornerR + r * opts.rowStep * 0.82;
        const y = opts.startY + r * opts.rowRise;
        const perim = getRoundedRectPerimeter(hw, hh, cr);

        const dStart = uStart * perim + opts.aisleGap;
        const dEnd = uEnd * perim - opts.aisleGap;
        const usable = dEnd - dStart;
        if (usable < 1.2) continue;

        const count = Math.max(2, Math.floor(usable / opts.seatPitch) + 1);
        if (count > maxSeatsInRow) maxSeatsInRow = count;

        for (let s = 0; s < count; s++) {
          const d = dStart + (s / Math.max(1, count - 1)) * usable;
          const pt = sampleRoundedRect(d, hw, hh, cr);

          // Fine backstage trim
          if (pt.x > ARENA_DIMS.backstageCutX + 14 && Math.abs(pt.z) < ARENA_DIMS.backstageCutHalfZ) {
            continue;
          }

          // Smoothly blend gaze between B-stage pod & main stage
          const targetX = pt.x < -10 ? 18 : 22;
          const targetY = 5.4;
          const targetZ = pt.z * 0.12;
          const rowDiscount = r * (opts.tier === 'upper' ? 2.5 : 4.5);

          addSeat(
            secId,
            secName,
            opts.tier,
            r,
            s + 1,
            pt.x,
            y,
            pt.z,
            targetX,
            targetY,
            targetZ,
            Math.max(opts.basePrice, secPrice - rowDiscount),
            opts.soldBase + (rand() * 0.12)
          );
        }
      }

      const secSeats = seats.slice(startIdx);
      if (secSeats.length === 0) continue;

      const avail = secSeats.filter((st) => st.status === 'available').length;
      const midY = opts.startY + (opts.rows * opts.rowRise) * 0.52;
      const camDistBack = opts.tier === 'suite' ? 14 : opts.tier === 'upper' ? 15 : 13;
      const camPos: [number, number, number] = [
        testSample.x - testSample.nx * camDistBack * 1.15,
        midY + (opts.tier === 'upper' ? 4.2 : 3.2),
        testSample.z - testSample.nz * camDistBack * 1.15,
      ];

      sections.push({
        id: secId,
        name: secName,
        tier: opts.tier,
        price: secPrice,
        rowCount: opts.rows,
        seatsPerRow: maxSeatsInRow,
        availableCount: avail,
        center: [testSample.x, midY, testSample.z],
        cameraPos: camPos,
        cameraTarget: [testSample.x, midY - 0.5, testSample.z],
        viewQuality:
          opts.tier === 'suite'
            ? 92
            : opts.tier === 'lower'
              ? Math.round(80 + facingFactor * 18)
              : Math.round(68 + facingFactor * 15),
        angleDeg: Math.round((testSample.angle * 180) / Math.PI),
      });
    }
    void segLen;
  };

  // 2. LOWER BOWL (100 Level)
  buildBowlTier({
    tier: 'lower',
    prefix: 'L',
    sectionCount: 22,
    startHalfW: ARENA_DIMS.lowerStartHalfW,
    startHalfH: ARENA_DIMS.lowerStartHalfH,
    startCornerR: ARENA_DIMS.lowerStartCornerR,
    startY: ARENA_DIMS.lowerStartY,
    rows: ARENA_DIMS.lowerRows,
    rowStep: ARENA_DIMS.lowerRowStep,
    rowRise: ARENA_DIMS.lowerRowRise,
    seatPitch: 0.92,
    aisleGap: 0.85,
    basePrice: 185,
    maxPrice: 295,
    soldBase: 0.16,
  });

  // 3. SUITE / CLUB LEVEL (200 Level)
  buildBowlTier({
    tier: 'suite',
    prefix: 'S',
    sectionCount: 24,
    startHalfW: ARENA_DIMS.suiteStartHalfW,
    startHalfH: ARENA_DIMS.suiteStartHalfH,
    startCornerR: ARENA_DIMS.suiteStartCornerR,
    startY: ARENA_DIMS.suiteStartY,
    rows: ARENA_DIMS.suiteRows,
    rowStep: ARENA_DIMS.suiteRowStep,
    rowRise: ARENA_DIMS.suiteRowRise,
    seatPitch: 1.25,
    aisleGap: 1.05,
    basePrice: 560,
    maxPrice: 780,
    soldBase: 0.22,
  });

  // 4. UPPER BOWL (300 Level)
  buildBowlTier({
    tier: 'upper',
    prefix: 'U',
    sectionCount: 26,
    startHalfW: ARENA_DIMS.upperStartHalfW,
    startHalfH: ARENA_DIMS.upperStartHalfH,
    startCornerR: ARENA_DIMS.upperStartCornerR,
    startY: ARENA_DIMS.upperStartY,
    rows: ARENA_DIMS.upperRows,
    rowStep: ARENA_DIMS.upperRowStep,
    rowRise: ARENA_DIMS.upperRowRise,
    seatPitch: 1.05,
    aisleGap: 0.9,
    basePrice: 75,
    maxPrice: 145,
    soldBase: 0.12,
  });

  const sectionMap = new Map<string, SectionInfo>();
  for (const s of sections) sectionMap.set(s.id, s);

  // Pick a few great featured seats for quick "Jump to seat" tours
  const pickBest = (tier: TierId) =>
    seats.find(
      (s) =>
        s.tier === tier &&
        s.status === 'available' &&
        (tier === 'floor'
          ? s.sectionId === 'FL1' && s.rowNumber === 4 && s.seatNumber === 4
          : Math.abs(s.position[2]) > 14 && s.position[0] < 10 && s.position[0] > -22 && s.rowNumber === 3)
    ) || seats.find((s) => s.tier === tier && s.status === 'available');

  const defaultFeaturedSeats = [
    pickBest('floor'),
    pickBest('lower'),
    pickBest('suite'),
    pickBest('upper'),
  ].filter((x): x is SeatData => Boolean(x));

  return {
    seats,
    sections,
    sectionMap,
    tierCounts,
    defaultFeaturedSeats,
  };
}
