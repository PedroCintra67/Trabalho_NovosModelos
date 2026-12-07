// Regras puras do turno de 3 fases:
// Fase 1: Inspeção rápida em esteira densa (peças infectadas misturadas; as que passam vão para o corte)
// Fase 2: Corte na esteira com timing-ring (QTE: clicar na hora certa) e fadiga progressiva
// Fase 3: Embalagem com pesagem na balança digital (com oscilação por fadiga)
// Conectadas pela barra de Fadiga / Pausa NR-36 e Relatório Final. Sem DOM.

export const WIDTH = 1000;
export const HEIGHT = 520;
export const SHIFT_MS = 240000;
export const HOURS = 8;
export const HOUR_MS = SHIFT_MS / HOURS;
export const TARGET_ORDERS = 3;
export const INSPECTION_BATCH_TARGET = 18;

export const BELT_Y = 262;
export const RETURN_X = 640;
export const BENCH = { x: 500, y: 404, scale: 1.5 };

export const PHASES = {
  INSPECTION: 'inspection',
  CUTTING: 'cutting',
  PACKAGING: 'packaging',
};

export const PACKAGING_OPTIONS = [
  { id: 'bandeja', name: 'Bandeja Selada', hint: 'Desossa de Frango', color: '#8de5ed' },
  { id: 'vacuo', name: 'Saco a Vácuo', hint: 'Filé de Peito', color: '#ffcb73' },
  { id: 'caixa', name: 'Caixa Térmica', hint: 'Corte para Assar', color: '#9ff0c4' },
];

export const ORDERS = [
  {
    id: 'desossa',
    name: 'Desossa de Frango',
    meatType: 'frango',
    meatName: 'Frango Inteiro',
    approvedNeeded: 9,
    requiredPackage: 'bandeja',
    minWeight: 880,
    maxWeight: 890,
    // Múltiplos de 10 · exatamente 1 combinação em [880, 890]: 240 + 290 + 350 = 880g (vizinhas: 870g e 900g)
    pieceWeights: [240, 260, 290, 320, 350],
    pieceLabel: 'Corte de frango',
    cutAngle: 0.14,
  },
  {
    id: 'peito',
    name: 'Filé de Peito',
    meatType: 'peito',
    meatName: 'Peito de Frango',
    approvedNeeded: 9,
    requiredPackage: 'vacuo',
    minWeight: 730,
    maxWeight: 740,
    // Múltiplos de 10 · exatamente 1 combinação em [730, 740]: 190 + 240 + 300 = 730g (vizinhas: 720g e 750g)
    pieceWeights: [190, 210, 240, 270, 300],
    pieceLabel: 'Filé de peito',
    cutAngle: -0.18,
  },
  {
    id: 'assar',
    name: 'Corte para Assar',
    meatType: 'assar',
    meatName: 'Peça para Assar',
    approvedNeeded: 9,
    requiredPackage: 'caixa',
    minWeight: 1000,
    maxWeight: 1010,
    // Múltiplos de 10 · exatamente 1 combinação em [1000, 1010]: 280 + 330 + 390 = 1000g (vizinhas: 990g e 1020g)
    pieceWeights: [280, 300, 330, 360, 390],
    pieceLabel: 'Posta p/ assar',
    cutAngle: -0.07,
  },
];

export const TUNING = {
  // Fase 1: Inspeção (esteira rápida e cheia de frangos, acelerando ao longo do turno)
  inspectionBeltSpeed: 285,
  inspectionSpeedPerHour: 10,
  spawnIntervalMs: 460,
  minSpawnIntervalMs: 330,
  spawnStepPerHourMs: 18,
  defectChance: 0.36,
  inspectionDiscardPoints: 40,
  fatiguePerInspectClick: 0.018,
  inspectionErrorFatigue: 0.055,
  // Fase 2: Corte na esteira com timing-ring (QTE) e mais frangos por lote
  cuttingBeltSpeed: 90,
  cuttingSpeedPerHour: 4,
  cuttingSpawnIntervalMs: 1550,
  minCuttingSpawnMs: 1180,
  cuttingSpawnStepPerHourMs: 55,
  cutMs: 1640,
  minCutMs: 840,
  fatigueCutMs: 760,
  injuryCutMs: 160,
  goodLeadMs: 500,
  perfectLeadMs: 245,
  perfectMs: 185,
  minPerfectMs: 70,
  fatiguePerfectMs: 95,
  injuryPerfectMs: 30,
  perfectCutPoints: 100,
  goodCutPoints: 60,
  fatiguePerCut: 0.055,
  fatiguePerContaminated: 0.065,
  fatiguePerAccident: 0.16,
  injuryMs: 1550,
  // Fase 3: Embalagem e pesagem
  orderDeliveredPoints: 160,
  fatiguePerPackMove: 0.015,
  packageErrorFatigue: 0.045,
  scaleMaxOscillation: 82,
  // Fadiga contínua crescente (só na Inspeção e no Corte) e Pausa NR-36
  fatiguePerSecond: 0.0042,
  fatigueHourRamp: 0.0004,
  breakMs: 4200,
  breakRecovery: 0.38,
  breakCooldown: 10000,
};

