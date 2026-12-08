import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AlertTriangle, Check, Columns3, ImageOff, Plus, Search, Trash2, X } from 'lucide-react';
import { compareListings } from '@/api/listings';
import { qk } from '@/api/queryKeys';
import type { CompareItem, CompareResult } from '@/api/types';
import { Badge } from '@/components/ui/Badge';
import { Button, LinkButton } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { useConfirm } from '@/components/ui/confirm-context';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { COMPARE_MAX, COMPARE_MIN, compareStore, useCompareItems, type CompareItem as CompareEntry } from '@/lib/compareStore';
import { errorMessage, isApiError } from '@/lib/errors';
import { formatArea, formatNumber, formatPrice, listingPrice, sqmUnit } from '@/lib/format';
import { toSearchString } from '@/lib/searchParams';

/**
 * 05 Зарлал харьцуулах — сонгосон id-нууд frontend-ийн store-д (localStorage), өгөгдөл нь
 * 🔓 `GET /listings/compare?ids=`. Нэгж үнэ, дундаж, дунджаас зөрүү, хамгийн ашигтай
 * ₮/м² · үнэ · талбайг backend өгнө; бусад мөрийн (он, барьцаа…) тодруулгыг frontend хийнэ.
 */
export default function ComparePage() {
  const items = useCompareItems();
  const confirm = useConfirm();
  const [onlyDiff, setOnlyDiff] = useState(false);

  const ids = items.map((i) => i.id);
  const result = useQuery({
    queryKey: qk.compare(ids),
    queryFn: () => compareListings(ids),
    enabled: ids.length >= COMPARE_MIN,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });

  // Зарлал хасах үед өмнөх хариуг түр харуулна — зөвхөн одоо сонгосон байгааг нь.
  const loaded = (result.data?.items ?? []).filter((l) => ids.includes(l.id));
  const summary = result.data?.summary;
  const listingType = items[0]?.listingType ?? 'RENT';
  const rent = listingType === 'RENT';
  const unit = sqmUnit(listingType);

  const avg = summary?.avgPricePerSqm ?? null;
  const bestPpsqmId = summary?.best.pricePerSqm ?? null;
  const max = Math.max(0, ...loaded.map((l) => l.pricePerSqm ?? 0));

  const rows = buildRows(loaded, rent, summary);
  const shown = onlyDiff ? rows.filter((r) => !allEqual(r.keys)) : rows;

  if (items.length < COMPARE_MIN) {
    return (
      <Page>
        <EmptyState
          className="mt-8 rounded-lg border border-dashed border-border-strong bg-surface"
          icon={Columns3}
          title={items.length ? 'Дор хаяж 2 зарлал сонгоно уу' : 'Харьцуулах зарлал сонгоогүй байна'}
          description={`Зарлалын карт дээрх «Харьцуулах»-ыг чагтлан ижил төрлийн ${COMPARE_MIN}–${COMPARE_MAX} зарлал сонгоно.`}
          action={
            <LinkButton to={`/search${toSearchString({ listingType })}`} icon={Search} size="sm">
              Зарлал хайх
            </LinkButton>
          }
        />
      </Page>
    );
  }

  if (result.isError && !result.data) {
    return (
      <Page>
        <CompareError error={result.error} items={items} onRetry={() => result.refetch()} />
      </Page>
    );
  }

  const cols = `minmax(150px,220px) repeat(${items.length + (items.length < COMPARE_MAX ? 1 : 0)}, minmax(200px,1fr))`;

  return (
    <Page
      actions={
        <div className="flex items-center gap-6">
          <Checkbox checked={onlyDiff} onChange={setOnlyDiff} label="Зөвхөн ялгааг харуулах" />
          <button
            type="button"
            onClick={async () => {
              if (await confirm({ title: 'Харьцуулалтыг цэвэрлэх үү?', message: 'Сонгосон бүх зарлал жагсаалтаас хасагдана.', confirmLabel: 'Цэвэрлэх', danger: true })) {
                compareStore.clear();
              }
            }}
            className="flex items-center gap-1.5 text-[13px] font-semibold text-text-2 hover:text-danger"
          >
            <Trash2 size={16} />
            Бүгдийг цэвэрлэх
          </button>
        </div>
      }
    >
      {/* ------------------------------------------------ дундаж нэгж үнэ */}
      <section className="mt-8 grid grid-cols-1 gap-6 rounded-lg border border-border bg-surface p-7 md:grid-cols-[260px_1fr]">
        <div>
          <p className="text-sm text-muted">Дундаж нэгж үнэ</p>
          <p className="mt-1 text-[32px] font-bold tracking-display text-text">{avg !== null ? `${formatNumber(avg)} ${unit}` : '—'}</p>
          <p className="text-xs text-subtle">{rent ? 'сарын түрээс' : 'үнэ'} ÷ талбай</p>
        </div>
        <ul className="flex flex-col justify-center gap-3">
          {loaded.length
            ? loaded.map((l) => {
                const v = l.pricePerSqm;
                const isBest = v !== null && l.id === bestPpsqmId;
                return (
                  <li key={l.id} className="grid grid-cols-[minmax(0,180px)_1fr_auto] items-center gap-4 text-sm">
                    <span className="truncate text-text">{l.title}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-surface-2">
                      <span className={`block h-full rounded-full ${isBest ? 'bg-success' : 'bg-primary'}`} style={{ width: v && max ? `${(v / max) * 100}%` : 0 }} />
                    </span>
                    <span className={`w-[120px] text-right font-semibold ${isBest ? 'text-success' : 'text-text'}`}>{v !== null ? `${formatNumber(v)} ${unit}` : '—'}</span>
                  </li>
                );
              })
            : items.map((i) => <Skeleton key={i.id} className="h-5 w-full" />)}
        </ul>
      </section>

      {/* ------------------------------------------------ хүснэгт */}
      <section className={`mt-6 overflow-x-auto rounded-lg border border-border bg-surface ${result.isPlaceholderData ? 'opacity-70' : ''}`}>
        <div className="min-w-max" role="table" aria-label="Зарлалын харьцуулалт">
          <div className="grid gap-x-6 px-6 pb-4 pt-4" style={{ gridTemplateColumns: cols }} role="row">
            <span role="columnheader" />
            {items.map((item) => (
              <ColumnHead key={item.id} item={item} listing={loaded.find((l) => l.id === item.id)} />
            ))}
            {items.length < COMPARE_MAX && (
              <Link
                to={`/search${toSearchString({ listingType })}`}
                className="mt-7 flex h-[144px] flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border-strong text-[13px] text-muted hover:border-primary hover:text-primary"
              >
                <Plus size={20} />
                Зарлал нэмэх
              </Link>
            )}
          </div>

          {shown.map((row, ri) => (
            <div key={row.label} role="row" className={`grid items-center gap-x-6 px-6 py-5 ${ri % 2 === 0 ? 'bg-surface-2/60' : ''}`} style={{ gridTemplateColumns: cols }}>
              <span role="rowheader" className="text-sm text-muted">
                {row.label}
              </span>
              {items.map((item) => {
                const idx = loaded.findIndex((l) => l.id === item.id);
                return (
                  <span key={item.id} role="cell" className="text-[15px] text-text">
                    {idx >= 0 ? row.cells[idx] : <Skeleton className="h-5 w-24" />}
                  </span>
                );
              })}
              {items.length < COMPARE_MAX && <span />}
            </div>
          ))}
          {!loaded.length &&
            Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="grid gap-x-6 px-6 py-5" style={{ gridTemplateColumns: cols }}>
                <Skeleton className="h-4 w-28" />
                {items.map((item) => (
                  <Skeleton key={item.id} className="h-5 w-24" />
                ))}
              </div>
            ))}
          {onlyDiff && loaded.length > 0 && !shown.length && <p className="px-6 py-8 text-center text-sm text-muted">Бүх үзүүлэлт ижил байна.</p>}

          <div className="grid gap-x-6 px-6 pb-6 pt-4" style={{ gridTemplateColumns: cols }}>
            <span />
            {items.map((item) => (
              <LinkButton key={item.id} to={`/listings/${item.id}`} variant="secondary" size="sm">
                Дэлгэрэнгүй
              </LinkButton>
            ))}
          </div>
        </div>
      </section>
      <p className="mt-3 text-xs text-muted">Ногоон өнгө — тухайн мөрийн хамгийн ашигтай утга (үнэ бага, талбай их).</p>
    </Page>
  );
}

