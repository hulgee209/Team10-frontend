import { useMutation, useQueryClient } from '@tanstack/react-query';
import { changeListingStatus, deleteListing } from '@/api/listings';
import { qk } from '@/api/queryKeys';
import type { SettableListingStatus } from '@/api/types';
import { useConfirm } from '@/components/ui/confirm-context';
import { useToast } from '@/components/ui/toast-context';
import { errorMessage, isApiError } from '@/lib/errors';
import { listingStatusLabel } from '@/lib/labels';
import { compareStore } from '@/lib/compareStore';

/** Эзэмшигчийн үйлдэл: төлөв солих (`PATCH /listings/:id/status`), устгах (`DELETE /listings/:id`). */
export function useListingActions() {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();

  const refresh = () => qc.invalidateQueries({ queryKey: qk.listings });

  const status = useMutation({
    mutationFn: ({ id, to }: { id: number; to: SettableListingStatus }) => changeListingStatus(id, to),
    onSuccess: (l) => toast.success(`Зарлалын төлөв: ${listingStatusLabel[l.status]}`),
    onError: (err) => toast.error(errorMessage(err)),
    // 409 (төлөв аль хэдийн өөрчлөгдсөн) үед ч өгөгдлийг дахин татна.
    onSettled: () => refresh(),
  });

  const remove = useMutation({
    mutationFn: (id: number) => deleteListing(id),
    onSuccess: (_d, id) => {
      compareStore.remove(id);
      toast.success('Зарлал устгагдлаа');
    },
    onError: (err) => {
      toast.error(errorMessage(err));
      if (isApiError(err, 'NOT_FOUND')) void refresh();
    },
    onSettled: () => refresh(),
  });

  return {
    changeStatus: (id: number, to: SettableListingStatus) => status.mutateAsync({ id, to }).catch(() => undefined),
    statusPending: status.isPending ? status.variables : undefined,
    /** Баталгаажуулсны дараа устгана. Устгасан бол true. */
    async deleteWithConfirm(id: number, title: string) {
      const ok = await confirm({
        title: 'Зарлалыг устгах уу?',
        message: `«${title}» зарлал түүний зураг, ирсэн хүсэлт, чаттайгаа бүрмөсөн устна. Энэ үйлдлийг буцаах боломжгүй.`,
        confirmLabel: 'Устгах',
        danger: true,
      });
      if (!ok) return false;
      try {
        await remove.mutateAsync(id);
        return true;
      } catch {
        return false;
      }
    },
    deletePending: remove.isPending,
  };
}
