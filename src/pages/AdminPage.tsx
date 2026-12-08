import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, EyeOff, Eye, Lock, LockOpen, MessageSquareText, Search, ShieldCheck, Users } from 'lucide-react';
import {
  getAdminListings,
  getAdminReviews,
  getAdminStats,
  getAdminUsers,
  setReviewHidden,
  setUserBlocked,
} from '@/api/admin';
import { changeListingStatus } from '@/api/listings';
import { qk } from '@/api/queryKeys';
import type { AdminListing, AdminReview, AdminUser, ListingStatus } from '@/api/types';
import { LISTING_STATUSES } from '@/api/types';
import { useAuth } from '@/auth/useAuth';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useConfirm } from '@/components/ui/confirm-context';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/Field';
import { Pagination } from '@/components/ui/Pagination';
import { Segmented } from '@/components/ui/Segmented';
import { Skeleton } from '@/components/ui/Skeleton';
import { Stars } from '@/components/ui/Stars';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/toast-context';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatPrice, formatRelative } from '@/lib/format';
import { listingStatusLabel, listingStatusTone } from '@/lib/labels';

const PAGE_SIZE = 20;
type Tab = 'users' | 'listings' | 'reviews';
const TABS: Tab[] = ['users', 'listings', 'reviews'];

/**
 * ФШ-18 Админ удирдлага — зөвхөн ADMIN (`AdminRoute`).
 * Хэрэглэгч хаах, зарлал нуух, зохисгүй үнэлгээ нуух. API: `/admin/*`, зарлал нуух нь `PATCH /listings/:id/status`.
 */
export default function AdminPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.includes(params.get('tab') as Tab) ? (params.get('tab') as Tab) : 'users';
  const stats = useQuery({ queryKey: [...qk.admin, 'stats'], queryFn: getAdminStats });
  const s = stats.data;

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-8 sm:px-6 lg:py-12">
      <div className="flex items-center gap-3">
        <span className="flex rounded-lg bg-primary-50 p-2.5 text-primary">
          <ShieldCheck size={22} />
        </span>
        <div>
          <h1 className="text-[28px] font-bold tracking-snug text-text">Админ удирдлага</h1>
          <p className="text-sm text-muted">Хэрэглэгч хаах, зохисгүй зарлал болон үнэлгээг нуух</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Users} label="Хэрэглэгч" value={s?.users} note={s && `${s.blockedUsers} хаагдсан`} />
        <StatCard icon={Building2} label="Идэвхтэй зарлал" value={s?.listings.ACTIVE} note={s && `нийт ${Object.values(s.listings).reduce((a, b) => a + b, 0)}`} />
        <StatCard icon={EyeOff} label="Нуусан зарлал" value={s?.listings.INACTIVE} />
        <StatCard icon={MessageSquareText} label="Үнэлгээ" value={s?.reviews} note={s && `${s.hiddenReviews} нуусан`} />
      </div>

      <section className="rounded-xl border border-border bg-surface">
        <Tabs
          className="px-5 sm:px-6"
          value={tab}
          onChange={(t) => setParams(t === 'users' ? {} : { tab: t }, { replace: true })}
          tabs={[
            { value: 'users', label: 'Хэрэглэгчид' },
            { value: 'listings', label: 'Зарлалууд' },
            { value: 'reviews', label: 'Үнэлгээ' },
          ]}
        />
        {tab === 'users' && <UsersTab />}
        {tab === 'listings' && <ListingsTab />}
        {tab === 'reviews' && <ReviewsTab />}
      </section>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, note }: { icon: typeof Users; label: string; value?: number; note?: string | undefined }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <p className="flex items-center gap-2 text-sm text-muted">
        <Icon size={16} />
        {label}
      </p>
      {value === undefined ? <Skeleton className="mt-2 h-8 w-16" /> : <p className="mt-1 text-[28px] font-bold text-text">{value}</p>}
      {note && <p className="text-xs text-subtle">{note}</p>}
    </div>
  );
}

// ------------------------------------------------------------------ shared

