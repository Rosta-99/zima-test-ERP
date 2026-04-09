import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  FileText,
  Users,
  Warehouse,
  Cog,
  Settings,
} from 'lucide-react';

interface SidebarProps {
  collapsed: boolean;
}

interface NavItem {
  label: string;
  icon: React.ElementType;
  path: string;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', icon: LayoutDashboard, path: '/' },
  { label: 'Produkty', icon: Package, path: '/products' },
  { label: 'Objednávky', icon: ShoppingCart, path: '/orders' },
  { label: 'Faktury', icon: FileText, path: '/invoices' },
  { label: 'Kontakty', icon: Users, path: '/contacts' },
  { label: 'Sklad', icon: Warehouse, path: '/warehouse' },
  { label: 'Workflow', icon: Cog, path: '/workflow' },
  { label: 'Nastavení', icon: Settings, path: '/settings' },
];

export default function Sidebar({ collapsed }: SidebarProps) {
  const location = useLocation();

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <aside
      className={`fixed top-0 left-0 h-full z-40 bg-gray-900 border-r border-gray-800 flex flex-col transition-all duration-300 ease-in-out ${
        collapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Brand */}
      <div className="flex items-center h-16 px-4 border-b border-gray-800 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center shrink-0 shadow-lg shadow-red-600/20">
            <span className="text-sm font-black text-white">F</span>
          </div>
          {!collapsed && (
            <span className="text-lg font-bold text-white tracking-tight truncate">
              Furiosa <span className="text-red-500">ERP</span>
            </span>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
        {navItems.map((item) => {
          const active = isActive(item.path);
          const Icon = item.icon;

          return (
            <Link
              key={item.path}
              to={item.path}
              title={collapsed ? item.label : undefined}
              className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                active
                  ? 'bg-red-600/15 text-red-500'
                  : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
              }`}
            >
              <Icon
                className={`w-5 h-5 shrink-0 transition-colors ${
                  active ? 'text-red-500' : 'text-gray-500 group-hover:text-gray-300'
                }`}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
              {active && !collapsed && (
                <div className="ml-auto w-1.5 h-1.5 rounded-full bg-red-500" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom section */}
      <div className="shrink-0 border-t border-gray-800 p-3">
        {!collapsed && (
          <div className="text-xs text-gray-600 text-center">
            v1.0.0
          </div>
        )}
      </div>
    </aside>
  );
}