export const PAY = {
  base: 6400,
  order: 340,
  pieceCut: 45,
  streakBonus: 60,
  loss: 70,
  badReturn: 95,
  contaminated: 150,
  accident: 1250,
  maxDeduction: 4800,
};

const privateShift = new WeakMap();

export function hourAt(elapsed) {
  return Math.max(0, Math.min(HOURS - 1, Math.floor(elapsed / HOUR_MS)));
}

export function expectedBy(elapsed) {
  return Math.round(TARGET_ORDERS * Math.min(elapsed, SHIFT_MS) / SHIFT_MS);
}

export function playable(x) {
  return x >= 65 && x <= WIDTH - 65;
}

function nextRandom(shift) {
  if (shift.rng) return shift.rng();
  shift.seed = (shift.seed * 1664525 + 1013904223) >>> 0;
  return shift.seed / 0x100000000;
}

function emit(state, kind, at, extra = {}) {
  const event = { kind, at, seq: state.events.length, ...extra };
  state.events.push(event);
  return event;
}

function setFatigue(state, value) {
  state.fatigue = Math.max(0, Math.min(1, value));
  state.maxFatigue = Math.max(state.maxFatigue, state.fatigue);
}

function cutTiming(state, at = state.elapsed) {
  const injured = Number(state.accidents > 0);
  const duration = Math.max(
    TUNING.minCutMs,
    TUNING.cutMs - TUNING.fatigueCutMs * state.fatigue - TUNING.injuryCutMs * injured,
  );
  const perfectMs = Math.max(
    TUNING.minPerfectMs,
    TUNING.perfectMs - TUNING.fatiguePerfectMs * state.fatigue - TUNING.injuryPerfectMs * injured,
  );
  const deadline = Math.min(SHIFT_MS, at + duration);
  const center = deadline - TUNING.perfectLeadMs;
  return {
    startedAt: at,
    goodFrom: deadline - TUNING.goodLeadMs,
    perfectFrom: center - perfectMs / 2,
    perfectUntil: center + perfectMs / 2,
    deadline,
  };
}

function pickOrder(state, shift) {
  const index = state.orderNumber % ORDERS.length;
  const order = ORDERS[(shift.orderOffset + index) % ORDERS.length];
  state.orderNumber++;
  state.order = {
    number: state.orderNumber,
    id: order.id,
    name: order.name,
    meatType: order.meatType,
    meatName: order.meatName,
    approvedNeeded: order.approvedNeeded,
    requiredPackage: order.requiredPackage,
    minWeight: order.minWeight,
    maxWeight: order.maxWeight,
    cutAngle: order.cutAngle,
  };
  return order;
}

function spawnInspectionPiece(state, shift, x, elapsed, forceDefective = null) {
  let defective = forceDefective !== null
    ? forceDefective
    : nextRandom(shift) < TUNING.defectChance;
  if (forceDefective === null) {
    if (shift.consecutiveDefects >= 2) defective = false;
    if (shift.consecutiveHealthy >= 2) defective = true;
  }
  if (defective) {
    shift.consecutiveDefects++;
    shift.consecutiveHealthy = 0;
  } else {
    shift.consecutiveHealthy++;
    shift.consecutiveDefects = 0;
  }
  const defectKind = defective
    ? (shift.nextPieceId % 2 === 0 ? 'mancha' : 'hematoma')
    : null;
  const meatTypes = ['frango', 'assar', 'peito'];
  const meatType = meatTypes[shift.nextPieceId % meatTypes.length];
  const yOffset = Math.round((nextRandom(shift) - 0.5) * 34);
  const dist = (elapsed - shift.phaseStartedAt) * state.speed / 1000;
  state.inspection.pieces.push({
    id: shift.nextPieceId++,
    meatType,
    defective,
    defectKind,
    x,
    y: BELT_Y + yOffset,
    origin: x - dist,
  });
}

function startInspectionPhase(state, shift, elapsed) {
  const hour = hourAt(elapsed);
  const spawnMs = Math.max(TUNING.minSpawnIntervalMs, TUNING.spawnIntervalMs - hour * TUNING.spawnStepPerHourMs);
  state.phase = PHASES.INSPECTION;
  state.speed = TUNING.inspectionBeltSpeed + hour * TUNING.inspectionSpeedPerHour;
  state.order = {
    number: 1,
    id: 'lote-inspecao',
    name: 'Inspeção do Lote',
    meatType: 'frango',
    meatName: 'Frango',
    approvedNeeded: INSPECTION_BATCH_TARGET,
    requiredPackage: 'bandeja',
    minWeight: 750,
    maxWeight: 950,
  };
  shift.phaseStartedAt = elapsed;
  shift.phaseSpawnMs = spawnMs;
  shift.nextSpawn = elapsed + spawnMs;
  shift.consecutiveDefects = 0;
  shift.consecutiveHealthy = 0;
  state.inspection = {
    approved: 0,
    needed: INSPECTION_BATCH_TARGET,
    approvedTypes: [],
    missedInfected: [],
    pieces: [],
  };
  state.cutting = null;
  state.packaging = null;
  // Esteira já começa cheia com 6 frangos simultâneos, misturando infectados entre saudáveis.
  spawnInspectionPiece(state, shift, 840, elapsed, false);
  spawnInspectionPiece(state, shift, 700, elapsed, true);
  spawnInspectionPiece(state, shift, 560, elapsed, false);
  spawnInspectionPiece(state, shift, 420, elapsed, false);
  spawnInspectionPiece(state, shift, 280, elapsed, true);
  spawnInspectionPiece(state, shift, 140, elapsed, false);
}

