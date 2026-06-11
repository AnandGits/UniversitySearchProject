import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_ADDRESS,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

export async function sendCollegeResultsEmail(to, results, query) {
  await transporter.sendMail({
    from: `"College Match Finder" <${process.env.GMAIL_ADDRESS}>`,
    to,
    subject: `Your College Match Results — SAT ${query.sat}, ${query.major}`,
    html: buildCollegeResultsHTML(results, query),
  });
}

export async function sendGPAResultsEmail(to, gpaData) {
  await transporter.sendMail({
    from: `"College Match Finder" <${process.env.GMAIL_ADDRESS}>`,
    to,
    subject: 'Your GPA Calculation Results',
    html: buildGPAResultsHTML(gpaData),
  });
}

function buildCollegeResultsHTML(results, query) {
  const fitColors = { match: '#22c55e', safety: '#3b82f6', reach: '#f59e0b', 'far-reach': '#ef4444' };

  const rows = results.slice(0, 15).map(r => `
    <tr>
      <td style="padding:10px 8px;border-bottom:1px solid #eee">${r.website
        ? `<a href="${r.website}" target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:none">${r.name}</a>`
        : r.name}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #eee">${r.state}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #eee">
        <span style="background:${fitColors[r.fit] || '#9ca3af'};color:#fff;padding:2px 8px;border-radius:4px;font-size:12px;text-transform:capitalize">${r.fit}</span>
      </td>
      <td style="padding:10px 8px;border-bottom:1px solid #eee">${r.satRange ? `${r.satRange.low}–${r.satRange.high}` : 'N/A'}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #eee">${r.admissionRate != null ? `${(r.admissionRate * 100).toFixed(1)}%` : 'N/A'}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #eee">${r.tuitionInState != null ? `$${r.tuitionInState.toLocaleString()}` : 'N/A'}</td>
    </tr>
  `).join('');

  return `
    <div style="font-family:sans-serif;max-width:700px;margin:0 auto">
      <h2 style="color:#1e293b">Your College Match Results</h2>
      <p style="color:#64748b">SAT: <strong>${query.sat}</strong> &nbsp;|&nbsp; Major: <strong>${query.major}</strong> &nbsp;|&nbsp; State: <strong>${query.state || 'Any'}</strong></p>
      <table style="border-collapse:collapse;width:100%">
        <thead>
          <tr style="background:#f8fafc">
            <th style="padding:10px 8px;text-align:left;color:#475569">School</th>
            <th style="padding:10px 8px;text-align:left;color:#475569">State</th>
            <th style="padding:10px 8px;text-align:left;color:#475569">Fit</th>
            <th style="padding:10px 8px;text-align:left;color:#475569">SAT Range</th>
            <th style="padding:10px 8px;text-align:left;color:#475569">Admit Rate</th>
            <th style="padding:10px 8px;text-align:left;color:#475569">In-State Tuition</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function buildGPAResultsHTML({ unweightedGPA, weightedGPA, ucGPA, honorsUsed, courseCounts }) {
  const fmt = (v) => v != null ? v.toFixed(2) : '—';
  const honorsTotal  = honorsUsed?.total  ?? 0;
  const honorsTenth  = honorsUsed?.tenth  ?? 0;
  const honorsElev   = honorsUsed?.eleventh ?? 0;
  const capColor     = honorsTotal >= 8 ? '#dc2626' : honorsTotal >= 6 ? '#d97706' : '#15803d';

  return `
    <div style="font-family:sans-serif;max-width:560px;margin:0 auto">
      <h2 style="color:#1e293b;margin-bottom:0.25rem">Your GPA Results</h2>
      <p style="color:#64748b;font-size:0.9rem;margin-bottom:1.5rem">Based on ${courseCounts?.total ?? 0} eligible courses (${courseCounts?.ucEligible ?? 0} UC-eligible)</p>

      <table style="border-collapse:collapse;width:100%;margin-bottom:1.5rem">
        <thead>
          <tr style="background:#f8fafc">
            <th style="padding:10px 12px;text-align:left;color:#475569;font-size:0.85rem">GPA Type</th>
            <th style="padding:10px 12px;text-align:center;color:#475569;font-size:0.85rem">Value</th>
            <th style="padding:10px 12px;text-align:left;color:#475569;font-size:0.85rem">Used For</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:10px 12px;border-bottom:1px solid #eee;font-weight:600">Unweighted GPA</td>
            <td style="padding:10px 12px;border-bottom:1px solid #eee;text-align:center;font-size:1.1rem;font-weight:700;color:#1e3a8a">${fmt(unweightedGPA)}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #eee;color:#6b7280;font-size:0.85rem">Common App, scholarships</td>
          </tr>
          <tr>
            <td style="padding:10px 12px;border-bottom:1px solid #eee;font-weight:600">Weighted GPA</td>
            <td style="padding:10px 12px;border-bottom:1px solid #eee;text-align:center;font-size:1.1rem;font-weight:700;color:#1e3a8a">${fmt(weightedGPA)}</td>
            <td style="padding:10px 12px;border-bottom:1px solid #eee;color:#6b7280;font-size:0.85rem">Most universities (primary matching signal)</td>
          </tr>
          <tr>
            <td style="padding:10px 12px;font-weight:600">UC GPA <span style="font-size:0.75rem;color:#7e22ce;font-weight:400">(Capped)</span></td>
            <td style="padding:10px 12px;text-align:center;font-size:1.1rem;font-weight:700;color:#1e3a8a">${fmt(ucGPA)}</td>
            <td style="padding:10px 12px;color:#6b7280;font-size:0.85rem">UC campuses only (3.0 CA resident / 3.4 non-resident minimum)</td>
          </tr>
        </tbody>
      </table>

      <div style="background:#f8fafc;border-radius:8px;padding:12px 16px;font-size:0.85rem;color:#374151">
        <strong>Honors points used:</strong>
        <span style="color:${capColor};font-weight:700;margin-left:6px">${honorsTotal} / 8</span>
        <span style="color:#9ca3af;margin-left:8px">(10th grade: ${honorsTenth}/4 &nbsp;|&nbsp; 11th grade: ${honorsElev})</span>
      </div>

      <p style="margin-top:1.25rem;font-size:0.8rem;color:#9ca3af">
        UC GPA includes 10th + 11th grade A-G courses only. 9th grade and non-A-G courses are excluded from UC GPA.
        Honors cap is 8 total bonus points (max 4 from 10th grade).
      </p>
    </div>
  `;
}
