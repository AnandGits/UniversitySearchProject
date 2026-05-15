import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const stateGuarantees = JSON.parse(readFileSync(join(__dirname, '../data/stateGuarantees.json'), 'utf8'));
const csuLocalPreference = JSON.parse(readFileSync(join(__dirname, '../data/csuLocalPreference.json'), 'utf8'));

export function getAdmissionBadges(studentState, studentZip, school) {
  const badges = [];

  if (studentState && school.state === studentState && school.ownership === 1) {
    badges.push({ type: 'instate', label: 'In-State Priority' });
  }

  if (studentState && stateGuarantees[studentState] && school.state === studentState && school.ownership === 1) {
    const g = stateGuarantees[studentState];
    badges.push({ type: 'guaranteed', label: g.label, trigger: g.trigger });
  }

  if (studentZip && school.state === 'CA' && school.ownership === 1) {
    for (const [, info] of Object.entries(csuLocalPreference)) {
      if (school.name.includes(info.campus) && info.localZips.includes(studentZip)) {
        badges.push({ type: 'local', label: 'Local Preference Advantage' });
        break;
      }
    }
  }

  return badges;
}
