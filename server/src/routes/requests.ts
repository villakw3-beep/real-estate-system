import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { CustomerRequest, PaginatedResponse, Pagination } from '../types';

const router = Router();
const PAGE_LIMIT_DEFAULT = 20;
const PAGE_LIMIT_MAX = 100;

/* GET /api/requests — طلبات العملاء */
router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      page = '1', limit = String(PAGE_LIMIT_DEFAULT), status, governorate, area, type_id, search,
    } = req.query;
    const pageNum = Math.max(parseInt(page as string, 10) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(limit as string, 10) || PAGE_LIMIT_DEFAULT, 1), PAGE_LIMIT_MAX);
    const from = (pageNum - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = supabaseAdmin
      .from<CustomerRequest>('customer_requests')
      .select('*, count: * { id }', { count: 'exact', head: true });

    if (status) query = query.eq('status', status);
    if (governorate) query = query.eq('governorate', governorate);
    if (area) query = query.ilike('area', `%${area}%`);
    if (type_id) query = query.eq('type_id', type_id);
    if (search) {
      query = query.or(`client_name.ilike.%${search}%,phone.ilike.%${search}%,governorate.ilike.%${search}%,area.ilike.%${search}%`);
    }

    query = query.order('updated_at', { ascending: false }).range(from, to);
    const { data, error, count } = await query;

    if (error) throw error;

    const total = count ?? 0;
    res.json({
      data: data ?? [],
      pagination: { page: pageNum, limit: pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (err: unknown) {
    console.error('GET /api/requests error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في جلب طلبات العملاء' });
  }
});

/* POST /api/requests */
router.post('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body as Partial<CustomerRequest>;
    const { data, error } = await supabaseAdmin
      .from<CustomerRequest>('customer_requests')
      .insert({
        client_name: body.client_name || '',
        phone: body.phone || '',
        type_id: body.type_id || null,
        governorate: body.governorate || '',
        area: body.area || '',
        status: body.status || 'active',
        min_price: body.min_price ?? 0,
        max_price: body.max_price ?? 0,
        data: body.data || {},
        updated_by: req.user?.id,
      })
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ data });
  } catch (err: unknown) {
    console.error('POST /api/requests error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في إنشاء طلب العميل' });
  }
});

/* PUT /api/requests/:id */
router.put('/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body as Partial<CustomerRequest>;
    const updatePayload: Partial<CustomerRequest> & { updated_by?: string } = { ...body, updated_by: req.user?.id };
    delete updatePayload.id; delete updatePayload.created_at;

    const { data, error } = await supabaseAdmin
      .from<CustomerRequest>('customer_requests')
      .update(updatePayload)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    if (!data) {
      res.status(404).json({ code: 'not_found', message: 'طلب العميل غير موجود' });
      return;
    }
    res.json({ data });
  } catch (err: unknown) {
    console.error('PUT /api/requests/:id error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في تحديث طلب العميل' });
  }
});

/* DELETE /api/requests/:id */
router.delete('/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { error } = await supabaseAdmin.from('customer_requests').delete().eq('id', req.params.id);
    if (error) throw error;
    res.status(204).send();
  } catch (err: unknown) {
    console.error('DELETE /api/requests/:id error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في حذف طلب العميل' });
  }
});

export default router;
