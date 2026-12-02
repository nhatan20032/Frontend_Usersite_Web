import { useEffect, useState } from 'react';
import { Check, Copy, Gift } from 'lucide-react';
import { apiClient } from '../../api/apiClient';

interface ReferralData {
  code: string;
  invited: number;
  qualified: number;
  earnedDays: number;
  pendingDays: number;
  daysPerReferral: number;
  minimumInvites: number;
  enabled: boolean;
}

export function ReferralPanel() {
  const [data, setData] = useState<ReferralData | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient
      .get<ReferralData>('/user/referrals')
      .then(d => {
        if (active) setData(d);
      })
      .catch(() => {
        if (active) setError('Không tải được thông tin giới thiệu.');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopy = async () => {
    if (!data?.code) return;
    try {
      await navigator.clipboard.writeText(data.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Không thể sao chép mã giới thiệu.');
    }
  };

  if (error) {
    return (
      <p role="alert" className="p-3 rounded-xl border border-[var(--google-rose)]/30 bg-[var(--google-rose)]/10 text-xs text-[var(--google-rose)]">
        {error}
      </p>
    );
  }

  const stats = data
    ? [
        { label: 'Đã mời', value: `${data.invited}`, tone: 'text-[var(--text-primary)]' },
        { label: 'Đã thanh toán', value: `${data.qualified}`, tone: 'text-[var(--text-primary)]' },
        { label: 'Đã nhận', value: `${data.earnedDays} ngày`, tone: 'text-[var(--google-green)]' },
        {
          label: 'Chờ cấp',
          value: `${data.pendingDays} ngày`,
          tone: data.pendingDays > 0 ? 'text-[var(--google-amber)]' : 'text-[var(--text-secondary)]',
        },
      ]
    : [];

  return (
    <section className="bg-[#18191B] border border-[var(--border-grid)] rounded-xl p-4 space-y-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--google-blue)]/10 border border-[var(--google-blue)]/25 flex items-center justify-center shrink-0 text-[var(--google-blue)]">
            <Gift className="w-4 h-4" />
          </div>
          <div>
            <h5 className="text-sm font-semibold text-[var(--text-primary)]">Giới thiệu bạn bè</h5>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {data
                ? data.enabled
                  ? `Nhận ${data.daysPerReferral} ngày PRO sau thanh toán đầu tiên · Ngưỡng ${data.minimumInvites} lượt hợp lệ`
                  : 'Chương trình giới thiệu hiện đang tạm dừng.'
                : 'Đang tải thông tin giới thiệu...'}
            </p>
          </div>
        </div>
        {data && (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 border ${
              data.enabled
                ? 'bg-[var(--google-green)]/10 text-[var(--google-green)] border-[var(--google-green)]/30'
                : 'bg-[var(--surface-container-high)] text-[var(--text-muted)] border-[var(--border-subtle)]'
            }`}
          >
            {data.enabled ? 'Đang hoạt động' : 'Tạm dừng'}
          </span>
        )}
      </div>

      {!data ? (
        <div className="space-y-2.5 animate-pulse">
          <div className="h-9 rounded-lg bg-[var(--surface-container-high)]" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="h-12 rounded-lg bg-[var(--surface-container-high)]" />
            <div className="h-12 rounded-lg bg-[var(--surface-container-high)]" />
            <div className="h-12 rounded-lg bg-[var(--surface-container-high)]" />
            <div className="h-12 rounded-lg bg-[var(--surface-container-high)]" />
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-1.5">
            <label htmlFor="referral-code-input" className="block text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider">
              Mã giới thiệu
            </label>
            <div className="flex items-center gap-2">
              <input
                id="referral-code-input"
                type="text"
                readOnly
                aria-readonly="true"
                value={data.code}
                onFocus={e => e.target.select()}
                className="flex-1 min-w-0 h-9 px-3 rounded-lg bg-[var(--surface-container-high)] border border-[var(--border-subtle)] text-sm font-mono font-semibold tracking-widest text-[var(--text-primary)] select-all cursor-default focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)]"
              />
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Sao chép mã giới thiệu"
                className="h-9 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-container-high)] hover:bg-[var(--surface-container-highest)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)]"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--google-green)]" />
                    <span className="text-[var(--google-green)]">Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                    <span>Sao chép</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {stats.map(stat => (
              <div
                key={stat.label}
                className="rounded-lg bg-[var(--surface-container-low)] border border-[var(--border-grid)] px-3 py-2"
              >
                <div className="text-[11px] text-[var(--text-muted)]">{stat.label}</div>
                <div className={`text-sm font-semibold tabular-nums mt-0.5 ${stat.tone}`}>{stat.value}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