/** Админ үйлдлийн дараа админы жагсаалт, тоолуур болон нийтийн өгөгдлийг шинэчилнэ. */
function useAdminMutation<V>(fn: (v: V) => Promise<unknown>, success: (v: V) => string) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: fn,
    onSuccess: (_d, v) => toast.success(success(v)),
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: qk.admin });
      void qc.invalidateQueries({ queryKey: qk.listings });
      void qc.invalidateQueries({ queryKey: ['users'] });
    },
  });
}

function SearchBox({ value, onSearch, placeholder }: { value: string; onSearch: (q: string) => void; placeholder: string }) {
  const [text, setText] = useState(value);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSearch(text.trim());
  };
  return (
    <form onSubmit={submit} className="flex min-w-0 flex-1 gap-2 sm:max-w-[420px]">
      <Input
        containerClassName="flex-1"
        aria-label="Хайх"
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        leading={<Search size={16} />}
      />
      <Button type="submit" variant="secondary">
        Хайх
      </Button>
    </form>
  );
}

/** Таб бүрийн шүүлтүүр, хуудаслалт — хуудасны дотоод төлөв (табаа солиход шинэчлэгдэнэ). */
function useListState<F extends string>(initial: F) {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<F>(initial);
  const [page, setPage] = useState(1);
  return {
    q,
    filter,
    page,
    setPage,
    search: (v: string) => {
      setQ(v);
      setPage(1);
    },
    setFilter: (f: F) => {
      setFilter(f);
      setPage(1);
    },
  };
}

function ListBody<T>({
  query,
  empty,
  render,
  page,
  setPage,
}: {
  query: ReturnType<typeof useQuery<{ items: T[]; meta: { totalPages: number } }>>;
  empty: string;
  render: (item: T) => ReactNode;
  page: number;
  setPage: (p: number) => void;
}) {
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data) {
    return (
      <div className="flex flex-col gap-3 p-6">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }
  if (query.data.items.length === 0) return <EmptyState icon={Search} title={empty} />;
  return (
    <>
      <ul className={`divide-y divide-border border-t border-border ${query.isPlaceholderData ? 'opacity-60' : ''}`}>
        {query.data.items.map(render)}
      </ul>
      {query.data.meta.totalPages > 1 && (
        <Pagination className="border-t border-border px-6 py-4" page={page} totalPages={query.data.meta.totalPages} onChange={setPage} />
      )}
    </>
  );
}

// ------------------------------------------------------------------ users

