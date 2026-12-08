import { Link } from 'react-router-dom';
import { ImageOff, Pencil, Trash2 } from 'lucide-react';
import type { ListingCard } from '@/api/types';
import { Badge } from '@/components/ui/Badge';
import { Button, LinkButton } from '@/components/ui/Button';
import { useListingActions } from '@/hooks/useListingActions';
import { formatNumber, formatPrice, listingPrice } from '@/lib/format';
import { listingStatusLabel, listingStatusTone } from '@/lib/labels';
import { statusActions } from '@/lib/listingStatus';

/**
 * Миний зарлалууд — засах, төлөв солих (`PATCH /listings/:id/status`), устгах (баталгаажуулна).
 * 409 үед useListingActions жагсаалтыг дахин татна.
 */
export function MyListingList({ listings }: { listings: ListingCard[] }) {
  const { changeStatus, statusPending, deleteWithConfirm, deletePending } = useListingActions();
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
      {listings.map((l) => {
        const busy = statusPending?.id === l.id;
        return (
          <li key={l.id} className={`flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:px-6 ${busy ? 'opacity-60' : ''}`}>
            <Link to={`/listings/${l.id}`} className="flex min-w-0 flex-1 items-center gap-4 hover:text-primary">
              {l.coverUrl ? (
                <img src={l.coverUrl} alt="" className="h-[68px] w-[92px] shrink-0 rounded-md object-cover" />
              ) : (
                <span className="flex h-[68px] w-[92px] shrink-0 items-center justify-center rounded-md bg-surface-2 text-subtle">
                  <ImageOff size={20} />
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-base font-semibold text-text">{l.title}</span>
                <span className="block text-[13px] text-muted">
                  {formatPrice(listingPrice(l))}
                  {l.listingType === 'RENT' && ' /сар'} · {l.district.name} · {formatNumber(l.viewCount)} үзэлт
                </span>
              </span>
            </Link>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <Badge tone={listingStatusTone[l.status]}>{listingStatusLabel[l.status]}</Badge>
              <LinkButton to={`/listings/${l.id}/edit`} size="sm" variant="secondary" icon={Pencil}>
                Засах
              </LinkButton>
              {statusActions(l).map((a) => (
                <Button key={a.to} size="sm" variant="soft" disabled={busy} onClick={() => void changeStatus(l.id, a.to)}>
                  {a.label}
                </Button>
              ))}
              <button
                type="button"
                aria-label="Устгах"
                disabled={deletePending}
                onClick={() => void deleteWithConfirm(l.id, l.title)}
                className="rounded-sm p-2 text-text-2 hover:bg-danger-50 hover:text-danger"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
