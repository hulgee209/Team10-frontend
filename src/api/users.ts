import { apiData, apiPage, json, qs } from './client';
import type {
  ChangePasswordInput,
  MyStats,
  PublicProfile,
  ReviewWithAuthor,
  UpdateProfileInput,
  User,
} from './types';

/** `GET /users/me` */
export const getMe = () => apiData<User>('/users/me');

/** `GET /users/me/stats` — хяналтын самбарын тоолуурууд. */
export const getMyStats = () => apiData<MyStats>('/users/me/stats');

/** `PATCH /users/me` */
export const updateMe = (input: UpdateProfileInput) =>
  apiData<User>('/users/me', { method: 'PATCH', body: json(input) });

/** `PATCH /users/me/password` */
export const changePassword = (input: ChangePasswordInput) =>
  apiData<null>('/users/me/password', { method: 'PATCH', body: json(input) });

/** `POST /users/me/avatar` — multipart, талбарын нэр `file`. */
export const uploadAvatar = (file: File) => {
  const fd = new FormData();
  fd.append('file', file);
  return apiData<User>('/users/me/avatar', { method: 'POST', body: fd });
};

/** 🔓 `GET /users/:id` — дундаж үнэлгээ, идэвхтэй зарлалын тоотой. */
export const getUser = (id: number) => apiData<PublicProfile>(`/users/${id}`);

/** 🔓 `GET /users/:id/reviews` — хэрэглэгчийн авсан үнэлгээ, шинэ нь эхэндээ. */
export const getUserReviews = (id: number, page = 1, limit = 20) =>
  apiPage<ReviewWithAuthor>(`/users/${id}/reviews${qs({ page, limit })}`);

/** `DELETE /users/me` `{ password }` — бүртгэл болон холбоотой бүх өгөгдлийг устгана. ADMIN-д 400. */
export const deleteAccount = (password: string) =>
  apiData<null>('/users/me', { method: 'DELETE', body: json({ password }) });
