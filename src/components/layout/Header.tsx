import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChevronDown,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Plus,
  Send,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '@/auth/useAuth';
import { useToast } from '@/components/ui/toast-context';
import { Skeleton } from '@/components/ui/Skeleton';
import { Avatar } from '@/components/ui/Avatar';
import { useCompareItems } from '@/lib/compareStore';
import { useUnreadChats, useUnreadNotifications } from '@/hooks/useBadges';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { Logo } from './Logo';

export type HeaderVariant = 'solid' | 'transparent';

interface HeaderProps {
  /** `transparent` нь нүүр хуудасны hero дээрх тунгалаг хувилбар. */
  variant?: HeaderVariant;
}

interface NavItem {
  label: string;
  to: string;
  isActive: (path: string, params: URLSearchParams) => boolean;
  badge?: 'compare' | 'messages';
  /** Нэвтрээгүй үед ч харагдах эсэх (дизайнд нэвтрээгүй үед эхний 3 цэс). */
  public?: boolean;
}

const NAV: NavItem[] = [
  {
    label: 'Түрээс',
    to: '/search?listingType=RENT',
    isActive: (p, q) => p === '/search' && q.get('listingType') !== 'SALE',
    public: true,
  },
  {
    label: 'Худалдах',
    to: '/search?listingType=SALE',
    isActive: (p, q) => p === '/search' && q.get('listingType') === 'SALE',
    public: true,
  },
  { label: 'Газрын зураг', to: '/map', isActive: (p) => p === '/map', public: true },
  { label: 'Харьцуулах', to: '/compare', isActive: (p) => p === '/compare', badge: 'compare' },
  { label: 'Хадгалсан', to: '/saved', isActive: (p) => p === '/saved' },
  { label: 'Мессеж', to: '/chat', isActive: (p) => p.startsWith('/chat'), badge: 'messages' },
];

