import { useEffect, useState } from 'react';
import { fetchRequests, fetchMatches, suggestMatches, updateMatchStatus } from '../lib/api';
import { CustomerRequest, PropertyMatch } from '../types';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Table, TableCell, TableHeader } from '../components/ui/Table';
import { ShieldAlert, Users, RefreshCw } from 'lucide-react';

const STATUS_BADGE: Record<string, string> = {
  suggested: 'default',
  contacted: 'secondary',
  accepted: 'success',
  rejected: 'destructive',
};

export default function Matching() {
  const [requests, setRequests] = useState<CustomerRequest[]>([]);
  const [matches, setMatches] = useState<PropertyMatch[]>([]);
  const [selectedRequestId, setSelectedRequestId] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const loadRequests = async () => {
    try {
      const res = await fetchRequests({ limit: 100 });
      setRequests(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const loadMatches = async () => {
    if (!selectedRequestId) { setMatches([]); return; }
    try {
      const res = await fetchMatches({ client_request_id: selectedRequestId });
      setMatches(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSuggest = async () => {
    if (!selectedRequestId) return;
    setLoading(true);
    try {
      await suggestMatches(selectedRequestId);
      await loadMatches();
    } catch (err) {
      console.error(err);
      alert('فشل إنشاء المطابقات المقترحة');
    } finally {
      setLoading(false);
    }
  };

  const handleStatus = async (matchId: string, status: PropertyMatch['status']) => {
    await updateMatchStatus(matchId, status);
    await loadMatches();
  };

  useEffect(() => { loadRequests(); }, []);
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">المطابقة بين العقارات والعملاء</h1>
          <p className="text-muted-foreground">اقتراح العقارات الأنسب لكل طلب عميل بناءً على الموقع والسعر والنوع</p>
        </div>
      </div>

      <Card className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 fill-villa-gold" /> اختيار طلب عميل
            </CardTitle>
          </CardHeader>
          <div className="space-y-2">
            {requests.length === 0 ? <p className="text-muted-foreground text-sm">لا توجد طلبات</p> : (
              requests.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setSelectedRequestId(r.id)}
                  className={`w-full text-left p-3 rounded-lg border transition ${
                    selectedRequestId === r.id ? 'bg-villa-navy/10 border-villa-navy text-villa-navy' : 'border-border text-muted-foreground hover:bg-muted'
                  }`}
                >
                  <div className="font-medium">{r.client_name}</div>
                  <div className="text-xs text-muted-foreground">{r.governorate} - {r.area} · {r.min_price}-{r.max_price} ك.د</div>
                </button>
              ))
            )}
          </div>
          <div className="pt-2">
            <Button onClick={handleSuggest} disabled={!selectedRequestId || loading} className="w-full">
              <RefreshCw className="h-4 w-4 mr-2" /> اقتراح مطابقات لهذا الطلب
            </Button>
          </div>
        </div>

        <div className="space-y-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 fill-villa-gold" /> المطابقات المقترحة
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-auto border border-border rounded-xl">
              <table className="w-full text-sm text-left rtl:text-right">
                <thead>
                  <tr className="text-xs text-muted-foreground uppercase border-b border-border">
                    <TableHeader>العقار</TableHeader>
                    <TableHeader>النسبة</TableHeader>
                    <TableHeader>سبب المطابقة</TableHeader>
                    <TableHeader>الحالة</TableHeader>
                    <TableHeader className="text-right">الإجراء</TableHeader>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {matches.length === 0 ? (
                    <tr><td colSpan={5} className="p-4 text-muted-foreground text-center">اختر طلب عميل ثم اضغط اقتراح المطابقات</td></tr>
                  ) : (
                    matches.map((m) => (
                      <tr key={m.id} className="last:border-0">
                        <TableCell>عقار #{m.property_id.slice(-6)}</TableCell>
                        <TableCell className="font-mono font-medium">{m.score}%</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{m.match_reason}</TableCell>
                        <TableCell><Badge variant={STATUS_BADGE[m.status] || 'default'}>{m.status}</Badge></TableCell>
                        <TableCell className="text-right">
                          <select
                            value={m.status}
                            onChange={(e) => handleStatus(m.id, e.target.value as PropertyMatch['status'])}
                            className="text-xs border border-border rounded px-2 py-1"
                          >
                            <option value="suggested">مقترح</option>
                            <option value="contacted">تم التواصل</option>
                            <option value="accepted">مقبول</option>
                            <option value="rejected">مرفوض</option>
                          </select>
                        </TableCell>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </div>
      </Card>
    </div>
  );
}