function spawnCuttingPieceFromQueue(state, shift, x, elapsed) {
  if (!state.cutting || state.cutting.queue.length === 0) return;
  const spec = state.cutting.queue.shift();
  const dist = (elapsed - shift.phaseStartedAt) * state.speed / 1000;
  state.cutting.pieces.push({
    id: shift.nextPieceId++,
    meatType: spec.meatType,
    defective: spec.defective,
    defectKind: spec.defectKind,
    x,
    y: BELT_Y,
    origin: x - dist,
    cut: null,
    returned: false,
    timing: null,
  });
}

function startCuttingPhase(state, shift, elapsed) {
  const missedInfected = state.inspection ? state.inspection.missedInfected : [];
  const approvedTypes = state.inspection?.approvedTypes ?? [];
  const healthyCount = approvedTypes.length || INSPECTION_BATCH_TARGET;
  // Constrói o lote único de corte com todos os saudáveis aprovados + os N infectados que passaram!
  const queue = [];
  const fallbackTypes = ['frango', 'assar', 'peito'];
  for (let i = 0; i < healthyCount; i++) {
    queue.push({
      meatType: approvedTypes[i] ?? fallbackTypes[i % fallbackTypes.length],
      defective: false,
      defectKind: null,
    });
  }
  for (let i = 0; i < missedInfected.length; i++) {
    const inf = missedInfected[i];
    const insertAt = Math.min(queue.length, 1 + i * 2);
    queue.splice(insertAt, 0, {
      meatType: inf.meatType,
      defective: true,
      defectKind: inf.defectKind,
    });
  }

  const hour = hourAt(elapsed);
  const spawnMs = Math.max(TUNING.minCuttingSpawnMs, TUNING.cuttingSpawnIntervalMs - hour * TUNING.cuttingSpawnStepPerHourMs);
  state.phase = PHASES.CUTTING;
  state.speed = TUNING.cuttingBeltSpeed + hour * TUNING.cuttingSpeedPerHour;
  state.order = {
    number: 1,
    id: 'lote-corte',
    name: 'Corte do Lote',
    meatType: 'frango',
    meatName: 'Frango',
    approvedNeeded: healthyCount,
    requiredPackage: 'bandeja',
    minWeight: 750,
    maxWeight: 950,
  };
  shift.phaseStartedAt = elapsed;
  shift.phaseSpawnMs = spawnMs;
  shift.nextSpawn = elapsed + spawnMs;
  state.inspection = null;
  state.packaging = null;
  state.cutting = {
    meatType: 'frango',
    totalBatch: queue.length,
    healthyTotal: healthyCount,
    infectedInBatch: missedInfected.length,
    processed: 0,
    queue,
    pieces: [],
    bench: null,
  };
  spawnCuttingPieceFromQueue(state, shift, 560, elapsed);
  if (state.cutting.queue.length > 0) spawnCuttingPieceFromQueue(state, shift, 380, elapsed);
  if (state.cutting.queue.length > 0) spawnCuttingPieceFromQueue(state, shift, 200, elapsed);
  if (state.cutting.queue.length > 0) spawnCuttingPieceFromQueue(state, shift, 30, elapsed);
  emit(state, 'phase-change', elapsed, {
    phase: PHASES.CUTTING,
    order: state.order.name,
    infectedInBatch: missedInfected.length,
  });
}

function loadPackagingOrder(state, shift, elapsed, orderIdx) {
  const orderDef = ORDERS[(shift.orderOffset + orderIdx) % ORDERS.length];
  state.orderNumber = orderIdx + 1;
  state.order = {
    number: orderIdx + 1,
    id: orderDef.id,
    name: orderDef.name,
    meatType: orderDef.meatType,
    meatName: orderDef.meatName,
    approvedNeeded: orderDef.approvedNeeded,
    requiredPackage: orderDef.requiredPackage,
    minWeight: orderDef.minWeight,
    maxWeight: orderDef.maxWeight,
    cutAngle: orderDef.cutAngle,
  };
  // Embaralha deterministicamente os pesos exatos na bandeja preservando solução única
  const weights = orderDef.pieceWeights.slice();
  for (let i = weights.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(shift) * (i + 1));
    [weights[i], weights[j]] = [weights[j], weights[i]];
  }
  const trayPieces = weights.map((weight, idx) => ({
    id: `cut-${state.orderNumber}-${idx + 1}`,
    label: `${orderDef.pieceLabel} ${idx + 1}`,
    weight,
    onScale: false,
    shapeIndex: idx,
    traySlot: idx,
  }));
  state.packaging = {
    orderIndex: orderIdx,
    totalOrders: TARGET_ORDERS,
    meatType: orderDef.meatType,
    requiredPackage: orderDef.requiredPackage,
    selectedPackage: null,
    minWeight: orderDef.minWeight,
    maxWeight: orderDef.maxWeight,
    trayPieces,
  };
}

