import * as THREE from 'three';
import { createMainStageTexture, createSideScreenTexture } from './textures';
import type { LightingMood } from '../types/booking';

export interface StageSystem {
  group: THREE.Group;
  update: (elapsed: number) => void;
  applyMood: (mood: LightingMood) => void;
}

/**
 * Soft volumetric spotlight cone shader — fades smoothly along length & edges
 * just like real arena concert haze beams in the reference video.
 */
function createVolumetricBeamMaterial(colorHex: string, opacity = 0.14): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        // vUv.y = 1.0 at apex/fixture, 0.0 at bottom fade
        float verticalFade = smoothstep(0.0, 0.55, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        float apexBoost = pow(clamp(vUv.y, 0.0, 1.0), 2.2) * 0.45 + 0.55;
        vec3 viewDir = normalize(vViewPos);
        float rim = abs(dot(normalize(vNormalView), viewDir));
        float softEdge = pow(rim, 1.6);
        float alpha = verticalFade * softEdge * apexBoost * uOpacity;
        gl_FragColor = vec4(uColor * (1.2 + (1.0 - verticalFade) * 0.2), alpha);
      }
    `,
  });
}

export function buildStageSystem(initialMood: LightingMood): StageSystem {
  const group = new THREE.Group();
  group.name = 'StageSystem';

  // Materials
  const stageDeckMat = new THREE.MeshStandardMaterial({
    color: 0x17181f,
    roughness: 0.34,
    metalness: 0.55,
  });
  const stageTrimMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(initialMood.primary),
  });
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x262933,
    roughness: 0.45,
    metalness: 0.85,
  });

  // 1. Main Stage Platform
  const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(15.5, 1.5, 25.0), stageDeckMat);
  mainDeck.position.set(27.0, 0.75, 0);
  mainDeck.receiveShadow = true;
  group.add(mainDeck);

  // Luminous front stage edge strip
  const stageStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 24.6), stageTrimMat);
  stageStrip.position.set(19.24, 1.46, 0);
  group.add(stageStrip);

  // Flanking stair/side wing extensions
  const wingGeo = new THREE.BoxGeometry(8.5, 1.2, 6.0);
  const wingL = new THREE.Mesh(wingGeo, stageDeckMat);
  wingL.position.set(25.5, 0.6, -15.2);
  const wingR = new THREE.Mesh(wingGeo, stageDeckMat);
  wingR.position.set(25.5, 0.6, 15.2);
  group.add(wingL, wingR);

  // 2. Thrust Runway Catwalk extending toward -X (matching video layout!)
  const runway = new THREE.Mesh(new THREE.BoxGeometry(16.0, 1.42, 3.6), stageDeckMat);
  runway.position.set(12.2, 0.71, 0);
  runway.receiveShadow = true;
  group.add(runway);

  // Glowing side LED trims along runway catwalk
  const rwTrimGeo = new THREE.BoxGeometry(16.0, 0.1, 0.12);
  const rwTrimL = new THREE.Mesh(rwTrimGeo, stageTrimMat);
  rwTrimL.position.set(12.2, 1.42, -1.78);
  const rwTrimR = new THREE.Mesh(rwTrimGeo, stageTrimMat);
  rwTrimR.position.set(12.2, 1.42, 1.78);
  group.add(rwTrimL, rwTrimR);

  // 3. Circular / Octagonal B-Stage Pod at end of runway
  const bStage = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.7, 1.45, 24), stageDeckMat);
  bStage.position.set(3.2, 0.725, 0);
  bStage.receiveShadow = true;
  group.add(bStage);

  const bStageRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.55, 0.09, 10, 48),
    stageTrimMat
  );
  bStageRing.rotation.x = Math.PI / 2;
  bStageRing.position.set(3.2, 1.45, 0);
  group.add(bStageRing);

  // 4. Main Stage Backdrop LED Screen ("ELARA")
  const mainScreenTex = createMainStageTexture(initialMood.primary, initialMood.secondary);
  const mainScreenMat = new THREE.MeshBasicMaterial({
    map: mainScreenTex,
    side: THREE.DoubleSide,
  });
  const mainScreen = new THREE.Mesh(new THREE.PlaneGeometry(18.5, 9.6), mainScreenMat);
  mainScreen.position.set(29.8, 7.6, 0);
  mainScreen.rotation.y = -Math.PI / 2;
  group.add(mainScreen);

  // Screen structural frame behind main LED
  const frameBack = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 10.6, 19.6),
    new THREE.MeshStandardMaterial({ color: 0x0e0f14, roughness: 0.7, metalness: 0.5 })
  );
  frameBack.position.set(30.5, 7.6, 0);
  group.add(frameBack);

  // 5. Flanking Angled Vertical Side Wing Screens (exact match to video!)
  const sideScreenTex = createSideScreenTexture(initialMood.primary, initialMood.secondary);
  const sideScreenMat = new THREE.MeshBasicMaterial({
    map: sideScreenTex,
    side: THREE.DoubleSide,
  });

  const sideGeo = new THREE.PlaneGeometry(6.6, 8.2);
  const sideScreenL = new THREE.Mesh(sideGeo, sideScreenMat);
  sideScreenL.position.set(27.2, 7.1, -13.6);
  sideScreenL.rotation.y = -Math.PI / 2 + 0.36;
  group.add(sideScreenL);

  const sideScreenR = new THREE.Mesh(sideGeo, sideScreenMat);
  sideScreenR.position.set(27.2, 7.1, 13.6);
  sideScreenR.rotation.y = -Math.PI / 2 - 0.36;
  group.add(sideScreenR);

  // Dark side screen housings
  const sideBoxGeo = new THREE.BoxGeometry(0.8, 8.8, 7.2);
  const sideBoxL = new THREE.Mesh(sideBoxGeo, trussMat);
  sideBoxL.position.set(27.6, 7.1, -13.85);
  sideBoxL.rotation.y = 0.36;
  const sideBoxR = new THREE.Mesh(sideBoxGeo, trussMat);
  sideBoxR.position.set(27.6, 7.1, 13.85);
  sideBoxR.rotation.y = -0.36;
  group.add(sideBoxL, sideBoxR);

  // 6. Line-array Speaker Clusters hanging beside screens
  const speakerMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.6, metalness: 0.6 });
  for (const side of [-1, 1]) {
    const arr = new THREE.Mesh(new THREE.BoxGeometry(1.5, 5.2, 1.4), speakerMat);
    arr.position.set(23.5, 11.2, side * 11.2);
    arr.rotation.z = -0.14;
    group.add(arr);
  }

  // 7. FOH Sound & Lighting Control Booth (behind B-stage on floor, exact match to video!)
  const fohGroup = new THREE.Group();
  fohGroup.position.set(-8.8, 0, 0);

  const fohDeck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 5.8), stageDeckMat);
  fohDeck.position.set(0, 0.225, 0);
  fohGroup.add(fohDeck);

  // Console desk
  const consoleDesk = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 1.15, 4.2),
    new THREE.MeshStandardMaterial({ color: 0x1f222a, roughness: 0.4, metalness: 0.6 })
  );
  consoleDesk.position.set(1.2, 1.0, 0);
  fohGroup.add(consoleDesk);

  // Subtle glowing mixing board strips
  const fohLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.14, 3.8),
    new THREE.MeshBasicMaterial({ color: 0x5cc8ff })
  );
  fohLed.position.set(1.9, 1.56, 0);
  fohGroup.add(fohLed);

  // Perimeter low barricade around FOH booth
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0x262932, roughness: 0.4, metalness: 0.8 });
  const barFB = new THREE.BoxGeometry(0.12, 1.05, 5.8);
  const barLR = new THREE.BoxGeometry(7.2, 1.05, 0.12);
  const bF = new THREE.Mesh(barFB, barrierMat);
  bF.position.set(3.55, 0.55, 0);
  const bB = new THREE.Mesh(barFB, barrierMat);
  bB.position.set(-3.55, 0.55, 0);
  const bL = new THREE.Mesh(barLR, barrierMat);
  bL.position.set(0, 0.55, -2.85);
  const bR = new THREE.Mesh(barLR, barrierMat);
  bR.position.set(0, 0.55, 2.85);
  fohGroup.add(bF, bB, bL, bR);
  group.add(fohGroup);

  // 8. Overhead Lighting Truss Rig & Hanging Fixtures
  const trussGroup = new THREE.Group();
  const overheadBars = [
    { x: 25.5, y: 17.5, lenZ: 28 },
    { x: 18.0, y: 18.8, lenZ: 26 },
    { x: 8.5, y: 20.5, lenZ: 22 },
    { x: -1.5, y: 22.0, lenZ: 18 },
  ];

  for (const bar of overheadBars) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, bar.lenZ), trussMat);
    beam.position.set(bar.x, bar.y, 0);
    trussGroup.add(beam);

    // Subtle steel rigging cables up to roof
    for (const cz of [-bar.lenZ * 0.42, 0, bar.lenZ * 0.42]) {
      const cable = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 31 - bar.y, 6),
        trussMat
      );
      cable.position.set(bar.x, bar.y + (31 - bar.y) * 0.5, cz);
      trussGroup.add(cable);
    }
  }
  group.add(trussGroup);

  // 9. Cinematic Volumetric Spotlights radiating from stage rig & overhead trusses!
  const beamMaterials: THREE.ShaderMaterial[] = [];
  const animatedBeams: Array<{
    pivot: THREE.Object3D;
    baseRotX: number;
    baseRotZ: number;
    speed: number;
    phase: number;
    ampX: number;
    ampZ: number;
  }> = [];

  const addBeam = (
    origin: [number, number, number],
    targetRotX: number,
    targetRotZ: number,
    length: number,
    topRadius: number,
    botRadius: number,
    colorHex: string,
    opacity: number,
    speed = 0.35,
    phase = 0,
    ampX = 0.14,
    ampZ = 0.18
  ) => {
    const pivot = new THREE.Object3D();
    pivot.position.set(origin[0], origin[1], origin[2]);
    pivot.rotation.set(targetRotX, 0, targetRotZ);

    const coneGeo = new THREE.CylinderGeometry(topRadius, botRadius, length, 24, 1, true);
    coneGeo.translate(0, -length * 0.5, 0); // Apex at origin
    const mat = createVolumetricBeamMaterial(colorHex, opacity);
    beamMaterials.push(mat);

    const mesh = new THREE.Mesh(coneGeo, mat);
    pivot.add(mesh);

    // Bright tiny fixture flare bulb
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    pivot.add(bulb);

    group.add(pivot);
    animatedBeams.push({
      pivot,
      baseRotX: targetRotX,
      baseRotZ: targetRotZ,
      speed,
      phase,
      ampX,
      ampZ,
    });
  };

  // Array of dramatic beams above main stage fanning upward & into the arena
  const fanZ = [-10, -6.5, -3.2, 0, 3.2, 6.5, 10];
  fanZ.forEach((z, idx) => {
    const col = idx % 2 === 0 ? initialMood.primary : initialMood.secondary;
    addBeam(
      [25.2, 17.1, z],
      z * 0.032,
      -0.46,
      36,
      0.24,
      3.8,
      col,
      initialMood.beamOpacity,
      0.38,
      idx * 0.9,
      0.08,
      0.16
    );
  });

  // Warm crisp white arena house/follow-spots from center truss hitting stage & bowl (just like video 0:11!)
  for (let i = 0; i < 6; i++) {
    const z = -9 + i * 3.6;
    addBeam(
      [12.0, 20.4, z],
      z * -0.02,
      0.34,
      30,
      0.22,
      3.2,
      i % 2 === 0 ? '#f4f6ff' : initialMood.haze,
      initialMood.beamOpacity * 0.95,
      0.28,
      i * 1.15,
      0.07,
      0.12
    );
  }

  // Soft overhead bowl downlight cones creating atmospheric glow in upper seats (video 0:11-0:12!)
  const bowlSpotPositions: Array<[number, number, number]> = [
    [-20, 26, -24],
    [-2, 26, -27],
    [16, 26, -25],
    [-20, 26, 24],
    [-2, 26, 27],
    [16, 26, 25],
    [-34, 26, -12],
    [-34, 26, 12],
  ];
  bowlSpotPositions.forEach(([x, y, z], i) => {
    addBeam(
      [x, y, z],
      z < 0 ? -0.35 : 0.35,
      x < -25 ? -0.25 : 0.0,
      26,
      0.3,
      6.4,
      '#eef2ff',
      initialMood.beamOpacity * 0.55,
      0.18,
      i * 0.65,
      0.03,
      0.03
    );
  });

  // 10. Dynamic Stage Glow Lights
  const mainStageGlowLight = new THREE.PointLight(
    new THREE.Color(initialMood.primary),
    180,
    72,
    1.6
  );
  mainStageGlowLight.position.set(19, 10, 0);
  group.add(mainStageGlowLight);

  const bStageLight = new THREE.PointLight(
    new THREE.Color(initialMood.secondary),
    95,
    42,
    1.6
  );
  bStageLight.position.set(3.2, 7.5, 0);
  group.add(bStageLight);

  // 11. Subtle Atmospheric Haze Particles drifting in light beams
  const particleCount = 420;
  const pPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = (Math.random() - 0.35) * 90;
    pPos[i * 3 + 1] = 2.0 + Math.random() * 23;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 62;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: new THREE.Color(initialMood.haze),
    size: 0.28,
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const hazePoints = new THREE.Points(pGeo, pMat);
  group.add(hazePoints);

  const update = (elapsed: number) => {
    for (const b of animatedBeams) {
      b.pivot.rotation.x = b.baseRotX + Math.sin(elapsed * b.speed + b.phase) * b.ampX;
      b.pivot.rotation.z = b.baseRotZ + Math.cos(elapsed * b.speed * 0.8 + b.phase) * b.ampZ;
    }
    hazePoints.rotation.y = Math.sin(elapsed * 0.04) * 0.04;
  };

  const applyMood = (mood: LightingMood) => {
    stageTrimMat.color.set(mood.primary);
    mainStageGlowLight.color.set(mood.primary);
    bStageLight.color.set(mood.secondary);
    pMat.color.set(mood.haze);

    // Refresh stage textures
    const newMainTex = createMainStageTexture(mood.primary, mood.secondary);
    const oldMainTex = mainScreenMat.map;
    mainScreenMat.map = newMainTex;
    mainScreenMat.needsUpdate = true;
    oldMainTex?.dispose();

    const newSideTex = createSideScreenTexture(mood.primary, mood.secondary);
    const oldSideTex = sideScreenMat.map;
    sideScreenMat.map = newSideTex;
    sideScreenMat.needsUpdate = true;
    oldSideTex?.dispose();

    // Update spotlight beam colors
    beamMaterials.forEach((m, idx) => {
      if (idx < fanZ.length) {
        m.uniforms.uColor.value.set(idx % 2 === 0 ? mood.primary : mood.secondary);
        m.uniforms.uOpacity.value = mood.beamOpacity;
      } else if (idx < fanZ.length + 6) {
        m.uniforms.uColor.value.set(idx % 2 === 0 ? '#f4f6ff' : mood.haze);
        m.uniforms.uOpacity.value = mood.beamOpacity * 0.95;
      } else {
        m.uniforms.uColor.value.set('#eef2ff');
        m.uniforms.uOpacity.value = mood.beamOpacity * 0.55;
      }
    });
  };

  return { group, update, applyMood };
}
