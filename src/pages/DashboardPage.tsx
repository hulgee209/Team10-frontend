import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, Clock, FileText, Inbox, Info, ListChecks, Plus, Send, X, type LucideIcon } from 'lucide-react';
import { getMyListings } from '@/api/listings';
import { qk } from '@/api/queryKeys';
import { getReceivedRequests, getSentRequests } from '@/api/rentalRequests';
import { LISTING_STATUSES, REQUEST_STATUSES, type ListingStatus, type MyStats, type RequestStatus } from '@/api/types';
import { getMyStats } from '@/api/users';
import { MyListingList } from '@/components/dashboard/MyListingList';
import { SideNav } from '@/components/dashboard/SideNav';
import { RequestList } from '@/components/dashboard/RequestList';
import { LinkButton } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Pagination } from '@/components/ui/Pagination';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatNumber } from '@/lib/format';
import { listingStatusLabel, requestStatusLabel } from '@/lib/labels';

type Tab = 'received' | 'sent' | 'listings';
const PAGE_SIZE = 10;

/**
 * 10 Эзэмшигчийн самбар + 14 илгээсэн хүсэлт.
 * Тоолуур: `GET /users/me/stats`. Ирсэн: `GET /rental-requests/received`, илгээсэн: `/sent`,
 * миний зарлалууд: `GET /listings/mine`. Таб, төлөв, хуудас нь URL-д (`?tab=sent&status=PENDING&page=2`).
 */