function startPackagingPhase(state, shift, elapsed) {
  state.phase = PHASES.PACKAGING;
  shift.phaseStartedAt = elapsed;
  state.inspection = null;
  state.cutting = null;
  loadPackagingOrder(state, shift, elapsed, 0);
  emit(state, 'phase-change', elapsed, { phase: PHASES.PACKAGING, order: state.order.name });
}

export function createShift(now = 0, options = {}) {
  const seed = options.seed ?? ((Math.floor(now * 13) ^ 0x5a17) >>> 0);
  const shift = {
    start: now,
    seed: seed || 1337,
    rng: typeof options.rng === 'function' ? options.rng : null,
    orderOffset: options.orderOffset ?? (seed % ORDERS.length),
    nextPieceId: 1,
    phaseStartedAt: 0,
    nextSpawn: 0,
    consecutiveDefects: 0,
    consecutiveHealthy: 0,
  };
  const state = {
    elapsed: 0,
    finished: false,
    hour: 0,
    speed: TUNING.inspectionBeltSpeed,
    phase: PHASES.INSPECTION,
    orderNumber: 0,
    order: null,
    fatigue: 0,
    maxFatigue: 0,
    // Contadores de produção e perdas
    ordersCompleted: 0,
    piecesCut: 0,
    inspectedDefects: 0,
    inspectionErrors: 0,
    cleanCuts: 0,
    cutErrors: 0,
    contaminatedCuts: 0,
    packagingErrors: 0,
    lost: 0,
    badReturns: 0,
    accidents: 0,
    points: 0,
    breaks: 0,
    streak: 0,
    bestStreak: 0,
    bonus: 0,
    // Estados das estações
    inspection: null,
    cutting: null,
    packaging: null,
    // NR-36 e acidentes
    breakUntil: null,
    breakReadyAt: 0,
    injuredUntil: 0,
    fatigueHistory: [{ at: 0, fatigue: 0 }],
    events: [],
  };
  privateShift.set(state, shift);
  startInspectionPhase(state, shift, 0);
  return state;
}

function clock(state, now) {
  return Math.max(0, Math.min(SHIFT_MS, now - privateShift.get(state).start));
}

export function advance(state, now) {
  const shift = privateShift.get(state);
  if (!Number.isFinite(now)) return;
  advanceTo(state, shift, clock(state, now));
}

export function finishShift(state, now) {
  if (state.finished) return;
  if (Number.isFinite(now)) advance(state, now);
  if (state.finished) return;
  state.finished = true;
  if (state.cutting?.bench) {
    state.cutting.bench = null;
  }
  const lastSample = state.fatigueHistory[state.fatigueHistory.length - 1];
  if (!lastSample || lastSample.at < state.elapsed) {
    state.fatigueHistory.push({ at: state.elapsed, fatigue: state.fatigue });
  }
  emit(state, 'shift-end', state.elapsed, { early: true });
}

function nextBoundary(state) {
  const benchTiming = state.phase === PHASES.CUTTING && state.cutting?.bench?.cut === null
    ? state.cutting.bench.timing
    : null;
  const candidates = [];
  if (state.breakUntil !== null && state.breakUntil > state.elapsed) candidates.push(state.breakUntil);
  if (benchTiming && benchTiming.deadline > state.elapsed) candidates.push(benchTiming.deadline);
  return candidates.length ? Math.min(...candidates) : null;
}

function isCuttingBatchFinished(cutting) {
  if (!cutting) return false;
  if (cutting.bench !== null) return false;
  if (cutting.queue.length > 0) return false;
  return cutting.pieces.every(p => p.returned);
}

