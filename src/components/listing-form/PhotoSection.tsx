import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Loader2, Star, Trash2 } from 'lucide-react';
import { deleteListingPhoto, uploadListingPhotos } from '@/api/listings';
import { qk } from '@/api/queryKeys';
import type { ListingDetail, ListingPhoto } from '@/api/types';
import { useConfirm } from '@/components/ui/confirm-context';
import { useToast } from '@/components/ui/toast-context';
import { errorMessage } from '@/lib/errors';
import { ACCEPT, MAX_PHOTOS, pickValidFiles, type LocalPhoto } from './photoFiles';

const SECTION_HINT = `Эхний зураг нүүр зураг болно · JPEG, PNG, WebP · 5 MB хүртэл · ${MAX_PHOTOS} хүртэл`;

// ------------------------------------------------------------------ шинэ зарлал (локал)

export function LocalPhotoSection({ photos, onChange }: { photos: LocalPhoto[]; onChange: (p: LocalPhoto[]) => void }) {
  const toast = useToast();
  // Unmount үед blob URL-уудыг чөлөөлнө.
  const latest = useRef(photos);
  useEffect(() => {
    latest.current = photos;
  }, [photos]);
  useEffect(() => () => latest.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const add = (files: File[]) => {
    const { ok, errors } = pickValidFiles(files, photos.length);
    errors.forEach((e) => toast.error(e));
    onChange([...photos, ...ok.map((file) => ({ key: `${file.name}-${file.size}-${Math.random()}`, file, url: URL.createObjectURL(file) }))]);
  };
  const remove = (key: string) => {
    const p = photos.find((x) => x.key === key);
    if (p) URL.revokeObjectURL(p.url);
    onChange(photos.filter((x) => x.key !== key));
  };
  const makeCover = (key: string) => {
    const p = photos.find((x) => x.key === key);
    if (p) onChange([p, ...photos.filter((x) => x.key !== key)]);
  };

  return (
    <PhotoGrid hint={SECTION_HINT} canAdd={photos.length < MAX_PHOTOS} onAdd={add}>
      {photos.map((p, i) => (
        <PhotoTile key={p.key} url={p.url} cover={i === 0} onRemove={() => remove(p.key)} onMakeCover={i > 0 ? () => makeCover(p.key) : undefined} />
      ))}
    </PhotoGrid>
  );
}

// ------------------------------------------------------------------ засах (серверт шууд)

/**
 * Засах үед зураг шууд серверт: `POST /listings/:id/photos`, `DELETE /listings/:id/photos/:photoId`.
 * Backend-д дараалал солих endpoint байхгүй тул нүүр зураг = хамгийн эхэнд оруулсан зураг.
 */
export function RemotePhotoSection({ listingId, photos }: { listingId: number; photos: ListingPhoto[] }) {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [deleting, setDeleting] = useState<number | null>(null);

  const setPhotos = (next: ListingPhoto[]) => {
    qc.setQueryData<ListingDetail>(qk.listing(listingId), (old) => (old ? { ...old, photos: next } : old));
    void qc.invalidateQueries({ queryKey: qk.listings, refetchType: 'none' });
  };

  const upload = useMutation({
    mutationFn: (files: File[]) => uploadListingPhotos(listingId, files),
    onSuccess: (next) => {
      setPhotos(next);
      toast.success('Зураг нэмэгдлээ');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const remove = async (photo: ListingPhoto, isCover: boolean) => {
    const ok = await confirm({
      title: 'Зургийг устгах уу?',
      message: isCover ? 'Энэ бол нүүр зураг. Устгавал дараагийн зураг нүүр зураг болно.' : 'Устгасан зургийг буцаах боломжгүй.',
      confirmLabel: 'Устгах',
      danger: true,
    });
    if (!ok) return;
    setDeleting(photo.id);
    try {
      setPhotos(await deleteListingPhoto(listingId, photo.id));
      toast.success('Зураг устгагдлаа');
    } catch (err) {
      toast.error(errorMessage(err));
      void qc.invalidateQueries({ queryKey: qk.listing(listingId) });
    } finally {
      setDeleting(null);
    }
  };

  const add = (files: File[]) => {
    const { ok, errors } = pickValidFiles(files, photos.length);
    errors.forEach((e) => toast.error(e));
    if (ok.length) upload.mutate(ok);
  };

  return (
    <PhotoGrid hint={`${SECTION_HINT} · Зураг шууд хадгалагдана`} canAdd={photos.length < MAX_PHOTOS} onAdd={add} uploading={upload.isPending}>
      {photos.map((p, i) => (
        <PhotoTile key={p.id} url={p.url} cover={i === 0} busy={deleting === p.id} onRemove={() => remove(p, i === 0)} />
      ))}
    </PhotoGrid>
  );
}

// ------------------------------------------------------------------ дэлгэц

function PhotoGrid({
  hint,
  canAdd,
  onAdd,
  uploading,
  children,
}: {
  hint: string;
  canAdd: boolean;
  onAdd: (files: File[]) => void;
  uploading?: boolean;
  children: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  return (
    <div>
      <p className="mb-4 text-[13px] text-muted">{hint}</p>
      <div
        className="grid grid-cols-2 gap-3 sm:grid-cols-4"
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (canAdd && !uploading) onAdd([...e.dataTransfer.files]);
        }}
      >
        {children}
        {canAdd && (
          <button
            type="button"
            disabled={uploading}
            onClick={() => input.current?.click()}
            className={`flex aspect-[150/112] flex-col items-center justify-center gap-2 rounded-md border border-dashed text-[13px] text-muted transition-colors hover:border-primary hover:text-primary disabled:cursor-wait ${
              dragOver ? 'border-primary bg-primary-50 text-primary' : 'border-border-strong bg-surface-2'
            }`}
          >
            {uploading ? <Loader2 size={20} className="animate-spin" /> : <ImagePlus size={20} />}
            {uploading ? 'Оруулж байна…' : 'Зураг нэмэх'}
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={ACCEPT.join(',')}
        multiple
        hidden
        onChange={(e) => {
          onAdd([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
    </div>
  );
}

function PhotoTile({ url, cover, busy, onRemove, onMakeCover }: { url: string; cover: boolean; busy?: boolean; onRemove: () => void; onMakeCover?: () => void }) {
  return (
    <div className={`group relative aspect-[150/112] overflow-hidden rounded-md bg-surface-2 ${busy ? 'opacity-50' : ''}`}>
      <img src={url} alt="" className="h-full w-full object-cover" />
      {cover && <span className="absolute left-2 top-2 rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-primary">Нүүр</span>}
      <button
        type="button"
        onClick={onRemove}
        disabled={busy}
        aria-label="Зургийг устгах"
        className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-surface text-danger shadow-card hover:bg-danger-50"
      >
        <Trash2 size={13} />
      </button>
      {onMakeCover && (
        <button
          type="button"
          onClick={onMakeCover}
          className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1 rounded-sm bg-surface/90 py-1 text-[11px] font-semibold text-text opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-100"
        >
          <Star size={12} /> Нүүр болгох
        </button>
      )}
    </div>
  );
}
