import { describe, expect, it } from 'vitest';
import {
  demoAccount,
  demoRecurringItems,
  demoTransactions,
} from '../../src/demo/demoData';
import { runPreviewSimulation, type PreviewInput } from '../../src/demo/preview';
import type { Scenario } from '../../src/domain/types';

// The preview sim is a stand-in for the Step 3 domain engine; these tests pin
// its contract (seeded determinism, sane bounds, monotonicity) so the UI
// numbers behave while it stands in.

const anchorDate = '2026-12-12';
const anchorBalanceMinor = demoTransactions
  .filter((txn) => txn.date <= anchorDate)
  .reduce(
    (balance, txn) => balance + txn.amountMinor,
    demoAccount.anchorBalanceMinor,
  );

function makeInput(overrides: {
  purchaseMinor?: number;
  bufferMinor?: number;
  seed?: number;
  confirmedOnly?: boolean;
} = {}): PreviewInput {
  const scenario: Scenario = {
    id: 'test-scenario',
    label: 'Test purchase',
    purchases: [
      { date: '2027-03-15', amountMinor: overrides.purchaseMinor ?? 7500000 },
    ],
    bufferMinor: overrides.bufferMinor ?? 2000000,
    horizonDays: 180,
    paths: 300,
    seed: overrides.seed ?? 42,
    assumptions: {
      lookbackMonths: 6,
      excludeOutliers: true,
      outlierThresholdMinor: 500000,
      incomeJitterDays: 2,
      spendingScale: 1,
    },
  };
  return {
    scenario,
    recurring: demoRecurringItems.filter(
      (item) =>
        item.status === 'confirmed' &&
        (overrides.confirmedOnly ?? true ? true : item.merchant !== 'Kasama Technologies Payroll'),
    ),
    anchorBalanceMinor,
    anchorDate,
  };
}

describe('runPreviewSimulation (stand-in contract)', () => {
  it('is deterministic for a given seed', () => {
    const a = runPreviewSimulation(makeInput());
    const b = runPreviewSimulation(makeInput());
    expect(a).toEqual(b);
  });

  it('returns probabilities in [0, 1] and ordered bands', () => {
    const result = runPreviewSimulation(makeInput());
    expect(result.probabilityStayAboveBuffer).toBeGreaterThanOrEqual(0);
    expect(result.probabilityStayAboveBuffer).toBeLessThanOrEqual(1);
    expect(result.dailyBands).toHaveLength(181);
    for (const band of result.dailyBands) {
      expect(band.p10Minor).toBeLessThanOrEqual(band.p50Minor);
      expect(band.p50Minor).toBeLessThanOrEqual(band.p90Minor);
    }
    expect(result.tightSpotDate).not.toBeNull();
  });

  it('never raises success probability for a larger purchase', () => {
    const small = runPreviewSimulation(makeInput({ purchaseMinor: 1000000 }));
    const large = runPreviewSimulation(makeInput({ purchaseMinor: 20000000 }));
    expect(large.probabilityStayAboveBuffer).toBeLessThanOrEqual(
      small.probabilityStayAboveBuffer,
    );
  });

  it('drops when payroll is not confirmed into the simulation', () => {
    const withPayroll = runPreviewSimulation(makeInput());
    const withoutPayroll = runPreviewSimulation(
      makeInput({ confirmedOnly: false }),
    );
    expect(withoutPayroll.probabilityStayAboveBuffer).toBeLessThan(
      withPayroll.probabilityStayAboveBuffer,
    );
  });
});