function advanceTo(state, shift, elapsed) {
  if (elapsed <= state.elapsed) return;
  for (; ;) {
    const boundary = nextBoundary(state);
    if (boundary === null || boundary >= elapsed) break;
    advanceTo(state, shift, boundary);
  }

  const previous = state.elapsed;
  const duration = elapsed - previous;
  const pending = [];

  const fatigueActive = state.phase === PHASES.INSPECTION || state.phase === PHASES.CUTTING;
  const activeFatigueRate = TUNING.fatiguePerSecond + state.hour * TUNING.fatigueHourRamp;
  const fatiguePerMs = state.breakUntil !== null
    ? -TUNING.breakRecovery / TUNING.breakMs
    : fatigueActive ? activeFatigueRate / 1000 : 0;
  setFatigue(state, state.fatigue + duration * fatiguePerMs);

  if (state.breakUntil !== null && elapsed >= state.breakUntil) {
    pending.push({ kind: 'break-end', at: state.breakUntil });
    state.breakUntil = null;
  }

  const hour = hourAt(elapsed);
  for (let h = state.hour + 1; h <= hour; h++) {
    pending.push({
      kind: 'hour',
      at: h * HOUR_MS,
      hour: h,
      expected: expectedBy(h * HOUR_MS),
      ordersCompleted: state.ordersCompleted,
    });
  }
  state.hour = hour;
  state.elapsed = elapsed;
  const lastSample = state.fatigueHistory[state.fatigueHistory.length - 1];
  if (!lastSample || elapsed - lastSample.at >= 2000 || elapsed === SHIFT_MS) {
    state.fatigueHistory.push({ at: elapsed, fatigue: state.fatigue });
  }

  let shouldEnterCutting = false;
  let shouldEnterPackaging = false;

  if (state.phase === PHASES.INSPECTION && state.inspection) {
    while (shift.nextSpawn <= elapsed) {
      spawnInspectionPiece(state, shift, -70, shift.nextSpawn);
      shift.nextSpawn += shift.phaseSpawnMs ?? TUNING.spawnIntervalMs;
    }
    const dist = (elapsed - shift.phaseStartedAt) * state.speed / 1000;
    const kept = [];
    for (const piece of state.inspection.pieces) {
      piece.x = piece.origin + dist;
      const exitAt = shift.phaseStartedAt + (WIDTH + 75 - piece.origin) * 1000 / state.speed;
      if (elapsed < exitAt) {
        kept.push(piece);
      } else if (piece.defective) {
        state.lost++;
        state.inspectionErrors++;
        state.streak = 0;
        setFatigue(state, state.fatigue + TUNING.inspectionErrorFatigue);
        // Peça infectada que escapou na inspeção segue para a fase de corte!
        state.inspection.missedInfected.push({
          meatType: piece.meatType,
          defectKind: piece.defectKind,
        });
        pending.push({ kind: 'inspect-missed-defect', at: exitAt, id: piece.id });
      } else {
        state.inspection.approved++;
        state.inspection.approvedTypes.push(piece.meatType);
        pending.push({
          kind: 'inspect-approved',
          at: exitAt,
          id: piece.id,
          approved: state.inspection.approved,
          needed: state.inspection.needed,
        });
        if (state.inspection.approved >= state.inspection.needed) {
          shouldEnterCutting = true;
        }
      }
    }
    state.inspection.pieces = kept;
  } else if (state.phase === PHASES.CUTTING && state.cutting) {
    while (state.cutting.queue.length > 0 && shift.nextSpawn <= elapsed) {
      spawnCuttingPieceFromQueue(state, shift, -75, shift.nextSpawn);
      shift.nextSpawn += shift.phaseSpawnMs ?? TUNING.cuttingSpawnIntervalMs;
    }
    const dist = (elapsed - shift.phaseStartedAt) * state.speed / 1000;
    const kept = [];
    for (const piece of state.cutting.pieces) {
      piece.x = piece.origin + dist;
      const exitAt = shift.phaseStartedAt + (WIDTH + 75 - piece.origin) * 1000 / state.speed;
      if (elapsed < exitAt) {
        kept.push(piece);
      } else if (!piece.returned) {
        if (!piece.defective) {
          state.lost++;
          pending.push({ kind: 'cut-lost', at: exitAt, id: piece.id });
        } else {
          // Infectada que passou direto na esteira de corte também gera alerta
          pending.push({ kind: 'infected-passed', at: exitAt, id: piece.id });
        }
      }
    }
    state.cutting.pieces = kept;
    if (isCuttingBatchFinished(state.cutting)) {
      shouldEnterPackaging = true;
    }
  }

  pending.sort((a, b) => a.at - b.at);
  for (const { kind, at, ...extra } of pending) {
    emit(state, kind, at, extra);
  }

  // Deadline do QTE de corte (timeskipevent): estourar o anel causa acidente.
  if (
    state.phase === PHASES.CUTTING
    && state.cutting?.bench?.cut === null
    && elapsed === state.cutting.bench.timing?.deadline
    && elapsed < SHIFT_MS
  ) {
    const piece = state.cutting.bench;
    piece.cut = 'accident';
    state.accidents++;
    state.streak = 0;
    state.injuredUntil = Math.min(SHIFT_MS, elapsed + TUNING.injuryMs);
    setFatigue(state, state.fatigue + TUNING.fatiguePerAccident);
    emit(state, 'accident', elapsed, { id: piece.id, reason: 'timeout' });
  }

  if (elapsed === SHIFT_MS) {
    state.finished = true;
    if (state.cutting?.bench) {
      state.lost++;
      state.cutting.bench = null;
    }
    emit(state, 'shift-end', elapsed);
    return;
  }

  if (shouldEnterCutting && state.phase === PHASES.INSPECTION) {
    startCuttingPhase(state, shift, elapsed);
  } else if (shouldEnterPackaging && state.phase === PHASES.CUTTING) {
    startPackagingPhase(state, shift, elapsed);
  }
}

export function breakStatus(state) {
  if (state.finished) return { ready: false, reason: 'finished' };
  if (state.breakUntil !== null) return { ready: false, reason: 'break', remaining: state.breakUntil - state.elapsed };
  if (state.elapsed < state.breakReadyAt) return { ready: false, reason: 'cooldown', remaining: state.breakReadyAt - state.elapsed };
  if (state.phase === PHASES.CUTTING && state.cutting?.bench) return { ready: false, reason: 'busy' };
  return { ready: true };
}

