// API алдааг монгол мессеж болгоно.
// Backend-ийн `message` нь англи, хөгжүүлэгчид зориулсан. Хэрэглэгчид үүнийг шууд харуулахгүй:
// эхлээд мэдэгдэж буй мессежийг (доорх MESSAGES) орчуулна, олдохгүй бол `error` кодоор ерөнхий мессеж гаргана.
import { ApiError, type ApiErrorCode } from '@/api/client';

const CODE_MESSAGES: Record<ApiErrorCode, string> = {
  BAD_REQUEST: 'Хүсэлт буруу байна. Мэдээллээ шалгаад дахин оролдоно уу.',
  VALIDATION_ERROR: 'Талбаруудыг зөв бөглөнө үү.',
  UNAUTHORIZED: 'Та дахин нэвтэрнэ үү.',
  FORBIDDEN: 'Танд энэ үйлдлийг хийх эрх байхгүй.',
  NOT_FOUND: 'Мэдээлэл олдсонгүй. Устгагдсан эсвэл танд харагдахгүй байж магадгүй.',
  CONFLICT: 'Төлөв өөрчлөгдсөн байна. Мэдээллийг шинэчиллээ.',
  PAYLOAD_TOO_LARGE: 'Файл хэт том байна. Нэг зураг 5 MB-аас ихгүй байх ёстой.',
  SERVICE_UNAVAILABLE: 'Сервер түр ажиллахгүй байна. Түр хүлээгээд дахин оролдоно уу.',
  INTERNAL_ERROR: 'Серверт алдаа гарлаа. Дараа дахин оролдоно уу.',
  NETWORK_ERROR: 'Сервертэй холбогдож чадсангүй. Интернэт холболтоо шалгана уу.',
};

