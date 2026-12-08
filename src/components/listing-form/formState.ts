// Зарлал нийтлэх / засах маягтын төлөв, шалгалт, API-ийн оролт руу хөрвүүлэх.
// Шалгалт нь backend-ийн CreateListingDto-гийн хязгаартай ижил (талбар бүрийн мессеж монголоор).
import type { CreateListingInput, Listing, ListingType, PropertyType, UpdateListingInput } from '@/api/types';

export interface FormValues {
  listingType: ListingType;
  propertyType: PropertyType;
  title: string;
  description: string;
  // Тоон талбарууд string хэлбэрээр (хоосон = утгагүй).
  monthlyRent: string;
  deposit: string;
  minMonths: string;
  salePrice: string;
  availableFrom: string;
  utilitiesIncluded: boolean;
  priceNegotiable: boolean;
  areaM2: string;
  rooms: string;
  bathrooms: string;
  floor: string;
  totalFloors: string;
  yearBuilt: string;
  districtId: string;
  khoroo: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  amenityIds: number[];
}

export type FieldName = keyof FormValues;
export type FormErrors = Partial<Record<FieldName, string>>;

export const EMPTY_FORM: FormValues = {
  listingType: 'RENT',
  propertyType: 'APARTMENT',
  title: '',
  description: '',
  monthlyRent: '',
  deposit: '',
  minMonths: '',
  salePrice: '',
  availableFrom: '',
  utilitiesIncluded: false,
  priceNegotiable: false,
  areaM2: '',
  rooms: '',
  bathrooms: '',
  floor: '',
  totalFloors: '',
  yearBuilt: '',
  districtId: '',
  khoroo: '',
  address: '',
  latitude: null,
  longitude: null,
  amenityIds: [],
};

const str = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n));

/** Засах үед: backend-ийн зарлал → маягтын утга. */
export function fromListing(l: Listing): FormValues {
  return {
    listingType: l.listingType,
    propertyType: l.propertyType,
    title: l.title,
    description: l.description ?? '',
    monthlyRent: str(l.monthlyRent),
    deposit: str(l.deposit),
    minMonths: str(l.minMonths),
    salePrice: str(l.salePrice),
    availableFrom: l.availableFrom ? l.availableFrom.slice(0, 10) : '',
    utilitiesIncluded: l.utilitiesIncluded,
    priceNegotiable: l.priceNegotiable,
    areaM2: str(l.areaM2),
    rooms: str(l.rooms),
    bathrooms: str(l.bathrooms),
    floor: str(l.floor),
    totalFloors: str(l.totalFloors),
    yearBuilt: str(l.yearBuilt),
    districtId: String(l.districtId),
    khoroo: l.khoroo ?? '',
    address: l.address ?? '',
    latitude: l.latitude,
    longitude: l.longitude,
    amenityIds: l.amenities.map((a) => a.id),
  };
}

// ------------------------------------------------------------------ тоо

/** «2 800 000» → 2800000; хоосон бол undefined, тоо биш бол NaN. */
export function parseNumber(value: string): number | undefined {
  // \s нь NBSP-ийг (formatNumber-ийн бүлэглэлт) мөн хамарна.
  const clean = value.replace(/\s/g, '').replace(',', '.');
  if (!clean) return undefined;
  return /^-?\d+(\.\d+)?$/.test(clean) ? Number(clean) : NaN;
}

/** Мөнгөн дүнгийн input: зөвхөн цифр үлдээнэ. */
export const digitsOnly = (value: string) => value.replace(/\D/g, '');

interface IntRule {
  min: number;
  max: number;
  required?: boolean;
}

function intError(value: string, { min, max, required }: IntRule): string | undefined {
  const n = parseNumber(value);
  if (n === undefined) return required ? 'Заавал бөглөнө.' : undefined;
  if (Number.isNaN(n) || !Number.isInteger(n)) return 'Бүхэл тоо оруулна уу.';
  if (n < min) return `${min}-аас багагүй байна.`;
  if (n > max) return `${max}-аас ихгүй байна.`;
  return undefined;
}

const MAX_MNT = Number.MAX_SAFE_INTEGER;
const MAX_AREA = 999_999.99;

// ------------------------------------------------------------------ шалгалт

