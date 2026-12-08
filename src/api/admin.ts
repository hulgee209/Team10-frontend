import { apiData, apiPage, qs } from './client';
import type { AdminListing, AdminReview, AdminStats, AdminUser, ListingStatus } from './types';

// ФШ-18 — зөвхөн ADMIN эрхтэй (бусдад 403). Зарлал нуух: `changeListingStatus(id, 'INACTIVE')`.

interface PageParams {
  page?: number;
  limit?: number;
}

/** `GET /admin/stats` */
export const getAdminStats = () => apiData<AdminStats>('/admin/stats');

/** `GET /admin/users` — нэр, имэйл, утсаар хайна. */
export const getAdminUsers = (params: PageParams & { q?: string; blocked?: boolean } = {}) =>
  apiPage<AdminUser>(`/admin/users${qs(params)}`);

/** `POST /admin/users/:id/block` · `/unblock` */
export const setUserBlocked = (id: number, blocked: boolean) =>
  apiData<AdminUser>(`/admin/users/${id}/${blocked ? 'block' : 'unblock'}`, { method: 'POST' });

/** `GET /admin/reviews` */
export const getAdminReviews = (params: PageParams & { hidden?: boolean } = {}) =>
  apiPage<AdminReview>(`/admin/reviews${qs(params)}`);

/** `POST /admin/reviews/:id/hide` · `/unhide` */
export const setReviewHidden = (id: number, hidden: boolean) =>
  apiData<AdminReview>(`/admin/reviews/${id}/${hidden ? 'hide' : 'unhide'}`, { method: 'POST' });

/** `GET /admin/listings` — бүх төлөвийн зарлал, гарчиг, хаягаар хайна. */
export const getAdminListings = (params: PageParams & { q?: string; status?: ListingStatus } = {}) =>
  apiPage<AdminListing>(`/admin/listings${qs(params)}`);
