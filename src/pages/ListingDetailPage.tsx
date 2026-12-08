import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  BedDouble,
  Bath,
  Building2,
  CalendarDays,
  ChevronRight,
  Columns3,
  Eye,
  Heart,
  Info,
  Layers,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Scan,
  Share2,
  ShieldCheck,
  Star,
  Trash2,
  TrendingDown,
  TrendingUp,
  CalendarPlus,
} from 'lucide-react';
import { startConversation } from '@/api/conversations';
import { getListing } from '@/api/listings';
import { qk } from '@/api/queryKeys';
import { getUser, getUserReviews } from '@/api/users';
import type { ListingDetail } from '@/api/types';
import { useAuth } from '@/auth/useAuth';
import { Gallery } from '@/components/listing/Gallery';
import { RentalRequestModal } from '@/components/listing/RentalRequestModal';
import { BaseMap } from '@/components/map/BaseMap';
import { HomeMarker } from '@/components/map/PriceMarker';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button, LinkButton } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageLoader } from '@/components/ui/PageLoader';
import { Stars } from '@/components/ui/Stars';
import { useToast } from '@/components/ui/toast-context';
import { useCompare } from '@/hooks/useCompare';
import { useFavoriteToggle } from '@/hooks/useFavorite';
import { useListingActions } from '@/hooks/useListingActions';
import { amenityIcon } from '@/lib/amenityIcons';
import { errorMessage, isApiError } from '@/lib/errors';
import { formatArea, formatDate, formatNumber, formatPrice, formatPricePerSqm, listingPrice, sqmUnit } from '@/lib/format';
import { listingStatusLabel, listingStatusTone, listingTypeLabel, listingTypeTone, propertyTypeLabel } from '@/lib/labels';
import { statusActions } from '@/lib/listingStatus';
import { toSearchString } from '@/lib/searchParams';
import NotFoundPage from './NotFoundPage';

/**
 * 03 Зарлалын дэлгэрэнгүй — 🔓 `GET /listings/:id`, 🔓 `GET /users/:ownerId`, 🔓 `GET /users/:ownerId/reviews`,
 * `POST /conversations` `{ listingId }`. `isOwner` бол засах, төлөв солих, устгах товч.
 */
export default function ListingDetailPage() {
  const id = Number(useParams().id);
  const valid = Number.isInteger(id) && id > 0;
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: qk.listing(id),
    queryFn: () => getListing(id),
    enabled: valid,
  });

  if (!valid || isApiError(error, 'NOT_FOUND')) return <NotFoundPage />;
  if (isError) return <ErrorState error={error} onRetry={() => refetch()} className="flex-1" />;
  if (isPending) return <PageLoader text="Зарлалыг ачаалж байна…" />;
  return <Detail listing={data} />;
}

