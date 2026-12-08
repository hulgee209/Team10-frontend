/**
 * API-ийн төрлүүд.
 *
 * Swagger (`/api/docs-json`) зөвхөн хүсэлтийн DTO-г тодорхойлдог, хариуны schema байхгүй.
 * Тиймээс хүсэлтийн төрлийг Swagger-оос, хариуны төрлийг backend-ийн Prisma select-ээс
 * (`src/**\/*.service.ts`, `listing.selects.ts`, `prisma/selects.ts`) гараар хуулсан.
 *
 * - ID, мөнгөн дүн (MNT) нь энгийн number.
 * - `areaM2`, `latitude`, `longitude` нь number (Prisma Decimal → number).
 * - Огноо нь ISO string. Зөвхөн огноотой талбар (`availableFrom`, `startDate`) нь
 *   хариунд `"2026-11-01T00:00:00.000Z"` хэлбэрээр ирнэ, илгээхдээ `"YYYY-MM-DD"`.
 */

// ------------------------------------------------------------------ enums

export const LISTING_TYPES = ['RENT', 'SALE'] as const;
export type ListingType = (typeof LISTING_TYPES)[number];

export const PROPERTY_TYPES = [
  'APARTMENT',
  'HOUSE',
  'GER',
  'OFFICE',
  'COMMERCIAL',
  'GARAGE',
  'LAND',
] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const LISTING_STATUSES = ['DRAFT', 'ACTIVE', 'INACTIVE', 'RENTED', 'SOLD'] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];
/** `PATCH /listings/:id/status`-аар тавьж болох төлөвүүд (DRAFT нь зөвхөн эхний төлөв). */
export type SettableListingStatus = Exclude<ListingStatus, 'DRAFT'>;

export const REQUEST_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export type UserRole = 'USER' | 'ADMIN';

