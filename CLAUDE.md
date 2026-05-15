# CLAUDE.md — College Search Backend API
> Project context for Claude Code. This file captures all architectural decisions, data sources, and business logic discussed during planning. Read this before making any changes to the codebase.

---

## Project Overview

A **Node.js + Express backend API** that helps high school students find colleges that match their SAT score and intended major. The service accounts for:
- School-wide SAT ranges (from College Scorecard API)
- Program-level SAT adjustments by major difficulty tier
- In-state vs out-of-state enrollment percentages
- Local/regional admissions preferences by state
- State guaranteed admission policies
- Post-graduation median salary by major
- Email notifications (Resend)

**Primary user:** High school students searching for best-fit colleges.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js |
| Framework | Express |
| Caching | In-memory Map cache (dev); Redis when deploying to production |
| Email | Resend (`resend.com`) |
| Primary Data | College Scorecard API (free, `api.data.gov`) |
| Supplemental Data | Manually curated JSON files (see `/data` folder) |

---

## Core Endpoint

```
GET /api/colleges/search?sat=1350&major=engineering&state=CA&zip=95014&limit=20&email=student@example.com
```

### Query Parameters
| Param | Type | Description |
|-------|------|-------------|
| `sat` | number | Student's SAT score (combined Math + Reading) |
| `major` | string | Intended major slug (see major taxonomy below) |
| `state` | string | Student's state of residence (2-letter code) |
| `zip` | string | Student's zip code (for local preference lookup) |
| `limit` | number | Max results to return (default: 20) |
| `email` | string | Student email to send results to |

---

## College Scorecard API

**Base URL:** `https://api.data.gov/ed/collegescorecard/v1/schools`
**API Key:** Register free at `api.data.gov/signup` (1,000 req/hr limit)

### Key Fields to Query

```
school.name
school.state
school.ownership                          // 1=Public, 2=Private Nonprofit, 3=Private For-Profit
school.city
school.zip
latest.admissions.admission_rate.overall
latest.admissions.sat_scores.25th_percentile.math
latest.admissions.sat_scores.75th_percentile.math
latest.admissions.sat_scores.25th_percentile.critical_reading
latest.admissions.sat_scores.75th_percentile.critical_reading
latest.admissions.sat_scores.average.overall
latest.admissions.sat_scores.midpoint.math
latest.admissions.act_scores.midpoint.cumulative
latest.admissions.admcon7                 // Test policy: 1=Required, 2=Recommended, 3=Neither, 5=Considered
latest.student.demographics.race_ethnicity.white
latest.student.size
latest.cost.tuition.in_state
latest.cost.tuition.out_of_state
latest.earnings.4_yrs_after_completion.median_earnings
```

### Example API Call

