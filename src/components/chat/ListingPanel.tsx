import { useQuery } from '@tanstack/react-query';
import { CalendarPlus, ImageOff } from 'lucide-react';
import { getListing } from '@/api/listings';
import { qk } from '@/api/queryKeys';
import type { Conversation } from '@/api/types';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatArea, formatPrice, listingPrice } from '@/lib/format';
import { listingStatusLabel, listingStatusTone } from '@/lib/labels';

/**
 * Баруун багана «Энэ чатын зарлал». Үнэ, талбайг `GET /listings/:id`-ээс авна;
 * зарлал нуугдсан (404) бол чатын хариунд байгаа гарчиг, зургийг л харуулна.
 */
export function ListingPanel({ conversation }: { conversation: Conversation }) {
  const brief = conversation.listing;
  const { data: listing, isPending } = useQuery({
    queryKey: qk.listing(brief.id),
    queryFn: () => getListing(brief.id),
    retry: false,
    staleTime: 60_000,
  });
  const cover = listing?.photos[0]?.url ?? brief.coverUrl;
  const status = listing?.status ?? brief.status;
  const price = listing ? listingPrice(listing) : null;
  const canRequest = conversation.myRole === 'CLIENT' && listing?.listingType === 'RENT' && status === 'ACTIVE';

  return (
    <div className="flex flex-col gap-3 p-5">
      <p className="text-[13px] font-semibold text-muted">Энэ чатын зарлал</p>
      {cover ? (
        <img src={cover} alt="" className="h-[170px] w-full rounded-lg object-cover" />
      ) : (
        <span className="flex h-[170px] w-full items-center justify-center rounded-lg bg-surface-2 text-subtle">
          <ImageOff size={28} />
        </span>
      )}
      <p className="text-[15px] font-semibold text-text">{brief.title}</p>
      {isPending ? (
        <Skeleton className="h-4 w-2/3" />
      ) : (
        listing && (
          <p className="text-[13px] text-muted">
            {formatPrice(price)}
            {listing.listingType === 'RENT' && ' /сар'} · {formatArea(listing.areaM2)}
          </p>
        )
      )}
      {status !== 'ACTIVE' && (
        <Badge tone={listingStatusTone[status]} className="self-start">
          {listingStatusLabel[status]}
        </Badge>
      )}
      <div className="mt-1 flex flex-col gap-2">
        {canRequest && (
          <LinkButton to={`/listings/${brief.id}`} state={{ openRequest: true }} size="sm" icon={CalendarPlus} fullWidth>
            Түрээсийн хүсэлт илгээх
          </LinkButton>
        )}
        <LinkButton to={`/listings/${brief.id}`} size="sm" variant="secondary" fullWidth>
          Зарлалыг харах
        </LinkButton>
      </div>
    </div>
  );
}
