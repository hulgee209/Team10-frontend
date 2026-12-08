import { useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ImageOff, List, RefreshCw } from 'lucide-react';
import { getMapPoints } from '@/api/listings';
import { qk } from '@/api/queryKeys';
import type { ListingMapPoint, MapBounds } from '@/api/types';
import { BaseMap } from '@/components/map/BaseMap';
import { ListingPopup } from '@/components/map/ListingPopup';
import { PriceMarker } from '@/components/map/PriceMarker';
import { FilterBar } from '@/components/search/FilterBar';
import { Spinner } from '@/components/ui/Spinner';
import { useListingQuery } from '@/hooks/useListingQuery';
import { formatNumber, formatPrice, formatPriceShort, listingPrice } from '@/lib/format';
import { toSavedFilters, toSearchString } from '@/lib/searchParams';

/**
 * 02 Газрын зураг — 🔓 `GET /listings/map?minLat&maxLat&minLng&maxLng` + шүүлтүүр.
 * Хамгийн ихдээ 500 pin, хуудаслалтгүй. Газрын зураг хөдлөхөө больсноос 300 мс дараа дахин татна.
 */
export default function MapPage() {
  const { query, update } = useListingQuery();
  const [bounds, setBounds] = useState<MapBounds | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);

  const filters = { ...toSavedFilters(query), q: query.q, minArea: query.minArea, maxArea: query.maxArea };
  const mapQuery = bounds ? { ...filters, ...bounds } : null;
  const points = useQuery({
    queryKey: qk.listingMap(mapQuery ?? {}),
    queryFn: () => getMapPoints(mapQuery!),
    enabled: !!mapQuery,
    placeholderData: keepPreviousData,
  });
  const items = points.data ?? [];
  const selectedPoint = items.find((p) => p.id === selected);

  return (
    <div className="flex h-[calc(100dvh-73px)] flex-col">
      <FilterBar query={query} update={update} />
      {/* isolate: газрын зургийн z-[1000] давхаргууд шүүлтүүрийн dropdown-ыг дарахгүй */}
      <div className="relative isolate min-h-0 flex-1">
        <BaseMap className="h-full w-full" zoom={13} onBoundsChange={setBounds}>
          {items.map((p) => {
            const price = listingPrice(p);
            return (
              <PriceMarker
                key={p.id}
                lat={p.latitude}
                lng={p.longitude}
                label={price !== null ? formatPriceShort(price) : '—'}
                active={active === p.id || selected === p.id}
                onClick={() => setSelected(p.id)}
              />
            );
          })}
          {selectedPoint && <ListingPopup point={selectedPoint} onClose={() => setSelected(null)} />}
        </BaseMap>

        <div className="pointer-events-none absolute left-1/2 top-6 z-[1000] -translate-x-1/2 sm:left-[calc(50%+130px)]">
          <button
            type="button"
            onClick={() => points.refetch()}
            className="pointer-events-auto flex items-center gap-2 whitespace-nowrap rounded-md bg-surface px-[18px] py-3 text-sm font-semibold text-text shadow-popover hover:bg-surface-2"
          >
            {points.isFetching ? <Spinner size={16} /> : <RefreshCw size={16} />}
            Энэ бүсэд дахин хайх
          </button>
        </div>

        <aside className="absolute bottom-4 left-4 top-6 z-[1000] hidden w-[400px] flex-col rounded-lg bg-surface shadow-raised md:flex md:bottom-auto md:max-h-[calc(100%-48px)] md:left-6">
          <div className="flex items-center justify-between px-4 pb-3 pt-[18px]">
            <h1 className="text-lg font-bold tracking-snug text-text">
              Энэ бүсэд {points.data ? formatNumber(items.length) : '…'} зарлал
              {items.length >= 500 && <span className="ml-1 text-xs font-medium text-muted">(эхний 500)</span>}
            </h1>
            <Link to={`/search${toSearchString(query)}`} className="flex items-center gap-1.5 text-[13px] font-medium text-text-2 hover:text-primary">
              <List size={16} />
              Жагсаалт
            </Link>
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            {points.isPending && <li className="py-8 text-center text-sm text-muted">Ачаалж байна…</li>}
            {points.data && !items.length && (
              <li className="py-8 text-center text-sm text-muted">Энэ бүсэд тохирох зарлал алга. Газрын зургаа хөдөлгөж үзнэ үү.</li>
            )}
            {items.map((p) => (
              <PointRow
                key={p.id}
                point={p}
                active={active === p.id || selected === p.id}
                onHover={(h) => setActive(h ? p.id : null)}
                onSelect={() => setSelected(p.id)}
              />
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}

function PointRow({ point, active, onHover, onSelect }: { point: ListingMapPoint; active: boolean; onHover: (h: boolean) => void; onSelect: () => void }) {
  const price = listingPrice(point);
  return (
    <li onMouseEnter={() => onHover(true)} onMouseLeave={() => onHover(false)}>
      <div className={`flex items-center gap-3.5 rounded-md border p-2 ${active ? 'border-primary-100 bg-primary-50' : 'border-transparent'}`}>
        <button type="button" onClick={onSelect} className="shrink-0" aria-label="Газрын зураг дээр харах">
          {point.coverUrl ? (
            <img src={point.coverUrl} alt="" loading="lazy" className="h-[72px] w-[92px] rounded-sm object-cover" />
          ) : (
            <span className="flex h-[72px] w-[92px] items-center justify-center rounded-sm bg-surface-2 text-subtle">
              <ImageOff size={20} />
            </span>
          )}
        </button>
        <Link to={`/listings/${point.id}`} className="flex min-w-0 flex-col gap-0.5">
          <span className="text-base font-bold text-text">
            {formatPrice(price)}
            {point.listingType === 'RENT' && <span className="font-semibold"> /сар</span>}
          </span>
          <span className="line-clamp-1 text-[13px] text-text-2">{point.title}</span>
        </Link>
      </div>
    </li>
  );
}
