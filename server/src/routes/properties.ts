import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { Property, PaginatedResponse, Pagination } from '../types';

const router = Router();

const PAGE_LIMIT_DEFAULT = 20;
const PAGE_LIMIT_MAX = 100;

/* GET /api/properties — قائمة العقارات مع فلترة وتقسيم صفحات */
router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      page = '1',
      limit = String(PAGE_LIMIT_DEFAULT),
      status,
      purpose,
      governorate,
      area,
      type_id,
      search,
      is_draft,
    } = req.query;

    const pageNum = Math.max(parseInt(page as string, 10) || 1, 1);
    const pageSize = Math.min(
      Math.max(parseInt(limit as string, 10) || PAGE_LIMIT_DEFAULT, 1),
      PAGE_LIMIT_MAX
    );
    const from = (pageNum - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = supabaseAdmin
      .from<Property>('properties')
      .select('*, count: * { id }', { count: 'exact', head: true });

    if (status) query = query.eq('status', status);
    if (purpose) query = query.eq('purpose', purpose);
    if (governorate) query = query.eq('governorate', governorate);
    if (area) query = query.ilike('area', `%${area}%`);
    if (type_id) query = query.eq('type_id', type_id);
    if (is_draft !== undefined) query = query.eq('is_draft', is_draft === 'true');
    if (search) {
      query = query.or(`title.ilike.%${search}%,code.ilike.%${search}%,governorate.ilike.%${search}%,area.ilike.%${search}%`);
    }

    query = query.order('updated_at', { ascending: false }).range(from, to);

    const { data, error, count } = await query;

    if (error) throw error;

    const total = count ?? 0;
    const pagination: Pagination = {
      page: pageNum,
      limit: pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    };

    res.json({ data: data ?? [], pagination });
  } catch (err: unknown) {
    console.error('GET /api/properties error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في جلب العقارات' });
  }
});

/* GET /api/properties/:id — عقار واحد */
router.get('/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { data, error } = await supabaseAdmin
      .from<Property>('properties')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (error) throw error;
    if (!data) {
      res.status(404).json({ code: 'not_found', message: 'العقار غير موجود' });
      return;
    }

    res.json({ data });
  } catch (err: unknown) {
    console.error('GET /api/properties/:id error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في جلب العقار' });
  }
});

/* POST /api/properties — إنشاء عقار جديد */
router.post('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body as Partial<Property> & { code?: string };

    const insertPayload: Partial<Property> & { created_by?: string } = {
      code: body.code || `P-${Date.now()}`,
      purpose: body.purpose || 'sale',
      status: body.status || 'available',
      is_draft: body.is_draft ?? false,
      governorate: body.governorate || '',
      area: body.area || '',
      civil_number: body.civil_number || '',
      price: body.price ?? 0,
      size: body.size ?? 0,
      source_type: body.source_type || 'direct',
      type_id: body.type_id || null,
      marketer_id: body.marketer_id || null,
      partner_id: body.partner_id || null,
      external_broker_id: body.external_broker_id || null,
      data: body.data || {},
      created_by: req.user?.id,
    };

    const { data, error } = await supabaseAdmin
      .from<Property>('properties')
      .insert(insertPayload)
      .select()
      .single();

    if (error) throw error;

    res.status(201).json({ data });
  } catch (err: unknown) {
    console.error('POST /api/properties error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في إنشاء العقار' });
  }
});

/* PUT /api/properties/:id — تحديث عقار */
router.put('/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body as Partial<Property>;

    const updatePayload: Partial<Property> & { updated_by?: string } = { ...body, updated_by: req.user?.id };
    delete updatePayload.id;
    delete updatePayload.created_at;

    const { data, error } = await supabaseAdmin
      .from<Property>('properties')
      .update(updatePayload)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    if (!data) {
      res.status(404).json({ code: 'not_found', message: 'العقار غير موجود' });
      return;
    }

    res.json({ data });
  } catch (err: unknown) {
    console.error('PUT /api/properties/:id error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في تحديث العقار' });
  }
});

/* DELETE /api/properties/:id — حذف عقار */
router.delete('/:id', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { error } = await supabaseAdmin.from('properties').delete().eq('id', req.params.id);

    if (error) throw error;
    res.status(204).send();
  } catch (err: unknown) {
    console.error('DELETE /api/properties/:id error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في حذف العقار' });
  }
});

export default router;