export function takeBreak(state, now) {
  advance(state, now);
  if (state.finished) return null;
  const status = breakStatus(state);
  if (!status.ready) {
    emit(state, 'blocked', state.elapsed, { reason: status.reason, remaining: status.remaining });
    return 'blocked';
  }
  state.breakUntil = Math.min(SHIFT_MS, state.elapsed + TUNING.breakMs);
  state.breakReadyAt = state.breakUntil + TUNING.breakCooldown;
  state.breaks++;
  emit(state, 'break', state.elapsed, { until: state.breakUntil });
  return 'break';
}

function checkBlocked(state) {
  if (state.finished) return 'finished';
  if (state.breakUntil !== null) return 'break';
  if (state.elapsed < state.injuredUntil) return 'injured';
  return null;
}

// ============================================================
// FASE 1 — INSPEÇÃO (clique para descartar infectadas)
// ============================================================
export function inspectClick(state, pieceId, now) {
  advance(state, now);
  const blocked = checkBlocked(state);
  if (blocked) {
    if (blocked !== 'finished') emit(state, 'blocked', state.elapsed, { reason: blocked });
    return blocked;
  }
  if (state.phase !== PHASES.INSPECTION || !state.inspection) return null;
  const index = state.inspection.pieces.findIndex(p => p.id === pieceId);
  if (index === -1) return null;

  const [piece] = state.inspection.pieces.splice(index, 1);
  if (piece.defective) {
    state.inspectedDefects++;
    state.points += TUNING.inspectionDiscardPoints;
    setFatigue(state, state.fatigue + TUNING.fatiguePerInspectClick);
    emit(state, 'inspect-discard-ok', state.elapsed, { id: piece.id, points: TUNING.inspectionDiscardPoints });
    return 'discard-ok';
  }
  state.lost++;
  state.inspectionErrors++;
  state.streak = 0;
  setFatigue(state, state.fatigue + TUNING.inspectionErrorFatigue);
  emit(state, 'inspect-discard-wrong', state.elapsed, { id: piece.id });
  return 'discard-wrong';
}

// ============================================================
// FASE 2 — CORTE NA ESTEIRA (QTE TIMING-RING: CLICAR NA HORA CERTA)
// ============================================================
export function getFatigueTremor(state) {
  const intensity = state.fatigue + Math.min(state.accidents, 2) * 0.16;
  const amplitude = intensity * 14;
  const t = state.elapsed;
  const dx = Math.sin(t / 34) * amplitude * 0.7 + Math.cos(t / 19) * amplitude * 0.3;
  const dy = Math.cos(t / 29) * amplitude * 0.7 + Math.sin(t / 17) * amplitude * 0.3;
  return { dx, dy, amplitude };
}

export function grabbable(state) {
  if (state.phase !== PHASES.CUTTING || !state.cutting) return null;
  let best = null;
  for (const piece of state.cutting.pieces) {
    if (!piece.returned && playable(piece.x) && (!best || piece.x > best.x)) best = piece;
  }
  return best;
}

export function grabCutPiece(state, now, pieceId = null) {
  advance(state, now);
  if (state.finished || state.phase !== PHASES.CUTTING || !state.cutting || state.cutting.bench) return null;
  const blocked = checkBlocked(state);
  if (blocked) {
    if (blocked !== 'finished') emit(state, 'blocked', state.elapsed, { reason: blocked });
    return 'blocked';
  }
  const piece = pieceId !== null
    ? state.cutting.pieces.find(p => p.id === pieceId && !p.returned && playable(p.x))
    : grabbable(state);
  if (!piece) {
    emit(state, 'empty', state.elapsed);
    return 'empty';
  }
  state.cutting.pieces = state.cutting.pieces.filter(p => p !== piece);
  piece.timing = cutTiming(state, state.elapsed);
  state.cutting.bench = piece;
  emit(state, 'grab', state.elapsed, { id: piece.id, defective: piece.defective });
  return 'grab';
}

export function cutBenchPiece(state, now) {
  if (!Number.isFinite(now)) return null;
  const shift = privateShift.get(state);
  const inputAt = now - shift.start;
  advance(state, now);
  if (state.finished || state.phase !== PHASES.CUTTING || !state.cutting) return null;

  const piece = state.cutting.bench;
  const reason = state.breakUntil !== null ? 'break'
    : state.elapsed < state.injuredUntil ? 'injured'
      : !piece ? 'no-piece'
        : piece.cut !== null ? 'resolved'
          : null;
  if (reason) {
    emit(state, 'blocked', state.elapsed, { reason });
    return reason;
  }

  if (piece.defective) {
    piece.cut = 'contaminated';
    state.contaminatedCuts++;
    state.badReturns++;
    state.streak = 0;
    setFatigue(state, state.fatigue + TUNING.fatiguePerContaminated);
    emit(state, 'cut-contaminated', state.elapsed, { id: piece.id });
    return 'contaminated';
  }

  const { goodFrom, perfectFrom, perfectUntil } = piece.timing;
  setFatigue(state, state.fatigue + TUNING.fatiguePerCut);

  if (inputAt < goodFrom) {
    piece.cut = 'error';
    state.cutErrors++;
    state.streak = 0;
    emit(state, 'cut-error', state.elapsed, { id: piece.id });
    return 'error';
  }

  const perfect = inputAt >= perfectFrom && inputAt <= perfectUntil;
  piece.cut = perfect ? 'perfect' : 'good';
  const points = perfect ? TUNING.perfectCutPoints : TUNING.goodCutPoints;
  state.points += points;
  if (perfect) {
    state.cleanCuts++;
    state.streak++;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    if (state.streak >= 3) state.bonus += PAY.streakBonus;
  } else {
    state.streak = 0;
  }
  emit(state, perfect ? 'cut-perfect' : 'cut-good', state.elapsed, { id: piece.id, points, streak: state.streak });
  return piece.cut;
}

