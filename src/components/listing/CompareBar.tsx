import { Link } from 'react-router-dom';
import { Columns3, ImageOff, Plus, X } from 'lucide-react';
import { LinkButton } from '@/components/ui/Button';
import { COMPARE_MAX, COMPARE_MIN, compareStore, useCompareItems } from '@/lib/compareStore';

/** 01 дэлгэцийн доод хөвөгч самбар: «Харьцуулах 3/4», зургууд, «Цэвэрлэх», «Харьцуулах». */
export function CompareBar() {
  const items = useCompareItems();
  if (!items.length) return null;
  const empty = COMPARE_MAX - items.length;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
      <div className="pointer-events-auto flex max-w-full items-center gap-3 overflow-x-auto rounded-lg bg-navy py-3 pl-5 pr-3 shadow-modal">
        <span className="shrink-0 text-sm font-semibold text-surface">
          Харьцуулах {items.length}/{COMPARE_MAX}
        </span>
        <div className="flex shrink-0 gap-2">
          {items.map((i) => (
            <div key={i.id} className="group relative">
              <Link to={`/listings/${i.id}`} title={i.title} className="block h-[42px] w-[42px] overflow-hidden rounded-md border-2 border-surface/80 bg-navy-2">
                {i.coverUrl ? (
                  <img src={i.coverUrl} alt={i.title} className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-subtle">
                    <ImageOff size={16} />
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={() => compareStore.remove(i.id)}
                aria-label={`${i.title} — хасах`}
                className="absolute -right-1.5 -top-1.5 hidden rounded-full bg-surface p-0.5 text-text shadow-card group-hover:block group-focus-within:block"
              >
                <X size={12} />
              </button>
            </div>
          ))}
          {Array.from({ length: Math.min(empty, 1) }, (_, i) => (
            <span key={i} className="flex h-[42px] w-[42px] items-center justify-center rounded-md border border-dashed border-surface/50 text-surface/70" title="Карт дээрх «Харьцуулах»-ыг чагтална уу">
              <Plus size={18} />
            </span>
          ))}
        </div>
        <button type="button" onClick={() => compareStore.clear()} className="shrink-0 px-3 py-2 text-sm font-medium text-subtle hover:text-surface">
          Цэвэрлэх
        </button>
        {items.length >= COMPARE_MIN ? (
          <LinkButton to="/compare" size="sm" icon={Columns3}>
            Харьцуулах
          </LinkButton>
        ) : (
          <span className="shrink-0 rounded-md bg-primary/40 px-3 py-2 text-[13px] font-semibold text-surface/80" title={`Дор хаяж ${COMPARE_MIN} зарлал сонгоно уу`}>
            {COMPARE_MIN}+ зарлал сонго
          </span>
        )}
      </div>
    </div>
  );
}
