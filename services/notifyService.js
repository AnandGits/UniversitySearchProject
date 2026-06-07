import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendResultsEmail(to, results, query) {
  await resend.emails.send({
    from: 'onboarding@resend.dev',
    to,
    subject: `Your College Match Results — SAT ${query.sat}, ${query.major}`,
    html: buildResultsHTML(results, query)
  });
}

function buildResultsHTML(results, query) {
  const fitColors = { match: '#22c55e', safety: '#3b82f6', reach: '#f59e0b', 'far-reach': '#ef4444' };

  const rows = results.slice(0, 15).map(r => `
    <tr>
      <td style="padding:10px 8px;border-bottom:1px solid #eee">${r.website ? `<a href="${r.website}" target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:none">${r.name}</a>` : r.name}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #eee">${r.state}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #eee">
        <span style="background:${fitColors[r.fit]};color:#fff;padding:2px 8px;border-radius:4px;font-size:12px;text-transform:capitalize">${r.fit}</span>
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
