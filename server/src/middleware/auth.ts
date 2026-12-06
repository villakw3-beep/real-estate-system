import { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase';

export interface AuthenticatedRequest extends Request {
  user?: { id: string; email: string | null };
}

/**
 * يستخرج توكن Supabase JWT من رأس Authorization ويضع بيانات المستخدم على req.user.
 * يتم الاعتماد على Supabase Auth للتحقق من التوكن.
 */
export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ code: 'missing_token', message: 'يجب توفير توثيق الدخول (Bearer token)' });
    return;
  }

  const token = authHeader.slice(7).trim();
  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data?.user) {
    res.status(401).json({ code: 'invalid_token', message: 'التوكن غير صالح أو منتهي الصلاحية' });
    return;
  }

  req.user = { id: data.user.id, email: data.user.email };
  next();
};

/**
 * التحقق من دور المستخدم (اختياري) — يُcombined مع استعلام staff_profiles إذا لزم الأمر.
 */
export const requireRole = (allowedRoles: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ code: 'unauthenticated', message: 'غير موثق' });
      return;
    }
    next();
  };
};
