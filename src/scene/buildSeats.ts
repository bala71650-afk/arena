import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SeatData, TierId } from '../types/booking';

export const SEAT_COLORS = {
  floor: new THREE.Color('#4a4d57'),
  lower: new THREE.Color('#5a5e69'),
  suite: new THREE.Color('#784c3a'),
  upper: new THREE.Color('#455568'),
  sold: new THREE.Color('#1c1e24'),
  hover: new THREE.Color('#fff2d6'),
  hoverSection: new THREE.Color('#d9b678'),
  selected: new THREE.Color('#ffbd69'),
  featuredGlow: new THREE.Color('#f5c07a'),
};

export interface SeatSystem {
  group: THREE.Group;
  hitMesh: THREE.InstancedMesh; // Used for ultra-fast raycasting + colored cushion/back
  baseMesh: THREE.InstancedMesh; // Subtle dark metal frame & armrests
  updateColors: (
    seats: SeatData[],
    selectedIds: Set<string>,
    hoveredSeatIdx: number | null,
    hoveredSectionId: string | null,
    activeTierFilter: TierId | null
  ) => void;
  setSingleSeatHighlight: (idx: number, color: THREE.Color) => void;
}

/**
 * Builds a sleek, low-poly architectural stadium/theater seat geometry
 * oriented facing +Z so rotating by Math.atan2(dx, dz) points it toward the stage.
 */
function createSeatShellGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Seat cushion (folded / sleek modern theater profile)
  const cushion = new THREE.BoxGeometry(0.50, 0.11, 0.44);
  cushion.translate(0, 0.40, 0.04);
  parts.push(cushion);

  // Sculpted backrest (slightly reclined toward -Z)
  const back = new THREE.BoxGeometry(0.50, 0.56, 0.10);
  back.rotateX(-0.14);
  back.translate(0, 0.72, -0.18);
  parts.push(back);

  // Sleek rounded-feel headrest cap
  const headrest = new THREE.BoxGeometry(0.42, 0.14, 0.11);
  headrest.rotateX(-0.14);
  headrest.translate(0, 1.02, -0.22);
  parts.push(headrest);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge seat shell geometry');
  merged.computeVertexNormals();
  return merged;
}

function createSeatFrameGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Left & right side pedestals / armrests
  const armL = new THREE.BoxGeometry(0.06, 0.58, 0.46);
  armL.translate(-0.27, 0.29, 0.0);
  parts.push(armL);

  const armR = new THREE.BoxGeometry(0.06, 0.58, 0.46);
  armR.translate(0.27, 0.29, 0.0);
  parts.push(armR);

  // Center floor stanchion
  const leg = new THREE.BoxGeometry(0.14, 0.36, 0.20);
  leg.translate(0, 0.18, -0.02);
  parts.push(leg);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge seat frame geometry');
  merged.computeVertexNormals();
  return merged;
}

export function buildSeatSystem(seats: SeatData[]): SeatSystem {
  const group = new THREE.Group();
  group.name = 'SeatsGroup';

  const shellGeo = createSeatShellGeometry();
  const frameGeo = createSeatFrameGeometry();

  // IMPORTANT: vertexColors is false on InstancedMesh material when using instanceColor!
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.46,
    metalness: 0.28,
    emissive: 0x000000,
    emissiveIntensity: 0.0,
  });

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x16181e,
    roughness: 0.55,
    metalness: 0.65,
  });

  const count = seats.length;
  const hitMesh = new THREE.InstancedMesh(shellGeo, shellMat, count);
  hitMesh.name = 'SeatsInstanced';
  hitMesh.castShadow = false;
  hitMesh.receiveShadow = true;

  const baseMesh = new THREE.InstancedMesh(frameGeo, frameMat, count);
  baseMesh.name = 'SeatFramesInstanced';
  baseMesh.castShadow = false;
  baseMesh.receiveShadow = false;

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const s = seats[i];
    const scaleXZ = s.tier === 'suite' ? 1.24 : s.tier === 'floor' ? 0.96 : 1.02;
    const scaleY = s.tier === 'suite' ? 1.12 : 1.0;

    dummy.position.set(s.position[0], s.position[1], s.position[2]);
    dummy.rotation.set(0, s.rotationY, 0);
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.updateMatrix();

    hitMesh.setMatrixAt(i, dummy.matrix);
    baseMesh.setMatrixAt(i, dummy.matrix);

    if (s.status === 'sold') {
      tmpColor.copy(SEAT_COLORS.sold);
    } else {
      tmpColor.copy(SEAT_COLORS[s.tier]);
      // Subtle row shading variation for crisp architectural depth
      const shade = 0.88 + ((s.rowNumber % 3) * 0.06);
      tmpColor.multiplyScalar(shade);
    }
    hitMesh.setColorAt(i, tmpColor);
  }

  hitMesh.instanceMatrix.needsUpdate = true;
  baseMesh.instanceMatrix.needsUpdate = true;
  if (hitMesh.instanceColor) hitMesh.instanceColor.needsUpdate = true;

  group.add(baseMesh);
  group.add(hitMesh);

  const dimColor = new THREE.Color('#191b22');

  const updateColors = (
    allSeats: SeatData[],
    selectedIds: Set<string>,
    hoveredSeatIdx: number | null,
    hoveredSectionId: string | null,
    activeTierFilter: TierId | null
  ) => {
    for (let i = 0; i < allSeats.length; i++) {
      const s = allSeats[i];

      if (selectedIds.has(s.id)) {
        tmpColor.copy(SEAT_COLORS.selected);
      } else if (i === hoveredSeatIdx) {
        tmpColor.copy(SEAT_COLORS.hover);
      } else if (hoveredSectionId && s.sectionId === hoveredSectionId && s.status !== 'sold') {
        // Warm golden highlight block like in the reference video!
        tmpColor.copy(SEAT_COLORS.hoverSection);
        const shade = 0.90 + ((s.rowNumber % 2) * 0.08);
        tmpColor.multiplyScalar(shade);
      } else if (s.status === 'sold') {
        tmpColor.copy(SEAT_COLORS.sold);
      } else if (activeTierFilter && s.tier !== activeTierFilter) {
        tmpColor.copy(dimColor);
      } else {
        tmpColor.copy(SEAT_COLORS[s.tier]);
        const shade = 0.88 + ((s.rowNumber % 3) * 0.06);
        tmpColor.multiplyScalar(shade);
      }

      hitMesh.setColorAt(i, tmpColor);
    }
    if (hitMesh.instanceColor) hitMesh.instanceColor.needsUpdate = true;
  };

  const setSingleSeatHighlight = (idx: number, color: THREE.Color) => {
    hitMesh.setColorAt(idx, color);
    if (hitMesh.instanceColor) hitMesh.instanceColor.needsUpdate = true;
  };

  return { group, hitMesh, baseMesh, updateColors, setSingleSeatHighlight };
}
