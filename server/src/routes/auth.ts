import { Router, Request, Response } from 'express';
import { supabase, supabaseAdmin } from '../lib/supabase';
import { AuthenticatedRequest, authenticate } from '../middleware/auth';

const router = Router();

/* POST /api/auth/login — تسجيل الدخول عبر Supabase (إرجاع sesión/توكن للعميل) */
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      res.status(400).json({ code: 'bad_request', message: 'البريد الإلكتروني وكلمة المرور مطلوبان' });
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      res.status(401).json({ code: 'invalid_credentials', message: 'بيانات الدخول غير صحيحة' });
      return;
    }

    res.json({
      data: {
        access_token: data.session?.access_token || '',
        refresh_token: data.session?.refresh_token || '',
        user: data.user,
      },
    });
  } catch (err: unknown) {
    console.error('POST /api/auth/login error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في تسجيل الدخول' });
  }
});

/* GET /api/auth/me — بيانات المستخدم الحالي */
router.get('/me', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({ code: 'unauthenticated', message: 'غير موثق' });
      return;
    }

    const { data: profile, error } = await supabaseAdmin
      .from('staff_profiles')
      .select('*')
      .eq('auth_user_id', req.user.id)
      .single();

    if (error) {
      // حتى لو لم يوجد ملف شخصي، نعيد بيانات المستخدم الأساسية
      res.json({ data: { id: req.user.id, email: req.user.email, profile: null } });
      return;
    }

    res.json({ data: { id: req.user.id, email: req.user.email, profile } });
  } catch (err: unknown) {
    console.error('GET /api/auth/me error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في جلب بيانات المستخدم' });
  }
});

/* POST /api/auth/logout — تسجيل الخروج (إبطال الجلسة من جانب العميل أيضاً) */
router.post('/logout', authenticate, async (_req: AuthenticatedRequest, res: Response) => {
  res.json({ data: { ok: true } });
});

export default router;
