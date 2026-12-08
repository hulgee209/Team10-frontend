import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useBlocker, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Lock, Save, SearchX, Send } from 'lucide-react';
import { changeListingStatus, createListing, getListing, updateListing, uploadListingPhotos } from '@/api/listings';
import { qk } from '@/api/queryKeys';
import type { ListingCard as ListingCardData, ListingDetail } from '@/api/types';
import { useAuth } from '@/auth/useAuth';
import { ListingCard } from '@/components/listing/ListingCard';
import { AmenitiesSection, BasicsSection, DetailsSection, FormSection, LocationSection, PriceSection } from '@/components/listing-form/FormSections';
import {
  EMPTY_FORM,
  fromListing,
  isDirty,
  parseNumber,
  SECTION_FIELDS,
  SECTIONS,
  toCreateInput,
  toUpdateInput,
  validate,
  type FieldName,
  type FormErrors,
  type FormValues,
  type SectionId,
} from '@/components/listing-form/formState';
import { LocalPhotoSection, RemotePhotoSection } from '@/components/listing-form/PhotoSection';
import type { LocalPhoto } from '@/components/listing-form/photoFiles';
import { Badge } from '@/components/ui/Badge';
import { Button, LinkButton } from '@/components/ui/Button';
import { useConfirm } from '@/components/ui/confirm-context';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageLoader } from '@/components/ui/PageLoader';
import { useToast } from '@/components/ui/toast-context';
import { useDistricts } from '@/hooks/useLookups';
import { errorMessage, fieldErrors, isApiError } from '@/lib/errors';
import { listingStatusLabel, listingStatusTone } from '@/lib/labels';

/**
 * 09 Шинэ зарлал нийтлэх / засах.
 * Шинэ: `POST /listings` (DRAFT) → `POST /listings/:id/photos` → нийтлэх бол `PATCH /listings/:id/status` ACTIVE.
 * Ингэснээр зураггүй зарлал хэзээ ч ACTIVE болохгүй. Засах: `PATCH /listings/:id` (зөвхөн өөрчлөгдсөн талбар),
 * зураг шууд серверт.
 */
export default function ListingFormPage() {
  const { id } = useParams();
  if (id === undefined) return <NewListing />;
  return <EditListing id={Number(id)} />;
}

// ------------------------------------------------------------------ шинэ

const draftKey = (userId: number) => `listing-draft:${userId}`;

function loadDraft(userId: number): FormValues | null {
  try {
    const raw = localStorage.getItem(draftKey(userId));
    return raw ? { ...EMPTY_FORM, ...(JSON.parse(raw) as Partial<FormValues>) } : null;
  } catch {
    return null;
  }
}

function NewListing() {
  const { user } = useAuth();
  const userId = user!.id;
  const [restored] = useState(() => loadDraft(userId));
  return <ListingForm mode="new" initial={restored ?? EMPTY_FORM} restoredDraft={!!restored} userId={userId} />;
}

// ------------------------------------------------------------------ засах

function EditListing({ id }: { id: number }) {
  const { data, error, isPending, refetch } = useQuery({ queryKey: qk.listing(id), queryFn: () => getListing(id), enabled: Number.isInteger(id) });
  if (!Number.isInteger(id) || isApiError(error, 'NOT_FOUND')) {
    return (
      <Centered>
        <EmptyState icon={SearchX} title="Зарлал олдсонгүй" description="Устгагдсан эсвэл танд харагдахгүй зарлал байна." action={<LinkButton to="/dashboard" size="sm">Миний зарлалууд</LinkButton>} />
      </Centered>
    );
  }
  if (error) return <Centered><ErrorState error={error} onRetry={() => refetch()} /></Centered>;
  if (isPending) return <PageLoader />;
  if (!data.isOwner) {
    return (
      <Centered>
        <EmptyState icon={Lock} title="Энэ зарлал таных биш" description="Зөвхөн зарлалын эзэмшигч засах боломжтой." action={<LinkButton to={`/listings/${id}`} size="sm">Зарлалыг харах</LinkButton>} />
      </Centered>
    );
  }
  // Засах явцад detail-ийн cache шинэчлэгдсэн ч маягтын эхний утга өөрчлөгдөхгүй.
  return <ListingForm key={data.id} mode="edit" listing={data} initial={fromListing(data)} />;
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-frame px-4 py-16 sm:px-6 xl:px-page">{children}</div>;
}

