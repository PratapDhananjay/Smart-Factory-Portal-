import express from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '5mb' }));

// Security headers suitable for AI Studio iframe preview
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Capability flags (never exposes actual secrets)
app.get('/api/config-status', (_req, res) => {
  res.json({
    ok: true,
    hasGoogleMapsKey: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_SERVER_KEY),
    hasFirebaseConfig: fs.existsSync(path.resolve(process.cwd(), 'firebase-applet-config.json')),
  });
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Server-side Geocoding proxy (avoids browser CORS trap)
const geocodeSchema = z.object({
  address: z.string().trim().min(3).max(240),
});

app.post('/api/geocode', async (req, res) => {
  const parsed = geocodeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid address (3-240 characters).' });
    return;
  }

  const serverKey = process.env.GOOGLE_MAPS_SERVER_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '';
  if (!serverKey) {
    res.status(503).json({
      error: 'Geocoding API key is not configured on the server. Enter latitude and longitude manually.',
    });
    return;
  }

  try {
    const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
    url.searchParams.set('address', parsed.data.address);
    url.searchParams.set('key', serverKey);

    const response = await fetch(url.toString(), { signal: AbortSignal.timeout(8000) });
    if (response.status === 429) {
      res.status(429).json({ error: 'RESOURCE_EXHAUSTED: Geocoding quota reached.' });
      return;
    }
    const payload = (await response.json()) as {
      status: string;
      results?: Array<{
        formatted_address: string;
        geometry: { location: { lat: number; lng: number } };
      }>;
      error_message?: string;
    };

    if (payload.status === 'OVER_QUERY_LIMIT') {
      res.status(429).json({ error: 'RESOURCE_EXHAUSTED: Geocoding quota reached.' });
      return;
    }

    if (payload.status !== 'OK' || !payload.results?.[0]) {
      res.status(404).json({
        error: payload.error_message || 'No matching coordinates found for that address.',
      });
      return;
    }

    const hit = payload.results[0];
    res.json({
      formattedAddress: hit.formatted_address,
      lat: hit.geometry.location.lat,
      lng: hit.geometry.location.lng,
    });
  } catch {
    res.status(502).json({ error: 'Unable to reach geocoding service. Please enter coordinates manually.' });
  }
});

// Server-side batch validation endpoint for CSV/XLSX imports
const importRowSchema = z.object({
  orderId: z.string().trim().min(1).max(64),
  product: z.string().trim().min(1).max(100),
  category: z.string().trim().min(1).max(80),
  plant: z.string().trim().min(1).max(100),
  productionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quantityProduced: z.number().finite().min(0).max(100000000),
  defects: z.number().finite().min(0).max(100000000),
  downtimeHours: z.number().finite().min(0).max(100000),
  productionCost: z.number().finite().min(0).max(1000000000),
  salesRevenue: z.number().finite().min(0).max(1000000000),
  efficiency: z.number().finite().min(0).max(100),
  supervisor: z.string().trim().min(1).max(100),
});

app.post('/api/validate-import', (req, res) => {
  const rows = Array.isArray(req.body?.rows) ? req.body.rows.slice(0, 2000) : null;
  if (!rows) {
    res.status(400).json({ error: 'Expected a rows array.' });
    return;
  }

  let validCount = 0;
  let invalidCount = 0;
  const errors: Array<{ index: number; message: string }> = [];

  rows.forEach((row: unknown, idx: number) => {
    const result = importRowSchema.safeParse(row);
    if (result.success) {
      validCount += 1;
    } else {
      invalidCount += 1;
      if (errors.length < 25) {
        errors.push({
          index: idx,
          message: result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
        });
      }
    }
  });

  res.json({ validCount, invalidCount, errors });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FactoryPulse server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
