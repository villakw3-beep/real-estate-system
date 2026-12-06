import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

/* GET /api/reports/dashboard — بطاقات الإحصائيات الرئيسية للوحة القيادة */
router.get('/dashboard', authenticate, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const [
      { data: props, error: e1 },
      { data: reqs, error: e2 },
      { data: deals, error: e3 },
      { data: appts, error: e4 },
      { data: renewals, error: e5 },
    ] = await Promise.all([
      supabaseAdmin.from('properties').select('status,price'),
      supabaseAdmin.from('customer_requests').select('status'),
      supabaseAdmin.from('deals').select('status,price,commission'),
      supabaseAdmin.from('appointments').select('status'),
      supabaseAdmin.from('government_renewals').select('status,due_date'),
    ]);
    if (e1 || e2 || e3 || e4 || e5) throw e1 || e2 || e3 || e4 || e5;

    const properties = props ?? [];
    const requests = reqs ?? [];
    const allDeals = deals ?? [];
    const appointments = appts ?? [];
    const allRenewals = renewals ?? [];

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const report = {
      properties: {
        total: properties.length,
        available: properties.filter((p: any) => p.status === 'available').length,
        sold: properties.filter((p: any) => p.status === 'sold').length,
        rented: properties.filter((p: any) => p.status === 'rented').length,
        pending: properties.filter((p: any) => p.status === 'pending').length,
      },
      requests: {
        total: requests.length,
        active: requests.filter((r: any) => r.status === 'active').length,
        matched: requests.filter((r: any) => r.status === 'matched').length,
        closed: requests.filter((r: any) => r.status === 'closed').length,
      },
      deals: {
        total: allDeals.length,
        draft: allDeals.filter((d: any) => d.status === 'draft').length,
        active: allDeals.filter((d: any) => d.status === 'active').length,
        completed: allDeals.filter((d: any) => d.status === 'completed').length,
        cancelled: allDeals.filter((d: any) => d.status === 'cancelled').length,
        total_price: allDeals.reduce((sum: number, d: any) => sum + Number(d.price || 0), 0),
        total_commission: allDeals.reduce((sum: number, d: any) => sum + Number(d.commission || 0), 0),
      },
      appointments: {
        total: appointments.length,
        scheduled: appointments.filter((a: any) => a.status === 'scheduled').length,
        completed: appointments.filter((a: any) => a.status === 'completed').length,
        cancelled: appointments.filter((a: any) => a.status === 'cancelled').length,
      },
      renewals: {
        total: allRenewals.length,
        pending: allRenewals.filter((r: any) => r.status === 'pending').length,
        completed: allRenewals.filter((r: any) => r.status === 'completed').length,
        overdue: allRenewals.filter((r: any) => r.status === 'overdue').length,
        due_soon: allRenewals.filter((r: any) => {
          if (r.status !== 'pending') return false;
          const due = new Date(r.due_date);
          due.setHours(0, 0, 0, 0);
          const diffDays = (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
          return diffDays >= 0 && diffDays <= 30;
        }).length,
      },
    };

    res.json({ data: report });
  } catch (err: unknown) {
    console.error('GET /api/reports/dashboard error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في جلب تقرير لوحة القيادة' });
  }
});

/* GET /api/reports/renewals-overdue — التجديدات المتأخرة */
router.get('/renewals-overdue', authenticate, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const { data, error } = await supabaseAdmin
      .from('government_renewals')
      .select('*, deals!inner(*)')
      .eq('status', 'pending')
      .lt('due_date', today.toISOString().split('T')[0])
      .order('due_date', { ascending: true });

    if (error) throw error;
    res.json({ data: data ?? [] });
  } catch (err: unknown) {
    console.error('GET /api/reports/renewals-overdue error:', err);
    res.status(500).json({ code: 'server_error', message: 'فشل في جلب التجديدات المتأخرة' });
  }
});

export default router;
