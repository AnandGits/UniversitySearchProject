# GPA Calculator — Build Playbook
## For: profoundfoundamentals.com College Admissions Platform

---

## 1. Overview

This tool lets a high school student enter every course they took each semester (9th–11th grade), mark each as Standard or Honors/AP, enter the grade received, and get back three GPA values:

| GPA Type | Description |
|---|---|
| **Unweighted GPA** | All academic courses, A=4 scale, no bonus for honors/AP |
| **Weighted GPA** | Honors/AP courses get +1 bonus point (A=5, B=4, C=3), uncapped |
| **UC GPA (Capped)** | UC rules: 10th+11th grade A-G courses only, honors cap = 8 pts total (max 4 in 10th grade) |

---

## 2. Business Rules

### 2A. Which grades count

| Rule | Detail |
|---|---|
| **9th grade** | Counts toward Unweighted & Weighted GPA. Does **NOT** count toward UC GPA. |
| **10th grade** | Counts for all three GPAs |
| **11th grade** | Counts for all three GPAs |
| **12th grade** | Does **NOT** count for any recalculated GPA (not entered in this tool) |
| **D / F grades** | Excluded from all three GPA calculations (universities ignore them for fit matching) |
| **Pass/Fail (CR/P)** | Excluded from all GPA calculations |
| **PE** | Excluded from all three GPAs |
| **Health** | Excluded from all three GPAs |
| **ROTC / Remedial** | Excluded from all three GPAs |
| **Plus/Minus** | Ignored — A+, A, A- are all treated as A |

### 2B. Grade point values

| Grade | Standard Course | Honors / AP / IB Course |
|---|---|---|
| A | 4 | 5 |
| B | 3 | 4 |
| C | 2 | 3 |
| D | excluded | excluded |
| F | excluded | excluded |

### 2C. Honors course types (for UC GPA)
For **California residents**, these earn the +1 UC honors bonus:
- AP (Advanced Placement) courses
- IB Higher Level (HL) courses
- IB designated Standard Level (SL) courses
- UC-transferable college courses
- UC-certified honors courses on the school's A-G list

For **out-of-state students**: AP and IB courses only (no school-designated honors).

### 2D. UC GPA caps
- Max **4 honors bonus points** in 10th grade (both semesters combined)
- Max **8 honors bonus points** total across 10th + 11th grade
- 9th grade honors courses earn no UC bonus points
- Grades of D or F in an honors course earn no bonus point

### 2E. A-G subject categories (UC-eligible courses)
Only courses in these categories count toward UC GPA:

| Category | Subject |
|---|---|
| A | History / Social Science |
| B | English |
| C | Mathematics |
| D | Laboratory Science |
| E | Language Other Than English |
| F | Visual & Performing Arts |
| G | College-Prep Electives |

PE, Health, and non-academic electives are **not** A-G courses.

---

## 3. Calculation Formulas

```
Unweighted GPA = SUM(base_points for all eligible courses, grades 9-11) 
                 / COUNT(eligible courses, grades 9-11)

Weighted GPA   = SUM(base_points + honors_bonus for all eligible courses, grades 9-11)
                 / COUNT(eligible courses, grades 9-11)

UC GPA (Capped) = SUM(base_points for A-G courses, grades 10-11)
                  + MIN(honors_bonus_10th_grade, 4) 
                  + honors_bonus_11th_grade
                  [total honors bonus capped at 8]
                 / COUNT(A-G courses, grades 10-11)
```

---

## 4. UI Structure

```
┌─────────────────────────────────────────────────┐
│  HEADER: "GPA Calculator"                        │
│  Subtitle: "Enter your courses by grade & term" │
└─────────────────────────────────────────────────┘

┌─── Grade Level Tabs ────────────────────────────┐
│  [ 9th Grade ]  [ 10th Grade ]  [ 11th Grade ]  │
└─────────────────────────────────────────────────┘

┌─── Per Grade: Two Semester Panels ──────────────┐
│  FALL SEMESTER          SPRING SEMESTER          │
│  ┌──────────────────┐  ┌──────────────────────┐ │
│  │ Course Name      │  │ Course Name          │ │
│  │ Subject Category │  │ Subject Category     │ │
│  │ Type: Std | Hon  │  │ Type: Std | Hon      │ │
│  │ Grade: A B C     │  │ Grade: A B C         │ │
│  │ [+ Add Course]   │  │ [+ Add Course]       │ │
│  └──────────────────┘  └──────────────────────┘ │
└─────────────────────────────────────────────────┘

┌─── Results Panel (live, updates on change) ─────┐
│  Unweighted GPA:  [ 3.75 ]                       │
│  Weighted GPA:    [ 4.20 ]                       │
│  UC GPA (Capped): [ 4.10 ]                       │
│                                                  │
│  Honors points used: 6 / 8 (10th: 2/4, 11th: 4) │
└─────────────────────────────────────────────────┘
```

