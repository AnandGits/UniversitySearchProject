import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const gpaTiers = JSON.parse(
  readFileSync(join(__dirname, '../data/schoolGPATiers.json'), 'utf8')
);

// Majors where AP Calculus 4+ is a meaningful prerequisite signal
const AP_CALC_MAJORS = new Set([
  'computer-science', 'cs-ai', 'cs-machine-learning',
  'electrical-engineering', 'mechanical-engineering',
  'chemical-engineering', 'civil-engineering', 'biomedical-engineering'
]);

export function getSchoolGPAInfo(schoolId, majorTier) {
  const entry = gpaTiers[String(schoolId)];
  if (!entry) return null;

  const isImpacted = majorTier === 'Ultra-Competitive' || majorTier === 'Highly Competitive';
  const requiredGPA = isImpacted ? entry.impactedGPA : entry.generalGPA;

  return {
    requiredGPA,
    alwaysReach: entry.alwaysReach ?? false,
    schoolNote: entry.note ?? null
  };
}

export function requiresAPCalc(majorSlug) {
  return AP_CALC_MAJORS.has(majorSlug);
}

export function getGPAFitDowngrade(studentGPA, requiredGPA) {
  if (studentGPA == null || requiredGPA == null) return 0;
  const gap = requiredGPA - studentGPA;
  if (gap <= 0)   return 0; // meets requirement
  if (gap <= 0.2) return 1; // borderline — downgrade 1 level
  return 2;                  // clearly below — downgrade 2 levels
}
