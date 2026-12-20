import * as THREE from 'three';
import {
  ARENA_DIMS,
  getRoundedRectPerimeter,
  sampleRoundedRect,
} from '../data/arenaData';
import { createConcreteFloorTexture, createRibbonTexture } from './textures';

/**
 * Helper to create a smooth rounded-rectangle ribbon/step mesh around the arena bowl.
 */
function createRoundedRingGeometry(
  innerHW: number,
  innerHH: number,
  innerR: number,
  outerHW: number,
  outerHH: number,
  outerR: number,
  yBottom: number,
  yTop: number,
  segments = 192,
  skipBackstage = true
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const innerPerim = getRoundedRectPerimeter(innerHW, innerHH, innerR);
  const outerPerim = getRoundedRectPerimeter(outerHW, outerHH, outerR);

  let vertOffset = 0;

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const pIn = sampleRoundedRect(u * innerPerim, innerHW, innerHH, innerR);
    const pOut = sampleRoundedRect(u * outerPerim, outerHW, outerHH, outerR);

    // Top face vertices: inner (0), outer (1)
    // Front vertical riser face: inner bottom (2), inner top (3)
    positions.push(pIn.x, yTop, pIn.z);
    positions.push(pOut.x, yTop, pOut.z);
    positions.push(pIn.x, yBottom, pIn.z);
    positions.push(pIn.x, yTop, pIn.z);

    uvs.push(u * 8, 0, u * 8, 1, u * 8, 0, u * 8, 1);

    if (i < segments) {
      const nextU = (i + 1) / segments;
      const pNext = sampleRoundedRect(nextU * innerPerim, innerHW, innerHH, innerR);
      const midX = (pIn.x + pNext.x) * 0.5;
      const midZ = (pIn.z + pNext.z) * 0.5;

      const inBackstage =
        skipBackstage &&
        midX > ARENA_DIMS.backstageCutX + 10 &&
        Math.abs(midZ) < ARENA_DIMS.backstageCutHalfZ + 3;

      if (!inBackstage) {
        const a = vertOffset;
        const b = vertOffset + 1;
        const c = vertOffset + 4;
        const d = vertOffset + 5;
        // Top surface facing +Y
        indices.push(a, b, c, b, d, c);

        const a2 = vertOffset + 2;
        const b2 = vertOffset + 3;
        const c2 = vertOffset + 6;
        const d2 = vertOffset + 7;
        // Inner riser wall facing inward toward arena center
        indices.push(a2, c2, b2, b2, c2, d2);
      }
    }
    vertOffset += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a vertical inward-facing LED fascia ribbon wall around the bowl.
 */
function createFasciaWallGeometry(
  hw: number,
  hh: number,
  cr: number,
  yBottom: number,
  yTop: number,
  segments = 200
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const perim = getRoundedRectPerimeter(hw, hh, cr);

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const p = sampleRoundedRect(u * perim, hw, hh, cr);

    positions.push(p.x, yBottom, p.z);
    positions.push(p.x, yTop, p.z);
    // Flip horizontal U so text reads left-to-right from inside the bowl on all four walls
    uvs.push(1 - u, 0, 1 - u, 1);

    if (i < segments) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      // Inward-facing winding
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface ArenaShell {
  group: THREE.Group;
  ribbonMaterials: THREE.MeshBasicMaterial[];
  ribbonTextures: THREE.CanvasTexture[];
  updateRibbons: (dt: number) => void;
  setRibbonAccent: (hex: string) => void;
}

export function buildArenaShell(): ArenaShell {
  const group = new THREE.Group();
  group.name = 'ArenaShell';

  const concreteTex = createConcreteFloorTexture();
  const floorMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    color: 0x20232b,
    roughness: 0.78,
    metalness: 0.14,
  });

  // Main arena floor slab (large enough under the whole bowl)
  const floorGeo = new THREE.BoxGeometry(170, 0.4, 128);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0, -0.2, 0);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Subtle floor perimeter border glow strip
  const floorLineGeo = createFasciaWallGeometry(
    ARENA_DIMS.floorHalfW + 1.2,
    ARENA_DIMS.floorHalfH + 1.0,
    ARENA_DIMS.floorCornerR + 0.8,
    0.02,
    0.16,
    180
  );
  const floorLineMat = new THREE.MeshBasicMaterial({
    color: 0x3b4252,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(floorLineGeo, floorLineMat));

  // Dasher / barrier wall around floor separating floor from lower bowl
  const dasherGeo = createFasciaWallGeometry(
    ARENA_DIMS.lowerStartHalfW - 0.55,
    ARENA_DIMS.lowerStartHalfH - 0.55,
    ARENA_DIMS.lowerStartCornerR - 0.4,
    0,
    1.55,
    192
  );
  const dasherMat = new THREE.MeshStandardMaterial({
    color: 0x16181e,
    roughness: 0.45,
    metalness: 0.42,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(dasherGeo, dasherMat));

  // Materials for concrete seating risers
  const lowerRiserMat = new THREE.MeshStandardMaterial({
    color: 0x242730,
    roughness: 0.82,
    metalness: 0.16,
    side: THREE.DoubleSide,
  });
  const suiteRiserMat = new THREE.MeshStandardMaterial({
    color: 0x2b211e,
    roughness: 0.72,
    metalness: 0.28,
    side: THREE.DoubleSide,
  });
  const upperRiserMat = new THREE.MeshStandardMaterial({
    color: 0x1f2530,
    roughness: 0.84,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });

  // 1. Build Lower Bowl concrete stepped risers
  for (let r = 0; r < ARENA_DIMS.lowerRows; r++) {
    const hwIn = ARENA_DIMS.lowerStartHalfW + r * ARENA_DIMS.lowerRowStep - 0.45;
    const hhIn = ARENA_DIMS.lowerStartHalfH + r * ARENA_DIMS.lowerRowStep - 0.45;
    const crIn = ARENA_DIMS.lowerStartCornerR + r * ARENA_DIMS.lowerRowStep * 0.82 - 0.3;
    const hwOut = hwIn + ARENA_DIMS.lowerRowStep + 0.08;
    const hhOut = hhIn + ARENA_DIMS.lowerRowStep + 0.08;
    const crOut = crIn + ARENA_DIMS.lowerRowStep * 0.82;
    const yTop = ARENA_DIMS.lowerStartY + r * ARENA_DIMS.lowerRowRise;
    const yBot = yTop - ARENA_DIMS.lowerRowRise - 0.05;

    const ringGeo = createRoundedRingGeometry(hwIn, hhIn, crIn, hwOut, hhOut, crOut, yBot, yTop, 168);
    group.add(new THREE.Mesh(ringGeo, lowerRiserMat));
  }

  // Concourse apron wall behind lower bowl supporting suite fascia
  const lowerBackWall = createFasciaWallGeometry(
    ARENA_DIMS.suiteStartHalfW - 0.75,
    ARENA_DIMS.suiteStartHalfH - 0.75,
    ARENA_DIMS.suiteStartCornerR - 0.6,
    6.4,
    7.45,
    180
  );
  group.add(new THREE.Mesh(lowerBackWall, dasherMat));

  // 2. Build Suite Level concrete stepped risers
  for (let r = 0; r < ARENA_DIMS.suiteRows; r++) {
    const hwIn = ARENA_DIMS.suiteStartHalfW + r * ARENA_DIMS.suiteRowStep - 0.65;
    const hhIn = ARENA_DIMS.suiteStartHalfH + r * ARENA_DIMS.suiteRowStep - 0.65;
    const crIn = ARENA_DIMS.suiteStartCornerR + r * ARENA_DIMS.suiteRowStep * 0.82 - 0.4;
    const hwOut = hwIn + ARENA_DIMS.suiteRowStep + 0.1;
    const hhOut = hhIn + ARENA_DIMS.suiteRowStep + 0.1;
    const crOut = crIn + ARENA_DIMS.suiteRowStep * 0.82;
    const yTop = ARENA_DIMS.suiteStartY + r * ARENA_DIMS.suiteRowRise;
    const yBot = yTop - ARENA_DIMS.suiteRowRise - 0.05;

    const ringGeo = createRoundedRingGeometry(hwIn, hhIn, crIn, hwOut, hhOut, crOut, yBot, yTop, 168);
    group.add(new THREE.Mesh(ringGeo, suiteRiserMat));
  }

  // Warm bronze/amber handrail glass along front of suite level
  const suiteRailGeo = createFasciaWallGeometry(
    ARENA_DIMS.suiteStartHalfW - 0.62,
    ARENA_DIMS.suiteStartHalfH - 0.62,
    ARENA_DIMS.suiteStartCornerR - 0.42,
    ARENA_DIMS.suiteStartY - 0.05,
    ARENA_DIMS.suiteStartY + 0.72,
    180
  );
  const suiteRailMat = new THREE.MeshStandardMaterial({
    color: 0xb87a4e,
    roughness: 0.25,
    metalness: 0.65,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(suiteRailGeo, suiteRailMat));

  // Suite ceiling soffit / overhang supporting upper bowl
  const suiteSoffit = createFasciaWallGeometry(
    ARENA_DIMS.upperStartHalfW - 0.65,
    ARENA_DIMS.upperStartHalfH - 0.65,
    ARENA_DIMS.upperStartCornerR - 0.5,
    10.4,
    11.4,
    180
  );
  group.add(new THREE.Mesh(suiteSoffit, dasherMat));

  // 3. Build Upper Bowl concrete stepped risers
  for (let r = 0; r < ARENA_DIMS.upperRows; r++) {
    const hwIn = ARENA_DIMS.upperStartHalfW + r * ARENA_DIMS.upperRowStep - 0.45;
    const hhIn = ARENA_DIMS.upperStartHalfH + r * ARENA_DIMS.upperRowStep - 0.45;
    const crIn = ARENA_DIMS.upperStartCornerR + r * ARENA_DIMS.upperRowStep * 0.82 - 0.35;
    const hwOut = hwIn + ARENA_DIMS.upperRowStep + 0.1;
    const hhOut = hhIn + ARENA_DIMS.upperRowStep + 0.1;
    const crOut = crIn + ARENA_DIMS.upperRowStep * 0.82;
    const yTop = ARENA_DIMS.upperStartY + r * ARENA_DIMS.upperRowRise;
    const yBot = yTop - ARENA_DIMS.upperRowRise - 0.05;

    const ringGeo = createRoundedRingGeometry(hwIn, hhIn, crIn, hwOut, hhOut, crOut, yBot, yTop, 168);
    group.add(new THREE.Mesh(ringGeo, upperRiserMat));
  }

  // Outer perimeter architectural arena wall behind upper bowl
  const outerWallGeo = createFasciaWallGeometry(
    ARENA_DIMS.upperStartHalfW + ARENA_DIMS.upperRows * ARENA_DIMS.upperRowStep + 0.6,
    ARENA_DIMS.upperStartHalfH + ARENA_DIMS.upperRows * ARENA_DIMS.upperRowStep + 0.6,
    ARENA_DIMS.upperStartCornerR + ARENA_DIMS.upperRows * ARENA_DIMS.upperRowStep * 0.82 + 0.4,
    0,
    31.5,
    160
  );
  const outerWallMat = new THREE.MeshStandardMaterial({
    color: 0x101218,
    roughness: 0.85,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(outerWallGeo, outerWallMat));

  // Subtle architectural vertical ribs along outer upper wall
  const ribMat = new THREE.MeshStandardMaterial({
    color: 0x262b36,
    roughness: 0.5,
    metalness: 0.6,
  });
  const ribCount = 36;
  const wallHW = ARENA_DIMS.upperStartHalfW + ARENA_DIMS.upperRows * ARENA_DIMS.upperRowStep + 0.2;
  const wallHH = ARENA_DIMS.upperStartHalfH + ARENA_DIMS.upperRows * ARENA_DIMS.upperRowStep + 0.2;
  const wallCR = ARENA_DIMS.upperStartCornerR + ARENA_DIMS.upperRows * ARENA_DIMS.upperRowStep * 0.82;
  const wallPerim = getRoundedRectPerimeter(wallHW, wallHH, wallCR);
  const ribGeo = new THREE.BoxGeometry(0.55, 13.5, 0.9);
  for (let i = 0; i < ribCount; i++) {
    const p = sampleRoundedRect((i / ribCount) * wallPerim, wallHW, wallHH, wallCR);
    const rib = new THREE.Mesh(ribGeo, ribMat);
    rib.position.set(p.x, 24.5, p.z);
    rib.rotation.y = Math.atan2(p.nx, p.nz);
    group.add(rib);
  }

  // Dark acoustic ceiling ring / catwalk rim (leaves center open for top-down overview!)
  const ceilingRingGeo = createRoundedRingGeometry(
    ARENA_DIMS.upperStartHalfW - 4,
    ARENA_DIMS.upperStartHalfH - 4,
    ARENA_DIMS.upperStartCornerR - 3,
    wallHW + 1.5,
    wallHH + 1.5,
    wallCR + 1.5,
    30.2,
    31.6,
    128,
    false
  );
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x0b0c10,
    roughness: 0.9,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });
  const ceilingRing = new THREE.Mesh(ceilingRingGeo, ceilingMat);
  group.add(ceilingRing);

  // Subtle recessed warm downlight glow ring under suite overhang
  const suiteGlowGeo = createFasciaWallGeometry(
    ARENA_DIMS.suiteStartHalfW - 0.8,
    ARENA_DIMS.suiteStartHalfH - 0.8,
    ARENA_DIMS.suiteStartCornerR - 0.65,
    ARENA_DIMS.suiteStartY - 1.38,
    ARENA_DIMS.suiteStartY - 1.24,
    180
  );
  const suiteGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffb36c,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(suiteGlowGeo, suiteGlowMat));

  // =========================================================
  // SCROLLING LED RIBBON BOARDS (signature visual from video!)
  // =========================================================
  const ribbonTex1 = createRibbonTexture(
    'ELARA AFTERGLOW WORLD TOUR   •   SUITE LEVEL FROM $560   •   CALDERA ARENA',
    '#ff6ec4',
    '#140e1f'
  );
  const ribbonTex2 = createRibbonTexture(
    'UPPER LEVEL FROM $75   •   ELARA AFTERGLOW WORLD TOUR   •   CALDERA ARENA',
    '#a3b8ff',
    '#0d1018'
  );

  const ribbonMat1 = new THREE.MeshBasicMaterial({
    map: ribbonTex1,
    side: THREE.DoubleSide,
  });
  const ribbonMat2 = new THREE.MeshBasicMaterial({
    map: ribbonTex2,
    side: THREE.DoubleSide,
  });

  // Lower LED fascia (Suite level lip)
  const fascia1Geo = createFasciaWallGeometry(
    ARENA_DIMS.suiteStartHalfW - 0.68,
    ARENA_DIMS.suiteStartHalfH - 0.68,
    ARENA_DIMS.suiteStartCornerR - 0.55,
    7.35,
    8.58,
    200
  );
  group.add(new THREE.Mesh(fascia1Geo, ribbonMat1));

  // Upper LED fascia (Upper bowl lip)
  const fascia2Geo = createFasciaWallGeometry(
    ARENA_DIMS.upperStartHalfW - 0.58,
    ARENA_DIMS.upperStartHalfH - 0.58,
    ARENA_DIMS.upperStartCornerR - 0.48,
    11.35,
    12.78,
    200
  );
  group.add(new THREE.Mesh(fascia2Geo, ribbonMat2));

  // Backstage dark drape / rigging wall sealing behind main stage
  const backDrapeGeo = new THREE.BoxGeometry(2.2, 26, 36);
  const backDrapeMat = new THREE.MeshStandardMaterial({
    color: 0x0b0c10,
    roughness: 0.95,
    metalness: 0.05,
  });
  const backDrape = new THREE.Mesh(backDrapeGeo, backDrapeMat);
  backDrape.position.set(39.5, 13, 0);
  group.add(backDrape);

  const ribbonTextures = [ribbonTex1, ribbonTex2];
  const ribbonMaterials = [ribbonMat1, ribbonMat2];

  const updateRibbons = (dt: number) => {
    ribbonTex1.offset.x += dt * 0.016;
    ribbonTex2.offset.x -= dt * 0.013;
  };

  const setRibbonAccent = (hex: string) => {
    const col = new THREE.Color(hex);
    suiteGlowMat.color.lerp(col, 0.5);
  };

  return { group, ribbonMaterials, ribbonTextures, updateRibbons, setRibbonAccent };
}
