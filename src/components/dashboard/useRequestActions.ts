import { useMutation, useQueryClient } from '@tanstack/react-query';
import { approveRentalRequest, cancelRentalRequest, rejectRentalRequest } from '@/api/rentalRequests';
import { qk } from '@/api/queryKeys';
import type { RentalRequest } from '@/api/types';
import { useConfirm } from '@/components/ui/confirm-context';
import { useToast } from '@/components/ui/toast-context';
import { errorMessage, isApiError } from '@/lib/errors';

/**
 * Хүсэлтийн үйлдлүүд: зөвшөөрөх, татгалзах (эзэмшигч), цуцлах (түрээслэгч).
 * Амжилттай ч, 409 (төлөв өөрчлөгдсөн) ч бай хүсэлтийн хоёр жагсаалт, миний зарлалууд,
 * самбарын тоолуурыг дахин татна — зөвшөөрөхөд зарлал RENTED болж бусад хүсэлт татгалзагддаг.
 */
export function useRequestActions() {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();

  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: qk.rentalRequests }),
      qc.invalidateQueries({ queryKey: qk.listings }),
      qc.invalidateQueries({ queryKey: qk.myStats }),
    ]);

  const onError = (err: unknown) => {
    toast.error(errorMessage(err));
    if (isApiError(err, 'CONFLICT') || isApiError(err, 'NOT_FOUND')) void refresh();
  };

  const approve = useMutation({
    mutationFn: (r: RentalRequest) => approveRentalRequest(r.id),
    onSuccess: () => toast.success('Хүсэлт зөвшөөрөгдлөө. Зарлал «Түрээслэгдсэн» боллоо.'),
    onError,
    onSettled: refresh,
  });
  const reject = useMutation({
    mutationFn: ({ r, reason }: { r: RentalRequest; reason?: string }) => rejectRentalRequest(r.id, reason),
    onSuccess: () => toast.success('Хүсэлтээс татгалзлаа'),
    onError,
    onSettled: refresh,
  });
  const cancel = useMutation({
    mutationFn: (r: RentalRequest) => cancelRentalRequest(r.id),
    onSuccess: () => toast.success('Хүсэлт цуцлагдлаа'),
    onError,
    onSettled: refresh,
  });

  return {
    async approve(r: RentalRequest) {
      const ok = await confirm({
        title: 'Хүсэлтийг зөвшөөрөх үү?',
        message: `Түрээслэгч: ${r.renter.fullName}. Зөвшөөрвөл «${r.listing.title}» зарлал «Түрээслэгдсэн» болж, энэ зарлалын бусад хүлээгдэж буй хүсэлт автоматаар татгалзагдана.`,
        confirmLabel: 'Зөвшөөрөх',
      });
      if (ok) await approve.mutateAsync(r).catch(() => undefined);
    },
    /** Шалтгааныг RejectModal асууна. Амжилттай бол true. */
    reject: (r: RentalRequest, reason?: string) =>
      reject
        .mutateAsync({ r, reason })
        .then(() => true)
        .catch(() => false),
    async cancel(r: RentalRequest) {
      const ok = await confirm({
        title: 'Хүсэлтийг цуцлах уу?',
        message: `«${r.listing.title}» зарлалд илгээсэн хүсэлт цуцлагдана. Дараа нь дахин илгээж болно.`,
        confirmLabel: 'Цуцлах',
        cancelLabel: 'Буцах',
        danger: true,
      });
      if (ok) await cancel.mutateAsync(r).catch(() => undefined);
    },
    /** Тухайн хүсэлт дээр үйлдэл явагдаж байгаа эсэх. */
    pendingId: (approve.isPending && approve.variables?.id) || (reject.isPending && reject.variables?.r.id) || (cancel.isPending && cancel.variables?.id) || null,
    rejectPending: reject.isPending,
  };
}
