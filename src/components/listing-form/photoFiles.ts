// Зарлалын зургийн файлын дүрэм — backend-ийн ImageFilesPipe, MAX_PHOTOS_PER_LISTING-тэй ижил.

export const MAX_PHOTOS = 10;
export const MAX_BYTES = 5 * 1024 * 1024;
export const ACCEPT = ['image/jpeg', 'image/png'];

/** Шинэ зарлал: зургийг зарлал үүссэний дараа upload хийнэ, тиймээс түр хадгална. */
export interface LocalPhoto {
  key: string;
  file: File;
  url: string;
}

/** Backend-ийн дүрэм (JPEG/PNG, ≤ 5 MB, нийт 1–10)-ийг урьдчилан шалгана. */
export function pickValidFiles(files: File[], currentCount: number): { ok: File[]; errors: string[] } {
  const ok: File[] = [];
  const errors: string[] = [];
  for (const f of files) {
    if (!ACCEPT.includes(f.type)) errors.push(`${f.name}: зөвхөн JPEG, PNG зураг оруулна.`);
    else if (f.size > MAX_BYTES) errors.push(`${f.name}: 5 MB-аас том байна.`);
    else if (currentCount + ok.length >= MAX_PHOTOS) {
      errors.push(`Нэг зарлалд хамгийн ихдээ ${MAX_PHOTOS} зураг оруулна.`);
      break;
    } else ok.push(f);
  }
  return { ok, errors };
}

