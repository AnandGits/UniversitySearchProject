import 'dotenv/config';
import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import collegesRouter from './routes/colleges.js';
import gpaRouter from './routes/gpa.js';

const app = express();
const PORT = process.env.PORT || 3000;
const __dirname = dirname(fileURLToPath(import.meta.url));

app.use(express.json());
app.use(express.static(join(__dirname, 'public')));
app.use('/api/colleges', collegesRouter);
app.use('/api/gpa', gpaRouter);

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
 // console.log(`Try: http://localhost:${PORT}/api/colleges/search?sat=1350&major=computer-science&state=CA&limit=5`);
});