/** Бүх талбарын алдаа. Хоосон объект бол илгээж болно. */
export function validate(v: FormValues): FormErrors {
  const e: FormErrors = {};
  const rent = v.listingType === 'RENT';

  const title = v.title.trim();
  if (!title) e.title = 'Гарчиг заавал бөглөнө.';
  else if (title.length < 3) e.title = 'Хамгийн багадаа 3 тэмдэгт.';
  else if (title.length > 150) e.title = 'Хамгийн ихдээ 150 тэмдэгт.';
  if (v.description.length > 5000) e.description = 'Хамгийн ихдээ 5000 тэмдэгт.';

  if (rent) {
    e.monthlyRent = intError(v.monthlyRent, { min: 0, max: MAX_MNT, required: true });
    e.deposit = intError(v.deposit, { min: 0, max: MAX_MNT });
    e.minMonths = intError(v.minMonths, { min: 1, max: 120 });
  } else {
    e.salePrice = intError(v.salePrice, { min: 0, max: MAX_MNT, required: true });
  }
  if (v.availableFrom && !/^\d{4}-\d{2}-\d{2}$/.test(v.availableFrom)) e.availableFrom = 'Огноо буруу байна.';

  const area = parseNumber(v.areaM2);
  if (area === undefined) e.areaM2 = 'Талбай заавал бөглөнө.';
  else if (Number.isNaN(area) || area <= 0) e.areaM2 = 'Эерэг тоо оруулна уу.';
  else if (area > MAX_AREA) e.areaM2 = 'Хэт том байна.';
  else if (Math.round(area * 100) !== area * 100) e.areaM2 = 'Хамгийн ихдээ 2 орон бутархай.';

  e.rooms = intError(v.rooms, { min: 0, max: 50 });
  e.bathrooms = intError(v.bathrooms, { min: 0, max: 50 });
  e.floor = intError(v.floor, { min: -5, max: 200 });
  e.totalFloors = intError(v.totalFloors, { min: 1, max: 200 });
  e.yearBuilt = intError(v.yearBuilt, { min: 1900, max: 2100 });
  const floor = parseNumber(v.floor);
  const total = parseNumber(v.totalFloors);
  if (!e.floor && !e.totalFloors && floor !== undefined && total !== undefined && floor > total) {
    e.floor = 'Нийт давхраас их байж болохгүй.';
  }

  if (!v.districtId) e.districtId = 'Дүүрэг сонгоно уу.';
  if (v.khoroo.length > 50) e.khoroo = 'Хамгийн ихдээ 50 тэмдэгт.';
  if (v.address.length > 255) e.address = 'Хамгийн ихдээ 255 тэмдэгт.';
  if (v.latitude === null || v.longitude === null) e.latitude = 'Газрын зураг дээр дарж байршлаа тэмдэглэнэ үү.';

  for (const key of Object.keys(e) as FieldName[]) if (!e[key]) delete e[key];
  return e;
}

/** Алхам бүрийн талбарууд — зүүн талын алхмын жагсаалт, алдаатай хэсэг рүү гүйлгэхэд. */
export const SECTION_FIELDS: Record<SectionId, FieldName[]> = {
  basics: ['title', 'description'],
  price: ['monthlyRent', 'deposit', 'minMonths', 'salePrice', 'availableFrom'],
  details: ['areaM2', 'rooms', 'bathrooms', 'floor', 'totalFloors', 'yearBuilt'],
  location: ['districtId', 'khoroo', 'address', 'latitude'],
  amenities: ['amenityIds'],
  photos: [],
};

export const SECTIONS = [
  { id: 'basics', label: 'Төрөл, гарчиг' },
  { id: 'price', label: 'Үнэ, нөхцөл' },
  { id: 'details', label: 'Үзүүлэлт' },
  { id: 'location', label: 'Байршил' },
  { id: 'amenities', label: 'Тохижилт' },
  { id: 'photos', label: 'Зураг' },
] as const;
export type SectionId = (typeof SECTIONS)[number]['id'];

// ------------------------------------------------------------------ API оролт

const num = (value: string) => parseNumber(value);
const text = (value: string) => value.trim() || undefined;

/** `POST /listings` — зөвхөн тухайн төрлийн үнийн талбаруудыг илгээнэ. */
export function toCreateInput(v: FormValues): CreateListingInput {
  const rent = v.listingType === 'RENT';
  return {
    listingType: v.listingType,
    propertyType: v.propertyType,
    title: v.title.trim(),
    description: text(v.description),
    districtId: Number(v.districtId),
    ...(rent
      ? {
          monthlyRent: num(v.monthlyRent),
          deposit: num(v.deposit),
          minMonths: num(v.minMonths),
          utilitiesIncluded: v.utilitiesIncluded,
        }
      : { salePrice: num(v.salePrice) }),
    priceNegotiable: v.priceNegotiable,
    availableFrom: v.availableFrom || undefined,
    areaM2: num(v.areaM2)!,
    rooms: num(v.rooms),
    bathrooms: num(v.bathrooms),
    floor: num(v.floor),
    totalFloors: num(v.totalFloors),
    yearBuilt: num(v.yearBuilt),
    khoroo: text(v.khoroo),
    address: text(v.address),
    latitude: round6(v.latitude!),
    longitude: round6(v.longitude!),
    amenityIds: v.amenityIds,
  };
}

/**
 * `PATCH /listings/:id` — зөвхөн өөрчлөгдсөн талбарууд.
 * Backend хоосолсон үнийн талбарыг (барьцаа, хугацаа) болон огноог null болгож чаддаггүй тул
 * тэдгээрийг хоосолбол илгээхгүй (хуучин утга үлдэнэ) — `clearedUnsupported`-д буцаана.
 */
export function toUpdateInput(v: FormValues, original: FormValues): { input: UpdateListingInput; clearedUnsupported: FieldName[] } {
  const next = toCreateInput(v) as unknown as Record<string, unknown>;
  const prev = toCreateInput(original) as unknown as Record<string, unknown>;
  const input: Record<string, unknown> = {};
  const clearedUnsupported: FieldName[] = [];
  const nullable = new Set(['description', 'rooms', 'bathrooms', 'floor', 'totalFloors', 'yearBuilt', 'khoroo', 'address']);

  for (const key of Object.keys(next)) {
    if (key === 'listingType') continue;
    const a = next[key];
    const b = prev[key];
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    if (a === undefined) {
      if (nullable.has(key)) input[key] = null;
      else clearedUnsupported.push(key as FieldName);
      continue;
    }
    input[key] = a;
  }
  return { input: input as UpdateListingInput, clearedUnsupported };
}

function round6(n: number) {
  return Math.round(n * 1e6) / 1e6;
}

export function isDirty(a: FormValues, b: FormValues) {
  return JSON.stringify(a) !== JSON.stringify(b);
}
