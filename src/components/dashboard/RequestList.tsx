import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, ImageOff, Info, MessageCircle, Star, X } from 'lucide-react';
import { getConversations, startConversation } from '@/api/conversations';
import { qk } from '@/api/queryKeys';
import { getRentalRequest } from '@/api/rentalRequests';
import type { RentalRequest } from '@/api/types';
import { getUser } from '@/api/users';
import { useAuth } from '@/auth/useAuth';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/toast-context';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatPrice, formatRelative } from '@/lib/format';
import { requestStatusLabel, requestStatusTone } from '@/lib/labels';
import { RejectModal, ReviewModal, type ReviewTarget } from './RequestModals';
import { useRequestActions } from './useRequestActions';

type Side = 'received' | 'sent';

/** Ирсэн (эзэмшигч) эсвэл илгээсэн (түрээслэгч) хүсэлтүүдийн хүснэгт. */
export function RequestList({ side, requests }: { side: Side; requests: RentalRequest[] }) {
  const actions = useRequestActions();
  const [rejecting, setRejecting] = useState<RentalRequest | null>(null);
  const [reviewing, setReviewing] = useState<ReviewTarget | null>(null);
  const { user } = useAuth();
  // Эзэмшигч чат эхлүүлж чадахгүй (POST /conversations нь зөвхөн үйлчлүүлэгчид) — байгаа чат руу л холбоно.
  const { data: conversations = [] } = useQuery({ queryKey: qk.conversations, queryFn: getConversations, enabled: side === 'received' && !!user, staleTime: 60_000 });

  return (
    <>
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,0.7fr)_390px] gap-6 border-b border-border bg-surface-2 px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wide text-muted xl:grid">
          <span>{side === 'received' ? 'Түрээслэгч' : 'Зарлал'}</span>
          <span>{side === 'received' ? 'Зарлал' : 'Үнэ'}</span>
          <span>Эхлэх · хугацаа</span>
          <span>Төлөв</span>
        </div>
        <ul className="divide-y divide-border">
          {requests.map((r) => (
            <RequestRow
              key={r.id}
              side={side}
              request={r}
              busy={actions.pendingId === r.id}
              conversationId={conversations.find((c) => c.listing.id === r.listingId && c.otherUser.id === r.renterId)?.id}
              onApprove={() => void actions.approve(r)}
              onReject={() => setRejecting(r)}
              onCancel={() => void actions.cancel(r)}
              onReview={setReviewing}
            />
          ))}
        </ul>
      </div>
      <RejectModal request={rejecting} onClose={() => setRejecting(null)} onReject={actions.reject} pending={actions.rejectPending} />
      <ReviewModal target={reviewing} onClose={() => setReviewing(null)} />
    </>
  );
}

interface RowProps {
  side: Side;
  request: RentalRequest;
  busy: boolean;
  conversationId?: number;
  onApprove: () => void;
  onReject: () => void;
  onCancel: () => void;
  onReview: (t: ReviewTarget) => void;
}

function RequestRow({ side, request: r, busy, conversationId, onApprove, onReject, onCancel, onReview }: RowProps) {
  const pending = r.status === 'PENDING';
  const quote = r.note?.trim();
  return (
    <li className={`px-5 py-4 sm:px-6 ${busy ? 'opacity-60' : ''}`}>
      <div className="grid grid-cols-1 items-center gap-3 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,0.7fr)_390px] xl:gap-6">
        {side === 'received' ? (
          <>
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={r.renter.fullName} url={r.renter.avatarUrl} size={40} />
              <div className="min-w-0">
                <Link to={`/users/${r.renter.id}`} className="block truncate text-[15px] font-semibold text-text hover:text-primary hover:underline">
                  {r.renter.fullName}
                </Link>
                <p className="text-xs text-subtle">
                  {formatRelative(r.createdAt)}
                  {r.renter.phone && ` · ${r.renter.phone}`}
                </p>
              </div>
            </div>
            <ListingCell request={r} />
          </>
        ) : (
          <>
            <ListingCell request={r} />
            <p className="text-sm text-text-2">
              {formatPrice(r.listing.monthlyRent)} <span className="text-muted">/сар</span>
              <span className="block text-xs text-subtle">илгээсэн {formatRelative(r.createdAt)}</span>
            </p>
          </>
        )}
        <div>
          <p className="text-[15px] text-text">{formatDate(r.startDate)}</p>
          <p className="text-xs text-muted">{r.months} сар</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap xl:justify-between">
          <Badge tone={requestStatusTone[r.status]}>{requestStatusLabel[r.status]}</Badge>
          <div className="flex items-center gap-2">
            {side === 'received' ? <OwnerChat conversationId={conversationId} /> : <RenterChat listingId={r.listingId} />}
            {pending && side === 'received' && (
              <>
                <Button size="sm" variant="secondary" disabled={busy} onClick={onReject}>
                  Татгалзах
                </Button>
                <Button size="sm" icon={Check} disabled={busy} onClick={onApprove}>
                  Зөвшөөрөх
                </Button>
              </>
            )}
            {pending && side === 'sent' && (
              <Button size="sm" variant="secondary" icon={X} disabled={busy} onClick={onCancel}>
                Цуцлах
              </Button>
            )}
            {r.status === 'APPROVED' && <ReviewButton side={side} request={r} onReview={onReview} />}
          </div>
        </div>
      </div>
      {quote && <p className="mt-3 rounded-md bg-surface-2 px-4 py-2.5 text-sm text-text-2">“{quote}”</p>}
      {r.status === 'REJECTED' && r.rejectReason && (
        <p className="mt-3 flex items-start gap-2 rounded-md bg-danger-50 px-4 py-2.5 text-sm text-danger">
          <Info size={16} className="mt-0.5 shrink-0" /> Татгалзсан шалтгаан: {r.rejectReason}
        </p>
      )}
    </li>
  );
}