export function releaseCutPiece(state, now) {
  advance(state, now);
  if (state.finished || state.phase !== PHASES.CUTTING || !state.cutting || !state.cutting.bench) return null;
  const shift = privateShift.get(state);
  const piece = state.cutting.bench;
  const at = state.elapsed;
  state.cutting.bench = null;
  piece.returned = true;
  piece.x = RETURN_X;
  const dist = (at - shift.phaseStartedAt) * state.speed / 1000;
  piece.origin = RETURN_X - dist;
  state.cutting.pieces.push(piece);

  const complete = piece.cut === 'perfect' || piece.cut === 'good';
  if (complete) {
    state.cutting.processed++;
    state.piecesCut++;
    emit(state, 'cut-done', at, { id: piece.id });
  } else if (piece.defective && piece.cut === null) {
    // Descartou/devolveu infectada sem cortar na bancada
    emit(state, 'infected-avoided', at, { id: piece.id });
  } else {
    if (piece.cut !== 'contaminated') state.badReturns++;
    emit(state, 'cut-bad', at, { id: piece.id });
  }

  if (isCuttingBatchFinished(state.cutting)) {
    startPackagingPhase(state, shift, at);
  }
  return complete ? 'done' : 'bad';
}

export function toggleCutPiece(state, now) {
  advance(state, now);
  if (state.phase !== PHASES.CUTTING || !state.cutting) return null;
  return state.cutting.bench ? releaseCutPiece(state, now) : grabCutPiece(state, now);
}

// ============================================================
// FASE 3 — EMBALAGEM COM PESAGEM
// ============================================================
export function selectPackaging(state, packageId, now) {
  advance(state, now);
  const blocked = checkBlocked(state);
  if (blocked) {
    if (blocked !== 'finished') emit(state, 'blocked', state.elapsed, { reason: blocked });
    return blocked;
  }
  if (state.phase !== PHASES.PACKAGING || !state.packaging) return null;
  if (!PACKAGING_OPTIONS.some(opt => opt.id === packageId)) return null;
  state.packaging.selectedPackage = packageId;
  emit(state, 'package-select', state.elapsed, { packageId });
  return packageId;
}

export function setPieceOnScale(state, pieceId, onScale, now) {
  advance(state, now);
  const blocked = checkBlocked(state);
  if (blocked) {
    if (blocked !== 'finished') emit(state, 'blocked', state.elapsed, { reason: blocked });
    return blocked;
  }
  if (state.phase !== PHASES.PACKAGING || !state.packaging) return null;
  const piece = state.packaging.trayPieces.find(p => p.id === pieceId);
  if (!piece || piece.onScale === Boolean(onScale)) return null;
  piece.onScale = Boolean(onScale);
  emit(state, piece.onScale ? 'scale-add' : 'scale-remove', state.elapsed, { pieceId, weight: piece.weight });
  return piece.onScale ? 'on-scale' : 'on-tray';
}

export function getScaleWeight(state) {
  if (!state.packaging) {
    return { actualWeight: 0, displayedWeight: 0, oscillation: 0, inRange: false };
  }
  const actualWeight = state.packaging.trayPieces
    .filter(p => p.onScale)
    .reduce((sum, p) => sum + p.weight, 0);
  // Fadiga acontece apenas nas etapas de Inspeção e Corte; balança na Embalagem fica estável.
  const oscillation = 0;
  const displayedWeight = actualWeight;
  const inRange = actualWeight >= state.packaging.minWeight && actualWeight <= state.packaging.maxWeight;
  return { actualWeight, displayedWeight, oscillation, inRange };
}

