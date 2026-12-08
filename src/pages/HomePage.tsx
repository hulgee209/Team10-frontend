import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Columns3, Map, MessageCircle, Plus, Search } from 'lucide-react';
import { searchListings } from '@/api/listings';
import { qk } from '@/api/queryKeys';
import { getDistrictStats } from '@/api/stats';
import type { District, DistrictStats, ListingType, PropertyType } from '@/api/types';
import { ListingCard, ListingCardSkeleton } from '@/components/listing/ListingCard';
import { Badge } from '@/components/ui/Badge';
import { Button, LinkButton } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { ErrorState } from '@/components/ui/ErrorState';
import { Select } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import { useDistricts } from '@/hooks/useLookups';
import { useFavoriteToggle } from '@/hooks/useFavorite';
import { designPhotos } from '@/lib/designPhotos';
import { formatNumber } from '@/lib/format';
import { listingTypeLabel, propertyTypeLabel, toOptions } from '@/lib/labels';
import { PRICE_RANGES, ROOM_OPTIONS, toSearchString } from '@/lib/searchParams';

/** 00 Нүүр хуудас — 🔓 `GET /listings?sort=newest&limit=4`, 🔓 `GET /districts`, 🔓 `GET /stats/districts`. */
export default function HomePage() {
  return (
    <>
      <Hero />
      <div className="mx-auto flex w-full max-w-frame flex-col gap-20 px-4 py-16 sm:px-6 xl:px-page xl:py-20">
        <NewListings />
        <DistrictSection />
        <Features />
        <OwnerCta />
      </div>
    </>
  );
}

// ------------------------------------------------------------------ hero

function Hero() {
  const navigate = useNavigate();
  const { data: districts = [] } = useDistricts();
  const [listingType, setListingType] = useState<ListingType>('RENT');
  const [districtId, setDistrictId] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyType | ''>('');
  const [priceIdx, setPriceIdx] = useState('');
  const [rooms, setRooms] = useState('');

  const total = useQuery({
    queryKey: qk.listingSearch({ limit: 1 }),
    queryFn: () => searchListings({ limit: 1 }),
  }).data?.meta.total;

  const onSearch = () => {
    const range = priceIdx === '' ? undefined : PRICE_RANGES[listingType][Number(priceIdx)];
    navigate(
      `/search${toSearchString({
        listingType,
        districtIds: districtId ? [Number(districtId)] : undefined,
        propertyType: propertyType || undefined,
        minPrice: range?.min,
        maxPrice: range?.max,
        rooms: rooms ? Number(rooms) : undefined,
      })}`,
    );
  };

  return (
    <section className="relative flex min-h-[640px] flex-col items-center overflow-hidden px-4 pb-14 pt-32 sm:px-6 lg:pt-[150px]">
      <img src={designPhotos.city1} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-b from-navy/55 to-navy/85" />
      <div className="relative flex max-w-[900px] flex-col items-center gap-[18px] text-center">
        <Badge tone="blue">
          Улаанбаатар{total !== undefined ? ` · ${formatNumber(total)} идэвхтэй зарлал` : ''}
        </Badge>
        <h1 className="text-4xl font-bold leading-[112%] tracking-[-0.03em] text-surface sm:text-5xl lg:text-[52px]">
          Дараагийн гэрээ нэгж үнээр нь харьцуулж олоорой
        </h1>
        <p className="text-base text-border sm:text-lg">
          Түрээсийн болон худалдах зарлалыг газрын зураг дээр харж, ₮/м²-ээр нь шууд жишээрэй.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSearch();
        }}
        className="relative mt-10 flex w-full max-w-[980px] flex-col gap-3.5 rounded-[20px] bg-surface p-5 shadow-[0_20px_50px_rgba(15,23,42,0.35)]"
      >
        <Segmented
          aria-label="Зарлалын төрөл"
          value={listingType}
          onChange={(v) => {
            setListingType(v);
            setPriceIdx('');
          }}
          options={toOptions(listingTypeLabel)}
          className="self-start"
        />
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end">
          <Select
            label="Дүүрэг"
            value={districtId}
            onChange={(e) => setDistrictId(e.target.value)}
            placeholder="Бүх дүүрэг"
            options={districts.map((d) => ({ value: d.id, label: d.name }))}
          />
          <Select
            label="Хөрөнгийн төрөл"
            value={propertyType}
            onChange={(e) => setPropertyType(e.target.value as PropertyType | '')}
            placeholder="Бүх төрөл"
            options={toOptions(propertyTypeLabel)}
          />
          <Select
            label={listingType === 'RENT' ? 'Сарын түрээс' : 'Үнэ'}
            value={priceIdx}
            onChange={(e) => setPriceIdx(e.target.value)}
            placeholder="Бүх үнэ"
            options={PRICE_RANGES[listingType].map((r, i) => ({ value: i, label: r.label }))}
          />
          <Select
            label="Өрөө"
            value={rooms}
            onChange={(e) => setRooms(e.target.value)}
            placeholder="Хамаагүй"
            options={ROOM_OPTIONS.map((r) => ({ value: r, label: `${r}+` }))}
          />
          <Button type="submit" icon={Search} className="sm:col-span-2 lg:col-span-1">
            Хайх
          </Button>
        </div>
      </form>
    </section>
  );
}

