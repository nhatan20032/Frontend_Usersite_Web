import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Flame,
  CheckCircle2,
  MapPin,
  Clock,
  TrendingUp,
  Palette,
  Smartphone,
} from 'lucide-react';

export const AuthCarousel: React.FC = () => {
  const [currentSlide, setCurrentSlide] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  useEffect(() => {
    if (isPaused) return;
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % 4);
    }, 4500);

    return () => clearInterval(interval);
  }, [isPaused]);

  return (
    <div
      className="hidden lg:flex lg:col-span-6 bg-[var(--surface-container-low)] border-l border-[var(--border-grid)] p-8 sm:p-10 flex-col justify-between relative overflow-hidden text-[var(--text-primary)]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Top Badge */}
      <div className="flex items-center justify-between z-10">
        <span className="text-xs font-medium text-[var(--text-primary)]">
          RoutinePulse Workspace
        </span>
        <span className="text-[11px] text-[var(--text-muted)]">Cloud Calendar</span>
      </div>

      {/* Slider Viewport */}
      <div className="relative overflow-hidden w-full h-[360px] my-auto z-10">
        <div
          className="flex w-[400%] h-full transition-transform duration-700 ease-out"
          style={{ transform: `translateX(-${currentSlide * 25}%)` }}
        >
          {/* SLIDE 1: Calendar & Habits */}
          <div className="w-1/4 flex-shrink-0 flex flex-col justify-center px-3 space-y-4">
            <div className="bg-[var(--surface-container)] border border-[var(--border-subtle)] rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <Calendar className="w-5 h-5 text-[var(--google-blue)]" strokeWidth={1.5} />
                <span className="text-[11px] text-[var(--text-muted)]">Lịch & Thói quen</span>
              </div>
              <h3 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] leading-snug">
                Lịch trình & Thói quen hằng ngày
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Quản lý sự kiện, công việc và điểm danh thói quen trong một ứng dụng.
              </p>
              <div className="pt-2 flex items-center gap-4 text-xs text-[var(--text-secondary)]">
                <div className="flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  <span>Chuỗi kỷ luật Streak</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  <span>Điểm danh 1-chạm</span>
                </div>
              </div>
            </div>
          </div>

          {/* SLIDE 2: AI Maps & Travel */}
          <div className="w-1/4 flex-shrink-0 flex flex-col justify-center px-3 space-y-4">
            <div className="bg-[var(--surface-container)] border border-[var(--border-subtle)] rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <MapPin className="w-5 h-5 text-[var(--google-blue)]" strokeWidth={1.5} />
                <span className="text-[11px] text-[var(--text-muted)]">Địa điểm</span>
              </div>
              <h3 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] leading-snug">
                Địa điểm & Lời nhắc sự kiện
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Lưu địa điểm cho sự kiện và đặt lời nhắc trước khi sự kiện bắt đầu.
              </p>
              <div className="pt-2 flex items-center gap-4 text-xs text-[var(--text-secondary)]">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  <span>Nhắc trước sự kiện</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  <span>Ghi địa điểm</span>
                </div>
              </div>
            </div>
          </div>

          {/* SLIDE 3: Analytics & KPIs */}
          <div className="w-1/4 flex-shrink-0 flex flex-col justify-center px-3 space-y-4">
            <div className="bg-[var(--surface-container)] border border-[var(--border-subtle)] rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <TrendingUp className="w-5 h-5 text-[var(--google-blue)]" strokeWidth={1.5} />
                <span className="text-[11px] text-[var(--text-muted)]">Thống kê</span>
              </div>
              <h3 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] leading-snug">
                Theo dõi công việc & thói quen
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Xem trạng thái công việc và chuỗi kỷ luật từ dữ liệu đã lưu trên máy chủ.
              </p>
              <div className="pt-2 flex items-center gap-4 text-xs text-[var(--text-secondary)]">
                <div className="flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  <span>Theo dõi hoàn thành</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  <span>Kỷ luật liên tục</span>
                </div>
              </div>
            </div>
          </div>

          {/* SLIDE 4: Sync & Platform */}
          <div className="w-1/4 flex-shrink-0 flex flex-col justify-center px-3 space-y-4">
            <div className="bg-[var(--surface-container)] border border-[var(--border-subtle)] rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <Palette className="w-5 h-5 text-[var(--google-blue)]" strokeWidth={1.5} />
                <span className="text-[11px] text-[var(--text-muted)]">Giao diện</span>
              </div>
              <h3 className="text-lg font-semibold tracking-tight text-[var(--text-primary)] leading-snug">
                Giao diện Chuẩn mực Google Dark Mode
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Đồng bộ hóa thói quen, việc cần làm và lịch sự kiện trên nền tảng tối ưu hóa công thái học.
              </p>
              <div className="pt-2 flex items-center gap-4 text-xs text-[var(--text-secondary)]">
                <div className="flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  <span>Đa thiết bị đồng bộ</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  <span>Hiệu năng cao</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Indicators */}
      <div className="flex items-center justify-between z-10 pt-4 border-t border-[var(--border-grid)]">
        <span className="text-xs text-[var(--text-secondary)]">Khám phá trải nghiệm cá nhân hóa</span>
        <div className="flex items-center gap-2">
          {[0, 1, 2, 3].map((idx) => (
            <button
              key={idx}
              onClick={() => setCurrentSlide(idx)}
              className={`h-1.5 rounded-full transition-[width,background-color] ${
                currentSlide === idx ? 'w-6 bg-[var(--text-primary)]' : 'w-1.5 bg-[var(--text-muted)]/40 hover:bg-[var(--text-secondary)]'
              }`}
              title={`Slide ${idx + 1}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
