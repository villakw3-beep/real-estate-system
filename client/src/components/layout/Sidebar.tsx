import { NavLink } from 'react-router-dom';
import { useLocation } from 'react-router-dom';
import { Building2, Users, ShieldAlert, Calendar, Home, Settings } from 'lucide-react';

const items = [
  { href: '/', label: 'لوحة القيادة', icon: Home },
  { href: '/properties', label: 'إدارة العقارات', icon: Building2 },
  { href: '/requests', label: 'طلبات العملاء', icon: Users },
  { href: '/matching', label: 'المطابقة', icon: ShieldAlert },
  { href: '/appointments', label: 'المواعيد', icon: Calendar },
  { href: '/deals', label: 'الصفقات', icon: Users },
  { href: '/renewals', label: 'التجديدات الحكومية', icon: Calendar },
  { href: '/settings', label: 'الإعدادات', icon: Settings },
];

export function Sidebar() {
  const location = useLocation();
  return (
    <aside className="hidden lg:flex lg:w-64 flex-col border-r border-border bg-background">
      <div className="p-5">
        <div className="flex items-center gap-2">
          <Building2 className="h-7 w-7 fill-villa-gold" />
          <span className="font-bold text-lg tracking-tight">فيلا</span>
        </div>
        <p className="text-xs text-muted-foreground mt-1">نظام إدارة السمسرة العقارية</p>
      </div>
      <nav className="flex-1 px-3 space-y-1">
        {items.map((item) => {
          const isActive = location.pathname === item.href || location.pathname.startsWith(item.href + '/');
          return (
            <NavLink
              key={item.href}
              to={item.href}
              className={({ isActive: active }) =>
                `flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition ${
                  active || isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                }`}
            >
              <item.icon className="h-5 w-5" /> {item.label}
            </NavLink>
          );
        })}
      </nav>
      <div className="p-4 border-t border-border">
        <div className="text-xs text-muted-foreground">الإصدار 2.0.0</div>
      </div>
    </aside>
  );
}
