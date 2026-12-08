import { apiData, apiPage, json, qs } from './client';
import type {
  CompareResult,
  CreateListingInput,
  Listing,
  ListingCard,
  ListingDetail,
  ListingMapPoint,
  ListingPhoto,
  ListingQuery,
  ListingSearchItem,
  ListingStatus,
  MapBounds,
  SettableListingStatus,
  UpdateListingInput,
} from './types';

/** 🔓 `GET /listings` — бүх шүүлтүүр сонголттой, `limit` ≤ 50. */
export const searchListings = (query: ListingQuery = {}) =>
  apiPage<ListingSearchItem>(`/listings${qs(query)}`);

/**
 * 🔓 `GET /listings/map` — хамгийн ихдээ 500 pin, хуудаслалтгүй.
 * Дөрвөн хил бүгдийг эсвэл аль нь ч биш илгээнэ.
 */
export const getMapPoints = (
  query: Omit<ListingQuery, 'page' | 'limit' | 'sort'> & Partial<MapBounds> = {},
) => apiData<ListingMapPoint[]>(`/listings/map${qs(query)}`);

/** `GET /listings/mine` — миний бүх зарлал (ноорог орно). */
export const getMyListings = (params: { status?: ListingStatus; page?: number; limit?: number } = {}) =>
  apiPage<ListingCard>(`/listings/mine${qs(params)}`);

/** 🔓 `GET /listings/:id` — үзсэн тоог backend өөрөө нэмнэ. */
export const getListing = (id: number) => apiData<ListingDetail>(`/listings/${id}`);

/** 🔓 `GET /listings/compare?ids=` — 2–4 ижил төрлийн зарлал, view тоолохгүй. */
export const compareListings = (ids: number[]) =>
  apiData<CompareResult>(`/listings/compare${qs({ ids })}`);

/** `POST /listings` — `publish: true` бол шууд ACTIVE, үгүй бол DRAFT. */
export const createListing = (input: CreateListingInput) =>
  apiData<Listing>('/listings', { method: 'POST', body: json(input) });

/** `PATCH /listings/:id` — зөвхөн өөрчилсөн талбарууд. */
export const updateListing = (id: number, input: UpdateListingInput) =>
  apiData<Listing>(`/listings/${id}`, { method: 'PATCH', body: json(input) });

/** `PATCH /listings/:id/status` — зөвшөөрөгдөөгүй шилжилт 409. `lib/listingStatus.ts`-ийг үз. */
export const changeListingStatus = (id: number, status: SettableListingStatus) =>
  apiData<Listing>(`/listings/${id}/status`, { method: 'PATCH', body: json({ status }) });

/** `DELETE /listings/:id` — зураг, хүсэлт, чаттай нь бүрмөсөн устгана. Баталгаажуулж байж дууд. */
export const deleteListing = (id: number) =>
  apiData<null>(`/listings/${id}`, { method: 'DELETE' });

/**
 * `POST /listings/:id/photos` — multipart, талбарын нэр `files`.
 * JPEG/PNG, ≤ 5 MB, нийт 1–10. Эхний upload нь нүүр зураг. Бүх зургийн жагсаалтыг буцаана.
 */
export const uploadListingPhotos = (listingId: number, files: File[]) => {
  const fd = new FormData();
  files.forEach((f) => fd.append('files', f));
  return apiData<ListingPhoto[]>(`/listings/${listingId}/photos`, { method: 'POST', body: fd });
};

/** `DELETE /listings/:id/photos/:photoId` — үлдсэн зургийн жагсаалтыг буцаана. */
export const deleteListingPhoto = (listingId: number, photoId: number) =>
  apiData<ListingPhoto[]>(`/listings/${listingId}/photos/${photoId}`, { method: 'DELETE' });
