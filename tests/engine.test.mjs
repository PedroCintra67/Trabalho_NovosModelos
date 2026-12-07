import assert from 'node:assert/strict';
import test from 'node:test';
import * as engine from '../src/engine.mjs';

const {
  SHIFT_MS, TARGET_ORDERS, PHASES, TUNING,
  createShift, advance, takeBreak, breakStatus,
  inspectClick, grabbable, grabCutPiece, cutBenchPiece, releaseCutPiece,
  getFatigueTremor, selectPackaging, setPieceOnScale, getScaleWeight, sealPackage,
  report, reflect,
} = engine;

function reachCuttingPhase(state, startNow = 0, { letInfectedPass = 0 } = {}) {
  let now = startNow;
  let allowed = 0;
  const skippedIds = new Set();
  while (state.phase === PHASES.INSPECTION && !state.finished) {
    now += 120;
    advance(state, now);
    if (state.phase !== PHASES.INSPECTION) break;
    for (const p of [...state.inspection.pieces]) {
      if (p.defective && p.x > 100 && p.x < 920) {
        if (allowed < letInfectedPass && !skippedIds.has(p.id)) {
          skippedIds.add(p.id);
          allowed++;
          continue;
        }
        if (!skippedIds.has(p.id)) {
          inspectClick(state, p.id, now);
        }
      }
    }
  }
  return now;
}

function finishCuttingBatch(state, startNow) {
  let now = startNow;
  while (state.phase === PHASES.CUTTING && !state.finished) {
    if (!state.cutting.bench) {
      const target = grabbable(state);
      if (target) {
        grabCutPiece(state, now, target.id);
        const piece = state.cutting.bench;
        if (!piece.defective) {
          const midPerfect = (piece.timing.perfectFrom + piece.timing.perfectUntil) / 2;
          now = midPerfect;
          cutBenchPiece(state, now);
        }
        now += 30;
        releaseCutPiece(state, now);
      } else {
        now += 200;
        advance(state, now);
      }
    } else {
      now += 100;
      releaseCutPiece(state, now);
    }
  }
  return now;
}

test('Phase 1 starts dense and fast with multiple pieces including infected among healthy', () => {
  const state = createShift(0, { seed: 42, orderOffset: 0 });
  assert.equal(state.phase, PHASES.INSPECTION);
  assert.equal(state.speed, TUNING.inspectionBeltSpeed);
  assert.ok(TUNING.inspectionBeltSpeed > TUNING.cuttingBeltSpeed);
  assert.ok(state.inspection.pieces.length >= 3);
  assert.ok(state.inspection.pieces.some(p => p.defective));
  assert.ok(state.inspection.pieces.some(p => !p.defective));
});

test('Phase 1: clicking infected discards for points; clicking healthy causes loss & fatigue', () => {
  const state = createShift(0, { seed: 7, orderOffset: 0 });
  const infected = state.inspection.pieces.find(p => p.defective);
  const healthy = state.inspection.pieces.find(p => !p.defective);
  assert.equal(inspectClick(state, infected.id, 100), 'discard-ok');
  assert.equal(state.inspectedDefects, 1);
  assert.equal(state.points, TUNING.inspectionDiscardPoints);

  const fatigueBefore = state.fatigue;
  assert.equal(inspectClick(state, healthy.id, 150), 'discard-wrong');
  assert.equal(state.lost, 1);
  assert.equal(state.inspectionErrors, 1);
  assert.ok(state.fatigue > fatigueBefore);
});

test('Phase 1 -> Phase 2 carryover: N infected pieces missed in inspection appear in the cutting batch', () => {
  const state = createShift(0, { seed: 19, orderOffset: 0 });
  const now = reachCuttingPhase(state, 0, { letInfectedPass: 2 });
  assert.ok(now < SHIFT_MS);
  assert.equal(state.phase, PHASES.CUTTING);
  assert.equal(state.cutting.infectedInBatch, 2);

  const allBatchPieces = [...state.cutting.pieces, ...state.cutting.queue];
  const infectedInCutting = allBatchPieces.filter(p => p.defective);
  assert.equal(infectedInCutting.length, 2);
  assert.equal(allBatchPieces.length, state.order.approvedNeeded + 2);
});