function Detail({ listing }: { listing: ListingDetail }) {
  const toggleFavorite = useFavoriteToggle();
  const toast = useToast();
  const rent = listing.listingType === 'RENT';
  const location = [`${listing.district.name} дүүрэг`, listing.khoroo, listing.address].filter(Boolean).join(', ');

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: listing.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success('Холбоос хуулагдлаа');
      }
    } catch {
      /* хэрэглэгч цуцалсан */
    }
  };

  return (
    <div className="mx-auto w-full max-w-frame px-4 pb-20 pt-6 sm:px-6 xl:px-page">
      <nav aria-label="Замын мөр" className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
        <Link to="/" className="hover:text-text">Нүүр</Link>
        <ChevronRight size={14} />
        <Link to={`/search${toSearchString({ listingType: listing.listingType })}`} className="hover:text-text">
          {listingTypeLabel[listing.listingType]}
        </Link>
        <ChevronRight size={14} />
        <Link to={`/search${toSearchString({ listingType: listing.listingType, districtIds: [listing.district.id] })}`} className="hover:text-text">
          {listing.district.name} дүүрэг
        </Link>
        <ChevronRight size={14} />
        <span className="line-clamp-1 font-medium text-text">{listing.title}</span>
      </nav>

      <header className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="flex flex-wrap gap-2">
            <Badge tone={listingTypeTone[listing.listingType]}>{listingTypeLabel[listing.listingType]}</Badge>
            <Badge tone={listing.status === 'ACTIVE' ? 'blue' : listingStatusTone[listing.status]}>{listingStatusLabel[listing.status]}</Badge>
            <Badge tone="gray">{propertyTypeLabel[listing.propertyType]}</Badge>
          </div>
          <h1 className="text-[26px] font-bold leading-tight tracking-display text-text sm:text-[32px]">{listing.title}</h1>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">
            <span className="flex items-center gap-1.5"><MapPin size={15} />{location}</span>
            {listing.publishedAt && (
              <span className="flex items-center gap-1.5"><CalendarDays size={15} />Нийтэлсэн {formatDate(listing.publishedAt)}</span>
            )}
            <span className="flex items-center gap-1.5"><Eye size={15} />{formatNumber(listing.viewCount)} үзэлт</span>
          </div>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" icon={Share2} onClick={share}>
            Хуваалцах
          </Button>
          {!listing.isOwner && (
            <Button variant="ghost" size="sm" onClick={() => toggleFavorite(listing.id, listing.isFavorite)} aria-pressed={listing.isFavorite}>
              <Heart size={16} className={listing.isFavorite ? 'fill-accent text-accent' : ''} />
              {listing.isFavorite ? 'Хадгалсан' : 'Хадгалах'}
            </Button>
          )}
        </div>
      </header>

      <div className="mt-6">
        <Gallery photos={listing.photos} title={listing.title} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12">
        <div className="flex min-w-0 flex-col gap-10">
          <Specs listing={listing} />
          <PriceInsight listing={listing} />
          {listing.description && <Description text={listing.description} />}
          {listing.amenities.length > 0 && (
            <section>
              <h2 className="mb-4 text-[22px] font-bold tracking-snug text-text">Тохижилт</h2>
              <ul className="grid grid-cols-1 gap-x-6 gap-y-3.5 sm:grid-cols-2 xl:grid-cols-3">
                {listing.amenities.map((a) => {
                  const Icon = amenityIcon(a.code);
                  return (
                    <li key={a.id} className="flex items-center gap-3 text-[15px] text-text-2">
                      <Icon size={20} className="text-text-2" />
                      {a.name}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          <section>
            <h2 className="text-[22px] font-bold tracking-snug text-text">Байршил</h2>
            <p className="mb-4 mt-1 text-sm text-muted">{location}</p>
            <BaseMap
              className="h-[300px] rounded-lg"
              center={[listing.latitude, listing.longitude]}
              zoom={15}
              scrollWheelZoom={false}
            >
              <HomeMarker lat={listing.latitude} lng={listing.longitude} size={120} />
            </BaseMap>
          </section>
          <OwnerReviews ownerId={listing.owner.id} />
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-[96px] lg:self-start">
          {listing.isOwner ? <OwnerPanel listing={listing} /> : <PriceCard listing={listing} />}
          <OwnerCard listing={listing} />
          {!listing.isOwner && (
            <p className="flex gap-3 rounded-lg bg-surface-2 px-4 py-3.5 text-[13px] leading-relaxed text-text-2">
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-success" />
              Барьцаа, төлбөрийг гэрээ байгуулсны дараа л шилжүүлээрэй.
            </p>
          )}
          {!rent && listing.priceNegotiable && <p className="text-center text-xs text-muted">Үнэ тохиролцоно</p>}
        </aside>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ хэсгүүд

function Specs({ listing }: { listing: ListingDetail }) {
  const items: { icon: typeof BedDouble; label: string }[] = [];
  if (listing.rooms !== null) items.push({ icon: BedDouble, label: `${listing.rooms} өрөө` });
  if (listing.bathrooms !== null) items.push({ icon: Bath, label: `${listing.bathrooms} угаалгын` });
  items.push({ icon: Scan, label: formatArea(listing.areaM2) });
  if (listing.floor !== null)
    items.push({ icon: Layers, label: listing.totalFloors ? `${listing.floor} / ${listing.totalFloors} давхар` : `${listing.floor} давхар` });
  if (listing.yearBuilt) items.push({ icon: Building2, label: `${listing.yearBuilt} он` });
  return (
    <div className="flex flex-wrap justify-around gap-x-6 gap-y-3 border-y border-border py-5">
      {items.map(({ icon: Icon, label }) => (
        <span key={label} className="flex items-center gap-2.5 text-[15px] font-semibold text-text">
          <Icon size={20} className="text-text-2" />
          {label}
        </span>
      ))}
    </div>
  );
}

/**
 * «43 750 ₮/м²/сар — дүүргийн дунджаас 3.4% өндөр». Дундаж, зөрүүг backend өгнө
 * (дүүргийн ижил listingType + propertyType-ийн ACTIVE зарлалууд).
 */
function PriceInsight({ listing }: { listing: ListingDetail }) {
  const { has, toggle } = useCompare();
  const avg = listing.districtAvgPricePerSqm;
  const diff = listing.diffFromDistrictAvgPct;
  if (listing.pricePerSqm === null) return null;
  const rent = listing.listingType === 'RENT';
  const inCompare = has(listing.id);
  const Trend = diff !== null && diff < 0 ? TrendingDown : TrendingUp;

  return (
    <div className="flex flex-col gap-4 rounded-lg bg-primary-50 p-5 sm:flex-row sm:items-center">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-surface text-primary">
        <Trend size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[17px] font-bold text-primary">
          {formatPricePerSqm(listing)}
          {rent && '/сар'}
          {diff !== null && diff !== 0 && ` — дүүргийн дунджаас ${Math.abs(diff).toFixed(1)}% ${diff > 0 ? 'өндөр' : 'бага'}`}
          {diff === 0 && ' — дүүргийн дундажтай тэнцүү'}
        </p>
        <p className="mt-0.5 text-[13px] text-text-2">
          {avg !== null
            ? `${listing.district.name} дүүргийн ${rent ? 'түрээсийн' : 'худалдах'} «${propertyTypeLabel[listing.propertyType]}» зарлалын дундаж ${formatNumber(avg)} ${sqmUnit(listing.listingType)}. `
            : ''}
          Нэгж үнэ = {rent ? 'сарын түрээс' : 'үнэ'} ÷ талбай.
        </p>
      </div>
      <Button
        size="sm"
        variant={inCompare ? 'secondary' : 'primary'}
        icon={Columns3}
        onClick={() =>
          toggle({ id: listing.id, listingType: listing.listingType, title: listing.title, coverUrl: listing.photos[0]?.url ?? null }, !inCompare)
        }
      >
        {inCompare ? 'Харьцуулахаас хасах' : 'Харьцуулах'}
      </Button>
    </div>
  );
}

function Description({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 320;
  return (
    <section>
      <h2 className="mb-3 text-[22px] font-bold tracking-snug text-text">Тайлбар</h2>
      <p className={`whitespace-pre-line text-[15px] leading-[165%] text-text-2 ${!open && long ? 'line-clamp-4' : ''}`}>{text}</p>
      {long && (
        <button type="button" onClick={() => setOpen((o) => !o)} className="mt-3 text-sm font-semibold text-text hover:text-primary">
          {open ? 'Хураах' : 'Дэлгэрэнгүй унших'}
        </button>
      )}
    </section>
  );
}

function PriceCard({ listing }: { listing: ListingDetail }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  // Чатын «Түрээсийн хүсэлт илгээх» товч `state.openRequest`-тэй ирнэ.
  const [requestOpen, setRequestOpen] = useState(() => !!user && !!(location.state as { openRequest?: boolean } | null)?.openRequest);
  const rent = listing.listingType === 'RENT';
  const price = listingPrice(listing);
  const canRequest = rent && listing.status === 'ACTIVE';

  const chat = useMutation({
    mutationFn: () => startConversation(listing.id),
    onSuccess: (c) => navigate(`/chat/${c.id}`),
    onError: (err) => toast.error(errorMessage(err)),
  });

  const requireLogin = (action: () => void, why: string) => {
    if (user) return action();
    toast.info(why);
    navigate('/login', { state: { from: location } });
  };

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6 shadow-card">
      <div>
        <p className="flex items-baseline gap-2">
          <span className="text-[28px] font-bold tracking-display text-text">{formatPrice(price)}</span>
          {rent && <span className="text-[15px] text-muted">/сар</span>}
        </p>
        <p className="mt-1 text-[13px] text-muted">
          {formatPricePerSqm(listing)}
          {rent && '/сар'} · {formatArea(listing.areaM2)}
        </p>
      </div>

      {rent && (
        <div className="grid grid-cols-2 overflow-hidden rounded-md border border-border-strong">
          <div className="border-r border-border-strong px-3.5 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-text">Орох огноо</p>
            <p className="text-sm text-text-2">{listing.availableFrom ? formatDate(listing.availableFrom) : 'Шууд'}</p>
          </div>
          <div className="px-3.5 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-text">Хугацаа</p>
            <p className="text-sm text-text-2">{listing.minMonths ? `${listing.minMonths}+ сар` : 'Тохиролцоно'}</p>
          </div>
        </div>
      )}

      {canRequest && (
        <Button fullWidth icon={CalendarPlus} onClick={() => requireLogin(() => setRequestOpen(true), 'Хүсэлт илгээхийн тулд нэвтэрнэ үү.')}>
          Түрээсийн хүсэлт илгээх
        </Button>
      )}
      {rent && !canRequest && (
        <p className="rounded-md bg-surface-2 px-3.5 py-3 text-center text-[13px] text-text-2">
          Энэ зарлал {listingStatusLabel[listing.status].toLowerCase()} тул хүсэлт хүлээж авахгүй.
        </p>
      )}
      {listing.status === 'ACTIVE' && (
        <Button
          variant="secondary"
          fullWidth
          icon={MessageCircle}
          loading={chat.isPending}
          onClick={() => requireLogin(() => chat.mutate(), 'Чатлахын тулд нэвтэрнэ үү.')}
        >
          Эзэмшигчтэй чатлах
        </Button>
      )}
      {canRequest && <p className="text-xs text-muted">Хүсэлт илгээхэд төлбөр авахгүй</p>}

      {rent && (
        <dl className="flex flex-col gap-2.5 border-t border-border pt-4 text-sm">
          <Line label="Сарын түрээс" value={formatPrice(listing.monthlyRent)} />
          <Line label="Барьцаа" value={formatPrice(listing.deposit ?? 0)} />
          {listing.minMonths && <Line label="Хамгийн бага хугацаа" value={`${listing.minMonths} сар`} />}
          <Line label="Ашиглалтын зардал" value={listing.utilitiesIncluded ? 'Түрээсэд орсон' : 'Тусдаа'} />
          <div className="my-1 h-px bg-border" />
          <Line label="Эхний төлбөр" value={formatPrice((listing.monthlyRent ?? 0) + (listing.deposit ?? 0))} strong />
        </dl>
      )}

      {canRequest && <RentalRequestModal key={String(requestOpen)} listing={listing} open={requestOpen} onClose={() => setRequestOpen(false)} />}
    </div>
  );
}

function Line({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className={strong ? 'font-bold text-text' : 'text-text'}>{value}</dd>
    </div>
  );
}

/** `isOwner` үед: засах, төлөв солих, устгах. */
function OwnerPanel({ listing }: { listing: ListingDetail }) {
  const navigate = useNavigate();
  const { changeStatus, statusPending, deleteWithConfirm, deletePending } = useListingActions();
  const price = listingPrice(listing);
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6 shadow-card">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-text">Таны зарлал</p>
        <Badge tone={listingStatusTone[listing.status]}>{listingStatusLabel[listing.status]}</Badge>
      </div>
      <p className="text-[28px] font-bold tracking-display text-text">
        {formatPrice(price)}
        {listing.listingType === 'RENT' && <span className="text-[15px] font-normal text-muted"> /сар</span>}
      </p>
      <LinkButton to={`/listings/${listing.id}/edit`} variant="secondary" icon={Pencil} fullWidth>
        Засах
      </LinkButton>
      <div className="flex flex-wrap gap-2">
        {statusActions(listing).map((a) => (
          <Button
            key={a.to}
            size="sm"
            variant="soft"
            className="flex-1"
            loading={statusPending?.id === listing.id && statusPending.to === a.to}
            onClick={() => changeStatus(listing.id, a.to)}
          >
            {a.label}
          </Button>
        ))}
      </div>
      <Button
        variant="danger"
        size="sm"
        icon={Trash2}
        loading={deletePending}
        onClick={async () => {
          if (await deleteWithConfirm(listing.id, listing.title)) navigate('/dashboard?tab=listings', { replace: true });
        }}
      >
        Устгах
      </Button>
      <p className="flex gap-2 text-xs text-muted">
        <Info size={14} className="shrink-0" />
        Ирсэн хүсэлтүүдээ «Миний самбар» хэсгээс удирдана.
      </p>
    </div>
  );
}

function OwnerCard({ listing }: { listing: ListingDetail }) {
  const [showPhone, setShowPhone] = useState(false);
  const { data: profile } = useQuery({ queryKey: qk.user(listing.owner.id), queryFn: () => getUser(listing.owner.id) });
  const owner = listing.owner;
  const phone = owner.phone;

  return (
    <div className="flex flex-col gap-3.5 rounded-lg border border-border bg-surface p-6">
      <div className="flex items-center gap-3.5">
        <Link to={`/users/${owner.id}`} className="shrink-0" aria-hidden tabIndex={-1}>
          <Avatar name={owner.fullName} url={owner.avatarUrl} size={52} />
        </Link>
        <div className="min-w-0">
          <Link to={`/users/${owner.id}`} className="block truncate text-[17px] font-bold text-text hover:text-primary hover:underline">
            {owner.fullName}
          </Link>
          <p className="flex items-center gap-1.5 text-[13px] text-muted">
            {profile?.rating.average !== null && profile?.rating.average !== undefined && (
              <>
                <Star size={14} className="fill-star text-star" />
                {profile.rating.average} · {profile.rating.count} үнэлгээ ·{' '}
              </>
            )}
            {profile ? `${profile.activeListings} зарлал` : '…'}
          </p>
        </div>
      </div>
      {phone && (
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm text-text">
            <Phone size={16} className="text-muted" />
            {showPhone ? <a href={`tel:${phone}`} className="hover:text-primary">{phone}</a> : `${phone.slice(0, 4)} ••••`}
          </span>
          {!showPhone && (
            <button type="button" onClick={() => setShowPhone(true)} className="text-sm font-semibold text-primary hover:text-primary-hover">
              Дугаар харах
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function OwnerReviews({ ownerId }: { ownerId: number }) {
  const { data: profile } = useQuery({ queryKey: qk.user(ownerId), queryFn: () => getUser(ownerId) });
  const { data } = useQuery({ queryKey: qk.userReviews(ownerId), queryFn: () => getUserReviews(ownerId, 1, 6) });
  if (!data?.items.length) return null;
  return (
    <section>
      <h2 className="mb-5 flex items-center gap-2 text-[22px] font-bold tracking-snug text-text">
        <Star size={22} className="fill-star text-star" />
        {profile?.rating.average ?? '—'} · Эзэмшигчийн {data.meta.total} үнэлгээ
      </h2>
      <ul className="grid grid-cols-1 gap-x-10 gap-y-7 md:grid-cols-2">
        {data.items.map((r) => (
          <li key={r.id} className="flex flex-col gap-2.5">
            <div className="flex items-center gap-3">
              <Avatar name={r.author.fullName} url={r.author.avatarUrl} size={40} />
              <div>
                <p className="text-sm font-semibold text-text">{r.author.fullName}</p>
                <p className="text-xs text-muted">{formatDate(r.createdAt)}</p>
              </div>
            </div>
            <Stars value={r.rating} />
            {r.comment && <p className="text-sm leading-relaxed text-text-2">{r.comment}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
