import {
  WIDTH, HEIGHT, SHIFT_MS, HOURS, BELT_Y, BENCH, TARGET_ORDERS,
  PHASES, PACKAGING_OPTIONS, playable,
  createShift, advance, finishShift, takeBreak, breakStatus,
  inspectClick, grabbable, grabCutPiece, cutBenchPiece, releaseCutPiece, toggleCutPiece,
  getFatigueTremor, selectPackaging, setPieceOnScale, getScaleWeight, sealPackage,
  report, reflect,
} from './engine.mjs?v=10';

const byId = (id) => document.getElementById(id);
const canvas = byId('line');
canvas.width = WIDTH;
canvas.height = HEIGHT;
const ctx = canvas.getContext('2d');

const background = document.createElement('canvas');
background.width = WIDTH;
background.height = HEIGHT;
const scenery = background.getContext('2d');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// ============================================================
// UTILITÁRIOS DE DESENHO MINIMALISTAS
// ============================================================
function gradient(c, x1, y1, x2, y2, ...colors) {
  const g = c.createLinearGradient(x1, y1, x2, y2);
  colors.forEach((color, idx) => g.addColorStop(idx / (colors.length - 1), color));
  return g;
}

function shape(c, data, fill, stroke, width = 1) {
  const path = typeof data === 'string' ? new Path2D(data) : data;
  if (fill) {
    c.fillStyle = fill;
    c.fill(path);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke(path);
  }
}

function roundRect(c, x, y, w, h, r, fill, stroke, lineWidth = 1.5) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lineWidth;
    c.stroke();
  }
}

function ellipse(c, x, y, rx, ry, color, rotation = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}

function label(c, value, x, y, color, size = 13, align = 'left', weight = '600') {
  c.fillStyle = color;
  c.font = `${weight} ${size}px "Inter", "Segoe UI", system-ui, sans-serif`;
  c.textAlign = align;
  c.fillText(value, x, y);
  c.textAlign = 'left';
}

function monoLabel(c, value, x, y, color, size = 14, align = 'left') {
  c.fillStyle = color;
  c.font = `700 ${size}px ui-monospace, SFMono-Regular, Consolas, monospace`;
  c.textAlign = align;
  c.fillText(value, x, y);
  c.textAlign = 'left';
}

function pillTag(value, x, y, bg, color, size = 11, border = null) {
  ctx.font = `700 ${size}px "Inter", "Segoe UI", system-ui, sans-serif`;
  const w = ctx.measureText(value).width + 18;
  const h = size + 10;
  roundRect(ctx, x - w / 2, y - h + 4, w, h, 999, bg, border, border ? 1.2 : 0);
  label(ctx, value, x, y, color, size, 'center', '700');
}

// ============================================================
// CENÁRIO SANITÁRIO CLARO E MINIMALISTA (CÂMARA FRIA 4 °C)
// ============================================================
const beltPath = new Path2D('M-20 218 L1020 178 L1020 326 L-20 416 Z');

function paintFactory(c) {
  // Parede sanitária clara (branco frio / cinza-azulado suave)
  c.fillStyle = gradient(c, 0, 0, 0, HEIGHT, '#e4ecf1', '#eef3f6', '#dce5ec', '#cfd9e1');
  c.fillRect(0, 0, WIDTH, HEIGHT);

  // Azulejos sanitários sutis
  c.strokeStyle = 'rgba(29, 78, 104, 0.07)';
  c.lineWidth = 1;
  for (let x = 0; x <= WIDTH; x += 52) {
    c.beginPath();
    c.moveTo(x, 38);
    c.lineTo(x, 224);
    c.stroke();
  }
  for (let y = 44; y <= 212; y += 34) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(WIDTH, y - 20);
    c.stroke();
  }

  // Faixa superior do teto e luminárias suaves
  shape(c, 'M0 0 H1000 V34 L0 72 Z', '#d2dde5');
  for (const [x, y, w] of [[72, 58, 170], [410, 44, 185], [750, 32, 180]]) {
    roundRect(c, x, y, w, 10, 5, '#ffffff', '#b8c8d4', 1);
    const glow = c.createRadialGradient(x + w / 2, y + 6, 6, x + w / 2, y + 40, 145);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.48)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.fillStyle = glow;
    c.fillRect(x - 80, y, w + 160, 160);
  }

  // Termômetro minimalista na parede
  roundRect(c, 858, 66, 104, 40, 8, '#ffffff', '#cad5de', 1.2);
  label(c, 'CÂMARA FRIA', 910, 81, '#6c7e8c', 9, 'center', '700');
  monoLabel(c, '4.0 °C', 910, 99, '#1d4e68', 14, 'center');

  // Divisória de inox escovado e silhuetas leves de colegas de avental branco
  shape(c, 'M0 194 L1000 138 L1000 166 L0 238 Z', '#d7e1e8', '#b8c7d2', 1.2);
  for (const [x, y, scale] of [[210, 164, 0.68], [540, 145, 0.62], [790, 130, 0.58]]) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    shape(c, 'M-24 38 Q-16 -2 -4 -9 Q17 -13 28 24 L50 38 46 50 14 44 -26 58Z', '#f4f7f9', '#b9c8d3', 1.8);
    ellipse(c, 3, -23, 16, 19, '#dce5ec');
    // Touca sanitária
    shape(c, 'M-13 -26 Q3 -46 19 -26 Q4 -21 -13 -26Z', '#ffffff', '#b9c8d3', 1.4);
    c.restore();
  }

  // Piso/bancada inferior de inox claro
  shape(c, 'M0 432 L1000 432 V520 H0Z', '#c9d4dc');
}
paintFactory(scenery);

// Névoa fria bem sutil
const mistClouds = Array.from({ length: 10 }, (_, i) => ({
  x: (i * 113) % WIDTH,
  y: 222 + (i * 27) % 130,
  rx: 60 + (i % 3) * 26,
  ry: 15 + (i % 3) * 6,
  speed: 12 + (i % 4) * 5,
  alpha: 0.14 + (i % 3) * 0.04,
}));

