import { useRef, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Map as LeafletMap } from 'leaflet';
import { KeyRound, LocateFixed, Tag, TrendingDown, TrendingUp } from 'lucide-react';
import { qk } from '@/api/queryKeys';
import { getDistrictStats } from '@/api/stats';
import { PROPERTY_TYPES, type ListingType } from '@/api/types';
import { BaseMap } from '@/components/map/BaseMap';
import { UB_CENTER } from '@/components/map/geo';
import { HomeMarker } from '@/components/map/PriceMarker';
import { Checkbox } from '@/components/ui/Checkbox';
import { Chip } from '@/components/ui/Chip';
import { Input, Select, Textarea } from '@/components/ui/Field';
import { useToast } from '@/components/ui/toast-context';
import { useAmenities, useDistricts } from '@/hooks/useLookups';
import { formatNumber, pricePerSqm, toDateInput } from '@/lib/format';
import { propertyTypeLabel } from '@/lib/labels';
import { digitsOnly, parseNumber, type FieldName, type FormErrors, type FormValues } from './formState';

export interface SectionProps {
  values: FormValues;
  errors: FormErrors;
  set: <K extends FieldName>(field: K, value: FormValues[K]) => void;
}

export function FormSection({ id, title, subtitle, children }: { id: string; title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-lg border border-border bg-surface p-6 sm:p-7">
      <h2 className="text-xl font-bold tracking-snug text-text">{title}</h2>
      {subtitle && <p className="mt-1 text-[13px] text-muted">{subtitle}</p>}
      <div className="mt-5 flex flex-col gap-5">{children}</div>
    </section>
  );
}

/** «2 800 000» гэж бүлэглэж харуулна, төлөвт зөвхөн цифр хадгална. */
function MoneyInput({ value, onChange, ...rest }: { value: string; onChange: (v: string) => void; label: string; error?: string; placeholder?: string }) {
  return (
    <Input
      {...rest}
      inputMode="numeric"
      autoComplete="off"
      value={value ? formatNumber(Number(value)) : ''}
      onChange={(e) => onChange(digitsOnly(e.target.value))}
      trailing="₮"
    />
  );
}

function NumberInput({ value, onChange, ...rest }: { value: string; onChange: (v: string) => void; label: string; error?: string; placeholder?: string; decimal?: boolean }) {
  const { decimal, ...props } = rest;
  return (
    <Input
      {...props}
      inputMode={decimal ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(decimal ? /[^\d.,]/g : /[^\d-]/g, ''))}
    />
  );
}

// ------------------------------------------------------------------ 1. төрөл, гарчиг

const TYPE_CARDS: { value: ListingType; title: string; text: string; icon: typeof KeyRound }[] = [
  { value: 'RENT', title: 'Түрээслүүлэх', text: 'Сарын түрээстэй', icon: KeyRound },
  { value: 'SALE', title: 'Худалдах', text: 'Нэг удаагийн үнэ', icon: Tag },
];

