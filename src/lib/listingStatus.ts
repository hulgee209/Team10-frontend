// Зарлалын төлөвийн шилжилт — FRONTEND.md «Edit / manage my listings» хүснэгт
// (backend: src/listings/listing-status.ts). Зөвхөн аль товчийг харуулахыг шийднэ;
// эрхийг backend өөрөө шалгана.
import type { ListingStatus, ListingType, SettableListingStatus } from '@/api/types';

interface StatusRule {
  from: ListingStatus[];
  onlyFor?: ListingType;
}

const STATUS_RULES: Record<SettableListingStatus, StatusRule> = {
  ACTIVE: { from: ['DRAFT', 'INACTIVE', 'RENTED'] },
  INACTIVE: { from: ['ACTIVE'] },
  RENTED: { from: ['ACTIVE', 'INACTIVE'], onlyFor: 'RENT' },
  SOLD: { from: ['ACTIVE', 'INACTIVE'], onlyFor: 'SALE' },
};

export function canChangeStatus(
  listing: { status: ListingStatus; listingType: ListingType },
  to: SettableListingStatus,
) {
  const rule = STATUS_RULES[to];
  return rule.from.includes(listing.status) && (!rule.onlyFor || rule.onlyFor === listing.listingType);
}

export interface StatusAction {
  to: SettableListingStatus;
  label: string;
}

/** Одоогийн төлөвөөс хийж болох үйлдлүүд (товчны нэртэй). */
export function statusActions(listing: { status: ListingStatus; listingType: ListingType }): StatusAction[] {
  const actions: StatusAction[] = [];
  if (canChangeStatus(listing, 'ACTIVE')) {
    actions.push({ to: 'ACTIVE', label: listing.status === 'RENTED' ? 'Дахин нийтлэх' : 'Нийтлэх' });
  }
  if (canChangeStatus(listing, 'INACTIVE')) actions.push({ to: 'INACTIVE', label: 'Нуух' });
  if (canChangeStatus(listing, 'RENTED')) actions.push({ to: 'RENTED', label: 'Түрээслэгдсэн' });
  if (canChangeStatus(listing, 'SOLD')) actions.push({ to: 'SOLD', label: 'Зарагдсан' });
  return actions;
}
