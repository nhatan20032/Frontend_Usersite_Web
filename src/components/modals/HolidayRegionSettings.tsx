import { useEffect, useState } from 'react';
import { MapPin, Loader2 } from 'lucide-react';
import { apiClient } from '../../api/apiClient';
import { holidayPreferenceKey, holidayRegion } from '../../utils/vietnamHolidays';
import { Select } from '../ui/Select';
import { Input } from '../ui/Input';

export function HolidayRegionSettings() {
  const [region, setRegion] = useState(holidayRegion);
  const [countries, setCountries] = useState<{ countryCode: string; name: string }[]>([]);
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient
      .get<typeof countries>('/user/holidays/countries')
      .then(setCountries)
      .catch((e) => setStatus(e.message));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await apiClient.get('/user/holidays', { year: new Date().getFullYear(), ...region });
      localStorage.setItem(holidayPreferenceKey, JSON.stringify(region));
      window.dispatchEvent(new Event('holiday-region-changed'));
      setStatus('Đã lưu tùy chọn trên trình duyệt này.');
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Không tải được lịch');
    } finally {
      setSaving(false);
    }
  };

  const countryOptions = countries.length
    ? countries.map((c) => ({ value: c.countryCode, label: c.name }))
    : [{ value: region.country, label: region.country }];

  return (
    <section className="rounded-xl border border-[var(--border-grid)] bg-[var(--surface-container-low)] p-4 space-y-3.5 text-xs">
      <div className="flex items-center justify-between border-b border-[var(--border-grid)] pb-2.5">
        <div className="flex items-center gap-2">
          <MapPin className="w-3.5 h-3.5 text-[var(--google-blue)] shrink-0" aria-hidden="true" />
          <h5 className="text-xs font-semibold text-[var(--text-primary)]">Ngày lễ theo khu vực</h5>
        </div>
        <span className="text-[11px] text-[var(--text-muted)]">Hiển thị trên lịch</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="space-y-1.5">
          <label className="block text-[var(--text-secondary)] font-medium">Quốc gia</label>
          <Select
            aria-label="Quốc gia ngày lễ"
            value={region.country}
            onChange={(val) => setRegion({ country: String(val), subdivision: '' })}
            options={countryOptions}
            className="w-full"
            buttonClassName="w-full justify-between"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="holiday-subdivision" className="block text-[var(--text-secondary)] font-medium">
            Mã khu vực (tùy chọn, ví dụ US-CA)
          </label>
          <Input
            id="holiday-subdivision"
            aria-label="Mã khu vực ngày lễ"
            placeholder="Ví dụ: US-CA"
            value={region.subdivision}
            maxLength={12}
            onChange={(e) => setRegion({ ...region, subdivision: e.target.value.toUpperCase() })}
          />
        </div>
      </div>

      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
        Nếu nguồn không hỗ trợ tỉnh/bang, chọn lịch quốc gia. Cập nhật trực tuyến định kỳ; ngày nghỉ cụ thể phụ thuộc công bố của nguồn.
      </p>

      <div className="pt-2.5 border-t border-[var(--border-grid)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-h-[16px]">
          {status && <p role="status" className="text-xs text-[var(--google-blue)]">{status}</p>}
        </div>
        <button
          type="button"
          disabled={saving}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-[var(--surface-container-high)] hover:bg-[var(--surface-container-highest)] border border-[var(--border-subtle)] disabled:opacity-60 disabled:cursor-not-allowed text-[var(--text-primary)] rounded-lg text-xs font-semibold cursor-pointer transition-colors shrink-0"
          onClick={save}
        >
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
          <span>{saving ? 'Đang lưu...' : 'Lưu khu vực ngày lễ'}</span>
        </button>
      </div>
    </section>
  );
}
