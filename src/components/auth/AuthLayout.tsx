import type { ReactNode } from 'react';
import { Logo } from '@/components/layout/Logo';
import { designPhotos } from '@/lib/designPhotos';

/** 07, 08 дэлгэц: зүүн талд зураг (680px), баруун талд 420px өргөн форм. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-surface">
      <aside className="relative hidden w-[47%] max-w-[680px] shrink-0 overflow-hidden lg:block">
        <img src={designPhotos.ext2} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-navy/10 to-navy/85" />
        <div className="absolute left-12 top-10">
          <Logo tone="footer" />
        </div>
        <div className="absolute bottom-[22%] left-12 right-12 flex flex-col gap-3">
          <p className="text-[30px] font-bold leading-tight tracking-display text-surface">
            Хайх, харьцуулах, түрээслэх — нэг дороос.
          </p>
          <p className="text-base leading-[150%] text-border">Нэг бүртгэлээр зарлал хайж, өөрийн байрыг ч нийтэлнэ.</p>
        </div>
      </aside>
      <main className="flex flex-1 flex-col">
        <div className="p-6 lg:hidden">
          <Logo />
        </div>
        <div className="flex flex-1 items-center justify-center px-6 py-10">
          <div className="flex w-full max-w-[420px] flex-col gap-[18px]">{children}</div>
        </div>
      </main>
    </div>
  );
}
