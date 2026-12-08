export async function requestLandscapeForCamera() {
  if (!window.matchMedia('(max-width: 1023px)').matches) return false;

  const orientation = window.screen.orientation;
  if (typeof orientation?.lock !== 'function') {
    return !window.matchMedia('(orientation: landscape)').matches;
  }

  try {
    await orientation.lock('landscape');
    return false;
  } catch (error) {
    if (error?.name !== 'NotSupportedError') {
      console.warn('Could not lock the camera view to landscape orientation', error);
    }
    return !window.matchMedia('(orientation: landscape)').matches;
  }
}

export function unlockCameraOrientation() {
  const orientation = window.screen.orientation;
  if (typeof orientation?.unlock === 'function') {
    orientation.unlock();
  }
}
