import React from 'react';
import {
  ArrowRight, CalendarClock, Clock3, Database, Fan, Flame, PanelsTopLeft,
  Thermometer, ToggleLeft
} from 'lucide-react';
import { DEVICE_NAMES } from './deviceCatalog';
import { saveRecord, seedSampleData } from '../src/api.js';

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
  onNavigate
}) {
  const sortedRules = [...rules].sort((first, second) => Number(second.enabled) - Number(first.enabled));
  const [saveMessage, setSaveMessage] = React.useState('');
  const [isSeeding, setIsSeeding] = React.useState(false);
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

  const seedDeviceSampleData = async () => {
    setIsSeeding(true);
    setSaveMessage('');
    try {
      const result = await seedSampleData('devices');
      setSaveMessage(`Đã lưu ${result.items.devices.length} dữ liệu mẫu thiết bị vào Firestore.`);
    } catch (error) {
      setSaveMessage(`Không tạo được dữ liệu mẫu thiết bị: ${error.message}`);
    } finally {
      setIsSeeding(false);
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
          <div className="flex flex-wrap items-center gap-2 self-start">
            <button
              type="button"
              onClick={seedDeviceSampleData}
              disabled={isSeeding}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Database className="h-4 w-4" />
              {isSeeding ? 'Đang tạo dữ liệu mẫu...' : 'Tạo dữ liệu mẫu thiết bị'}
            </button>
            <div className="inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-[#172033] px-3 py-2 text-xs text-slate-300">
              <ToggleLeft className="h-4 w-4 text-emerald-300" />
              {sortedRules.filter((rule) => rule.enabled).length} luật đang hoạt động
            </div>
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
          <MosfetPowerCard
            relays={[
              {
                id: 'FAN_RELAY_01',
                name: 'Nguồn MOSFET quạt',
                label: 'Quạt hút thông gió',
                enabled: fanRelayOn,
                setEnabled: setFanRelayOn
              },
              {
                id: 'HEATER_RELAY_01',
                name: 'Nguồn MOSFET đèn sưởi',
                label: 'Đèn sưởi hồng ngoại',
                enabled: heaterRelayOn,
                setEnabled: setHeaterRelayOn
              }
            ]}
            onChange={handleRelayChange}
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

function DeviceCard({ title, subtitle, icon: Icon, accent, enabled, onChange, stateText, detail, deviceIds, rules, onPersist, positionControl, powerControl }) {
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

function MosfetPowerCard({ relays, onChange }) {
  return (
    <article className="flex min-h-48 flex-col rounded-2xl border border-slate-700/60 bg-[#1e293b] p-5 shadow-lg">
      <div className="flex items-start gap-3">
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-2.5 text-emerald-300">
          <ToggleLeft className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h2 className="font-semibold text-white">Nguồn MOSFET 12V</h2>
          <p className="mt-0.5 text-xs text-slate-400">Cấp nguồn riêng cho từng thiết bị</p>
        </div>
      </div>
      <div className="mt-4 space-y-2">
        {relays.map((relay) => (
          <div key={relay.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-700/70 bg-slate-950/50 px-3 py-3">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-200">{relay.label}</p>
              <p className="mt-1 text-[11px] text-slate-400">
                {relay.enabled ? 'Đang cấp nguồn 12V' : 'Đang ngắt nguồn'}
              </p>
            </div>
            <label className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center" title={`Bật/tắt nguồn MOSFET ${relay.label}`}>
              <input
                type="checkbox"
                className="peer sr-only"
                checked={relay.enabled}
                onChange={(event) => onChange(relay, event.target.checked)}
                aria-label={`Bật/tắt nguồn MOSFET ${relay.label}`}
              />
              <span className="absolute inset-0 rounded-full bg-slate-700 transition peer-checked:bg-emerald-600 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-400 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[#1e293b]" />
              <span className="absolute left-1 h-4 w-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
            </label>
          </div>
        ))}
      </div>
      <p className="mt-auto pt-3 text-[11px] text-slate-400">
        Ngắt nguồn 12V sẽ dừng thiết bị tương ứng, kể cả khi PWM vẫn đang bật.
      </p>
    </article>
  );
}