function drawColdMist() {
  if (reducedMotion.matches) return;
  const t = state.elapsed / 1000;
  ctx.save();
  for (const m of mistClouds) {
    const x = ((m.x + t * m.speed) % (WIDTH + 160)) - 80;
    const y = m.y + Math.sin(t * 0.8 + m.x) * 7;
    const g = ctx.createRadialGradient(x, y, 4, x, y, m.rx);
    g.addColorStop(0, `rgba(255, 255, 255, ${m.alpha})`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, m.rx, m.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ============================================================
// ILUSTRAÇÕES CLARAS DE FRANGOS (INTEIRO, PEITO, COXA/ASSAR)
// ============================================================
const chickenSkin = gradient(ctx, -20, -36, 20, 36, '#fde6d6', '#f2c5ad', '#dc9d85');
const chickenBreast = gradient(ctx, -18, -32, 18, 32, '#fce1d5', '#ebb3a0', '#d18d7c');
const chickenRoast = gradient(ctx, -20, -34, 20, 34, '#f6ccb9', '#df9b84', '#bc7262');
const chickenDefect = gradient(ctx, -20, -34, 20, 34, '#d9d3ad', '#b2ac80', '#847f5d');
const chickenStroke = '#9f6b5a';
const defectStroke = '#676444';

const origMeat = {
  peito: new Path2D('M-64 13 C-75 0 -54 -24 -32 -34 C-11 -47 9 -45 30 -32 C53 -31 72 -6 65 11 C56 29 8 34 -35 31 C-50 32 -63 25 -64 13Z'),
  asa: new Path2D('M-68 15 C-63 5 -47 5 -35 -4 L-3 -31 C17 -46 41 -41 45 -26 C45 -13 28 -8 31 -3 C34 2 54 -8 65 -3 C81 8 68 22 53 24 L1 19 C-12 18 -28 26 -45 26 C-56 34 -75 28 -68 15Z'),
  coxa: new Path2D('M-66 16 C-77 7 -60 -2 -53 -1 C-35 -4 -33 -11 -26 -23 C-17 -43 15 -47 40 -32 C63 -23 73 -2 61 17 C50 34 26 37 6 29 C-10 22 -32 15 -49 24 C-58 29 -70 25 -66 16Z'),
};
const origShade = gradient(ctx, 0, -26, 0, 20, 'rgba(255,255,255,0.42)', 'rgba(255,255,255,0)');

function drawBoneEnd(x, y, dir = 1, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);
  // Haste do osso em marfim
  roundRect(ctx, -4, -5.5, 24, 11, 5, '#faf6ee', '#bfb5a4', 1.5);
  // Dois côndilos (pontinha clássica de osso de frango)
  ctx.fillStyle = '#faf6ee';
  ctx.strokeStyle = '#bfb5a4';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(21, -4, 5.2, 0, Math.PI * 2);
  ctx.arc(21, 4, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Tapa a costura interna dos côndilos
  ellipse(ctx, 18, 0, 5, 5, '#faf6ee');
  ctx.restore();
}

function drawChickenSurfaceDetail(path, defective, defectKind) {
  ctx.save();
  ctx.clip(path);
  shape(ctx, 'M-75 14 Q-32 -47 31 -43 Q54 -29 72 1 Q30 -21 9 -11 Q-9 -8 -19 5 Q-46 11 -75 14Z', origShade);
  shape(ctx, 'M-45 21 Q-19 3 7 16 T55 13 M-34 -13 Q-14 -30 9 -29 M-19 22 Q8 24 25 28', null, 'rgba(112, 62, 78, 0.28)', 1.5);
  for (let i = 0; i < 28; i++) {
    ellipse(ctx, ((i * 31) % 120) - 60, ((i * 17) % 64) - 32, 1.1, 0.8, i % 2 ? 'rgba(252,226,210,0.55)' : 'rgba(110,67,68,0.22)');
  }
  if (defective) drawDefectPatches(defectKind);
  ctx.restore();
}

function drawChickenBody(type, defective = false, defectKind = null) {
  const fill = defective
    ? chickenDefect
    : type === 'peito' ? chickenBreast : type === 'assar' ? chickenRoast : chickenSkin;
  const stroke = defective ? defectStroke : '#7a4b4f';

  if (type === 'peito') {
    // Peito clássico original com ossinho/cartilagem na ponta
    drawBoneEnd(50, 8, 1, 0.82);
    shape(ctx, origMeat.peito, fill, stroke, 2);
    drawChickenSurfaceDetail(origMeat.peito, defective, defectKind);
    return;
  }

  if (type === 'assar') {
    // Coxa clássica original com osso aparente destacado na ponta esquerda
    drawBoneEnd(-50, 14, -1, 1.05);
    shape(ctx, origMeat.coxa, fill, stroke, 2);
    drawChickenSurfaceDetail(origMeat.coxa, defective, defectKind);
    return;
  }

  // Frango inteiro (desossa): corpo detalhado + 2 coxas com ossos clássicos destacados + asas dobradas
  drawBoneEnd(42, -16, 1, 0.88);
  drawBoneEnd(42, 16, 1, 0.88);

  const body = new Path2D('M-58 2 C-62 -22 -36 -36 0 -32 C30 -30 50 -16 50 2 C50 20 30 34 0 34 C-36 36 -56 24 -58 2Z');
  shape(ctx, body, fill, stroke, 2);
  drawChickenSurfaceDetail(body, defective, defectKind);

  const drumTop = new Path2D('M4 -24 C22 -34 46 -28 52 -14 C44 -4 20 -4 6 -12 Z');
  const drumBot = new Path2D('M4 24 C22 34 46 28 52 14 C44 4 20 4 6 12 Z');
  shape(ctx, drumTop, fill, stroke, 1.6);
  shape(ctx, drumBot, fill, stroke, 1.6);

  const wingTop = new Path2D('M-46 -12 C-38 -28 -16 -30 -8 -18 C-18 -12 -34 -8 -46 -12Z');
  const wingBot = new Path2D('M-46 14 C-38 30 -16 32 -8 20 C-18 14 -34 10 -46 14Z');
  shape(ctx, wingTop, fill, stroke, 1.5);
  shape(ctx, wingBot, fill, stroke, 1.5);
}

function drawDefectPatches(defectKind) {
  const spotColor = defectKind === 'hematoma' ? '#6b2747' : '#527332';
  const ringColor = defectKind === 'hematoma' ? 'rgba(138, 48, 86, 0.55)' : 'rgba(118, 158, 62, 0.55)';
  ellipse(ctx, -16, -4, 19, 12, ringColor);
  ellipse(ctx, -14, -5, 11, 7, spotColor);
  ellipse(ctx, 18, 8, 15, 10, ringColor);
  ellipse(ctx, 19, 7, 8, 5, spotColor);
  ellipse(ctx, 2, -16, 9, 6, spotColor);
}

const cutAngles = { frango: 0.12, peito: -0.15, assar: -0.08 };
const cutMasks = Object.fromEntries(Object.entries(cutAngles).map(([type, angle]) => {
  const end = 100 * Math.tan(angle);
  return [type, [
    new Path2D(`M-100 -100 H100 V${end} L-100 ${-end}Z`),
    new Path2D(`M-100 ${-end} L100 ${end} V100 H-100Z`),
  ]];
}));

function drawChicken(type, defective = false, defectKind = null, split = false) {
  ellipse(ctx, 2, 27, 62, 13, 'rgba(24, 42, 56, 0.16)');
  if (!split) {
    drawChickenBody(type, defective, defectKind);
    return;
  }
  const angle = cutAngles[type] ?? 0.1;
  const edgeY = 100 * Math.tan(angle);
  const masks = cutMasks[type] ?? cutMasks.frango;
  masks.forEach((mask, index) => {
    const offset = index === 0 ? -4.5 : 4.5;
    ctx.save();
    ctx.translate(-Math.sin(angle) * offset, Math.cos(angle) * offset);
    ctx.clip(mask);
    drawChickenBody(type, defective, defectKind);
    shape(ctx, `M-52 ${-edgeY * 0.52} L52 ${edgeY * 0.52}`, null, '#c97f72', 5);
    shape(ctx, `M-52 ${-edgeY * 0.52} L52 ${edgeY * 0.52}`, null, '#fde1d0', 2);
    ctx.restore();
  });
}

// ============================================================
// MÃOS, BRAÇOS (AVENTAL BRANCO + LUVA NITRÍLICA AZUL) E FACA ERGONÔMICA
// ============================================================
function drawCuttingBoard() {
  const bx = BENCH.x - 190;
  const by = BENCH.y - 78;
  const bw = 380;
  const bh = 164;
  // Sombra suave na bancada
  roundRect(ctx, bx + 4, by + 8, bw, bh, 14, 'rgba(22, 38, 52, 0.14)');
  // Tábua de polietileno branca sanitária
  roundRect(ctx, bx, by, bw, bh, 12, '#f9fbfc', '#bcc8d2', 2);
  // Canaleta sanitária interna
  roundRect(ctx, bx + 12, by + 12, bw - 24, bh - 24, 8, '#ffffff', '#dde5eb', 1.4);
  // Alça recortada discreta no topo
  roundRect(ctx, BENCH.x - 32, by + 2, 64, 7, 3.5, '#dce5ec');
}

// Sprites vetoriais de alta definição para as mãos, braços e faca
const handAssets = Object.fromEntries(['left-hand', 'right-knife'].map(name => {
  const image = new Image();
  image.addEventListener('load', () => {
    if (!running || paused) draw(performance.now());
  });
  image.src = new URL(`../assets/bench/${name}.svg`, import.meta.url);
  return [name, image];
}));

function drawSupportHand() {
  const img = handAssets['left-hand'];
  ctx.save();
  if (img.naturalWidth) {
    ctx.drawImage(img, BENCH.x - 392, BENCH.y - 44, 290, 225);
  }
  // Curativo branco limpo no dedo indicador se houve acidente no turno
  if (state.accidents > 0) {
    ctx.translate(BENCH.x - 165, BENCH.y + 34);
    ctx.rotate(-0.18);
    roundRect(ctx, -9, -7, 18, 14, 3, '#fff9f5', '#c8bdb4', 1.3);
    shape(ctx, 'M-3.5 0 H3.5 M0 -3.5 V3.5', null, '#c43b39', 1.6);
  }
  ctx.restore();
}

function drawKnifeAndHand(strikeAge) {
  const phase = strikeAge < IMPACT_MS
    ? strikeAge / IMPACT_MS
    : Math.max(0, 1 - (strikeAge - IMPACT_MS - 26) / (STRIKE_MS - IMPACT_MS - 26));
  const reach = Math.min(1, phase) ** (strikeAge < IMPACT_MS ? 2 : 3);
  const bench = state.cutting?.bench;
  const angle = bench ? (cutAngles[bench.meatType] ?? 0) : 0;
  const tremorLevel = state.fatigue + Math.min(state.accidents, 2) * 0.18;
  const tremor = reducedMotion.matches ? 0 : Math.sin(state.elapsed / 32) * tremorLevel * 0.045;

  const baseX = BENCH.x + 178 * (1 - reach);
  const baseY = BENCH.y + 34 * (1 - reach);
  const img = handAssets['right-knife'];

  ctx.save();
  ctx.translate(baseX, baseY);
  ctx.rotate(angle * reach + (-0.24 + tremor) * (1 - reach));
  if (img.naturalWidth) {
    // Alinha o ponto da lâmina ao centro de corte (BENCH)
    ctx.drawImage(img, -124, -84, 468, 234);
  }
  ctx.restore();

  // Clarão limpo no corte perfeito
  if (strikeAge < 120 && bench?.cut === 'perfect' && !reducedMotion.matches) {
    ctx.save();
    ctx.globalAlpha = 1 - strikeAge / 120;
    ctx.translate(BENCH.x, BENCH.y);
    ctx.rotate(angle);
    shape(ctx, 'M-96 0 L96 0', null, '#187954', 4);
    shape(ctx, 'M-96 0 L96 0', null, '#ffffff', 2);
    ctx.restore();
  }
}

// ============================================================
// MICRO-ANIMAÇÕES (JUICE)
// ============================================================
let particles = [];
let floatingTexts = [];
let discardAnims = [];
let exitSensorFlash = { color: null, isBad: false, until: 0 };
let benchTween = { id: null, startedAt: 0 };
let sealBanner = { text: '', color: '#1d7a56', until: 0 };

function spawnParticles(x, y, count, colors, spread) {
  if (reducedMotion.matches) return;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = spread * (0.3 + Math.random());
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - spread * 0.35,
      life: 0,
      max: 420 + Math.random() * 420,
      color: colors[i % colors.length],
      size: 1.5 + Math.random() * 2.4,
    });
  }
}

function spawnFloatingText(text, x, y, color = '#1d7a56') {
  if (reducedMotion.matches) return;
  floatingTexts.push({ text, x, y, color, life: 0, max: 880 });
}

function drawJuice(dt) {
  discardAnims = discardAnims.filter(a => (a.life += dt) < a.max);
  for (const a of discardAnims) {
    const t = a.life / a.max;
    const x = a.x + (180 - a.x) * t;
    const y = a.y + (470 - a.y) * (t * t);
    ctx.save();
    ctx.globalAlpha = 1 - t * 0.85;
    ctx.translate(x, y);
    ctx.rotate(t * 2.2);
    ctx.scale(0.84 * (1 - t * 0.4), 0.84 * (1 - t * 0.4));
    drawChicken(a.meatType, a.defective, a.defectKind, false);
    ctx.restore();
  }

  particles = particles.filter(p => (p.life += dt) < p.max);
  for (const p of particles) {
    p.x += p.vx * dt / 1000;
    p.y += p.vy * dt / 1000;
    p.vy += 320 * dt / 1000;
    ctx.globalAlpha = 1 - p.life / p.max;
    shape(ctx, `M${p.x} ${p.y} l${p.vx / 55} ${p.vy / 55}`, null, p.color, p.size);
  }
  ctx.globalAlpha = 1;

  floatingTexts = floatingTexts.filter(f => (f.life += dt) < f.max);
  for (const f of floatingTexts) {
    const t = f.life / f.max;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    label(ctx, f.text, f.x, f.y - t * 40, f.color, 14, 'center', '700');
    ctx.restore();
  }

  if (sealBanner.until > state.elapsed) {
    const alpha = Math.min(1, (sealBanner.until - state.elapsed) / 350);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(WIDTH / 2, 160);
    ctx.rotate(-0.04);
    roundRect(ctx, -124, -25, 248, 50, 10, '#ffffff', sealBanner.color, 2.5);
    label(ctx, sealBanner.text, 0, 6, sealBanner.color, 17, 'center', '700');
    ctx.restore();
  }
}

// ============================================================
// ESTEIRA DE AÇO INOX CLARA + SENSOR ÓPTICO
// ============================================================
function drawConveyorBelt(offset, showApprovalZone = false) {
  // Sombra suave projetada abaixo da esteira para dar profundidade
  ctx.save();
  ctx.translate(0, 10);
  ctx.fillStyle = 'rgba(20, 34, 48, 0.11)';
  ctx.fill(beltPath);
  ctx.restore();

  ctx.fillStyle = gradient(ctx, 0, 178, 25, 420, '#c2cfd9', '#e3ebf0', '#eef3f6', '#b7c5d0');
  ctx.fill(beltPath);
  ctx.save();
  ctx.clip(beltPath);
  for (let x = -220 + (offset % 62); x < 1100; x += 62) {
    shape(ctx, `M${x} 165 l-96 270`, null, 'rgba(65, 88, 104, 0.16)', 1.6);
    shape(ctx, `M${x + 2} 165 l-96 270`, null, 'rgba(255, 255, 255, 0.62)', 1.3);
  }
  if (showApprovalZone) {
    const sensorActive = exitSensorFlash.until > state.elapsed;
    ctx.fillStyle = sensorActive ? exitSensorFlash.color : 'rgba(29, 122, 86, 0.10)';
    ctx.fillRect(WIDTH - 84, 165, 92, 270);
  } else {
    for (const x of [65, WIDTH - 65]) shape(ctx, `M${x} 150 L${x - 40} 450`, null, 'rgba(29, 78, 104, 0.22)', 2);
  }
  ctx.restore();

  shape(ctx, 'M0 218 L1000 178 M0 416 L1000 326', null, '#8fa1af', 6);
  shape(ctx, 'M0 221 L1000 181 M0 412 L1000 323', null, '#f7fafc', 2);

  if (showApprovalZone) {
    const active = exitSensorFlash.until > state.elapsed;
    roundRect(ctx, WIDTH - 24, 176, 20, 150, 5, '#eef3f6', '#9fb1be', 1.4);
    const ledColor = active ? (exitSensorFlash.isBad ? '#c43d3b' : '#1d7a56') : '#bccad4';
    ellipse(ctx, WIDTH - 14, 212, 5, 5, ledColor);
    ellipse(ctx, WIDTH - 14, 290, 5, 5, ledColor);
  }
}