/** Backend-ийн тодорхой мессежүүд → монгол (src/**\/*.service.ts-ээс цуглуулсан). */
const MESSAGES: [RegExp, string | ((m: RegExpMatchArray) => string)][] = [
  // auth / users
  [/^Invalid email or password$/, 'Имэйл эсвэл нууц үг буруу байна.'],
  [/^Email is already registered$/, 'Энэ имэйлээр бүртгэл үүссэн байна.'],
  [/^Current password is incorrect$/, 'Одоогийн нууц үг буруу байна.'],
  [/^(Invalid or expired token|Missing access token)$/, 'Нэвтрэх хугацаа дууссан. Дахин нэвтэрнэ үү.'],
  [/^User not found$/, 'Хэрэглэгч олдсонгүй.'],
  [/^Account is blocked$/, 'Таны бүртгэлийг админ хаасан байна.'],
  // имэйл баталгаажуулалт
  [/^Email is not verified$/, 'Эхлээд имэйлээ баталгаажуулна уу.'],
  [/^Email is already verified$/, 'Имэйл аль хэдийн баталгаажсан байна.'],
  [/^Invalid or expired code$/, 'Код буруу эсвэл хугацаа нь дууссан байна.'],
  [/^Too many attempts, request a new code$/, 'Олон удаа буруу оруулсан тул шинэ код авна уу.'],
  [/^Please wait (\d+) seconds before requesting a new code$/, (m) => `Шинэ код авахын тулд ${m[1]} секунд хүлээнэ үү.`],
  [/^Email sending is not configured$/, 'Имэйл илгээх үйлчилгээ серверт тохируулагдаагүй байна.'],
  [/^Email sending failed$/, 'Имэйл илгээхэд алдаа гарлаа. Дахин оролдоно уу.'],
  [/^Administrators cannot be blocked$/, 'Админ хэрэглэгчийг хаах боломжгүй.'],
  [/^Administrators cannot delete their account$/, 'Админ бүртгэлийг устгах боломжгүй.'],
  // зураг (Cloudinary)
  [/^Image upload is not configured$/, 'Зураг хадгалах үйлчилгээ серверт тохируулагдаагүй байна.'],
  [/^Image upload failed$/, 'Зураг хуулахад алдаа гарлаа. Дахин оролдоно уу.'],
  // listings
  [/^Listing not found$/, 'Зарлал олдсонгүй.'],
  [/^Not your listing$/, 'Энэ зарлал таных биш байна.'],
  [/^monthlyRent is required for RENT listings$/, 'Түрээсийн зарлалд сарын түрээсийн үнэ заавал оруулна.'],
  [/^salePrice is required for SALE listings$/, 'Худалдах зарлалд үнэ заавал оруулна.'],
  [/^minPrice must be <= maxPrice$/, 'Доод үнэ дээд үнээс их байж болохгүй.'],
  [/^Cannot change status from (\w+) to (\w+)$/, 'Зарлалын төлөв өөрчлөгдсөн байна. Жагсаалтыг шинэчиллээ.'],
  [/^(\w+) is only for (\w+) listings$/, 'Энэ төлөв энэ төрлийн зарлалд тохирохгүй.'],
  [/^This listing is not active$/, 'Энэ зарлал идэвхгүй байна.'],
  [/^Listings must have the same listingType$/, 'Ижил төрлийн (түрээс эсвэл худалдах) зарлал сонгоно уу.'],
  // photos
  [/^No image uploaded$/, 'Зураг сонгоно уу.'],
  [/^Photo not found$/, 'Зураг олдсонгүй.'],
  [/^(.+): only JPEG(, PNG or WebP| or PNG) allowed$/, (m) => `${m[1]}: зөвхөн JPEG, PNG зураг оруулна.`],
  [/^(.+): max size is 5 MB$/, (m) => `${m[1]}: 5 MB-аас том байна.`],
  [/^A listing can have at most (\d+) photos$/, (m) => `Нэг зарлалд хамгийн ихдээ ${m[1]} зураг оруулна.`],
  // rental requests
  [/^You already have a pending request for this listing$/, 'Та энэ зарлалд хүсэлт илгээсэн байна.'],
  [/^This listing is not accepting requests$/, 'Энэ зарлал одоо хүсэлт хүлээж авахгүй байна.'],
  [/^Rental requests are only for RENT listings$/, 'Түрээсийн хүсэлтийг зөвхөн түрээсийн зарлалд илгээнэ.'],
  [/^You cannot request your own listing$/, 'Өөрийн зарлалд хүсэлт илгээх боломжгүй.'],
  [/^Minimum rental period is (\d+) months$/, (m) => `Хамгийн багадаа ${m[1]} сар түрээслэнэ.`],
  [/^startDate cannot be in the past$/, 'Эхлэх огноо өнгөрсөн байж болохгүй.'],
  [/^Rental request not found$/, 'Хүсэлт олдсонгүй.'],
  [/^Only PENDING requests can be cancelled$/, 'Зөвхөн хүлээгдэж буй хүсэлтийг цуцална.'],
  [/^Request (was already answered|is already \w+)$/, 'Энэ хүсэлтэд аль хэдийн хариу өгсөн байна.'],
  [/^Only the listing owner can respond$/, 'Зөвхөн зарлалын эзэмшигч хариу өгнө.'],
  // reviews
  [/^You already reviewed this rental$/, 'Та энэ түрээсэд үнэлгээ өгсөн байна.'],
  [/^You can only review an approved rental$/, 'Зөвхөн зөвшөөрөгдсөн түрээсэд үнэлгээ өгнө.'],
  [/^You can only edit your own review$/, 'Зөвхөн өөрийн үнэлгээг засна.'],
  [/^Review not found$/, 'Үнэлгээ олдсонгүй.'],
  // chat / other
  [/^You cannot message yourself$/, 'Өөрийн зарлалын эзэмшигчид мессеж бичих боломжгүй.'],
  [/^Conversation not found$/, 'Чат олдсонгүй.'],
  [/^Saved search not found$/, 'Хадгалсан хайлт олдсонгүй.'],
  [/^Notification not found$/, 'Мэдэгдэл олдсонгүй.'],
];

