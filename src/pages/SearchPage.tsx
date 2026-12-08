import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Check, ChevronDown, List, Map as MapIcon, RefreshCw, SearchX, X } from 'lucide-react';
import { getMapPoints, searchListings } from '@/api/listings';
import { qk } from '@/api/queryKeys';
import type { ListingQuery, ListingSort, MapBounds } from '@/api/types';
import { ListingCard, ListingCardSkeleton } from '@/components/listing/ListingCard';
import { BaseMap } from '@/components/map/BaseMap';
import { UB_CENTER } from '@/components/map/geo';
import { ListingPopup } from '@/components/map/ListingPopup';
import { PriceMarker } from '@/components/map/PriceMarker';
import { FilterBar } from '@/components/search/FilterBar';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Pagination } from '@/components/ui/Pagination';
import { Popover } from '@/components/ui/Popover';
import { useFavoriteToggle } from '@/hooks/useFavorite';
import { useListingQuery } from '@/hooks/useListingQuery';
import { useDistricts } from '@/hooks/useLookups';
import { formatNumber, formatPriceShort, listingPrice } from '@/lib/format';
import { propertyTypeLabel, sortLabel, toOptions } from '@/lib/labels';
import { toSavedFilters } from '@/lib/searchParams';

const PAGE_SIZE = 20;
const BOUND_KEYS = ['minLat', 'maxLat', 'minLng', 'maxLng'] as const;

/**
 * 01 Хайлтын үр дүн — 🔓 `GET /listings` (шүүлтүүр URL-д), баруун талд 🔓 `GET /listings/map`.
 * «Энэ бүсэд хайх» нь газрын зургийн одоогийн bounds-ийг жагсаалтын query-д нэмнэ.
 */
export default function SearchPage() {
  const { query, update } = useListingQuery();
  const [sp, setSp] = useSearchParams();
  const urlBounds = readBounds(sp);
  const toggleFavorite = useFavoriteToggle();
  const [hovered, setHovered] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [viewBounds, setViewBounds] = useState<MapBounds | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');

  const listQuery: ListingQuery & Partial<MapBounds> = { ...query, ...urlBounds, page: query.page ?? 1, limit: PAGE_SIZE };
  const list = useQuery({
    queryKey: qk.listingSearch(listQuery),
    queryFn: () => searchListings(listQuery),
    placeholderData: keepPreviousData,
  });

  const filters = toMapFilters(query);
  const mapQuery = viewBounds ? { ...filters, ...viewBounds } : null;
  const points = useQuery({
    queryKey: qk.listingMap(mapQuery ?? {}),
    queryFn: () => getMapPoints(mapQuery!),
    enabled: !!mapQuery,
    placeholderData: keepPreviousData,
  });

  const selectedPoint = points.data?.find((p) => p.id === selected);

  const searchHere = () => {
    if (!viewBounds) return;
    setSp((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('page');
      BOUND_KEYS.forEach((k) => next.set(k, String(viewBounds[k])));
      return next;
    });
  };
  const clearArea = () =>
    setSp((prev) => {
      const next = new URLSearchParams(prev);
      BOUND_KEYS.forEach((k) => next.delete(k));
      return next;
    });

  const total = list.data?.meta.total;

  return (
    <div className="flex h-[calc(100dvh-73px)] flex-col">
      <FilterBar query={query} update={update} />

      {/* isolate: газрын зургийн z-[1000] давхаргууд шүүлтүүрийн dropdown-ыг дарахгүй */}
      <div className="relative isolate flex min-h-0 flex-1">
        {/* ------------------------------------------------ жагсаалт */}
        <section
          className={`min-h-0 w-full overflow-y-auto px-4 pb-28 pt-7 sm:px-6 lg:block lg:w-[52%] lg:pl-6 xl:w-[760px] xl:pl-page xl:pr-7 ${mobileView === 'map' ? 'hidden' : ''}`}
        >
          <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
            <div>
              <Title query={query} />
              <p className="mt-0.5 text-[13px] text-muted">
                {total !== undefined ? `${formatNumber(total)} зарлал` : 'Ачаалж байна…'}
                {points.data && ` · газрын зургийн бүсэд ${formatNumber(points.data.length)}`}
              </p>
            </div>
            <SortMenu value={query.sort ?? 'newest'} onChange={(sort) => update({ sort })} />
          </div>

          {urlBounds && (
            <button
              type="button"
              onClick={clearArea}
              className="mb-5 inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1.5 text-[13px] font-semibold text-primary hover:bg-primary-100"
            >
              Газрын зургийн сонгосон бүсээр <X size={14} />
            </button>
          )}

          {list.isError ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : list.isPending ? (
            <div className="grid grid-cols-1 gap-x-5 gap-y-10 sm:grid-cols-2">
              {Array.from({ length: 6 }, (_, i) => (
                <ListingCardSkeleton key={i} />
              ))}
            </div>
          ) : !list.data.items.length ? (
            <EmptyState
              icon={SearchX}
              title="Тохирох зарлал олдсонгүй"
              description="Шүүлтүүрээ өөрчилж, эсвэл газрын зургийн бүсээ томруулж үзнэ үү."
              action={
                <Button variant="secondary" size="sm" onClick={() => setSp(query.listingType ? { listingType: query.listingType } : {})}>
                  Шүүлтүүр цэвэрлэх
                </Button>
              }
            />
          ) : (
            <>
              <div className={`grid grid-cols-1 gap-x-5 gap-y-10 sm:grid-cols-2 ${list.isPlaceholderData ? 'opacity-60' : ''}`}>
                {list.data.items.map((l) => (
                  <ListingCard
                    key={l.id}
                    listing={l}
                    isFavorite={l.isFavorite}
                    onToggleFavorite={toggleFavorite}
                    onHover={setHovered}
                    highlighted={selected === l.id}
                  />
                ))}
              </div>
              <Pagination
                className="mt-10"
                page={list.data.meta.page}
                totalPages={list.data.meta.totalPages}
                onChange={(page) => update({ page })}
              />
            </>
          )}
        </section>

        {/* ------------------------------------------------ газрын зураг */}
        <aside className={`relative min-h-0 flex-1 lg:block ${mobileView === 'list' ? 'hidden' : ''}`}>
          <BaseMap
            className="h-full w-full"
            center={UB_CENTER}
            zoom={12}
            bounds={urlBounds ? [[urlBounds.minLat, urlBounds.minLng], [urlBounds.maxLat, urlBounds.maxLng]] : undefined}
            onBoundsChange={setViewBounds}
          >
            {points.data?.map((p) => {
              const price = listingPrice(p);
              return (
                <PriceMarker
                  key={p.id}
                  lat={p.latitude}
                  lng={p.longitude}
                  label={price !== null ? formatPriceShort(price) : '—'}
                  active={hovered === p.id || selected === p.id}
                  onClick={() => setSelected(p.id)}
                />
              );
            })}
            {selectedPoint && <ListingPopup point={selectedPoint} onClose={() => setSelected(null)} />}
          </BaseMap>
          <div className="pointer-events-none absolute left-1/2 top-4 z-[1000] -translate-x-1/2">
            <button
              type="button"
              onClick={searchHere}
              disabled={!viewBounds}
              className="pointer-events-auto flex items-center gap-2 whitespace-nowrap rounded-md bg-surface px-4 py-2.5 text-sm font-semibold text-text shadow-popover hover:bg-surface-2"
            >
              <RefreshCw size={16} />
              Энэ бүсэд хайх
            </button>
          </div>
        </aside>

        {/* ------------------------------------------------ гар утас: жагсаалт / газрын зураг */}
        <button
          type="button"
          onClick={() => setMobileView((v) => (v === 'list' ? 'map' : 'list'))}
          className="fixed bottom-24 left-1/2 z-[1001] flex -translate-x-1/2 items-center gap-2 rounded-full bg-navy px-4 py-2.5 text-sm font-semibold text-surface shadow-modal lg:hidden"
        >
          {mobileView === 'list' ? <MapIcon size={16} /> : <List size={16} />}
          {mobileView === 'list' ? 'Газрын зураг' : 'Жагсаалт'}
        </button>
      </div>
    </div>
  );
}

