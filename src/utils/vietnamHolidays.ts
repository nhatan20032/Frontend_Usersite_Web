import { apiClient } from '../api/apiClient';
import { AvailabilityStatus } from '../constants/enums';
import type { CalendarEvent } from '../types';
export const holidayPreferenceKey = 'routinepulse_holiday_region';
export function holidayRegion(): { country: string; subdivision: string } {
  try { return JSON.parse(localStorage.getItem(holidayPreferenceKey) || 'null') || { country: 'VN', subdivision: '' }; }
  catch { return { country: 'VN', subdivision: '' }; }
}
export interface HolidayResponse {
  source: string; fetchedAt: string;
  holidays: { date: string; name: string; regions?: string[] }[];
}

const WEEKDAYS_VI = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

const HOLIDAY_MEANINGS: { keywords: string[]; note: string }[] = [
  { keywords: ['tết dương lịch', 'năm mới'], note: 'Kỳ nghỉ đầu năm mới Dương lịch; phù hợp tổng kết và lên kế hoạch năm mới.' },
  { keywords: ['giao thừa', 'tất niên', 'tết nguyên đán', 'tết âm lịch'], note: 'Dịp sum họp gia đình truyền thống lớn nhất năm; nên sắp xếp công việc trước kỳ nghỉ.' },
  { keywords: ['giỗ tổ hùng vương', 'hùng vương'], note: 'Ngày quốc lễ tưởng nhớ các Vua Hùng (10/3 Âm lịch).' },
  { keywords: ['giải phóng miền nam', 'thống nhất'], note: 'Kỷ niệm Ngày Giải phóng miền Nam, Thống nhất đất nước (30/4).' },
  { keywords: ['quốc tế lao động'], note: 'Ngày Quốc tế Lao động (1/5), thường kết hợp kỳ nghỉ 30/4.' },
  { keywords: ['quốc khánh'], note: 'Ngày Quốc khánh nước CHXHCN Việt Nam (2/9).' },
  { keywords: ['phụ nữ việt nam'], note: 'Ngày Phụ nữ Việt Nam (20/10) — dịp tri ân và tặng quà.' },
  { keywords: ['quốc tế phụ nữ'], note: 'Ngày Quốc tế Phụ nữ (8/3).' },
  { keywords: ['nhà giáo việt nam'], note: 'Ngày Nhà giáo Việt Nam (20/11) — dịp tri ân thầy cô.' },
  { keywords: ['giáng sinh', 'noel'], note: 'Lễ Giáng sinh (25/12).' },
];

function formatSourceHost(source?: string): string {
  if (!source) return '';
  return source.replace(/^https?:\/\/([^/?#]+).*$/i, '$1');
}

function getHolidayMeaning(name: string): string | null {
  const normalized = name.toLowerCase();
  if (normalized.includes('làm việc')) return null;
  const matched = HOLIDAY_MEANINGS.find((item) => item.keywords.some((kw) => normalized.includes(kw)));
  return matched ? matched.note : null;
}

function buildHolidayDescription(
  h: { date: string; name: string; regions?: string[] },
  year: number,
  monthIndex: number,
  day: number,
  source?: string
): string {
  const dateObj = new Date(year, monthIndex, day);
  const dow = dateObj.getDay();
  const weekday = WEEKDAYS_VI[dow] || '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const isWeekend = dow === 0 || dow === 6;
  const isWorkday = h.name.toLowerCase().includes('làm việc');
  const regionLabel = h.regions?.length ? h.regions.join(', ') : holidayRegion().country;

  const lines = [
    `Thời điểm: ${weekday}, ${pad(day)}/${pad(monthIndex + 1)}/${year} (${isWeekend ? 'Cuối tuần' : 'Ngày trong tuần'})`,
    `Phân loại: ${isWorkday ? 'Ngày làm việc bù / điều chỉnh' : 'Ngày lễ / kỷ niệm'} (${regionLabel})`,
  ];

  const meaning = getHolidayMeaning(h.name);
  if (meaning) lines.push(`Ý nghĩa: ${meaning}`);

  const sourceHost = formatSourceHost(source);
  if (sourceHost) lines.push(`Nguồn lịch: ${sourceHost}`);

  return lines.join('\n');
}

export async function getVietnamHolidays(year = new Date().getFullYear(), lang?: string): Promise<CalendarEvent[]> {
  const result = await apiClient.get<HolidayResponse>('/user/holidays', { year, ...holidayRegion(), ...(lang ? { lang } : {}) });
  return result.holidays.map((h, index) => {
    const [eventYear, month, day] = h.date.split('-').map(Number);
    return {
      id: 910000000 + year * 1000 + index,
      type: 'event',
      title: h.name,
      time: 'Cả ngày',
      priority: 'medium',
      year: eventYear,
      month: month - 1,
      day,
      colorTag: '#C58AF9',
      categoryId: 'holiday',
      status: AvailabilityStatus.FREE,
      description: buildHolidayDescription(h, eventYear, month - 1, day, result.source),
    };
  });
}
