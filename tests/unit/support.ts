/** Lets code that paints textures run without a browser. */
import { vi } from 'vitest';

export function stubCanvas(): void {
  const context: unknown = new Proxy(() => undefined, {
    get: (_target, key) => (key === Symbol.toPrimitive ? () => 0 : context),
    apply: () => context,
    set: () => true,
  });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => context }) });
}