```javascript
const params = new URLSearchParams({
  api_key: process.env.COLLEGE_SCORECARD_API_KEY,
  'school.ownership': 1,                  // Public only
  'school.state': 'CA',
  fields: [
    'school.name',
    'school.state',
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
    'latest.student.size'
  ].join(','),
  per_page: 20
});

const res = await fetch(`https://api.data.gov/ed/collegescorecard/v1/schools?${params}`);
```

### Deriving SAT Range from API Response
```javascript
function getSATRange(school) {
  const mathLow = school['latest.admissions.sat_scores.25th_percentile.math'];
  const mathHigh = school['latest.admissions.sat_scores.75th_percentile.math'];
  const readLow = school['latest.admissions.sat_scores.25th_percentile.critical_reading'];
  const readHigh = school['latest.admissions.sat_scores.75th_percentile.critical_reading'];
  return {
    low: mathLow + readLow,     // e.g. 1210
    high: mathHigh + readHigh   // e.g. 1480
  };
}
```

---

## Major Difficulty Tier System

Because program-level SAT data is not available in any public API, apply an upward SAT adjustment to the school-wide range based on major competitiveness. Research shows ~100pt gap between engineering SAT average and school-wide average.

### Tier Definitions

```javascript
// /data/majorTiers.json
{
  "ultra": {
    "label": "Ultra-Competitive",
    "satAdjustment": 125,
    "majors": [
      "computer-science",
      "nursing",
      "cs-ai",
      "cs-machine-learning"
    ]
  },
  "high": {
    "label": "Highly Competitive",
    "satAdjustment": 85,
    "majors": [
      "electrical-engineering",
      "mechanical-engineering",
      "chemical-engineering",
      "civil-engineering",
      "biomedical-engineering",
      "business",
      "finance",
      "biology",
      "biochemistry"
    ]
  },
  "competitive": {
    "label": "Competitive",
    "satAdjustment": 35,
    "majors": [
      "economics",
      "architecture",
      "film",
      "cognitive-science",
      "cognitive-science-ai-track",
      "marketing",
      "accounting",
      "environmental-science"
    ]
  },
  "standard": {
    "label": "Standard",
    "satAdjustment": 0,
    "majors": [
      "liberal-arts",
      "education",
      "social-sciences",
      "history",
      "english",
      "communications",
      "political-science",
      "philosophy",
      "art",
      "music"
    ]
  }
}
```

### Special Case: Cognitive Science
Cognitive science placement varies by school. Default to `competitive` tier (+35 pts) unless the school has a known CS/AI-track CogSci program, in which case use `high` tier (+85 pts). Schools with AI-track CogSci: CMU, MIT, UCSD, UC Berkeley, Indiana University.

### Fit Score Logic
```javascript
function computeFitScore(studentSAT, schoolSATRange, majorTierAdjustment) {
  const adjustedLow = schoolSATRange.low + majorTierAdjustment;
  const adjustedHigh = schoolSATRange.high + majorTierAdjustment;
  const midpoint = (adjustedLow + adjustedHigh) / 2;

  if (studentSAT >= adjustedLow && studentSAT <= adjustedHigh) return 'match';
  if (studentSAT > adjustedHigh) return 'safety';
  if (studentSAT >= adjustedLow - 80) return 'reach';
  return 'far-reach';
}
```

---

## Most Competitive Undergraduate Majors (National)

For product context — these are ranked by difficulty to get admitted:

1. **Computer Science** — UC Berkeley and UW admit ~2% of CS applicants. Purdue CS SAT: 1400–1500 vs school-wide 1210–1420.
2. **Engineering** (EE, ME, ChemE) — Informal higher standards, high math SAT weight.
3. **Business/Finance** — UW-Madison explicitly caps enrollment; very popular.
4. **Nursing** — Often sub-20% admit rate even at schools with 50%+ overall rate.
5. **Biological Sciences / Pre-Med** — Rising competition, higher GPA/SAT metrics.

---

## Median Starting Salary by Major (NACE Class of 2024)

```javascript
// /data/majorSalaries.json
{
  "computer-science":          { "starting": 76251, "midCareer": 120000 },
  "electrical-engineering":    { "starting": 78731, "midCareer": 115000 },
  "mechanical-engineering":    { "starting": 78731, "midCareer": 110000 },
  "chemical-engineering":      { "starting": 78731, "midCareer": 115000 },
  "biomedical-engineering":    { "starting": 70000, "midCareer": 105000 },
  "nursing":                   { "starting": 68000, "midCareer":  85000 },
  "business":                  { "starting": 65276, "midCareer":  90000 },
  "finance":                   { "starting": 65276, "midCareer":  95000 },
  "math-sciences":             { "starting": 69709, "midCareer":  95000 },
  "social-sciences":           { "starting": 67316, "midCareer":  80000 },
  "communications":            { "starting": 60353, "midCareer":  70000 },
  "agriculture":               { "starting": 63122, "midCareer":  75000 },
  "liberal-arts":              { "starting": 55000, "midCareer":  65000 },
  "education":                 { "starting": 45000, "midCareer":  55000 },
  "cognitive-science":         { "starting": 65000, "midCareer":  90000 },
  "petroleum-engineering":     { "starting": 95000, "midCareer": 212000 }
}
```

Source: NACE (National Association of Colleges and Employers), Federal Reserve Bank of NY Labor Market Report 2025.

---

## In-State vs Out-of-State Enrollment

### National Baseline
- National average: 73% in-state at public universities (2022)
- New England schools: under 49% in-state
- Southwest schools: ~82% in-state

### Data Sources
- **College Scorecard API** — has in-state/out-of-state enrollment numbers per school
- **College Transitions Dataverse** — `collegetransitions.com/dataverse/enrollment-by-residency` — compiled from 2024-25 Common Data Set for 300+ schools (free)

### State-Level Legal Caps on Out-of-State Students
```javascript
// /data/stateOOSCaps.json
{
  "TX": { "maxOutOfState": 0.25, "note": "75% of offers must go to in-state by law" },
  "CO": { "maxOutOfState": 0.45, "note": "Public institutions capped at 45% OOS incoming class" },
  "CA": { "note": "No hard cap but CSU has local preference mandate; UC has informal caps" }
}
```

### API Field for Ownership (Public/Private)
`school.ownership === 1` → Public university → apply in-state preference logic

---

## State Geographic & Guaranteed Admission Policies

This is a major differentiator for the product. Surface these as badges in API responses.

### Type 1 — Statutory Guaranteed Admission
| State | Policy | Trigger |
|-------|---------|---------|
| **Texas** | Top 6% of HS class auto-admitted to any TX public university | Class rank |
| **Colorado** | Guaranteed admission statute | GPA + test scores |
| **Illinois** | Top 10% of graduating class + min ACT/SAT | Class rank + scores |

### Type 2 — Board of Regents / State Policy
| State | Policy |
|-------|---------|
| **California** | Top 9% statewide (Statewide Guarantee) OR top 9% of local HS class (ELC pathway) → guaranteed a UC spot somewhere |
| **Arizona** | Min 3.0 GPA or top 25th percentile of HS class → guaranteed admission at state universities |
| **Idaho** | Direct Admissions: min 3.0 GPA + qualifying SAT → auto-notified for all 8 public universities |
| **Kansas** | 1060 SAT + 2.25 GPA for most state schools; KU requires 1060 SAT + 3.25 GPA |
| **Mississippi** | State Board criteria for guaranteed admission to public universities |

### Type 3 — CSU Local/Regional Preference (California)
California's CSU system has the most formal local preference system in the country.

```javascript
// /data/csuLocalPreference.json — partial, expand from CSU PDF
{
  "SDSU": {
    "localArea": ["San Diego County south of SR-56", "Imperial County"],
    "note": "~10% of applicants are local, make up ~33% of admits"
  },
  "CSULB": {
    "localArea": "Defined by high school of graduation — specific HS list",
    "note": "Heavy local preference; same boundaries for freshmen and transfers"
  },
  "CSULA": {
    "localArea": "High schools in local area",
    "note": "Military veterans get local preference regardless of HS attended"
  }
}
```

**Source:** CSU PDF: `calstate.edu/apply/counselor-resources/Documents/CSULocalAdmission-ServiceAreas.pdf`
**TODO:** Parse PDF and map to zip codes using GIS tool — boundaries currently defined by highway intersections.

### Response Badge Logic
```javascript
function getAdmissionBadges(studentState, studentZip, school) {
  const badges = [];

  if (isGuaranteedAdmissionEligible(studentState, studentGPA, studentSAT)) {
    badges.push({ type: 'guaranteed', label: 'Guaranteed Admission Eligible' });
  }
  if (isCSULocalArea(studentZip, school.id)) {
    badges.push({ type: 'local', label: 'Local Preference Advantage' });
  }
  if (isInState(studentState, school.state)) {
    badges.push({ type: 'instate', label: 'In-State Priority' });
  }

  return badges;
}
```

---

## Notification Module

Student receives results via email.

### Email — Resend
```javascript
import { Resend } from 'resend';
const resend = new Resend(process.env.RESEND_API_KEY);