// ------------------------------------------------------------------ шинэ зарлалууд

const TYPE_CHIPS: (PropertyType | 'ALL')[] = ['ALL', 'APARTMENT', 'HOUSE', 'OFFICE', 'GER'];

function NewListings() {
  const [type, setType] = useState<PropertyType | 'ALL'>('ALL');
  const toggleFavorite = useFavoriteToggle();
  const query = { sort: 'newest' as const, limit: 4, propertyType: type === 'ALL' ? undefined : type };
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: qk.listingSearch(query),
    queryFn: () => searchListings(query),
  });

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-display text-text">Шинээр нэмэгдсэн зарлалууд</h2>
          <p className="mt-1 text-sm text-muted">Хамгийн сүүлд нийтлэгдсэн зарлалууд</p>
        </div>
        <Link
          to={`/search${toSearchString({ sort: 'newest', propertyType: query.propertyType })}`}
          className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary-hover"
        >
          Бүгдийг харах <ArrowRight size={16} />
        </Link>
      </div>
      <div className="flex flex-wrap gap-2">
        {TYPE_CHIPS.map((t) => (
          <Chip key={t} active={type === t} onClick={() => setType(t)}>
            {t === 'ALL' ? 'Бүгд' : propertyTypeLabel[t]}
          </Chip>
        ))}
      </div>
      {isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <div className="grid grid-cols-1 gap-x-5 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
          {isPending
            ? Array.from({ length: 4 }, (_, i) => <ListingCardSkeleton key={i} />)
            : data.items.map((l) => (
                <ListingCard key={l.id} listing={l} isFavorite={l.isFavorite} onToggleFavorite={toggleFavorite} />
              ))}
          {!isPending && !data.items.length && (
            <p className="col-span-full rounded-lg border border-dashed border-border-strong py-12 text-center text-sm text-muted">
              Одоогоор энэ төрлийн зарлал алга байна.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ дүүргээр хайх

/** Дизайны 4 дүүрэг, зурагтай нь. */
const FEATURED_DISTRICTS: { name: string; photo: string }[] = [
  { name: 'Сүхбаатар', photo: designPhotos.city1 },
  { name: 'Хан-Уул', photo: designPhotos.city2 },
  { name: 'Баянзүрх', photo: designPhotos.city3 },
  { name: 'Баянгол', photo: designPhotos.city4 },
];

function DistrictSection() {
  const { data: districts = [] } = useDistricts();
  const { data: stats } = useQuery({
    queryKey: qk.districtStats('RENT'),
    queryFn: () => getDistrictStats({ listingType: 'RENT' }),
    staleTime: 5 * 60_000,
  });
  const featured = FEATURED_DISTRICTS.map((f) => ({ ...f, district: districts.find((d) => d.name === f.name) })).filter(
    (f): f is typeof f & { district: District } => !!f.district,
  );

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-bold tracking-display text-text">Дүүргээр хайх</h2>
        <p className="mt-1 text-sm text-muted">Дүүрэг бүрийн дундаж ₮/м²/сар (түрээс)</p>
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {featured.map((f) => (
          <DistrictCard
            key={f.district.id}
            district={f.district}
            photo={f.photo}
            stats={stats?.find((s) => s.districtId === f.district.id)}
            loading={!stats}
          />
        ))}
      </div>
    </section>
  );
}

/** Идэвхтэй түрээсийн зарлалын тоо, дундаж ₮/м² — 🔓 `GET /stats/districts?listingType=RENT`. */
function DistrictCard({
  district,
  photo,
  stats,
  loading,
}: {
  district: District;
  photo: string;
  stats?: DistrictStats;
  loading: boolean;
}) {
  const avg = stats?.avgPricePerSqm ?? null;

  return (
    <Link
      to={`/search${toSearchString({ listingType: 'RENT', districtIds: [district.id] })}`}
      className="group relative flex h-[220px] items-end overflow-hidden rounded-lg"
    >
      <img src={photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
      <div className="absolute inset-0 bg-gradient-to-b from-navy/0 to-navy/80" />
      <div className="relative p-[18px]">
        <p className="text-xl font-bold text-surface">{district.name}</p>
        <p className="text-[13px] text-border">
          {loading ? '…' : `${formatNumber(stats?.activeListings ?? 0)} зарлал`}
          {avg !== null && ` · ${formatNumber(avg)} ₮/м²/сар`}
        </p>
      </div>
    </Link>
  );
}

// ------------------------------------------------------------------ онцлог

const FEATURES = [
  { icon: Columns3, title: 'Нэгж үнээр харьцуулах', text: '2–4 зарлалыг ₮/м², дунджаас зөрүүгээр нь зэрэгцүүлж, хамгийн ашигтайг тодруулна.' },
  { icon: Map, title: 'Газрын зураг дээр хайх', text: 'Үнийн тэмдэгтэй pin-ээр бүсээ сонгоод «Энэ бүсэд хайх» дарахад л болно.' },
  { icon: MessageCircle, title: 'Эзэмшигчтэй шууд чатлах', text: 'Зарлал бүрээс эзэмшигчтэй бодит цагт чатлаж, түрээсийн хүсэлт илгээнэ.' },
];

function Features() {
  return (
    <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
      {FEATURES.map(({ icon: Icon, title, text }) => (
        <div key={title} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-7">
          <span className="flex h-12 w-12 items-center justify-center rounded-md bg-primary-50 text-primary">
            <Icon size={22} />
          </span>
          <h3 className="mt-2 text-lg font-bold text-text">{title}</h3>
          <p className="text-sm leading-[150%] text-muted">{text}</p>
        </div>
      ))}
    </section>
  );
}

function OwnerCta() {
  return (
    <section className="flex flex-col items-start gap-6 rounded-2xl bg-gradient-to-b from-primary to-navy px-8 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-12">
      <div>
        <h2 className="text-[28px] font-bold leading-tight tracking-display text-surface">Байраа түрээслүүлэх үү?</h2>
        <p className="mt-2 text-base text-primary-100">Зарлалаа үнэгүй нийтэлж, ирсэн хүсэлтүүдээ нэг самбараас удирдаарай.</p>
      </div>
      <LinkButton to="/listings/new" variant="white" icon={Plus}>
        Зарлал нийтлэх
      </LinkButton>
    </section>
  );
}
