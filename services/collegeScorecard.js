import { get, set } from '../cache/memoryCache.js';

const BASE_URL = 'https://api.data.gov/ed/collegescorecard/v1/schools';

const FIELDS = [
  'id',
  'school.name',
  'school.state',
  'school.city',
  'school.zip',
  'school.ownership',
  'latest.admissions.sat_scores.25th_percentile.math',
  'latest.admissions.sat_scores.75th_percentile.math',
  'latest.admissions.sat_scores.25th_percentile.critical_reading',
  'latest.admissions.sat_scores.75th_percentile.critical_reading',
  'latest.admissions.admission_rate.overall',
  'latest.admissions.admcon7',
  'latest.cost.tuition.in_state',
  'latest.cost.tuition.out_of_state',
  'latest.earnings.4_yrs_after_completion.median_earnings',
  'latest.student.size',
  'latest.programs.cip_4_digit',
  'school.school_url'
].join(',');

const ownershipMap = { public: 1, private: 2 };

// schoolType: 'public' | 'private'
export async function searchColleges({ state, limit = 20, schoolType = 'public', cipCode = null }) {
  const cacheKey = `search:${state}:${limit}:${schoolType}:${cipCode || 'any'}`;
  const cached = get(cacheKey);
  if (cached) return cached;

  const params = new URLSearchParams({
    api_key: process.env.COLLEGE_SCORECARD_API_KEY,
    fields: FIELDS,
    per_page: cipCode ? 100 : Math.min(limit * 2, 100)
  });


  const isCAPublic = schoolType === 'public' && state === 'CA';
  if (isCAPublic) {
    // CA public: no SAT filter, sort by admission rate; require bachelor's+ to exclude community colleges
    params.set('school.degrees_awarded.predominant__range', '3..');
    params.set('_sort', 'latest.admissions.admission_rate.overall:asc');
  } else {
    // All other cases (private, non-CA public, all): filter and sort by SAT
    params.set('latest.admissions.sat_scores.25th_percentile.math__range', '1..');
    params.set('_sort', 'latest.admissions.sat_scores.75th_percentile.math:desc');
  }

  if (state) params.set('school.state', state);
  if (ownershipMap[schoolType]) params.set('school.ownership', ownershipMap[schoolType]);

  const url = `${BASE_URL}?${params}`;
  console.log('[CollegeScorecard] Fetching:', url.replace(process.env.COLLEGE_SCORECARD_API_KEY, 'API_KEY'));

  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`College Scorecard API ${res.status}: ${text}`);
  }

  const json = await res.json();
  console.log(`[CollegeScorecard] returned ${json.results?.length ?? 0} / ${json.metadata?.total ?? '?'} total`);

  let rawResults = json.results;
  if (cipCode) {
    rawResults = rawResults.filter(raw =>
      (raw['latest.programs.cip_4_digit'] || []).some(p => p.code === cipCode)
    );
    console.log(`[CollegeScorecard] after CIP ${cipCode} filter: ${rawResults.length} schools`);
  }

  const schools = rawResults.map(mapSchool).slice(0, limit);
  console.log(`[CollegeScorecard] states: ${[...new Set(schools.map(s => s.state))].join(', ')}`);

  set(cacheKey, schools, 3600);
  return schools;
}

function mapSchool(raw) {
  const mathLow  = raw['latest.admissions.sat_scores.25th_percentile.math'];
  const mathHigh = raw['latest.admissions.sat_scores.75th_percentile.math'];
  const readLow  = raw['latest.admissions.sat_scores.25th_percentile.critical_reading'];
  const readHigh = raw['latest.admissions.sat_scores.75th_percentile.critical_reading'];

  const satRange = (mathLow && mathHigh && readLow && readHigh)
    ? { low: mathLow + readLow, high: mathHigh + readHigh }
    : null;

  return {
    id:                raw['id'],
    name:              raw['school.name'],
    state:             raw['school.state'],
    city:              raw['school.city'],
    zip:               raw['school.zip'],
    ownership:         raw['school.ownership'],
    satRange,
    admissionRate:     raw['latest.admissions.admission_rate.overall'],
    testPolicy:        raw['latest.admissions.admcon7'],
    tuitionInState:    raw['latest.cost.tuition.in_state'],
    tuitionOutOfState: raw['latest.cost.tuition.out_of_state'],
    medianEarnings:    raw['latest.earnings.4_yrs_after_completion.median_earnings'],
    studentSize:       raw['latest.student.size'],
    website:           raw['school.school_url'] ? `https://${raw['school.school_url']}` : null
  };
}
