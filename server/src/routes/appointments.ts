import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { Appointment } from '../types';

const router = Router();
const PAGE_LIMIT_DEFAULT = 20;
const PAGE_LIMIT_MAX = 100;

/* GET /api/appointments */
router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { page = '1', limit = String(PAGE_LIMIT_DEFAULT), status, staff_id, property_id } = req.query;
    const pageNum = Math.max(parseInt(page as string, 10) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(limit as string, 10) || PAGE_LIMIT_DEFAULT, 1), PAGE_LIMIT_MAX);
    const from = (pageNum - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = supabaseAdmin.from<Appointment>('appointments').select('*, count: * { id }', { count: 'exact', head: true });
    if (status) query = query.eq('status', status);
    if (staff_id) query = query.eq('staff_id', staff_id);
    if (property_id) query = query.eq('property_id', property_id);
    query = query.order('scheduled_at', { ascending: true }).range(from, to);

    const { data, error, count } = await query;
    if (error) throw error;

    const total = count ?? 0;
    res.json({
      data: data ?? [],
      pagination: { page: pageNum, limit: pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (err: unknown) {
    console.error('GET /api/appointments error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في جلب المواعيد' });
  }
});

/* POST /api/appointments */
router.post('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body as Partial<Appointment>;
    const { data, error } = await supabaseAdmin
      .from<Appointment>('appointments')
      .insert({
        property_id: body.property_id || '',
        client_request_id: body.client_request_id || null,
        staff_id: body.staff_id || null,
        scheduled_at: body.scheduled_at || new Date().toISOString(),
        status: body.status || 'scheduled',
        notes: body.notes || '',
        updated_by: req.user?.id,
      })
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ data });
  } catch (err: unknown) {
    console.error('POST /api/appointments error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في إنشاء الموعد' });
  }
});

/* PUT /api/appointments/:id */
router.put('/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body as Partial<Appointment>;
    const updatePayload: Partial<Appointment> & { updated_by?: string } = { ...body, updated_by: req.user?.id };
    delete updatePayload.id; delete updatePayload.created_at;

    const { data, error } = await supabaseAdmin
      .from<Appointment>('appointments')
      .update(updatePayload)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    if (!data) {
      res.status(404).json({ code: 'not_found', message: 'الموعد غير موجود' });
      return;
    }
    res.json({ data });
  } catch (err: unknown) {
    console.error('PUT /api/appointments/:id error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في تحديث الموعد' });
  }
});

/* DELETE /api/appointments/:id */
router.delete('/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { error } = await supabaseAdmin.from('appointments').delete().eq('id', req.params.id);
    if (error) throw error;
    res.status(204).send();
  } catch (err: unknown) {
    console.error('DELETE /api/appointments/:id error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في حذف الموعد' });
  }
});

export default router;
