import { NavLink, useLocation, useSearchParams } from 'react-router-dom';
import { FileText, Inbox, MessageCircle, Send, User, type LucideIcon } from 'lucide-react';
import type { MyStats } from '@/api/types';
import { useUnreadChats } from '@/hooks/useBadges';

type Key = 'received' | 'sent' | 'listings' | 'chat' | 'profile';

/** Самбарын зүүн цэс (10, 13 дэлгэц). Жижиг дэлгэцэнд хэвтээ гүйлгэдэг мөр болно. */
export function SideNav({ stats }: { stats?: MyStats }) {
  const [sp] = useSearchParams();
  const { pathname } = useLocation();
  const unreadChats = useUnreadChats();
  const tab = sp.get('tab');
  const current: Key = pathname === '/profile' ? 'profile' : tab === 'sent' ? 'sent' : tab === 'listings' ? 'listings' : 'received';
  const items: { key: Key; to: string; label: string; icon: LucideIcon; count?: number; tone?: 'blue' | 'red' }[] = [
    { key: 'received', to: '/dashboard', label: 'Ирсэн хүсэлт', icon: Inbox, count: stats?.received.PENDING, tone: 'blue' },
    { key: 'sent', to: '/dashboard?tab=sent', label: 'Илгээсэн хүсэлт', icon: Send, count: stats?.sent.PENDING, tone: 'red' },
    { key: 'listings', to: '/dashboard?tab=listings', label: 'Миний зарлалууд', icon: FileText },
    { key: 'chat', to: '/chat', label: 'Мессеж', icon: MessageCircle, count: unreadChats, tone: 'red' },
    { key: 'profile', to: '/profile', label: 'Профайл', icon: User },
  ];
  return (
    <aside className="shrink-0 border-border bg-surface lg:min-h-[calc(100dvh-73px)] lg:w-[260px] lg:border-r">
      <p className="hidden px-4 pt-8 text-[11px] font-semibold uppercase tracking-wide text-muted lg:block">Эзэмшигчийн самбар</p>
      <nav className="flex gap-1 overflow-x-auto px-4 py-3 lg:flex-col lg:py-3">
        {items.map(({ key, to, label, icon: Icon, count, tone }) => {
          const active = current === key;
          return (
            <NavLink
              key={key}
              to={to}
              aria-current={active ? 'page' : undefined}
              className={`flex shrink-0 items-center gap-3 rounded-md px-3 py-2.5 text-[15px] ${active ? 'bg-primary-50 font-semibold text-primary' : 'text-text-2 hover:bg-surface-2'}`}
            >
              <Icon size={18} />
              <span className="flex-1 whitespace-nowrap">{label}</span>
              {!!count && (
                <span className={`rounded-full px-2 py-px text-[11px] font-bold text-surface ${tone === 'blue' ? 'bg-primary' : 'bg-danger'}`}>{count}</span>
              )}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}
