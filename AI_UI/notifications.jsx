
    import { useState, useEffect, useMemo, useCallback } from 'react';
    import ToastContainer from './ToastContainer.jsx';
    import {
      API_ROOT,
      fetchCollection,
      fetchVapidPublicKey,
      removePushSubscription,
      removeRecord,
      savePushSubscription,
      saveRecord
    } from '../src/api.js';
    import { requestLandscapeForCamera, unlockCameraOrientation } from '../src/cameraOrientation.js';

    function resolveNotificationImage(imageUrl) {
      if (!imageUrl) return null;
      if (/^https?:\/\//i.test(imageUrl)) return imageUrl;
      if (imageUrl.startsWith('/api/')) {
        return `${API_ROOT}${imageUrl.slice(4)}`;
      }
      return imageUrl;
    }

    function getNotificationTimestamp(item) {
      if (typeof item.createdAt === 'number') {
        return item.createdAt * 1000;
      }
      if (typeof item.createdAt === 'string') {
        const createdAt = Date.parse(item.createdAt);
        if (!Number.isNaN(createdAt)) return createdAt;
      }

      const timestamp = item.timestamp;
      if (typeof timestamp === 'string') {
        const match = timestamp.match(
          /^(\d{1,2}):(\d{2})\s+-\s+(\d{1,2})\/(\d{1,2})\/(\d{4})$/
        );
        if (match) {
          const [, hour, minute, day, month, year] = match;
          return new Date(
            Number(year),
            Number(month) - 1,
            Number(day),
            Number(hour),
            Number(minute)
          ).getTime();
        }
      }
      return 0;
    }

    function base64UrlToUint8Array(value) {
      const padding = '='.repeat((4 - (value.length % 4)) % 4);
      const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
      const raw = window.atob(base64);
      return Uint8Array.from([...raw].map((character) => character.charCodeAt(0)));
    }

    function PushNotificationSetup() {
      const [permission, setPermission] = useState(
        'Notification' in window ? Notification.permission : 'unsupported'
      );
      const [subscribed, setSubscribed] = useState(false);
      const [loading, setLoading] = useState(true);
      const [message, setMessage] = useState('');

      useEffect(() => {
        let active = true;
        const loadSubscription = async () => {
          if (
            !('serviceWorker' in navigator)
            || !('PushManager' in window)
            || !('Notification' in window)
          ) {
            if (active) {
              setPermission('unsupported');
              setLoading(false);
            }
            return;
          }

          try {
            const registration = await navigator.serviceWorker.ready;
            const subscription = await registration.pushManager.getSubscription();
            if (active) setSubscribed(Boolean(subscription));
          } catch (error) {
            if (active) setMessage(`Không kiểm tra được trạng thái thông báo: ${error.message}`);
          } finally {
            if (active) setLoading(false);
          }
        };
        loadSubscription();
        return () => {
          active = false;
        };
      }, []);

      const enablePush = async () => {
        setLoading(true);
        setMessage('');
        try {
          const nextPermission = await Notification.requestPermission();
          setPermission(nextPermission);
          if (nextPermission !== 'granted') {
            setMessage('Bạn cần cấp quyền thông báo trong trình duyệt.');
            return;
          }

          const registration = await navigator.serviceWorker.ready;
          let subscription = await registration.pushManager.getSubscription();
          if (!subscription) {
            const { publicKey } = await fetchVapidPublicKey();
            subscription = await registration.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: base64UrlToUint8Array(publicKey),
            });
          }
          await savePushSubscription(subscription.toJSON());
          setSubscribed(true);
          setMessage('Đã bật thông báo đẩy cho PWA.');
        } catch (error) {
          setMessage(`Không bật được thông báo đẩy: ${error.message}`);
        } finally {
          setLoading(false);
        }
      };

      const disablePush = async () => {
        setLoading(true);
        setMessage('');
        try {
          const registration = await navigator.serviceWorker.ready;
          const subscription = await registration.pushManager.getSubscription();
          if (subscription) {
            await removePushSubscription(subscription.endpoint);
            await subscription.unsubscribe();
          }
          setSubscribed(false);
          setMessage('Đã tắt thông báo đẩy.');
        } catch (error) {
          setMessage(`Không tắt được thông báo đẩy: ${error.message}`);
        } finally {
          setLoading(false);
        }
      };

      if (permission === 'unsupported') {
        return null;
      }

      return (
        <section className="flex flex-col gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-emerald-200">
              <i className="fa-solid fa-bell mr-2"></i>Thông báo đẩy PWA
            </h3>
            <p className="mt-1 text-xs text-slate-300">
              Nhận thông báo ngay cả khi app không còn mở.
            </p>
            {message && <p role="status" className="mt-2 text-xs text-slate-300">{message}</p>}
          </div>
          <button
            type="button"
            onClick={subscribed ? disablePush : enablePush}
            disabled={loading || (!subscribed && permission === 'denied')}
            className="min-h-11 shrink-0 rounded-lg bg-emerald-500 px-4 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading
              ? 'Đang xử lý...'
              : subscribed
                ? 'Tắt thông báo đẩy'
                : permission === 'denied'
                  ? 'Cần cấp quyền trong trình duyệt'
                  : 'Bật thông báo đẩy'}
          </button>
        </section>
      );
    }

    export default function NotificationCenter() {
      const [notifications, setNotifications] = useState([]);
      const [currentTab, setCurrentTab] = useState('all');
      const [searchQuery, setSearchQuery] = useState('');
      const [timeFilter, setTimeFilter] = useState('all');
      
      const [selectedAiItem, setSelectedAiItem] = useState(null);
      const [showClearConfirmModal, setShowClearConfirmModal] = useState(false);
      const [toasts, setToasts] = useState([]);
      const [storageMessage, setStorageMessage] = useState('');

      useEffect(() => {
        let active = true;
        let loadErrorReported = false;
        const loadNotifications = async () => {
          try {
            const items = await fetchCollection('notifications');
            if (active) {
              loadErrorReported = false;
              setNotifications(items);
            }
          } catch (error) {
            if (active && !loadErrorReported) {
              console.error('Could not load notifications from API', error);
              loadErrorReported = true;
            }
          }
        };

        loadNotifications();
        const timer = window.setInterval(loadNotifications, 5000);
        return () => {
          active = false;
          window.clearInterval(timer);
        };
      }, []);

      const addToast = useCallback((alertObj) => {
        const toastId = Date.now();
        const newToast = { ...alertObj, toastId };
        setToasts(prev => [...prev, newToast]);

        setTimeout(() => {
          setToasts(prev => prev.filter(t => t.toastId !== toastId));
        }, 4500);
      }, []);

      const dismissToast = (toastId) => {
        setToasts((currentToasts) => currentToasts.filter((toast) => toast.toastId !== toastId));
      };

      const toggleRead = (id) => {
        const updated = notifications.find((item) => item.id === id);
        if (!updated) return;
        const next = { ...updated, read: !updated.read };
        setNotifications((current) => current.map((item) => item.id === id ? next : item));
        saveRecord('notifications', id, next).catch(() => setStorageMessage('Không lưu được trạng thái đã đọc.'));
      };

      const deleteNotification = (id) => {
        setNotifications(prev => prev.filter(item => item.id !== id));
        removeRecord('notifications', id).catch(() => setStorageMessage('Không xóa được thông báo trong Firestore.'));
      };

      const clearAllNotifications = async () => {
        try {
          await Promise.all(notifications.map((item) => removeRecord('notifications', item.id)));
          setNotifications([]);
          setStorageMessage('Đã xóa toàn bộ thông báo khỏi Firestore.');
        } catch {
          setStorageMessage('Không thể xóa toàn bộ thông báo khỏi Firestore.');
        }
        setShowClearConfirmModal(false);
      };

      const openAiModal = (item) => {
        setSelectedAiItem(item);
        if (!item.read) {
          toggleRead(item.id);
        }
      };

      const filteredNotifications = useMemo(() => {
        const now = new Date();
        const startOfToday = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate()
        ).getTime();
        const dayMilliseconds = 24 * 60 * 60 * 1000;
        const timeFilterStartsAt = {
          today: startOfToday,
          '7days': startOfToday - 6 * dayMilliseconds,
          '30days': startOfToday - 29 * dayMilliseconds,
        };

        return notifications.filter(item => {
          if (currentTab !== 'all' && item.category !== currentTab) return false;
          if (timeFilter !== 'all') {
            const timestamp = getNotificationTimestamp(item);
            if (timestamp < timeFilterStartsAt[timeFilter]) return false;
          }
          if (searchQuery.trim() !== '') {
            const query = searchQuery.toLowerCase().trim();
            const matchTitle = item.title.toLowerCase().includes(query);
            const matchSub = item.subtitle ? item.subtitle.toLowerCase().includes(query) : false;
            const matchDesc = item.description ? item.description.toLowerCase().includes(query) : false;
            if (!matchTitle && !matchSub && !matchDesc) return false;
          }
          return true;
        }).sort((left, right) =>
          getNotificationTimestamp(right) - getNotificationTimestamp(left)
        );
      }, [notifications, currentTab, searchQuery, timeFilter]);

      const stats = useMemo(() => {
        return {
          total: notifications.length,
          unread: notifications.filter(n => !n.read).length,
          critical: notifications.filter(n => n.severity === 'critical').length,
          sysCount: notifications.filter(n => n.category === 'system').length,
          envCount: notifications.filter(n => n.category === 'environment').length,
          aiCount: notifications.filter(n => n.category === 'ai').length,
        };
      }, [notifications]);

      return (
        <div className="min-h-screen overflow-x-hidden bg-[#0f172a] font-sans text-slate-100 selection:bg-emerald-500 selection:text-slate-950">

          <ToastContainer toasts={toasts} onDismiss={dismissToast} />

          {/* Nội dung chính */}
          <main className="page-gutters mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6">

            {/* Tiêu đề và thẻ thống kê */}
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
                  <i className="fa-solid fa-bell text-emerald-400"></i>
                  Trung Tâm Thông Báo
                </h2>
                <p className="text-sm text-slate-400 mt-1">
                  Theo dõi nhật ký vận hành thiết bị, cảnh báo chỉ số môi trường và phát hiện hành vi AI.
                </p>
              </div>
            </div>

            {storageMessage && <p role="status" className="max-w-full break-words text-xs text-slate-400">{storageMessage}</p>}

            <PushNotificationSetup />

            {/* Bộ lọc và tab */}
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-700/60 bg-[#1e293b] p-4 shadow-lg">
              
              {/* Tab danh mục */}
              <div className="flex flex-col items-stretch justify-between gap-3 border-b border-slate-800 pb-3 sm:flex-row sm:items-center">
                <div role="group" aria-label="Các loại thông báo" className="grid w-full grid-cols-2 gap-2 rounded-xl border border-slate-700/60 bg-slate-950/70 p-1.5 sm:flex sm:flex-1 sm:flex-wrap">
                  <button
                    type="button"
                    onClick={() => setCurrentTab('all')}
                    aria-pressed={currentTab === 'all'}
                    className={`flex min-h-11 w-full min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2.5 text-xs transition sm:w-auto sm:gap-2 sm:px-4 sm:text-sm ${
                      currentTab === 'all'
                        ? 'bg-emerald-500 text-slate-950 font-semibold shadow-md'
                        : 'text-slate-400 hover:text-white font-medium'
                    }`}
                  >
                    <i className="fa-solid fa-list-ul"></i>
                    <span className="truncate">Tất cả</span>
                    <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${currentTab === 'all' ? 'bg-slate-950/30' : 'bg-slate-800 text-slate-300'}`}>
                      {stats.total}
                    </span>
                  </button>
                  
                  <button
                    type="button"
                    onClick={() => setCurrentTab('system')}
                    aria-pressed={currentTab === 'system'}
                    className={`flex min-h-11 w-full min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2.5 text-xs transition sm:w-auto sm:gap-2 sm:px-4 sm:text-sm ${
                      currentTab === 'system'
                        ? 'bg-emerald-500 text-slate-950 font-semibold shadow-md'
                        : 'text-slate-400 hover:text-white font-medium'
                    }`}
                  >
                    <i className="fa-solid fa-sliders"></i>
                    <span className="truncate">Hệ thống</span>
                    <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${currentTab === 'system' ? 'bg-slate-950/30' : 'bg-slate-800 text-slate-300'}`}>
                      {stats.sysCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCurrentTab('environment')}
                    aria-pressed={currentTab === 'environment'}
                    className={`flex min-h-11 w-full min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2.5 text-xs transition sm:w-auto sm:gap-2 sm:px-4 sm:text-sm ${
                      currentTab === 'environment'
                        ? 'bg-emerald-500 text-slate-950 font-semibold shadow-md'
                        : 'text-slate-400 hover:text-white font-medium'
                    }`}
                  >
                    <i className="fa-solid fa-leaf"></i>
                    <span className="truncate">Môi trường</span>
                    <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${currentTab === 'environment' ? 'bg-slate-950/30' : 'bg-slate-800 text-slate-300'}`}>
                      {stats.envCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCurrentTab('ai')}
                    aria-pressed={currentTab === 'ai'}
                    className={`flex min-h-11 w-full min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2.5 text-xs transition sm:w-auto sm:gap-2 sm:px-4 sm:text-sm ${
                      currentTab === 'ai'
                        ? 'bg-emerald-500 text-slate-950 font-semibold shadow-md'
                        : 'text-slate-400 hover:text-white font-medium'
                    }`}
                  >
                    <i className="fa-solid fa-brain"></i>
                    <span className="truncate">AI hành vi</span>
                    <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${currentTab === 'ai' ? 'bg-slate-950/30' : 'bg-slate-800 text-slate-300'}`}>
                      {stats.aiCount}
                    </span>
                  </button>
                </div>

                {/* Thao tác hàng loạt */}
                <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
                  <button
                    onClick={() => setShowClearConfirmModal(true)}
                    className="flex min-h-11 items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 text-xs font-semibold text-red-300 transition hover:bg-red-500/20 sm:text-sm"
                  >
                    <i className="fa-solid fa-trash-can"></i>
                    Xóa tất cả
                  </button>
                </div>
              </div>

              {/* Tìm kiếm */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                  <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm"></i>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm kiếm thông báo, thiết bị..."
                    className="w-full rounded-xl border border-slate-700/60 bg-slate-950/70 py-2 pl-9 pr-4 text-xs text-slate-200 transition focus:border-emerald-500/60 focus:outline-none sm:text-sm"
                  />
                </div>

                <label className="flex w-full items-center gap-2 sm:w-auto">
                  <span className="shrink-0 text-xs text-slate-400">Thời gian:</span>
                  <select
                    value={timeFilter}
                    onChange={(event) => setTimeFilter(event.target.value)}
                    className="min-h-11 w-full rounded-xl border border-slate-700/60 bg-slate-950/70 px-3 text-xs text-slate-200 transition focus:border-emerald-500/60 focus:outline-none sm:w-40 sm:text-sm"
                    aria-label="Lọc thông báo theo thời gian"
                  >
                    <option value="all">Tất cả</option>
                    <option value="today">Hôm nay</option>
                    <option value="7days">7 ngày qua</option>
                    <option value="30days">30 ngày qua</option>
                  </select>
                </label>
              </div>
            </div>

            {/* Danh sách thông báo */}
            {filteredNotifications.length > 0 ? (
              <div className="flex min-h-[350px] flex-col gap-3">
                {filteredNotifications.map(item => (
                  <NotificationCard
                    key={item.id}
                    item={item}
                    onDelete={deleteNotification}
                    onOpenAi={openAiModal}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700/70 bg-[#1e293b]/60 px-4 py-16 text-center">
                <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center text-slate-600 text-2xl mb-4">
                  <i className="fa-solid fa-bell-slash"></i>
                </div>
                <h3 className="text-base font-semibold text-slate-300">Không tìm thấy thông báo</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">Không có nội dung nào phù hợp với danh mục hoặc từ khóa lọc hiện tại.</p>
              </div>
            )}

          </main>

          {/* Hộp thoại chi tiết AI */}
          {selectedAiItem && (
            <AiSnapshotModal
              item={selectedAiItem}
              onClose={() => setSelectedAiItem(null)}
              onConfirm={(msg) => {
                setSelectedAiItem(null);
                addToast({
                  title: 'Đã xác nhận phản hồi',
                  description: msg,
                  severity: 'info'
                });
              }}
            />
          )}

          {/* Hộp thoại xác nhận xóa */}
          {showClearConfirmModal && (
            <ConfirmDialog
              title="Xác nhận xóa tất cả"
              message="Bạn có chắc chắn muốn xóa toàn bộ thông báo trong danh sách không?"
              onConfirm={clearAllNotifications}
              onCancel={() => setShowClearConfirmModal(false)}
            />
          )}

          <footer className="mt-auto border-t border-slate-800/80 bg-[#0f172a] py-4 text-center text-xs text-slate-600">
            <p>© 2026 Giám Sát Trang Trại Thông Minh</p>
          </footer>
        </div>
      );
    }

    function NotificationCard({ item, onDelete, onOpenAi }) {
      const categoryPresentation = {
        system: {
          label: 'System',
          icon: 'fa-solid fa-sliders',
          color: 'text-blue-400',
          hoverBorder: 'hover:border-blue-500/50',
          titleHover: 'group-hover:text-blue-300',
          badge: 'border-blue-500/20 bg-blue-500/10 text-blue-400',
          iconBackground: 'border-blue-500/20 bg-blue-500/10'
        },
        environment: {
          label: 'Environment',
          icon: 'fa-solid fa-leaf',
          color: 'text-emerald-400',
          hoverBorder: 'hover:border-emerald-500/50',
          titleHover: 'group-hover:text-emerald-300',
          badge: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400',
          iconBackground: 'border-emerald-500/20 bg-emerald-500/10'
        },
        ai: {
          label: 'AI Vision',
          icon: 'fa-solid fa-brain',
          color: 'text-purple-400',
          hoverBorder: 'hover:border-purple-500/50',
          titleHover: 'group-hover:text-purple-300',
          badge: 'border-purple-500/20 bg-purple-500/10 text-purple-400',
          iconBackground: 'border-purple-500/20 bg-purple-500/10'
        }
      }[item.category] || {
        label: 'Thông báo',
        icon: 'fa-solid fa-bell',
        color: 'text-emerald-400',
        hoverBorder: 'hover:border-emerald-500/50',
        titleHover: 'group-hover:text-emerald-300',
        badge: 'border-slate-700/70 bg-slate-900/70 text-slate-300',
        iconBackground: 'border-emerald-500/20 bg-emerald-500/10'
      };

      return (
        <div className={`group relative rounded-2xl border border-slate-700/60 bg-[#1e293b] p-4 transition-colors duration-200 sm:p-5 ${categoryPresentation.hoverBorder}`}>
          <div className="flex flex-col md:flex-row items-start justify-between gap-4">
            
            <div className="flex items-start gap-3.5 flex-1">
              <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-slate-950 text-lg shadow-inner ${categoryPresentation.iconBackground}`}>
                <i className={`${categoryPresentation.icon} ${categoryPresentation.color}`}></i>
              </div>

              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${categoryPresentation.badge}`}>
                    <i className={`${categoryPresentation.icon} mr-1`}></i>{categoryPresentation.label}
                  </span>

                  <span className="text-xs text-slate-500 ml-auto md:ml-0"><i className="fa-regular fa-clock mr-1"></i>{item.timestamp}</span>
                </div>

                <h4 className={`text-sm font-semibold text-white transition sm:text-base ${categoryPresentation.titleHover}`}>
                  {item.title}
                </h4>

                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{item.description}</p>

                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-400">
                  {item.device && (
                    <span className="rounded-lg border border-slate-700/60 bg-slate-950/70 px-2.5 py-1">
                      <i className="fa-solid fa-microchip mr-1.5 text-emerald-400"></i>Thiết bị: <b className="text-slate-200">{item.device}</b>
                    </span>
                  )}
                  {item.actionState && (
                    <span className="rounded-lg border border-slate-700/60 bg-slate-950/70 px-2.5 py-1">
                      <i className="fa-solid fa-power-off mr-1.5 text-emerald-400"></i>Trạng thái: <b className="text-slate-200">{item.actionState}</b>
                    </span>
                  )}
                  {item.sensorValue && (
                    <span className="rounded-lg border border-slate-700/60 bg-slate-950/70 px-2.5 py-1">
                      <i className="fa-solid fa-gauge-high mr-1.5 text-emerald-400"></i>Giá trị: <b className="text-slate-100">{item.sensorValue}</b>
                    </span>
                  )}
                  {item.camera && (
                    <span className="rounded-lg border border-slate-700/60 bg-slate-950/70 px-2.5 py-1">
                      <i className="fa-solid fa-video mr-1.5 text-emerald-400"></i>Camera: <b className="text-slate-200">{item.camera}</b>
                    </span>
                  )}
                  {item.confidence && (
                    <span className="rounded-lg border border-slate-700/60 bg-slate-950/70 px-2.5 py-1">
                      <i className="fa-solid fa-bullseye mr-1.5 text-emerald-400"></i>Độ chính xác: <b className="text-emerald-400">{item.confidence}</b>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center md:flex-col justify-end gap-2 w-full md:w-auto pt-2 md:pt-0 border-t md:border-t-0 border-slate-800">
              {item.category === 'ai' && (
                <button
                  onClick={() => onOpenAi(item)}
                  className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white shadow-md shadow-emerald-900/20 transition hover:bg-emerald-500 md:flex-none"
                >
                  <i className="fa-solid fa-eye"></i> Xem ảnh AI
                </button>
              )}

              <button
                onClick={() => onDelete(item.id)}
                aria-label={`Xóa thông báo: ${item.title}`}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 text-xs font-semibold text-red-300 transition hover:bg-red-500/20 hover:text-white md:flex-none"
              >
                <i className="fa-solid fa-trash-can"></i>
                Xóa thông báo
              </button>
            </div>

          </div>
        </div>
      );
    }

    function AiSnapshotModal({ item, onClose, onConfirm }) {
      const [isExpanded, setIsExpanded] = useState(false);
      const [zoom, setZoom] = useState(1);
      const [needsManualLandscape, setNeedsManualLandscape] = useState(false);
      const imageUrl = resolveNotificationImage(item.imageUrl);

      useEffect(() => {
        const handleKeyDown = (event) => {
          if (event.key === 'Escape') {
            if (isExpanded) {
              setIsExpanded(false);
              setZoom(1);
              setNeedsManualLandscape(false);
              unlockCameraOrientation();
            } else {
              onClose();
            }
          }
        };

        document.addEventListener('keydown', handleKeyDown);
        const previousRootOverflow = document.documentElement.style.overflow;
        document.body.style.overflow = 'hidden';
        document.documentElement.style.overflow = 'hidden';
        return () => {
          document.removeEventListener('keydown', handleKeyDown);
          document.body.style.overflow = '';
          document.documentElement.style.overflow = previousRootOverflow;
        };
      }, [isExpanded, onClose]);

      const handleClose = () => {
        setIsExpanded(false);
        setZoom(1);
        setNeedsManualLandscape(false);
        unlockCameraOrientation();
        onClose();
      };

      const openExpanded = async () => {
        setIsExpanded(true);
        setNeedsManualLandscape(await requestLandscapeForCamera());
      };

      const closeExpanded = () => {
        setIsExpanded(false);
        setZoom(1);
        setNeedsManualLandscape(false);
        unlockCameraOrientation();
      };

      if (isExpanded) {
        return (
          <div className="fixed inset-0 z-[70] flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-black">
            <section
              role="dialog"
              aria-modal="true"
              aria-label="Ảnh AI toàn màn hình"
              className="relative flex h-full w-full flex-col overflow-hidden bg-black shadow-2xl lg:rounded-2xl lg:border lg:border-slate-700 lg:bg-[#172033]"
            >
              <header className="hidden flex-wrap items-center justify-between gap-3 border-b border-slate-700/60 px-4 py-3 sm:px-5 lg:flex">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <i className="fa-solid fa-brain text-emerald-400"></i>
                  {item.title}
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 p-1">
                  <button
                    type="button"
                    title="Thu nhỏ"
                    aria-label="Thu nhỏ ảnh"
                    disabled={zoom <= 1}
                    onClick={() => setZoom((value) => Math.max(1, Number((value - 0.25).toFixed(2))))}
                    className="rounded p-2 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                  >
                    <i className="fa-solid fa-magnifying-glass-minus"></i>
                  </button>
                  <span className="min-w-12 text-center text-xs font-mono text-emerald-300">{Math.round(zoom * 100)}%</span>
                  <button
                    type="button"
                    title="Phóng to"
                    aria-label="Phóng to ảnh"
                    disabled={zoom >= 3}
                    onClick={() => setZoom((value) => Math.min(3, Number((value + 0.25).toFixed(2))))}
                    className="rounded p-2 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                  >
                    <i className="fa-solid fa-magnifying-glass-plus"></i>
                  </button>
                  <button
                    type="button"
                    title="Đặt lại"
                    aria-label="Đặt lại thu phóng"
                    onClick={() => setZoom(1)}
                    className="rounded border-l border-slate-700 p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    <i className="fa-solid fa-rotate-left"></i>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={closeExpanded}
                  className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Đóng
                </button>
              </header>

              <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-black p-0 lg:bg-slate-950 lg:p-2">
                <div
                  className="relative h-full w-full shrink-0 overflow-hidden lg:rounded-xl lg:border lg:border-slate-700"
                  style={{ transform: `scale(${zoom})` }}
                >
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt={`Ảnh AI toàn màn hình: ${item.title}`}
                      className="absolute inset-0 h-full w-full object-contain"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">
                      Không có ảnh phát hiện
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={closeExpanded}
                aria-label="Đóng ảnh AI toàn màn hình"
                className="absolute right-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-slate-950/70 text-white shadow-lg backdrop-blur lg:hidden"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>

              {needsManualLandscape && (
                <p className="absolute inset-x-0 bottom-5 z-20 flex justify-center px-4 landscape:hidden">
                  <span className="rounded-full border border-white/20 bg-slate-950/75 px-4 py-2 text-center text-xs font-medium text-white shadow-lg backdrop-blur">
                    Xoay điện thoại ngang để xem ảnh rõ hơn
                  </span>
                </p>
              )}
            </section>
          </div>
        );
      }

      return (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4" role="presentation">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700/60 bg-[#1e293b] shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="ai-snapshot-title">
            
            <div className="flex items-center justify-between border-b border-slate-700/60 bg-[#172033] p-4">
              <div className="flex items-center gap-3">
                <span className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-2 text-emerald-400">
                  <i className="fa-solid fa-brain"></i>
                </span>
                <div>
                  <h3 id="ai-snapshot-title" className="font-bold text-white text-sm sm:text-base">{item.title}</h3>
                  <p className="text-xs text-slate-400">{item.camera || 'Camera AI'}</p>
                </div>
              </div>
              <button
                onClick={handleClose}
                aria-label="Đóng cửa sổ ảnh AI"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition hover:bg-slate-700 hover:text-white"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex flex-col gap-4">
              <div className="relative mx-auto aspect-[4/3] w-full max-w-[560px] overflow-hidden rounded-xl border border-slate-700/60 bg-black">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={`Ảnh AI: ${item.title}`}
                    className="absolute inset-0 w-full h-full cursor-zoom-in object-contain"
                    onClick={openExpanded}
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">
                    Không có ảnh phát hiện
                  </div>
                )}

                {imageUrl && (
                  <button
                    type="button"
                    onClick={openExpanded}
                    title="Phóng to ảnh"
                    aria-label="Phóng to ảnh AI"
                    className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-lg border border-slate-600 bg-slate-900/90 text-slate-200 transition hover:bg-slate-800 hover:text-emerald-300"
                  >
                    <i className="fa-solid fa-expand"></i>
                  </button>
                )}
                <div className="absolute bottom-3 left-3 flex items-center gap-3 rounded-lg border border-slate-700/60 bg-slate-950/80 px-3 py-1.5 text-xs text-slate-300 backdrop-blur-md">
                  <span className="flex items-center gap-1.5"><i className="fa-regular fa-clock text-emerald-400"></i> {item.timestamp}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-700/60 bg-slate-950/60 p-3">
                  <span className="text-xs text-slate-400 font-medium block mb-1">
                    <i className="fa-solid fa-circle-info mr-1 text-emerald-400"></i> Mô tả sự kiện
                  </span>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.description}</p>
                </div>

                <div className="rounded-xl border border-slate-700/60 bg-slate-950/60 p-3">
                  <span className="text-xs text-slate-400 font-medium block mb-1">
                    <i className="fa-solid fa-lightbulb mr-1 text-emerald-400"></i> Đề xuất xử lý
                  </span>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.recommendation || 'Kiểm tra ngay khu vực phát hiện.'}</p>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-stretch justify-between gap-3 border-t border-slate-700/60 bg-[#172033] p-4 sm:flex-row sm:items-center">
              <span className="text-xs text-slate-500">Mã: <code className="text-slate-400">{item.id}</code></span>
              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={handleClose}
                  className="min-h-11 px-4 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                >
                  Đóng
                </button>
                <button
                  onClick={() => onConfirm(`Đã gửi xác nhận xử lý cho sự kiện ${item.id}`)}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
                >
                  <i className="fa-solid fa-check"></i> Xác nhận phản hồi
                </button>
              </div>
            </div>

          </div>
        </div>
      );
    }

    function ConfirmDialog({ title, message, onConfirm, onCancel }) {
      return (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="flex w-full max-w-md flex-col gap-4 rounded-2xl border border-slate-700/60 bg-[#1e293b] p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-amber-500">
              <i className="fa-solid fa-triangle-exclamation text-2xl"></i>
              <h3 className="font-bold text-lg text-white">{title}</h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{message}</p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={onCancel}
                className="px-4 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                Hủy bỏ
              </button>
              <button
                onClick={onConfirm}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition flex items-center gap-1.5"
              >
                <i className="fa-solid fa-trash-can"></i> Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      );
    }