export function BasicsSection({ values, errors, set, typeLocked }: SectionProps & { typeLocked: boolean }) {
  return (
    <FormSection
      id="basics"
      title="Төрөл, гарчиг"
      subtitle={typeLocked ? 'Зарлалын төрлийг (түрээс / худалдах) өөрчлөх боломжгүй' : 'Зарлалын төрлийг нийтэлсний дараа өөрчлөх боломжгүй'}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Зарлалын төрөл">
        {TYPE_CARDS.map(({ value, title, text, icon: Icon }) => {
          const active = values.listingType === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={typeLocked && !active}
              onClick={() => set('listingType', value)}
              className={`flex items-center gap-3.5 rounded-md border px-5 py-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                active ? 'border-2 border-primary bg-primary-50 px-[19px] py-[15px]' : 'border-border-strong bg-surface hover:bg-surface-2'
              }`}
            >
              <Icon size={20} className={active ? 'text-primary' : 'text-text-2'} />
              <span>
                <span className="block text-[15px] font-semibold text-text">{title}</span>
                <span className="block text-xs text-muted">{text}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Үл хөдлөхийн төрөл">
        {PROPERTY_TYPES.map((t) => (
          <Chip key={t} active={values.propertyType === t} onClick={() => set('propertyType', t)}>
            {propertyTypeLabel[t]}
          </Chip>
        ))}
      </div>
      <Input
        label="Гарчиг (150 тэмдэгт) *"
        value={values.title}
        maxLength={150}
        placeholder="Жишээ нь: 13-р хороололд 2 өрөө байр"
        error={errors.title}
        onChange={(e) => set('title', e.target.value)}
      />
      <Textarea
        label="Тайлбар"
        rows={4}
        value={values.description}
        maxLength={5000}
        placeholder="Байрны онцлог, ойр орчны дэд бүтэц, үзэх цаг…"
        error={errors.description}
        hint={`${values.description.length} / 5000`}
        onChange={(e) => set('description', e.target.value)}
      />
    </FormSection>
  );
}

// ------------------------------------------------------------------ 2. үнэ, нөхцөл

export function PriceSection({ values, errors, set }: SectionProps) {
  const rent = values.listingType === 'RENT';
  return (
    <FormSection id="price" title="Үнэ, нөхцөл">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {rent ? (
          <>
            <MoneyInput label="Сарын түрээс (₮) *" value={values.monthlyRent} error={errors.monthlyRent} onChange={(v) => set('monthlyRent', v)} />
            <MoneyInput label="Барьцаа (₮)" value={values.deposit} error={errors.deposit} onChange={(v) => set('deposit', v)} />
            <NumberInput label="Хамгийн бага хугацаа (сар)" value={values.minMonths} error={errors.minMonths} placeholder="1–120" onChange={(v) => set('minMonths', v)} />
          </>
        ) : (
          <MoneyInput label="Үнэ (₮) *" value={values.salePrice} error={errors.salePrice} onChange={(v) => set('salePrice', v)} />
        )}
        <Input
          type="date"
          label={rent ? 'Орох боломжтой огноо' : 'Чөлөөлөх огноо'}
          value={values.availableFrom}
          min={toDateInput(new Date())}
          error={errors.availableFrom}
          onChange={(e) => set('availableFrom', e.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {rent && <Checkbox checked={values.utilitiesIncluded} onChange={(v) => set('utilitiesIncluded', v)} label="Ашиглалтын төлбөр багтсан" />}
        <Checkbox checked={values.priceNegotiable} onChange={(v) => set('priceNegotiable', v)} label="Үнэ тохирно" />
      </div>
    </FormSection>
  );
}

// ------------------------------------------------------------------ 3. үзүүлэлт

export function DetailsSection({ values, errors, set }: SectionProps) {
  return (
    <FormSection id="details" title="Үзүүлэлт">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <NumberInput decimal label="Талбай (м²) *" value={values.areaM2} error={errors.areaM2} onChange={(v) => set('areaM2', v)} />
        <NumberInput label="Өрөө" value={values.rooms} error={errors.rooms} onChange={(v) => set('rooms', v)} />
        <NumberInput label="Угаалгын өрөө" value={values.bathrooms} error={errors.bathrooms} onChange={(v) => set('bathrooms', v)} />
        <NumberInput label="Давхар" value={values.floor} error={errors.floor} onChange={(v) => set('floor', v)} />
        <NumberInput label="Нийт давхар" value={values.totalFloors} error={errors.totalFloors} onChange={(v) => set('totalFloors', v)} />
        <NumberInput label="Ашиглалтад орсон он" value={values.yearBuilt} error={errors.yearBuilt} placeholder="Жишээ нь: 2019" onChange={(v) => set('yearBuilt', v)} />
      </div>
      <PriceInsight values={values} />
    </FormSection>
  );
}

/** «Нэгж талбайн үнэ: 43 750 ₮/м²/сар — дүүргийн дунджаас 3.4% өндөр» — дундаж нь 🔓 `GET /stats/districts`. */
function PriceInsight({ values }: { values: FormValues }) {
  const rent = values.listingType === 'RENT';
  const { data: stats } = useQuery({
    queryKey: qk.districtStats(values.listingType, values.propertyType),
    queryFn: () => getDistrictStats({ listingType: values.listingType, propertyType: values.propertyType }),
    staleTime: 5 * 60_000,
  });
  const area = parseNumber(values.areaM2);
  const price = parseNumber(rent ? values.monthlyRent : values.salePrice);
  if (!area || Number.isNaN(area) || price === undefined || Number.isNaN(price)) return null;

  const pps = pricePerSqm({ listingType: values.listingType, monthlyRent: rent ? price : null, salePrice: rent ? null : price, areaM2: area });
  if (pps === null) return null;
  const avg = stats?.find((s) => s.districtId === Number(values.districtId))?.avgPricePerSqm ?? null;
  const diff = avg ? Math.round(((pps - avg) / avg) * 1000) / 10 : null;
  const Trend = diff !== null && diff < 0 ? TrendingDown : TrendingUp;

  return (
    <p className="flex items-center gap-2.5 rounded-md bg-primary-50 px-4 py-3 text-sm font-semibold text-primary">
      <Trend size={18} className="shrink-0" />
      <span>
        Нэгж талбайн үнэ: {formatNumber(pps)} ₮/м²{rent && '/сар'}
        {diff !== null && diff !== 0 && ` — дүүргийн дунджаас ${Math.abs(diff).toFixed(1)}% ${diff > 0 ? 'өндөр' : 'бага'}`}
        {diff === 0 && ' — дүүргийн дундажтай тэнцүү'}
        {values.districtId && avg === null && stats && ' — энэ дүүрэгт харьцуулах зарлал алга'}
      </span>
    </p>
  );
}

// ------------------------------------------------------------------ 4. байршил

export function LocationSection({ values, errors, set }: SectionProps) {
  const { data: districts = [] } = useDistricts();
  const toast = useToast();
  const mapRef = useRef<LeafletMap | null>(null);
  const hasPoint = values.latitude !== null && values.longitude !== null;

  const setPoint = (lat: number, lng: number) => {
    set('latitude', lat);
    set('longitude', lng);
  };

  const locateMe = () => {
    if (!navigator.geolocation) return toast.error('Таны хөтөч байршил тодорхойлохыг дэмжихгүй байна.');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPoint(coords.latitude, coords.longitude);
        mapRef.current?.flyTo([coords.latitude, coords.longitude], 16);
      },
      () => toast.error('Байршлыг тодорхойлж чадсангүй. Газрын зураг дээр дарж тэмдэглэнэ үү.'),
      { timeout: 10_000 },
    );
  };

  return (
    <FormSection id="location" title="Байршил" subtitle="Газрын зураг дээр дарж цэгээ тавина">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Select
          label="Дүүрэг *"
          value={values.districtId}
          placeholder="Сонгох"
          options={districts.map((d) => ({ value: d.id, label: d.name }))}
          error={errors.districtId}
          onChange={(e) => set('districtId', e.target.value)}
        />
        <Input label="Хороо" value={values.khoroo} maxLength={50} placeholder="Жишээ нь: 1-р хороо" error={errors.khoroo} onChange={(e) => set('khoroo', e.target.value)} />
        <Input label="Хаяг" value={values.address} maxLength={255} placeholder="Гудамж, байр" error={errors.address} onChange={(e) => set('address', e.target.value)} />
      </div>
      <div>
        <div className={`relative isolate overflow-hidden rounded-md border ${errors.latitude ? 'border-danger' : 'border-border'}`}>
          <BaseMap
            className="h-[280px] w-full cursor-crosshair"
            center={hasPoint ? [values.latitude!, values.longitude!] : UB_CENTER}
            zoom={hasPoint ? 15 : 12}
            scrollWheelZoom={false}
            onMapClick={setPoint}
            onReady={(m) => {
              mapRef.current = m;
            }}
          >
            {hasPoint && <HomeMarker lat={values.latitude!} lng={values.longitude!} size={56} />}
          </BaseMap>
          <button
            type="button"
            onClick={locateMe}
            className="absolute bottom-3 left-3 z-[1000] flex items-center gap-1.5 rounded-md bg-surface px-3 py-2 text-[13px] font-semibold text-text shadow-popover hover:bg-surface-2"
          >
            <LocateFixed size={16} /> Миний байршил
          </button>
        </div>
        <p className={`mt-1.5 text-xs ${errors.latitude ? 'text-danger' : 'text-muted'}`}>
          {errors.latitude ?? (hasPoint ? `Сонгосон цэг: ${values.latitude!.toFixed(5)}, ${values.longitude!.toFixed(5)}` : 'Цэг сонгоогүй байна.')}
        </p>
      </div>
    </FormSection>
  );
}

// ------------------------------------------------------------------ 5. тохижилт

export function AmenitiesSection({ values, set }: SectionProps) {
  const { data: amenities = [] } = useAmenities();
  const toggle = (id: number) =>
    set('amenityIds', values.amenityIds.includes(id) ? values.amenityIds.filter((x) => x !== id) : [...values.amenityIds, id]);
  return (
    <FormSection id="amenities" title="Тохижилт">
      <div className="flex flex-wrap gap-2">
        {amenities.map((a) => (
          <Chip key={a.id} active={values.amenityIds.includes(a.id)} onClick={() => toggle(a.id)}>
            {a.name}
          </Chip>
        ))}
      </div>
    </FormSection>
  );
}
