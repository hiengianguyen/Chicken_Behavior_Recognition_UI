export const DEVICE_CATALOG = [
  { id: 'FAN_01', name: 'Quạt hút thông gió' },
  { id: 'HEATER_01', name: 'Đèn sưởi hồng ngoại Khu A' },
  { id: 'WINDOW_01', name: 'Mô-tơ cửa gió tự động' },
  { id: 'FAN_RELAY_01', name: 'Nguồn MOSFET quạt' },
  { id: 'HEATER_RELAY_01', name: 'Nguồn MOSFET đèn sưởi' }
];

export const DEVICE_NAMES = Object.fromEntries(
  DEVICE_CATALOG.map(({ id, name }) => [id, name])
);