// ------------------------------------------------------------------ маягт

type FormProps =
  | { mode: 'new'; initial: FormValues; restoredDraft: boolean; userId: number; listing?: undefined }
  | { mode: 'edit'; initial: FormValues; listing: ListingDetail; restoredDraft?: undefined; userId?: undefined };

type Stage = 'idle' | 'saving' | 'uploading' | 'publishing';
const STAGE_LABEL: Record<Stage, string> = { idle: '', saving: 'Хадгалж байна…', uploading: 'Зураг оруулж байна…', publishing: 'Нийтэлж байна…' };

function ListingForm(props: FormProps) {
  const { mode, listing } = props;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();

  const [original] = useState(props.initial);
  const [values, setValues] = useState(props.initial);
  const [touched, setTouched] = useState(false); // илгээх гэж оролдсоны дараа алдааг харуулна
  const [serverErrors, setServerErrors] = useState<FormErrors>({});
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [stage, setStage] = useState<Stage>('idle');
  const [done, setDoneState] = useState(false);
  // Blocker-ийн функц state-ийг дараагийн render-ээс өмнө харахгүй тул ref-ээр.
  const doneRef = useRef(false);
  const setDone = (v: boolean) => {
    doneRef.current = v;
    setDoneState(v);
  };
  const [restoredNote, setRestoredNote] = useState(!!props.restoredDraft);

  const allErrors = useMemo(() => validate(values), [values]);
  const errors: FormErrors = touched ? { ...serverErrors, ...allErrors } : serverErrors;
  const photoCount = mode === 'edit' ? listing.photos.length : photos.length;
  const dirty = isDirty(values, original);
  const busy = stage !== 'idle';

  const set = <K extends FieldName>(field: K, value: FormValues[K]) => {
    setValues((v) => ({ ...v, [field]: value }));
    if (serverErrors[field]) {
      setServerErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  // Шинэ зарлал: ноорог энэ төхөөрөмжид (зураггүй) автоматаар хадгалагдана.
  const userId = props.userId;
  useEffect(() => {
    if (mode !== 'new' || done || userId === undefined) return;
    const t = window.setTimeout(() => {
      if (isDirty(values, EMPTY_FORM)) localStorage.setItem(draftKey(userId), JSON.stringify(values));
    }, 500);
    return () => window.clearTimeout(t);
  }, [mode, values, done, userId]);

  // Засах: хадгалаагүй өөрчлөлттэй гарах гэвэл асууна.
  const blocker = useBlocker(({ currentLocation, nextLocation }) => mode === 'edit' && dirty && !doneRef.current && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    void confirm({ title: 'Хадгалаагүй өөрчлөлт байна', message: 'Хуудаснаас гарвал өөрчлөлт алдагдана.', confirmLabel: 'Гарах', danger: true }).then((ok) =>
      ok ? blocker.proceed() : blocker.reset(),
    );
  }, [blocker, confirm]);
  useEffect(() => {
    if (mode !== 'edit' || !dirty || done) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [mode, dirty, done]);

  const sectionHasError = (id: SectionId, errs: FormErrors) => SECTION_FIELDS[id].some((f) => errs[f]);
  const scrollToFirstError = (errs: FormErrors) => {
    const first = SECTIONS.find((s) => sectionHasError(s.id, errs));
    if (first) document.getElementById(first.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /** Шалгаад алдаатай бол хамгийн эхний алдаатай хэсэг рүү гүйлгэнэ. */
  const ensureValid = (needPhoto: boolean) => {
    setTouched(true);
    if (Object.keys(allErrors).length) {
      toast.error('Улаанаар тэмдэглэсэн талбаруудыг засна уу.');
      scrollToFirstError(allErrors);
      return false;
    }
    if (needPhoto && photoCount === 0) {
      toast.error('Нийтлэхийн өмнө дор хаяж 1 зураг оруулна уу.');
      document.getElementById('photos')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return false;
    }
    return true;
  };

  const handleServerError = (err: unknown) => {
    const fe = fieldErrors(err) as FormErrors;
    if (Object.keys(fe).length) {
      setServerErrors(fe);
      scrollToFirstError(fe);
    }
    toast.error(errorMessage(err));
  };

  const finish = (id: number, message: string) => {
    setDone(true);
    void qc.invalidateQueries({ queryKey: qk.listings });
    void qc.invalidateQueries({ queryKey: qk.myStats });
    toast.success(message);
    navigate(`/listings/${id}`, { replace: mode === 'new' });
  };

  // ---------------------------------------------------------------- шинэ зарлал илгээх

  const submitNew = async (publish: boolean) => {
    if (mode !== 'new' || !ensureValid(publish)) return;
    setStage('saving');
    let created;
    try {
      created = await createListing({ ...toCreateInput(values), publish: false });
    } catch (err) {
      setStage('idle');
      return handleServerError(err);
    }
    localStorage.removeItem(draftKey(props.userId));

    if (photos.length) {
      setStage('uploading');
      try {
        await uploadListingPhotos(created.id, photos.map((p) => p.file));
      } catch (err) {
        // Зарлал ноорог болж хадгалагдсан — засах хуудсанд зургаа дахин оруулна.
        setDone(true);
        setStage('idle');
        toast.error(`Зарлал ноорог болж хадгалагдлаа, гэхдээ зураг оруулж чадсангүй: ${errorMessage(err)}`);
        void qc.invalidateQueries({ queryKey: qk.listings });
        return navigate(`/listings/${created.id}/edit`, { replace: true });
      }
    }

    if (publish) {
      setStage('publishing');
      try {
        await changeListingStatus(created.id, 'ACTIVE');
      } catch (err) {
        setStage('idle');
        toast.error(`Зарлал ноорог болж хадгалагдлаа, нийтэлж чадсангүй: ${errorMessage(err)}`);
        return finish(created.id, 'Ноорог хадгалагдлаа');
      }
    }
    finish(created.id, publish ? 'Зарлал нийтлэгдлээ' : 'Ноорог хадгалагдлаа');
  };

  // ---------------------------------------------------------------- засах

  const submitEdit = async (publish: boolean) => {
    if (mode !== 'edit' || !ensureValid(publish)) return;
    const { input, clearedUnsupported } = toUpdateInput(values, original);
    setStage('saving');
    try {
      if (Object.keys(input).length) await updateListing(listing.id, input);
      if (publish) {
        setStage('publishing');
        await changeListingStatus(listing.id, 'ACTIVE');
      }
    } catch (err) {
      setStage('idle');
      if (isApiError(err, 'CONFLICT')) void qc.invalidateQueries({ queryKey: qk.listing(listing.id) });
      return handleServerError(err);
    }
    if (clearedUnsupported.length) toast.info('Барьцаа, хугацаа, огноо зэрэг талбарыг хоослох боломжгүй тул хуучин утга нь үлдлээ.');
    finish(listing.id, publish ? 'Зарлал нийтлэгдлээ' : 'Өөрчлөлт хадгалагдлаа');
  };

  const canPublishFromEdit = mode === 'edit' && (listing.status === 'DRAFT' || listing.status === 'INACTIVE');

  // ---------------------------------------------------------------- дэлгэц

  return (
    <div className="mx-auto grid w-full max-w-frame grid-cols-1 gap-8 px-4 pb-20 pt-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[250px_minmax(0,1fr)_340px] xl:px-page">
      {/* ------------------------------------------------ алхмууд */}
      <aside className="hidden xl:block">
        <div className="sticky top-24">
          <h1 className="text-2xl font-bold tracking-display text-text">{mode === 'new' ? 'Зарлал нийтлэх' : 'Зарлал засах'}</h1>
          <p className="mt-1 text-[13px] text-muted">{mode === 'new' ? 'Ноорог энэ төхөөрөмжид автоматаар хадгалагдана' : listing.title}</p>
          <StepNav values={values} errors={touched ? allErrors : {}} photoCount={photoCount} />
        </div>
      </aside>

      {/* ------------------------------------------------ маягт */}
      <form
        className="flex min-w-0 flex-col gap-5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void (mode === 'new' ? submitNew(true) : submitEdit(false));
        }}
      >
        <div className="xl:hidden">
          <h1 className="text-2xl font-bold tracking-display text-text">{mode === 'new' ? 'Зарлал нийтлэх' : 'Зарлал засах'}</h1>
        </div>
        {restoredNote && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-primary-50 px-4 py-3 text-sm text-primary">
            Өмнөх нооргоо үргэлжлүүлж байна.
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => {
                localStorage.removeItem(draftKey(props.userId!));
                setValues(EMPTY_FORM);
                setRestoredNote(false);
                setTouched(false);
              }}
            >
              Шинээр эхлэх
            </button>
          </div>
        )}
        {mode === 'edit' && (
          <div className="flex items-center gap-2 text-sm text-muted">
            Төлөв: <Badge tone={listingStatusTone[listing.status]}>{listingStatusLabel[listing.status]}</Badge>
            {listing.status !== 'DRAFT' && <span>· төлөвийг «Миний зарлалууд»-аас солино</span>}
          </div>
        )}
        <BasicsSection values={values} errors={errors} set={set} typeLocked={mode === 'edit'} />
        <PriceSection values={values} errors={errors} set={set} />
        <DetailsSection values={values} errors={errors} set={set} />
        <LocationSection values={values} errors={errors} set={set} />
        <AmenitiesSection values={values} errors={errors} set={set} />
        <FormSection id="photos" title="Зураг">
          {mode === 'new' ? <LocalPhotoSection photos={photos} onChange={setPhotos} /> : <RemotePhotoSection listingId={listing.id} photos={listing.photos} />}
        </FormSection>
        {/* Enter дарахад илгээгдэнэ; харагдах товчнууд баруун талд. */}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>

      {/* ------------------------------------------------ урьдчилан харах */}
      <aside className="min-w-0">
        <div className="flex flex-col gap-5 lg:sticky lg:top-24">
          <div>
            <p className="mb-3 text-[15px] font-semibold text-text-2">Урьдчилан харах</p>
            <Preview values={values} cover={mode === 'new' ? photos[0]?.url : listing.photos[0]?.url} />
          </div>
          <Checklist values={values} errors={allErrors} photoCount={photoCount} />
          <div className="flex flex-col gap-3">
            {mode === 'new' ? (
              <>
                <Button icon={Send} fullWidth loading={busy} onClick={() => void submitNew(true)}>
                  {busy ? STAGE_LABEL[stage] : 'Нийтлэх'}
                </Button>
                <Button variant="secondary" fullWidth disabled={busy} onClick={() => void submitNew(false)}>
                  Ноорог хадгалах
                </Button>
              </>
            ) : (
              <>
                <Button icon={Save} fullWidth loading={busy} disabled={!dirty && !canPublishFromEdit} onClick={() => void submitEdit(false)}>
                  {busy ? STAGE_LABEL[stage] : 'Хадгалах'}
                </Button>
                {canPublishFromEdit && (
                  <Button variant="secondary" icon={Send} fullWidth disabled={busy} onClick={() => void submitEdit(true)}>
                    Хадгалаад нийтлэх
                  </Button>
                )}
                <LinkButton to={`/listings/${listing.id}`} variant="ghost" fullWidth>
                  Цуцлах
                </LinkButton>
              </>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

// ------------------------------------------------------------------ туслах хэсгүүд

function sectionDone(id: SectionId, v: FormValues, errors: FormErrors, photoCount: number) {
  const fieldsOk = SECTION_FIELDS[id].every((f) => !errors[f]);
  switch (id) {
    case 'basics':
      return fieldsOk && v.title.trim().length >= 3;
    case 'price':
      return fieldsOk && !!(v.listingType === 'RENT' ? v.monthlyRent : v.salePrice);
    case 'details':
      return fieldsOk && !!v.areaM2;
    case 'location':
      return fieldsOk && !!v.districtId && v.latitude !== null;
    case 'amenities':
      return v.amenityIds.length > 0;
    case 'photos':
      return photoCount > 0;
  }
}

function StepNav({ values, errors, photoCount }: { values: FormValues; errors: FormErrors; photoCount: number }) {
  const [active, setActive] = useState<SectionId>('basics');
  const validation = validate(values);

  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id as SectionId);
      },
      { rootMargin: '-96px 0px -55% 0px' },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <ol className="mt-6 flex flex-col gap-1">
      {SECTIONS.map((s, i) => {
        const done = sectionDone(s.id, values, validation, photoCount);
        const hasError = SECTION_FIELDS[s.id].some((f) => errors[f]);
        const isActive = active === s.id;
        return (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm ${isActive ? 'bg-primary-50 font-semibold text-text' : 'text-text-2 hover:bg-surface-2'}`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                  hasError ? 'bg-danger text-surface' : done ? 'bg-success text-surface' : isActive ? 'bg-primary text-surface' : 'bg-surface-2 text-muted'
                }`}
              >
                {hasError ? '!' : done ? <Check size={14} strokeWidth={3} /> : i + 1}
              </span>
              {s.label}
            </a>
          </li>
        );
      })}
    </ol>
  );
}

