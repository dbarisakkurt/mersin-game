import { describe, expect, it } from 'vitest';
import { isPhoneOrTablet } from '../../src/systems/device';

const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
const ANDROID_TABLET = 'Mozilla/5.0 (Linux; Android 15; SM-X910) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36';

describe('phone and tablet detection', () => {
  it.each([
    ['iPhone', IPHONE, 5, false],
    ['Android tablet', ANDROID_TABLET, 5, false],
    ['Android tablet with a pen', ANDROID_TABLET, 5, true],
    ['iPad, which says it is a Mac', MAC, 5, false],
    ['Android tablet asking for the desktop site', LINUX, 5, false],
    ['Windows tablet without a mouse', WINDOWS, 10, false],
  ])('finds: %s', (_name, userAgent, maxTouchPoints, hasFinePointer) => {
    expect(isPhoneOrTablet({ userAgent, maxTouchPoints, hasFinePointer })).toBe(true);
  });

  it.each([
    ['Mac', MAC, 0, true],
    ['Windows desktop', WINDOWS, 0, true],
    ['Windows laptop with a touch screen', WINDOWS, 10, true],
    ['desktop whose mouse is unplugged', LINUX, 0, false],
  ])('lets play: %s', (_name, userAgent, maxTouchPoints, hasFinePointer) => {
    expect(isPhoneOrTablet({ userAgent, maxTouchPoints, hasFinePointer })).toBe(false);
  });
});
