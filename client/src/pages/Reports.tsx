import { useEffect, useState } from 'react';
import { fetchDashboardStats, fetchOverdueRenewals } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Table, TableCell, TableHeader } from '../components/ui/Table';
import { Building2, Users, ShieldAlert, Clock, TrendingUp } from 'lucide-react';

export default function Reports() {
  const [stats, setStats] = useState<any>(null);
  const [overdue, setOverdue] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchDashboardStats(), fetchOverdueRenewals()])
      .then(([r1, r2]) => { setStats(r1.data); setOverdue(r2.data); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-4">جاري تحميل التقارير...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">التقارير والإحصاءات</h1>
        <p className="text-muted-foreground">تقارير أداء المكتب العقاري والمؤشرات الرئيسية</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { title: 'إجمالي العقارات', value: stats?.properties?.total, icon: Building2 },
          { title: 'طلبات العملاء', value: stats?.requests?.total, icon: Users },
          { title: 'الصفقات النشطة', value: stats?.deals?.active, icon: ShieldAlert },
          { title: 'التجديدات المتأخرة', value: stats?.renewals?.overdue, icon: AlertClock },
        ].map((card) => (
          <Card key={card.title} className="p-4">
            <CardTitle className="text-sm">{card.title}</CardTitle>
            <CardContent><p className="text-2xl font-bold">{card.value ?? '--'}</p></CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><TrendingUp className="h-5 w-5 fill-villa-gold" /> ملخص الصفقات</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="text-sm"><span className="text-muted-foreground">إجمالي价值:</span> <span className="font-medium float-right">{stats?.deals?.total_price?.toLocaleString() ?? 0} ك.د</span></div>
            <div className="text-sm"><span className="text-muted-foreground">إجمالي العمولات:</span> <span className="font-medium float-right text-amber-600">{stats?.deals?.total_commission?.toLocaleString() ?? 0} ك.د</span></div>
            <div className="text-sm"><span className="text-muted-foreground">مكتملة:</span> <span className="font-medium">{stats?.deals?.completed}</span></div>
            <div className="text-sm"><span className="text-muted-foreground">ملغاة:</span> <span className="font-medium">{stats?.deals?.cancelled}</span></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Clock className="h-5 w-5 fill-villa-gold" /> التجديدات المتأخرة</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-auto">
              <table className="w-full text-sm text-left rtl:text-right">
                <thead>
                  <tr className="text-xs text-muted-foreground uppercase border-b border-border">
                    <TableHeader>نوع التجديد</TableHeader>
                    <TableHeader>الصفقة</TableHeader>
                    <TableHeader>تاريخ الاستحقاق</TableHeader>
                    <TableHeader>المبلغ</TableHeader>
                  </tr>
                </thead>
                <tbody>
                  {overdue.length === 0 ? (
                    <tr><td colSpan={4} className="p-4 text-muted-foreground text-center">لا توجد تجديدات متأخرة</td></tr>
                  ) : (
                    overdue.map((r) => (
                      <tr key={r.id} className="border-b border-border">
                        <TableCell>{r.renewal_type}</TableCell>
                        <TableCell>{r.deal_id}</TableCell>
                        <TableCell>{r.due_date}</TableCell>
                        <TableCell>{r.amount} {r.currency}</TableCell>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