function UsersTab() {
  const list = useListState<'all' | 'blocked' | 'active'>('all');
  const { user: me } = useAuth();
  const confirm = useConfirm();
  const query = useQuery({
    queryKey: [...qk.admin, 'users', list.q, list.filter, list.page],
    queryFn: () =>
      getAdminUsers({
        q: list.q || undefined,
        blocked: list.filter === 'all' ? undefined : list.filter === 'blocked',
        page: list.page,
        limit: PAGE_SIZE,
      }),
    placeholderData: keepPreviousData,
  });
  const block = useAdminMutation(
    ({ id, blocked }: { id: number; blocked: boolean; name: string }) => setUserBlocked(id, blocked),
    ({ blocked, name }) => (blocked ? `${name}-г хаалаа` : `${name}-г нээлээ`),
  );

  const toggle = async (u: AdminUser) => {
    const blocked = !u.blockedAt;
    const ok = await confirm(
      blocked
        ? {
            title: `${u.fullName}-г хаах уу?`,
            message: 'Хаагдсан хэрэглэгч нэвтэрч, систем ашиглах боломжгүй болно. Дараа нь дахин нээж болно.',
            confirmLabel: 'Хаах',
            danger: true,
          }
        : { title: `${u.fullName}-г нээх үү?`, confirmLabel: 'Нээх' },
    );
    if (ok) block.mutate({ id: u.id, blocked, name: u.fullName });
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:px-6">
        <SearchBox value={list.q} onSearch={list.search} placeholder="Нэр, имэйл, утас" />
        <Segmented
          size="sm"
          value={list.filter}
          onChange={list.setFilter}
          options={[
            { value: 'all', label: 'Бүгд' },
            { value: 'active', label: 'Идэвхтэй' },
            { value: 'blocked', label: 'Хаагдсан' },
          ]}
          aria-label="Төлөв"
        />
      </div>
      <ListBody
        query={query}
        empty="Хэрэглэгч олдсонгүй"
        page={list.page}
        setPage={list.setPage}
        render={(u: AdminUser) => (
          <li key={u.id} className={`flex flex-wrap items-center gap-4 px-5 py-4 sm:px-6 ${u.blockedAt ? 'bg-danger-50/40' : ''}`}>
            <Avatar name={u.fullName} url={u.avatarUrl} size={40} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2">
                <Link to={`/users/${u.id}`} className="truncate text-[15px] font-semibold text-text hover:text-primary hover:underline">
                  {u.fullName}
                </Link>
                {u.role === 'ADMIN' && <Badge tone="blue">Админ</Badge>}
                {u.blockedAt && <Badge tone="red">Хаагдсан</Badge>}
              </p>
              <p className="truncate text-[13px] text-muted">
                {u.email}
                {u.phone && ` · ${u.phone}`}
              </p>
            </div>
            <div className="text-right text-[13px] text-muted">
              <p>{u.listingsCount} зарлал</p>
              <p className="text-xs text-subtle">Бүртгүүлсэн {formatDate(u.createdAt)}</p>
            </div>
            {u.role !== 'ADMIN' && u.id !== me?.id ? (
              <Button
                size="sm"
                variant={u.blockedAt ? 'secondary' : 'danger'}
                icon={u.blockedAt ? LockOpen : Lock}
                loading={block.isPending && block.variables?.id === u.id}
                onClick={() => void toggle(u)}
                className="w-[96px]"
              >
                {u.blockedAt ? 'Нээх' : 'Хаах'}
              </Button>
            ) : (
              <span className="w-[96px]" />
            )}
          </li>
        )}
      />
    </div>
  );
}

// ------------------------------------------------------------------ listings

function ListingsTab() {
  const list = useListState<ListingStatus | 'all'>('all');
  const confirm = useConfirm();
  const query = useQuery({
    queryKey: [...qk.admin, 'listings', list.q, list.filter, list.page],
    queryFn: () =>
      getAdminListings({
        q: list.q || undefined,
        status: list.filter === 'all' ? undefined : list.filter,
        page: list.page,
        limit: PAGE_SIZE,
      }),
    placeholderData: keepPreviousData,
  });
  const hide = useAdminMutation(
    (l: AdminListing) => changeListingStatus(l.id, 'INACTIVE'),
    (l) => `«${l.title}» зарлалыг нуулаа`,
  );

  const onHide = async (l: AdminListing) => {
    const ok = await confirm({
      title: 'Зарлалыг нуух уу?',
      message: `«${l.title}» хайлт, газрын зураг дээр харагдахаа болино. Эзэмшигч нь дахин нийтэлж болно.`,
      confirmLabel: 'Нуух',
      danger: true,
    });
    if (ok) hide.mutate(l);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:px-6">
        <SearchBox value={list.q} onSearch={list.search} placeholder="Гарчиг, хаяг" />
        <Segmented
          size="sm"
          value={list.filter}
          onChange={list.setFilter}
          options={[
            { value: 'all', label: 'Бүгд' },
            ...LISTING_STATUSES.filter((st) => st !== 'DRAFT').map((st) => ({ value: st, label: listingStatusLabel[st] })),
          ]}
          aria-label="Төлөв"
        />
      </div>
      <ListBody
        query={query}
        empty="Зарлал олдсонгүй"
        page={list.page}
        setPage={list.setPage}
        render={(l: AdminListing) => {
          const price = l.listingType === 'RENT' ? l.monthlyRent : l.salePrice;
          return (
            <li key={l.id} className="flex flex-wrap items-center gap-4 px-5 py-4 sm:px-6">
              <Link to={`/listings/${l.id}`} className="h-14 w-20 shrink-0 overflow-hidden rounded-md bg-surface-2">
                {l.coverUrl && <img src={l.coverUrl} alt="" className="h-full w-full object-cover" />}
              </Link>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <Link to={`/listings/${l.id}`} className="truncate text-[15px] font-semibold text-text hover:text-primary hover:underline">
                    {l.title}
                  </Link>
                  <Badge tone={listingStatusTone[l.status]}>{listingStatusLabel[l.status]}</Badge>
                </p>
                <p className="truncate text-[13px] text-muted">
                  <Link to={`/users/${l.owner.id}`} className="hover:text-primary hover:underline">
                    {l.owner.fullName}
                  </Link>
                  {l.owner.blockedAt && <span className="text-danger"> (хаагдсан)</span>}
                  {' · '}
                  {price !== null ? `${formatPrice(price)}${l.listingType === 'RENT' ? '/сар' : ''}` : 'Үнэ тохирно'}
                  {' · '}
                  {l.viewCount} үзэлт · {formatRelative(l.createdAt)}
                </p>
              </div>
              {l.status === 'ACTIVE' ? (
                <Button
                  size="sm"
                  variant="danger"
                  icon={EyeOff}
                  loading={hide.isPending && hide.variables?.id === l.id}
                  onClick={() => void onHide(l)}
                  className="w-[96px]"
                >
                  Нуух
                </Button>
              ) : (
                <span className="w-[96px]" />
              )}
            </li>
          );
        }}
      />
    </div>
  );
}

