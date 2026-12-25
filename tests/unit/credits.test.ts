import { describe, expect, it } from 'vitest';
import threeLicense from '../../node_modules/three/LICENSE?raw';
import license from '../../LICENSE?raw';
import credits from '../../public/credits.txt?raw';
import { COPYRIGHT_NOTICE } from '../../src/ui/copyright';

describe('credits', () => {
  it('ships the license text of the installed three.js, which the bundle leaves out', () => {
    expect(credits).toContain(threeLicense.trim());
  });

  it('names the sources of the map and the models', () => {
    for (const source of ['OpenStreetMap contributors', 'Kenney', '3DAssets.dev']) expect(credits).toContain(source);
  });

  it('has the same copyright line as the game and the license', () => {
    const line = COPYRIGHT_NOTICE.replace('© ', '');
    expect(credits).toContain(line);
    expect(license).toContain(line);
  });
});