export function sealPackage(state, now) {
  advance(state, now);
  const blocked = checkBlocked(state);
  if (blocked) {
    if (blocked !== 'finished') emit(state, 'blocked', state.elapsed, { reason: blocked });
    return blocked;
  }
  if (state.phase !== PHASES.PACKAGING || !state.packaging) return null;

  const pack = state.packaging;
  const { actualWeight, inRange } = getScaleWeight(state);
  if (!pack.selectedPackage) {
    emit(state, 'blocked', state.elapsed, { reason: 'no-package' });
    return 'no-package';
  }
  if (actualWeight <= 0) {
    emit(state, 'blocked', state.elapsed, { reason: 'empty-scale' });
    return 'empty-scale';
  }

  let outcome;
  if (pack.selectedPackage !== pack.requiredPackage) {
    state.badReturns++;
    state.packagingErrors++;
    state.streak = 0;
    emit(state, 'package-wrong', state.elapsed, {
      selected: pack.selectedPackage,
      required: pack.requiredPackage,
    });
    outcome = 'wrong-package';
  } else if (!inRange) {
    state.badReturns++;
    state.packagingErrors++;
    state.streak = 0;
    emit(state, 'package-weight-error', state.elapsed, {
      actualWeight,
      minWeight: pack.minWeight,
      maxWeight: pack.maxWeight,
    });
    outcome = 'wrong-weight';
  } else {
    state.ordersCompleted++;
    state.points += TUNING.orderDeliveredPoints;
    state.streak++;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    if (state.streak >= 2) state.bonus += PAY.streakBonus;
    emit(state, 'order-delivered', state.elapsed, {
      orderNumber: state.order.number,
      orderName: state.order.name,
      weight: actualWeight,
      points: TUNING.orderDeliveredPoints,
    });
    outcome = 'delivered';
  }

  const shift = privateShift.get(state);
  const nextOrderIdx = pack.orderIndex + 1;
  if (nextOrderIdx < pack.totalOrders) {
    loadPackagingOrder(state, shift, state.elapsed, nextOrderIdx);
  } else {
    // Todas as etapas (Inspeção -> Corte -> Embalagem) concluídas: encerra o turno e abre o relatório!
    state.finished = true;
    const lastSample = state.fatigueHistory[state.fatigueHistory.length - 1];
    if (!lastSample || lastSample.at < state.elapsed) {
      state.fatigueHistory.push({ at: state.elapsed, fatigue: state.fatigue });
    }
    emit(state, 'shift-end', state.elapsed, { completedAllStages: true });
  }
  return outcome;
}

// ============================================================
// RELATÓRIO E REFLEXÃO FINAL
// ============================================================
export function report(state) {
  const {
    ordersCompleted, piecesCut, inspectedDefects, inspectionErrors,
    cleanCuts, cutErrors, contaminatedCuts, packagingErrors,
    lost, badReturns, accidents, points,
    fatigue, maxFatigue, breaks, bestStreak, bonus,
  } = state;
  const totalLosses = lost + badReturns;
  const gross = PAY.base + ordersCompleted * PAY.order + piecesCut * PAY.pieceCut + bonus;
  const deductions = Math.min(
    gross,
    PAY.maxDeduction,
    lost * PAY.loss + badReturns * PAY.badReturn + contaminatedCuts * PAY.contaminated + accidents * PAY.accident,
  );
  return {
    ordersCompleted,
    piecesCut,
    target: TARGET_ORDERS,
    inspectedDefects,
    inspectionErrors,
    cleanCuts,
    cutErrors,
    contaminatedCuts,
    packagingErrors,
    lost,
    badReturns,
    totalLosses,
    accidents,
    points,
    bestStreak,
    fatigue,
    maxFatigue,
    breaks,
    gross,
    bonus,
    deductions,
    net: gross - deductions,
    fatigueHistory: state.fatigueHistory.slice(),
    breakEvents: state.events.filter(e => e.kind === 'break').map(e => ({ at: e.at, until: e.until })),
    accidentEvents: state.events.filter(e => e.kind === 'accident').map(e => ({ at: e.at })),
  };
}

export function reflect(result) {
  const { ordersCompleted, target, accidents, breaks, maxFatigue, totalLosses, contaminatedCuts } = result;
  const met = ordersCompleted >= target;
  const fatiguePct = `${Math.round(maxFatigue * 100)}%`;
  const lines = [];
  if (met && accidents > 0) {
    lines.push(`Você bateu a meta de ${target} pedidos, mas sofreu ${accidents} ${accidents === 1 ? 'acidente' : 'acidentes'}. O ritmo que garante a produção é o mesmo que machuca.`);
  } else if (met) {
    lines.push(`Meta de ${target} pedidos cumprida sem acidentes. Repare no desgaste exigido entre inspeção rápida, corte cronometrado e pesagem; um turno real dura oito horas, todos os dias.`);
  } else if (accidents > 0) {
    lines.push(`A meta não foi atingida (${ordersCompleted}/${target} pedidos) e houve ${accidents} ${accidents === 1 ? 'acidente' : 'acidentes'}. Quem se machuca perde ritmo e ainda arca com descontos.`);
  } else {
    lines.push(`Foram entregues ${ordersCompleted} de ${target} pedidos, com ${totalLosses} ${totalLosses === 1 ? 'perda registrada' : 'perdas registradas'}. O trabalho manual acelerado cobra precisão sob pressão.`);
  }

  if (contaminatedCuts > 0) {
    lines.push(`Peças infectadas que passaram pela inspeção chegaram à tábua (${contaminatedCuts} ${contaminatedCuts === 1 ? 'corte contaminado' : 'cortes contaminados'}).`);
  }
  if (breaks === 0 && maxFatigue >= 0.6) {
    lines.push(`Sem pausas NR-36, a fadiga chegou a ${fatiguePct}, acelerando o anel de corte, tremendo a tela e oscilando a balança.`);
  } else if (breaks > 0) {
    lines.push(`Você fez ${breaks} ${breaks === 1 ? 'pausa NR-36' : 'pausas NR-36'}, contendo a fadiga máxima em ${fatiguePct} mesmo com o relógio correndo.`);
  }
  return lines.join(' ');
}
