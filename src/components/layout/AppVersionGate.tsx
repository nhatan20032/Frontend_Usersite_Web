import React, { useEffect, useState } from 'react';
import { API_BASE_URL } from '../../config/apiConfig';

declare const __APP_VERSION__: string;

interface LatestVersionPayload {
  hasPublishedVersion: boolean;
  platform: string;
  latest: {
    version: string;
    buildNumber: number | null;
    changelog: string;
    forceUpdate: boolean;
    downloadUrl: string | null;
    releaseDate: string;
  } | null;
}

const RELOAD_ATTEMPT_KEY = 'rp_web_reload_attempted_version';

export function compareSemVer(a: string, b: string): number {
  const parse = (v: string) => {
    const parts = v.trim().split('.').map(Number);
    return parts.length === 3 && parts.every((n) => Number.isInteger(n) && n >= 0) ? parts : null;
  };
  const pa = parse(a);
  const pb = parse(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

export const AppVersionGate: React.FC = () => {
  const currentVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0';
  const [policy, setPolicy] = useState<LatestVersionPayload['latest']>(null);
  const [dismissed, setDismissed] = useState(false);
  const [reloadStillOld, setReloadStillOld] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/public/versions/latest?platform=WEBSITE`)
      .then((res) => (res.ok ? (res.json() as Promise<LatestVersionPayload>) : null))
      .then((data) => {
        if (!active || !data?.hasPublishedVersion || !data.latest) return;
        if (compareSemVer(data.latest.version, currentVersion) > 0) {
          const attempted = sessionStorage.getItem(RELOAD_ATTEMPT_KEY);
          if (attempted === data.latest.version) {
            setReloadStillOld(true);
            sessionStorage.removeItem(RELOAD_ATTEMPT_KEY);
          }
          setPolicy(data.latest);
        } else {
          sessionStorage.removeItem(RELOAD_ATTEMPT_KEY);
        }
      })
      .catch(() => {
        // Fail-open on network errors so startup is never blocked
      });

    return () => {
      active = false;
    };
  }, [currentVersion]);

  if (!policy || (!policy.forceUpdate && dismissed)) return null;

  const handleReload = () => {
    sessionStorage.setItem(RELOAD_ATTEMPT_KEY, policy.version);
    window.location.reload();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-zinc-100">
            {policy.forceUpdate ? 'Yêu cầu cập nhật phiên bản mới' : 'Đã có phiên bản mới'}
          </h2>
          <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-xs font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
            v{policy.version}
          </span>
        </div>

        <p className="mb-3 text-xs text-slate-500 dark:text-zinc-400">
          Phiên bản hiện tại: <span className="font-mono font-semibold">v{currentVersion}</span>
        </p>

        {policy.changelog && (
          <div className="mb-4 max-h-40 overflow-y-auto rounded-xl bg-slate-50 p-3 text-sm whitespace-pre-wrap text-slate-700 dark:bg-zinc-800/70 dark:text-zinc-200">
            {policy.changelog}
          </div>
        )}

        {reloadStillOld && (
          <p
            role="alert"
            className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
          >
            Đã tải lại trang nhưng ứng dụng vẫn đang chạy phiên bản cũ (v{currentVersion}). Bản mới (v{policy.version})
            có thể chưa được triển khai lên máy chủ hoặc đang bị cache trình duyệt.
          </p>
        )}

        <div className="flex justify-end gap-2">
          {!policy.forceUpdate && (
            <button
              type="button"
              onClick={() => setDismissed(true)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Để sau
            </button>
          )}
          <button
            type="button"
            onClick={handleReload}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Tải lại ứng dụng
          </button>
        </div>
      </div>
    </div>
  );
};
