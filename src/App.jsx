import React, { useState, useEffect, useRef } from 'react';
import {
  Bird, AlertTriangle, Thermometer, Droplets, Wind,
  CheckCircle, ShieldCheck, AlertCircle, Video, Maximize, 
  LineChart as LineChartIcon, Bell, UserMinus, CheckCircle2, Sliders,
  X, Menu, ZoomIn, ZoomOut, RotateCcw, Power, LayoutDashboard, Eye, Zap, Workflow, Flame,
  Circle, Square
} from 'lucide-react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import NotificationCenter from '../AI_UI/notifications.jsx';
import PowerDashboard from '../AI_UI/PowerDashboard.jsx';
import AutomationRules from '../AI_UI/AutomationRules.jsx';
import DeviceControls from '../AI_UI/DeviceControls.jsx';
import AIChickenAnalysis from '../AI_UI/AIChickenAnalysis.jsx';
import { DEVICE_CATALOG } from '../AI_UI/deviceCatalog.js';
import { API_ROOT, fetchCollection, removeRecord, saveRecord, silenceFireAlarm } from './api.js';
import { requestLandscapeForCamera, unlockCameraOrientation } from './cameraOrientation.js';
import { getChickenStats } from './chickenStats.js';

const emptySensorThresholdDraft = {
  tempMin: '',
  tempMax: '',
  humidityMin: '',
  humidityMax: '',
  gasMax: ''
};

const CHART_SAMPLE_INTERVAL_SECONDS = 10 * 60;
const CHART_SAMPLE_LIMIT = 6;

function appendChartSample(previous, sample, timestamp) {
  const lastSample = previous[previous.length - 1];
  if (lastSample && timestamp - lastSample.timestamp < CHART_SAMPLE_INTERVAL_SECONDS) {
    return previous;
  }

  return [
    ...previous.slice(-(CHART_SAMPLE_LIMIT - 1)),
    {
      ...sample,
      timestamp,
      time: new Date(timestamp * 1000).toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit'
      })
    }
  ];
}

function createSampleChartData() {
  const samples = [
    { temp: 27.6, humidity: 68, gas: 14 },
    { temp: 28.2, humidity: 70, gas: 16 },
    { temp: 29.1, humidity: 72, gas: 15 },
    { temp: 28.7, humidity: 69, gas: 18 },
    { temp: 30.2, humidity: 71, gas: 17 },
    { temp: 29.6, humidity: 70, gas: 19 }
  ];
  const now = Math.floor(Date.now() / 1000);

  return samples.map((sample, index) => {
    const timestamp = now - (samples.length - index - 1) * CHART_SAMPLE_INTERVAL_SECONDS;
    return {
      ...sample,
      timestamp,
      time: new Date(timestamp * 1000).toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit'
      })
    };
  });
}

function areValidSensorThresholds(thresholds) {
  return Object.values(thresholds).every(Number.isFinite)
    && thresholds.tempMin < thresholds.tempMax
    && thresholds.humidityMin >= 0
    && thresholds.humidityMin < thresholds.humidityMax
    && thresholds.humidityMax <= 100
    && thresholds.gasMax >= 0;
}

function mapNotificationToLog(notification) {
  const severity = {
    critical: ['Nghiêm trọng', 'bg-red-500/20 text-red-300'],
    warning: ['Cảnh báo', 'bg-amber-500/20 text-amber-300'],
    info: ['Thông tin', 'bg-blue-500/20 text-blue-300']
  }[notification.severity] || ['Thông tin', 'bg-slate-500/20 text-slate-300'];
  const presentation = {
    system: [CheckCircle2, 'text-emerald-400', 'text-emerald-300'],
    environment: [AlertTriangle, 'text-amber-400', 'text-amber-300'],
    ai: [UserMinus, 'text-purple-400', 'text-purple-300']
  }[notification.category] || [AlertCircle, 'text-slate-400', 'text-slate-300'];

  return {
    id: notification.id,
    time: notification.timestamp || notification.createdAt || '--',
    type: notification.title || 'Thông báo',
    category: {
      system: 'Hệ thống',
      environment: 'Môi trường',
      ai: 'Phân tích AI'
    }[notification.category] || 'Thông báo',
    icon: presentation[0],
    iconColor: presentation[1],
    textColor: presentation[2],
    location: notification.device || notification.camera || notification.sensorLabel || notification.location || '',
    description: notification.description || notification.subtitle || '',
    condition: notification.condition || '',
    sensor: notification.sensorLabel || notification.sensorType || '',
    sensorValue: notification.sensorValue ?? '',
    device: notification.device || '',
    camera: notification.camera || '',
    confidence: notification.confidence || '',
    severity: severity[0],
    severityBg: severity[1],
    action: notification.actionState || (notification.ruleId ? 'Tự động theo quy tắc' : ''),
    recommendation: notification.recommendation || '',
    status: notification.read ? 'Đã đọc' : 'Chưa đọc',
    statusColor: notification.read ? 'text-slate-400' : 'text-emerald-400'
  };
}

function NavigationSidebar({ activePage, onNavigate }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigationItems = [
    { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
    { id: 'ai-analysis', label: 'Phân tích gà', icon: Eye },
    { id: 'devices', label: 'Thiết bị', icon: Power },
    { id: 'power', label: 'Điện năng', icon: Zap },
    { id: 'automation', label: 'Quy tắc tự động', icon: Workflow },
    { id: 'notifications', label: 'Thông báo', icon: Bell }
  ];

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [mobileMenuOpen]);

  const renderNavigationItems = () => navigationItems.map(({ id, label, icon: Icon }) => (
    <button
      key={id}
      type="button"
      onClick={() => {
        onNavigate(id);
        setMobileMenuOpen(false);
      }}
      aria-current={activePage === id ? 'page' : undefined}
      className={`flex min-h-11 w-full shrink-0 items-center gap-3 rounded-xl border px-3 text-left text-sm font-medium transition ${activePage === id ? 'border-emerald-500/20 bg-emerald-500/15 text-emerald-300' : 'border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'}`}
    >
      <Icon className="h-4 w-4" />
      <span>{label}</span>
    </button>
  ));

  return (
    <>
      <aside className="z-40 hidden w-60 shrink-0 flex-col border-r border-slate-700/60 bg-[#111c2f] md:sticky md:top-0 md:flex md:h-screen">
        <div className="flex items-center gap-3 border-b border-slate-700/60 px-5 py-5">
          <div className="rounded-xl bg-emerald-500/15 p-2 text-emerald-400"><Bird className="h-6 w-6" /></div>
          <div className="min-w-0"><p className="text-sm font-bold text-white">Smart Poultry AI</p><p className="text-[10px] leading-4 text-slate-500">Hệ thống Giám sát &amp; Trại gà Thông minh</p></div>
        </div>
        <nav aria-label="Điều hướng chính" className="flex flex-col gap-1 p-4">
          <p className="px-3 pb-2 pt-1 text-[10px] font-semibold text-slate-500">KHÔNG GIAN LÀM VIỆC</p>
          {renderNavigationItems()}
        </nav>
        <div className="mt-auto border-t border-slate-700/60 px-5 py-4 text-[11px] text-slate-500">Smart Poultry AI</div>
      </aside>

      <header className="sticky top-0 z-40 flex min-h-14 items-center justify-between border-b border-slate-700/60 bg-[#111c2f] px-4 py-2 pt-[env(safe-area-inset-top)] md:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="rounded-lg bg-emerald-500/15 p-1.5 text-emerald-400"><Bird className="h-5 w-5" /></div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold leading-4 text-white">Smart Poultry AI</p>
            <p className="text-[10px] leading-3 text-slate-400">Hệ thống Giám sát &amp; Trại gà Thông minh</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((isOpen) => !isOpen)}
          aria-label="Menu điều hướng"
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-navigation"
          className="ml-3 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 text-slate-200 transition hover:bg-slate-800"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {mobileMenuOpen && (
        <div className="md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Đóng menu"
            className="fixed inset-0 z-50 bg-slate-950/70"
          />
          <aside
            id="mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Menu điều hướng"
            className="fixed inset-y-0 left-0 z-[60] flex w-80 max-w-[85vw] flex-col overflow-y-auto border-r border-slate-700 bg-[#111c2f] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-2xl"
          >
            <div className="flex items-center border-b border-slate-700/60 px-4 py-4">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-emerald-500/15 p-2 text-emerald-400"><Bird className="h-6 w-6" /></div>
                <div className="min-w-0"><p className="text-sm font-bold text-white">Smart Poultry AI</p><p className="text-[10px] leading-4 text-slate-500">Hệ thống Giám sát &amp; Trại gà Thông minh</p></div>
              </div>
            </div>
            <nav aria-label="Điều hướng chính" className="flex flex-col gap-1 p-4">
              <p className="px-3 pb-2 pt-1 text-[10px] font-semibold text-slate-500">CÁC TRANG</p>
              {renderNavigationItems()}
            </nav>
            <div className="mt-auto border-t border-slate-700/60 px-5 py-4 text-[11px] text-slate-500">Smart Poultry AI</div>
          </aside>
        </div>
      )}
    </>
  );
}

function PageShell({ activePage, onNavigate, children }) {
  return (
    <div className="min-h-screen bg-[#0f172a] md:flex">
      <NavigationSidebar activePage={activePage} onNavigate={onNavigate} />
      <div className="min-w-0 flex-1">{children}</div>
      {activePage !== 'power' && (
        <div className="hidden" aria-hidden="true">
          <PowerDashboard trackingOnly />
        </div>
      )}
    </div>
  );
}