test('Phase 2: QTE timing-ring evaluates perfect, good, early error, and contaminated infected cut', () => {
  const state = createShift(0, { seed: 23, orderOffset: 0 });
  let now = reachCuttingPhase(state, 0, { letInfectedPass: 1 });
  assert.equal(state.phase, PHASES.CUTTING);

  // Garante peça saudável alcançável na esteira
  let healthy = state.cutting.pieces.find(p => !p.defective && engine.playable(p.x));
  while (!healthy) {
    now += 200;
    advance(state, now);
    healthy = state.cutting.pieces.find(p => !p.defective && engine.playable(p.x));
  }
  assert.equal(grabCutPiece(state, now, healthy.id), 'grab');
  const timing = state.cutting.bench.timing;
  const perfectAt = (timing.perfectFrom + timing.perfectUntil) / 2;
  assert.equal(cutBenchPiece(state, perfectAt), 'perfect');
  assert.equal(state.cleanCuts, 1);
  assert.equal(releaseCutPiece(state, perfectAt + 20), 'done');

  // Encontra a peça infectada que veio da Fase 1 e corta para testar contaminação
  now = perfectAt + 50;
  let infected = state.cutting.pieces.find(p => p.defective && !p.returned && engine.playable(p.x));
  while (!infected) {
    now += 200;
    advance(state, now);
    infected = state.cutting.pieces.find(p => p.defective && !p.returned && engine.playable(p.x));
  }
  assert.equal(grabCutPiece(state, now, infected.id), 'grab');
  assert.equal(cutBenchPiece(state, now + 200), 'contaminated');
  assert.equal(state.contaminatedCuts, 1);
  assert.equal(releaseCutPiece(state, now + 250), 'bad');
});

test('Phase 2: letting timing ring expire triggers timeout accident across timeskips and fatigue narrows window', () => {
  const state = createShift(0, { seed: 31, orderOffset: 1 });
  let now = reachCuttingPhase(state, 0, { letInfectedPass: 0 });
  assert.equal(grabCutPiece(state, now), 'grab');
  const freshTiming = state.cutting.bench.timing;
  const freshDuration = freshTiming.deadline - freshTiming.startedAt;
  const freshPerfectW = freshTiming.perfectUntil - freshTiming.perfectFrom;

  // Timeskip passando do deadline -> acidente exato no deadline
  advance(state, freshTiming.deadline + 500);
  assert.equal(state.accidents, 1);
  const acc = state.events.find(e => e.kind === 'accident' && e.reason === 'timeout');
  assert.ok(acc);
  assert.equal(acc.at, freshTiming.deadline);
  assert.equal(releaseCutPiece(state, freshTiming.deadline + 550), 'bad');

  // Com fadiga alta, anel encurta e faixa perfeita estreita
  state.fatigue = 0.9;
  now = freshTiming.deadline + TUNING.injuryMs + 200;
  advance(state, now);
  while (!grabbable(state)) {
    now += 200;
    advance(state, now);
  }
  assert.equal(grabCutPiece(state, now), 'grab');
  const tiredTiming = state.cutting.bench.timing;
  assert.ok((tiredTiming.deadline - tiredTiming.startedAt) < freshDuration);
  assert.ok((tiredTiming.perfectUntil - tiredTiming.perfectFrom) < freshPerfectW);
});

test('linear 3 stages: all Inspection -> all Cutting -> all Packaging -> shift finishes without looping', () => {
  const state = createShift(0, { seed: 41, orderOffset: 0 });
  let now = reachCuttingPhase(state, 0, { letInfectedPass: 0 });
  now = finishCuttingBatch(state, now);
  assert.equal(state.phase, PHASES.PACKAGING);

  for (let orderIdx = 0; orderIdx < TARGET_ORDERS; orderIdx++) {
    assert.equal(state.phase, PHASES.PACKAGING);
    assert.equal(state.packaging.orderIndex, orderIdx);
    assert.equal(selectPackaging(state, state.packaging.requiredPackage, now + 50), state.packaging.requiredPackage);
    const { minWeight, maxWeight, trayPieces } = state.packaging;
    let chosen = null;
    for (let mask = 1; mask < (1 << trayPieces.length); mask++) {
      const sum = trayPieces.reduce((acc, p, i) => (mask & (1 << i) ? acc + p.weight : acc), 0);
      if (sum >= minWeight && sum <= maxWeight) {
        chosen = trayPieces.filter((_, i) => Boolean(mask & (1 << i)));
        break;
      }
    }
    assert.ok(chosen);
    for (const p of chosen) {
      now += 60;
      setPieceOnScale(state, p.id, true, now);
    }
    assert.equal(getScaleWeight(state).inRange, true);
    now += 80;
    assert.equal(sealPackage(state, now), 'delivered');
  }
  assert.equal(state.ordersCompleted, TARGET_ORDERS);
  assert.equal(state.finished, true);
});

