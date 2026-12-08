import React from 'react';
import {
  ArrowRight, CalendarClock, Clock3, Fan, Flame, Lightbulb, PanelsTopLeft,
  Thermometer, ToggleLeft, Utensils, Wind
} from 'lucide-react';
import { DEVICE_NAMES } from './deviceCatalog';
import { saveRecord } from '../src/api.js';

const FEED_DURATION_OPTIONS = [
  { seconds: 10, amountKg: 1 },
  { seconds: 20, amountKg: 2 },
  { seconds: 30, amountKg: 3 },
  { seconds: 60, amountKg: 6 }
];

export default function DeviceControls({
  rules,
  fanOn,
  setFanOn,
  fanPower,
  onFanPowerChange,
  fanRelayOn,
  setFanRelayOn,
  windowPercent,
  onWindowPositionChange,
  heaterOn,
  setHeaterOn,
  heaterPower,
  onHeaterPowerChange,
  heaterRelayOn,
  setHeaterRelayOn,
  mistOn,
  setMistOn,
  lightOn,
  setLightOn,
  feederOn,
  onDispenseFeed,
  onStopDispenseFeed,
  feedDispensing,
  feedMessage,
  onNavigate
}) {
  const sortedRules = [...rules].sort((first, second) => Number(second.enabled) - Number(first.enabled));
  const [saveMessage, setSaveMessage] = React.useState('');
  const [selectedFeedDuration, setSelectedFeedDuration] = React.useState('');
  const [feedSelectionError, setFeedSelectionError] = React.useState('');
  const [pendingRelayOff, setPendingRelayOff] = React.useState(null);
  const cancelRelayOffRef = React.useRef(null);

  React.useEffect(() => {
    if (!pendingRelayOff) return undefined;
    cancelRelayOffRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setPendingRelayOff(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingRelayOff]);

  const persistDevice = async (record) => {
    try {
      const result = await saveRecord('devices', record.id, {
        ...record,
        updatedAt: new Date().toISOString()
      });
      setSaveMessage(result.control_error
        ? `Đã lưu Firestore nhưng ESP32 chưa nhận lệnh: ${result.control_error}`
        : 'Đã lưu trạng thái thiết bị.');
    } catch (error) {
      setSaveMessage(`Không lưu được trạng thái thiết bị vào Firestore: ${error.message}`);
    }
  };

  const setRelayPower = (relay, enabled) => {
    relay.setEnabled(enabled);
    persistDevice({
      id: relay.id,
      deviceId: relay.id,
      name: relay.name,
      category: 'Nguồn MOSFET 12V',
      enabled,
      stateText: enabled ? 'Đã cấp nguồn 12V' : 'Đã ngắt nguồn 12V',
      controlSource: 'manual'
    });
  };

  const handleRelayChange = (relay, enabled) => {
    if (!enabled) {
      setPendingRelayOff(relay);
      return;
    }
    setRelayPower(relay, true);
  };

  const confirmRelayOff = () => {
    if (!pendingRelayOff) return;
    setRelayPower(pendingRelayOff, false);
    setPendingRelayOff(null);
  };

  return (
    <main className="page-gutters min-h-screen bg-[#0f172a] text-slate-100">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <header className="flex flex-col gap-4 border-b border-slate-700/60 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase text-emerald-400">Vận hành trang trại</p>
            <h1 className="text-2xl font-bold text-white">Điều khiển thiết bị</h1>
            <p className="mt-1 text-sm text-slate-400">Theo dõi trạng thái và điều khiển thiết bị trong chuồng</p>
          </div>
          <div className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-700/60 bg-[#172033] px-3 py-2 text-xs text-slate-300">
            <ToggleLeft className="h-4 w-4 text-emerald-300" />
            {sortedRules.filter((rule) => rule.enabled).length} luật đang hoạt động
          </div>
        </header>

        <section aria-label="Thiết bị trong trang trại" className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <DeviceCard
            title="Quạt hút thông gió"
            subtitle="Làm mát và thông gió"
            icon={Fan}
            accent="cyan"
            enabled={fanOn}
            onChange={setFanOn}
            stateText={fanOn ? `Đang chạy · ${fanPower}%` : 'Đang tắt · 0%'}
            detail="Điều chỉnh PWM thủ công hoặc theo luật/lịch"
            deviceIds={['FAN_01']}
            rules={rules}
            onPersist={persistDevice}
            powerControl={{ value: fanPower, onChange: onFanPowerChange }}
            relayControl={{
              enabled: fanRelayOn,
              onChange: (enabled) => handleRelayChange({
                id: 'FAN_RELAY_01',
                name: 'Nguồn MOSFET quạt',
                setEnabled: setFanRelayOn
              }, enabled)
            }}
          />
          <DeviceCard
            title="Đèn sưởi hồng ngoại"
            subtitle="Sưởi ấm"
            icon={Flame}
            accent="amber"
            enabled={heaterOn}
            onChange={setHeaterOn}
            stateText={heaterOn ? `Đang sưởi · ${heaterPower}%` : 'Đang tắt · 0%'}
            detail="Điều chỉnh PWM thủ công hoặc theo luật/lịch"
            deviceIds={['HEATER_01']}
            rules={rules}
            onPersist={persistDevice}
            powerControl={{ value: heaterPower, onChange: onHeaterPowerChange }}
            relayControl={{
              enabled: heaterRelayOn,
              onChange: (enabled) => handleRelayChange({
                id: 'HEATER_RELAY_01',
                name: 'Nguồn MOSFET đèn sưởi',
                setEnabled: setHeaterRelayOn
              }, enabled)
            }}
          />
          <DeviceCard
            title="Máy bơm phun sương làm mát"
            subtitle="Làm mát chuồng nuôi"
            icon={Wind}
            accent="blue"
            enabled={mistOn}
            onChange={setMistOn}
            stateText={mistOn ? 'Đang bật' : 'Đang tắt'}
            detail="Điều khiển theo luật cảm biến"
            deviceIds={['MIST_01']}
            rules={rules}
            onPersist={persistDevice}
          />
          <DeviceCard
            title="Hệ thống chiếu sáng LED"
            subtitle="Chiếu sáng chuồng nuôi"
            icon={Lightbulb}
            accent="amber"
            enabled={lightOn}
            onChange={setLightOn}
            stateText={lightOn ? 'Đang bật' : 'Đang tắt'}
            detail="Điều khiển theo luật cảm biến hoặc lịch"
            deviceIds={['LIGHT_01']}
            rules={rules}
            onPersist={persistDevice}
          />
          <DeviceCard
            title="Mô-tơ cửa gió tự động"
            subtitle="Hai servo đồng bộ"
            icon={PanelsTopLeft}
            accent="blue"
            enabled={windowPercent > 0}
            stateText={windowPercent === 0 ? 'Đóng · 0%' : windowPercent === 50 ? 'Vừa mở · 50%' : `Mở · ${windowPercent}%`}
            detail="Điều khiển thủ công hoặc theo lịch trình"
            deviceIds={['WINDOW_01']}
            rules={rules}
            onPersist={persistDevice}
            positionControl={{
              value: windowPercent,
              onChange: (power) => persistDevice(onWindowPositionChange(power))
            }}
          />
          <DeviceCard
            title="Máng cho ăn tự động"
            subtitle="Xả cám theo thời lượng"
            icon={Utensils}
            accent="amber"
            enabled={feederOn}
            stateText={feederOn ? 'Đang bật' : 'Đang tắt'}
            detail="Điều khiển theo lịch hoặc quy tắc tự động"
            deviceIds={['FEEDER_01']}
            rules={rules}
            onPersist={persistDevice}
            actionOptions={FEED_DURATION_OPTIONS}
            selectedActionValue={selectedFeedDuration}
            onActionSelect={(value) => {
              setSelectedFeedDuration(value);
              setFeedSelectionError('');
            }}
            actionDisabled={feedDispensing}
            onToggle={(nextEnabled) => {
              if (nextEnabled) {
                const option = FEED_DURATION_OPTIONS.find(({ seconds }) => String(seconds) === selectedFeedDuration);
                if (!option) {
                  setFeedSelectionError('Vui lòng chọn thời lượng trước khi bật xả cám.');
                  return;
                }
                onDispenseFeed(option.seconds, option.amountKg);
                return;
              }

              onStopDispenseFeed();
            }}
            actionStatus={feedSelectionError || feedMessage}
          />
        </section>
        {saveMessage && <p role="status" className="-mt-4 text-xs text-slate-400">{saveMessage}</p>}

        {pendingRelayOff && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
            <section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="relay-off-title"
              aria-describedby="relay-off-description"
              className="w-full max-w-md rounded-2xl border border-emerald-500/30 bg-[#172033] p-5 shadow-2xl"
            >
              <h2 id="relay-off-title" className="text-lg font-bold text-emerald-300">Cảnh báo ngắt nguồn 12V</h2>
              <p id="relay-off-description" className="mt-3 text-sm leading-6 text-slate-300">
                Tắt {pendingRelayOff.name} sẽ ngắt nguồn 12V cấp cho MOSFET. Thiết bị sẽ không chạy dù PWM đang bật. Bạn có chắc muốn tiếp tục?
              </p>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  ref={cancelRelayOffRef}
                  type="button"
                  onClick={() => setPendingRelayOff(null)}
                  className="min-h-10 rounded-lg border border-slate-600 px-4 text-sm font-semibold text-slate-200 transition hover:bg-slate-700"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={confirmRelayOff}
                  className="min-h-10 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-500"
                >
                  Ngắt nguồn
                </button>
              </div>
            </section>
          </div>
        )}

        <section className="overflow-hidden rounded-2xl border border-slate-700/60 bg-[#172033] shadow-lg">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/60 px-5 py-4">
            <div>
              <h2 className="font-bold text-white">Quy tắc tự động</h2>
              <p className="mt-1 text-xs text-slate-400">Danh sách đồng bộ với trang quản lý quy tắc</p>
            </div>
            <button type="button" onClick={() => onNavigate('automation')} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-emerald-500/20 px-3 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/10">
              Quản lý quy tắc <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </header>
          {sortedRules.length ? (
            <div className="divide-y divide-slate-800/80">
              {sortedRules.map((rule) => {
                const condition = rule.type === 'SENSOR'
                  ? `${rule.sensorType} ${rule.operator} ${rule.thresholdValue} ${rule.unit}`
                  : `${rule.time}${rule.offTime && rule.targetAction === 'ON' ? ` → ${rule.offTime}` : ''} · ${rule.days?.join(', ') || 'Mỗi ngày'}`;
                const pwmLevel = ['FAN_01', 'HEATER_01'].includes(rule.targetDeviceId)
                  && (rule.targetAction === 'ON' || rule.type === 'SENSOR')
                  ? ` · PWM ${Number(rule.targetPowerPercent ?? 100)}%`
                  : '';
                const RuleIcon = rule.type === 'SENSOR' ? Thermometer : CalendarClock;
                return (
                  <div key={rule.id} className="grid grid-cols-1 gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${rule.enabled ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                        <p className="truncate text-sm font-semibold text-slate-100">{rule.name}</p>
                      </div>
                      <p className="mt-1 pl-4 text-xs text-slate-500">{DEVICE_NAMES[rule.targetDeviceId] || rule.targetDeviceId}</p>
                    </div>
                    <div className="flex min-w-0 items-center gap-2 text-xs text-slate-300">
                      <RuleIcon className="h-4 w-4 shrink-0 text-cyan-300" />
                      <span className="truncate">{condition}</span>
                    </div>
                    <span className={`text-xs font-semibold ${rule.enabled ? 'text-emerald-300' : 'text-slate-500'}`}>
                      {rule.enabled ? 'Đang bật' : 'Đang tắt'} · {rule.targetAction === 'ON' ? 'Bật' : 'Tắt'} thiết bị{pwmLevel}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-slate-400">Chưa có quy tắc tự động nào.</p>
          )}
        </section>
      </div>
    </main>
  );
}

function DeviceCard({ title, subtitle, icon: Icon, accent, enabled, onChange, onToggle, stateText, detail, deviceIds, rules, onPersist, actionOptions, selectedActionValue, onActionSelect, actionDisabled, actionStatus, positionControl, powerControl, relayControl }) {
  const accents = {
    cyan: 'border-cyan-500/20 bg-cyan-500/10 text-cyan-300',
    blue: 'border-blue-500/20 bg-blue-500/10 text-blue-300',
    amber: 'border-amber-500/20 bg-amber-500/10 text-amber-300'
  };
  const attachedRules = rules.filter((rule) => deviceIds.includes(rule.targetDeviceId));
  const automaticRule = attachedRules.find((rule) => rule.enabled);
  const powerSaveTimerRef = React.useRef(null);

  React.useEffect(() => () => window.clearTimeout(powerSaveTimerRef.current), []);

  const handlePowerChange = (value) => {
    const nextRecord = powerControl.onChange(value);
    window.clearTimeout(powerSaveTimerRef.current);
    powerSaveTimerRef.current = window.setTimeout(() => onPersist(nextRecord), 300);
  };

  return (
    <article className="flex min-h-48 flex-col justify-between rounded-2xl border border-slate-700/60 bg-[#1e293b] p-5 shadow-lg">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className={`rounded-xl border p-2.5 ${accents[accent]}`}><Icon className={`h-5 w-5 ${enabled && accent === 'cyan' ? 'animate-spin' : ''}`} /></div>
          <div className="min-w-0">
            <h2 className="truncate font-semibold text-white">{title}</h2>
            <p className="mt-0.5 truncate text-xs text-slate-400">{subtitle}</p>
          </div>
        </div>
        {positionControl || powerControl ? (
          <span className="shrink-0 rounded-md border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-200">
            {(positionControl || powerControl).value}%
          </span>
        ) : <label className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center" title={`Bật/tắt ${title}`}>
          <input type="checkbox" className="peer sr-only" checked={enabled} onChange={(event) => {
            const nextEnabled = event.target.checked;
            if (onToggle) {
              onToggle(nextEnabled);
              return;
            }
            onChange(nextEnabled);
            onPersist({
              id: deviceIds[0], deviceId: deviceIds[0], name: title, category: subtitle,
              enabled: nextEnabled,
              stateText: nextEnabled ? (deviceIds[0] === 'FAN_01' ? 'Đang bật · 100%' : deviceIds[0] === 'WINDOW_01' ? 'Đang mở · 75%' : 'Đang bật') : 'Đang tắt',
              detail, linkedRuleIds: attachedRules.map((rule) => rule.id)
            });
          }} aria-label={`Bật/tắt ${title}`} />
          <span className="absolute inset-0 rounded-full bg-slate-700 transition peer-checked:bg-emerald-600 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-400 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[#1e293b]" />
          <span className="absolute left-1 h-4 w-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
        </label>}
      </div>
      {relayControl && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-slate-700/70 bg-slate-950/50 px-3 py-3">
          <div>
            <p className="text-xs font-semibold text-slate-200">Nguồn MOSFET 12V</p>
            <p className="mt-1 text-[11px] text-slate-400">
              {relayControl.enabled ? 'Đang cấp nguồn' : 'Đang ngắt nguồn'}
            </p>
          </div>
          <label className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center" title={`Bật/tắt nguồn MOSFET ${title}`}>
            <input
              type="checkbox"
              className="peer sr-only"
              checked={relayControl.enabled}
              onChange={(event) => relayControl.onChange(event.target.checked)}
              aria-label={`Bật/tắt nguồn MOSFET ${title}`}
            />
            <span className="absolute inset-0 rounded-full bg-slate-700 transition peer-checked:bg-emerald-600 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-400 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[#1e293b]" />
            <span className="absolute left-1 h-4 w-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
          </label>
        </div>
      )}
      {positionControl && (
        <fieldset className="mt-4">
          <legend className="mb-2 text-xs font-semibold text-slate-300">Độ mở cửa gió</legend>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Chọn độ mở cửa gió">
            {[
              { value: 0, label: 'Đóng' },
              { value: 50, label: 'Vừa' },
              { value: 100, label: 'Mở' }
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={positionControl.value === option.value}
                onClick={() => positionControl.onChange(option.value)}
                className={`min-h-10 rounded-lg border px-2 text-xs font-semibold transition ${positionControl.value === option.value ? 'border-blue-400/50 bg-blue-500/20 text-blue-100' : 'border-slate-700 bg-slate-900/70 text-slate-400 hover:border-slate-500 hover:text-slate-200'}`}
              >
                {option.label}<span className="ml-1 text-[10px] opacity-75">{option.value}%</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {powerControl && (
        <fieldset className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <legend className="text-xs font-semibold text-slate-300">Mức công suất PWM</legend>
            <span className="text-xs font-semibold text-cyan-200">{powerControl.value}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={powerControl.value}
            onChange={(event) => handlePowerChange(Number(event.target.value))}
            className="h-2 w-full cursor-pointer accent-cyan-500"
            aria-label={`Mức công suất PWM ${title}`}
          />
          <div className="mt-1 flex justify-between text-[10px] text-slate-500">
            <span>0% · Tắt</span>
            <span>100%</span>
          </div>
        </fieldset>
      )}
      {actionOptions && (
        <div className="mt-4 space-y-2">
          <label htmlFor="feed-duration" className="block text-xs font-semibold text-slate-300">Thời lượng xả cám</label>
          <select
            id="feed-duration"
            value={selectedActionValue}
            disabled={actionDisabled}
            onChange={(event) => {
              onActionSelect(event.target.value);
            }}
            className="min-h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/30 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <option value="" disabled>{actionDisabled ? 'Đang xả cám...' : 'Chọn thời lượng xả cám'}</option>
            {actionOptions.map(({ seconds, amountKg }) => (
              <option key={seconds} value={seconds}>
                {seconds} giây (ước tính {amountKg} kg)
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-500">Ước tính theo 0,1 kg/giây; lượng thực tế có thể chênh lệch.</p>
          {actionStatus && <p role="status" className="text-xs text-amber-300">{actionStatus}</p>}
        </div>
      )}
      <div className="mt-5 space-y-3 rounded-xl border border-slate-800 bg-slate-950/50 p-3">
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="text-slate-400">Trạng thái</span>
          <span className={`font-semibold ${enabled ? 'text-emerald-300' : 'text-slate-400'}`}>{stateText}</span>
        </div>
        <div className="flex items-start justify-between gap-3 text-xs">
          <span className="shrink-0 text-slate-400">Điều khiển</span>
          <span className="text-right text-slate-300">{automaticRule ? `Tự động · ${automaticRule.type === 'SCHEDULE' ? `${automaticRule.time} hàng ngày` : `${automaticRule.sensorType} ${automaticRule.operator} ${automaticRule.thresholdValue}${automaticRule.unit}`}` : detail}</span>
        </div>
        {attachedRules.length > 0 && <p className="flex items-center gap-1.5 border-t border-slate-800 pt-2 text-[11px] text-slate-500"><Clock3 className="h-3 w-3" /> {attachedRules.length} quy tắc liên kết</p>}
      </div>
    </article>
  );
}