import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { PropertyMatch, CustomerRequest, Property } from '../types';

function makeId(): string {
  return `m_${crypto.randomUUID?.() ?? Date.now().toString(36)}`;
}

const router = Router();

/*ander helper: حساب درجة المطابقة بين عقار وطلب عميل بسيطة */
function computeScore(property: Property, request: CustomerRequest): { score: number; reason: string } {
  let score = 0;
  const reasons: string[] = [];

  if (property.purpose === (request.data?.purpose as string || '')) { score += 30; reasons.push('الغرض متطابق'); }
  if (property.governorate === request.governorate) { score += 25; reasons.push('المحافظة متطابقة'); }
  if (property.area === request.area) { score += 20; reasons.push('المنطقة متطابقة'); }
  if (request.min_price && request.max_price) {
    if (property.price >= request.min_price && property.price <= request.max_price) { score += 25; reasons.push('السعر ضمن الميزانية'); }
  }
  if (property.type_id === request.type_id) { score += 10; reasons.push('نوع العقار متطابق'); }

  return { score: Math.min(score, 100), reason: reasons.length ? reasons.join('، ') : 'لا توجد نقاط تطابق قوية' };
}

/* GET /api/matching — قائمة المطابقات */
router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { property_id, client_request_id, status } = req.query;
    let query = supabaseAdmin.from<PropertyMatch>('property_matches').select('*').order('created_at', { ascending: false });
    if (property_id) query = query.eq('property_id', property_id);
    if (client_request_id) query = query.eq('client_request_id', client_request_id);
    if (status) query = query.eq('status', status);
    const { data, error } = await query;
    if (error) throw error;
    res.json({ data: data ?? [] });
  } catch (err: unknown) {
    console.error('GET /api/matching error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في جلب المطابقات' });
  }
});

/* POST /api/matching/suggest — إنشاء مقترحات مطابقة لطلب عميل معين */
router.post('/suggest', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { client_request_id } = req.body as { client_request_id?: string };
    if (!client_request_id) {
      res.status(400).json({ code: 'bad_request', message: 'معرف طلب العميل مطلوب' });
      return;
    }

    const [{ data: request }, { data: properties }] = await Promise.all([
      supabaseAdmin.from<CustomerRequest>('customer_requests').select('*').eq('id', client_request_id).single(),
      supabaseAdmin.from<Property>('properties').eq('is_draft', false).eq('status', 'available').select('*'),
    ]);

    if (!request) {
      res.status(404).json({ code: 'not_found', message: 'طلب العميل غير موجود' });
      return;
    }

    const props = properties ?? [];
    const suggestions = props.map((p) => {
      const { score, reason } = computeScore(p, request);
      return {
        id: makeId(),
        property_id: p.id,
        client_request_id: request.id,
        score,
        match_reason: reason,
        status: 'suggested' as const,
      };
    });

    suggestions.sort((a, b) => b.score - a.score);

    const { data, error } = await supabaseAdmin
      .from<PropertyMatch>('property_matches')
      .upsert(suggestions, { onConflict: 'property_id,client_request_id' })
      .select();

    if (error) throw error;
    res.status(201).json({ data: data ?? [], count: suggestions.length });
  } catch (err: unknown) {
    console.error('POST /api/matching/suggest error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في اقتراح المطابقات' });
  }
});

/* PUT /api/matching/:id/status */
router.put('/:id/status', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { status } = req.body as { status: 'suggested' | 'contacted' | 'accepted' | 'rejected' };
    const { data, error } = await supabaseAdmin
      .from<PropertyMatch>('property_matches')
      .update({ status, updated_by: req.user?.id })
      .eq('id', req.params.id)
      .select()
      .single();
    if (error) throw error;
    if (!data) {
      res.status(404).json({ code: 'not_found', message: 'المطابقة غير موجودة' });
      return;
    }
    res.json({ data });
  } catch (err: unknown) {
    console.error('PUT /api/matching/:id/status error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في تحديث حالة المطابقة' });
  }
});

export default router;
