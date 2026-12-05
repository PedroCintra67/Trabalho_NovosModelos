import {
  WIDTH, HEIGHT, SHIFT_MS, HOURS, BELT_Y, BENCH, TARGET_ORDERS,
  PHASES, PACKAGING_OPTIONS, playable,
  createShift, advance, finishShift, takeBreak, breakStatus,
  inspectClick, grabbable, grabCutPiece, cutBenchPiece, releaseCutPiece, toggleCutPiece,
  getFatigueTremor, selectPackaging, setPieceOnScale, getScaleWeight, sealPackage,
  report, reflect,
} from './engine.mjs';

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

function drawChickenBody(type, defective = false, defectKind = null) {
  const fill = defective
    ? chickenDefect
    : type === 'peito' ? chickenBreast : type === 'assar' ? chickenRoast : chickenSkin;
  const stroke = defective ? defectStroke : chickenStroke;

  if (type === 'peito') {
    // Filé de peito borboleta (2 lóbulos claros)
    const p = new Path2D('M-56 4 C-60 -20 -34 -34 -6 -24 C2 -20 6 -20 14 -26 C40 -36 62 -18 58 6 C54 26 22 30 0 22 C-24 30 -52 24 -56 4Z');
    shape(ctx, p, fill, stroke, 2);
    ctx.save();
    ctx.clip(p);
    shape(ctx, 'M-48 -2 Q-20 -26 4 -12 Q28 -26 50 -2', null, 'rgba(255,255,255,0.55)', 3);
    shape(ctx, 'M0 -18 Q-2 2 0 22', null, 'rgba(155, 92, 82, 0.35)', 2);
    if (defective) drawDefectPatches(defectKind);
    ctx.restore();
    return;
  }

  if (type === 'assar') {
    // Coxa & sobrecoxa com pontinha de osso branco
    // Osso da coxa à direita
    roundRect(ctx, 42, -5, 24, 11, 5, '#faf7f2', '#c8beb2', 1.5);
    ellipse(ctx, 66, -3, 5, 5, '#faf7f2');
    ellipse(ctx, 66, 4, 5, 5, '#faf7f2');
    // Carne da coxa/sobrecoxa
    const p = new Path2D('M-58 6 C-62 -20 -36 -34 -6 -30 C16 -26 32 -16 48 -8 C52 2 52 10 46 14 C28 22 10 30 -16 30 C-44 30 -56 22 -58 6Z');
    shape(ctx, p, fill, stroke, 2);
    ctx.save();
    ctx.clip(p);
    shape(ctx, 'M-44 -14 Q-12 -26 24 -12', null, 'rgba(255,255,255,0.5)', 3);
    shape(ctx, 'M-34 8 Q-8 2 18 10', null, 'rgba(255,244,232,0.55)', 2.2);
    if (defective) drawDefectPatches(defectKind);
    ctx.restore();
    return;
  }

  // Frango inteiro (desossa): corpo gordinho + 2 asas dobradas + 2 coxas com ossinhos
  // Pontinhas dos ossos das coxas à direita
  roundRect(ctx, 44, -18, 22, 9, 4, '#faf7f2', '#c8beb2', 1.4);
  roundRect(ctx, 44, 10, 22, 9, 4, '#faf7f2', '#c8beb2', 1.4);

  // Corpo principal do frango
  const body = new Path2D('M-58 2 C-62 -22 -36 -36 0 -32 C30 -30 50 -16 50 2 C50 20 30 34 0 34 C-36 36 -56 24 -58 2Z');
  shape(ctx, body, fill, stroke, 2);

  // Coxa superior e inferior dobradas
  const drumTop = new Path2D('M4 -24 C22 -34 46 -28 52 -14 C44 -4 20 -4 6 -12 Z');
  const drumBot = new Path2D('M4 24 C22 34 46 28 52 14 C44 4 20 4 6 12 Z');
  shape(ctx, drumTop, fill, stroke, 1.6);
  shape(ctx, drumBot, fill, stroke, 1.6);

  // Asinhas dobradas na esquerda
  const wingTop = new Path2D('M-46 -12 C-38 -28 -16 -30 -8 -18 C-18 -12 -34 -8 -46 -12Z');
  const wingBot = new Path2D('M-46 14 C-38 30 -16 32 -8 20 C-18 14 -34 10 -46 14Z');
  shape(ctx, wingTop, fill, stroke, 1.5);
  shape(ctx, wingBot, fill, stroke, 1.5);

  ctx.save();
  ctx.clip(body);
  // Brilho suave no peito do frango
  ellipse(ctx, -12, -8, 28, 12, 'rgba(255, 255, 255, 0.36)', -0.1);
  if (defective) drawDefectPatches(defectKind);
  ctx.restore();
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

function drawSupportHand() {
  ctx.save();
  ctx.translate(BENCH.x - 210, BENCH.y + 42);

  // Manga do avental sanitário branco entrando pelo canto inferior esquerdo
  const sleeve = new Path2D('M-150 96 L-28 24 L4 70 L-115 130 Z');
  shape(ctx, sleeve, '#f5f8fa', '#b7c5d0', 2);
  // Punho elástico azul-claro
  shape(ctx, 'M-34 26 L4 70 L18 60 L-20 16 Z', '#dce9f2', '#9fb6c7', 1.5);

  // Luva nitrílica azul sanitária em posição natural de apoio (dedos curvados segurando a borda)
  const gloveFill = gradient(ctx, -20, -45, 50, 45, '#5ba4cf', '#3d83ad', '#2b678c');
  const palm = new Path2D('M-18 18 C-14 -10 8 -28 34 -24 C56 -20 66 2 52 24 C38 44 10 54 -6 46 Z');
  shape(ctx, palm, gloveFill, '#225270', 1.8);

  // Dedos curvados naturalmente apoiados na tábua (sem parecer mão aberta chapada)
  const fingers = [
    { x: 34, y: -22, rx: 14, ry: 7, rot: -0.25 },
    { x: 48, y: -10, rx: 16, ry: 7.5, rot: -0.05 },
    { x: 50, y: 4, rx: 15, ry: 7, rot: 0.12 },
    { x: 44, y: 17, rx: 13, ry: 6.5, rot: 0.25 },
  ];
  for (const f of fingers) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    roundRect(ctx, -f.rx, -f.ry, f.rx * 2, f.ry * 2, f.ry, gloveFill, '#225270', 1.5);
    // Brilho suave na dobra do dedo
    ellipse(ctx, -2, -2, f.rx * 0.45, f.ry * 0.35, 'rgba(255,255,255,0.22)');
    ctx.restore();
  }
  // Polegar
  ctx.save();
  ctx.translate(18, -28);
  ctx.rotate(-0.65);
  roundRect(ctx, -14, -7, 28, 14, 7, gloveFill, '#225270', 1.5);
  ctx.restore();

  // Curativo branco limpo se houve acidente no turno
  if (state.accidents > 0) {
    ctx.save();
    ctx.translate(46, -10);
    ctx.rotate(-0.08);
    roundRect(ctx, -9, -8, 18, 16, 3, '#fff9f5', '#c8bdb4', 1.4);
    shape(ctx, 'M-4 0 H4 M0 -4 V4', null, '#c43d3b', 1.8);
    ctx.restore();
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
  const tremor = reducedMotion.matches ? 0 : Math.sin(state.elapsed / 32) * tremorLevel * 0.05;

  const baseX = BENCH.x + 178 * (1 - reach);
  const baseY = BENCH.y + 38 * (1 - reach);

  ctx.save();
  ctx.translate(baseX, baseY);
  ctx.rotate(angle * reach + (-0.34 + tremor) * (1 - reach));

  // Sombra da faca
  ellipse(ctx, -10, 14, 92, 9, 'rgba(20, 36, 48, 0.14)');

  // Lâmina de aço inox de desossa (afilada e limpa)
  const blade = new Path2D('M-118 -2 Q-92 -18 -22 -20 L38 -18 L38 4 L-94 5 Q-114 4 -118 -2 Z');
  const steel = gradient(ctx, -40, -20, -40, 6, '#f4f8fa', '#c5d3dc', '#eef4f7');
  shape(ctx, blade, steel, '#6e8391', 1.6);
  // Fio polido
  shape(ctx, 'M-112 2 L36 2', null, '#ffffff', 1.6);

  // Cabo ergonômico branco sanitário (padrão frigorífico)
  const handle = new Path2D('M36 -19 C48 -22 68 -20 112 -16 C122 -14 126 -4 122 6 C116 12 68 10 38 8 C34 2 34 -12 36 -19 Z');
  shape(ctx, handle, '#f7fafc', '#8fa3b0', 1.6);
  // Protetor de dedo (bolster)
  roundRect(ctx, 32, -20, 10, 30, 4, '#dce6ec', '#7d93a1', 1.4);

  // Antebraço de avental branco saindo suavemente para a direita
  const arm = new Path2D('M112 -14 L245 34 L228 96 L94 34 Z');
  shape(ctx, arm, '#f5f8fa', '#b7c5d0', 2);
  // Punho sanitário
  shape(ctx, 'M104 -14 L126 -8 L112 40 L90 32 Z', '#dce9f2', '#9fb6c7', 1.4);

  // Mão direita com luva nitrílica azul envolvendo firmemente o cabo
  const gloveFill = gradient(ctx, 50, -34, 115, 34, '#5ba4cf', '#3d83ad', '#2b678c');
  // Dorso da mão
  const handBack = new Path2D('M58 -24 C84 -32 114 -18 114 6 C114 26 88 34 62 24 C48 16 48 -16 58 -24 Z');
  shape(ctx, handBack, gloveFill, '#225270', 1.8);
  // Dedos fechados ao redor do cabo
  for (let i = 0; i < 4; i++) {
    roundRect(ctx, 52 + i * 13, -18, 12, 24, 6, gloveFill, '#225270', 1.4);
  }
  // Polegar por cima do cabo
  ctx.save();
  ctx.translate(64, -20);
  ctx.rotate(0.25);
  roundRect(ctx, -14, -7, 28, 13, 6.5, '#64add6', '#225270', 1.5);
  ctx.restore();

  ctx.restore();

  // Clarão limpo no corte perfeito
  if (strikeAge < 120 && bench?.cut === 'perfect' && !reducedMotion.matches) {
    ctx.save();
    ctx.globalAlpha = 1 - strikeAge / 120;
    ctx.translate(BENCH.x, BENCH.y);
    ctx.rotate(angle);
    shape(ctx, 'M-96 0 L96 0', null, '#1d7a56', 4);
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
  ctx.fillStyle = gradient(ctx, 0, 178, 25, 420, '#c6d2db', '#e2eaef', '#edf2f5', '#bcc9d3');
  ctx.fill(beltPath);
  ctx.save();
  ctx.clip(beltPath);
  for (let x = -220 + (offset % 62); x < 1100; x += 62) {
    shape(ctx, `M${x} 165 l-96 270`, null, 'rgba(65, 88, 104, 0.16)', 1.6);
    shape(ctx, `M${x + 2} 165 l-96 270`, null, 'rgba(255, 255, 255, 0.55)', 1.2);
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
  shape(ctx, 'M0 221 L1000 181 M0 412 L1000 323', null, '#f5f8fa', 2);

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

  const ghost = running && state.fatigue >= 0.72 && !reducedMotion.matches;
  for (const piece of pieces) {
    const hovered = hoveredPieceId === piece.id && running && state.breakUntil === null;
    if (ghost) {
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.translate(piece.x + 5, piece.y - 2);
      ctx.scale(0.88, 0.88);
      drawChicken(piece.meatType, piece.defective, piece.defectKind, false);
      ctx.restore();
    }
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
      if (state.fatigue >= 0.72 && !reducedMotion.matches) {
        const ghostOff = 3 + (state.fatigue - 0.72) * 14;
        ctx.save();
        ctx.globalAlpha = 0.32;
        ctx.beginPath();
        ctx.arc(BENCH.x + ghostOff, BENCH.y - ghostOff * 0.5, ring, 0, 2 * Math.PI);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#c43d3b';
        ctx.stroke();
        ctx.restore();
      }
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

  for (const card of PACK_CARD_RECTS) {
    const selected = pack.selectedPackage === card.id;
    roundRect(
      ctx, card.x, card.y, card.w, card.h, 10,
      selected ? '#1d4e68' : '#ffffff',
      selected ? '#1d4e68' : '#cdd7e0',
      selected ? 2 : 1.4,
    );
    const ix = card.x + 28;
    const iy = card.y + 31;
    const iconStroke = selected ? '#ffffff' : '#1d4e68';
    if (card.id === 'bandeja') {
      roundRect(ctx, ix - 15, iy - 9, 30, 18, 4, 'transparent', iconStroke, 1.8);
    } else if (card.id === 'vacuo') {
      roundRect(ctx, ix - 12, iy - 13, 24, 26, 3, 'transparent', iconStroke, 1.8);
      shape(ctx, `M${ix - 12} ${iy - 7} H${ix + 12}`, null, iconStroke, 1.4);
    } else {
      roundRect(ctx, ix - 14, iy - 11, 28, 22, 2, 'transparent', iconStroke, 1.8);
      shape(ctx, `M${ix - 14} ${iy - 1} H${ix + 14}`, null, iconStroke, 1.4);
    }
    label(ctx, card.name, card.x + 54, card.y + 27, selected ? '#ffffff' : '#17212b', 13, 'left', '700');
    label(ctx, card.hint, card.x + 54, card.y + 46, selected ? '#cde2ed' : '#5d6d7c', 11, 'left', '500');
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
      const dx = reducedMotion.matches ? 0 : tremor.dx * 0.6;
      const dy = reducedMotion.matches ? 0 : tremor.dy * 0.6;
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
  const f = state.fatigue;
  if (f <= 0.05) return;
  const pulse = reducedMotion.matches ? 0 : (0.5 + 0.5 * Math.sin(state.elapsed / 250));
  const innerRadius = Math.max(120, 270 - f * 140 - pulse * f * 18);
  const outerRadius = Math.max(410, 620 - f * 140);
  const vig = ctx.createRadialGradient(500, 260, innerRadius, 500, 260, outerRadius);
  vig.addColorStop(0, 'rgba(23, 33, 43, 0)');
  vig.addColorStop(1, `rgba(23, 33, 43, ${Math.min(0.68, f * 0.62)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(-20, -20, WIDTH + 40, HEIGHT + 40);

  if (f > 0.58) {
    const strain = (f - 0.58) / 0.42;
    const redVig = ctx.createRadialGradient(500, 260, 175, 500, 260, 560);
    redVig.addColorStop(0, 'rgba(196, 61, 59, 0)');
    redVig.addColorStop(1, `rgba(196, 61, 59, ${(0.08 + pulse * 0.18) * strain})`);
    ctx.fillStyle = redVig;
    ctx.fillRect(-20, -20, WIDTH + 40, HEIGHT + 40);
  }
  if (running && state.breakUntil === null && f >= 0.65) {
    const labelText = f >= 0.85
      ? 'Exaustão crítica · pressione P (Pausa NR-36)'
      : 'Fadiga alta · considere uma Pausa NR-36 (P)';
    pillTag(labelText, WIDTH / 2, 32, f >= 0.85 ? '#c43d3b' : '#b86b11', '#ffffff', 11);
  }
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

  const fatigueShake = running && state.breakUntil === null && state.fatigue >= 0.38
    ? ((state.fatigue - 0.38) / 0.62) * 4.8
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
const endShiftTopButton = byId('end-shift');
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
  updateText(hud.losses, `${rep.totalLosses} perdas · ${state.accidents} acid.`);
  updateText(hud.deductions, `-${money.format(rep.deductions / 100)}`);
  updateText(hud.fatigue, percent(state.fatigue));
  if (hud.meter.value !== state.fatigue) hud.meter.value = state.fatigue;

  const status = breakStatus(state);
  let breakText = 'NR-36 OK';
  let breakMode = 'ready';
  if (status.reason === 'break') {
    breakText = `Pausa ${Math.ceil(status.remaining / 1000)}s`;
    breakMode = 'active';
  } else if (status.reason === 'cooldown') {
    breakText = `Recarga ${Math.ceil(status.remaining / 1000)}s`;
    breakMode = 'wait';
  } else if (status.reason === 'busy') {
    breakText = 'Devolva peça';
    breakMode = 'wait';
  } else if (!running) {
    breakText = 'NR-36';
    breakMode = 'wait';
  } else if (state.fatigue >= 0.65) {
    breakText = 'Pausar (P)';
    breakMode = 'urgent';
  }
  updateText(hud.breakState, breakText);
  hud.breakState.dataset.state = breakMode;

  const phaseOrder = [PHASES.INSPECTION, PHASES.CUTTING, PHASES.PACKAGING];
  const currentIdx = phaseOrder.indexOf(state.phase);
  [hud.pillInspection, hud.pillCutting, hud.pillPackaging].forEach((pill, idx) => {
    pill.dataset.active = String(running && idx === currentIdx);
    pill.dataset.done = String(running && idx < currentIdx);
  });

  if (state.order) {
    const packName = PACKAGING_OPTIONS.find(p => p.id === state.order.requiredPackage)?.name ?? '';
    updateText(
      hud.orderBanner,
      `#${state.order.number} ${state.order.name} · ${packName} (${state.order.minWeight}–${state.order.maxWeight}g)`,
    );
  }
  updateText(hud.phaseHint, PHASE_HINTS[state.phase] ?? '');

  const playing = running && !paused;
  endShiftTopButton.hidden = !running;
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
// GRÁFICO DE FADIGA (LIGHT EDITORIAL)
// ============================================================
function drawFatigueChart(result) {
  const chart = byId('fatigue-chart');
  if (!chart) return;
  const c = chart.getContext('2d');
  const w = chart.width;
  const h = chart.height;
  const pad = { l: 42, r: 16, t: 14, b: 26 };
  const plotW = w - pad.l - pad.r;
  const plotH = h - pad.t - pad.b;

  c.clearRect(0, 0, w, h);
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, w, h);

  const maxTime = Math.max(SHIFT_MS, state.elapsed || SHIFT_MS);

  for (const pct of [0, 0.5, 0.7, 1]) {
    const y = pad.t + plotH * (1 - pct);
    c.strokeStyle = pct === 0.7 ? 'rgba(196, 61, 59, 0.4)' : '#e6ecf0';
    c.setLineDash(pct === 0.7 ? [5, 4] : []);
    c.beginPath();
    c.moveTo(pad.l, y);
    c.lineTo(pad.l + plotW, y);
    c.stroke();
    c.setLineDash([]);
    monoLabel(c, `${Math.round(pct * 100)}%`, pad.l - 6, y + 4, pct === 0.7 ? '#c43d3b' : '#7a8a98', 10, 'right');
  }

  for (const brk of result.breakEvents ?? []) {
    const x1 = pad.l + (brk.at / maxTime) * plotW;
    const x2 = pad.l + ((brk.until ?? brk.at + 3800) / maxTime) * plotW;
    c.fillStyle = 'rgba(29, 78, 104, 0.14)';
    c.fillRect(x1, pad.t, Math.max(4, x2 - x1), plotH);
  }

  const pts = result.fatigueHistory ?? [];
  if (pts.length > 1) {
    c.beginPath();
    pts.forEach((p, i) => {
      const x = pad.l + (p.at / maxTime) * plotW;
      const y = pad.t + plotH * (1 - p.fatigue);
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    });
    c.strokeStyle = '#d98218';
    c.lineWidth = 2.4;
    c.stroke();

    c.lineTo(pad.l + (pts[pts.length - 1].at / maxTime) * plotW, pad.t + plotH);
    c.lineTo(pad.l, pad.t + plotH);
    c.closePath();
    const areaGrad = c.createLinearGradient(0, pad.t, 0, pad.t + plotH);
    areaGrad.addColorStop(0, 'rgba(217, 130, 24, 0.22)');
    areaGrad.addColorStop(1, 'rgba(217, 130, 24, 0.02)');
    c.fillStyle = areaGrad;
    c.fill();
  }

  for (const acc of result.accidentEvents ?? []) {
    const x = pad.l + (acc.at / maxTime) * plotW;
    c.strokeStyle = '#c43d3b';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x, pad.t);
    c.lineTo(x, pad.t + plotH);
    c.stroke();
    ellipse(c, x, pad.t + 8, 4.5, 4.5, '#c43d3b');
  }

  for (let hIdx = 0; hIdx <= HOURS; hIdx += 2) {
    const x = pad.l + (hIdx / HOURS) * plotW;
    monoLabel(c, `${String(6 + hIdx).padStart(2, '0')}:00`, x, h - 7, '#7a8a98', 10, 'center');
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

function finish() {
  cancelAnimationFrame(frame);
  running = false;
  paused = false;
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

  const stamp = byId('report-stamp');
  if (stamp) {
    if (result.accidents > 0) {
      stamp.textContent = 'Acidente no turno';
      stamp.dataset.tone = 'danger';
    } else if (result.ordersCompleted >= result.target) {
      stamp.textContent = 'Meta cumprida';
      stamp.dataset.tone = 'good';
    } else if (result.maxFatigue >= 0.7) {
      stamp.textContent = 'Risco ergonômico';
      stamp.dataset.tone = 'warn';
    } else {
      stamp.textContent = 'Turno encerrado';
      stamp.dataset.tone = 'warn';
    }
  }

  byId('reflection').textContent = reflect(result);
  drawFatigueChart(result);
  const { previous, best } = saveRecord(result);
  byId('record').textContent = best
    ? (previous ? `Novo recorde líquido! Anterior: ${money.format(previous.net / 100)}` : '')
    : `Seu recorde: ${money.format(previous.net / 100)} líquidos · ${previous.ordersCompleted} pedidos`;
  byId('actions').hidden = true;
  byId('results').hidden = false;
  updateHud();
  byId('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  byId('result-title').focus();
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
  if (state.finished) finish();
  else frame = requestAnimationFrame(tick);
}

function start(event) {
  cancelAnimationFrame(frame);
  unlockAudio();
  paused = false;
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
  presentEvents();
  updateHud();
});

for (const id of ['end-shift', 'finish-btn', 'end-from-pause']) {
  byId(id)?.addEventListener('click', endSessionNow);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) setPaused(true);
});
audioButton.addEventListener('click', () => {
  const enabled = audioButton.getAttribute('aria-pressed') !== 'true';
  audioButton.setAttribute('aria-pressed', String(enabled));
  audioButton.textContent = enabled ? 'Som ligado' : 'Som desligado';
  if (enabled) unlockAudio();
  else stopHum();
});
byId('pause').addEventListener('click', () => setPaused(!paused));
byId('resume').addEventListener('click', () => setPaused(false));
for (const id of ['start', 'restart', 'replay']) byId(id).addEventListener('click', start);

updateHud();
draw(performance.now());
