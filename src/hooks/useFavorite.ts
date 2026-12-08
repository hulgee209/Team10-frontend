import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { addFavorite, removeFavorite } from '@/api/favorites';
import type { Paged } from '@/api/client';
import { qk } from '@/api/queryKeys';
import type { ListingDetail, ListingSearchItem } from '@/api/types';
import { useAuth } from '@/auth/useAuth';
import { useToast } from '@/components/ui/toast-context';
import { errorMessage } from '@/lib/errors';

/**
 * ♥ товч: `PUT/DELETE /favorites/:listingId`.
 * Cache-д байгаа хайлтын үр дүн, дэлгэрэнгүйн `isFavorite`-ийг шууд (optimistic) шинэчилнэ.
 * Нэвтрээгүй бол /login руу.
 */
export function useFavoriteToggle() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const setLocal = (listingId: number, isFavorite: boolean) => {
    qc.setQueriesData<Paged<ListingSearchItem>>({ queryKey: ['listings', 'search'] }, (old) =>
      old ? { ...old, items: old.items.map((i) => (i.id === listingId ? { ...i, isFavorite } : i)) } : old,
    );
    qc.setQueryData<ListingDetail>(qk.listing(listingId), (old) => (old ? { ...old, isFavorite } : old));
  };

  const mutation = useMutation({
    mutationFn: ({ listingId, favorite }: { listingId: number; favorite: boolean }) =>
      favorite ? addFavorite(listingId) : removeFavorite(listingId),
    onMutate: ({ listingId, favorite }) => setLocal(listingId, favorite),
    onError: (err, { listingId, favorite }) => {
      setLocal(listingId, !favorite);
      toast.error(errorMessage(err));
    },
    onSuccess: (_d, { favorite }) => {
      toast.success(favorite ? 'Хадгалсан зарлалд нэмлээ' : 'Хадгалсан зарлалаас хаслаа');
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.favorites }),
  });

  return (listingId: number, currentlyFavorite: boolean) => {
    if (!user) {
      toast.info('Зарлал хадгалахын тулд нэвтэрнэ үү.');
      navigate('/login', { state: { from: location } });
      return;
    }
    mutation.mutate({ listingId, favorite: !currentlyFavorite });
  };
}
