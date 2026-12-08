import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import type { Paged } from '@/api/client';
import { Bookmark, Columns3, Heart, Search, Trash2 } from 'lucide-react';
import { getFavorites } from '@/api/favorites';
import { searchListings } from '@/api/listings';
import { qk } from '@/api/queryKeys';
import { deleteSavedSearch, getSavedSearches } from '@/api/savedSearches';
import type { District, FavoriteItem, ListingType, SavedSearch } from '@/api/types';
import { ListingCard, ListingCardSkeleton } from '@/components/listing/ListingCard';
import { Button, LinkButton } from '@/components/ui/Button';
import { useConfirm } from '@/components/ui/confirm-context';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Pagination } from '@/components/ui/Pagination';
import { Segmented } from '@/components/ui/Segmented';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/toast-context';
import { useFavoriteToggle } from '@/hooks/useFavorite';
import { useAmenities, useDistricts } from '@/hooks/useLookups';
import { COMPARE_MIN, useCompareItems } from '@/lib/compareStore';
import { designPhotos } from '@/lib/designPhotos';
import { errorMessage } from '@/lib/errors';
import { listingTypeLabel, propertyTypeLabel } from '@/lib/labels';
import { PRICE_RANGES, priceRangeIndex, toSearchString } from '@/lib/searchParams';
import { formatNumber, formatPriceShort } from '@/lib/format';

type Tab = 'listings' | 'searches';

/**
 * 06 Хадгалсан зарлал, хайлт — `GET /favorites` (хуудаслалттай), `DELETE /favorites/:listingId`;
 * `GET /saved-searches`, `DELETE /saved-searches/:id`. «Нээх» нь `filters`-ийг `/search?…` болгоно.
 */