function Page({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-frame px-4 pb-20 pt-10 sm:px-6 xl:px-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-bold tracking-display text-text">Зарлал харьцуулах</h1>
          <p className="mt-1 text-[15px] text-muted">Ижил төрлийн 2–4 зарлалыг нэгж талбайн үнээр нь жишнэ</p>
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

/**
 * 404 — сонгосон зарлалын аль нэг нь устгагдсан эсвэл нуугдсан (аль нь болохыг backend хэлэхгүй).
 * Хэрэглэгч жагсаалтаас хасаад дахин оролдоно.
 */
function CompareError({ error, items, onRetry }: { error: unknown; items: CompareEntry[]; onRetry: () => void }) {
  const gone = isApiError(error, 'NOT_FOUND');
  return (
    <div className="mx-auto mt-8 flex max-w-xl flex-col items-center gap-4 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-danger-50 text-danger">
        <AlertTriangle size={22} />
      </span>
      <p className="text-lg font-bold text-text">{gone ? 'Сонгосон зарлалын нэг нь олдсонгүй' : 'Харьцуулалтыг ачаалж чадсангүй'}</p>
      <p className="text-sm text-muted">
        {gone ? 'Устгагдсан эсвэл нуугдсан зарлалыг доороос хасаад дахин оролдоно уу.' : errorMessage(error)}
      </p>
      <ul className="flex w-full flex-col gap-2">
        {items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface px-4 py-3 text-sm">
            <Link to={`/listings/${item.id}`} className="truncate text-text hover:text-primary">
              {item.title}
            </Link>
            <button type="button" onClick={() => compareStore.remove(item.id)} className="flex shrink-0 items-center gap-1 font-semibold text-text-2 hover:text-danger">
              <X size={14} /> Хасах
            </button>
          </li>
        ))}
      </ul>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Дахин оролдох
      </Button>
    </div>
  );
}