// ------------------------------------------------------------------ reviews

function ReviewsTab() {
  const list = useListState<'all' | 'visible' | 'hidden'>('all');
  const query = useQuery({
    queryKey: [...qk.admin, 'reviews', list.filter, list.page],
    queryFn: () =>
      getAdminReviews({
        hidden: list.filter === 'all' ? undefined : list.filter === 'hidden',
        page: list.page,
        limit: PAGE_SIZE,
      }),
    placeholderData: keepPreviousData,
  });
  const toggle = useAdminMutation(
    (r: AdminReview) => setReviewHidden(r.id, !r.hiddenAt),
    (r) => (r.hiddenAt ? 'Үнэлгээг дахин харууллаа' : 'Үнэлгээг нууллаа'),
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-end gap-3 p-5 sm:px-6">
        <Segmented
          size="sm"
          value={list.filter}
          onChange={list.setFilter}
          options={[
            { value: 'all', label: 'Бүгд' },
            { value: 'visible', label: 'Харагдаж буй' },
            { value: 'hidden', label: 'Нуусан' },
          ]}
          aria-label="Төлөв"
        />
      </div>
      <ListBody
        query={query}
        empty="Үнэлгээ олдсонгүй"
        page={list.page}
        setPage={list.setPage}
        render={(r: AdminReview) => (
          <li key={r.id} className={`flex flex-wrap items-start gap-4 px-5 py-4 sm:px-6 ${r.hiddenAt ? 'bg-surface-2/60' : ''}`}>
            <Avatar name={r.author.fullName} url={r.author.avatarUrl} size={36} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <Link to={`/users/${r.author.id}`} className="font-semibold text-text hover:text-primary hover:underline">
                  {r.author.fullName}
                </Link>
                <span className="text-muted">→</span>
                <Link to={`/users/${r.targetUser.id}`} className="font-semibold text-text hover:text-primary hover:underline">
                  {r.targetUser.fullName}
                </Link>
                <Stars value={r.rating} size={13} />
                <span className="text-xs text-subtle">{formatRelative(r.createdAt)}</span>
                {r.hiddenAt && <Badge tone="amber">Нуусан</Badge>}
              </p>
              <p className={`mt-1 break-words text-sm ${r.comment ? 'text-text-2' : 'italic text-subtle'}`}>{r.comment || 'Сэтгэгдэлгүй'}</p>
            </div>
            <Button
              size="sm"
              variant={r.hiddenAt ? 'secondary' : 'danger'}
              icon={r.hiddenAt ? Eye : EyeOff}
              loading={toggle.isPending && toggle.variables?.id === r.id}
              onClick={() => toggle.mutate(r)}
              className="w-[110px]"
            >
              {r.hiddenAt ? 'Харуулах' : 'Нуух'}
            </Button>
          </li>
        )}
      />
    </div>
  );
}