function readBounds(sp: URLSearchParams): MapBounds | undefined {
  const vals = BOUND_KEYS.map((k) => Number(sp.get(k)));
  if (BOUND_KEYS.some((k) => sp.get(k) === null) || vals.some((v) => !Number.isFinite(v))) return undefined;
  const [minLat, maxLat, minLng, maxLng] = vals;
  return { minLat, maxLat, minLng, maxLng };
}

/** Газрын зургийн pin-д хуудаслалт, эрэмбэ хэрэггүй. */
function toMapFilters(q: ListingQuery) {
  return { ...toSavedFilters(q), q: q.q, minArea: q.minArea, maxArea: q.maxArea };
}

/** «Хан-Уул, Сүхбаатар дахь түрээсийн орон сууц» */
function Title({ query }: { query: ListingQuery }) {
  const { data: districts = [] } = useDistricts();
  const names = (query.districtIds ?? []).map((id) => districts.find((d) => d.id === id)?.name).filter(Boolean);
  const kind = query.listingType === 'SALE' ? 'худалдах' : 'түрээсийн';
  const what = query.propertyType ? propertyTypeLabel[query.propertyType].toLowerCase() : 'зарлалууд';
  const where = names.length ? `${names.join(', ')} дахь ` : '';
  const text = `${where}${kind} ${what}`;
  return (
    <h1 className="text-xl font-bold tracking-snug text-text">
      {text.charAt(0).toUpperCase() + text.slice(1)}
      {query.q && <span className="font-medium text-muted"> · «{query.q}»</span>}
    </h1>
  );
}

function SortMenu({ value, onChange }: { value: ListingSort; onChange: (v: ListingSort) => void }) {
  return (
    <Popover
      align="right"
      trigger={({ open, toggle }) => (
        <button type="button" onClick={toggle} aria-expanded={open} className="flex items-center gap-1.5 py-1 text-[13px] text-muted">
          Эрэмбэ: <span className="font-semibold text-text">{sortLabel[value]}</span>
          <ChevronDown size={16} />
        </button>
      )}
    >
      {(close) =>
        toOptions(sortLabel).map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => {
              onChange(o.value);
              close();
            }}
            className={`flex w-full items-center justify-between rounded-sm px-3 py-2 text-left text-sm hover:bg-surface-2 ${o.value === value ? 'font-semibold text-primary' : 'text-text-2'}`}
          >
            {o.label}
            {o.value === value && <Check size={16} />}
          </button>
        ))
      }
    </Popover>
  );
}