const videoSource = import.meta.env.VITE_VIDEO_SOURCE || '0';
const videoStreamUrl = `${API_ROOT}/video?source=${encodeURIComponent(videoSource)}`;
const latestDataUrl = `${API_ROOT}/latest-data`;
const inferenceStatusUrl = `${API_ROOT}/status`;
const sensorDataUrl = `${API_ROOT}/sensor`;

function getRecordingMimeType() {
  const mimeTypes = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4'
  ];

  return mimeTypes.find((mimeType) => MediaRecorder.isTypeSupported(mimeType)) || '';
}

function formatRecordingDuration(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
}

export default function App() {
  const [time, setTime] = useState(new Date());
  const lastSensorSampleId = useRef(null);
  const fireAlarmActiveRef = useRef(false);
  const fireAlarmSilencePendingRef = useRef(false);
  const deviceRecordsRef = useRef(new Map());
  const pendingAutomationRef = useRef(new Map());
  const automationConditionStatesRef = useRef(new Map());
  const requestedPage = new URLSearchParams(window.location.search).get('page');
  const [activePage, setActivePage] = useState(
    ['dashboard', 'notifications', 'power', 'automation', 'devices', 'ai-analysis'].includes(requestedPage)
      ? requestedPage
      : 'dashboard'
  );
  const [chartData, setChartData] = useState([]);
  const [logs, setLogs] = useState([]);
  const [logView, setLogView] = useState('cards');
  const [isClearingLogHistory, setIsClearingLogHistory] = useState(false);
  const [logHistoryError, setLogHistoryError] = useState('');
  const [automationRules, setAutomationRules] = useState([]);
  const [flockData, setFlockData] = useState(null);
  const [inferenceStatus, setInferenceStatus] = useState({
    running: false,
    has_frame: false,
    last_error: null
  });
  const [devicesLoaded, setDevicesLoaded] = useState(false);
  
  // Trạng thái cửa sổ camera và thu phóng
  const [isCameraExpanded, setIsCameraExpanded] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [cameraNeedsManualLandscape, setCameraNeedsManualLandscape] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [recordingError, setRecordingError] = useState(null);
  const [recordingStatus, setRecordingStatus] = useState('');
  const streamImageRef = useRef(null);
  const recordingCanvasRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordingStreamRef = useRef(null);
  const recordingChunksRef = useRef([]);
  const recordingAnimationFrameRef = useRef(null);
  const recordingTimerRef = useRef(null);
  const recordingStartedAtRef = useRef(0);
  const recordingUrlRef = useRef(null);

  useEffect(() => {
    if (!isCameraExpanded) return undefined;

    const previousOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, [isCameraExpanded]);

  // Trạng thái hộp thoại thông tin
  const [infoModal, setInfoModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    type: 'info' // Loại thông báo
  });

  // Xử lý thu phóng
  const handleZoomIn = () => setZoomLevel(prev => Math.min(Number((prev + 0.25).toFixed(2)), 3));
  const handleZoomOut = () => setZoomLevel(prev => Math.max(Number((prev - 0.25).toFixed(2)), 1));
  const handleResetZoom = () => setZoomLevel(1);

  const stopRecording = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (recordingAnimationFrameRef.current) {
      cancelAnimationFrame(recordingAnimationFrameRef.current);
      recordingAnimationFrameRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
    setIsRecording(false);
  };

  const startRecording = () => {
    setRecordingError(null);
    setRecordingStatus('');

    if (typeof MediaRecorder === 'undefined') {
      setRecordingError('Trình duyệt này không hỗ trợ ghi video.');
      return;
    }

    const image = streamImageRef.current;
    const canvas = recordingCanvasRef.current;
    if (!image || !canvas || typeof canvas.captureStream !== 'function') {
      setRecordingError('Không thể khởi tạo bộ ghi video.');
      return;
    }

    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      setRecordingError('Không thể khởi tạo bộ ghi video.');
      return;
    }

    canvas.width = image.naturalWidth || 1280;
    canvas.height = image.naturalHeight || 720;
    context.fillStyle = '#000';
    context.fillRect(0, 0, canvas.width, canvas.height);

    const stream = canvas.captureStream(30);
    const mimeType = getRecordingMimeType();
    let recorder;

    try {
      recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
    } catch (error) {
      stream.getTracks().forEach((track) => track.stop());
      setRecordingError('Không thể khởi tạo bộ ghi video.');
      return;
    }

    recordingChunksRef.current = [];
    recordingStreamRef.current = stream;
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) recordingChunksRef.current.push(event.data);
    };

    recorder.onerror = () => {
      setRecordingError('Đã xảy ra lỗi khi ghi video.');
      stopRecording();
      stream.getTracks().forEach((track) => track.stop());
    };

    recorder.onstop = () => {
      const chunks = recordingChunksRef.current;
      const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
      stream.getTracks().forEach((track) => track.stop());
      recordingStreamRef.current = null;
      mediaRecorderRef.current = null;
      setIsRecording(false);

      if (blob.size === 0) {
        setRecordingError('Không có dữ liệu video để xuất.');
        return;
      }

      if (recordingUrlRef.current) {
        URL.revokeObjectURL(recordingUrlRef.current);
      }

      const url = URL.createObjectURL(blob);
      const extension = blob.type.includes('mp4') ? 'mp4' : 'webm';
      const filename = `camera-ai-${new Date().toISOString().replace(/[:.]/g, '-')}.${extension}`;
      const downloadLink = document.createElement('a');
      downloadLink.href = url;
      downloadLink.download = filename;
      downloadLink.style.display = 'none';
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      recordingUrlRef.current = url;
      setRecordingStatus('Đã xuất video và tải xuống.');
      window.setTimeout(() => {
        URL.revokeObjectURL(url);
        if (recordingUrlRef.current === url) recordingUrlRef.current = null;
      }, 1000);
    };

    const drawFrame = () => {
      context.fillRect(0, 0, canvas.width, canvas.height);
      if (image.complete && image.naturalWidth > 0) {
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
      }
      recordingAnimationFrameRef.current = requestAnimationFrame(drawFrame);
    };

    try {
      recorder.start(1000);
      drawFrame();
      recordingStartedAtRef.current = Date.now();
      setRecordingDuration(0);
      setIsRecording(true);
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingDuration(Math.floor((Date.now() - recordingStartedAtRef.current) / 1000));
      }, 250);
    } catch (error) {
      if (recordingAnimationFrameRef.current) {
        cancelAnimationFrame(recordingAnimationFrameRef.current);
        recordingAnimationFrameRef.current = null;
      }
      stream.getTracks().forEach((track) => track.stop());
      recordingStreamRef.current = null;
      mediaRecorderRef.current = null;
      setRecordingError('Không thể bắt đầu ghi video.');
    }
  };

  const toggleRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      stopRecording();
    } else {
      startRecording();
    }
  };

  useEffect(() => () => {
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    if (recordingAnimationFrameRef.current) cancelAnimationFrame(recordingAnimationFrameRef.current);

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      recorder.stop();
    }
    recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
    if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
  }, []);

  const openCameraModal = async () => {
    setIsCameraExpanded(true);
    setCameraNeedsManualLandscape(await requestLandscapeForCamera());
  };
  const closeCameraModal = () => {
    setIsCameraExpanded(false);
    setZoomLevel(1);
    setCameraNeedsManualLandscape(false);
    unlockCameraOrientation();
  };

  const closeInfoModal = () => {
    setInfoModal(prev => ({ ...prev, isOpen: false }));
  };

  const clearLogHistory = async () => {
    const logIds = logs.map((log) => log.id).filter(Boolean);
    if (!logIds.length) return;

    setIsClearingLogHistory(true);
    setLogHistoryError('');
    try {
      await Promise.all(logIds.map((id) => removeRecord('notifications', id)));
      setLogs([]);
    } catch (error) {
      console.error('Could not clear dashboard notification history', error);
      setLogHistoryError('Không thể xóa lịch sử. Vui lòng thử lại.');
    } finally {
      setIsClearingLogHistory(false);
    }
  };

  const setDeviceState = (deviceId, enabled) => {
    const stateSetters = {
      FAN_01: setFanOn,
      FAN_RELAY_01: setFanRelayOn,
      WINDOW_01: (isEnabled) => setWindowPercent(isEnabled ? 100 : 0),
      HEATER_01: setHeaterOn,
      HEATER_RELAY_01: setHeaterRelayOn,
    };
    stateSetters[deviceId]?.(enabled);
  };

  const handleManualDeviceChange = (deviceId, enabled) => {
    setDeviceState(deviceId, enabled);
    const existingRecord = deviceRecordsRef.current.get(deviceId) || {};
    deviceRecordsRef.current.set(deviceId, { ...existingRecord, id: deviceId, deviceId, enabled });
  };

  const handlePwmPowerChange = (deviceId, power) => {
    const enabled = power > 0;
    const powerSetters = {
      FAN_01: setFanPower,
      HEATER_01: setHeaterPower
    };
    powerSetters[deviceId]?.(power);
    setDeviceState(deviceId, enabled);

    const catalogDevice = DEVICE_CATALOG.find((device) => device.id === deviceId);
    const nextRecord = {
      ...(deviceRecordsRef.current.get(deviceId) || {}),
      id: deviceId,
      deviceId,
      name: catalogDevice?.name || deviceId,
      enabled,
      power,
      stateText: enabled ? `Đang chạy · ${power}%` : 'Đang tắt · 0%',
      updatedAt: new Date().toISOString(),
      controlSource: 'manual'
    };
    deviceRecordsRef.current.set(deviceId, nextRecord);
    return nextRecord;
  };

  const handleWindowPositionChange = (power) => {
    setWindowPercent(power);
    const existingRecord = deviceRecordsRef.current.get('WINDOW_01') || {};
    const nextRecord = {
      ...existingRecord,
      id: 'WINDOW_01',
      deviceId: 'WINDOW_01',
      enabled: power > 0,
      power,
      positionPercent: power,
      updatedAt: new Date().toISOString(),
      controlSource: 'manual'
    };
    deviceRecordsRef.current.set('WINDOW_01', nextRecord);
    return nextRecord;
  };

  // Trạng thái cảm biến
  const [sensors, setSensors] = useState(null);
  const [fireDetected, setFireDetected] = useState(null);
  const [fireAlarmSilenced, setFireAlarmSilenced] = useState(false);
  const [fireAlarmActive, setFireAlarmActive] = useState(false);
  const [fireAlarmSilencePending, setFireAlarmSilencePending] = useState(false);
  const [fireAlarmSilenceError, setFireAlarmSilenceError] = useState('');
  const [devices, setDevices] = useState([]);
  const [sensorThresholds, setSensorThresholds] = useState(null);
  const [thresholdDraft, setThresholdDraft] = useState(emptySensorThresholdDraft);
  const [isThresholdEditorOpen, setIsThresholdEditorOpen] = useState(false);
  const [thresholdSaveState, setThresholdSaveState] = useState('idle');
  
  // Trạng thái thiết bị
  const [fanOn, setFanOn] = useState(false);
  const [fanPower, setFanPower] = useState(0);
  const [fanRelayOn, setFanRelayOn] = useState(false);
  const [windowPercent, setWindowPercent] = useState(0);
  const [heaterOn, setHeaterOn] = useState(false);
  const [heaterPower, setHeaterPower] = useState(0);
  const [heaterRelayOn, setHeaterRelayOn] = useState(false);
  
  // Trạng thái nguy hiểm
  const [hazard, setHazard] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadLatestData = async () => {
      try {
        const response = await fetch(latestDataUrl);
        if (!response.ok && response.status !== 202) {
          throw new Error(`Latest data request failed: ${response.status}`);
        }

        const payload = await response.json();
        if (isMounted && payload.ready && payload.data) {
          setFlockData(payload.data);
        }
      } catch (error) {
        if (isMounted) {
          setFlockData(null);
        }
      }
    };

    loadLatestData();
    const timer = setInterval(loadLatestData, 1000);

    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadInferenceStatus = async () => {
      try {
        const response = await fetch(inferenceStatusUrl);
        if (!response.ok) {
          throw new Error(`Trạng thái camera trả về HTTP ${response.status}`);
        }
        const status = await response.json();
        if (isMounted) setInferenceStatus(status);
      } catch (error) {
        if (isMounted) {
          setInferenceStatus({
            running: false,
            has_frame: false,
            last_error: `Không kết nối được API camera: ${error.message}`
          });
        }
      }
    };

    loadInferenceStatus();
    const timer = setInterval(loadInferenceStatus, 1000);
    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const loadLogs = async () => {
      try {
        const notifications = await fetchCollection('notifications');
        if (isMounted) setLogs(notifications.map(mapNotificationToLog));
      } catch (error) {
        console.error('Could not load dashboard notifications', error);
      }
    };

    loadLogs();
    const timer = setInterval(loadLogs, 5000);
    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    fetchCollection('settings')
      .then((records) => {
        const savedThresholds = records.find((record) => record.id === 'sensorThresholds');
        if (!isMounted || !savedThresholds) return;

        const loadedThresholds = Object.fromEntries(
          Object.keys(emptySensorThresholdDraft).map((key) => [key, savedThresholds[key]])
        );
        if (areValidSensorThresholds(loadedThresholds)) {
          setSensorThresholds(loadedThresholds);
          setThresholdDraft(loadedThresholds);
        }
      })
      .catch(() => {});
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    let isMounted = true;
    let timer;
    let requestController;

    const loadSensorData = async () => {
      requestController = new AbortController();
      try {
        const after = lastSensorSampleId.current ?? -1;
        const response = await fetch(`${sensorDataUrl}?after=${after}`, {
          cache: 'no-store',
          signal: requestController.signal
        });
        if (!response.ok) {
          throw new Error(`Sensor request failed: ${response.status}`);
        }

        const payload = await response.json();
        if (payload.fresh === false) return;
        const data = payload.data;
        if (!isMounted) return;

        if (!payload.ready || !data) {
          setSensors(null);
          setFireDetected(null);
          return;
        }

        if (!Number.isInteger(payload.sample_id) || payload.sample_id <= (lastSensorSampleId.current ?? -1)) {
          return;
        }

        lastSensorSampleId.current = payload.sample_id;
        if (typeof data.fire_detected === 'boolean') {
          setFireDetected(data.fire_detected);
        }
        if (typeof data.fire_alarm_silenced === 'boolean') {
          if (data.fire_alarm_silenced) {
            fireAlarmSilencePendingRef.current = false;
            setFireAlarmSilenced(true);
            setFireAlarmSilencePending(false);
          } else if (!fireAlarmSilencePendingRef.current) {
            setFireAlarmSilenced(false);
          }
        }
        setFireAlarmActive(
          typeof data.fire_alarm_active === 'boolean'
            ? data.fire_alarm_active
            : data.fire_detected === true && data.fire_alarm_silenced !== true
        );

        if (!Number.isFinite(data.timestamp) || !['temperature', 'humidity', 'gas'].every(
          (key) => typeof data[key] === 'number' && Number.isFinite(data[key])
        )) {
          setSensors(null);
          return;
        }

        const nextSensors = {
          temp: Number(data.temperature),
          humidity: Number(data.humidity),
          gas: Number(data.gas)
        };
        setSensors(nextSensors);
        setChartData((previous) => appendChartSample(previous, nextSensors, data.timestamp));
      } catch (error) {
        if (isMounted && error.name !== 'AbortError') {
          setSensors(null);
          setFireDetected(null);
          setFireAlarmSilenced(false);
          setFireAlarmActive(false);
          setFireAlarmSilencePending(false);
          fireAlarmSilencePendingRef.current = false;
        }
      } finally {
        if (isMounted) {
          timer = setTimeout(loadSensorData, 1000);
        }
      }
    };

    loadSensorData();
    return () => {
      isMounted = false;
      clearTimeout(timer);
      requestController?.abort();
    };
  }, []);

  useEffect(() => {
    if (fireAlarmActive) {
      setHazard({
        type: 'FIRE',
        title: 'CẢNH BÁO PHÁT HIỆN LỬA!',
        message: 'Cảm biến lửa phát hiện nguy hiểm. Còi báo đang kêu, vui lòng kiểm tra chuồng nuôi ngay.'
      });
      setFireAlarmSilenceError('');
      return;
    }

    setHazard((current) => current?.type === 'FIRE' ? null : current);
  }, [fireAlarmActive]);

  useEffect(() => {
    const wasFireAlarmActive = fireAlarmActiveRef.current;
    fireAlarmActiveRef.current = fireAlarmActive;
    if (!fireAlarmActive || wasFireAlarmActive) return;

    const notification = {
      id: `FIRE-${Date.now()}`,
      category: 'environment',
      severity: 'critical',
      sensorType: 'FIRE',
      sensorLabel: 'Cảm biến lửa',
      title: 'CẢNH BÁO PHÁT HIỆN LỬA',
      subtitle: 'Cảm biến lửa tại  đang kích hoạt còi báo.',
      description: 'Phát hiện tín hiệu lửa. Còi báo tại thiết bị đã được kích hoạt; vui lòng kiểm tra chuồng nuôi ngay.',
      timestamp: new Date().toLocaleString('vi-VN'),
      read: false
    };
    saveRecord('notifications', notification.id, notification)
      .then(() => setLogs((current) => [mapNotificationToLog(notification), ...current]))
      .catch((error) => console.error('Could not save fire alert notification', error));
  }, [fireAlarmActive]);

  useEffect(() => {
    let isMounted = true;
    Promise.all([fetchCollection('automationRules'), fetchCollection('devices')])
      .then(([rules, devices]) => {
        if (!isMounted) return;
        setAutomationRules(rules);
        const byId = new Map(devices.map((device) => [device.deviceId || device.id, device]));
        deviceRecordsRef.current = byId;
        setDevices(devices);
        if (byId.has('FAN_01')) {
          const fanRecord = byId.get('FAN_01');
          const savedPower = Number(fanRecord.power ?? (fanRecord.enabled ? 100 : 0));
          const power = Number.isFinite(savedPower) ? Math.min(100, Math.max(0, savedPower)) : 0;
          setFanPower(power);
          setFanOn(Boolean(fanRecord.enabled && power > 0));
        }
        if (byId.has('FAN_RELAY_01')) {
          setFanRelayOn(Boolean(byId.get('FAN_RELAY_01').enabled));
        }
        if (byId.has('WINDOW_01')) {
          const windowRecord = byId.get('WINDOW_01');
          const savedPosition = Number(windowRecord.positionPercent ?? windowRecord.power);
          setWindowPercent(Number.isFinite(savedPosition) ? savedPosition : (windowRecord.enabled ? 100 : 0));
        }
        if (byId.has('HEATER_01')) {
          const heaterRecord = byId.get('HEATER_01');
          const savedPower = Number(heaterRecord.power ?? (heaterRecord.enabled ? 100 : 0));
          const power = Number.isFinite(savedPower) ? Math.min(100, Math.max(0, savedPower)) : 0;
          setHeaterPower(power);
          setHeaterOn(Boolean(heaterRecord.enabled && power > 0));
        }
        if (byId.has('HEATER_RELAY_01')) {
          setHeaterRelayOn(Boolean(byId.get('HEATER_RELAY_01').enabled));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setDevicesLoaded(true);
      });
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    if (!devicesLoaded) return;

    const sensorFields = { TEMP: 'temp', HUM: 'humidity', NH3: 'gas' };
    const compare = {
      '>': (value, threshold) => value > threshold,
      '>=': (value, threshold) => value >= threshold,
      '<': (value, threshold) => value < threshold,
      '<=': (value, threshold) => value <= threshold
    };
    const desiredStates = new Map();
    const conflictingDevices = new Set();
    const now = new Date();
    const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const daysOfWeek = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    const currentDay = daysOfWeek[now.getDay()];
    const previousDay = daysOfWeek[(now.getDay() + 6) % daysOfWeek.length];
    const updateConditionState = (rule, conditionMet, previouslyMet) => {
      automationConditionStatesRef.current.set(rule.id, conditionMet);
      if (previouslyMet === conditionMet) return;

      const updatedRule = { ...rule, conditionMet };
      setAutomationRules((current) => current.map((item) => item.id === rule.id ? updatedRule : item));
      saveRecord('automationRules', rule.id, updatedRule).catch((error) => {
        console.error(`Could not persist condition state for ${rule.id}`, error);
      });
    };

    const triggeredRules = [];
    automationRules.forEach((rule) => {
      const previouslyMet = automationConditionStatesRef.current.has(rule.id)
        ? automationConditionStatesRef.current.get(rule.id)
        : rule.conditionMet === true;
      if (!rule.enabled || !rule.targetDeviceId) {
        updateConditionState(rule, false, previouslyMet);
        return;
      }

      let conditionMet = false;
      let scheduledOff = false;
      let windowOffConditionMet = false;
      const deviceId = rule.targetDeviceId;
      const isPwmDevice = deviceId === 'FAN_01' || deviceId === 'HEATER_01';
      if (rule.type === 'SENSOR') {
        const field = sensorFields[rule.sensorType];
        const comparator = compare[rule.operator];
        const threshold = Number(rule.thresholdValue);
        if (!field || !comparator || !Number.isFinite(threshold) || !Number.isFinite(sensors?.[field])) return;
        conditionMet = comparator(sensors[field], threshold);
        if (deviceId === 'WINDOW_01' && rule.targetAction === 'ON') {
          const offField = sensorFields[rule.offSensorType];
          const offComparator = compare[rule.offOperator];
          const offThreshold = Number(rule.offThresholdValue);
          if (offField && offComparator && Number.isFinite(offThreshold) && Number.isFinite(sensors?.[offField])) {
            windowOffConditionMet = offComparator(sensors[offField], offThreshold);
          }
        }
      } else if (rule.type === 'SCHEDULE') {
        const scheduledDays = rule.days || [];
        conditionMet = rule.time === currentTime && scheduledDays.includes(currentDay);
        if (rule.targetAction === 'ON' && rule.offTime) {
          const offDay = rule.offTime > rule.time ? currentDay : previousDay;
          scheduledOff = rule.offTime === currentTime && scheduledDays.includes(offDay);
        }
      } else {
        return;
      }

      updateConditionState(rule, conditionMet, previouslyMet);
      if (conditionMet && !previouslyMet && rule.sendNotification && rule.targetAction === 'ON') {
        triggeredRules.push(rule);
      }

      if (rule.type === 'SCHEDULE' && !conditionMet && !scheduledOff) return;
      let desiredState;
      if (deviceId === 'WINDOW_01' && rule.type === 'SENSOR' && rule.targetAction === 'ON') {
        if (windowOffConditionMet) {
          desiredState = 0;
        } else if (conditionMet) {
          desiredState = Number(rule.targetPositionPercent ?? 100);
        } else {
          return;
        }
      } else {
        if (deviceId === 'WINDOW_01' && rule.type === 'SENSOR' && !conditionMet) return;
        const targetEnabled = scheduledOff
          ? false
          : conditionMet
            ? rule.targetAction === 'ON'
            : rule.targetAction !== 'ON';
        const targetPower = deviceId === 'WINDOW_01'
          ? (targetEnabled ? Number(rule.targetPositionPercent ?? 100) : 0)
          : undefined;
        const pwmPower = targetEnabled ? Number(rule.targetPowerPercent ?? 100) : 0;
        desiredState = deviceId === 'WINDOW_01' ? targetPower : isPwmDevice ? pwmPower : targetEnabled;
      }

      if (desiredStates.has(deviceId) && desiredStates.get(deviceId) !== desiredState) {
        conflictingDevices.add(deviceId);
      } else {
        desiredStates.set(deviceId, desiredState);
      }
    });

    triggeredRules.forEach((rule) => {
      if (conflictingDevices.has(rule.targetDeviceId)) return;
      const catalogDevice = DEVICE_CATALOG.find((device) => device.id === rule.targetDeviceId);
      const isPwmDevice = rule.targetDeviceId === 'FAN_01' || rule.targetDeviceId === 'HEATER_01';
      const sensorField = sensorFields[rule.sensorType];
      const condition = rule.type === 'SENSOR'
        ? `${rule.sensorType} ${rule.operator} ${rule.thresholdValue} ${rule.unit || ''}`.trim()
        : `${rule.time}${rule.offTime && rule.targetAction === 'ON' ? ` → ${rule.offTime}` : ''} · ${(rule.days || []).join(', ')}`;
      const timestamp = new Date().toLocaleString('vi-VN');
      const notificationId = `AUTO-${rule.id}-${Date.now()}`;
      const notification = {
        id: notificationId,
        category: 'system',
        severity: 'info',
        title: `Đã kích hoạt quy tắc "${rule.name}"`,
        subtitle: `Điều kiện thỏa mãn: ${condition}`,
        description: rule.type === 'SENSOR'
          ? `Giá trị cảm biến ${rule.sensorType} hiện tại là ${sensors[sensorField]} ${rule.unit || ''}. Đã bật thiết bị ${catalogDevice?.name || rule.targetDeviceId}${isPwmDevice ? ` ở mức ${Number(rule.targetPowerPercent ?? 100)}%` : ''}.`.trim()
          : `Đã đến lịch ${condition}. Thiết bị ${catalogDevice?.name || rule.targetDeviceId} được bật${isPwmDevice ? ` ở mức ${Number(rule.targetPowerPercent ?? 100)}%` : ''}.`,
        device: catalogDevice?.name || rule.targetDeviceId,
        actionState: 'Bật (ON)',
        ruleId: rule.id,
        condition,
        timestamp,
        read: false
      };

      saveRecord('notifications', notificationId, notification).catch((error) => {
        console.error(`Could not save automation notification for ${rule.id}`, error);
      });
    });

    desiredStates.forEach((desiredState, deviceId) => {
      if (conflictingDevices.has(deviceId)) return;
      const isWindow = deviceId === 'WINDOW_01';
      const isPwmDevice = deviceId === 'FAN_01' || deviceId === 'HEATER_01';
      const targetPower = isWindow || isPwmDevice ? desiredState : undefined;
      const enabled = isWindow || isPwmDevice ? targetPower > 0 : desiredState;
      const pendingState = pendingAutomationRef.current.get(deviceId);
      const currentRecord = deviceRecordsRef.current.get(deviceId);
      if (pendingState !== undefined || (
        currentRecord
        && currentRecord.enabled === enabled
        && (!(isWindow || isPwmDevice)
          || Number(isWindow ? currentRecord.positionPercent ?? currentRecord.power : currentRecord.power) === targetPower)
      )) return;

      pendingAutomationRef.current.set(deviceId, enabled);
      const catalogDevice = DEVICE_CATALOG.find((device) => device.id === deviceId);
      const nextRecord = {
        ...currentRecord,
        id: deviceId,
        deviceId,
        name: currentRecord?.name || catalogDevice?.name || deviceId,
        enabled,
        ...((isWindow || isPwmDevice) ? {
          power: targetPower,
          ...(isWindow ? { positionPercent: targetPower } : {}),
          stateText: isWindow
            ? targetPower === 0 ? 'Đóng · 0%' : `Mở · ${targetPower}%`
            : targetPower === 0 ? 'Đang tắt · 0%' : `Đang chạy · ${targetPower}%`
        } : { stateText: enabled ? 'Đang bật' : 'Đang tắt' }),
        updatedAt: new Date().toISOString(),
        controlSource: 'automation'
      };

      saveRecord('devices', deviceId, nextRecord)
        .then((result) => {
          if (result.control_error) {
            console.warn(`Device state saved, but ESP32 command failed for ${deviceId}: ${result.control_error}`);
          }
          deviceRecordsRef.current.set(deviceId, nextRecord);
          setDeviceState(deviceId, enabled);
          if (deviceId === 'FAN_01') setFanPower(targetPower);
          if (deviceId === 'HEATER_01') setHeaterPower(targetPower);
          setDevices((current) => [
            ...current.filter((device) => (device.deviceId || device.id) !== deviceId),
            nextRecord
          ]);
        })
        .catch((error) => {
          console.error(`Could not persist automated state for ${deviceId}`, error);
        })
        .finally(() => {
          if (pendingAutomationRef.current.get(deviceId) === enabled) {
            pendingAutomationRef.current.delete(deviceId);
          }
        });
    });
  }, [sensors, automationRules, devicesLoaded, time]);

  const addLog = (type, location, severity, severityBg, action, status, statusColor) => {
    const notification = {
      id: `SIM-${Date.now()}`,
      category: 'environment',
      severity: severity === 'Nghiêm trọng' ? 'critical' : 'warning',
      title: type,
      subtitle: location,
      description: action,
      location,
      actionState: status,
      timestamp: new Date().toLocaleString('vi-VN'),
      read: false
    };
    saveRecord('notifications', notification.id, notification)
      .then(() => setLogs((current) => [mapNotificationToLog(notification), ...current]))
      .catch((error) => console.error('Could not save dashboard notification', error));
  };

  const triggerGasAlert = () => {
    setSensors((current) => ({ ...current, gas: 48 }));
    setHazard({
      type: 'GAS',
      title: 'CẢNH BÁO NGUY HIỂM KHẨN CẤP!',
      message: 'Phát hiện Nồng độ Khí Gas/NH3 vượt mức cực hạn (48 PPM)! Hệ thống tự động BẬT Quạt thông gió!'
    });
    setFanOn(true);
    addLog(
      'BÁO ĐỘNG KHÍ GAS / HỎA HOẠN', 'Khu vực Trung tâm', 
      'Nghiêm trọng', 'bg-red-500/20 text-red-300', 
      'Tự động Bật Quạt & Mở Cửa', 'Cần xử lý', 'text-red-400 font-semibold'
    );
    
    // Cập nhật biểu đồ
    setChartData((current) => appendChartSample(
      current,
      { ...(sensors || {}), gas: 48 },
      Date.now() / 1000
    ));
  };

  const triggerHighTemp = () => {
    setSensors((current) => ({ ...current, temp: 35.8 }));
    setHazard({
      type: 'TEMP',
      title: 'CẢNH BÁO QUÁ NHIỆT!',
      message: 'Cảnh báo Nhiệt độ chuồng quá cao (35.8°C)! Nguy cơ gây sốc nhiệt cho đàn gà.'
    });
    setFanOn(true);
    addLog(
      'Báo động Quá nhiệt', 'Cảm biến T-01', 
      'Cao', 'bg-red-500/20 text-red-300', 
      'Bật quạt', 'Cần xử lý', 'text-red-400 font-semibold'
    );

    // Cập nhật biểu đồ
    setChartData((current) => appendChartSample(
      current,
      { ...(sensors || {}), temp: 35.8 },
      Date.now() / 1000
    ));
  };

  const loadSampleData = () => {
    const sampleData = createSampleChartData();
    const latestSample = sampleData[sampleData.length - 1];
    setSensors({
      temp: latestSample.temp,
      humidity: latestSample.humidity,
      gas: latestSample.gas
    });
    setChartData(sampleData);
  };

  const resetSimulations = () => {
    setSensors(null);
    setHazard(null);
    setChartData([]);
  };

  const dismissHazard = async () => {
    if (hazard?.type !== 'FIRE') {
      setHazard(null);
      return;
    }

    setFireAlarmSilencePending(true);
    fireAlarmSilencePendingRef.current = true;
    setFireAlarmSilenceError('');
    try {
      await silenceFireAlarm();
      setFireAlarmSilenced(true);
    } catch (error) {
      fireAlarmSilencePendingRef.current = false;
      setFireAlarmSilencePending(false);
      setFireAlarmSilenceError(`Không tắt được còi: ${error.message}`);
    }
  };
  
  const chickenStats = getChickenStats(flockData);
  const detectedChickens = chickenStats.total;
  const standingCount = chickenStats.standing;
  const separatedCount = chickenStats.separated;
  const temporarilyMissingCount = flockData?.temporarily_missing ?? null;
  const temperatureStatus = sensors && sensorThresholds
    ? sensors.temp < sensorThresholds.tempMin
      ? 'Nhiệt độ thấp'
      : sensors.temp > sensorThresholds.tempMax ? 'Quá nhiệt' : 'Lý tưởng'
    : null;
  const humidityStatus = sensors && sensorThresholds
    ? sensors.humidity < sensorThresholds.humidityMin
      ? 'Độ ẩm thấp'
      : sensors.humidity > sensorThresholds.humidityMax ? 'Độ ẩm cao' : 'Ổn định'
    : null;
  const gasAlarm = Boolean(sensors && sensorThresholds && sensors.gas > sensorThresholds.gasMax);

  const saveSensorThresholds = async (event) => {
    event.preventDefault();
    const nextThresholds = Object.fromEntries(
      Object.entries(thresholdDraft).map(([key, value]) => [key, Number(value)])
    );

    if (Object.values(thresholdDraft).some((value) => String(value).trim() === '')
      || !areValidSensorThresholds(nextThresholds)) {
      setThresholdSaveState('invalid');
      return;
    }

    setThresholdSaveState('saving');
    try {
      await saveRecord('settings', 'sensorThresholds', nextThresholds);
      setSensorThresholds(nextThresholds);
      setThresholdDraft(nextThresholds);
      setThresholdSaveState('saved');
    } catch (error) {
      setThresholdSaveState('error');
    }
  };

  if (activePage === 'notifications') {
    return <PageShell activePage={activePage} onNavigate={setActivePage}><NotificationCenter /></PageShell>;
  }
  if (activePage === 'power') {
    return <PageShell activePage={activePage} onNavigate={setActivePage}><PowerDashboard /></PageShell>;
  }
  if (activePage === 'automation') {
    return <PageShell activePage={activePage} onNavigate={setActivePage}><AutomationRules rules={automationRules} setRules={setAutomationRules} /></PageShell>;
  }
  if (activePage === 'devices') {
    return <PageShell activePage={activePage} onNavigate={setActivePage}>
      <DeviceControls rules={automationRules} fanOn={fanOn} setFanOn={(enabled) => handleManualDeviceChange('FAN_01', enabled)} fanPower={fanPower} onFanPowerChange={(power) => handlePwmPowerChange('FAN_01', power)} fanRelayOn={fanRelayOn} setFanRelayOn={(enabled) => handleManualDeviceChange('FAN_RELAY_01', enabled)} windowPercent={windowPercent} onWindowPositionChange={handleWindowPositionChange} heaterOn={heaterOn} setHeaterOn={(enabled) => handleManualDeviceChange('HEATER_01', enabled)} heaterPower={heaterPower} onHeaterPowerChange={(power) => handlePwmPowerChange('HEATER_01', power)} heaterRelayOn={heaterRelayOn} setHeaterRelayOn={(enabled) => handleManualDeviceChange('HEATER_RELAY_01', enabled)} onNavigate={setActivePage} />
    </PageShell>;
  }
  if (activePage === 'ai-analysis') {
    return <PageShell activePage={activePage} onNavigate={setActivePage}>
      <AIChickenAnalysis videoStreamUrl={videoStreamUrl} flockData={flockData} logs={logs} inferenceStatus={inferenceStatus} />
    </PageShell>;
  }

  return (
    <PageShell activePage={activePage} onNavigate={setActivePage}>
    <div className="bg-[#0f172a] text-slate-100 min-h-screen flex flex-col font-sans">
      {/* Đầu trang */}
      <header className="hidden bg-[#1e293b]/80 backdrop-blur-md border-b border-slate-700/60 sticky top-0 z-50 md:block">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-emerald-500/20 text-emerald-500 rounded-xl">
                <Bird className="w-7 h-7" />
              </div>
              <div>
                <h1 className="font-bold text-lg leading-tight text-white">Smart Poultry AI</h1>
                <p className="text-xs text-slate-400">Hệ thống Giám sát & Trại gà Thông minh</p>
              </div>
            </div>

            <div className="hidden md:flex items-center space-x-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setThresholdDraft(sensorThresholds || emptySensorThresholdDraft);
                    setThresholdSaveState('idle');
                    setIsThresholdEditorOpen((open) => !open);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
                >
                  <Sliders className="h-4 w-4" />
                  {isThresholdEditorOpen ? 'Đóng cài đặt ngưỡng' : 'Chỉnh ngưỡng cảm biến'}
                </button>
              </div>
              <div className="text-right border-l border-slate-700 pl-4">
                <div className="text-xs text-slate-400">Thời gian thực</div>
                <div className="text-sm font-mono font-medium text-slate-200">
                  {time.toLocaleTimeString('vi-VN')}
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Khung chính */}
      <main className="page-gutters mx-auto w-full max-w-7xl flex-1 space-y-6">
        
        {hazard && (
          <div className="bg-red-900/40 border-2 border-red-500 text-red-200 p-4 rounded-xl flex items-center justify-between animate-[pulse_1.5s_ease-in-out_infinite]">
            <div className="flex items-center space-x-3">
              <AlertTriangle className="w-8 h-8 text-red-500 flex-shrink-0" />
              <div>
                <h3 className="font-bold text-lg text-white">{hazard.title}</h3>
                <p className="text-sm text-red-300">
                  {hazard.type === 'FIRE' && fireAlarmSilenced
                    ? fireAlarmSilencePending
                      ? 'Đã gửi lệnh tắt còi đến Arduino; đang chờ xác nhận.'
                      : 'Còi đã tắt. Cảnh báo sẽ giữ nguyên đến khi cảm biến hết phát hiện lửa.'
                    : hazard.type === 'FIRE' && !fireAlarmActive
                      ? 'Còi hiện không kêu. Cảnh báo sẽ giữ nguyên đến khi cảm biến hết phát hiện lửa.'
                    : hazard.message}
                </p>
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              <button
                type="button"
                onClick={dismissHazard}
                disabled={hazard.type === 'FIRE' && (!fireAlarmActive || fireAlarmSilenced || fireAlarmSilencePending)}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-600"
              >
                {hazard.type === 'FIRE'
                  ? fireAlarmSilencePending ? 'Đang chờ ESP32...' : fireAlarmSilenced ? 'Đã tắt còi' : fireAlarmActive ? 'Tắt Còi Báo' : 'Còi đang tắt'
                  : 'Tắt Còi Báo'}
              </button>
              {hazard.type === 'FIRE' && fireAlarmSilenceError && (
                <span role="alert" className="text-xs text-red-200">{fireAlarmSilenceError}</span>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {/* Nhiệt độ */}
          <div className="bg-[#1e293b] rounded-2xl p-4 sm:p-5 border border-slate-700/50 shadow-lg relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs font-medium text-slate-400">Nhiệt Độ Chuồng</p>
                <h3 className="text-2xl font-bold mt-1 text-white sm:text-3xl">
                  {sensors ? `${sensors.temp}°C` : '--'}
                </h3>
              </div>
              <div className="p-2.5 bg-orange-500/10 text-orange-400 rounded-xl sm:p-3">
                <Thermometer className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
            </div>
            <div className="mt-3 flex items-center text-xs text-slate-400">
              {!sensors ? (
                <span className="text-slate-500 font-semibold mr-2">Chưa có dữ liệu</span>
              ) : !sensorThresholds ? (
                <span className="text-slate-500 font-semibold mr-2">Chưa cấu hình ngưỡng</span>
              ) : temperatureStatus !== 'Lý tưởng' ? (
                <span className="text-red-400 font-semibold flex items-center mr-2">
                  <AlertTriangle className="w-3.5 h-3.5 mr-1" /> {temperatureStatus}
                </span>
              ) : (
                <span className="text-emerald-400 font-semibold flex items-center mr-2">
                  <CheckCircle className="w-3.5 h-3.5 mr-1" /> Lý tưởng
                </span>
              )}
              {sensorThresholds && `(Ngưỡng: ${sensorThresholds.tempMin}°C - ${sensorThresholds.tempMax}°C)`}
            </div>
          </div>

          {/* Độ ẩm */}
          <div className="bg-[#1e293b] rounded-2xl p-4 sm:p-5 border border-slate-700/50 shadow-lg relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs font-medium text-slate-400">Độ Ẩm Không Khí</p>
                <h3 className="text-2xl font-bold mt-1 text-white sm:text-3xl">
                  {sensors ? `${sensors.humidity}%` : '--'}
                </h3>
              </div>
              <div className="p-2.5 bg-blue-500/10 text-blue-400 rounded-xl sm:p-3">
                <Droplets className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
            </div>
            <div className="mt-3 flex items-center text-xs text-slate-400">
              {!sensors ? (
                <span className="text-slate-500 font-semibold">Chưa có dữ liệu</span>
              ) : !sensorThresholds ? (
                <span className="text-slate-500 font-semibold">Chưa cấu hình ngưỡng</span>
              ) : (
                <span className={`font-semibold flex items-center mr-2 ${humidityStatus === 'Ổn định' ? 'text-emerald-400' : 'text-red-400'}`}>
                  {humidityStatus === 'Ổn định' ? <CheckCircle className="w-3.5 h-3.5 mr-1" /> : <AlertTriangle className="w-3.5 h-3.5 mr-1" />}
                  {humidityStatus}
                </span>
              )}
              {sensorThresholds && `(Ngưỡng: ${sensorThresholds.humidityMin}% - ${sensorThresholds.humidityMax}%)`}
            </div>
          </div>

          {/* Gas / NH3 */}
          <div className="bg-[#1e293b] rounded-2xl p-4 sm:p-5 border border-slate-700/50 shadow-lg relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs font-medium text-slate-400">Khí Gas & Ammonia (NH3)</p>
                <h3 className="text-2xl font-bold mt-1 text-white sm:text-3xl">
                  {sensors ? `${sensors.gas} PPM` : '--'}
                </h3>
              </div>
              <div className={`p-2.5 rounded-xl sm:p-3 ${gasAlarm ? 'bg-red-500/20 text-red-400 animate-bounce' : sensorThresholds ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-700/50 text-slate-400'}`}>
                <Wind className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
            </div>
            <div className="mt-3 flex items-center text-xs text-slate-400">
              {!sensors ? (
                <span className="text-slate-500 font-semibold mr-2">Chưa có dữ liệu</span>
              ) : !sensorThresholds ? (
                <span className="text-slate-500 font-semibold mr-2">Chưa cấu hình ngưỡng</span>
              ) : gasAlarm ? (
                <span className="text-red-400 font-bold flex items-center mr-2">
                  <AlertTriangle className="w-3.5 h-3.5 mr-1" /> Báo Động!
                </span>
              ) : (
                <span className="text-emerald-400 font-semibold flex items-center mr-2">
                  <ShieldCheck className="w-3.5 h-3.5 mr-1" /> An toàn
                </span>
              )}
              {sensorThresholds && `(Báo động > ${sensorThresholds.gasMax} PPM)`}
            </div>
          </div>

          {/* Cảm biến lửa */}
          <div className={`relative overflow-hidden rounded-2xl border p-4 shadow-lg sm:p-5 ${fireDetected === null ? 'border-slate-700/50 bg-[#1e293b]' : fireAlarmActive ? 'border-red-500 bg-red-950/50' : 'border-slate-700/50 bg-[#1e293b]'}`}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-slate-400">Cảm biến lửa</p>
                <h3 className={`mt-1 text-xl font-bold sm:text-2xl ${fireAlarmActive ? 'text-red-300' : 'text-white'}`}>
                  {fireDetected === null ? 'Chưa có dữ liệu' : fireAlarmActive ? 'PHÁT HIỆN LỬA' : 'An toàn'}
                </h3>
              </div>
              <div className={`rounded-xl p-2.5 sm:p-3 ${fireAlarmActive ? 'bg-red-500/20 text-red-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                <Flame className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
            </div>
            <div className={`mt-3 flex items-center text-xs font-semibold ${fireDetected === null ? 'text-slate-500' : fireAlarmActive ? 'text-red-300' : 'text-emerald-400'}`}>
              {fireDetected === null ? 'Chưa nhận được tín hiệu' : fireAlarmActive ? 'Còi báo đang kích hoạt' : 'Không phát hiện lửa'}
            </div>
          </div>

        </div>

        {isThresholdEditorOpen && (
          <form onSubmit={saveSensorThresholds} className="grid grid-cols-2 gap-3 rounded-xl border border-slate-700/70 bg-[#1e293b] p-4 sm:grid-cols-3 lg:grid-cols-5">
            {[
              ['tempMin', 'Nhiệt độ thấp nhất', '°C', '0.1'],
              ['tempMax', 'Nhiệt độ cao nhất', '°C', '0.1'],
              ['humidityMin', 'Độ ẩm thấp nhất', '%', '1'],
              ['humidityMax', 'Độ ẩm cao nhất', '%', '1'],
              ['gasMax', 'Ngưỡng khí gas', 'PPM', '1']
            ].map(([key, label, unit, step]) => (
              <label key={key} className="space-y-1.5 text-xs text-slate-400">
                <span>{label} ({unit})</span>
                <input
                  type="number"
                  step={step}
                  value={thresholdDraft[key]}
                  onChange={(event) => {
                    setThresholdDraft((current) => ({ ...current, [key]: event.target.value }));
                    setThresholdSaveState('idle');
                  }}
                  className="w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
                />
              </label>
            ))}
            <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 sm:col-span-3 lg:col-span-5">
              <p aria-live="polite" className={`text-xs ${thresholdSaveState === 'error' || thresholdSaveState === 'invalid' ? 'text-red-400' : 'text-slate-400'}`}>
                {thresholdSaveState === 'saving' && 'Đang lưu ngưỡng...'}
                {thresholdSaveState === 'saved' && 'Đã lưu ngưỡng vào cơ sở dữ liệu.'}
                {thresholdSaveState === 'invalid' && 'Giá trị không hợp lệ. Ngưỡng thấp phải nhỏ hơn ngưỡng cao.'}
                {thresholdSaveState === 'error' && 'Không lưu được ngưỡng. Vui lòng thử lại.'}
              </p>
              <button
                type="submit"
                disabled={thresholdSaveState === 'saving'}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-wait disabled:opacity-60"
              >
                Lưu ngưỡng
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Luồng camera bên trái */}
          <div className="lg:col-span-7 bg-[#1e293b] rounded-2xl border border-slate-700/50 p-5 shadow-lg flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <Video className="w-5 h-5 text-emerald-500" />
                <h2 className="font-bold text-slate-100">Camera AI Giám Sát Trực Tiếp</h2>
              </div>
              <div className="flex items-center space-x-2 text-xs">
                <span className={`px-2 py-1 rounded border flex items-center gap-1 font-semibold ${inferenceStatus.has_frame && inferenceStatus.running ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border-amber-500/30'}`}>
                  <span className={`w-2 h-2 rounded-full ${inferenceStatus.has_frame && inferenceStatus.running ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
                  {inferenceStatus.has_frame && inferenceStatus.running ? 'LIVE' : 'ĐANG KẾT NỐI'}
                </span>
                <button
                  type="button"
                  onClick={toggleRecording}
                  aria-pressed={isRecording}
                  title={isRecording ? 'Dừng quay video' : 'Quay video luồng camera'}
                  className={`flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold transition ${isRecording ? 'border-red-500/50 bg-red-500/20 text-red-300 hover:bg-red-500/30' : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'}`}
                >
                  {isRecording ? <Square className="h-3.5 w-3.5 fill-current" /> : <Circle className="h-3.5 w-3.5 fill-current" />}
                  {isRecording ? `Dừng ${formatRecordingDuration(recordingDuration)}` : 'Quay video'}
                </button>
              </div>
            </div>

            <div className="relative bg-slate-950 rounded-xl aspect-video overflow-hidden border border-slate-800 flex items-center justify-center group">
              <img
                ref={streamImageRef}
                crossOrigin="anonymous"
                src={videoStreamUrl}
                alt="Luồng camera trực tiếp đã được AI phân tích"
                className="absolute inset-0 w-full h-full object-cover"
                />
              {(!inferenceStatus.has_frame || !inferenceStatus.running) && (
                <div className="absolute inset-x-3 top-3 z-10 rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs text-slate-200" role={inferenceStatus.last_error ? 'alert' : 'status'}>
                  {inferenceStatus.last_error || (inferenceStatus.has_frame ? 'Luồng camera đã dừng.' : 'Đang khởi tạo camera và mô hình AI...')}
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-black/40"></div>
              <div className="absolute inset-0 opacity-40 bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:16px_16px]"></div>

              { }
              <div className="absolute bottom-3 right-3 flex gap-2">
                <button 
                  onClick={openCameraModal}
                  title="Mở rộng camera"
                  className="bg-slate-800/80 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg text-xs backdrop-blur transition border border-slate-700 flex items-center gap-1.5 shadow"
                >
                  <Maximize className="w-4 h-4 text-emerald-400" />
                  <span className="hidden sm:inline text-xs font-medium">Phóng to</span>
                </button>
              </div>
            </div>

            {(recordingError || recordingStatus) && (
              <p aria-live="polite" className={`mt-3 text-xs ${recordingError ? 'text-red-400' : 'text-emerald-400'}`}>
                {recordingError || recordingStatus}
              </p>
            )}
            <canvas ref={recordingCanvasRef} className="hidden" aria-hidden="true" />

            <div className="grid grid-cols-2 gap-2 mt-4 text-center sm:grid-cols-4">
              <div className="bg-slate-800/50 p-2.5 rounded-xl border border-slate-700/50">
                <p className="text-[11px] text-slate-400">Tổng đàn gà</p>
                <p className="text-lg font-bold text-emerald-400">
                  {detectedChickens === null ? '--' : `${detectedChickens.toLocaleString('vi-VN')} con`}
                </p>
              </div>
              <div className="bg-slate-800/50 p-2.5 rounded-xl border border-slate-700/50">
                <p className="text-[11px] text-slate-400">Đứng im</p>
                <p className="text-lg font-bold text-amber-400">
                  {standingCount === null ? '--' : `${standingCount} con`}
                </p>
              </div>
              <div className="bg-slate-800/50 p-2.5 rounded-xl border border-slate-700/50">
                <p className="text-[11px] text-slate-400">Mất dấu tạm thời</p>
                <p className="text-lg font-bold text-purple-400">
                  {temporarilyMissingCount === null ? '--' : `${temporarilyMissingCount} con`}
                </p>
              </div>
              <div className="bg-slate-800/50 p-2.5 rounded-xl border border-slate-700/50">
                <p className="text-[11px] text-slate-400">Tách đàn</p>
                <p className="text-lg font-bold text-blue-400">
                  {separatedCount === null ? '--' : `${separatedCount} con`}
                </p>
              </div>
            </div>
          </div>

          {/* Biểu đồ bên phải */}
          <div className="lg:col-span-5 bg-[#1e293b] rounded-2xl border border-slate-700/50 p-5 shadow-lg flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-2">
                <LineChartIcon className="w-5 h-5 text-blue-400" />
                <h2 className="font-bold text-slate-100">Biểu Đồ Thời Gian Thực</h2>
              </div>
              <span className="text-xs text-slate-400">6 mốc gần nhất · mỗi 10 phút</span>
            </div>

            <div className="relative w-full h-64 mt-4">
              {chartData.length === 0 && (
                <div className="absolute inset-0 z-10 flex items-center justify-center text-sm text-slate-500">
                  Chưa có dữ liệu cảm biến
                </div>
              )}
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                  <XAxis dataKey="time" stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                    itemStyle={{ fontSize: '12px' }}
                  />
                  <Line type="monotone" dataKey="temp" name="Nhiệt độ (°C)" stroke="#f97316" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="humidity" name="Độ ẩm (%)" stroke="#3b82f6" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="gas" name="Khí Gas (PPM)" stroke="#22c55e" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="flex justify-center space-x-4 text-xs mt-2 border-t border-slate-700/50 pt-3">
              <div className="flex items-center space-x-1.5">
                <span className="w-3 h-3 rounded-full bg-orange-500"></span>
                <span className="text-slate-300">Nhiệt độ</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="w-3 h-3 rounded-full bg-blue-500"></span>
                <span className="text-slate-300">Độ ẩm</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
                <span className="text-slate-300">Khí Gas</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[#1e293b] rounded-2xl border border-slate-700/50 p-5 shadow-lg">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <h2 className="font-bold text-slate-100">Nhật Ký Cảnh Báo AI & Báo Động</h2>
                <p className="mt-0.5 text-xs text-slate-400">{logs.length} sự kiện · Hiển thị đầy đủ thông tin</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
              <div role="group" aria-label="Kiểu hiển thị nhật ký" className="inline-flex rounded-lg border border-slate-700 bg-slate-900/70 p-1">
                <button
                  type="button"
                  onClick={() => setLogView('cards')}
                  aria-pressed={logView === 'cards'}
                  className={`min-h-9 rounded-md px-3 text-xs font-medium transition ${logView === 'cards' ? 'bg-emerald-500/15 text-emerald-300' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  Thẻ chi tiết
                </button>
                <button
                  type="button"
                  onClick={() => setLogView('table')}
                  aria-pressed={logView === 'table'}
                  className={`min-h-9 rounded-md px-3 text-xs font-medium transition ${logView === 'table' ? 'bg-emerald-500/15 text-emerald-300' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  Bảng
                </button>
              </div>
              <button
                type="button"
                onClick={clearLogHistory}
                disabled={isClearingLogHistory || logs.length === 0}
                className="min-h-9 rounded-lg border border-red-500/40 bg-red-500/15 px-3 text-xs font-semibold text-red-300 transition hover:bg-red-500/25 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isClearingLogHistory ? 'Đang xóa...' : 'Xóa lịch sử'}
              </button>
            </div>
          </div>

          {logHistoryError && (
            <p role="alert" className="mb-3 text-xs text-red-400">{logHistoryError}</p>
          )}

          {logs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 px-4 py-10 text-center text-sm text-slate-500">
              Chưa có nhật ký trong cơ sở dữ liệu.
            </div>
          ) : logView === 'cards' ? (
            <div className="grid gap-3 lg:grid-cols-2">
              {logs.map((log) => {
                const Icon = log.icon;
                const urgent = log.severity === 'Nghiêm trọng' || log.severity === 'Cao';
                return (
                  <article
                    key={log.id}
                    className={`min-w-0 rounded-xl border border-slate-700/70 border-l-4 bg-slate-900/55 p-4 transition hover:bg-slate-900/80 ${urgent ? 'border-l-red-500' : 'border-l-emerald-500/60'}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 ${log.iconColor}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[11px] text-slate-300">{log.category}</span>
                          <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${log.severityBg}`}>{log.severity}</span>
                          <span className={`ml-auto text-[11px] ${log.statusColor}`}>{log.status}</span>
                        </div>
                        <h3 className={`mt-2 break-words text-sm font-semibold leading-5 ${log.textColor}`}>{log.type}</h3>
                        <p className="mt-1 text-[11px] text-slate-500">{log.time}</p>
                      </div>
                    </div>

                    {log.description && (
                      <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">{log.description}</p>
                    )}

                    {(log.location || log.sensor || log.sensorValue || log.device || log.camera || log.confidence || log.condition || log.action || log.recommendation) && (
                      <dl className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-700/70 pt-3 text-xs sm:grid-cols-2">
                        {log.location && <div className="min-w-0"><dt className="text-slate-500">Vị trí / Đối tượng</dt><dd className="mt-0.5 break-words text-slate-200">{log.location}</dd></div>}
                        {log.sensor && <div className="min-w-0"><dt className="text-slate-500">Cảm biến</dt><dd className="mt-0.5 break-words text-slate-200">{log.sensor}</dd></div>}
                        {log.sensorValue !== '' && log.sensorValue !== null && log.sensorValue !== undefined && <div className="min-w-0"><dt className="text-slate-500">Giá trị ghi nhận</dt><dd className="mt-0.5 break-words text-slate-200">{log.sensorValue}</dd></div>}
                        {log.device && <div className="min-w-0"><dt className="text-slate-500">Thiết bị</dt><dd className="mt-0.5 break-words text-slate-200">{log.device}</dd></div>}
                        {log.camera && <div className="min-w-0"><dt className="text-slate-500">Camera</dt><dd className="mt-0.5 break-words text-slate-200">{log.camera}</dd></div>}
                        {log.confidence && <div className="min-w-0"><dt className="text-slate-500">Độ chính xác</dt><dd className="mt-0.5 break-words text-slate-200">{log.confidence}</dd></div>}
                        {log.condition && <div className="min-w-0 sm:col-span-2"><dt className="text-slate-500">Điều kiện kích hoạt</dt><dd className="mt-0.5 break-words text-slate-200">{log.condition}</dd></div>}
                        {log.action && <div className="min-w-0"><dt className="text-slate-500">Hành động</dt><dd className="mt-0.5 break-words text-slate-200">{log.action}</dd></div>}
                        {log.recommendation && <div className="min-w-0 sm:col-span-2"><dt className="text-slate-500">Đề xuất xử lý</dt><dd className="mt-0.5 whitespace-pre-wrap break-words text-slate-200">{log.recommendation}</dd></div>}
                      </dl>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs text-slate-300">
                <thead className="bg-slate-800/80 text-[10px] font-semibold uppercase text-slate-400">
                  <tr>
                    <th className="rounded-l-lg p-3">Thời Gian</th>
                    <th className="p-3">Loại Cảnh Báo</th>
                    <th className="p-3">Vị Trí / Đối Tượng</th>
                    <th className="p-3">Mức Độ</th>
                    <th className="p-3">Hành Động Tự Động</th>
                    <th className="rounded-r-lg p-3">Trạng Thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {logs.map((log) => {
                    const Icon = log.icon;
                    return (
                      <tr key={log.id} className={`transition hover:bg-slate-800/40 ${log.severity === 'Nghiêm trọng' || log.severity === 'Cao' ? 'bg-red-950/20' : ''}`}>
                        <td className="p-3 font-mono text-slate-400">{log.time}</td>
                        <td className={`p-3 font-medium ${log.textColor}`}><span className="flex items-center gap-1.5"><Icon className={`h-4 w-4 shrink-0 ${log.iconColor}`} />{log.type}</span></td>
                        <td className="p-3">{log.location || '--'}</td>
                        <td className="p-3"><span className={`rounded px-2 py-0.5 font-semibold ${log.severityBg}`}>{log.severity}</span></td>
                        <td className="p-3 text-slate-400">{log.action || log.recommendation || '--'}</td>
                        <td className="p-3"><span className={log.statusColor}>{log.status}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Công cụ mô phỏng */}
        <div className="bg-slate-900 border border-dashed border-slate-700 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
            <Sliders className="w-4 h-4" /> MÔ PHỎNG SỰ CỐ DÀNH CHO DEMO:
          </span>
          <div className="flex flex-wrap gap-2">
            <button onClick={loadSampleData} className="px-3 py-1.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/40 rounded-lg text-xs transition">
              📊 Dữ Liệu Mẫu
            </button>
            <button onClick={triggerGasAlert} className="px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 rounded-lg text-xs transition">
              🔥 Rò Rỉ Gas / Khói
            </button>
            <button onClick={triggerHighTemp} className="px-3 py-1.5 bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 border border-orange-500/40 rounded-lg text-xs transition">
              ☀️ Tăng Nhiệt Độ
            </button>
            <button onClick={resetSimulations} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-600 rounded-lg text-xs transition">
              🔄 Khôi Phục Bình Thường
            </button>
          </div>
        </div>

        {}
        {/* Cửa sổ camera phóng to */}
        {isCameraExpanded && (
          <div className="!mt-0 fixed inset-0 z-[70] flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-black p-0 backdrop-blur-md animate-fadeIn sm:p-2">
            <div role="dialog" aria-modal="true" aria-label="Camera AI giám sát mở rộng" className="relative flex h-full w-full flex-col overflow-hidden bg-black shadow-2xl lg:max-h-[98vh] lg:max-w-[98vw] lg:rounded-2xl lg:border lg:border-slate-700/80 lg:bg-[#1e293b]">
              
              {/* Đầu cửa sổ */}
              <div className="hidden items-center justify-between border-b border-slate-700/80 bg-slate-900/90 px-5 py-4 lg:flex">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl">
                    <Video className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-base sm:text-lg flex items-center gap-2">
                      Camera AI Giám Sát Chi Tiết - Cam 01
                      <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/30 font-normal">
                        FHD 1080p
                      </span>
                    </h3>
                    <p className="text-xs text-slate-400">Chế độ xem mở rộng & Phân tích hành vi đàn gà theo thời gian thực</p>
                  </div>
                </div>

                {/* Thanh công cụ */}
                <div className="flex items-center space-x-2">
                  <div className="flex items-center bg-slate-800 rounded-lg border border-slate-700 p-1 text-xs">
                    <button 
                      onClick={handleZoomOut} 
                      disabled={zoomLevel <= 1}
                      title="Thu nhỏ"
                      className="p-1.5 text-slate-300 hover:text-white disabled:opacity-30 hover:bg-slate-700 rounded transition"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <span className="px-2 font-mono font-semibold text-emerald-400 min-w-[55px] text-center">
                      {Math.round(zoomLevel * 100)}%
                    </span>
                    <button 
                      onClick={handleZoomIn} 
                      disabled={zoomLevel >= 3}
                      title="Phóng to"
                      className="p-1.5 text-slate-300 hover:text-white disabled:opacity-30 hover:bg-slate-700 rounded transition"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={handleResetZoom}
                      title="Đặt lại độ thu phóng"
                      className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 rounded transition border-l border-slate-700 ml-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button 
                    onClick={closeCameraModal} 
                    className="p-2 bg-slate-800 hover:bg-red-500/20 hover:text-red-400 text-slate-400 rounded-lg transition border border-slate-700"
                    title="Đóng (ESC)"
                  >
                    <X className="w-5 h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={toggleRecording}
                    aria-pressed={isRecording}
                    title={isRecording ? 'Dừng quay video' : 'Quay video luồng camera'}
                    className={`flex min-h-10 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition ${isRecording ? 'border-red-500/50 bg-red-500/20 text-red-300 hover:bg-red-500/30' : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'}`}
                  >
                    {isRecording ? <Square className="h-4 w-4 fill-current" /> : <Circle className="h-4 w-4 fill-current" />}
                    {isRecording ? `Dừng ${formatRecordingDuration(recordingDuration)}` : 'Quay video'}
                  </button>
                </div>
              </div>

              {/* Nội dung luồng camera */}
              <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-black p-0 lg:min-h-[480px] lg:overflow-auto lg:bg-slate-950 lg:p-3">
                <div 
                  className="relative h-full w-full overflow-hidden shadow-2xl transition-transform duration-200 ease-out origin-center lg:h-auto lg:max-w-[96vw] lg:aspect-video lg:rounded-xl lg:border lg:border-slate-800"
                  style={{ transform: `scale(${zoomLevel})` }}
                >
                  <img
                    crossOrigin="anonymous"
                    src={videoStreamUrl}
                    alt="Luồng camera trực tiếp đã được AI phân tích"
                    className="absolute inset-0 h-full w-full object-contain"
                  />
                  {(!inferenceStatus.has_frame || !inferenceStatus.running) && (
                    <div className="absolute left-3 right-16 top-3 z-10 rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs text-slate-200 lg:right-3" role={inferenceStatus.last_error ? 'alert' : 'status'}>
                      {inferenceStatus.last_error || (inferenceStatus.has_frame ? 'Luồng camera đã dừng.' : 'Đang khởi tạo camera và mô hình AI...')}
                    </div>
                  )}
                  {/* Lưới nền */}
                  <div className="pointer-events-none absolute inset-0 hidden bg-gradient-to-t from-slate-950 via-transparent to-black/40 lg:block"></div>
                  <div className="pointer-events-none absolute inset-0 hidden bg-[radial-gradient(#334155_1px,transparent_1px)] opacity-30 [background-size:20px_20px] lg:block"></div>

                </div>
              </div>

              <button
                type="button"
                onClick={closeCameraModal}
                aria-label="Đóng camera toàn màn hình"
                className="absolute right-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-slate-950/70 text-white shadow-lg backdrop-blur lg:hidden"
              >
                <X className="h-5 w-5" />
              </button>
              {cameraNeedsManualLandscape && (
                <p className="absolute inset-x-0 bottom-5 z-20 flex justify-center px-4 landscape:hidden">
                  <span className="rounded-full border border-white/20 bg-slate-950/75 px-4 py-2 text-center text-xs font-medium text-white shadow-lg backdrop-blur">
                    Xoay điện thoại ngang để xem toàn màn hình
                  </span>
                </p>
              )}

              {/* Thông tin cuối cửa sổ */}
              <div className="hidden flex-wrap items-center justify-between gap-3 border-t border-slate-700/80 bg-slate-900 px-5 py-3 text-xs text-slate-300 lg:flex">
                <div className="flex items-center space-x-4">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                    Khỏe mạnh: <strong className="text-white">1,243</strong>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                    Cảnh báo bất thường: <strong className="text-amber-400">2</strong>
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-slate-400">Sử dụng thanh công cụ để phóng to tối đa 300% và soi rõ từng vùng chuồng.</span>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* Hộp thoại thông tin tương tác */}
        {infoModal.isOpen && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
            <div className="bg-[#1e293b] border border-slate-700/80 rounded-2xl max-w-md w-full p-6 shadow-2xl relative flex flex-col items-center text-center transform transition-all scale-100">
              <button 
                onClick={closeInfoModal}
                className="absolute top-4 right-4 text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition"
                title="Đóng"
              >
                <X className="w-5 h-5" />
              </button>

              <div className={`p-4 rounded-full mb-4 ${
                infoModal.type === 'success' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                infoModal.type === 'warning' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                infoModal.type === 'danger' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                'bg-blue-500/20 text-blue-400 border border-blue-500/30'
              }`}>
                {infoModal.type === 'success' ? <CheckCircle2 className="w-10 h-10" /> :
                 infoModal.type === 'warning' ? <AlertTriangle className="w-10 h-10" /> :
                 infoModal.type === 'danger' ? <AlertCircle className="w-10 h-10" /> :
                 <Bell className="w-10 h-10" />}
              </div>

              <h3 className="text-lg font-bold text-white mb-2">{infoModal.title}</h3>
              <p className="text-sm text-slate-300 mb-6 leading-relaxed">
                {infoModal.message}
              </p>

              <button
                onClick={closeInfoModal}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl transition shadow-lg shadow-emerald-900/30 text-sm active:scale-95"
              >
                Xác nhận / Đóng
              </button>
            </div>
          </div>
        )}

      </main>
    </div>
    </PageShell>
  );
}