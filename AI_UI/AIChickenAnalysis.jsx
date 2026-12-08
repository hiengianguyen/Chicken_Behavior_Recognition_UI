import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Bird, Eye, Maximize, RotateCcw, ScanEye, X,
  UserMinus, Video, ZoomIn, ZoomOut
} from 'lucide-react';
import { requestLandscapeForCamera, unlockCameraOrientation } from '../src/cameraOrientation.js';
import { getChickenStats } from '../src/chickenStats.js';

function formatLogTime(log) {
  if (log.time) return log.time;
  if (log.timestamp) return new Date(log.timestamp).toLocaleString('vi-VN');
  return '--';
}

export default function AIChickenAnalysis({ videoStreamUrl, flockData, inferenceStatus, logs = [] }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [needsManualLandscape, setNeedsManualLandscape] = useState(false);
  const stats = useMemo(() => getChickenStats(flockData), [flockData]);
  const aiLogs = useMemo(() => logs.filter((log) => log.sourceType === 'ai'), [logs]);
  const countLabel = (value) => value === null ? '--' : value.toLocaleString('vi-VN');

  useEffect(() => {
    if (!isExpanded) return undefined;

    const previousOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, [isExpanded]);

  const closeExpanded = () => {
    setIsExpanded(false);
    setZoom(1);
    setNeedsManualLandscape(false);
    unlockCameraOrientation();
  };

  const openExpanded = async () => {
    setIsExpanded(true);
    setNeedsManualLandscape(await requestLandscapeForCamera());
  };

  return (
    <main className="page-gutters min-h-screen bg-[#0f172a] text-slate-100">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <header className="border-b border-slate-700/60 pb-5">
          <p className="mb-1 text-xs font-semibold uppercase text-emerald-400">Thị giác máy tính</p>
          <h1 className="text-2xl font-bold text-white">Phân tích đàn gà</h1>
          <p className="mt-1 text-sm text-slate-400">Theo dõi số lượng và hành vi đàn gà từ camera AI</p>
        </header>

        <section aria-label="Thống kê đàn gà" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard label="Tổng số gà" value={countLabel(stats.total)} detail="Đang được AI theo dõi" icon={Bird} tone="emerald" />
          <StatCard label="Bình thường" value={countLabel(stats.normal)} detail="Hành vi ổn định" icon={Eye} tone="cyan" />
          <StatCard label="Đứng im" value={countLabel(stats.standing)} detail="Phân loại bởi mô hình hành vi" icon={AlertTriangle} tone="amber" />
          <StatCard label="Tách đàn" value={countLabel(stats.separated)} detail="Theo nhãn hành vi từ AI" icon={UserMinus} tone="blue" />
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-700/60 bg-[#1e293b] p-4 shadow-lg sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Video className="h-5 w-5 text-emerald-400" />
              <div>
                <h2 className="font-bold text-white">Camera AI trực tiếp</h2>
                <p className="mt-0.5 text-xs text-slate-400">Luồng hình ảnh đã qua xử lý nhận diện</p>
              </div>
            </div>
            <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${inferenceStatus?.running ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-slate-600 bg-slate-800 text-slate-400'}`}>
              <span className={`h-2 w-2 rounded-full ${inferenceStatus?.running ? 'animate-pulse bg-emerald-400' : 'bg-slate-500'}`} />
              {inferenceStatus?.running ? 'AI đang nhận diện' : 'AI đang dừng'}
            </span>
          </div>

          <div className="relative aspect-video overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
            <img src={videoStreamUrl} alt="Luồng camera chuồng gà được AI phân tích" className="absolute inset-0 h-full w-full object-cover" />
            {(!inferenceStatus?.has_frame || !inferenceStatus?.running) && (
              <div className="absolute inset-x-3 top-3 z-10 rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs text-slate-200" role={inferenceStatus?.last_error ? 'alert' : 'status'}>
                {inferenceStatus?.last_error || (inferenceStatus?.has_frame ? 'Luồng camera đã dừng.' : 'Đang khởi tạo camera và mô hình AI...')}
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-slate-950/20" />
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-lg border border-slate-700/70 bg-slate-950/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-300">
              <span className="h-2 w-2 rounded-full bg-rose-400" /> Camera 01
            </span>
            <button
              type="button"
              onClick={openExpanded}
              title="Mở rộng camera"
              aria-label="Mở rộng camera"
              className="absolute bottom-3 right-3 rounded-lg border border-slate-600 bg-slate-900/90 p-2 text-slate-200 transition hover:bg-slate-800 hover:text-emerald-300"
            >
              <Maximize className="h-4 w-4" />
            </button>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-700/60 bg-[#172033] shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/60 px-5 py-4">
            <div>
              <h2 className="font-bold text-white">Nhật ký phân tích AI</h2>
              <p className="mt-1 text-xs text-slate-400">Chỉ hiển thị sự kiện có nguồn AI</p>
            </div>
            <span className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-300">{aiLogs.length} sự kiện</span>
          </div>
          {aiLogs.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-slate-950/50 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Thời gian</th>
                    <th className="px-5 py-3 font-semibold">Phát hiện</th>
                    <th className="px-5 py-3 font-semibold">Đối tượng / vị trí</th>
                    <th className="px-5 py-3 font-semibold">Mức độ</th>
                    <th className="px-5 py-3 font-semibold">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {aiLogs.map((log) => {
                    const Icon = log.icon || ScanEye;
                    return (
                      <tr key={log.id} className="transition hover:bg-slate-800/30">
                        <td className="whitespace-nowrap px-5 py-4 font-mono text-xs text-slate-400">{formatLogTime(log)}</td>
                        <td className="px-5 py-4 font-medium text-slate-100">
                          <span className="flex items-center gap-2"><Icon className={`h-4 w-4 shrink-0 ${log.iconColor || 'text-cyan-300'}`} />{log.type || log.title || 'Phân tích hành vi'}</span>
                        </td>
                        <td className="px-5 py-4 text-slate-300">{log.location || log.subject || log.chicken_id || '--'}</td>
                        <td className="px-5 py-4"><span className={`rounded-full px-2 py-1 text-[11px] font-medium ${log.severityBg || 'bg-cyan-500/10 text-cyan-300'}`}>{log.severity || 'Thông tin'}</span></td>
                        <td className="px-5 py-4 text-xs text-slate-400">{log.status || 'Đã ghi nhận'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-6 py-12 text-center">
              <ScanEye className="mx-auto h-8 w-8 text-slate-600" />
              <p className="mt-3 text-sm font-medium text-slate-300">Chưa có nhật ký phân tích AI</p>
              <p className="mt-1 text-xs text-slate-500">Sự kiện cảm biến sẽ không hiển thị trong danh sách này.</p>
            </div>
          )}
        </section>
      </div>

      {isExpanded && (
        <div className="fixed inset-0 z-[70] flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-black p-0 backdrop-blur-sm sm:p-2">
          <section role="dialog" aria-modal="true" aria-label="Camera AI mở rộng" className="relative flex h-full w-full flex-col overflow-hidden bg-black shadow-2xl lg:rounded-2xl lg:border lg:border-slate-700 lg:bg-[#172033]">
            <header className="hidden flex-wrap items-center justify-between gap-3 border-b border-slate-700/60 px-4 py-3 sm:px-5 lg:flex">
              <div className="flex items-center gap-2 text-sm font-semibold text-white"><Video className="h-4 w-4 text-emerald-400" /> Camera AI trực tiếp</div>
              <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 p-1">
                <button type="button" title="Thu nhỏ" aria-label="Thu nhỏ" disabled={zoom <= 1} onClick={() => setZoom((value) => Math.max(1, Number((value - 0.25).toFixed(2))))} className="rounded p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40"><ZoomOut className="h-4 w-4" /></button>
                <span className="min-w-12 text-center text-xs font-mono text-emerald-300">{Math.round(zoom * 100)}%</span>
                <button type="button" title="Phóng to" aria-label="Phóng to" disabled={zoom >= 3} onClick={() => setZoom((value) => Math.min(3, Number((value + 0.25).toFixed(2))))} className="rounded p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40"><ZoomIn className="h-4 w-4" /></button>
                <button type="button" title="Đặt lại" aria-label="Đặt lại thu phóng" onClick={() => setZoom(1)} className="rounded border-l border-slate-700 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"><RotateCcw className="h-4 w-4" /></button>
              </div>
              <button type="button" onClick={closeExpanded} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800">Đóng</button>
            </header>
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-black p-0 lg:bg-slate-950 lg:p-2">
              <div className="relative h-full w-full shrink-0 overflow-hidden lg:rounded-xl lg:border lg:border-slate-700" style={{ transform: `scale(${zoom})` }}>
                <img src={videoStreamUrl} alt="Luồng camera chuồng gà được AI phân tích" className="absolute inset-0 h-full w-full object-contain transition-transform duration-200 lg:object-cover" />
                {(!inferenceStatus?.has_frame || !inferenceStatus?.running) && (
                  <div className="absolute left-3 right-16 top-3 rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs text-slate-200 lg:right-3" role={inferenceStatus?.last_error ? 'alert' : 'status'}>
                    {inferenceStatus?.last_error || (inferenceStatus?.has_frame ? 'Luồng camera đã dừng.' : 'Đang khởi tạo camera và mô hình AI...')}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={closeExpanded}
              aria-label="Đóng camera toàn màn hình"
              className="absolute right-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-slate-950/70 text-white shadow-lg backdrop-blur lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
            {needsManualLandscape && (
              <p className="absolute inset-x-0 bottom-5 z-20 flex justify-center px-4 landscape:hidden">
                <span className="rounded-full border border-white/20 bg-slate-950/75 px-4 py-2 text-center text-xs font-medium text-white shadow-lg backdrop-blur">
                  Xoay điện thoại ngang để xem toàn màn hình
                </span>
              </p>
            )}
            <footer className="hidden items-center justify-between gap-3 border-t border-slate-700/60 px-4 py-3 text-xs text-slate-400 sm:px-5 lg:flex">
              <span>{inferenceStatus?.running ? 'AI đang nhận diện' : 'AI đang dừng'}</span>
              <span>{countLabel(stats.total)} cá thể được theo dõi</span>
            </footer>
          </section>
        </div>
      )}
    </main>
  );
}

function StatCard({ label, value, detail, icon: Icon, tone }) {
  const tones = {
    emerald: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300',
    cyan: 'border-cyan-500/20 bg-cyan-500/10 text-cyan-300',
    amber: 'border-amber-500/20 bg-amber-500/10 text-amber-300',
    blue: 'border-blue-500/20 bg-blue-500/10 text-blue-300'
  };
  return (
    <article className="flex min-h-28 items-start justify-between gap-2 rounded-2xl border border-slate-700/60 bg-[#1e293b] p-3 shadow-lg sm:min-h-32 sm:gap-3 sm:p-5">
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-slate-400 sm:text-xs">{label}</p>
        <p className="mt-2 text-xl font-bold text-white sm:text-2xl">{value}</p>
        <p className="mt-1 text-[10px] text-slate-500 sm:text-[11px]">{detail}</p>
      </div>
      <div className={`shrink-0 rounded-xl border p-2 ${tones[tone]} sm:p-2.5`}><Icon className="h-4 w-4 sm:h-5 sm:w-5" /></div>
    </article>
  );
}