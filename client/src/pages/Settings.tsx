import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { Building2 } from 'lucide-react';

export default function Settings() {
  const [company, setCompany] = useState('شركة فيلا لأعمال السمسرة العقارية');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    alert('تم حفظ الإعدادات (يلزم ربطها بإعدادات Supabase实际ة)');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-2">
        <Building2 className="h-6 w-6 fill-villa-gold" />
        <h1 className="text-2xl font-bold">الإعدادات</h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>إعدادات الشركة</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <Input label="اسم الشركة" value={company} onChange={(e) => setCompany(e.target.value)} />
            <div className="flex gap-2">
              <Button type="submit">حفظ التغييرات</Button>
              <Button variant="outline">إعادة التعيين</Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <div className="text-muted-foreground text-sm">
        ملاحظة: هذه النسخة الأولية للإعدادات. يمكن توسيعها لإدارة المستخدمين والأدوار والصلاحيات من خلال Supabase Auth و RLS.
      </div>
    </div>
  );
}
