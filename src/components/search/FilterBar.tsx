import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Check, ChevronDown, Search, SlidersHorizontal } from 'lucide-react';
import { createSavedSearch } from '@/api/savedSearches';
import { qk } from '@/api/queryKeys';
import type { ListingQuery, ListingType, PropertyType } from '@/api/types';
import { useAuth } from '@/auth/useAuth';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Popover } from '@/components/ui/Popover';
import { Segmented } from '@/components/ui/Segmented';
import { useToast } from '@/components/ui/toast-context';
import { useAmenities, useDistricts } from '@/hooks/useLookups';
import { errorMessage, fieldErrors } from '@/lib/errors';
import { formatPriceShort } from '@/lib/format';
import { listingTypeLabel, propertyTypeLabel, toOptions } from '@/lib/labels';
import { PRICE_RANGES, priceRangeIndex, ROOM_OPTIONS, toSavedFilters } from '@/lib/searchParams';

interface FilterBarProps {
  query: ListingQuery;
  update: (patch: Partial<ListingQuery>) => void;
}

/** 01, 02 дэлгэцийн шүүлтүүрийн мөр. Бүх утга URL query-д. */
export function FilterBar({ query, update }: FilterBarProps) {
  const listingType: ListingType = query.listingType ?? 'RENT';
  const [text, setText] = useState(query.q ?? '');
  const [allOpen, setAllOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);

  // URL өөрчлөгдвөл (буцах товч) текстийг синк хийнэ.
  const [lastQ, setLastQ] = useState(query.q);
  if (lastQ !== query.q) {
    setLastQ(query.q);
    setText(query.q ?? '');
  }

  return (
    <div className="border-b border-border bg-surface">
      <div className="flex items-center gap-2 overflow-x-auto px-4 py-3.5 sm:px-6 xl:px-page [&::-webkit-scrollbar]:hidden">
        <form
          className="w-[300px] shrink-0"
          onSubmit={(e) => {
            e.preventDefault();
            update({ q: text.trim() || undefined });
          }}
        >
          <label className="flex items-center gap-2.5 rounded-full border border-border-strong px-3.5 py-2.5 focus-within:border-primary">
            <Search size={18} className="text-muted" />
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              onBlur={() => text.trim() !== (query.q ?? '') && update({ q: text.trim() || undefined })}
              placeholder="Хотхон, гудамж, түлхүүр үг…"
              maxLength={100}
              className="min-w-0 flex-1 bg-transparent text-sm placeholder:text-subtle focus:outline-none"
              aria-label="Түлхүүр үгээр хайх"
            />
          </label>
        </form>

        <Segmented
          aria-label="Зарлалын төрөл"
          value={listingType}
          onChange={(v) => update({ listingType: v, minPrice: undefined, maxPrice: undefined })}
          options={toOptions(listingTypeLabel)}
          className="shrink-0"
        />

        <PropertyTypeFilter value={query.propertyType} onChange={(v) => update({ propertyType: v })} />
        <PriceFilter listingType={listingType} min={query.minPrice} max={query.maxPrice} onChange={(minPrice, maxPrice) => update({ minPrice, maxPrice })} />
        <RoomsFilter value={query.rooms} onChange={(rooms) => update({ rooms })} />
        <DistrictFilter value={query.districtIds ?? []} onChange={(districtIds) => update({ districtIds })} />

        <button
          type="button"
          onClick={() => setAllOpen(true)}
          className={pillClass(!!(query.amenityIds?.length || query.minArea || query.maxArea))}
        >
          <SlidersHorizontal size={16} />
          Бүх шүүлтүүр
        </button>

        <span className="min-w-4 flex-1" />

        <Button variant="secondary" size="sm" icon={Bookmark} onClick={() => setSaveOpen(true)}>
          Хайлт хадгалах
        </Button>
      </div>

      <AllFiltersModal open={allOpen} onClose={() => setAllOpen(false)} query={query} update={update} />
      <SaveSearchModal open={saveOpen} onClose={() => setSaveOpen(false)} query={query} />
    </div>
  );
}

function pillClass(active: boolean) {
  return `flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2.5 text-sm font-medium transition-colors ${
    active ? 'bg-navy text-surface hover:bg-navy-2' : 'border border-border-strong bg-surface text-text hover:bg-surface-2'
  }`;
}

function Pill({ active, label, open, toggle }: { active: boolean; label: ReactNode; open: boolean; toggle: () => void }) {
  return (
    <button type="button" onClick={toggle} aria-expanded={open} className={pillClass(active)}>
      {label}
      <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
  );
}