function translateMessage(message: string): string | null {
  for (const [re, out] of MESSAGES) {
    const m = message.match(re);
    if (m) return typeof out === 'string' ? out : out(m);
  }
  return null;
}

/**
 * Хэрэглэгчид харуулах монгол мессеж.
 * `overrides`-оор тухайн дэлгэцэд тохирсон текст өгч болно, жишээ нь `{ NOT_FOUND: 'Зарлал олдсонгүй' }`.
 */
export function errorMessage(
  err: unknown,
  overrides: Partial<Record<ApiErrorCode, string>> = {},
): string {
  if (err instanceof ApiError) {
    return (
      overrides[err.code] ??
      translateMessage(err.message) ??
      CODE_MESSAGES[err.code] ??
      CODE_MESSAGES.INTERNAL_ERROR
    );
  }
  return 'Алдаа гарлаа. Дахин оролдоно уу.';
}

export function isApiError(err: unknown, code?: ApiErrorCode): err is ApiError {
  return err instanceof ApiError && (!code || err.code === code);
}

// ------------------------------------------------------------------ validation

/** class-validator-ийн англи мессеж → монгол (талбарын нэрийг хасна). */
const VALIDATION: [RegExp, string | ((m: RegExpMatchArray) => string)][] = [
  [/should not be empty$/, 'Заавал бөглөнө.'],
  [/must be a string$/, 'Заавал бөглөнө.'],
  [/must be an email$/, 'Имэйл хаяг буруу байна.'],
  [/^phone must be 8–15 digits$/, 'Утасны дугаар 8–15 цифр байна.'],
  [/^code must be 6 digits$/, '6 оронтой код оруулна уу.'],
  [/^password must contain both letters and digits$/, 'Нууц үг үсэг, тоо хоёуланг агуулна.'],
  [/must be longer than or equal to (\d+) characters$/, (m) => `Хамгийн багадаа ${m[1]} тэмдэгт.`],
  [/must be shorter than or equal to (\d+) characters$/, (m) => `Хамгийн ихдээ ${m[1]} тэмдэгт.`],
  [/must not be less than (-?[\d.]+)$/, (m) => `${m[1]}-аас багагүй байна.`],
  [/must not be greater than (-?[\d.]+)$/, (m) => `${m[1]}-аас ихгүй байна.`],
  [/must be a positive number$/, 'Эерэг тоо оруулна уу.'],
  [/must be an integer number$/, 'Бүхэл тоо оруулна уу.'],
  [/must be a number/, 'Тоо оруулна уу.'],
  [/must be a valid ISO 8601 date string$/, 'Огноо буруу байна (YYYY-MM-DD).'],
  [/must be one of the following values/, 'Сонголтоос сонгоно уу.'],
  [/must be a boolean value$/, 'Тийм / үгүй утга байна.'],
  [/must be an array$/, 'Жагсаалт байна.'],
  [/should not exist$/, 'Энэ талбарыг илгээх боломжгүй.'],
];

export function translateValidation(message: string): string {
  for (const [re, out] of VALIDATION) {
    const m = message.match(re);
    if (m) return typeof out === 'string' ? out : out(m);
  }
  return translateMessage(message) ?? 'Утга буруу байна.';
}

/**
 * `VALIDATION_ERROR`-ийн `errors[]`-ийг `{ [field]: монгол мессеж }` болгоно (талбар бүрийн эхний алдаа).
 * Бусад алдаанд хоосон объект.
 */
export function fieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiError) || !err.body.errors) return {};
  const out: Record<string, string> = {};
  for (const { field, message } of err.body.errors) {
    if (!out[field]) out[field] = translateValidation(message);
  }
  return out;
}
