import * as THREE from 'three';

export function createMainStageTexture(primary = '#ff59b6', secondary = '#9c78ff'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base deep dark-violet gradient
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#140822');
  bg.addColorStop(0.45, '#3b1548');
  bg.addColorStop(1, '#190924');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Radial afterglow behind typography
  const glow = ctx.createRadialGradient(512, 240, 20, 512, 240, 480);
  glow.addColorStop(0, '#fff2fa');
  glow.addColorStop(0.18, primary);
  glow.addColorStop(0.55, secondary);
  glow.addColorStop(1, 'rgba(20, 8, 34, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1024, 512);

  // Vertical prism rays
  for (let i = 0; i < 28; i++) {
    const x = (i / 27) * 1024;
    const alpha = 0.04 + Math.sin(i * 1.4) * 0.03 + 0.03;
    const rg = ctx.createLinearGradient(x, 0, x, 512);
    rg.addColorStop(0, `rgba(255,255,255,${alpha * 0.5})`);
    rg.addColorStop(0.5, `rgba(255,255,255,${alpha * 1.5})`);
    rg.addColorStop(1, `rgba(255,255,255,${alpha * 0.2})`);
    ctx.fillStyle = rg;
    ctx.fillRect(x - 6, 0, 12, 512);
  }

  // Central abstract silhouette shimmer
  const pillar = ctx.createLinearGradient(440, 120, 584, 512);
  pillar.addColorStop(0, 'rgba(255,255,255,0)');
  pillar.addColorStop(0.5, 'rgba(255,240,255,0.28)');
  pillar.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = pillar;
  ctx.fillRect(465, 110, 94, 402);

  // Crisp glowing ELARA wordmark
  ctx.save();
  ctx.font = '700 132px "Space Grotesk", "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 32;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fillText('E L A R A', 512, 232);

  ctx.shadowBlur = 12;
  ctx.font = '500 26px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(255, 235, 250, 0.88)';
  ctx.fillText('A F T E R G L O W   W O R L D   T O U R', 512, 326);
  ctx.restore();

  // Subtle LED horizontal scanlines
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  for (let y = 0; y < 512; y += 4) {
    ctx.fillRect(0, y, 1024, 1);
  }

  // Border frame
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 1020, 508);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSideScreenTexture(primary = '#ff59b6', secondary = '#9c78ff'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#120820');
  bg.addColorStop(0.5, primary);
  bg.addColorStop(1, '#120820');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  const rad = ctx.createRadialGradient(256, 256, 10, 256, 256, 260);
  rad.addColorStop(0, '#ffffff');
  rad.addColorStop(0.25, primary);
  rad.addColorStop(0.65, secondary);
  rad.addColorStop(1, 'rgba(10,5,18,0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle vertical eclipse ring
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(256, 256, 128, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(256, 256, 172, 0, Math.PI * 2);
  ctx.stroke();

  // Scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = 0; y < 512; y += 4) {
    ctx.fillRect(0, y, 512, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRibbonTexture(
  text: string,
  accentColor = '#ff72c6',
  bgHex = '#0a0a10'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 2048, 128);

  // Subtle gradient wash
  const grad = ctx.createLinearGradient(0, 0, 2048, 0);
  grad.addColorStop(0, 'rgba(156,120,255,0.28)');
  grad.addColorStop(0.25, 'rgba(255,90,182,0.22)');
  grad.addColorStop(0.5, 'rgba(232,184,120,0.22)');
  grad.addColorStop(0.75, 'rgba(156,120,255,0.28)');
  grad.addColorStop(1, 'rgba(255,90,182,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 128);

  // Top & bottom thin glowing strip
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.72;
  ctx.fillRect(0, 0, 2048, 4);
  ctx.fillRect(0, 124, 2048, 4);
  ctx.globalAlpha = 1;

  // Repeating bold uppercase text
  ctx.font = '600 44px "Space Grotesk", "Inter", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5f6fa';
  ctx.shadowColor = accentColor;
  ctx.shadowBlur = 12;

  const fullText = `${text}     •     ${text}     •     `;
  const m = ctx.measureText(fullText).width;
  let x = 0;
  while (x < 2048 + m) {
    ctx.fillText(fullText, x, 66);
    x += m;
  }

  // Subtle dot-matrix grid
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let y = 0; y < 128; y += 6) {
    ctx.fillRect(0, y, 2048, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = 4;
  return tex;
}

export function createConcreteFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle grain
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 22 + Math.floor(Math.random() * 18);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Architectural floor tile seams
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
