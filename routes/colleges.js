import express from 'express';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { searchColleges } from '../services/collegeScorecard.js';
import { getMajorTier } from '../services/majorService.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const majorToCIP = JSON.parse(readFileSync(join(__dirname, '../data/majorToCIP.json'), 'utf8'));
import { computeFitScore, computeGPAFit } from '../services/fitScoreService.js';
import { getAdmissionBadges } from '../services/preferenceService.js';
import { sendResultsEmail } from '../services/notifyService.js';
import { getSchoolGPAInfo, requiresAPCalc } from '../services/gpaService.js';
import { fitRank } from '../utils/helpers.js';

const router = express.Router();

router.get('/search', async (req, res) => {
  const { sat, major, state, zip, limit = '20', email, gpa, apCalc, schoolType = 'all' } = req.query;

  if (!major) return res.status(400).json({ error: 'major is required' });
  if (!state) return res.status(400).json({ error: 'state is required' });

  const isPublic      = schoolType === 'public' && state === 'CA';
  const studentGPA    = gpa    ? parseFloat(gpa)     : null;
  const studentAPCalc = apCalc ? parseInt(apCalc, 10) : null;
  const apCalcNeeded  = requiresAPCalc(major);

  // SAT only required for private / all paths
  let satScore = null;
  if (!isPublic) {
    if (!sat) return res.status(400).json({ error: 'sat is required for private or all-school searches' });
    satScore = parseInt(sat, 10);
    if (isNaN(satScore) || satScore < 400 || satScore > 1600) {
      return res.status(400).json({ error: 'sat must be between 400 and 1600' });
    }
  }

  try {
    const cipCode  = majorToCIP[major] ?? null;
    const schools  = await searchColleges({ state, limit: parseInt(limit, 10), schoolType, cipCode });
    const tierInfo = getMajorTier(major);

    const results = schools
      .filter(school => isPublic || school.satRange !== null)
      .map(school => {
        const gpaInfo = getSchoolGPAInfo(school.id, tierInfo.label);
        const badges  = getAdmissionBadges(state, zip, school);

        let fit;
        if (isPublic) {
          fit = computeGPAFit(studentGPA, gpaInfo?.requiredGPA ?? null);
          if (gpaInfo?.alwaysReach) badges.push({ type: 'gamble', label: 'Always a Reach' });
        } else {
          fit = computeFitScore(satScore, school.satRange, tierInfo.satAdjustment, {
            studentGPA,
            gpaRequired: gpaInfo?.requiredGPA ?? null,
            alwaysReach: gpaInfo?.alwaysReach ?? false
          });
          if (gpaInfo?.alwaysReach) badges.push({ type: 'gamble', label: 'Always a Reach' });
        }

        if (apCalcNeeded && studentAPCalc != null && studentAPCalc < 4) {
          badges.push({ type: 'warning', label: 'AP Calc 4+ Recommended' });
        }

        return {
          ...school,
          fit,
          badges,
          majorTier:   tierInfo.label,
          gpaRequired: gpaInfo?.requiredGPA ?? null,
          alwaysReach: gpaInfo?.alwaysReach ?? false
        };
      })
      .sort((a, b) => {
        if (isPublic) {
          const order = { 'gpa-match': 0, 'gpa-borderline': 1, 'gpa-below': 2, 'gpa-unknown': 3 };
          return (order[a.fit] ?? 3) - (order[b.fit] ?? 3);
        }
        return fitRank(a.fit) - fitRank(b.fit);
      });

    if (email) {
      await sendResultsEmail(email, results, { sat: satScore, major, state });
    }

    res.json({
      count:        results.length,
      majorTier:    tierInfo.label,
      satAdjustment: tierInfo.satAdjustment,
      apCalcNeeded,
      isPublic,
      results
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch college data', detail: err.message });
  }
});

export default router;
