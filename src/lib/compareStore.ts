// Харьцуулах сонголт — backend-д байхгүй тул frontend дээр (docs/screen_endpoint_map.md «Харьцуулалт»).
// localStorage-д хадгална. Хамгийн ихдээ 4, бүгд ижил төрлийн (RENT / SALE) зарлал.
import { useSyncExternalStore } from 'react';
import type { ListingType } from '@/api/types';

export const COMPARE_MAX = 4;
export const COMPARE_MIN = 2;
const KEY = 'compare';

export interface CompareItem {
  id: number;
  listingType: ListingType;
  title: string;
  coverUrl: string | null;
}

function load(): CompareItem[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? (raw as CompareItem[]).slice(0, COMPARE_MAX) : [];
  } catch {
    return [];
  }
}

let items: CompareItem[] = load();
const listeners = new Set<() => void>();

function set(next: CompareItem[]) {
  items = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

// Өөр tab-тай синк.
window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    items = load();
    listeners.forEach((l) => l());
  }
});

export type AddResult = 'added' | 'full' | 'type_mismatch' | 'exists';

export const compareStore = {
  get: () => items,
  has: (id: number) => items.some((i) => i.id === id),
  add(item: CompareItem): AddResult {
    if (items.some((i) => i.id === item.id)) return 'exists';
    if (items.length >= COMPARE_MAX) return 'full';
    if (items.length && items[0].listingType !== item.listingType) return 'type_mismatch';
    set([...items, item]);
    return 'added';
  },
  remove(id: number) {
    set(items.filter((i) => i.id !== id));
  },
  clear() {
    set([]);
  },
};

export function useCompareItems(): CompareItem[] {
  return useSyncExternalStore(subscribe, compareStore.get);
}

export const compareAddMessage: Record<Exclude<AddResult, 'added' | 'exists'>, string> = {
  full: `Дээд тал нь ${COMPARE_MAX} зарлал харьцуулна.`,
  type_mismatch: 'Ижил төрлийн зарлал сонгоно уу (түрээс эсвэл худалдах).',
};