// ============================================================
// FASE 1 — INSPEÇÃO RÁPIDA COM MUITOS FRANGOS
// ============================================================
function drawInspectionPhase() {
  const offset = reducedMotion.matches ? 0 : (state.elapsed * state.speed / 1000);
  drawConveyorBelt(offset, true);

  // Calha de descarte minimalista
  roundRect(ctx, 36, 440, 316, 56, 10, 'rgba(255,255,255,0.92)', '#d6c2b4', 1.5);
  label(ctx, 'Calha de descarte · clique nos frangos infectados', 194, 464, '#8a4c13', 12, 'center', '700');
  label(ctx, 'Frangos saudáveis passam para o corte →', 194, 483, '#5d6d7c', 11, 'center', '500');

  const insp = state.inspection;
  const approved = insp ? insp.approved : 0;
  const needed = insp ? insp.needed : 9;
  const missed = insp ? insp.missedInfected.length : 0;
  roundRect(ctx, WIDTH - 278, 440, 242, 56, 10, 'rgba(255,255,255,0.92)', missed > 0 ? '#e3b0af' : '#c6d5df', 1.5);
  label(ctx, `Aprovados: ${approved} / ${needed}`, WIDTH - 157, 464, '#1d4e68', 13, 'center', '700');
  label(
    ctx,
    missed > 0 ? `${missed} infectado(s) passaram` : 'Linha limpa',
    WIDTH - 157,
    483,
    missed > 0 ? '#c43d3b' : '#1d7a56',
    11,
    'center',
    '600',
  );

  const pieces = running && insp ? insp.pieces : [
    { id: -1, x: 130, y: BELT_Y - 10, meatType: 'frango', defective: false },
    { id: -2, x: 270, y: BELT_Y + 8, meatType: 'frango', defective: true, defectKind: 'mancha' },
    { id: -3, x: 420, y: BELT_Y - 6, meatType: 'frango', defective: false },
    { id: -4, x: 560, y: BELT_Y + 10, meatType: 'frango', defective: false },
    { id: -5, x: 700, y: BELT_Y - 8, meatType: 'frango', defective: true, defectKind: 'hematoma' },
    { id: -6, x: 840, y: BELT_Y + 4, meatType: 'frango', defective: false },
  ];

  for (const piece of pieces) {
    const hovered = hoveredPieceId === piece.id && running && state.breakUntil === null;
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.scale(0.88, 0.88);
    if (hovered) {
      ctx.save();
      ctx.shadowColor = 'rgba(29, 78, 104, 0.45)';
      ctx.shadowBlur = 14;
      drawChicken(piece.meatType, piece.defective, piece.defectKind, false);
      ctx.restore();
    } else {
      drawChicken(piece.meatType, piece.defective, piece.defectKind, false);
    }
    ctx.restore();

    if (hovered) {
      pillTag('Descartar', piece.x, piece.y - 42, '#c43d3b', '#ffffff', 11);
    }
  }
}

// ============================================================
// FASE 2 — CORTE NA ESTEIRA (QTE TIMING-RING + MÃOS/FACA LIMPAS)
// ============================================================
const IMPACT_MS = 68;
const STRIKE_MS = 244;
let strike = null;

const cutSucceeded = (cut) => cut === 'perfect' || cut === 'good';

function drawCuttingBeltPiece(piece, highlight) {
  const complete = cutSucceeded(piece.cut);
  ctx.save();
  ctx.translate(piece.x, piece.y);
  ctx.scale(0.85, 0.85);
  if (piece.returned) {
    roundRect(
      ctx, -74, -40, 148, 80, 12,
      complete ? 'rgba(255,255,255,0.88)' : piece.cut === 'contaminated' ? 'rgba(252,236,235,0.92)' : 'rgba(241,244,247,0.88)',
      complete ? '#9fcab7' : piece.cut === 'contaminated' ? '#e3a6a4' : '#bcc8d2',
      2,
    );
  }
  if (highlight) {
    ctx.save();
    ctx.shadowColor = piece.defective ? 'rgba(196, 61, 59, 0.5)' : 'rgba(29, 78, 104, 0.45)';
    ctx.shadowBlur = 14;
    drawChicken(piece.meatType, piece.defective, piece.defectKind, piece.returned && complete);
    ctx.restore();
  } else {
    drawChicken(piece.meatType, piece.defective, piece.defectKind, piece.returned && complete);
  }
  ctx.restore();

  if (piece.returned) {
    const labelText = complete ? 'Pronto' : piece.cut === 'contaminated' ? 'Contaminado' : 'Incompleto';
    const bg = complete ? '#e7f5ef' : piece.cut === 'contaminated' ? '#fceceb' : '#fdf3e4';
    const fg = complete ? '#1d7a56' : piece.cut === 'contaminated' ? '#c43d3b' : '#b86b11';
    pillTag(labelText, piece.x, piece.y - 42, bg, fg, 10, fg);
  } else if (piece.defective) {
    pillTag('Infectado', piece.x, piece.y - 44, '#c43d3b', '#ffffff', 10);
  } else if (highlight) {
    pillTag('E · Pegar', piece.x, piece.y - 44, '#1d4e68', '#ffffff', 11);
  }
}

function drawCuttingPhase() {
  const cut = state.cutting;
  if (!cut) return;

  const offset = reducedMotion.matches ? 0 : (state.elapsed * state.speed / 1000);
  drawConveyorBelt(offset, false);

  const target = grabbable(state);
  for (const piece of cut.pieces) {
    const canGrab = piece === target && !cut.bench && state.breakUntil === null && state.elapsed >= state.injuredUntil;
    drawCuttingBeltPiece(piece, canGrab);
  }

  // Placar discreto e legível do lote
  const remainingCount = cut.queue.length + cut.pieces.filter(p => !p.returned).length + (cut.bench ? 1 : 0);
  pillTag(`Lote: ${cut.processed}/${cut.healthyTotal} cortados · ${remainingCount} na fila`, 170, 166, 'rgba(255,255,255,0.92)', '#17212b', 11, '#c7d1db');
  if (cut.infectedInBatch > 0) {
    pillTag(`${cut.infectedInBatch} infectado(s) vieram da inspeção`, WIDTH - 165, 166, '#fceceb', '#c43d3b', 11, '#e8b3b2');
  }

  drawCuttingBoard();
  drawSupportHand();

  const strikeAge = strike && strike.id === cut.bench?.id && !reducedMotion.matches
    ? state.elapsed - strike.startedAt
    : Infinity;

  const piece = cut.bench;
  if (!piece) {
    label(ctx, 'Bancada livre', BENCH.x, BENCH.y - 4, '#5d6d7c', 15, 'center', '700');
    if (running && target && state.breakUntil === null && state.elapsed >= state.injuredUntil) {
      label(ctx, 'Pressione E ou clique no frango', BENCH.x, BENCH.y + 18, '#1d4e68', 13, 'center', '600');
    }
  } else {
    const tweenT = benchTween.id === piece.id && !reducedMotion.matches
      ? Math.min(1, (state.elapsed - benchTween.startedAt) / 130)
      : 1;
    const ease = 1 - (1 - tweenT) ** 3;
    const drawY = BENCH.y - (1 - ease) * 95;
    const drawScale = 0.88 + (BENCH.scale - 0.88) * ease;

    ctx.save();
    ctx.translate(BENCH.x, drawY);
    ctx.scale(drawScale, drawScale);
    const complete = cutSucceeded(piece.cut);
    drawChicken(piece.meatType, piece.defective, piece.defectKind, complete && strikeAge >= IMPACT_MS);
    ctx.restore();

    let instruction;
    if (piece.cut === null && piece.timing) {
      const { startedAt, goodFrom, perfectFrom, perfectUntil, deadline } = piece.timing;
      const radius = (at) => 16 + 58 * (deadline - at) / Math.max(1, deadline - startedAt);
      const band = (from, until, color, dashed = false) => {
        ctx.beginPath();
        ctx.arc(BENCH.x, BENCH.y, (radius(from) + radius(until)) / 2, 0, 2 * Math.PI);
        ctx.lineWidth = Math.max(2, radius(from) - radius(until));
        ctx.strokeStyle = color;
        ctx.setLineDash(dashed ? [4, 3] : []);
        ctx.stroke();
        ctx.setLineDash([]);
      };
      band(goodFrom, deadline, 'rgba(29, 78, 104, 0.24)');
      band(perfectFrom, perfectUntil, piece.defective ? 'rgba(196, 61, 59, 0.25)' : 'rgba(29, 122, 86, 0.28)');
      band(perfectFrom, perfectUntil, piece.defective ? '#c43d3b' : '#1d7a56', true);

      const ring = radius(state.elapsed);
      ctx.beginPath();
      ctx.arc(BENCH.x, BENCH.y, ring, 0, 2 * Math.PI);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#17212b';
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      const perfect = state.elapsed >= perfectFrom && state.elapsed <= perfectUntil;
      instruction = piece.defective
        ? 'Infectado · aperte E para descartar'
        : perfect ? 'CORTE AGORA!' : state.elapsed >= goodFrom ? 'Bom corte' : 'Aguarde o anel';
    } else {
      instruction = cutSucceeded(piece.cut)
        ? 'Pronto · E para devolver'
        : piece.cut === 'contaminated'
          ? 'Contaminado · E para devolver'
          : 'Incompleto · E para devolver';
    }
    pillTag(
      instruction,
      BENCH.x,
      BENCH.y - 84,
      piece.defective ? '#c43d3b' : '#17212b',
      '#ffffff',
      12,
    );
  }

  drawKnifeAndHand(strikeAge);
}

// ============================================================
// FASE 3 — EMBALAGEM E BALANÇA (ESTÉTICA LIMPA E MINIMALISTA)
// ============================================================
const PACK_CARD_RECTS = PACKAGING_OPTIONS.map((opt, idx) => ({
  ...opt,
  x: 78 + idx * 290,
  y: 54,
  w: 266,
  h: 62,
}));

const TRAY_RECT = { x: 64, y: 142, w: 376, h: 338 };
const SCALE_RECT = { x: 472, y: 142, w: 464, h: 338 };
const SCALE_PLATTER = { x: 504, y: 268, w: 400, h: 126 };
const SEAL_BTN_RECT = { x: 574, y: 414, w: 260, h: 46 };

