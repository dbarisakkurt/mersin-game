/** What the browser tells about the device; `navigator` has all but the last. */
export interface DeviceTraits {
  userAgent: string;
  maxTouchPoints: number;
  /** Whether any mouse, touchpad or similar is connected. */
  hasFinePointer: boolean;
}

/** Phones and tablets have no keyboard to play with; laptops with a touch screen do. */
export function isPhoneOrTablet({ userAgent, maxTouchPoints, hasFinePointer }: DeviceTraits): boolean {
  if (/Android|iPhone|iPad|iPod|Mobile|Tablet(?! PC)/i.test(userAgent)) return true;
  // iPads call themselves Macs, but no Mac has a touch screen
  if (/Macintosh/.test(userAgent) && maxTouchPoints > 1) return true;
  // Windows tablets, and Android ones asking for the desktop site
  return maxTouchPoints > 0 && !hasFinePointer;
}

export function readDeviceTraits(): DeviceTraits {
  return {
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    hasFinePointer: window.matchMedia('(any-pointer: fine)').matches,
  };
}