function ColumnHead({ item, listing: l }: { item: CompareEntry; listing?: CompareItem }) {
  const cover = l?.photos[0]?.url ?? item.coverUrl;
  return (
    <div role="columnheader" className="flex flex-col gap-2">
      <div className="relative h-[150px] overflow-hidden rounded-md bg-surface-2">
        {cover ? (
          <img src={cover} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full items-center justify-center text-subtle">
            <ImageOff size={24} />
          </span>
        )}
        <button
          type="button"
          onClick={() => compareStore.remove(item.id)}
          aria-label={`${item.title} — хасах`}
          className="absolute right-2 top-2 rounded-full bg-surface p-1 text-text shadow-card hover:bg-surface-2"
        >
          <X size={14} strokeWidth={3} />
        </button>
      </div>
      <Link to={`/listings/${item.id}`} className="line-clamp-1 text-[15px] font-semibold text-text hover:text-primary">
        {item.title}
      </Link>
      <p className="text-[13px] text-muted">{l ? `${l.district.name} дүүрэг${l.khoroo ? ` · ${l.khoroo}` : ''}` : '…'}</p>
    </div>
  );
}

// ------------------------------------------------------------------ мөрүүд

interface Row {
  label: string;
  cells: ReactNode[];
  /** «Зөвхөн ялгаа» шүүлтүүрт харьцуулах утга. */
  keys: (string | number | null)[];
}

const yes = (
  <span className="flex items-center gap-1.5 text-text">
    <Check size={16} className="text-success" /> Тийм
  </span>
);
const no = (
  <span className="flex items-center gap-1.5 text-subtle">
    <X size={16} /> Үгүй
  </span>
);

function allEqual(keys: (string | number | null)[]) {
  return keys.every((k) => k === keys[0]);
}

/**
 * Тоон мөр: хамгийн ашигтай утгыг ногооноор. `bestId` өгвөл (backend-ийн `summary.best`) түүнийг,
 * үгүй бол min/max-ыг frontend тооцно. Бүх утга ижил бол тодруулахгүй.
 */
function numericRow(
  label: string,
  listings: CompareItem[],
  valueOf: (l: CompareItem) => number | null,
  format: (v: number) => string,
  better: 'min' | 'max',
  bestId?: number | null,
): Row {
  const values = listings.map(valueOf);
  const nums = values.filter((v): v is number => v !== null);
  const highlight = nums.length > 1 && !allEqual(nums);
  const target = better === 'min' ? Math.min(...nums) : Math.max(...nums);
  const isBest = (l: CompareItem, v: number) => highlight && (bestId !== undefined ? l.id === bestId : v === target);
  return {
    label,
    keys: values,
    cells: listings.map((l, i) => {
      const v = values[i];
      return v === null ? <span className="text-subtle">—</span> : <span className={isBest(l, v) ? 'font-semibold text-success' : ''}>{format(v)}</span>;
    }),
  };
}

