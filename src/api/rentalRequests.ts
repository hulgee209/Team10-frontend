import { apiData, apiPage, json, qs } from './client';
import type {
  CreateRentalRequestInput,
  RentalRequest,
  RentalRequestDetail,
  RequestStatus,
} from './types';

interface ListParams {
  status?: RequestStatus;
  page?: number;
  limit?: number;
}

/**
 * `POST /rental-requests` — зөвхөн ACTIVE RENT зарлал, өөрийн биш.
 * Ижил зарлалд PENDING хүсэлт байвал 409.
 */
export const createRentalRequest = (input: CreateRentalRequestInput) =>
  apiData<RentalRequest>('/rental-requests', { method: 'POST', body: json(input) });

/** `GET /rental-requests/sent` — миний илгээсэн (түрээслэгч). */
export const getSentRequests = (params: ListParams = {}) =>
  apiPage<RentalRequest>(`/rental-requests/sent${qs(params)}`);

/** `GET /rental-requests/received` — миний зарлалд ирсэн (эзэмшигч). */
export const getReceivedRequests = (params: ListParams = {}) =>
  apiPage<RentalRequest>(`/rental-requests/received${qs(params)}`);

/** `GET /rental-requests/:id` — үнэлгээнүүдтэй. */
export const getRentalRequest = (id: number) =>
  apiData<RentalRequestDetail>(`/rental-requests/${id}`);

/**
 * `POST /rental-requests/:id/approve` — зарлалыг RENTED болгож,
 * бусад PENDING хүсэлтийг автоматаар татгалзана. Дараа нь жагсаалтуудыг дахин тат.
 */
export const approveRentalRequest = (id: number) =>
  apiData<RentalRequestDetail>(`/rental-requests/${id}/approve`, { method: 'POST' });

/** `POST /rental-requests/:id/reject` */
export const rejectRentalRequest = (id: number, reason?: string) =>
  apiData<RentalRequestDetail>(`/rental-requests/${id}/reject`, {
    method: 'POST',
    body: json(reason ? { reason } : {}),
  });

/** `POST /rental-requests/:id/cancel` — түрээслэгч өөрийн PENDING хүсэлтийг цуцална. */
export const cancelRentalRequest = (id: number) =>
  apiData<RentalRequestDetail>(`/rental-requests/${id}/cancel`, { method: 'POST' });