---

## 5. Course Subject Categories (dropdown options)

```javascript
const SUBJECT_CATEGORIES = [
  { value: 'english',     label: 'English (B)',               ag: true  },
  { value: 'math',        label: 'Mathematics (C)',            ag: true  },
  { value: 'science',     label: 'Laboratory Science (D)',     ag: true  },
  { value: 'history',     label: 'History / Social Science (A)', ag: true },
  { value: 'language',    label: 'Language Other Than English (E)', ag: true },
  { value: 'arts',        label: 'Visual & Performing Arts (F)', ag: true },
  { value: 'elective',    label: 'College-Prep Elective (G)', ag: true  },
  { value: 'pe',          label: 'Physical Education',         ag: false },
  { value: 'health',      label: 'Health',                     ag: false },
  { value: 'other',       label: 'Other (non-academic)',       ag: false },
];
```

---

## 6. Core Calculation Logic (JavaScript)

```javascript
// Grade point lookup
const BASE_POINTS = { A: 4, B: 3, C: 2 };       // D and F return null (excluded)
const HONORS_BONUS = 1;                            // +1 for honors/AP/IB

function getBasePoints(grade) {
  return BASE_POINTS[grade] ?? null;              // null = excluded
}

function calculateGPAs(courses) {
  // courses: Array of {
  //   grade: string ('A'|'B'|'C'|'D'|'F'),
  //   gradeLevel: string ('9'|'10'|'11'),
  //   semester: string ('fall'|'spring'),
  //   isHonors: boolean,
  //   isAG: boolean,       // derived from subject category
  //   isExcluded: boolean, // PE, Health, ROTC
  // }

  // ── Unweighted & Weighted (grades 9–11, excluding PE/Health/D/F) ──
  let uwPoints = 0, wPoints = 0, uwCount = 0;

  for (const c of courses) {
    if (c.isExcluded) continue;
    const base = getBasePoints(c.grade);
    if (base === null) continue;                  // D or F

    uwPoints += base;
    wPoints  += base + (c.isHonors ? HONORS_BONUS : 0);
    uwCount++;
  }

  const unweightedGPA = uwCount > 0 ? uwPoints / uwCount : null;
  const weightedGPA   = uwCount > 0 ? wPoints  / uwCount : null;

  // ── UC GPA (10th + 11th grade, A-G courses only, cap 8 honors pts) ──
  let ucPoints = 0, ucCount = 0;
  let honorsUsed_10 = 0, honorsUsed_11 = 0;

  // Sort: process 10th grade first to apply the 4-pt 10th-grade sub-cap
  const ucCourses = courses
    .filter(c => !c.isExcluded && c.isAG && (c.gradeLevel === '10' || c.gradeLevel === '11'))
    .filter(c => getBasePoints(c.grade) !== null);

  for (const c of ucCourses) {
    const base = getBasePoints(c.grade);
    ucPoints += base;
    ucCount++;

    if (c.isHonors) {
      if (c.gradeLevel === '10') {
        const totalSoFar = honorsUsed_10 + honorsUsed_11;
        if (honorsUsed_10 < 4 && totalSoFar < 8) {
          ucPoints += HONORS_BONUS;
          honorsUsed_10++;
        }
      } else { // 11th
        const totalSoFar = honorsUsed_10 + honorsUsed_11;
        if (totalSoFar < 8) {
          ucPoints += HONORS_BONUS;
          honorsUsed_11++;
        }
      }
    }
  }

  const ucGPA = ucCount > 0 ? ucPoints / ucCount : null;

  return {
    unweightedGPA: unweightedGPA ? parseFloat(unweightedGPA.toFixed(2)) : null,
    weightedGPA:   weightedGPA   ? parseFloat(weightedGPA.toFixed(2))   : null,
    ucGPA:         ucGPA         ? parseFloat(ucGPA.toFixed(2))          : null,
    honorsUsed: { tenth: honorsUsed_10, eleventh: honorsUsed_11, total: honorsUsed_10 + honorsUsed_11 },
    courseCounts: { total: uwCount, ucEligible: ucCount },
  };
}
```

