import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ImageOff, Send } from 'lucide-react';
import { createRentalRequest } from '@/api/rentalRequests';
import { qk } from '@/api/queryKeys';
import type { ListingDetail } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/toast-context';
import { errorMessage, fieldErrors, isApiError } from '@/lib/errors';
import { formatPrice, toDateInput } from '@/lib/format';

interface Props {
  listing: ListingDetail;
  open: boolean;
  onClose: () => void;
}

/**
 * 04 Түрээсийн хүсэлт илгээх — `POST /rental-requests` `{ listingId, startDate, months, note? }`.
 * Эхний төлбөр = сарын түрээс + барьцаа (frontend тооцно). 409 → «Та энэ зарлалд хүсэлт илгээсэн байна».
 */
export function RentalRequestModal({ listing, open, onClose }: Props) {
  const qc = useQueryClient();
  const toast = useToast();
  const today = toDateInput(new Date());
  const minMonths = listing.minMonths ?? 1;
  const [startDate, setStartDate] = useState(() =>
    listing.availableFrom && listing.availableFrom.slice(0, 10) > today ? listing.availableFrom.slice(0, 10) : today,
  );
  const [months, setMonths] = useState(String(Math.max(minMonths, 12)));
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: () =>
      createRentalRequest({ listingId: listing.id, startDate, months: Number(months), ...(note.trim() ? { note: note.trim() } : {}) }),
    onSuccess: () => {
      toast.success('Хүсэлт илгээгдлээ. Эзэмшигч хариу өгөхөд мэдэгдэл ирнэ.');
      void qc.invalidateQueries({ queryKey: qk.rentalRequests });
      onClose();
    },
    onError: (err) => {
      if (isApiError(err, 'CONFLICT')) {
        toast.error(errorMessage(err));
        void qc.invalidateQueries({ queryKey: qk.listing(listing.id) });
        void qc.invalidateQueries({ queryKey: qk.rentalRequests });
        onClose();
        return;
      }
      const fe = fieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe);
      else {
        // «Хамгийн багадаа 6 сар», «Эхлэх огноо өнгөрсөн…» зэрэг BAD_REQUEST-ийг талбарт нь.
        const msg = errorMessage(err);
        if (/сар түрээслэнэ/.test(msg)) setErrors({ months: msg });
        else if (/огноо/.test(msg)) setErrors({ startDate: msg });
        else toast.error(msg);
      }
    },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    const m = Number(months);
    if (!startDate) local.startDate = 'Эхлэх огноо сонгоно уу.';
    else if (startDate < today) local.startDate = 'Эхлэх огноо өнгөрсөн байж болохгүй.';
    if (!Number.isInteger(m) || m < 1) local.months = 'Сарын тоо оруулна уу.';
    else if (m < minMonths) local.months = `Хамгийн багадаа ${minMonths} сар`;
    else if (m > 120) local.months = 'Хамгийн ихдээ 120 сар.';
    setErrors(local);
    if (!Object.keys(local).length) mutation.mutate();
  };

  const rent = listing.monthlyRent ?? 0;
  const deposit = listing.deposit ?? 0;
  const cover = listing.photos[0]?.url;

  return (
    <Modal open={open} onClose={onClose} title="Түрээсийн хүсэлт" dismissable={!mutation.isPending}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <div className="flex items-center gap-3.5 rounded-lg border border-border p-3">
          {cover ? (
            <img src={cover} alt="" className="h-16 w-[84px] shrink-0 rounded-md object-cover" />
          ) : (
            <span className="flex h-16 w-[84px] shrink-0 items-center justify-center rounded-md bg-surface-2 text-subtle">
              <ImageOff size={20} />
            </span>
          )}
          <div className="min-w-0">
            <p className="line-clamp-1 text-[15px] font-semibold text-text">{listing.title}</p>
            <p className="text-[13px] text-muted">
              {formatPrice(listing.monthlyRent)} /сар{listing.minMonths ? ` · хамгийн багадаа ${listing.minMonths} сар` : ''}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Input
            label="Эхлэх огноо"
            type="date"
            min={today}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            error={errors.startDate}
          />
          <Input
            label="Хугацаа (сар)"
            type="number"
            inputMode="numeric"
            min={minMonths}
            max={120}
            value={months}
            onChange={(e) => setMonths(e.target.value)}
            error={errors.months}
          />
        </div>

        <Textarea
          label="Эзэмшигчид хэлэх зүйл (заавал биш)"
          placeholder="Хэдүүлээ амьдрах, ажил эрхлэлт гэх мэт… (1000 тэмдэгт)"
          maxLength={1000}
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          error={errors.note}
        />

        <dl className="flex flex-col gap-2 rounded-lg bg-surface-2 px-4 py-3.5 text-sm">
          <Row label="Сарын түрээс" value={formatPrice(rent)} />
          <Row label="Барьцаа" value={formatPrice(deposit)} />
          <div className="my-1 h-px bg-border" />
          <Row label="Эхний төлбөр" value={formatPrice(rent + deposit)} strong />
        </dl>

        <div className="flex gap-2.5">
          <Button variant="secondary" className="flex-1" onClick={onClose} disabled={mutation.isPending}>
            Цуцлах
          </Button>
          <Button type="submit" className="flex-1" icon={Send} loading={mutation.isPending}>
            Хүсэлт илгээх
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className={strong ? 'font-bold text-text' : 'text-text'}>{value}</dd>
    </div>
  );
}
