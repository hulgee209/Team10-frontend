import { Home } from 'lucide-react';
import { Link } from 'react-router-dom';

/**
 * - `default` — цагаан header;
 * - `hero` — нүүр хуудасны hero дээрх тунгалаг header;
 * - `footer` — navy footer (icon-ы хайрцаг цагаан).
 */
export type LogoTone = 'default' | 'hero' | 'footer';

const tones: Record<LogoTone, { box: string; title: string; sub: string }> = {
  default: { box: 'bg-primary text-surface', title: 'text-text', sub: 'text-muted' },
  hero: { box: 'bg-primary text-surface', title: 'text-surface', sub: 'text-surface/75' },
  footer: { box: 'bg-surface text-primary', title: 'text-surface', sub: 'text-subtle' },
};

export function Logo({ tone = 'default' }: { tone?: LogoTone }) {
  const t = tones[tone];
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="Нүүр хуудас">
      <span className={`flex rounded-md p-2 ${t.box}`}>
        <Home size={20} />
      </span>
      <span className="flex flex-col">
        <span className={`text-[17px] font-bold leading-tight tracking-snug ${t.title}`}>Үл хөдлөх</span>
        <span className={`text-[11px] leading-tight ${t.sub}`}>Зарлал харьцуулалт</span>
      </span>
    </Link>
  );
}