await resend.emails.send({
  from: 'results@yourdomain.com',
  to: studentEmail,
  subject: 'Your College Match Results',
  html: buildResultsHTML(results)
});
```
Free tier: 3,000 emails/month, 100/day. Get key at `resend.com`.

---

## Caching Strategy

Using a simple in-memory Map cache during development. Swap in Redis when deploying to production — the interface is identical.

```javascript
// /cache/memoryCache.js
const cache = new Map();

export function get(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiry) { cache.delete(key); return null; }
  return entry.value;
}

export function set(key, value, ttlSeconds = 86400) {
  cache.set(key, { value, expiry: Date.now() + ttlSeconds * 1000 });
}
```

### Usage in services
```javascript
import { get, set } from '../cache/memoryCache.js';

async function getCachedSchool(schoolId) {
  const cached = get(`school:${schoolId}`);
  if (cached) return cached;

  const data = await fetchFromCollegeScorecard(schoolId);
  set(`school:${schoolId}`, data, 86400); // 24hr TTL
  return data;
}
```

Cache keys:
- `school:{id}` — full school record from College Scorecard (TTL: 24hr)
- `search:{hash}` — search results for a given query hash (TTL: 1hr)

### Upgrading to Redis later (production)
```bash
brew install redis       # Mac
brew services start redis
```
Then replace `memoryCache.js` with `ioredis` — same `get`/`set` interface, no other code changes needed.

---

## Recommended Folder Structure

```
/
├── CLAUDE.md                  ← You are here
├── .env                       ← API keys (never commit)
├── index.js                   ← Express app entry point
├── routes/
│   └── colleges.js            ← GET /api/colleges/search
├── services/
│   ├── collegeScorecard.js    ← API client + field mapping
│   ├── majorService.js        ← Tier lookup + SAT adjustment
│   ├── fitScoreService.js     ← Match/Safety/Reach logic
│   ├── preferenceService.js   ← State/local preference badges
│   └── notifyService.js       ← Email via Resend
├── data/
│   ├── majorTiers.json        ← Major → tier mapping
│   ├── majorSalaries.json     ← Major → salary data
│   ├── stateOOSCaps.json      ← State out-of-state caps
│   ├── stateGuarantees.json   ← Guaranteed admission rules
│   └── csuLocalPreference.json← CSU zip/county → campus map
├── cache/
│   └── memoryCache.js         ← In-memory cache (swap for Redis in production)
└── utils/
    └── helpers.js
```

---

## Environment Variables

```bash
# .env
COLLEGE_SCORECARD_API_KEY=your_key_here   # api.data.gov/signup
RESEND_API_KEY=re_xxxxxxxxxxxx            # resend.com
# REDIS_URL=redis://localhost:6379        # Uncomment when deploying to production
```

---

## TODO / Backlog

- [ ] Parse CSU local preference PDF and map boundaries to zip codes (GIS tool)
- [ ] Scrape program-level SAT data from top 50 schools that publish it (Purdue, UT Austin, Georgia Tech, etc.)
- [ ] Add `track` parameter for Cognitive Science (`ai-computation` vs `social-science`)
- [ ] Integrate College Transitions Dataverse for in-state enrollment %
- [ ] Add test-optional flag (`admcon7`) to response so students aren't misled
- [ ] HTML email template with college cards, fit scores, and salary data
- [ ] Rate limiting middleware (express-rate-limit)
- [ ] Add GPA parameter to enable guaranteed admission eligibility check

---

*Generated from planning session on claude.ai — Anand Kidambi's College Search Tool Project*
