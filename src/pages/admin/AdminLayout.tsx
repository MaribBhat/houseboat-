import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  BedDouble,
  CalendarDays,
  CalendarRange,
  ExternalLink,
  FileText,
  Image,
  LayoutDashboard,
  LogOut,
  Menu,
  Radio,
  Share2,
  Shield,
  Sparkles,
  Tag,
  TicketPercent,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import type { Permission } from '../../shared/types';
import AdminLoginPage from './AdminLoginPage';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: Permission;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, permission: 'dashboard:read', end: true },
  { to: '/admin/reservations', label: 'Reservations', icon: CalendarDays, permission: 'reservations:read' },
  { to: '/admin/channels', label: 'Booking.com & Channels', icon: Radio, permission: 'dashboard:read' },
  { to: '/admin/rooms', label: 'Houseboat Suites', icon: BedDouble, permission: 'rooms:read' },
  { to: '/admin/inventory', label: 'Inventory Calendar', icon: CalendarRange, permission: 'inventory:read' },
  { to: '/admin/pricing', label: 'Pricing & Rates', icon: Tag, permission: 'pricing:read' },
  { to: '/admin/offers', label: 'Offers & Packages', icon: TicketPercent, permission: 'offers:read' },
  { to: '/admin/guests', label: 'Guest Enquiries', icon: Users, permission: 'guests:read' },
  { to: '/admin/stories', label: 'Stories & Creators', icon: Sparkles, permission: 'cms:read' },
  { to: '/admin/social', label: 'Social Content Planner', icon: Share2, permission: 'cms:read' },
  { to: '/admin/cms', label: 'Website & CMS', icon: FileText, permission: 'cms:read' },
  { to: '/admin/media', label: 'Media Library', icon: Image, permission: 'media:read' },
  { to: '/admin/analytics', label: 'Website Analytics', icon: TrendingUp, permission: 'dashboard:read' },
  { to: '/admin/reports', label: 'Reports & Export', icon: BarChart3, permission: 'reports:read' },
  { to: '/admin/staff', label: 'Staff & Audit Logs', icon: Shield, permission: 'staff:read' },
];

export default function AdminLayout() {
  const { status, loading, can, logout } = useAuth();
  const { settings } = useSite();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center text-sm text-[#6B706B]">
        Loading property operations…
      </div>
    );
  }

  if (!status.authenticated || !status.staff) {
    return <AdminLoginPage />;
  }

  const visibleNav = NAV_ITEMS.filter((item) => can(item.permission));
  const currentNav = visibleNav.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
  );

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E4E6E3]">
      <div className="h-14 px-5 flex items-center justify-between border-b border-[#ECEEEB]">
        <Link to="/admin" className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[#293B32] truncate">
            {settings.hotel_name}
          </div>
          <div className="text-[11px] text-[#7A7E78] truncate">Property Management</div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 text-[#6B706B] hover:text-[#1F2421]"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-0.5" aria-label="Admin Navigation">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'bg-[#293B32] text-white'
                    : 'text-[#3F4541] hover:bg-[#F2F4F1] hover:text-[#1F2421]'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#ECEEEB] space-y-3">
        <div className="min-w-0">
          <div className="text-xs font-medium text-[#1F2421] truncate">{status.staff.name}</div>
          <div className="text-[11px] text-[#6B706B] truncate">
            {status.staff.role.replace('_', ' ')} · {status.staff.email}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 px-2.5 text-xs text-[#3F4541] bg-[#F7F8F7] border border-[#E4E6E3] hover:border-[#293B32] transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Public Site
          </Link>
          <button
            type="button"
            onClick={() => logout()}
            className="inline-flex items-center justify-center gap-1.5 h-8 px-2.5 text-xs text-[#6B706B] hover:text-[#991B1B] bg-white border border-[#E4E6E3] hover:border-[#FECACA] transition-colors cursor-pointer"
            title="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="admin-shell min-h-screen bg-[#F7F8F7] text-[#1F2421] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">{SidebarContent}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <div className="relative w-64 max-w-[80vw] h-full z-10">{SidebarContent}</div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 bg-white border-b border-[#E4E6E3] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 text-[#3F4541] hover:bg-[#F2F4F1]"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold text-[#1F2421] truncate">
                {currentNav?.label || 'Property Administration'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-[#6B706B]">
            <span className="hidden sm:inline">
              {settings.city} · IST ({settings.timezone})
            </span>
            <Link
              to="/admin/reservations"
              className="inline-flex items-center h-8 px-3 bg-[#293B32] text-white text-xs font-medium hover:bg-[#1F2E27] transition-colors"
            >
              Reservations
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
