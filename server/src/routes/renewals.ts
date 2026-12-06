import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { GovernmentRenewal } from '../types';
import { addDays, isBefore, format } from 'date-fns';

const router = Router();
const PAGE_LIMIT_DEFAULT = 20;
const PAGE_LIMIT_MAX = 100;

/* GET /api/renewals */
router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { page = '1', limit = String(PAGE_LIMIT_DEFAULT), status, renewal_type, deal_id } = req.query;
    const pageNum = Math.max(parseInt(page as string, 10) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(limit as string, 10) || PAGE_LIMIT_DEFAULT, 1), PAGE_LIMIT_MAX);
    const from = (pageNum - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = supabaseAdmin
      .from<GovernmentRenewal>('government_renewals')
      .select('*, count: * { id }', { count: 'exact', head: true });
    if (status) query = query.eq('status', status);
    if (renewal_type) query = query.eq('renewal_type', renewal_type);
    if (deal_id) query = query.eq('deal_id', deal_id);
    query = query.order('due_date', { ascending: true }).range(from, to);

    const { data, error, count } = await query;
    if (error) throw error;

    const total = count ?? 0;
    res.json({
      data: data ?? [],
      pagination: { page: pageNum, limit: pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (err: unknown) {
    console.error('GET /api/renewals error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في جلب التجديدات الحكومية' });
  }
});

/* GET /api/renewals/upcoming — التجديدات القادمة خلال 30 يوماً */
router.get('/upcoming', authenticate, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const horizon = addDays(today, 30);

    const { data, error } = await supabaseAdmin
      .from<GovernmentRenewal>('government_renewals')
      .select('*, deals!inner(*)')
      .eq('status', 'pending')
      .lte('due_date', format(horizon, 'yyyy-MM-dd'))
      .gte('due_date', format(today, 'yyyy-MM-dd'))
      .order('due_date', { ascending: true });

    if (error) throw error;
    res.json({ data: data ?? [] });
  } catch (err: unknown) {
    console.error('GET /api/renewals/upcoming error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في جلب التجديدات القادمة' });
  }
});

/* POST /api/renewals */
router.post('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body as Partial<GovernmentRenewal>;
    const { data, error } = await supabaseAdmin
      .from<GovernmentRenewal>('government_renewals')
      .insert({
        deal_id: body.deal_id || '',
        renewal_type: body.renewal_type || 'other',
        due_date: body.due_date || new Date().toISOString().split('T')[0],
        status: body.status || 'pending',
        amount: body.amount ?? 0,
        currency: body.currency || 'KWD',
        notes: body.notes || '',
        updated_by: req.user?.id,
      })
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ data });
  } catch (err: unknown) {
    console.error('POST /api/renewals error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في إنشاء التجديد الحكومي' });
  }
});

/* PUT /api/renewals/:id */
router.put('/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body as Partial<GovernmentRenewal>;
    const updatePayload: Partial<GovernmentRenewal> & { updated_by?: string } = { ...body, updated_by: req.user?.id };
    delete updatePayload.id; delete updatePayload.created_at;

    const { data, error } = await supabaseAdmin
      .from<GovernmentRenewal>('government_renewals')
      .update(updatePayload)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    if (!data) {
      res.status(404).json({ code: 'not_found', message: 'التجديد غير موجود' });
      return;
    }
    res.json({ data });
  } catch (err: unknown) {
    console.error('PUT /api/renewals/:id error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في تحديث التجديد' });
  }
});

/* DELETE /api/renewals/:id */
router.delete('/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { error } = await supabaseAdmin.from('government_renewals').delete().eq('id', req.params.id);
    if (error) throw error;
    res.status(204).send();
  } catch (err: unknown) {
    console.error('DELETE /api/renewals/:id error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في حذف التجديد' });
  }
});

export default router;
