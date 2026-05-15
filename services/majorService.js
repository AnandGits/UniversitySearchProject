import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const majorTiers = JSON.parse(readFileSync(join(__dirname, '../data/majorTiers.json'), 'utf8'));

const majorLookup = {};
for (const [, tier] of Object.entries(majorTiers)) {
  for (const major of tier.majors) {
    majorLookup[major] = { label: tier.label, satAdjustment: tier.satAdjustment };
  }
}

const COGSCI_AI_SCHOOLS = new Set(['carnegie mellon', 'mit', 'ucsd', 'uc san diego', 'uc berkeley', 'indiana']);

export function getMajorTier(major, schoolName = '') {
  if (major === 'cognitive-science') {
    const lower = schoolName.toLowerCase();
    const isAITrack = [...COGSCI_AI_SCHOOLS].some(s => lower.includes(s));
    if (isAITrack) return { label: majorTiers.high.label, satAdjustment: majorTiers.high.satAdjustment };
  }
  return majorLookup[major] ?? { label: majorTiers.standard.label, satAdjustment: 0 };
}