function ListingCell({ request: r }: { request: RentalRequest }) {
  return (
    <Link to={`/listings/${r.listingId}`} className="flex min-w-0 items-center gap-3 hover:text-primary">
      {r.listing.coverUrl ? (
        <img src={r.listing.coverUrl} alt="" className="h-10 w-12 shrink-0 rounded-sm object-cover" />
      ) : (
        <span className="flex h-10 w-12 shrink-0 items-center justify-center rounded-sm bg-surface-2 text-subtle">
          <ImageOff size={16} />
        </span>
      )}
      <span className="truncate text-[15px] text-text">{r.listing.title}</span>
    </Link>
  );
}

function OwnerChat({ conversationId }: { conversationId?: number }) {
  if (!conversationId) {
    return (
      <span title="Түрээслэгч чат эхлүүлээгүй байна" className="p-2 text-border-strong">
        <MessageCircle size={18} />
      </span>
    );
  }
  return (
    <Link to={`/chat/${conversationId}`} aria-label="Чат" className="rounded-sm p-2 text-text-2 hover:bg-surface-2 hover:text-primary">
      <MessageCircle size={18} />
    </Link>
  );
}

function RenterChat({ listingId }: { listingId: number }) {
  const navigate = useNavigate();
  const toast = useToast();
  const chat = useMutation({
    mutationFn: () => startConversation(listingId),
    onSuccess: (c) => navigate(`/chat/${c.id}`),
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <button type="button" aria-label="Эзэмшигчтэй чатлах" disabled={chat.isPending} onClick={() => chat.mutate()} className="rounded-sm p-2 text-text-2 hover:bg-surface-2 hover:text-primary">
      <MessageCircle size={18} />
    </button>
  );
}

/**
 * Жагсаалтын хариунд үнэлгээ байхгүй тул APPROVED хүсэлт бүрийн дэлгэрэнгүйг
 * (`GET /rental-requests/:id`, `reviews[]`-тэй) татаж «үнэлсэн эсэх»-ийг мэднэ.
 * Түрээслэгч эзэмшигчийг үнэлэх бол нэрийг `GET /users/:ownerId`-ээс авна.
 */
function ReviewButton({ side, request, onReview }: { side: Side; request: RentalRequest; onReview: (t: ReviewTarget) => void }) {
  const { user } = useAuth();
  const ownerId = request.listing.ownerId;
  const { data: detail } = useQuery({ queryKey: qk.rentalRequest(request.id), queryFn: () => getRentalRequest(request.id), staleTime: 60_000 });
  const { data: owner } = useQuery({ queryKey: qk.user(ownerId), queryFn: () => getUser(ownerId), enabled: side === 'sent', staleTime: 5 * 60_000 });
  if (!detail || !user) return null;

  const mine = detail.reviews.find((r) => r.authorId === user.id);
  const target =
    side === 'received'
      ? { name: request.renter.fullName, avatarUrl: request.renter.avatarUrl, targetUserId: request.renterId }
      : owner
        ? { name: owner.fullName, avatarUrl: owner.avatarUrl, targetUserId: ownerId }
        : null;
  if (!target) return null;

  return (
    <Button size="sm" variant={mine ? 'ghost' : 'soft'} icon={Star} onClick={() => onReview({ request, existing: mine, ...target })}>
      {mine ? `Үнэлсэн (${mine.rating})` : 'Үнэлгээ үлдээх'}
    </Button>
  );
}
