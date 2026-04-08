import express, { type Request, type Response, type NextFunction } from 'express';
import swaggerUi from 'swagger-ui-express';
import { CourtseePuppeteer } from './courtsee-puppeteer.js';
import { openApiDocument } from './openapi-spec.js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env' });

const PORT = Number(process.env.PORT) || 3000;
const secret = process.env.PUPPETEER_SERVICE_SECRET ?? '';
const email = process.env.COURTSEE_EMAIL ?? '';
const password = process.env.COURTSEE_PASSWORD ?? '';

if (!secret) {
  console.error('PUPPETEER_SERVICE_SECRET is required');
  process.exit(1);
}
if (!email || !password) {
  console.error('COURTSEE_EMAIL and COURTSEE_PASSWORD are required');
  process.exit(1);
}

const courtsee = new CourtseePuppeteer(email, password);

function requireBearer(req: Request, res: Response, next: NextFunction) {
  const hdr = req.headers.authorization;
  if (!hdr?.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }
  const token = hdr.slice('Bearer '.length);
  if (token !== secret) {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }
  next();
}

const app = express();
app.use(express.json());

app.get('/openapi.json', (_req, res) => {
  res.json(openApiDocument);
});

app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(openApiDocument, {
    customSiteTitle: 'Courtsee Puppeteer — API',
    customCss: '.swagger-ui .topbar { display: none }',
  }),
);

app.post('/puppeteer/login', requireBearer, async (_req, res) => {
  const result = await courtsee.login();
  res.json(result);
});

app.post('/puppeteer/extract-courtsee-video', requireBearer, async (req, res) => {
  const url = req.body?.url;
  if (typeof url !== 'string' || !url.trim()) {
    res.status(400).json({ message: 'url is required' });
    return;
  }
  try {
    const m3u8 = await courtsee.extractCourtseeVideo(url.trim());
    res.json(m3u8);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ message });
  }
});

app.listen(PORT, () => {
  console.log(`Courtsee puppeteer service listening on port ${PORT}`);
  console.log(`Swagger UI: http://localhost:${PORT}/api-docs`);
});
