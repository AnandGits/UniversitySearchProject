// GPA-only fit for test-optional schools
export function computeGPAFit(studentGPA, gpaRequired) {
  if (studentGPA == null || gpaRequired == null) return 'gpa-unknown';
  const gap = gpaRequired - studentGPA;
  if (gap <= 0)    return 'gpa-match';
  if (gap <= 0.2)  return 'gpa-borderline';
  return 'gpa-below';
}

const FIT_LEVELS = ['safety', 'match', 'reach', 'far-reach'];

function downgradeFit(fit, levels) {
  const idx = FIT_LEVELS.indexOf(fit);
  if (idx === -1) return 'far-reach';
  return FIT_LEVELS[Math.min(idx + levels, FIT_LEVELS.length - 1)];
}

export function computeFitScore(studentSAT, schoolSATRange, majorTierAdjustment, options = {}) {
  const { studentGPA, gpaRequired, alwaysReach = false } = options;

  const adjustedLow  = schoolSATRange.low  + majorTierAdjustment;
  const adjustedHigh = schoolSATRange.high + majorTierAdjustment;

  // SAT-based fit
  let fit;
  if (studentSAT >= adjustedLow && studentSAT <= adjustedHigh) fit = 'match';
  else if (studentSAT > adjustedHigh)                           fit = 'safety';
  else if (studentSAT >= adjustedLow - 80)                      fit = 'reach';
  else                                                           fit = 'far-reach';

  // GPA downgrade — only if student provided their GPA
  if (studentGPA != null && gpaRequired != null) {
    const gap = gpaRequired - studentGPA;
    if (gap > 0.2)      fit = downgradeFit(fit, 2);
    else if (gap > 0)   fit = downgradeFit(fit, 1);
  }

  // alwaysReach cap: Berkeley/UCLA never show as match or safety
  if (alwaysReach && (fit === 'match' || fit === 'safety')) {
    fit = 'reach';
  }

  return fit;
}
