import { Link } from 'react-router-dom';
import { Globe } from 'lucide-react';
import { Logo } from './Logo';

interface FooterLink {
  label: string;
  /** Хуудас байхгүй бол (тусламжийн хэсэг) зүгээр текст. */
  to?: string;
}

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Хайх',
    links: [
      { label: 'Түрээсийн зарлал', to: '/search?listingType=RENT' },
      { label: 'Худалдах зарлал', to: '/search?listingType=SALE' },
      { label: 'Газрын зураг', to: '/map' },
      { label: 'Харьцуулах', to: '/compare' },
    ],
  },
  {
    title: 'Эзэмшигчид',
    links: [
      { label: 'Зарлал нийтлэх', to: '/listings/new' },
      { label: 'Миний зарлалууд', to: '/dashboard?tab=listings' },
      { label: 'Ирсэн хүсэлт', to: '/dashboard' },
    ],
  },
  {
    title: 'Тусламж',
    links: [
      { label: 'Түгээмэл асуулт' },
      { label: 'Үйлчилгээний нөхцөл' },
      { label: 'Нууцлалын бодлого' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="bg-navy">
      <div className="mx-auto flex max-w-frame flex-col gap-8 px-4 pb-8 pt-14 sm:px-6 xl:px-page">
        <div className="flex flex-col gap-10 md:flex-row md:gap-16">
          <div className="flex flex-col gap-3.5 md:w-[340px]">
            <Logo tone="footer" />
            <p className="text-sm leading-[150%] text-subtle">
              Улаанбаатар хотын түрээсийн болон худалдах зарлалыг нэг дороос хайж, нэгж талбайн үнээр нь
              шударгаар харьцуулна.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:flex md:gap-16">
            {COLUMNS.map((col) => (
              <div key={col.title} className="flex flex-col gap-3">
                <p className="text-sm font-semibold text-surface">{col.title}</p>
                {col.links.map((l) =>
                  l.to ? (
                    <Link key={l.label} to={l.to} className="text-sm text-subtle hover:text-surface">
                      {l.label}
                    </Link>
                  ) : (
                    <span key={l.label} className="text-sm text-subtle">
                      {l.label}
                    </span>
                  ),
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-3 border-t border-navy-2 pt-5 text-[13px] text-subtle sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Үл хөдлөх · ШУТИС төгсөлтийн ажил</p>
          <p className="flex items-center gap-1.5">
            <Globe size={14} />
            Монгол
          </p>
        </div>
      </div>
    </footer>
  );
}