function Checklist({ values, errors, photoCount }: { values: FormValues; errors: FormErrors; photoCount: number }) {
  const rent = values.listingType === 'RENT';
  const items = [
    { label: 'Төрөл, гарчиг', ok: !errors.title },
    { label: rent ? 'Сарын түрээс' : 'Үнэ', ok: !(rent ? errors.monthlyRent : errors.salePrice) },
    { label: 'Талбай', ok: !errors.areaM2 },
    { label: 'Дүүрэг, байршил', ok: !errors.districtId && !errors.latitude },
    { label: 'Дор хаяж 1 зураг', ok: photoCount > 0 },
  ];
  const ready = items.every((i) => i.ok);
  return (
    <div className="rounded-lg border border-border bg-surface p-6">
      <p className="text-[15px] font-bold text-text">{ready ? 'Нийтлэхэд бэлэн' : 'Нийтлэхэд бэлэн үү?'}</p>
      <ul className="mt-3 flex flex-col gap-2">
        {items.map((i) => (
          <li key={i.label} className={`flex items-center gap-2 text-[13px] ${i.ok ? 'text-text-2' : 'text-muted'}`}>
            {i.ok ? <Check size={15} className="text-success" /> : <span className="mx-[3px] h-2 w-2 rounded-full border border-border-strong" />}
            {i.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Preview({ values, cover }: { values: FormValues; cover?: string }) {
  const { data: districts = [] } = useDistricts();
  const rent = values.listingType === 'RENT';
  const area = parseNumber(values.areaM2);
  const price = parseNumber(rent ? values.monthlyRent : values.salePrice);
  const district = districts.find((d) => d.id === Number(values.districtId));
  const intOrNull = (s: string) => {
    const n = parseNumber(s);
    return n === undefined || Number.isNaN(n) ? null : n;
  };
  const okArea = area !== undefined && !Number.isNaN(area) && area > 0 ? area : 0;
  const okPrice = price !== undefined && !Number.isNaN(price) ? price : null;

  const card: ListingCardData = {
    id: 0,
    ownerId: 0,
    listingType: values.listingType,
    propertyType: values.propertyType,
    status: 'DRAFT',
    title: values.title.trim() || 'Зарлалын гарчиг',
    monthlyRent: rent ? okPrice : null,
    salePrice: rent ? null : okPrice,
    priceNegotiable: values.priceNegotiable,
    areaM2: okArea,
    rooms: intOrNull(values.rooms),
    floor: intOrNull(values.floor),
    khoroo: values.khoroo.trim() || null,
    latitude: values.latitude ?? 0,
    longitude: values.longitude ?? 0,
    viewCount: 0,
    publishedAt: null,
    createdAt: new Date().toISOString(),
    district: district ?? { id: 0, name: 'Дүүрэг' },
    coverUrl: cover ?? null,
    pricePerSqm: okPrice !== null && okArea ? Math.round(okPrice / okArea) : null,
  };
  return (
    <div className="pointer-events-none select-none" aria-hidden>
      <ListingCard listing={card} compare={false} footerNote="Урьдчилан харах" />
    </div>
  );
}