const cutPortionPaths = [
  new Path2D('M-34 8 C-38 -8 -22 -22 0 -22 C24 -22 38 -8 34 8 C28 22 -26 22 -34 8Z'),
  new Path2D('M-30 10 C-36 -6 -16 -24 6 -20 C28 -18 36 -2 30 12 C22 24 -20 22 -30 10Z'),
  new Path2D('M-32 6 C-34 -12 -18 -20 4 -22 C26 -24 38 -6 32 10 C24 22 -24 20 -32 6Z'),
];

function getTraySlotCenter(slot) {
  const col = slot % 2;
  const row = Math.floor(slot / 2);
  return { x: TRAY_RECT.x + 104 + col * 168, y: TRAY_RECT.y + 84 + row * 94 };
}

function getScalePieceCenter(indexOnScale, sink = 0) {
  const col = indexOnScale % 3;
  const row = Math.floor(indexOnScale / 3);
  return { x: SCALE_PLATTER.x + 86 + col * 114, y: SCALE_PLATTER.y + 50 + sink + row * 46 };
}

function drawSelectedPackageArt(packId, x, y, w, h) {
  if (packId === 'bandeja') {
    roundRect(ctx, x + 12, y + 10, w - 24, h - 18, 12, '#ffffff', '#b8c8d4', 2);
    roundRect(ctx, x + 20, y + 16, w - 40, h - 30, 8, '#f5f9fb', '#d6e3ec', 1.2);
  } else if (packId === 'vacuo') {
    roundRect(ctx, x + 18, y + 8, w - 36, h - 16, 6, '#fffaf2', '#d9a45b', 2);
    ctx.setLineDash([6, 4]);
    shape(ctx, `M${x + 24} ${y + 20} H${x + w - 24}`, null, '#d9a45b', 1.4);
    ctx.setLineDash([]);
  } else if (packId === 'caixa') {
    roundRect(ctx, x + 12, y + 8, w - 24, h - 14, 5, '#edf6f2', '#64a389', 2.2);
    roundRect(ctx, x + 22, y + 16, w - 44, h - 30, 3, '#f7fbf9', '#a9d1c0', 1.2);
  }
}

function drawPackagingPhase() {
  const pack = state.packaging;
  if (!pack) return;

  // Dica clara no topo indicando qual corte/pedido está sendo embalado
  const orderLabel = state.order ? `Pedido ${pack.orderIndex + 1}/${pack.totalOrders}: ${state.order.name}` : 'Embalagem';
  const reqOpt = PACKAGING_OPTIONS.find(o => o.id === pack.requiredPackage);
  const tipText = `${orderLabel} · Dica: use ${reqOpt ? reqOpt.name : 'a embalagem compatível'}`;
  pillTag(tipText, WIDTH / 2, 34, '#e8f1f6', '#1a4d68', 11.5, '#c8dae6');

  for (const card of PACK_CARD_RECTS) {
    const selected = pack.selectedPackage === card.id;
    const isCorrect = card.id === pack.requiredPackage;
    let bg = '#ffffff';
    let border = '#cdd7e0';
    let titleColor = '#17212b';
    let subColor = '#5d6d7c';
    let iconStroke = '#1d4e68';

    if (selected) {
      if (isCorrect) {
        bg = '#187954';
        border = '#125c40';
        titleColor = '#ffffff';
        subColor = '#d2f2e4';
        iconStroke = '#ffffff';
      } else {
        bg = '#c43b39';
        border = '#992b29';
        titleColor = '#ffffff';
        subColor = '#fbd7d6';
        iconStroke = '#ffffff';
      }
    }

    roundRect(ctx, card.x, card.y, card.w, card.h, 10, bg, border, selected ? 2.2 : 1.4);
    const ix = card.x + 28;
    const iy = card.y + 31;
    if (card.id === 'bandeja') {
      roundRect(ctx, ix - 15, iy - 9, 30, 18, 4, 'transparent', iconStroke, 1.8);
    } else if (card.id === 'vacuo') {
      roundRect(ctx, ix - 12, iy - 13, 24, 26, 3, 'transparent', iconStroke, 1.8);
      shape(ctx, `M${ix - 12} ${iy - 7} H${ix + 12}`, null, iconStroke, 1.4);
    } else {
      roundRect(ctx, ix - 14, iy - 11, 28, 22, 2, 'transparent', iconStroke, 1.8);
      shape(ctx, `M${ix - 14} ${iy - 1} H${ix + 14}`, null, iconStroke, 1.4);
    }
    label(ctx, card.name, card.x + 54, card.y + 27, titleColor, 13, 'left', '700');
    const subText = selected
      ? (isCorrect ? '✓ Embalagem correta' : '✕ Incompatível com este corte')
      : card.hint;
    label(ctx, subText, card.x + 54, card.y + 46, subColor, 11, 'left', selected ? '600' : '500');
  }

  // Bandeja de cortes
  roundRect(ctx, TRAY_RECT.x, TRAY_RECT.y, TRAY_RECT.w, TRAY_RECT.h, 12, '#ffffff', '#cfd9e1', 1.5);
  label(ctx, 'Cortes prontos · arraste para a balança', TRAY_RECT.x + 18, TRAY_RECT.y + 26, '#5d6d7c', 12, 'left', '600');

  // Balança digital
  roundRect(ctx, SCALE_RECT.x, SCALE_RECT.y, SCALE_RECT.w, SCALE_RECT.h, 12, '#ffffff', '#cfd9e1', 1.5);

  const { actualWeight, displayedWeight, oscillation, inRange } = getScaleWeight(state);
  const displayInRange = displayedWeight >= pack.minWeight && displayedWeight <= pack.maxWeight;
  const sink = Math.min(7, actualWeight / 180);

  // Visor digital limpo
  roundRect(ctx, SCALE_RECT.x + 20, SCALE_RECT.y + 16, 424, 96, 8, '#f4f7f9', '#d2dce4', 1.4);
  label(ctx, `Faixa verde: ${pack.minWeight}g – ${pack.maxWeight}g`, SCALE_RECT.x + 34, SCALE_RECT.y + 38, '#1d7a56', 12, 'left', '700');
  const readoutColor = actualWeight === 0 ? '#8a9aa8' : displayInRange ? '#1d7a56' : '#b86b11';
  monoLabel(ctx, `${String(displayedWeight).padStart(4, ' ')} g`, SCALE_RECT.x + 428, SCALE_RECT.y + 45, readoutColor, 26, 'right');

  if (Math.abs(oscillation) >= 10) {
    label(ctx, 'Oscilação por fadiga', SCALE_RECT.x + 34, SCALE_RECT.y + 56, '#c43d3b', 11, 'left', '600');
  }

  const barX = SCALE_RECT.x + 34;
  const barY = SCALE_RECT.y + 68;
  const barW = 396;
  const barH = 24;
  const maxBarWeight = pack.maxWeight + 350;
  roundRect(ctx, barX, barY, barW, barH, 6, '#e6ecf0', '#cfd9e1', 1.2);

  const greenStart = barX + (pack.minWeight / maxBarWeight) * barW;
  const greenWidth = ((pack.maxWeight - pack.minWeight) / maxBarWeight) * barW;
  ctx.fillStyle = '#c8eadb';
  ctx.fillRect(greenStart, barY + 2, greenWidth, barH - 4);
  ctx.strokeStyle = '#1d7a56';
  ctx.lineWidth = 2;
  ctx.strokeRect(greenStart, barY + 1, greenWidth, barH - 2);

  const clampedW = Math.min(maxBarWeight, Math.max(0, displayedWeight));
  const needleX = barX + (clampedW / maxBarWeight) * barW;
  ctx.fillStyle = '#17212b';
  ctx.fillRect(needleX - 2, barY - 4, 4, barH + 8);

  // Prato da balança
  roundRect(ctx, SCALE_PLATTER.x + 28, SCALE_PLATTER.y + SCALE_PLATTER.h - 4, SCALE_PLATTER.w - 56, 10, 4, '#cfd9e1');
  const packOpt = PACKAGING_OPTIONS.find(o => o.id === pack.selectedPackage);
  roundRect(
    ctx, SCALE_PLATTER.x, SCALE_PLATTER.y + sink, SCALE_PLATTER.w, SCALE_PLATTER.h, 10,
    '#f4f7f9',
    packOpt ? '#1d4e68' : '#cfd9e1',
    packOpt ? 2 : 1.4,
  );
  if (packOpt) {
    drawSelectedPackageArt(packOpt.id, SCALE_PLATTER.x, SCALE_PLATTER.y + sink, SCALE_PLATTER.w, SCALE_PLATTER.h);
    label(ctx, packOpt.name, SCALE_PLATTER.x + 20, SCALE_PLATTER.y + sink + 23, '#5d6d7c', 11, 'left', '600');
  } else {
    label(ctx, 'Selecione a embalagem acima', SCALE_PLATTER.x + SCALE_PLATTER.w / 2, SCALE_PLATTER.y + 66, '#7a8a98', 13, 'center', '500');
  }

  // Botão Selar no canvas
  const canSeal = Boolean(pack.selectedPackage) && actualWeight > 0 && state.breakUntil === null;
  roundRect(
    ctx, SEAL_BTN_RECT.x, SEAL_BTN_RECT.y, SEAL_BTN_RECT.w, SEAL_BTN_RECT.h, 8,
    canSeal ? (inRange ? '#1d7a56' : '#1d4e68') : '#e6ecf0',
    null,
  );
  label(
    ctx,
    'Selar e entregar',
    SEAL_BTN_RECT.x + SEAL_BTN_RECT.w / 2,
    SEAL_BTN_RECT.y + 28,
    canSeal ? '#ffffff' : '#8a9aa8',
    14,
    'center',
    '700',
  );

  let onScaleIdx = 0;
  for (const piece of pack.trayPieces) {
    if (draggingPackPieceId === piece.id) continue;
    const pos = piece.onScale ? getScalePieceCenter(onScaleIdx++, sink) : getTraySlotCenter(piece.traySlot);
    drawPackCutPiece(piece, pos.x, pos.y, false);
  }
  if (draggingPackPieceId) {
    const dragged = pack.trayPieces.find(p => p.id === draggingPackPieceId);
    if (dragged) {
      const tremor = getFatigueTremor(state);
      const dx = reducedMotion.matches ? 0 : tremor.dx * 0.55;
      const dy = reducedMotion.matches ? 0 : tremor.dy * 0.55;
      drawPackCutPiece(dragged, pointerPos.x + dx, pointerPos.y + dy, true);
    }
  }
}

function drawPackCutPiece(piece, x, y, lifted) {
  ctx.save();
  ctx.translate(x, y);
  if (lifted) ctx.scale(1.1, 1.1);
  const p = cutPortionPaths[piece.shapeIndex % cutPortionPaths.length];
  ellipse(ctx, 2, lifted ? 19 : 13, 33, 9, 'rgba(20, 36, 48, 0.14)');
  const fill = state.packaging?.meatType === 'assar' ? chickenRoast : chickenBreast;
  shape(ctx, p, fill, lifted ? '#1d4e68' : chickenStroke, lifted ? 2.4 : 1.6);
  monoLabel(ctx, `${piece.weight}g`, 0, 5, '#17212b', 11, 'center');
  ctx.restore();
}

