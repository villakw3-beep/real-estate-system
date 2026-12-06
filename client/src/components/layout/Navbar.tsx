import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { LogOut, Menu, Sun, Moon, Building2, Users, Calendar, Home, ShieldAlert } from 'lucide-react';
import { useState } from 'react';

const navItems = [
  { href: '/', label: 'لوحة القيادة', icon: Home },
  { href: '/properties', label: 'العقارات', icon: Building2 },
  { href: '/requests', label: 'طلبات العملاء', icon: Users },
  { href: '/matching', label: 'المطابقة', icon: ShieldAlert },
  { href: '/appointments', label: 'المواعيد', icon: Calendar },
  { href: '/deals', label: 'الصفقات', icon: Users },
  { href: '/renewals', label: 'التجديدات الحكومية', icon: Calendar },
];

export function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const location = useLocation();

  const isActive = (href: string) => location.pathname === href || location.pathname.startsWith(href + '/');

  return (
    <nav className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <button className="md:hidden p-1.5 text-muted-foreground hover:bg-accent rounded-md" onClick={() => setOpen(!open)}>
            <Menu className="h-5 w-5" />
          </button>
          <Link to="/" className="flex items-center gap-2 font-bold text-primary tracking-tight">
            <Building2 className="h-6 w-6 fill-villa-gold" /> فيلا
          </Link>
        </div>

        <div className="hidden md:flex items-center gap-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              className={`px-3 py-2 text-sm font-medium rounded-md transition ${
                isActive(item.href)
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              }`}
            >
              <item.icon className="h-4 w-4 mr-1.5" /> {item.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            className="p-1.5 text-muted-foreground hover:bg-accent rounded-md"
            onClick={() => setDark((d) => { setDark(!d); return !d; })}
          >
            {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <div className="hidden md:flex items-center gap-2 pl-4 border-l border-border">
            <div className="text-right">
              <p className="text-sm font-medium">{user?.name || user?.email || 'مستخدم'}</p>
              <p className="text-xs text-muted-foreground capitalize">{user?.role || ''}</p>
            </div>
            <button
              className="text-sm text-destructive hover:bg-destructive/10 px-2 py-1.5 rounded-md"
              onClick={logout}
            >
              <LogOut className="h-4 w-4 ml-1" /> خروج
            </button>
          </div>
        </div>
      </div>

      {open && (
        <div className="md:hidden absolute top-full left-0 right-0 border-t border-border bg-background p-2 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              onClick={() => setOpen(false)}
              className={`block px-3 py-2 text-sm font-medium rounded-md ${
                isActive(item.href) ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'
              }`}
            >
              {item.label}
            </Link>
          ))}
          <button onClick={logout} className="block w-full text-left px-3 py-2 text-sm text-destructive hover:bg-destructive/10 rounded-md">
            خروج
          </button>
        </div>
      )}
    </nav>
  );
}
