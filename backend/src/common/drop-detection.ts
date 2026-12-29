export interface CheckSummary {
  status: 'SUCCESS' | 'FAILED';
  performanceScore: number | null;
}

export interface DropStatus {
  hasDropWarning: boolean;
  latestScore: number | null;
  previousScore: number | null;
  dropAmount: number | null;
}

/**
 * Evaluates whether the newest successful check dropped by at least `dropThreshold`
 * compared to the immediately preceding successful check.
 * Expects `checks` ordered newest-first.
 */
export function computeDropStatus(
  checks: CheckSummary[],
  dropThreshold: number,
): DropStatus {
  const successful = checks.filter(
    (c): c is { status: 'SUCCESS'; performanceScore: number } =>
      c.status === 'SUCCESS' && typeof c.performanceScore === 'number',
  );

  if (successful.length === 0) {
    return {
      hasDropWarning: false,
      latestScore: null,
      previousScore: null,
      dropAmount: null,
    };
  }

  const latestScore = successful[0].performanceScore;
  if (successful.length < 2) {
    return {
      hasDropWarning: false,
      latestScore,
      previousScore: null,
      dropAmount: null,
    };
  }

  const previousScore = successful[1].performanceScore;
  const dropAmount = previousScore - latestScore;
  return {
    hasDropWarning: dropAmount >= dropThreshold,
    latestScore,
    previousScore,
    dropAmount,
  };
}