export default function DashboardPage() {
  const [sp] = useSearchParams();
  const tab: Tab = sp.get('tab') === 'sent' ? 'sent' : sp.get('tab') === 'listings' ? 'listings' : 'received';
  const stats = useQuery({ queryKey: qk.myStats, queryFn: getMyStats, staleTime: 30_000 });

  return (
    <div className="mx-auto flex w-full max-w-frame flex-col lg:flex-row">
      <SideNav stats={stats.data} />
      <div className="min-w-0 flex-1 px-4 pb-20 pt-8 sm:px-6 lg:px-10 lg:pt-10">
        {tab === 'received' && <ReceivedTab stats={stats.data} />}
        {tab === 'sent' && <SentTab stats={stats.data} />}
        {tab === 'listings' && <ListingsTab stats={stats.data} />}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ навигаци

function Header({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-[32px] font-bold tracking-display text-text">{title}</h1>
        <p className="mt-1 text-[15px] text-muted">{subtitle}</p>
      </div>
      <LinkButton to="/listings/new" variant="dark" icon={Plus}>
        Зарлал нийтлэх
      </LinkButton>
    </div>
  );
}

// ------------------------------------------------------------------ тоолуур

function StatCard({ label, value, note, icon: Icon, tone }: { label: string; value?: number; note: string; icon: LucideIcon; tone: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[15px] text-text-2">{label}</span>
        <span className={`flex h-9 w-9 items-center justify-center rounded-md ${tone}`}>
          <Icon size={18} />
        </span>
      </div>
      {value === undefined ? <Skeleton className="h-9 w-12" /> : <span className="text-[32px] font-bold leading-none text-text">{formatNumber(value)}</span>}
      <span className="text-xs text-subtle">{note}</span>
    </div>
  );
}

// ------------------------------------------------------------------ төлөвийн шүүлтүүр + хуудас (URL)

function useListParams<S extends string>(allowed: readonly S[]) {
  const [sp, setSp] = useSearchParams();
  const raw = sp.get('status');
  const status = allowed.includes(raw as S) ? (raw as S) : undefined;
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const update = (next: { status?: S; page?: number }) =>
    setSp((prev) => {
      const p = new URLSearchParams(prev);
      if ('status' in next) {
        if (next.status) p.set('status', next.status);
        else p.delete('status');
        p.delete('page');
      }
      if (next.page !== undefined) {
        if (next.page > 1) p.set('page', String(next.page));
        else p.delete('page');
      }
      return p;
    });
  return { status, page, update };
}

function StatusChips<S extends string>({
  statuses,
  labels,
  counts,
  value,
  onChange,
}: {
  statuses: readonly S[];
  labels: Record<S, string>;
  counts?: Record<S, number>;
  value?: S;
  onChange: (s?: S) => void;
}) {
  const total = counts ? Object.values<number>(counts).reduce((a, b) => a + b, 0) : undefined;
  return (
    <div className="flex flex-wrap gap-2">
      <Chip active={!value} onClick={() => onChange(undefined)} count={total}>
        Бүгд
      </Chip>
      {statuses.map((s) => (
        <Chip key={s} active={value === s} onClick={() => onChange(s)} count={counts?.[s]}>
          {labels[s]}
        </Chip>
      ))}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-6">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ ирсэн хүсэлт

function ReceivedTab({ stats }: { stats?: MyStats }) {
  const { status, page, update } = useListParams<RequestStatus>(REQUEST_STATUSES);
  const params = { status, page, limit: PAGE_SIZE };
  const list = useQuery({ queryKey: [...qk.receivedRequests(status), page], queryFn: () => getReceivedRequests(params), placeholderData: keepPreviousData });

  return (
    <div className="flex flex-col gap-8">
      <Header title="Ирсэн хүсэлт" subtitle="Таны зарлалууддаа ирсэн түрээсийн хүсэлтүүд" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Хүлээгдэж буй" value={stats?.received.PENDING} note="Хариу хүлээж байна" icon={Clock} tone="bg-warning-50 text-warning" />
        <StatCard label="Зөвшөөрсөн" value={stats?.received.APPROVED} note="Нийт" icon={Check} tone="bg-success-50 text-success" />
        <StatCard label="Татгалзсан" value={stats?.received.REJECTED} note="Нийт" icon={X} tone="bg-danger-50 text-danger" />
        <StatCard
          label="Идэвхтэй зарлал"
          value={stats?.listings.ACTIVE}
          note={stats ? `${formatNumber(stats.totalViews)} үзэлт` : '…'}
          icon={ListChecks}
          tone="bg-primary-50 text-primary"
        />
      </div>

      <section className="flex flex-col gap-4">
        <StatusChips statuses={REQUEST_STATUSES} labels={requestStatusLabel} counts={stats?.received} value={status} onChange={(s) => update({ status: s })} />
        {list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : list.isPending ? (
          <ListSkeleton />
        ) : !list.data.items.length ? (
          <EmptyState
            icon={Inbox}
            className="rounded-lg border border-dashed border-border-strong bg-surface"
            title={status ? `${requestStatusLabel[status]} хүсэлт алга` : 'Одоогоор хүсэлт ирээгүй байна'}
            description="Түрээсийн зарлалд хүсэлт ирэхэд энд харагдаж, мэдэгдэл ирнэ."
          />
        ) : (
          <div className={list.isPlaceholderData ? 'opacity-60' : ''}>
            <RequestList side="received" requests={list.data.items} />
            <Pagination className="mt-6" page={list.data.meta.page} totalPages={list.data.meta.totalPages} onChange={(p) => update({ page: p })} />
          </div>
        )}
        <p className="flex items-start gap-2.5 rounded-md bg-primary-50 px-4 py-3 text-[13px] text-primary">
          <Info size={16} className="mt-px shrink-0" />
          Нэг хүсэлтийг зөвшөөрөхөд зарлал «Түрээслэгдсэн» болж, тухайн зарлалын бусад хүлээгдэж буй хүсэлт автоматаар татгалзагдана.
        </p>
      </section>

      <MyListingsPreview />
    </div>
  );
}

function MyListingsPreview() {
  const query = useQuery({ queryKey: [...qk.myListings(), 'preview'], queryFn: () => getMyListings({ limit: 4 }) });
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-2xl font-bold tracking-snug text-text">Миний зарлалууд</h2>
        <Link to="/dashboard?tab=listings" className="flex items-center gap-1.5 text-sm font-semibold text-text-2 hover:text-primary">
          <ArrowRight size={16} /> Бүгдийг харах
        </Link>
      </div>
      <ListingsBody query={query} />
    </section>
  );
}

// ------------------------------------------------------------------ илгээсэн хүсэлт (14)

function SentTab({ stats }: { stats?: MyStats }) {
  const { status, page, update } = useListParams<RequestStatus>(REQUEST_STATUSES);
  const params = { status, page, limit: PAGE_SIZE };
  const list = useQuery({ queryKey: [...qk.sentRequests(status), page], queryFn: () => getSentRequests(params), placeholderData: keepPreviousData });

  return (
    <div className="flex flex-col gap-6">
      <Header title="Илгээсэн хүсэлт" subtitle="Таны илгээсэн түрээсийн хүсэлтүүд. Зөвшөөрөгдсөний дараа эзэмшигчийг үнэлж болно." />
      <StatusChips statuses={REQUEST_STATUSES} labels={requestStatusLabel} counts={stats?.sent} value={status} onChange={(s) => update({ status: s })} />
      {list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : list.isPending ? (
        <ListSkeleton />
      ) : !list.data.items.length ? (
        <EmptyState
          icon={Send}
          className="rounded-lg border border-dashed border-border-strong bg-surface"
          title={status ? `${requestStatusLabel[status]} хүсэлт алга` : 'Та хүсэлт илгээгээгүй байна'}
          description="Түрээсийн зарлалын дэлгэрэнгүй хуудаснаас «Түрээсийн хүсэлт илгээх» товчоор илгээнэ."
          action={
            <LinkButton to="/search?listingType=RENT" size="sm">
              Түрээсийн зарлал хайх
            </LinkButton>
          }
        />
      ) : (
        <div className={list.isPlaceholderData ? 'opacity-60' : ''}>
          <RequestList side="sent" requests={list.data.items} />
          <Pagination className="mt-6" page={list.data.meta.page} totalPages={list.data.meta.totalPages} onChange={(p) => update({ page: p })} />
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ миний зарлалууд

function ListingsTab({ stats }: { stats?: MyStats }) {
  const { status, page, update } = useListParams<ListingStatus>(LISTING_STATUSES);
  const query = useQuery({
    queryKey: [...qk.myListings(status), page],
    queryFn: () => getMyListings({ status, page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  return (
    <div className="flex flex-col gap-6">
      <Header title="Миний зарлалууд" subtitle={stats ? `Нийт ${formatNumber(stats.totalViews)} үзэлт` : 'Бүх төлөвийн зарлалууд, ноорог орно'} />
      <StatusChips statuses={LISTING_STATUSES} labels={listingStatusLabel} counts={stats?.listings} value={status} onChange={(s) => update({ status: s })} />
      <ListingsBody query={query} empty={status ? `${listingStatusLabel[status]} зарлал алга` : undefined} onPage={(p) => update({ page: p })} />
    </div>
  );
}

function ListingsBody({
  query,
  empty,
  onPage,
}: {
  query: ReturnType<typeof useQuery<Awaited<ReturnType<typeof getMyListings>>>>;
  empty?: string;
  onPage?: (p: number) => void;
}): ReactNode {
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  if (query.isPending) return <ListSkeleton />;
  if (!query.data.items.length) {
    return (
      <EmptyState
        icon={FileText}
        className="rounded-lg border border-dashed border-border-strong bg-surface"
        title={empty ?? 'Танд зарлал алга'}
        description="Зарлалаа үнэгүй нийтэлж, ирсэн хүсэлтүүдээ эндээс удирдана."
        action={
          <LinkButton to="/listings/new" size="sm" icon={Plus}>
            Зарлал нийтлэх
          </LinkButton>
        }
      />
    );
  }
  return (
    <div className={query.isPlaceholderData ? 'opacity-60' : ''}>
      <MyListingList listings={query.data.items} />
      {onPage && <Pagination className="mt-6" page={query.data.meta.page} totalPages={query.data.meta.totalPages} onChange={onPage} />}
    </div>
  );
}