function buildRows(listings: CompareItem[], rent: boolean, summary: CompareResult['summary'] | undefined): Row[] {
  const rows: Row[] = [];
  const best = summary?.best;
  const known = listings.map((l) => l.pricePerSqm).filter((v): v is number => v !== null);
  const highlightPpsqm = known.length > 1 && !allEqual(known);

  rows.push(numericRow(rent ? 'Сарын түрээс' : 'Үнэ', listings, listingPrice, (v) => formatPrice(v), 'min', best?.price));
  rows.push({
    label: 'Нэгж талбайн үнэ',
    keys: listings.map((l) => l.pricePerSqm),
    cells: listings.map((l) =>
      l.pricePerSqm === null ? (
        '—'
      ) : highlightPpsqm && l.id === best?.pricePerSqm ? (
        <span className="flex flex-wrap items-center gap-2 font-semibold text-success">
          {formatNumber(l.pricePerSqm)} {sqmUnit(l.listingType)} <Badge tone="green">Хамгийн ашигтай</Badge>
        </span>
      ) : (
        <span className="font-semibold">{formatNumber(l.pricePerSqm)} {sqmUnit(l.listingType)}</span>
      ),
    ),
  });
  rows.push({
    label: 'Дунджаас зөрүү',
    keys: listings.map((l) => l.diffFromAvgPct),
    cells: listings.map(({ diffFromAvgPct: d }) =>
      d === null ? (
        '—'
      ) : (
        <span className={`font-semibold ${d > 0 ? 'text-danger' : d < 0 ? 'text-success' : 'text-text'}`}>{`${d > 0 ? '+' : ''}${d.toFixed(1)}%`}</span>
      ),
    ),
  });
  rows.push(numericRow('Талбай', listings, (l) => l.areaM2, formatArea, 'max', best?.area));
  rows.push({
    label: 'Өрөө / угаалгын',
    keys: listings.map((l) => `${l.rooms ?? '—'}/${l.bathrooms ?? '—'}`),
    cells: listings.map((l) => `${l.rooms ?? '—'} / ${l.bathrooms ?? '—'}`),
  });
  rows.push({
    label: 'Давхар',
    keys: listings.map((l) => `${l.floor}/${l.totalFloors}`),
    cells: listings.map((l) => (l.floor === null ? '—' : l.totalFloors ? `${l.floor}/${l.totalFloors}` : String(l.floor))),
  });
  rows.push({ label: 'Дүүрэг', keys: listings.map((l) => l.district.name), cells: listings.map((l) => l.district.name) });
  rows.push(numericRow('Ашиглалтад орсон он', listings, (l) => l.yearBuilt, String, 'max'));
  if (rent) {
    rows.push(numericRow('Барьцаа', listings, (l) => l.deposit ?? 0, (v) => formatPrice(v), 'min'));
    rows.push(numericRow('Хамгийн бага хугацаа', listings, (l) => l.minMonths, (v) => `${v} сар`, 'min'));
    rows.push({
      label: 'Ашиглалтын зардал',
      keys: listings.map((l) => String(l.utilitiesIncluded)),
      cells: listings.map((l) => (l.utilitiesIncluded ? 'Түрээсэд орсон' : 'Тусдаа')),
    });
  } else {
    rows.push({
      label: 'Үнэ тохиролцох',
      keys: listings.map((l) => String(l.priceNegotiable)),
      cells: listings.map((l) => (l.priceNegotiable ? yes : no)),
    });
  }

  // Тохижилт: аль нэг зарлалд байгаа бүгдийг мөр болгоно.
  const amenities = new Map<number, string>();
  listings.forEach((l) => l.amenities.forEach((a) => amenities.set(a.id, a.name)));
  [...amenities.entries()]
    .sort((a, b) => a[0] - b[0])
    .forEach(([id, name]) => {
      const has = listings.map((l) => l.amenities.some((a) => a.id === id));
      rows.push({ label: name, keys: has.map(String), cells: has.map((h) => (h ? yes : no)) });
    });
  return rows;
}
