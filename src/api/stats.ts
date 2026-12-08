import { apiData, qs } from './client';
import type { DistrictStats, ListingType, PropertyType } from './types';

/** 🔓 `GET /stats/districts` — ACTIVE зарлалын ₮/м² дүүрэг бүрээр (backend 5 мин cache хийнэ). */
export const getDistrictStats = (params: { listingType: ListingType; propertyType?: PropertyType }) =>
  apiData<DistrictStats[]>(`/stats/districts${qs(params)}`);
