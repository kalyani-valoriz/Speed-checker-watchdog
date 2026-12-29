import { describe, expect, it } from 'vitest';
import { computeDropStatus } from './drop-detection.js';

describe('computeDropStatus', () => {
  it('warns when latest score drops by threshold or more vs previous successful check', () => {
    const result = computeDropStatus(
      [
        { status: 'SUCCESS', performanceScore: 71 },
        { status: 'SUCCESS', performanceScore: 92 },
      ],
      10,
    );

    expect(result).toEqual({
      hasDropWarning: true,
      latestScore: 71,
      previousScore: 92,
      dropAmount: 21,
    });
  });

  it('warns on exact threshold match', () => {
    const result = computeDropStatus(
      [
        { status: 'SUCCESS', performanceScore: 80 },
        { status: 'SUCCESS', performanceScore: 90 },
      ],
      10,
    );
    expect(result.hasDropWarning).toBe(true);
    expect(result.dropAmount).toBe(10);
  });

  it('does not warn when drop is smaller than threshold or score improved', () => {
    const smallDrop = computeDropStatus(
      [
        { status: 'SUCCESS', performanceScore: 85 },
        { status: 'SUCCESS', performanceScore: 90 },
      ],
      10,
    );
    expect(smallDrop.hasDropWarning).toBe(false);
    expect(smallDrop.dropAmount).toBe(5);

    const improved = computeDropStatus(
      [
        { status: 'SUCCESS', performanceScore: 95 },
        { status: 'SUCCESS', performanceScore: 80 },
      ],
      10,
    );
    expect(improved.hasDropWarning).toBe(false);
  });

  it('ignores FAILED checks and returns no warning with fewer than 2 successes', () => {
    const withFailures = computeDropStatus(
      [
        { status: 'FAILED', performanceScore: null },
        { status: 'SUCCESS', performanceScore: 70 },
        { status: 'FAILED', performanceScore: null },
        { status: 'SUCCESS', performanceScore: 85 },
      ],
      10,
    );
    expect(withFailures.hasDropWarning).toBe(true);
    expect(withFailures.latestScore).toBe(70);
    expect(withFailures.previousScore).toBe(85);

    const singleSuccess = computeDropStatus(
      [{ status: 'SUCCESS', performanceScore: 92 }],
      10,
    );
    expect(singleSuccess.hasDropWarning).toBe(false);
    expect(singleSuccess.previousScore).toBeNull();
  });
});