// ============================================================
// EFEITOS DE FADIGA, PAUSA NR-36 E LOOP PRINCIPAL
// ============================================================
let state = createShift();
let running = false;
let paused = false;
let pausedAt = 0;
let pauseOffset = 0;
let frame = 0;
let lastFrame = 0;
let lastDraw = 0;
let feedbackUntil = 0;
let feedbackPriority = 0;
let seenEvents = 0;
let flash = 0;
let shake = 0;

let pointerPos = { x: 640, y: 310 };
let hoveredPieceId = null;
let draggingPackPieceId = null;

const gameTime = (timestamp) => timestamp - pauseOffset;

function drawFatigueEffects() {
  // Fadiga visual intermediária (apenas na Inspeção e no Corte): atrapalha perceptivelmente sem cegar
  if (state.phase === PHASES.PACKAGING) return;
  const f = state.fatigue;
  if (f <= 0.12) return;
  const level = (f - 0.12) / 0.88;
  const pulse = reducedMotion.matches ? 0 : (0.5 + 0.5 * Math.sin(state.elapsed / 260));
  const innerRadius = Math.max(135, 300 - level * 145 - pulse * level * 14);
  const outerRadius = Math.max(410, 620 - level * 140);
  const vig = ctx.createRadialGradient(500, 260, innerRadius, 500, 260, outerRadius);
  vig.addColorStop(0, `rgba(12, 18, 26, ${Math.max(0, (f - 0.65) * 0.28)})`);
  vig.addColorStop(1, `rgba(10, 16, 24, ${Math.min(0.66, level * 0.64)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(-20, -20, WIDTH + 40, HEIGHT + 40);
}

function drawOverlays() {
  if (state.elapsed < state.injuredUntil) {
    ctx.fillStyle = 'rgba(196, 61, 59, 0.28)';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const seconds = ((state.injuredUntil - state.elapsed) / 1000).toFixed(1).replace('.', ',');
    pillTag(`Acidente · Curativo (${seconds} s)`, WIDTH / 2, HEIGHT / 2, '#c43d3b', '#ffffff', 16);
  }
  if (state.breakUntil !== null) {
    ctx.fillStyle = 'rgba(243, 245, 247, 0.82)';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const seconds = ((state.breakUntil - state.elapsed) / 1000).toFixed(1).replace('.', ',');
    pillTag(`Pausa NR-36 · ${seconds} s`, WIDTH / 2, 232, '#1d4e68', '#ffffff', 18);
    label(ctx, 'Recuperando fadiga · o relógio do turno continua correndo.', WIDTH / 2, 270, '#445564', 13, 'center', '600');
  }
}

function draw(now) {
  const dt = Math.min(100, Math.max(0, now - lastDraw));
  lastDraw = now;
  ctx.save();

  // Fadiga treme a tela nas 3 etapas (incluindo a Embalagem se chegar cansado)
  const fatigueShake = running && state.breakUntil === null && state.fatigue >= 0.35
    ? ((state.fatigue - 0.35) / 0.65) * 4.4
    : 0;
  const totalShake = shake * 11 + fatigueShake;
  if (totalShake > 0.2 && !reducedMotion.matches) {
    ctx.translate((Math.random() - 0.5) * totalShake * 2, (Math.random() - 0.5) * totalShake * 2);
  }

  ctx.drawImage(background, 0, 0);

  if (!running || state.phase === PHASES.INSPECTION) {
    drawInspectionPhase();
    drawColdMist();
  } else if (state.phase === PHASES.CUTTING) {
    drawCuttingPhase();
    drawColdMist();
  } else if (state.phase === PHASES.PACKAGING) {
    drawPackagingPhase();
  }

  drawJuice(dt);
  drawFatigueEffects();
  drawOverlays();

  if (flash > 0) {
    ctx.fillStyle = `rgba(196, 61, 59, ${flash * 0.32})`;
    ctx.fillRect(-20, -20, WIDTH + 40, HEIGHT + 40);
  }
  ctx.restore();
  flash = Math.max(0, flash - dt / 500);
  shake = Math.max(0, shake - dt / 350);
}

// ============================================================
// HUD MINIMALISTA, ÁUDIO E FEEDBACK
// ============================================================
const hud = {
  meter: byId('fatigue'),
  fatigue: byId('fatigue-value'),
  breakState: byId('break-state'),
  hour: byId('hour'),
  clock: byId('clock'),
  remaining: byId('time-left'),
  processed: byId('processed'),
  losses: byId('losses'),
  deductions: byId('deductions'),
  orderBanner: byId('order-banner'),
  phaseHint: byId('phase-hint'),
  pillInspection: byId('pill-inspection'),
  pillCutting: byId('pill-cutting'),
  pillPackaging: byId('pill-packaging'),
};

const grabButton = byId('grab');
const cutButton = byId('cut');
const breakButton = byId('break');
const sealButton = byId('seal');
const helpButton = byId('help-btn');
const endShiftTopButton = byId('end-shift');
const coachModal = byId('coach-modal');
const coachBadge = byId('coach-badge');
const coachTitle = byId('coach-title');
const coachDesc = byId('coach-desc');
const coachList = byId('coach-list');
const coachOk = byId('coach-ok');
const feedback = byId('feedback');
const audioButton = byId('audio');
byId('target').textContent = String(TARGET_ORDERS);

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function updateText(el, value) {
  if (el && el.textContent !== value) el.textContent = value;
}

function percent(value) {
  return `${Math.round(value * 100)}%`;
}

const PHASE_HINTS = {
  [PHASES.INSPECTION]: 'Clique nos frangos infectados na esteira rápida antes que passem para o corte.',
  [PHASES.CUTTING]: 'E ou clique pega o frango · Clique ou Espaço corta em CORTE AGORA · E devolve.',
  [PHASES.PACKAGING]: 'Escolha a embalagem compatível, arraste os cortes até a faixa verde e clique em Selar.',
};

function updateHud() {
  const minutes = Math.floor((state.elapsed / SHIFT_MS) * 480);
  const two = (v) => String(v).padStart(2, '0');
  updateText(hud.clock, `${two(6 + Math.floor(minutes / 60))}:${two(minutes % 60)}`);
  updateText(hud.hour, `H${state.hour + 1}/${HOURS}`);
  updateText(hud.remaining, `${Math.ceil((SHIFT_MS - state.elapsed) / 1000)}s`);
  updateText(hud.processed, String(state.ordersCompleted));

  const rep = report(state);
  if (hud.deductions) {
    hud.deductions.hidden = rep.deductions <= 0;
    updateText(hud.deductions, `-${money.format(rep.deductions / 100)}`);
  }
  updateText(hud.fatigue, percent(state.fatigue));
  if (hud.meter.value !== state.fatigue) hud.meter.value = state.fatigue;

  const status = breakStatus(state);
  let showBreakPill = false;
  let breakText = 'NR-36';
  let breakMode = 'ready';
  if (status.reason === 'break') {
    breakText = `Pausa ${Math.ceil(status.remaining / 1000)}s`;
    breakMode = 'active';
    showBreakPill = true;
  } else if (status.reason === 'cooldown') {
    breakText = `Recarga ${Math.ceil(status.remaining / 1000)}s`;
    breakMode = 'wait';
    showBreakPill = true;
  } else if (running && state.fatigue >= 0.65 && status.ready) {
    breakText = 'Pausar (P)';
    breakMode = 'urgent';
    showBreakPill = true;
  }
  hud.breakState.hidden = !showBreakPill;
  updateText(hud.breakState, breakText);
  hud.breakState.dataset.state = breakMode;

  const phaseOrder = [PHASES.INSPECTION, PHASES.CUTTING, PHASES.PACKAGING];
  const currentIdx = phaseOrder.indexOf(state.phase);
  [hud.pillInspection, hud.pillCutting, hud.pillPackaging].forEach((pill, idx) => {
    pill.dataset.active = String(running && idx === currentIdx);
    pill.dataset.done = String(running && idx < currentIdx);
  });

  if (state.order) {
    if (state.phase === PHASES.PACKAGING && state.packaging) {
      updateText(hud.orderBanner, `Embalagem ${state.packaging.orderIndex + 1}/${state.packaging.totalOrders} · ${state.order.name}`);
    } else {
      updateText(hud.orderBanner, state.order.name);
    }
  }
  updateText(hud.phaseHint, PHASE_HINTS[state.phase] ?? '');

  const playing = running && !paused;
  endShiftTopButton.hidden = !running;
  helpButton.hidden = !running;
  breakButton.disabled = !playing || !status.ready;
  breakButton.dataset.urgent = String(playing && status.ready && state.fatigue >= 0.65);

  const isCut = playing && state.phase === PHASES.CUTTING && Boolean(state.cutting);
  grabButton.hidden = !isCut;
  cutButton.hidden = !isCut;
  if (isCut) {
    const hasBench = Boolean(state.cutting.bench);
    grabButton.disabled = state.breakUntil !== null || (!hasBench && (state.elapsed < state.injuredUntil || !grabbable(state)));
    const mode = hasBench ? 'release' : 'grab';
    if (grabButton.dataset.mode !== mode) {
      grabButton.dataset.mode = mode;
      grabButton.innerHTML = `${mode === 'release' ? 'Devolver' : 'Pegar'} <kbd>E</kbd>`;
    }
    cutButton.disabled = state.breakUntil !== null || state.elapsed < state.injuredUntil || !hasBench || state.cutting.bench.cut !== null;
  }

  const isPack = playing && state.phase === PHASES.PACKAGING && Boolean(state.packaging);
  sealButton.hidden = !isPack;
  if (isPack) {
    const { actualWeight } = getScaleWeight(state);
    sealButton.disabled = state.breakUntil !== null || !state.packaging.selectedPackage || actualWeight <= 0;
  }
}

// Web Audio procedural
let audioContext;
let hum = null;

function soundOn() {
  return audioButton.getAttribute('aria-pressed') === 'true' && audioContext?.state === 'running';
}

function unlockAudio() {
  if (audioButton.getAttribute('aria-pressed') !== 'true' || !window.AudioContext) return;
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state !== 'running') audioContext.resume().catch(() => {});
  } catch {
    // Sem áudio.
  }
}

function startHum() {
  if (hum || !soundOn() || !running || paused) return;
  const oscillator = audioContext.createOscillator();
  const filter = audioContext.createBiquadFilter();
  const gain = audioContext.createGain();
  oscillator.type = 'sawtooth';
  oscillator.frequency.value = 46;
  filter.type = 'lowpass';
  filter.frequency.value = 170;
  gain.gain.value = 0.014;
  oscillator.connect(filter).connect(gain).connect(audioContext.destination);
  oscillator.start();
  hum = { oscillator, gain };
}

function stopHum() {
  if (!hum) return;
  const now = audioContext.currentTime;
  hum.gain.gain.setTargetAtTime(0, now, 0.05);
  hum.oscillator.stop(now + 0.3);
  hum = null;
}

function tone(frequencies, duration, { type = 'sine', volume = 0.05, slide = 1, delay = 0 } = {}) {
  if (!soundOn()) return;
  const start = audioContext.currentTime + delay;
  for (const frequency of frequencies) {
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    osc.frequency.exponentialRampToValueAtTime(frequency * slide, start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain).connect(audioContext.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }
}

function noise(duration, frequency, volume, filterType = 'lowpass') {
  if (!soundOn()) return;
  const buffer = audioContext.createBuffer(1, Math.ceil(audioContext.sampleRate * duration), audioContext.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 3;
  const source = audioContext.createBufferSource();
  const filter = audioContext.createBiquadFilter();
  const gain = audioContext.createGain();
  source.buffer = buffer;
  filter.type = filterType;
  filter.frequency.value = frequency;
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(audioContext.destination);
  source.start();
}

const sounds = {
  ok: () => tone([720, 1080], 0.12, { volume: 0.045, slide: 1.05 }),
  perfect: () => tone([1040, 1760, 2600], 0.16, { volume: 0.05, slide: 0.84 }),
  good: () => tone([910, 1540], 0.14, { volume: 0.045, slide: 0.84 }),
  warn: () => tone([240], 0.16, { type: 'square', volume: 0.04, slide: 0.78 }),
  accident: () => { noise(0.15, 680, 0.5); tone([170], 0.32, { type: 'square', volume: 0.05, slide: 0.55 }); },
  delivered: () => { tone([520, 780], 0.12, { type: 'triangle', volume: 0.06 }); tone([1040], 0.2, { type: 'triangle', volume: 0.06, delay: 0.1 }); },
  phase: () => tone([560, 840], 0.14, { type: 'triangle', volume: 0.05 }),
  break: () => tone([440, 660], 0.45, { volume: 0.05, slide: 1.2 }),
  click: () => tone([340], 0.06, { type: 'triangle', volume: 0.05 }),
};

function announce(kind, message, now, priority = 1) {
  if (now < feedbackUntil && priority < feedbackPriority) return;
  feedback.dataset.kind = kind;
  feedback.textContent = message;
  feedbackUntil = now + (priority > 1 ? 2200 : 1500);
  feedbackPriority = priority;
}

const blockedMessages = {
  break: 'Em pausa NR-36 · recuperando',
  injured: 'Mão ferida · aguarde curativo',
  cooldown: 'Pausa NR-36 em recarga',
  busy: 'Devolva o frango antes da pausa',
  'no-piece': 'Bancada vazia · E ou clique na esteira',
  resolved: 'Corte concluído · E para devolver',
  'no-package': 'Selecione a embalagem compatível',
  'empty-scale': 'Coloque cortes na balança primeiro',
};

function presentEvent(event, now) {
  switch (event.kind) {
    case 'inspect-discard-ok':
      announce('good', `Frango infectado descartado · +${event.points} pts`, now);
      sounds.ok();
      break;
    case 'inspect-discard-wrong':
      announce('warn', 'Descartou frango saudável! (-desconto)', now, 2);
      shake = 0.5;
      sounds.warn();
      break;
    case 'inspect-missed-defect':
      announce('danger', 'Frango infectado escapou para o corte!', now, 2);
      exitSensorFlash = { color: 'rgba(196, 61, 59, 0.24)', isBad: true, until: state.elapsed + 360 };
      spawnFloatingText('INFECTADO!', WIDTH - 72, BELT_Y - 30, '#c43d3b');
      shake = 0.55;
      sounds.warn();
      break;
    case 'inspect-approved':
      exitSensorFlash = { color: 'rgba(29, 122, 86, 0.22)', isBad: false, until: state.elapsed + 240 };
      spawnFloatingText('OK', WIDTH - 64, BELT_Y - 26, '#1d7a56');
      sounds.click();
      break;
    case 'phase-change':
      draggingPackPieceId = null;
      strike = null;
      if (event.phase === PHASES.CUTTING) {
        const infNote = event.infectedInBatch > 0 ? ` · ${event.infectedInBatch} infectado(s) no lote` : '';
        announce(event.infectedInBatch > 0 ? 'warn' : 'good', `Estação 2 · Corte (${event.order})${infNote}`, now, 2);
      } else if (event.phase === PHASES.PACKAGING) {
        announce('good', `Estação 3 · Embalagem (${event.order})`, now, 2);
      } else {
        announce('good', `Pedido #${state.order?.number} · Inspeção`, now, 2);
      }
      sounds.phase();
      break;
    case 'grab':
      benchTween = { id: event.id, startedAt: state.elapsed };
      announce(event.defective ? 'danger' : 'good', event.defective ? 'Frango infectado! Aperte E para devolver sem cortar' : 'Espere CORTE AGORA', now);
      sounds.click();
      break;
    case 'cut-perfect':
    case 'cut-good':
      strike = { id: event.id, startedAt: state.elapsed };
      announce('good', `${event.kind === 'cut-perfect' ? 'Corte perfeito' : 'Bom corte'} +${event.points} · E devolve`, now);
      spawnFloatingText(event.kind === 'cut-perfect' ? `+${event.points} Perfeito` : `+${event.points}`, BENCH.x, BENCH.y - 44, event.kind === 'cut-perfect' ? '#1d7a56' : '#b86b11');
      if (event.kind === 'cut-perfect') spawnParticles(BENCH.x, BENCH.y, 14, ['#1d7a56', '#77d9b3', '#ffffff'], 95);
      sounds[event.kind === 'cut-perfect' ? 'perfect' : 'good']();
      break;
    case 'cut-error':
      announce('warn', 'Corte cedo demais · E devolve', now, 2);
      spawnFloatingText('Cedo demais', BENCH.x, BENCH.y - 44, '#b86b11');
      shake = 0.35;
      sounds.warn();
      break;
    case 'cut-contaminated':
      announce('danger', 'Contaminação! Cortou frango infectado (-desconto)', now, 3);
      spawnFloatingText('Contaminado!', BENCH.x, BENCH.y - 44, '#c43d3b');
      flash = 0.6;
      shake = 0.75;
      sounds.warn();
      break;
    case 'cut-done':
      sounds.ok();
      break;
    case 'cut-bad':
      announce('warn', 'Devolvido incompleto · desconto', now, 2);
      sounds.warn();
      break;
    case 'infected-avoided':
      announce('good', 'Infectado removido sem contaminar', now);
      sounds.click();
      break;
    case 'cut-lost':
      announce('warn', 'Frango perdido no fim da esteira', now, 2);
      sounds.warn();
      break;
    case 'accident':
      announce('danger', 'Acidente · tempo esgotado! Curativo e desconto', now, 3);
      spawnParticles(BENCH.x - 40, BENCH.y, 28, ['#c43d3b', '#962726', '#f28b89'], 125);
      spawnFloatingText('Acidente!', BENCH.x, BENCH.y - 40, '#c43d3b');
      flash = 0.9;
      shake = 0.9;
      sounds.accident();
      break;
    case 'package-select':
    case 'scale-add':
    case 'scale-remove':
      sounds.click();
      break;
    case 'order-delivered':
      announce('good', `Pedido #${event.orderNumber} entregue (${event.weight}g) · +${event.points} pts`, now, 2);
      spawnParticles(SCALE_PLATTER.x + 200, SCALE_PLATTER.y + 40, 22, ['#1d7a56', '#1d4e68', '#d98218'], 110);
      sealBanner = { text: 'Pedido entregue', color: '#1d7a56', until: state.elapsed + 1100 };
      sounds.delivered();
      break;
    case 'package-wrong':
      announce('danger', 'Embalagem incompatível! Pacote rejeitado', now, 3);
      sealBanner = { text: 'Embalagem errada', color: '#c43d3b', until: state.elapsed + 1100 };
      shake = 0.55;
      sounds.warn();
      break;
    case 'package-weight-error':
      announce('danger', `Peso fora da faixa (${event.actualWeight}g)! Rejeitado`, now, 3);
      sealBanner = { text: 'Peso rejeitado', color: '#c43d3b', until: state.elapsed + 1100 };
      shake = 0.55;
      sounds.warn();
      break;
    case 'break':
      draggingPackPieceId = null;
      announce('good', 'Pausa NR-36 · recuperando fadiga', now, 2);
      sounds.break();
      break;
    case 'break-end':
      announce('good', 'Fim da pausa · de volta à linha', now);
      sounds.ok();
      break;
    case 'hour': {
      const behind = event.ordersCompleted < event.expected;
      if (behind) {
        announce('warn', `Hora ${event.hour + 1} · abaixo da meta (${event.ordersCompleted}/${event.expected})`, now, 2);
      }
      break;
    }
    case 'blocked':
      announce('warn', blockedMessages[event.reason] ?? 'Ação indisponível', now);
      sounds.click();
      break;
    default:
  }
}

