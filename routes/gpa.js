import express from 'express';
import { sendGPAResultsEmail } from '../services/gmailService.js';

const router = express.Router();

router.post('/email', async (req, res) => {
  const { email, unweightedGPA, weightedGPA, ucGPA, honorsUsed, courseCounts } = req.body;

  if (!email) return res.status(400).json({ error: 'email is required' });
  if (unweightedGPA == null && weightedGPA == null) {
    return res.status(400).json({ error: 'No GPA data to send' });
  }

  try {
    await sendGPAResultsEmail(email, { unweightedGPA, weightedGPA, ucGPA, honorsUsed, courseCounts });
    res.json({ success: true });
  } catch (err) {
    console.error('GPA email error:', err);
    res.status(500).json({ error: 'Failed to send email', detail: err.message });
  }
});

export default router;
