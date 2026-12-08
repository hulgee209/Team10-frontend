import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessagesSquare, Search } from 'lucide-react';
import type { Conversation } from '@/api/types';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Segmented } from '@/components/ui/Segmented';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatChatTime } from '@/lib/format';

type Filter = 'all' | 'OWNER' | 'CLIENT';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Бүгд' },
  { value: 'OWNER', label: 'Миний зарлалуудад' },
  { value: 'CLIENT', label: 'Миний асуусан' },
];

interface Props {
  conversations: Conversation[] | undefined;
  error: unknown;
  onRetry: () => void;
  activeId?: number;
  myId: number;
}

/** Зүүн багана: хайлт (нэр, зарлал), «Бүгд / Миний зарлалуудад / Миний асуусан», чатын жагсаалт. */
export function ConversationList({ conversations, error, onRetry, activeId, myId }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (conversations ?? []).filter(
      (c) =>
        (filter === 'all' || c.myRole === filter) &&
        (!q || c.otherUser.fullName.toLowerCase().includes(q) || c.listing.title.toLowerCase().includes(q)),
    );
  }, [conversations, filter, query]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-col gap-4 px-5 pb-4 pt-6">
        <h1 className="text-2xl font-bold tracking-snug text-text">Мессеж</h1>
        <label className="flex items-center gap-2.5 rounded-full bg-surface-2 px-4 py-2.5 focus-within:ring-2 focus-within:ring-primary-100">
          <Search size={18} className="shrink-0 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Нэр, зарлалаар хайх"
            aria-label="Чат хайх"
            className="w-full bg-transparent text-sm text-text outline-none placeholder:text-subtle"
          />
        </label>
        <Segmented value={filter} onChange={setFilter} options={FILTERS} size="sm" aria-label="Чатын төрөл" className="self-start" />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {error ? (
          <ErrorState error={error} onRetry={onRetry} />
        ) : !conversations ? (
          <ListSkeleton />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={MessagesSquare}
            title={conversations.length === 0 ? 'Чат алга' : 'Илэрц олдсонгүй'}
            description={conversations.length === 0 ? 'Зарлалын хуудаснаас «Эзэмшигчтэй чатлах» дарж эхлүүлнэ.' : undefined}
          />
        ) : (
          <ul>
            {visible.map((c) => (
              <ConversationItem key={c.id} conversation={c} active={c.id === activeId} myId={myId} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function ConversationItem({ conversation: c, active, myId }: { conversation: Conversation; active: boolean; myId: number }) {
  const unread = c.unreadCount > 0;
  const last = c.lastMessage;
  return (
    <li>
      <Link
        to={`/chat/${c.id}`}
        aria-current={active ? 'page' : undefined}
        className={`flex gap-3 px-5 py-3.5 transition-colors ${active ? 'bg-primary-50' : 'hover:bg-surface-2'}`}
      >
        <Avatar name={c.otherUser.fullName} url={c.otherUser.avatarUrl} size={46} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="truncate text-[15px] font-semibold text-text">{c.otherUser.fullName}</span>
            <span className="ml-auto shrink-0 text-xs text-subtle">{formatChatTime(c.lastMessageAt ?? c.createdAt)}</span>
          </span>
          <span className="block truncate text-xs text-muted">
            {c.listing.title}
            {c.myRole === 'OWNER' && ' · таны зарлал'}
          </span>
          <span className="mt-0.5 flex items-center gap-2">
            <span className={`truncate text-[13px] ${unread ? 'font-semibold text-text' : 'text-muted'}`}>
              {last ? `${last.senderId === myId ? 'Та: ' : ''}${last.body}` : 'Мессеж алга'}
            </span>
            {unread && (
              <span className="ml-auto shrink-0 rounded-full bg-primary px-1.5 py-px text-[11px] font-bold text-surface">
                {c.unreadCount > 99 ? '99+' : c.unreadCount}
              </span>
            )}
          </span>
        </span>
      </Link>
    </li>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-1 px-5">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex gap-3 py-3">
          <Skeleton className="h-[46px] w-[46px] rounded-full" />
          <div className="flex flex-1 flex-col gap-2 pt-1">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
