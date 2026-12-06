import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';

dotenv.config();

import authRoutes from './routes/auth';
import propertiesRoutes from './routes/properties';
import requestsRoutes from './routes/requests';
import matchingRoutes from './routes/matching';
import appointmentsRoutes from './routes/appointments';
import dealsRoutes from './routes/deals';
import renewalsRoutes from './routes/renewals';
import reportsRoutes from './routes/reports';

const app = express();
const PORT = process.env.PORT || 3000;

/* وسطاء عامة */
app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

/* فحص حالة الخدمة */
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'villa-real-estate-api', time: new Date().toISOString() });
});

/* مسارات API sotto /api */
app.use('/api/auth', authRoutes);
app.use('/api/properties', propertiesRoutes);
app.use('/api/requests', requestsRoutes);
app.use('/api/matching', matchingRoutes);
app.use('/api/appointments', appointmentsRoutes);
app.use('/api/deals', dealsRoutes);
app.use('/api/renewals', renewalsRoutes);
app.use('/api/reports', reportsRoutes);

/* معالج أخطاء عام */
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ code: 'server_error', message: 'حدث خطأ داخلي في الخادم' });
});

/* مسار غير موجود */
app.use((_req: Request, res: Response) => {
  res.status(404).json({ code: 'not_found', message: 'المسار غير موجود' });
});

/* تشغيل محلياً فقط إذا لم يكن تحت فيرسيل (serverless) */
if (process.env.VERCEL !== '1') {
  app.listen(PORT, () => {
    console.log(`[Villa API] running on http://localhost:${PORT}`);
  });
}

export default app;