> **Note on D/F policy in the UI:** Although D/F grades are excluded from the recalculated GPAs, you should still let the user enter them — just label them "(not counted)" so students understand why their GPA may differ from the school transcript.

---

## 7. File Structure (React Component)

```
src/
  components/
    GPACalculator/
      index.jsx               ← Main entry, state management
      GradeTab.jsx            ← Per-grade-level panel (Fall + Spring semesters)
      CourseRow.jsx           ← Single course input row
      ResultsPanel.jsx        ← Live GPA display with breakdown
      gpaLogic.js             ← Pure calculation functions (unit-testable)
      constants.js            ← SUBJECT_CATEGORIES, GRADE_LEVELS, etc.
      GPACalculator.css       ← Scoped styles
```

---

## 8. State Shape

```javascript
// Top-level state in index.jsx
const initialState = {
  courses: [],   // Array of course objects (see below)
  activeTab: '9' // '9' | '10' | '11'
};

// Single course object
{
  id: 'uuid',             // crypto.randomUUID()
  name: '',               // free text e.g. "AP Chemistry"
  subjectCategory: '',    // key from SUBJECT_CATEGORIES
  gradeLevel: '10',       // '9' | '10' | '11'
  semester: 'fall',       // 'fall' | 'spring'
  isHonors: false,        // true if AP / IB / Honors
  grade: 'A',             // 'A' | 'B' | 'C' | 'D' | 'F'
}
```

Derive `isAG` and `isExcluded` at calculation time from `subjectCategory` using the constants map — don't store them in state.

---

## 9. UX Details

- **Live calculation** — results update on every keystroke/change, no "Calculate" button needed.
- **Add/Remove courses** — each semester panel has an "+ Add Course" button and a trash icon per row.
- **Grade selector** — use A / B / C / D / F buttons (not a dropdown) for speed on mobile.
- **Honors toggle** — a simple pill toggle "Standard | Honors/AP" per course row.
- **Subject category** — a dropdown; PE and Health automatically show "(not counted in GPA)" label.
- **D/F visual treatment** — gray out the row and show a small badge "excluded from GPA".
- **UC GPA tooltip** — show an info icon explaining "9th grade and non-A-G courses are excluded from UC GPA".
- **Honors cap indicator** — show `Honors points used: X / 8` in the results panel; turn amber when approaching cap, red when at cap.

---

## 10. Validation & Edge Cases

| Scenario | Behavior |
|---|---|
| No courses entered yet | Show "—" for all GPA values |
| All courses are D/F | Show "—" and a note "No eligible grades to calculate" |
| Honors cap hit in 10th grade | Remaining 10th-grade honors courses still count base points; bonus is simply not added |
| Student is out-of-state | Add a toggle: "California resident?" — if No, only AP/IB earns UC honors bonus (no school-designated honors) |
| Duplicate course name | Allow it — some students take two semesters of the same course |
| Course name left blank | Still calculate; name is optional display only |

---

## 11. Integration Notes (for profoundfoundamentals.com)

- The `calculateGPAs()` function in `gpaLogic.js` is **pure** — no React dependency. You can call it directly from your Node.js/Express backend API when you need GPA values for the college matching algorithm.
- When sending to the backend for matching, pass `{ unweightedGPA, weightedGPA, ucGPA }` alongside SAT scores and intended major.
- For UC matching specifically, use `ucGPA` for UC campus eligibility thresholds (3.0 CA resident, 3.4 non-resident).
- For all other universities, use `weightedGPA` as the primary matching signal.

---

## 12. Quick Reference: What Gets Excluded

| Course Type | Unweighted | Weighted | UC GPA |
|---|---|---|---|
| PE | ❌ excluded | ❌ excluded | ❌ excluded |
| Health | ❌ excluded | ❌ excluded | ❌ excluded |
| D / F grades | ❌ excluded | ❌ excluded | ❌ excluded |
| 9th grade A-G courses | ✅ included | ✅ included | ❌ excluded |
| Honors in 9th grade | bonus ✅ | bonus ✅ | no UC bonus |
| Honors > 8 pts (UC cap) | ✅ base pts | ✅ base + bonus | ✅ base pts only |

---

*Playbook version 1.0 — profoundfoundamentals.com GPA Calculator*