function Option({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-3 rounded-sm px-3 py-2 text-left text-sm hover:bg-surface-2 ${selected ? 'font-semibold text-primary' : 'text-text-2'}`}
    >
      {children}
      {selected && <Check size={16} />}
    </button>
  );
}

function PropertyTypeFilter({ value, onChange }: { value?: PropertyType; onChange: (v?: PropertyType) => void }) {
  return (
    <Popover
      trigger={({ open, toggle }) => (
        <Pill active={!!value} open={open} toggle={toggle} label={value ? propertyTypeLabel[value] : 'Хөрөнгийн төрөл'} />
      )}
    >
      {(close) => (
        <>
          <Option selected={!value} onClick={() => (onChange(undefined), close())}>
            Бүх төрөл
          </Option>
          {toOptions(propertyTypeLabel).map((o) => (
            <Option key={o.value} selected={value === o.value} onClick={() => (onChange(o.value), close())}>
              {o.label}
            </Option>
          ))}
        </>
      )}
    </Popover>
  );
}

function priceLabel(type: ListingType, min?: number, max?: number) {
  const idx = priceRangeIndex(type, min, max);
  if (idx >= 0) return PRICE_RANGES[type][idx].label;
  if (min && max) return `${formatPriceShort(min)}–${formatPriceShort(max)} ₮`;
  if (min) return `${formatPriceShort(min)} ₮-өөс`;
  if (max) return `${formatPriceShort(max)} ₮ хүртэл`;
  return type === 'RENT' ? 'Сарын түрээс' : 'Үнэ';
}

function PriceFilter({ listingType, min, max, onChange }: { listingType: ListingType; min?: number; max?: number; onChange: (min?: number, max?: number) => void }) {
  return (
    <Popover trigger={({ open, toggle }) => <Pill active={!!(min || max)} open={open} toggle={toggle} label={priceLabel(listingType, min, max)} />}>
      {(close) => <PricePanel listingType={listingType} min={min} max={max} onApply={(a, b) => (onChange(a, b), close())} />}
    </Popover>
  );
}

function PricePanel({ listingType, min, max, onApply }: { listingType: ListingType; min?: number; max?: number; onApply: (min?: number, max?: number) => void }) {
  const [lo, setLo] = useState(min?.toString() ?? '');
  const [hi, setHi] = useState(max?.toString() ?? '');
  const invalid = !!lo && !!hi && Number(lo) > Number(hi);
  return (
    <div className="flex w-[280px] flex-col gap-1">
      <Option selected={!min && !max} onClick={() => onApply(undefined, undefined)}>
        Бүх үнэ
      </Option>
      {PRICE_RANGES[listingType].map((r) => (
        <Option key={r.label} selected={r.min === min && r.max === max} onClick={() => onApply(r.min, r.max)}>
          {r.label}
        </Option>
      ))}
      <div className="mt-1 flex flex-col gap-2 border-t border-border px-1 pb-1 pt-3">
        <p className="text-xs font-medium text-muted">Өөрөө оруулах (₮)</p>
        <div className="flex gap-2">
          <Input inputMode="numeric" placeholder="Доод" value={lo} onChange={(e) => setLo(e.target.value.replace(/\D/g, ''))} aria-label="Доод үнэ" />
          <Input inputMode="numeric" placeholder="Дээд" value={hi} onChange={(e) => setHi(e.target.value.replace(/\D/g, ''))} aria-label="Дээд үнэ" />
        </div>
        {invalid && <p className="text-xs text-danger">Доод үнэ дээд үнээс их байна.</p>}
        <Button size="sm" disabled={invalid} onClick={() => onApply(lo ? Number(lo) : undefined, hi ? Number(hi) : undefined)}>
          Хэрэглэх
        </Button>
      </div>
    </div>
  );
}

function RoomsFilter({ value, onChange }: { value?: number; onChange: (v?: number) => void }) {
  return (
    <Popover trigger={({ open, toggle }) => <Pill active={!!value} open={open} toggle={toggle} label={value ? `${value}+ өрөө` : 'Өрөө'} />}>
      {(close) => (
        <>
          <Option selected={!value} onClick={() => (onChange(undefined), close())}>
            Хамаагүй
          </Option>
          {ROOM_OPTIONS.map((r) => (
            <Option key={r} selected={value === r} onClick={() => (onChange(r), close())}>
              {r}+ өрөө
            </Option>
          ))}
        </>
      )}
    </Popover>
  );
}

function DistrictFilter({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const { data: districts = [] } = useDistricts();
  const first = districts.find((d) => d.id === value[0]);
  const label = !value.length ? 'Дүүрэг' : `${first?.name ?? 'Дүүрэг'}${value.length > 1 ? ` +${value.length - 1}` : ''}`;
  return (
    <Popover trigger={({ open, toggle }) => <Pill active={false} open={open} toggle={toggle} label={label} />}>
      {() => (
        <div className="flex max-h-80 flex-col gap-1 overflow-y-auto p-1">
          {districts.map((d) => (
            <Checkbox
              key={d.id}
              className="rounded-sm px-2 py-1.5 hover:bg-surface-2"
              checked={value.includes(d.id)}
              onChange={(c) => onChange(c ? [...value, d.id] : value.filter((id) => id !== d.id))}
              label={d.name}
            />
          ))}
          {value.length > 0 && (
            <button type="button" onClick={() => onChange([])} className="mt-1 rounded-sm px-2 py-1.5 text-left text-sm font-semibold text-primary hover:bg-surface-2">
              Цэвэрлэх
            </button>
          )}
        </div>
      )}
    </Popover>
  );
}

function AllFiltersModal({ open, onClose, query, update }: { open: boolean; onClose: () => void } & FilterBarProps) {
  const { data: amenities = [] } = useAmenities();
  const [draft, setDraft] = useState({ minArea: '', maxArea: '', amenityIds: [] as number[] });

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- модал нээгдэх бүрт URL-ийн утгаар эхлүүлнэ
      setDraft({
        minArea: query.minArea?.toString() ?? '',
        maxArea: query.maxArea?.toString() ?? '',
        amenityIds: query.amenityIds ?? [],
      });
    }
  }, [open, query.minArea, query.maxArea, query.amenityIds]);

  const apply = () => {
    update({
      minArea: draft.minArea ? Number(draft.minArea) : undefined,
      maxArea: draft.maxArea ? Number(draft.maxArea) : undefined,
      amenityIds: draft.amenityIds,
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Бүх шүүлтүүр" width={560}>
      <div className="flex flex-col gap-6">
        <div>
          <p className="mb-2 text-sm font-semibold text-text">Талбай (м²)</p>
          <div className="flex gap-2.5">
            <Input inputMode="decimal" placeholder="Доод" value={draft.minArea} onChange={(e) => setDraft((d) => ({ ...d, minArea: e.target.value.replace(/[^\d.]/g, '') }))} aria-label="Доод талбай" containerClassName="flex-1" />
            <Input inputMode="decimal" placeholder="Дээд" value={draft.maxArea} onChange={(e) => setDraft((d) => ({ ...d, maxArea: e.target.value.replace(/[^\d.]/g, '') }))} aria-label="Дээд талбай" containerClassName="flex-1" />
          </div>
        </div>
        <div>
          <p className="mb-1 text-sm font-semibold text-text">Тохижилт</p>
          <p className="mb-3 text-xs text-muted">Сонгосон бүгдийг агуулсан зарлалууд</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
            {amenities.map((a) => (
              <Checkbox
                key={a.id}
                checked={draft.amenityIds.includes(a.id)}
                onChange={(c) => setDraft((d) => ({ ...d, amenityIds: c ? [...d.amenityIds, a.id] : d.amenityIds.filter((x) => x !== a.id) }))}
                label={a.name}
              />
            ))}
          </div>
        </div>
        <div className="flex gap-2.5">
          <Button variant="secondary" className="flex-1" onClick={() => setDraft({ minArea: '', maxArea: '', amenityIds: [] })}>
            Цэвэрлэх
          </Button>
          <Button className="flex-1" onClick={apply}>
            Хэрэглэх
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** `POST /saved-searches` `{ name, filters }` — нэвтрээгүй бол /login. */
function SaveSearchModal({ open, onClose, query }: { open: boolean; onClose: () => void; query: ListingQuery }) {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const { data: districts = [] } = useDistricts();
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: () => createSavedSearch({ name: name.trim(), filters: toSavedFilters(query) }),
    onSuccess: () => {
      toast.success('Хайлт хадгалагдлаа');
      void qc.invalidateQueries({ queryKey: qk.savedSearches });
      onClose();
    },
    onError: (err) => setError(fieldErrors(err).name ?? errorMessage(err)),
  });

  useEffect(() => {
    if (!open) return;
    if (!user) {
      onClose();
      toast.info('Хайлт хадгалахын тулд нэвтэрнэ үү.');
      navigate('/login', { state: { from: location } });
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- нээгдэх бүрт санал болгох нэр
    setName(defaultName(query, districts.map((d) => ({ id: d.id, name: d.name }))));
    setError('');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Modal open={open && !!user} onClose={onClose} title="Хайлт хадгалах" width={480} dismissable={!mutation.isPending}>
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return setError('Нэр оруулна уу.');
          mutation.mutate();
        }}
      >
        <Input label="Нэр" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} error={error} />
        <p className="text-xs text-muted">
          Зарлалын төрөл, хөрөнгийн төрөл, дүүрэг, үнэ, өрөө, тохижилт хадгалагдана. Түлхүүр үг болон талбайн шүүлтүүр хадгалагдахгүй.
        </p>
        <div className="flex gap-2.5">
          <Button variant="secondary" className="flex-1" onClick={onClose} disabled={mutation.isPending}>
            Болих
          </Button>
          <Button type="submit" className="flex-1" icon={Bookmark} loading={mutation.isPending}>
            Хадгалах
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function defaultName(q: ListingQuery, districts: { id: number; name: string }[]) {
  const parts: string[] = [];
  const names = (q.districtIds ?? []).map((id) => districts.find((d) => d.id === id)?.name).filter(Boolean);
  if (names.length) parts.push(names.join(', '));
  if (q.rooms) parts.push(`${q.rooms}+ өрөө`);
  parts.push(q.propertyType ? propertyTypeLabel[q.propertyType] : 'зарлал');
  parts.push(q.listingType === 'SALE' ? '(худалдах)' : '(түрээс)');
  return parts.join(' ').slice(0, 100);
}