export default function SavedPage() {
  const [sp, setSp] = useSearchParams();
  const tab: Tab = sp.get('tab') === 'searches' ? 'searches' : 'listings';
  const page = Math.max(1, Number(sp.get('page')) || 1);

  const favorites = useQuery({ queryKey: [...qk.favorites, page], queryFn: () => getFavorites(page, 20), placeholderData: keepPreviousData });
  const searches = useQuery({ queryKey: qk.savedSearches, queryFn: getSavedSearches });

  return (
    <div className="mx-auto w-full max-w-frame px-4 pb-20 pt-10 sm:px-6 xl:px-page">
      <h1 className="text-[32px] font-bold tracking-display text-text">Хадгалсан</h1>
      <p className="mt-1 text-[15px] text-muted">Таалагдсан зарлал болон хадгалсан хайлтууд</p>

      <Tabs
        className="mt-6"
        value={tab}
        onChange={(t) => setSp(t === 'listings' ? {} : { tab: t })}
        tabs={[
          { value: 'listings', label: 'Хадгалсан зарлал', count: favorites.data?.meta.total },
          { value: 'searches', label: 'Хадгалсан хайлт', count: searches.data?.length },
        ]}
      />

      {tab === 'listings' ? (
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
          <FavoritesPane query={favorites} onPage={(p) => setSp(p > 1 ? { page: String(p) } : {})} />
          <aside className="hidden lg:block">
            <h2 className="mb-4 text-xl font-bold tracking-snug text-text">Хадгалсан хайлт</h2>
            <SearchesList query={searches} compact />
          </aside>
        </div>
      ) : (
        <div className="mt-8">
          <SearchesList query={searches} />
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ хадгалсан зарлал

function FavoritesPane({ query, onPage }: { query: UseQueryResult<Paged<FavoriteItem>>; onPage: (p: number) => void }) {
  const [type, setType] = useState<ListingType | 'ALL'>('ALL');
  const toggleFavorite = useFavoriteToggle();
  const compareCount = useCompareItems().length;
  const { data, isPending, isError, error, refetch } = query;

  const items = data?.items.filter((l) => type === 'ALL' || l.listingType === type) ?? [];

  return (
    <section className="min-w-0">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={type}
          onChange={setType}
          options={[{ value: 'ALL', label: 'Бүгд' }, { value: 'RENT', label: listingTypeLabel.RENT }, { value: 'SALE', label: listingTypeLabel.SALE }]}
        />
        <LinkButton
          to="/compare"
          size="sm"
          icon={Columns3}
          aria-disabled={compareCount < COMPARE_MIN}
          className={compareCount < COMPARE_MIN ? 'pointer-events-none opacity-50' : ''}
        >
          Сонгосныг харьцуулах ({compareCount})
        </LinkButton>
      </div>

      {isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : isPending ? (
        <div className="grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <ListingCardSkeleton key={i} />
          ))}
        </div>
      ) : !items.length ? (
        <EmptyState
          icon={Heart}
          title={data.items.length ? 'Энэ төрлийн хадгалсан зарлал алга' : 'Хадгалсан зарлал алга'}
          description="Зарлал дээрх ♥ товчийг дарж хадгална."
          action={<LinkButton to="/search" size="sm" icon={Search}>Зарлал хайх</LinkButton>}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2">
            {items.map((l) => (
              <ListingCard key={l.id} listing={l} isFavorite onToggleFavorite={toggleFavorite} />
            ))}
          </div>
          <Pagination className="mt-10" page={data.meta.page} totalPages={data.meta.totalPages} onChange={onPage} />
        </>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ хадгалсан хайлт

const SEARCH_PHOTOS = [designPhotos.city2, designPhotos.city4, designPhotos.city3, designPhotos.city1, designPhotos.night];

function SearchesList({ query, compact }: { query: UseQueryResult<SavedSearch[]>; compact?: boolean }) {
  const { data, isPending, isError, error, refetch } = query;
  if (isError) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (isPending) return <div className="h-64 animate-pulse rounded-lg bg-surface-2" />;
  if (!data.length)
    return (
      <EmptyState
        icon={Bookmark}
        title="Хадгалсан хайлт алга"
        description="Хайлтын хуудасны «Хайлт хадгалах» товчоор шүүлтүүрээ хадгална."
        className="rounded-lg border border-dashed border-border-strong"
      />
    );
  return (
    <ul className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'}`}>
      {data.map((s, i) => (
        <li key={s.id}>
          <SavedSearchCard search={s} photo={SEARCH_PHOTOS[i % SEARCH_PHOTOS.length]} />
        </li>
      ))}
    </ul>
  );
}

function SavedSearchCard({ search, photo }: { search: SavedSearch; photo: string }) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const toast = useToast();
  const qc = useQueryClient();
  const { data: districts = [] } = useDistricts();
  const { data: amenities = [] } = useAmenities();

  // Хайлтад тохирох одоогийн зарлалын тоо (backend-д «шинэ зарлал»-ын тоо байхгүй).
  const countQuery = { ...search.filters, limit: 1 };
  const { data: count } = useQuery({
    queryKey: qk.listingSearch(countQuery),
    queryFn: () => searchListings(countQuery),
    select: (d) => d.meta.total,
    staleTime: 5 * 60_000,
  });

  const remove = useMutation({
    mutationFn: () => deleteSavedSearch(search.id),
    onSuccess: () => {
      toast.success('Хадгалсан хайлт устгагдлаа');
      void qc.invalidateQueries({ queryKey: qk.savedSearches });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const onDelete = async () => {
    if (await confirm({ title: 'Хайлтыг устгах уу?', message: `«${search.name}» хадгалсан хайлт устна.`, confirmLabel: 'Устгах', danger: true })) {
      remove.mutate();
    }
  };

  return (
    <article className="overflow-hidden rounded-lg border border-border bg-surface">
      <div className="relative h-[110px]">
        <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover" />
        {count !== undefined && (
          <span className="absolute left-3 top-3 rounded-full bg-surface px-2.5 py-[3px] text-xs font-semibold text-primary">
            {formatNumber(count)} зарлал
          </span>
        )}
      </div>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[17px] font-semibold text-text">{search.name}</h3>
          <button type="button" onClick={onDelete} disabled={remove.isPending} aria-label="Устгах" className="rounded-sm p-1 text-muted hover:bg-danger-50 hover:text-danger">
            <Trash2 size={16} />
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {filterChips(search, districts, amenities.map((a) => ({ id: a.id, name: a.name }))).map((c) => (
            <span key={c} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium text-text-2">
              {c}
            </span>
          ))}
        </div>
        <Button variant="soft" size="sm" icon={Search} onClick={() => navigate(`/search${toSearchString(search.filters)}`)}>
          Хайлтыг нээх
        </Button>
      </div>
    </article>
  );
}

function filterChips(s: SavedSearch, districts: District[], amenities: { id: number; name: string }[]) {
  const f = s.filters;
  const chips: string[] = [];
  if (f.listingType) chips.push(listingTypeLabel[f.listingType]);
  if (f.propertyType) chips.push(propertyTypeLabel[f.propertyType]);
  (f.districtIds ?? []).forEach((id) => {
    const d = districts.find((x) => x.id === id);
    if (d) chips.push(d.name);
  });
  if (f.minPrice || f.maxPrice) {
    const type = f.listingType ?? 'RENT';
    const idx = priceRangeIndex(type, f.minPrice, f.maxPrice);
    if (idx >= 0) chips.push(PRICE_RANGES[type][idx].label);
    else if (f.minPrice && f.maxPrice) chips.push(`${formatPriceShort(f.minPrice)}–${formatPriceShort(f.maxPrice)} ₮`);
    else if (f.maxPrice) chips.push(`≤ ${formatPriceShort(f.maxPrice)} ₮`);
    else if (f.minPrice) chips.push(`≥ ${formatPriceShort(f.minPrice)} ₮`);
  }
  if (f.rooms) chips.push(`${f.rooms}+ өрөө`);
  (f.amenityIds ?? []).forEach((id) => {
    const a = amenities.find((x) => x.id === id);
    if (a) chips.push(a.name);
  });
  if (!chips.length) chips.push('Бүх зарлал');
  return chips;
}