function presentEvents() {
  const now = performance.now();
  while (seenEvents < state.events.length) presentEvent(state.events[seenEvents++], now);
}

// ============================================================
// INTERAÇÕES DE PONTEIRO
// ============================================================
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (WIDTH / rect.width),
    y: (event.clientY - rect.top) * (HEIGHT / rect.height),
  };
}

function hitTestPieceList(list, pt) {
  if (!list) return null;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    const dx = (pt.x - p.x) / 72;
    const dy = (pt.y - p.y) / 44;
    if (dx * dx + dy * dy <= 1) return p;
  }
  return null;
}

function hitTestRect(pt, rect) {
  return pt.x >= rect.x && pt.x <= rect.x + rect.w && pt.y >= rect.y && pt.y <= rect.y + rect.h;
}

function hitTestPackPiece(pt) {
  if (!state.packaging) return null;
  let onScaleIdx = 0;
  const candidates = [];
  for (const piece of state.packaging.trayPieces) {
    const pos = piece.onScale
      ? getScalePieceCenter(onScaleIdx++)
      : getTraySlotCenter(piece.traySlot);
    candidates.push({ piece, pos });
  }
  for (let i = candidates.length - 1; i >= 0; i--) {
    const { piece, pos } = candidates[i];
    if (Math.hypot(pt.x - pos.x, pt.y - pos.y) <= 42) return piece;
  }
  return null;
}

canvas.addEventListener('pointerdown', (event) => {
  if (!running || paused || event.button === 2) return;
  unlockAudio();
  canvas.focus({ preventScroll: true });
  const pt = canvasPoint(event);
  pointerPos = pt;
  const now = gameTime(performance.now());

  if (state.phase === PHASES.INSPECTION) {
    const hit = hitTestPieceList(state.inspection?.pieces, pt);
    if (hit) {
      const snapshot = { x: hit.x, y: hit.y, meatType: hit.meatType, defective: hit.defective, defectKind: hit.defectKind };
      const outcome = inspectClick(state, hit.id, now);
      if (outcome === 'discard-ok' || outcome === 'discard-wrong') {
        discardAnims.push({ ...snapshot, life: 0, max: 320 });
        spawnFloatingText(
          outcome === 'discard-ok' ? '+40' : 'Saudável!',
          snapshot.x,
          snapshot.y - 24,
          outcome === 'discard-ok' ? '#1d7a56' : '#b86b11',
        );
      }
      presentEvents();
      updateHud();
    }
    return;
  }

  if (state.phase === PHASES.CUTTING && state.cutting) {
    if (!state.cutting.bench) {
      const hit = hitTestPieceList(state.cutting.pieces.filter(p => !p.returned && playable(p.x)), pt);
      if (hit) grabCutPiece(state, now, hit.id);
      else grabCutPiece(state, now);
    } else if (state.cutting.bench.cut === null) {
      cutBenchPiece(state, now);
    } else {
      releaseCutPiece(state, now);
    }
    presentEvents();
    updateHud();
    return;
  }

  if (state.phase === PHASES.PACKAGING) {
    for (const card of PACK_CARD_RECTS) {
      if (hitTestRect(pt, card)) {
        selectPackaging(state, card.id, now);
        presentEvents();
        updateHud();
        return;
      }
    }
    if (hitTestRect(pt, SEAL_BTN_RECT)) {
      sealPackage(state, now);
      if (state.finished) {
        finish();
        return;
      }
      presentEvents();
      updateHud();
      return;
    }
    const piece = hitTestPackPiece(pt);
    if (piece) {
      canvas.setPointerCapture(event.pointerId);
      draggingPackPieceId = piece.id;
    }
  }
});