export const NOTIFICATION_TYPES = [
  'NEW_RENTAL_REQUEST',
  'RENTAL_REQUEST_APPROVED',
  'RENTAL_REQUEST_REJECTED',
  'NEW_MESSAGE',
  'NEW_REVIEW',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const LISTING_SORTS = ['newest', 'price_asc', 'price_desc', 'popular', 'price_per_sqm_asc', 'price_per_sqm_desc'] as const;
export type ListingSort = (typeof LISTING_SORTS)[number];

// ------------------------------------------------------------------ users

/** `GET /users/me`, `PATCH /users/me`, `POST /auth/*`-ийн `user`. */
export interface User {
  id: number;
  email: string;
  phone: string | null;
  fullName: string;
  avatarUrl: string | null;
  bio: string | null;
  role: UserRole;
  /** Имэйлээ кодоор баталгаажуулаагүй бол null — тэр үед зөвхөн `/verify-email` ажиллана. */
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Бусад хүний товч мэдээлэл (чат, үнэлгээний зохиогч). */
export interface UserBrief {
  id: number;
  fullName: string;
  avatarUrl: string | null;
}

/** Харилцаж буй хүн (зарлалын эзэмшигч, түрээслэгч): + утас. */
export interface UserContact extends UserBrief {
  phone: string | null;
}

export interface RatingSummary {
  /** 1 оронтой бутархай, үнэлгээгүй бол null. */
  average: number | null;
  count: number;
}

/** `GET /users/:id` — имэйлгүй, үнэлгээ болон идэвхтэй зарлалын тоотой. */
export interface PublicProfile extends UserContact {
  bio: string | null;
  createdAt: string;
  rating: RatingSummary;
  activeListings: number;
}

/** `GET /users/me/stats` — төлөв бүр заавал байна (байхгүй бол 0). */
export interface MyStats {
  listings: Record<ListingStatus, number>;
  totalViews: number;
  /** Миний зарлалд ирсэн хүсэлтүүд. */
  received: Record<RequestStatus, number>;
  /** Миний илгээсэн хүсэлтүүд. */
  sent: Record<RequestStatus, number>;
  rating: RatingSummary;
}

/** `GET /auth/verification` */
export interface VerificationStatus {
  email: string;
  verified: boolean;
  /** Дахин код авах хүртэл үлдсэн секунд. */
  resendInSeconds: number;
}

/** `POST /auth/resend-code` */
export interface ResendCodeResult {
  email: string;
  expiresInSeconds: number;
  resendInSeconds: number;
}

export interface AuthResult {
  accessToken: string;
  user: User;
}

export interface RegisterInput {
  email: string;
  /** 8–72 тэмдэгт. */
  password: string;
  /** 2–100 тэмдэгт. */
  fullName: string;
  /** 8–15 цифр, эхэндээ `+` байж болно. */
  phone?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface UpdateProfileInput {
  fullName?: string;
  /** 8–15 цифр. `null` бол утсыг устгана (шалгасан: `IsOptional` null-ийг алгасдаг). */
  phone?: string | null;
  /** ≤ 500 тэмдэгт. */
  bio?: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

// ------------------------------------------------------------------ lookups

export interface District {
  id: number;
  name: string;
}

export interface Amenity {
  id: number;
  code: string;
  name: string;
}

// ------------------------------------------------------------------ listings

/** Жагсаалт, хайлтын картын өгөгдөл (`listingCardSelect` + `coverUrl`). */
export interface ListingCard {
  id: number;
  ownerId: number;
  listingType: ListingType;
  propertyType: PropertyType;
  status: ListingStatus;
  title: string;
  monthlyRent: number | null;
  salePrice: number | null;
  priceNegotiable: boolean;
  areaM2: number;
  rooms: number | null;
  floor: number | null;
  khoroo: string | null;
  latitude: number;
  longitude: number;
  viewCount: number;
  publishedAt: string | null;
  createdAt: string;
  district: District;
  /** Зураггүй бол null — placeholder харуулна. */
  coverUrl: string | null;
  /** Бүхэл ₮/м² (backend тооцно), үнэгүй бол null. */
  pricePerSqm: number | null;
}

/** `GET /listings`-ийн мөр: нэвтэрсэн үед `isFavorite` үнэн утгатай. */
export interface ListingSearchItem extends ListingCard {
  isFavorite: boolean;
}

/** `GET /favorites`-ийн мөр. */
export interface FavoriteItem extends ListingCard {
  favoritedAt: string;
}

/** `GET /listings/map` — газрын зургийн хөнгөн pin (хамгийн ихдээ 500). */
export interface ListingMapPoint {
  id: number;
  title: string;
  listingType: ListingType;
  propertyType: PropertyType;
  monthlyRent: number | null;
  salePrice: number | null;
  areaM2: number;
  pricePerSqm: number | null;
  latitude: number;
  longitude: number;
  coverUrl: string | null;
}

export interface ListingPhoto {
  id: number;
  url: string;
  /** 0 = нүүр зураг. */
  sortOrder: number;
}

/** `POST/PATCH /listings`, `PATCH /listings/:id/status`-ийн хариу. */
export interface Listing {
  id: number;
  ownerId: number;
  districtId: number;
  listingType: ListingType;
  propertyType: PropertyType;
  status: ListingStatus;
  title: string;
  description: string | null;
  monthlyRent: number | null;
  deposit: number | null;
  minMonths: number | null;
  utilitiesIncluded: boolean;
  salePrice: number | null;
  priceNegotiable: boolean;
  availableFrom: string | null;
  areaM2: number;
  rooms: number | null;
  bathrooms: number | null;
  floor: number | null;
  totalFloors: number | null;
  yearBuilt: number | null;
  khoroo: string | null;
  address: string | null;
  latitude: number;
  longitude: number;
  viewCount: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  district: District;
  /** sortOrder-оор эрэмбэлэгдсэн, эхнийх нь нүүр зураг. */
  photos: ListingPhoto[];
  amenities: Amenity[];
  owner: UserContact & { createdAt: string };
  pricePerSqm: number | null;
}

/** `GET /listings/:id`. */
export interface ListingDetail extends Listing {
  isOwner: boolean;
  isFavorite: boolean;
  /** Дүүргийн ижил төрөл (listingType + propertyType)-ийн ACTIVE зарлалын дундаж ₮/м², байхгүй бол null. */
  districtAvgPricePerSqm: number | null;
  /** Дүүргийн дунджаас зөрүү, %, 1 оронтой (−12.5 = 12.5 % хямд). */
  diffFromDistrictAvgPct: number | null;
}

/** 🔓 `GET /listings/compare?ids=` */
export interface CompareItem extends Listing {
  isOwner: boolean;
  isFavorite: boolean;
  /** Харьцуулж буй зарлалуудын дундаж ₮/м²-ээс зөрүү, %. */
  diffFromAvgPct: number | null;
}

export interface CompareResult {
  listingType: ListingType;
  /** `ids`-ийн дарааллаар. */
  items: CompareItem[];
  summary: {
    avgPricePerSqm: number | null;
    /** Хамгийн ашигтай зарлалын id: хамгийн бага ₮/м², хамгийн бага үнэ, хамгийн том талбай. */
    best: { pricePerSqm: number | null; price: number | null; area: number | null };
  };
}

/** 🔓 `GET /stats/districts` — бүх дүүрэг, зарлал байхгүй бол 0 ба null. */
export interface DistrictStats {
  districtId: number;
  districtName: string;
  activeListings: number;
  avgPricePerSqm: number | null;
  minPricePerSqm: number | null;
  maxPricePerSqm: number | null;
}

/** Хайлтын шүүлтүүр — `GET /listings`, `GET /listings/map`, хадгалсан хайлт. */
export interface SearchFilters {
  listingType?: ListingType;
  propertyType?: PropertyType;
  districtIds?: number[];
  /** MNT. RENT бол сарын түрээс, SALE бол худалдах үнэ. */
  minPrice?: number;
  maxPrice?: number;
  /** Хамгийн багадаа энэ тооны өрөөтэй. */
  rooms?: number;
  /** Эдгээр бүгдийг агуулсан зарлал. */
  amenityIds?: number[];
}

export interface ListingQuery extends SearchFilters {
  /** Гарчиг, хаяг, тайлбараас хайх (≤ 100 тэмдэгт). */
  q?: string;
  /** Тухайн эзэмшигчийн идэвхтэй зарлалууд (нийтийн профайл). */
  ownerId?: number;
  minArea?: number;
  maxArea?: number;
  sort?: ListingSort;
  page?: number;
  /** ≤ 50. */
  limit?: number;
}

export interface MapBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface CreateListingInput {
  listingType: ListingType;
  propertyType: PropertyType;
  /** 3–150 тэмдэгт. */
  title: string;
  description?: string;
  districtId: number;
  /** RENT бол заавал. */
  monthlyRent?: number;
  deposit?: number;
  /** 1–120. */
  minMonths?: number;
  /** SALE бол заавал. */
  salePrice?: number;
  areaM2: number;
  rooms?: number;
  bathrooms?: number;
  floor?: number;
  totalFloors?: number;
  yearBuilt?: number;
  khoroo?: string;
  address?: string;
  latitude: number;
  longitude: number;
  utilitiesIncluded?: boolean;
  priceNegotiable?: boolean;
  /** `YYYY-MM-DD`. */
  availableFrom?: string;
  amenityIds?: number[];
  /** true бол шууд ACTIVE, үгүй бол DRAFT. */
  publish?: boolean;
}

/** `listingType`-ийг засах боломжгүй. */
export type UpdateListingInput = Partial<Omit<CreateListingInput, 'listingType' | 'publish'>>;

// ------------------------------------------------------------------ saved searches

export interface SavedSearch {
  id: number;
  userId: number;
  name: string;
  filters: SearchFilters;
  createdAt: string;
}

export interface CreateSavedSearchInput {
  /** 1–100 тэмдэгт. */
  name: string;
  filters: SearchFilters;
}

// ------------------------------------------------------------------ rental requests

/** Хүсэлт доторх зарлалын товч мэдээлэл (`listingBriefSelect` + `coverUrl`). */
export interface ListingBrief {
  id: number;
  title: string;
  status: ListingStatus;
  listingType: ListingType;
  ownerId: number;
  monthlyRent: number | null;
  salePrice: number | null;
  coverUrl: string | null;
}

export interface RentalRequest {
  id: number;
  listingId: number;
  renterId: number;
  startDate: string;
  months: number;
  note: string | null;
  status: RequestStatus;
  rejectReason: string | null;
  respondedAt: string | null;
  createdAt: string;
  updatedAt: string;
  listing: ListingBrief;
  renter: UserContact;
}

/** `GET /rental-requests/:id`, approve / reject / cancel-ийн хариу: + үнэлгээнүүд. */
export interface RentalRequestDetail extends RentalRequest {
  reviews: Review[];
}

export interface CreateRentalRequestInput {
  listingId: number;
  /** `YYYY-MM-DD`, өнгөрсөн огноо байж болохгүй. */
  startDate: string;
  /** 1–120, `minMonths`-ээс багагүй. */
  months: number;
  /** ≤ 1000 тэмдэгт. */
  note?: string;
}

// ------------------------------------------------------------------ reviews

export interface Review {
  id: number;
  rentalRequestId: number;
  authorId: number;
  targetUserId: number;
  /** 1–5. */
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface ReviewWithAuthor extends Review {
  author: UserBrief;
}

export interface CreateReviewInput {
  rentalRequestId: number;
  rating: number;
  /** ≤ 1000 тэмдэгт. */
  comment?: string;
}

export interface UpdateReviewInput {
  rating?: number;
  comment?: string;
}

// ------------------------------------------------------------------ chat

export interface Message {
  id: number;
  conversationId: number;
  senderId: number;
  body: string;
  createdAt: string;
}

export interface ConversationListing {
  id: number;
  title: string;
  status: ListingStatus;
  coverUrl: string | null;
}

export interface Conversation {
  id: number;
  listing: ConversationListing;
  /** Би энэ чатад эзэмшигч үү, үйлчлүүлэгч үү. */
  myRole: 'OWNER' | 'CLIENT';
  otherUser: UserBrief;
  lastMessage: Message | null;
  lastMessageAt: string | null;
  unreadCount: number;
  createdAt: string;
}

/** `GET /conversations/:id` — мессежүүд хуучнаас шинэ рүү, нэг удаад 50. */
export interface ConversationDetail extends Conversation {
  messages: { items: Message[]; hasMore: boolean };
}

// ------------------------------------------------------------------ notifications

export interface NotificationData {
  requestId?: number;
  listingId?: number;
  conversationId?: number;
  reviewId?: number;
}

export interface Notification {
  id: number;
  userId: number;
  type: NotificationType;
  /** Монголоор ирдэг, шууд харуулна. */
  title: string;
  body: string | null;
  data: NotificationData | null;
  readAt: string | null;
  createdAt: string;
}

// ------------------------------------------------------------------ realtime (socket.io)

export interface SocketEvents {
  'message:new': (payload: { conversationId: number; message: Message }) => void;
  'conversation:read': (payload: { conversationId: number; userId: number; readAt: string }) => void;
  'notification:new': (notification: Notification) => void;
}

// ------------------------------------------------------------------ admin (ФШ-18)

/** `GET /admin/stats` */
export interface AdminStats {
  users: number;
  blockedUsers: number;
  listings: Record<ListingStatus, number>;
  reviews: number;
  hiddenReviews: number;
}

/** `GET /admin/users` мөр. */
export interface AdminUser {
  id: number;
  email: string;
  phone: string | null;
  fullName: string;
  avatarUrl: string | null;
  role: UserRole;
  createdAt: string;
  /** Админ хаасан бол огноо. */
  blockedAt: string | null;
  listingsCount: number;
}

/** `GET /admin/reviews` мөр. */
export interface AdminReview extends Review {
  author: UserBrief;
  targetUser: UserBrief;
  /** Админ нуусан бол огноо — профайл, дундаж үнэлгээнд орохгүй. */
  hiddenAt: string | null;
}

/** `GET /admin/listings` мөр (бүх төлөв). */
export interface AdminListing {
  id: number;
  title: string;
  status: ListingStatus;
  listingType: ListingType;
  monthlyRent: number | null;
  salePrice: number | null;
  createdAt: string;
  viewCount: number;
  coverUrl: string | null;
  owner: UserBrief & { blockedAt: string | null };
}
