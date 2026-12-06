import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { fetchDashboardStats, fetchUpcomingRenewals } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Building2, Users, ShieldAlert, Calendar, AlertCircle, Clock } from 'lucide-react';
import { Table, TableCell, TableHeader } from '../components/ui/Table';

const statCards = [
  { title: 'إجمالي العقارات', key: 'properties.total', icon: Building2, color: 'text-villa-navy' },
  { title: 'متاح للبيع/الإيجار', key: 'properties.available', icon: Building2, color: 'text-emerald-600' },
  { title: 'طلبات العملاء', key: 'requests.total', icon: Users, color: 'text-blue-600' },
  { title: 'الصفقات النشطة', key: 'deals.active', icon: ShieldAlert, color: 'text-amber-600' },
  { title: 'المواعيد المقررة', key: 'appointments.scheduled', icon: Clock, color: 'text-indigo-600' },
  { title: 'التجديدات المتأخرة', key: 'renewals.overdue', icon: AlertCircle, color: 'text-red-600' },
];

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [upcoming, setUpcoming] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchDashboardStats(), fetchUpcomingRenewals()])
      .then(([r1, r2]) => {
        setStats(r1.data);
        setUpcoming(r2.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-4">جاري التحميل...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">لوحة القيادة</h1>
          <p className="text-muted-foreground">نظرة عامة على أداء مكتب فيلا للسمسرة العقارية</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">مرحباً، {user?.name || 'مستخدم'}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {statCards.map((card) => (
          <Card key={card.key} className="p-4">
            <CardHeader className="p-0 flex items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
              <card.icon className={`h-5 w-5 ${card.color}`} />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{stats?.[card.key] ?? '--'}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>التجديدات القادمة</CardTitle>
            <CardDescription>التجديدات الحكومية المستحقة خلال 30 يوماً</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-auto">
              <table className="w-full text-sm text-left rtl:text-right">
                <thead>
                  <tr className="text-xs text-muted-foreground uppercase border-b border-border">
                    <TableHeader>نوع التجديد</TableHeader>
                    <TableHeader>تاريخ الاستحقاق</TableHeader>
                    <TableHeader>الحالة</TableHeader>
                    <TableHeader>المبلغ</TableHeader>
                  </tr>
                </thead>
                <tbody>
                  {upcoming.length === 0 ? (
                    <tr><td colSpan={4} className="p-4 text-muted-foreground text-center">لا توجد تجديدات قادمة</td></tr>
                  ) : (
                    upcoming.map((r: any) => (
                      <tr key={r.id} className="border-b border-border last:border-0">
                        <TableCell>{r.renewal_type}</TableCell>
                        <TableCell>{r.due_date}</TableCell>
                        <TableCell><Badge variant="warning">{r.status}</Badge></TableCell>
                        <TableCell className="text-right">{r.amount} {r.currency}</TableCell>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>إجراءات سريعة</CardTitle>
            <CardDescription>إضافة عقار جديد، طلب عميل، أو صفقة</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <a href="/properties/create" className="p-3 border border-border rounded-xl text-sm text-villa-navy hover:bg-villa-navy/5 transition">إضافة عقار</a>
            <a href="/requests/create" className="p-3 border border-border rounded-xl text-sm text-villa-navy hover:bg-villa-navy/5 transition">طلب عميل جديد</a>
            <a href="/deals" className="p-3 border border-border rounded-xl text-sm text-villa-navy hover:bg-villa-navy/5 transition">الصفقات</a>
            <a href="/renewals" className="p-3 border border-border rounded-xl text-sm text-villa-navy hover:bg-villa-navy/5 transition">التجديدات</a>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