test('fatigue increases in Inspection/Cutting, stays frozen in Packaging, and NR-36 break recovers fatigue', () => {
  const state = createShift(0, { seed: 55, orderOffset: 1 });
  let now = reachCuttingPhase(state, 0, { letInfectedPass: 0 });
  assert.ok(state.fatigue > 0, 'Fadiga deve subir na Inspeção');
  const fatigueBeforeCut = state.fatigue;

  // Pausa NR-36 no corte reduz fadiga e impõe cooldown
  state.fatigue = 0.85;
  assert.ok(getFatigueTremor(state).amplitude > 10);
  const tired = state.fatigue;
  const breakAt = now + 200;
  assert.equal(takeBreak(state, breakAt), 'break');
  assert.equal(breakStatus(state).reason, 'break');
  advance(state, breakAt + TUNING.breakMs);
  assert.ok(state.fatigue < tired - 0.25);
  assert.equal(breakStatus(state).reason, 'cooldown');
  advance(state, breakAt + TUNING.breakMs + TUNING.breakCooldown);
  assert.equal(breakStatus(state).ready, true);

  // Avança para Embalagem: fadiga não aumenta e balança não oscila
  now = finishCuttingBatch(state, breakAt + TUNING.breakMs + TUNING.breakCooldown + 100);
  assert.equal(state.phase, PHASES.PACKAGING);
  const fatigueAtPackStart = state.fatigue;
  advance(state, now + 5000);
  setPieceOnScale(state, state.packaging.trayPieces[0].id, true, now + 5100);
  assert.equal(state.fatigue, fatigueAtPackStart);
  assert.equal(getScaleWeight(state).oscillation, 0);
  assert.ok(fatigueBeforeCut >= 0);
});

test('every packaging order has exactly one unique valid combination of pieces in the green weight range', () => {
  for (const order of engine.ORDERS) {
    assert.equal(order.minWeight % 10, 0);
    assert.equal(order.maxWeight % 10, 0);
    assert.ok(order.pieceWeights.every(w => w % 10 === 0));
    const validSubsets = [];
    const n = order.pieceWeights.length;
    for (let mask = 1; mask < (1 << n); mask++) {
      const sum = order.pieceWeights.reduce((acc, w, i) => (mask & (1 << i) ? acc + w : acc), 0);
      if (sum >= order.minWeight && sum <= order.maxWeight) validSubsets.push(sum);
    }
    assert.equal(validSubsets.length, 1, `Pedido ${order.id} deve ter exatamente 1 combinação válida`);
  }
});

test('finishShift closes the session early and produces a complete final report', () => {
  const state = createShift(0, { seed: 77 });
  advance(state, 15000);
  assert.equal(state.finished, false);
  engine.finishShift(state, 15000);
  assert.equal(state.finished, true);
  const rep = report(state);
  assert.ok(rep.fatigueHistory.length >= 2);
  assert.equal(rep.net, rep.gross - rep.deductions);
});

test('shift finishes at SHIFT_MS and produces report & reflection including contaminated cuts', () => {
  const state = createShift(1000, { seed: 99 });
  advance(state, 1000 + SHIFT_MS);
  assert.equal(state.finished, true);
  const rep = report(state);
  assert.equal(rep.target, TARGET_ORDERS);
  assert.equal(rep.net, rep.gross - rep.deductions);

  const text = reflect({
    ordersCompleted: 2,
    target: TARGET_ORDERS,
    accidents: 1,
    breaks: 0,
    maxFatigue: 0.85,
    totalLosses: 5,
    contaminatedCuts: 2,
  });
  assert.match(text, /2 cortes contaminados/);
  assert.match(text, /NR-36/);
});
