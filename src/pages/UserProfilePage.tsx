import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Building2, CalendarDays, Pencil, Star } from 'lucide-react';
import { searchListings } from '@/api/listings';
import { qk } from '@/api/queryKeys';
import { getUser } from '@/api/users';
import { useAuth } from '@/auth/useAuth';
import { ListingCard, ListingCardSkeleton } from '@/components/listing/ListingCard';
import { ReviewsCard } from '@/components/profile/ReviewsCard';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Pagination } from '@/components/ui/Pagination';
import { Skeleton } from '@/components/ui/Skeleton';
import { Stars } from '@/components/ui/Stars';
import { buttonClass } from '@/components/ui/button-styles';
import { formatDate } from '@/lib/format';
import NotFoundPage from './NotFoundPage';

const LISTINGS_PER_PAGE = 6;

/**
 * Нийтийн профайл (UC-11/12) — 🔓 `GET /users/:id`, `GET /users/:id/reviews`,
 * эзэмшигчийн идэвхтэй зарлалууд `GET /listings?ownerId=:id`.
 */
export default function UserProfilePage() {
  const id = Number(useParams().id);
  const valid = Number.isInteger(id) && id > 0;
  const { user: me } = useAuth();
  const [page, setPage] = useState(1);

  const profile = useQuery({ queryKey: qk.user(id), queryFn: () => getUser(id), enabled: valid });
  const listings = useQuery({
    queryKey: [...qk.listings, 'owner', id, page],
    queryFn: () => searchListings({ ownerId: id, page, limit: LISTINGS_PER_PAGE }),
    enabled: valid,
    placeholderData: keepPreviousData,
  });

  if (!valid) return <NotFoundPage />;
  if (profile.error) {
    return (
      <div className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6">
        <ErrorState error={profile.error} onRetry={() => void profile.refetch()} />
      </div>
    );
  }

  const p = profile.data;
  const isMe = me?.id === id;

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-8 sm:px-6 lg:py-12">
      <section className="flex flex-col gap-5 rounded-xl border border-border bg-surface p-6 sm:flex-row sm:items-center sm:p-8">
        {p ? <Avatar name={p.fullName} url={p.avatarUrl} size={96} /> : <Skeleton className="h-24 w-24 rounded-full" />}
        <div className="min-w-0 flex-1">
          {p ? (
            <>
              <h1 className="break-words text-[28px] font-bold tracking-snug text-text">{p.fullName}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-text-2">
                <span className="flex items-center gap-1.5">
                  {p.rating.average !== null ? (
                    <>
                      <Stars value={Math.round(p.rating.average)} size={14} />
                      <span className="font-semibold text-text">{p.rating.average}</span>
                      <span className="text-muted">({p.rating.count} үнэлгээ)</span>
                    </>
                  ) : (
                    <>
                      <Star size={15} className="text-subtle" />
                      <span className="text-muted">Үнэлгээгүй</span>
                    </>
                  )}
                </span>
                <span className="flex items-center gap-1.5">
                  <Building2 size={15} className="text-muted" />
                  {p.activeListings} идэвхтэй зарлал
                </span>
                <span className="flex items-center gap-1.5">
                  <CalendarDays size={15} className="text-muted" />
                  {formatDate(p.createdAt).slice(0, 7)}-оос хойш
                </span>
              </div>
              {p.bio && <p className="mt-3 max-w-[720px] whitespace-pre-line break-words text-[15px] text-text-2">{p.bio}</p>}
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-7 w-56" />
              <Skeleton className="h-4 w-80 max-w-full" />
            </div>
          )}
        </div>
        {isMe && (
          <Link to="/profile" className={buttonClass('secondary', 'sm')}>
            <Pencil size={16} />
            Профайлаа засах
          </Link>
        )}
      </section>

      <section className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-lg font-bold text-text">
          Идэвхтэй зарлалууд{listings.data ? ` (${listings.data.meta.total})` : ''}
        </h2>
        {listings.error ? (
          <ErrorState className="mt-4" error={listings.error} onRetry={() => void listings.refetch()} />
        ) : !listings.data ? (
          <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <ListingCardSkeleton key={i} />
            ))}
          </div>
        ) : listings.data.items.length === 0 ? (
          <EmptyState icon={Building2} title="Идэвхтэй зарлал алга" description="Энэ хэрэглэгч одоогоор зарлал нийтлээгүй байна." />
        ) : (
          <>
            <div className={`mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 ${listings.isPlaceholderData ? 'opacity-60' : ''}`}>
              {listings.data.items.map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </div>
            {listings.data.meta.totalPages > 1 && (
              <Pagination className="mt-6" page={page} totalPages={listings.data.meta.totalPages} onChange={setPage} />
            )}
          </>
        )}
      </section>

      <ReviewsCard userId={id} title="Авсан үнэлгээ" />
    </div>
  );
}