canvas.addEventListener('contextmenu', (event) => {
  if (!running || paused) return;
  if (state.phase === PHASES.CUTTING) {
    event.preventDefault();
    unlockAudio();
    toggleCutPiece(state, gameTime(performance.now()));
    presentEvents();
    updateHud();
  }
});

canvas.addEventListener('pointermove', (event) => {
  const pt = canvasPoint(event);
  pointerPos = pt;
  if (!running || paused) return;

  if (state.phase === PHASES.INSPECTION) {
    const hit = hitTestPieceList(state.inspection?.pieces, pt);
    hoveredPieceId = hit ? hit.id : null;
    canvas.style.cursor = hit ? 'pointer' : 'crosshair';
    return;
  }

  if (state.phase === PHASES.CUTTING) {
    canvas.style.cursor = 'pointer';
    return;
  }

  if (state.phase === PHASES.PACKAGING) {
    const overInteractive = draggingPackPieceId
      || hitTestPackPiece(pt)
      || PACK_CARD_RECTS.some(r => hitTestRect(pt, r))
      || hitTestRect(pt, SEAL_BTN_RECT);
    canvas.style.cursor = draggingPackPieceId ? 'grabbing' : (overInteractive ? 'pointer' : 'default');
  }
});

function finishPointer(event) {
  if (!draggingPackPieceId) return;
  const id = draggingPackPieceId;
  draggingPackPieceId = null;
  if (!running || paused) return;
  const pt = canvasPoint(event);
  const now = gameTime(performance.now());
  const dropOnScale = pt.x >= SCALE_RECT.x - 16;
  setPieceOnScale(state, id, dropOnScale, now);
  presentEvents();
  updateHud();
}

canvas.addEventListener('pointerup', finishPointer);
canvas.addEventListener('pointercancel', () => { draggingPackPieceId = null; });

// ============================================================
// GRÁFICO DE FADIGA (HiDPI, CURVA SUAVE E ANOTAÇÃO DE PICO)
// ============================================================
function drawFatigueChart(result) {
  const chart = byId('fatigue-chart');
  if (!chart) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = 760;
  const h = 175;
  chart.width = w * dpr;
  chart.height = h * dpr;
  const c = chart.getContext('2d');
  c.scale(dpr, dpr);

  const pad = { l: 46, r: 20, t: 22, b: 28 };
  const plotW = w - pad.l - pad.r;
  const plotH = h - pad.t - pad.b;

  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, w, h);

  const maxTime = Math.max(SHIFT_MS, state.elapsed || SHIFT_MS);

  // Faixa suave de zona de risco (> 70% fadiga)
  const riskY = pad.t + plotH * (1 - 0.7);
  c.fillStyle = 'rgba(196, 59, 57, 0.06)';
  c.fillRect(pad.l, pad.t, plotW, riskY - pad.t);
  label(c, 'Zona de risco ergonômico', pad.l + plotW - 6, pad.t + 12, 'rgba(196, 59, 57, 0.75)', 9.5, 'right', '600');

  // Grades horizontais
  for (const pct of [0, 0.25, 0.5, 0.7, 1]) {
    const y = pad.t + plotH * (1 - pct);
    c.strokeStyle = pct === 0.7 ? 'rgba(196, 59, 57, 0.45)' : '#edf2f6';
    c.lineWidth = pct === 0.7 ? 1.2 : 1;
    c.setLineDash(pct === 0.7 ? [5, 4] : []);
    c.beginPath();
    c.moveTo(pad.l, y);
    c.lineTo(pad.l + plotW, y);
    c.stroke();
    c.setLineDash([]);
    if (pct !== 0.25) {
      monoLabel(c, `${Math.round(pct * 100)}%`, pad.l - 8, y + 3.5, pct === 0.7 ? '#c43b39' : '#7b8d9c', 10, 'right');
    }
  }

  // Faixas de Pausa NR-36
  for (const brk of result.breakEvents ?? []) {
    const x1 = pad.l + (brk.at / maxTime) * plotW;
    const x2 = pad.l + ((brk.until ?? brk.at + 3800) / maxTime) * plotW;
    c.fillStyle = 'rgba(26, 77, 104, 0.14)';
    c.fillRect(x1, pad.t, Math.max(6, x2 - x1), plotH);
    label(c, 'NR-36', (x1 + x2) / 2, pad.t + plotH - 6, '#1a4d68', 9, 'center', '700');
  }

  // Curva suave de fadiga + área preenchida
  const pts = (result.fatigueHistory ?? []).map(p => ({
    x: pad.l + (p.at / maxTime) * plotW,
    y: pad.t + plotH * (1 - p.fatigue),
    fatigue: p.fatigue,
  }));

  if (pts.length > 1) {
    const traceCurve = () => {
      c.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const mx = (prev.x + curr.x) / 2;
        const my = (prev.y + curr.y) / 2;
        c.quadraticCurveTo(prev.x, prev.y, mx, my);
      }
      const last = pts[pts.length - 1];
      c.lineTo(last.x, last.y);
    };

    c.beginPath();
    traceCurve();
    c.lineTo(pts[pts.length - 1].x, pad.t + plotH);
    c.lineTo(pts[0].x, pad.t + plotH);
    c.closePath();
    const areaGrad = c.createLinearGradient(0, pad.t, 0, pad.t + plotH);
    areaGrad.addColorStop(0, 'rgba(217, 130, 24, 0.28)');
    areaGrad.addColorStop(1, 'rgba(217, 130, 24, 0.02)');
    c.fillStyle = areaGrad;
    c.fill();

    c.beginPath();
    traceCurve();
    c.strokeStyle = '#d98218';
    c.lineWidth = 2.6;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.stroke();

    // Destaque do pico máximo de fadiga
    const peak = pts.reduce((a, b) => (b.fatigue > a.fatigue ? b : a), pts[0]);
    if (peak.fatigue > 0.05) {
      ellipse(c, peak.x, peak.y, 4.5, 4.5, '#ffffff');
      c.strokeStyle = '#d98218';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(peak.x, peak.y, 4.5, 0, Math.PI * 2);
      c.stroke();
      const labelX = Math.min(pad.l + plotW - 36, Math.max(pad.l + 36, peak.x));
      const labelY = Math.max(pad.t + 12, peak.y - 10);
      monoLabel(c, `Pico ${Math.round(peak.fatigue * 100)}%`, labelX, labelY, '#b5680e', 10, 'center');
    }
  }

  // Marcadores de acidentes
  for (const acc of result.accidentEvents ?? []) {
    const x = pad.l + (acc.at / maxTime) * plotW;
    c.strokeStyle = 'rgba(196, 59, 57, 0.7)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x, pad.t);
    c.lineTo(x, pad.t + plotH);
    c.stroke();
    ellipse(c, x, pad.t + 8, 4.5, 4.5, '#c43b39');
  }

  // Eixo X: 06:00 a 14:00
  for (let hIdx = 0; hIdx <= HOURS; hIdx += 2) {
    const x = pad.l + (hIdx / HOURS) * plotW;
    monoLabel(c, `${String(6 + hIdx).padStart(2, '0')}:00`, x, h - 8, '#7b8d9c', 10, 'center');
  }
}

// ============================================================
// POP-UPS EDUCATIVOS COM PAUSA AUTOMÁTICA ENTRE ESTAÇÕES
// ============================================================
let coachOpen = false;
const seenGuides = new Set();

const COACH_GUIDES = {
  [PHASES.INSPECTION]: {
    badge: 'Estação 1 de 3 · Inspeção',
    tone: 'default',
    title: 'Separe os frangos infectados',
    desc: 'A esteira passa rápido com vários frangos misturados. Identifique visualmente os defeituosos antes que saiam da tela.',
    steps: [
      'Clique nos frangos com manchas esverdeadas ou hematomas para jogá-los na calha de descarte.',
      'Deixe os frangos saudáveis cruzarem a esteira para seguir ao corte.',
      'Atenção: qualquer frango infectado que escapar vai aparecer na sua tábua na próxima estação!',
    ],
  },
  [PHASES.CUTTING]: {
    badge: 'Estação 2 de 3 · Corte',
    tone: 'default',
    title: 'Corte no ritmo da esteira',
    desc: 'Os frangos aprovados (e eventuais infectados que escaparam) agora passam pela esteira de corte.',
    steps: [
      'Pressione E ou clique no frango da esteira para trazê-lo à tábua.',
      'Observe o anel encolher e clique ou pressione Espaço exatamente em CORTE AGORA!',
      'Aperte E para devolver. Se vier um frango infectado, aperte E para descartá-lo sem cortar!',
    ],
  },
  [PHASES.PACKAGING]: {
    badge: 'Estação 3 de 3 · Embalagem',
    tone: 'default',
    title: 'Embale e pese na faixa verde',
    desc: 'Feche o pedido selecionando a embalagem correta e acertando o peso exigido na balança.',
    steps: [
      'Clique no topo na embalagem compatível com o pedido atual (Bandeja, Vácuo ou Caixa).',
      'Arraste os cortes da bandeja para a balança até a agulha ficar dentro da faixa verde.',
      'Clique em Selar e entregar (ou pressione Enter) para concluir o pedido.',
    ],
  },
  fatigue: {
    badge: 'Alerta NR-36 · Fadiga alta',
    tone: 'danger',
    title: 'Hora de considerar uma Pausa NR-36',
    desc: 'Sua fadiga passou de 65%. O desgaste repetitivo está afetando sua precisão na linha.',
    steps: [
      'Com fadiga alta, o anel de corte fica mais rápido, a tela treme e a balança começa a oscilar.',
      'Pressione P (ou clique em Pausa NR-36) para recuperar fadiga e reduzir o risco de acidentes.',
      'O relógio do turno não para na pausa, mas evitar um acidente protege sua saúde e seu pagamento.',
    ],
  },
};

