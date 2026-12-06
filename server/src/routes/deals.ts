import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { Deal } from '../types';

const router = Router();
const PAGE_LIMIT_DEFAULT = 20;
const PAGE_LIMIT_MAX = 100;

/* GET /api/deals */
router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { page = '1', limit = String(PAGE_LIMIT_DEFAULT), status, type: typeQuery, staff_id } = req.query;
    const pageNum = Math.max(parseInt(page as string, 10) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(limit as string, 10) || PAGE_LIMIT_DEFAULT, 1), PAGE_LIMIT_MAX);
    const from = (pageNum - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = supabaseAdmin.from<Deal>('deals').select('*, count: * { id }', { count: 'exact', head: true });
    if (status) query = query.eq('status', status);
    if (typeQuery) query = query.eq('type', typeQuery);
    if (staff_id) query = query.eq('staff_id', staff_id);
    query = query.order('created_at', { ascending: false }).range(from, to);

    const { data, error, count } = await query;
    if (error) throw error;

    const total = count ?? 0;
    res.json({
      data: data ?? [],
      pagination: { page: pageNum, limit: pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (err: unknown) {
    console.error('GET /api/deals error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في جلب الصفقات' });
  }
});

/* GET /api/deals/stats — إحصائيات سريعة للصفقات */
router.get('/stats', authenticate, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const [{ data: all, error }] = await Promise.all([
      supabaseAdmin.from<Deal>('deals').select('status,type,price,commission'),
    ]);
    if (error) throw error;

    const rows = all ?? [];
    const stats = {
      total: rows.length,
      by_status: rows.reduce((acc, r) => { acc[r.status] = (acc[r.status] || 0) + 1; return acc; }, {} as Record<string, number>),
      by_type: rows.reduce((acc, r) => { acc[r.type] = (acc[r.type] || 0) + 1; return acc; }, {} as Record<string, number>),
      total_price: rows.reduce((sum, r) => sum + Number(r.price || 0), 0),
      total_commission: rows.reduce((sum, r) => sum + Number(r.commission || 0), 0),
    };
    res.json({ data: stats });
  } catch (err: unknown) {
    console.error('GET /api/deals/stats error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في جلب إحصائيات الصفقات' });
  }
});

/* POST /api/deals */
router.post('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body as Partial<Deal>;
    const { data, error } = await supabaseAdmin
      .from<Deal>('deals')
      .insert({
        property_id: body.property_id || '',
        client_request_id: body.client_request_id || null,
        staff_id: body.staff_id || null,
        type: body.type || 'sale',
        price: body.price ?? 0,
        commission: body.commission ?? 0,
        currency: body.currency || 'KWD',
        contract_date: body.contract_date || null,
        expiry_date: body.expiry_date || null,
        status: body.status || 'draft',
        contract_url: body.contract_url || '',
        updated_by: req.user?.id,
      })
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ data });
  } catch (err: unknown) {
    console.error('POST /api/deals error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في إنشاء الصفقة' });
  }
});

/* PUT /api/deals/:id */
router.put('/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body as Partial<Deal>;
    const updatePayload: Partial<Deal> & { updated_by?: string } = { ...body, updated_by: req.user?.id };
    delete updatePayload.id; delete updatePayload.created_at;

    const { data, error } = await supabaseAdmin
      .from<Deal>('deals')
      .update(updatePayload)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    if (!data) {
      res.status(404).json({ code: 'not_found', message: 'الصفقة غير موجودة' });
      return;
    }
    res.json({ data });
  } catch (err: unknown) {
    console.error('PUT /api/deals/:id error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في تحديث الصفقة' });
  }
});

/* DELETE /api/deals/:id */
router.delete('/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { error } = await supabaseAdmin.from('deals').delete().eq('id', req.params.id);
    if (error) throw error;
    res.status(204).send();
  } catch (err: unknown) {
    console.error('DELETE /api/deals/:id error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في حذف الصفقة' });
  }
});

export default router;