export function Header({ variant = 'solid' }: HeaderProps) {
  const { user, loading } = useAuth();
  const compareCount = useCompareItems().length;
  const unreadMessages = useUnreadChats();
  const unreadNotifications = useUnreadNotifications();
  const location = useLocation();
  const { pathname } = location;
  const [params] = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);
  const transparent = variant === 'transparent';

  // Хуудас солигдоход гар утасны цэсийг хаана.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMobileOpen(false);
  }

  const items = NAV.filter((n) => user || n.public);
  const badgeFor = (n: NavItem) =>
    n.badge === 'compare' ? compareCount : n.badge === 'messages' ? unreadMessages : 0;

  return (
    <header
      className={
        transparent
          ? 'absolute inset-x-0 top-0 z-30'
          : 'sticky top-0 z-30 border-b border-border bg-surface'
      }
    >
      <div className="mx-auto flex min-h-header max-w-frame items-center gap-2 px-4 py-[14px] sm:gap-4 sm:px-6 xl:gap-7 xl:px-page">
        <Logo tone={transparent ? 'hero' : 'default'} />

        {/* 1280px-ээс нарийн бол цэс ☰ товч руу шилжинэ (толгой багтахгүй болдог). */}
        <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Үндсэн цэс">
          {items.map((n) => (
            <NavLink
              key={n.label}
              to={n.to}
              className={() => navClass(n.isActive(pathname, params), transparent)}
            >
              {n.label}
              <CountBadge count={badgeFor(n)} tone={n.badge === 'messages' ? 'accent' : 'primary'} />
            </NavLink>
          ))}
        </nav>

        <div className="flex-1" />

        {user && <NotificationBell count={unreadNotifications} transparent={transparent} />}

        <Link
          to="/listings/new"
          className="flex shrink-0 items-center justify-center gap-2 rounded-md bg-navy px-3 py-3 text-sm font-semibold text-surface hover:bg-navy-2 sm:px-[18px]"
        >
          <Plus size={18} />
          <span className="hidden sm:inline">Зарлал нийтлэх</span>
        </Link>

        {loading ? (
          <Skeleton className="h-[42px] w-[42px] shrink-0 rounded-full md:w-[130px]" />
        ) : user ? (
          <UserMenu transparent={transparent} />
        ) : (
          <Link
            to="/login"
            state={{ from: location }}
            className={`flex shrink-0 items-center gap-2 rounded-md px-3 py-3 text-sm font-semibold sm:px-[18px] ${
              transparent
                ? 'bg-surface text-navy hover:bg-surface-2'
                : 'border border-border-strong bg-surface text-text hover:bg-surface-2'
            }`}
          >
            <LogIn size={18} />
            <span className="hidden sm:inline">Нэвтрэх</span>
          </Link>
        )}

        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          className={`flex rounded-full border p-[9px] xl:hidden ${
            transparent ? 'border-surface/30 text-surface' : 'border-border text-text-2'
          }`}
          aria-label={mobileOpen ? 'Цэс хаах' : 'Цэс нээх'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {mobileOpen && (
        <nav
          className="border-t border-border bg-surface px-4 py-3 shadow-raised sm:px-6 xl:hidden"
          aria-label="Үндсэн цэс"
        >
          <ul className="flex flex-col gap-1">
            {items.map((n) => (
              <li key={n.label}>
                <Link to={n.to} className={mobileNavClass(n.isActive(pathname, params))}>
                  {n.label}
                  <CountBadge count={badgeFor(n)} tone={n.badge === 'messages' ? 'accent' : 'primary'} />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}

function navClass(active: boolean, transparent: boolean) {
  const base = 'flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm transition-colors';
  if (transparent) {
    return `${base} font-medium ${active ? 'bg-surface/15 text-surface' : 'text-surface/90 hover:bg-surface/10'}`;
  }
  return `${base} ${active ? 'bg-surface-2 font-semibold text-text' : 'font-medium text-text-2 hover:bg-surface-2'}`;
}

function mobileNavClass(active: boolean) {
  return `flex items-center gap-2 rounded-md px-3 py-2.5 text-[15px] ${
    active ? 'bg-surface-2 font-semibold text-text' : 'font-medium text-text-2 hover:bg-surface-2'
  }`;
}

function CountBadge({ count, tone }: { count: number; tone: 'primary' | 'accent' }) {
  if (count <= 0) return null;
  return (
    <span
      className={`rounded-full px-[7px] py-px text-[11px] font-bold leading-4 text-surface ${
        tone === 'accent' ? 'bg-accent' : 'bg-primary'
      }`}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

function UserMenu({ transparent }: { transparent: boolean }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user) return null;

  const onLogout = () => {
    setOpen(false);
    logout();
    toast.info('Та системээс гарлаа');
    navigate('/');
  };

  const firstName = user.fullName.trim().split(/\s+/).pop() ?? user.fullName;

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-1 sm:pr-2.5 ${
          transparent
            ? 'border-surface/30 hover:bg-surface/10'
            : 'border-border bg-surface hover:bg-surface-2'
        }`}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Avatar name={user.fullName} url={user.avatarUrl} size={32} />
        <span
          className={`hidden max-w-[140px] truncate text-sm font-medium md:inline xl:hidden 2xl:inline ${
            transparent ? 'text-surface' : 'text-text'
          }`}
        >
          {firstName}
        </span>
        <ChevronDown
          size={16}
          className={`hidden sm:block ${transparent ? 'text-surface/80' : 'text-muted'}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] w-60 overflow-hidden rounded-lg border border-border bg-surface py-1.5 shadow-popover"
        >
          <div className="border-b border-border px-4 pb-2.5 pt-1.5">
            <p className="truncate text-sm font-semibold text-text">{user.fullName}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <MenuLink to="/profile" icon={<UserIcon size={16} />} onClick={() => setOpen(false)}>
            Профайл
          </MenuLink>
          <MenuLink to="/dashboard" icon={<LayoutDashboard size={16} />} onClick={() => setOpen(false)}>
            Миний зарлалууд, ирсэн хүсэлт
          </MenuLink>
          <MenuLink to="/dashboard?tab=sent" icon={<Send size={16} />} onClick={() => setOpen(false)}>
            Илгээсэн хүсэлт
          </MenuLink>
          {user.role === 'ADMIN' && (
            <MenuLink to="/admin" icon={<ShieldCheck size={16} />} onClick={() => setOpen(false)}>
              Админ удирдлага
            </MenuLink>
          )}
          <div className="my-1.5 border-t border-border" />
          <button
            type="button"
            role="menuitem"
            onClick={onLogout}
            className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-danger hover:bg-danger-50"
          >
            <LogOut size={16} />
            Гарах
          </button>
        </div>
      )}
    </div>
  );
}

function MenuLink({
  to,
  icon,
  children,
  onClick,
}: {
  to: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <Link
      to={to}
      role="menuitem"
      onClick={onClick}
      className="flex items-center gap-2.5 px-4 py-2 text-sm text-text-2 hover:bg-surface-2 hover:text-text"
    >
      <span className="text-muted">{icon}</span>
      {children}
    </Link>
  );
}