function openCoach(key) {
  const guide = COACH_GUIDES[key];
  if (!guide || !running) return;
  seenGuides.add(key);
  coachBadge.textContent = guide.badge;
  coachBadge.dataset.tone = guide.tone;
  coachTitle.textContent = guide.title;
  coachDesc.textContent = guide.desc;
  coachList.innerHTML = guide.steps
    .map((text, idx) => `<li><span class="coach-step-num">${idx + 1}</span><span>${text}</span></li>`)
    .join('');
  coachOpen = true;
  coachModal.hidden = false;
  if (!paused) {
    const now = performance.now();
    advance(state, gameTime(now));
    paused = true;
    pausedAt = now;
    cancelAnimationFrame(frame);
    stopHum();
    draw(now);
  }
  byId('paused').hidden = true;
  updateHud();
  coachOk.focus();
}

function closeCoach() {
  if (!coachOpen) return;
  coachOpen = false;
  coachModal.hidden = true;
  if (running && paused) {
    const now = performance.now();
    pauseOffset += now - pausedAt;
    paused = false;
    lastDraw = now;
    updateHud();
    canvas.focus({ preventScroll: true });
    frame = requestAnimationFrame(tick);
  }
}

// ============================================================
// FLUXO DO TURNO, ENCERRAMENTO MANUAL, PAUSA E TECLADO
// ============================================================
const RECORD_KEY = 'turno-na-esteira:v3:recorde';
function readRecord() {
  try {
    return JSON.parse(localStorage.getItem(RECORD_KEY)) ?? null;
  } catch {
    return null;
  }
}

function saveRecord(result) {
  const previous = readRecord();
  const record = {
    net: Math.max(previous?.net ?? -Infinity, result.net),
    ordersCompleted: Math.max(previous?.ordersCompleted ?? 0, result.ordersCompleted),
  };
  try {
    localStorage.setItem(RECORD_KEY, JSON.stringify(record));
  } catch {
    // Sem localStorage.
  }
  return { previous, record, best: !previous || result.net > previous.net };
}

// Recorde da sessão atual (em memória durante a sessão aberta)
let sessionRecord = {
  shifts: 0,
  bestNet: -Infinity,
  bestOrders: 0,
  bestPoints: 0,
};

function updateSessionRecord(result) {
  sessionRecord.shifts++;
  const isNewBest = sessionRecord.shifts === 1 || result.net > sessionRecord.bestNet;
  sessionRecord.bestNet = Math.max(sessionRecord.bestNet, result.net);
  sessionRecord.bestOrders = Math.max(sessionRecord.bestOrders, result.ordersCompleted);
  sessionRecord.bestPoints = Math.max(sessionRecord.bestPoints, result.points);
  return { ...sessionRecord, isNewBest };
}

const finishModal = byId('finish-modal');
const finishStamp = byId('finish-stamp');
const finishSessionBadge = byId('finish-session-badge');

function finish() {
  cancelAnimationFrame(frame);
  running = false;
  paused = false;
  coachOpen = false;
  coachModal.hidden = true;
  byId('paused').hidden = true;
  draggingPackPieceId = null;
  stopHum();
  canvas.tabIndex = -1;
  canvas.style.cursor = 'default';

  const result = report(state);
  for (const [key, value] of Object.entries(result)) {
    const el = byId(`r-${key}`);
    if (!el) continue;
    el.textContent = ['gross', 'bonus', 'deductions', 'net'].includes(key)
      ? money.format(value / 100)
      : key === 'fatigue'
        ? `${percent(value)} / ${percent(result.maxFatigue)}`
        : String(value);
  }

  let stampText = 'Turno encerrado';
  let stampTone = 'warn';
  if (result.accidents > 0) {
    stampText = 'Acidente no turno';
    stampTone = 'danger';
  } else if (result.ordersCompleted >= result.target) {
    stampText = 'Meta cumprida';
    stampTone = 'good';
  } else if (result.maxFatigue >= 0.7) {
    stampText = 'Risco ergonômico';
    stampTone = 'warn';
  }

  const stamp = byId('report-stamp');
  if (stamp) {
    stamp.textContent = stampText;
    stamp.dataset.tone = stampTone;
  }

  const sess = updateSessionRecord(result);
  byId('reflection').textContent = reflect(result);
  drawFatigueChart(result);
  const { previous, best } = saveRecord(result);
  const sessionText = `Melhor líquido: ${money.format(sess.bestNet / 100)} · ${sess.bestOrders}/${result.target} pedidos · ${sess.bestPoints} pts (${sess.shifts} ${sess.shifts === 1 ? 'turno' : 'turnos'})`;
  byId('record').textContent = `Recorde da sessão — ${sessionText}` + (previous && !best ? ` | Recorde geral: ${money.format(previous.net / 100)}` : '');

  // Preenche e abre o pop-up de fechamento de turno
  if (finishModal) {
    finishStamp.textContent = stampText;
    finishStamp.dataset.tone = stampTone === 'good' ? 'default' : stampTone;
    finishSessionBadge.hidden = !sess.isNewBest;
    byId('fm-orders').textContent = `${result.ordersCompleted}/${result.target}`;
    byId('fm-net').textContent = money.format(result.net / 100);
    byId('fm-risk').textContent = `${result.totalLosses} · ${result.accidents}`;
    byId('fm-deductions').textContent = `-${money.format(result.deductions / 100)}`;
    byId('fm-session-record').textContent = sessionText;
    finishModal.hidden = false;
  }

  byId('actions').hidden = true;
  byId('results').hidden = false;
  updateHud();
  byId('fm-report')?.focus();
}

function endSessionNow() {
  if (!running) return;
  const now = paused ? gameTime(pausedAt) : gameTime(performance.now());
  finishShift(state, now);
  finish();
}

function tick(timestamp) {
  if (paused) return;
  const now = Math.max(gameTime(timestamp), lastFrame);
  lastFrame = now;
  advance(state, now);
  presentEvents();
  startHum();
  if (timestamp >= feedbackUntil && feedback.textContent) feedback.textContent = '';
  updateHud();
  draw(timestamp);
  if (state.finished) {
    finish();
    return;
  }
  frame = requestAnimationFrame(tick);
}

function start(event) {
  cancelAnimationFrame(frame);
  unlockAudio();
  paused = false;
  coachOpen = false;
  coachModal.hidden = true;
  if (finishModal) finishModal.hidden = true;
  seenGuides.clear();
  pauseOffset = 0;
  byId('paused').hidden = true;
  lastFrame = performance.now();
  state = createShift(lastFrame);
  running = true;
  feedbackUntil = 0;
  feedbackPriority = 0;
  seenEvents = 0;
  particles = [];
  floatingTexts = [];
  discardAnims = [];
  exitSensorFlash = { color: null, isBad: false, until: 0 };
  benchTween = { id: null, startedAt: 0 };
  sealBanner = { text: '', color: '#1d7a56', until: 0 };
  strike = null;
  flash = 0;
  shake = 0;
  hoveredPieceId = null;
  draggingPackPieceId = null;
  feedback.textContent = '';
  byId('briefing').hidden = true;
  byId('results').hidden = true;
  byId('actions').hidden = false;
  byId('pause').textContent = 'Pausar';
  canvas.tabIndex = 0;
  canvas.focus({ preventScroll: event.currentTarget.id === 'start' });
  updateHud();
  draw(lastFrame);
  frame = requestAnimationFrame(tick);
}

function setPaused(value) {
  if (!running || paused === value) return;
  paused = value;
  const now = performance.now();
  byId('paused').hidden = !paused;
  byId('pause').textContent = paused ? 'Continuar' : 'Pausar';
  if (paused) {
    advance(state, gameTime(now));
    pausedAt = now;
    cancelAnimationFrame(frame);
    stopHum();
    feedback.textContent = '';
    presentEvents();
    updateHud();
    draw(now);
    if (state.finished) {
      byId('paused').hidden = true;
      finish();
      return;
    }
    byId('resume').focus();
  } else {
    pauseOffset += now - pausedAt;
    lastDraw = now;
    updateHud();
    canvas.focus({ preventScroll: true });
    frame = requestAnimationFrame(tick);
  }
}

document.addEventListener('keydown', (event) => {
  if (!running || event.ctrlKey || event.metaKey || event.altKey) return;
  if (coachOpen) {
    if (!event.repeat && (event.key === 'Enter' || event.code === 'Space' || event.key === 'Escape')) {
      event.preventDefault();
      closeCoach();
    }
    return;
  }
  if (event.key === 'Escape') {
    if (!event.repeat) setPaused(!paused);
    return;
  }
  if (event.repeat || paused) return;
  const now = gameTime(performance.now());
  if (event.code === 'KeyP') {
    event.preventDefault();
    unlockAudio();
    takeBreak(state, now);
    presentEvents();
    updateHud();
  } else if (event.code === 'KeyE' && state.phase === PHASES.CUTTING) {
    event.preventDefault();
    unlockAudio();
    toggleCutPiece(state, now);
    presentEvents();
    updateHud();
  } else if (event.code === 'Space' && state.phase === PHASES.CUTTING) {
    event.preventDefault();
    unlockAudio();
    cutBenchPiece(state, now);
    presentEvents();
    updateHud();
  } else if (event.key === 'Enter' && state.phase === PHASES.PACKAGING) {
    event.preventDefault();
    unlockAudio();
    sealPackage(state, now);
    if (state.finished) {
      finish();
      return;
    }
    presentEvents();
    updateHud();
  }
});

for (const btn of [grabButton, cutButton, breakButton, sealButton]) {
  btn.addEventListener('pointerdown', (e) => e.preventDefault());
}
grabButton.addEventListener('click', () => {
  if (!running || paused) return;
  unlockAudio();
  toggleCutPiece(state, gameTime(performance.now()));
  presentEvents();
  updateHud();
});
cutButton.addEventListener('click', () => {
  if (!running || paused) return;
  unlockAudio();
  cutBenchPiece(state, gameTime(performance.now()));
  presentEvents();
  updateHud();
});
breakButton.addEventListener('click', () => {
  if (!running || paused) return;
  unlockAudio();
  takeBreak(state, gameTime(performance.now()));
  presentEvents();
  updateHud();
});
sealButton.addEventListener('click', () => {
  if (!running || paused) return;
  unlockAudio();
  sealPackage(state, gameTime(performance.now()));
  if (state.finished) {
    finish();
    return;
  }
  presentEvents();
  updateHud();
});

for (const id of ['end-shift', 'finish-btn', 'end-from-pause']) {
  byId(id)?.addEventListener('click', endSessionNow);
}
coachOk.addEventListener('click', closeCoach);
helpButton.addEventListener('click', () => {
  if (!running) return;
  openCoach(state.phase);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) setPaused(true);
});
audioButton.addEventListener('click', () => {
  const enabled = audioButton.getAttribute('aria-pressed') !== 'true';
  audioButton.setAttribute('aria-pressed', String(enabled));
  audioButton.textContent = enabled ? 'Som' : 'Mudo';
  if (enabled) unlockAudio();
  else stopHum();
});
byId('pause').addEventListener('click', () => setPaused(!paused));
byId('resume').addEventListener('click', () => setPaused(false));
byId('fm-report')?.addEventListener('click', () => {
  if (finishModal) finishModal.hidden = true;
  byId('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  byId('result-title').focus();
});
byId('fm-replay')?.addEventListener('click', start);
for (const id of ['start', 'restart', 'replay']) byId(id).addEventListener('click', start);

updateHud();
draw(performance.now());
