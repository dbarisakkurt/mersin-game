import type { HudSnapshot, LandmarkInfo, LandmarkMarker, MapLayoutData } from '../types';
import type { Destination } from '../systems/navigation';
import { COPYRIGHT_NOTICE, CREDITS_URL } from './copyright';
import { MapView } from './mapView';
import { formatDistance, NavPanel } from './navPanel';
import { drawDestination, drawMissionPins, drawRoute, MISSION_COLORS } from './routeDrawing';

/** Pixels between the middles of two pins on the full map. */
const PIN_SPACING = 20;
const PIN_RADIUS = 7;
const PIN_COLOR = '#ffc94d';
/** Important places that are no landmarks. */
const PLACE_COLOR = '#f1f4f6';
/** How far from a pin a click still means that landmark, in canvas pixels. */
const PIN_REACH = 14;
/** A press that moves further than this drags the map instead of choosing a destination. */
const CLICK_SLOP = 5;
type ToScreen = (wx: number, wz: number) => [number, number];

/** Pixels per metre of the ready-made picture that the minimap shows a part of. */
const MINIMAP_SCALE = 0.72;
/** From this many pixels per metre on, the full map is a street plan with the names of side streets. */
const STREET_SCALE = 0.5;
/** From here on the names of the main roads are shown, and further in those of side streets. */
const MAIN_NAME_SCALE = 0.3;
const STREET_NAME_SCALE = 0.85;
/** Land and sea drawn beyond the edge of the playable map. */
const MAP_MARGIN = 160;

/** Choosing where to go on the full map. */
export interface NavigationActions {
  setDestination: (destination: Destination | null) => void;
  /** Go to the street closest to a point. */
  goToStreet: (x: number, z: number) => void;
}

export class GameHud {
  private root: HTMLElement;
  private titleOverlay: HTMLElement;
  private playButton: HTMLButtonElement;
  /** Everything but the title screen; other panels are added here. */
  public readonly hudLayer: HTMLElement;
  private speedValue: HTMLElement;
  private gearBadge: HTMLElement;
  private speedPanel: HTMLElement;
  private promptPill: HTMLElement;
  private readonly promptText: HTMLElement;
  private controlsList: HTMLElement;
  private zoneEl: HTMLElement;
  private headingEl: HTMLElement;
  private muteBtn: HTMLButtonElement;
  private minimapWrap: HTMLElement;
  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D;
  private mapModal: HTMLElement;
  private landmarkInfoModal: HTMLElement;
  private landmarkInfoKicker: HTMLElement;
  private landmarkInfoTitle: HTMLElement;
  private landmarkInfoBody: HTMLElement;
  private fullMapCanvas: HTMLCanvasElement;
  private fullMapCtx: CanvasRenderingContext2D;

  private mapData: MapLayoutData;
  /** The whole city as the minimap shows it, drawn once and without pins. */
  private minimapPicture: HTMLCanvasElement | null = null;
  private readonly mapView: MapView;
  /** The full map without the player, drawn again when another part comes into view; the route goes between the two. */
  private readonly mapPicture = document.createElement('canvas');
  private readonly mapLabels = document.createElement('canvas');
  private mapPictureKey = '';
  private lastSnap: HudSnapshot | null = null;
  private readonly navPanel: NavPanel;
  private readonly destinationSelect: HTMLSelectElement;
  /** Stands for a spot that was clicked on the map. */
  private readonly streetOption: HTMLOptionElement;
  private readonly routeInfo: HTMLElement;

  constructor(
    container: HTMLElement,
    mapData: MapLayoutData,
    onPlay: () => void,
    onToggleMute: () => void,
    onToggleMap: () => void,
    onCloseLandmarkInfo: () => void,
    private readonly navigation: NavigationActions,
    startNames: readonly string[],
    onChooseStart: (index: number) => void
  ) {
    this.mapData = mapData;

    this.root = document.createElement('div');
    this.root.className = 'game-ui';

    const destinations = [...mapData.landmarks]
      .sort((a, b) => a.name.localeCompare(b.name, 'en'))
      .map(({ id, name }) => `<option value="${id}">${name}</option>`)
      .join('');

    this.root.innerHTML = `
      <div class="title-overlay" data-role="title">
        <div class="title-card">
          <div class="plate-chip">
            <span class="plate-tr">TR</span>
            <span class="plate-num">33 MRS 33</span>
          </div>
          <h1 class="game-title">MERSİN</h1>
          <p class="game-subtitle">Yenişehir • Pozcu • Sahil Yolu • GMK Blv.</p>
          <label class="start-choice">
            <span>Starting point</span>
            <select data-role="start-point">
              ${startNames.map((name, i) => `<option value="${i}">${name}</option>`).join('')}
            </select>
          </label>
          <button class="play-btn" data-role="play">
            <span>PLAY</span>
          </button>
          <div class="title-hints">
            <span><kbd>WASD</kbd> Move / Drive</span>
            <span><kbd>E</kbd> Enter / Exit Car</span>
            <span><kbd>Tab</kbd> City Map</span>
            <span><kbd>Mouse Drag</kbd> Look</span>
          </div>
          <p class="title-disclaimer" data-role="disclaimer">Unofficial amateur game project, not affiliated with the places or businesses shown.</p>
          <p class="title-disclaimer" data-role="map-credit">Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a></p>
          <p class="title-disclaimer" data-role="copyright">${COPYRIGHT_NOTICE} <a href="${CREDITS_URL}" target="_blank" rel="noopener noreferrer">Credits</a></p>
        </div>
      </div>

      <div class="hud-layer hidden" data-role="hud">
        <div class="location-badge">
          <div class="location-top">
            <span class="location-plate">33</span>
            <span class="location-city">MERSİN</span>
          </div>
          <div class="location-sub">
            <span data-role="zone">Sahil Yolu</span>
            <span class="dot">•</span>
            <span data-role="heading">N</span>
          </div>
        </div>

        <button class="mute-btn" data-role="mute" title="Toggle Sound (M)">🔊</button>

        <div class="minimap-wrap" data-role="minimap-wrap" title="Open Full Map (Tab)">
          <canvas width="184" height="184" data-role="minimap"></canvas>
          <div class="minimap-north">N</div>
          <div class="minimap-hint">TAB</div>
        </div>

        <div class="map-modal hidden" data-role="map-modal">
          <div class="map-card">
            <div class="map-header">
              <div>
                <div class="map-title">MERSIN — CITY MAP</div>
                <div class="map-sub">Click the map or choose a place for directions • Scroll to zoom, drag to move • Map data © OpenStreetMap contributors</div>
              </div>
              <div class="map-actions">
                <select data-role="destination" aria-label="Destination">
                  <option value="">Choose a destination…</option>
                  <option value="street" data-role="destination-street" hidden></option>
                  ${destinations}
                </select>
                <button class="map-close" data-role="map-close" aria-label="Close map">✕</button>
              </div>
            </div>
            <div class="map-view">
              <canvas width="1140" height="720" data-role="fullmap"></canvas>
              <div class="map-zoom">
                <button data-role="map-zoom-in" title="Zoom in (+)" aria-label="Zoom in">+</button>
                <button data-role="map-zoom-out" title="Zoom out (−)" aria-label="Zoom out">−</button>
                <button data-role="map-locate" title="Show my position" aria-label="Show my position">◎</button>
                <button data-role="map-reset" title="Whole city (0)" aria-label="Whole city">⤢</button>
              </div>
            </div>
            <div class="map-legend">
              <span><i style="background:${PIN_COLOR}"></i>Landmark</span>
              <span><i style="background:${PLACE_COLOR}"></i>Important place</span>
              <span><i class="race" style="background:${MISSION_COLORS.start}"></i>Race</span>
              <span><i style="background:#4ce0f5"></i>You</span>
              <span><i style="background:#ff4b45"></i>Your car</span>
              <span data-role="route-info"></span>
            </div>
          </div>
        </div>

        <div class="landmark-info-modal hidden" data-role="landmark-info-modal" aria-hidden="true" inert>
          <section class="landmark-info-card" role="dialog" aria-modal="true" aria-labelledby="landmark-info-title">
            <div class="landmark-info-header">
              <div>
                <div class="landmark-info-kicker" data-role="landmark-info-kicker"></div>
                <h2 id="landmark-info-title" data-role="landmark-info-title"></h2>
              </div>
              <button class="map-close" data-role="landmark-info-close" aria-label="Close landmark information">✕</button>
            </div>
            <div data-role="landmark-info-body"></div>
            <div class="landmark-info-hint">Press <kbd>Esc</kbd> or close to return to the city</div>
          </section>
        </div>

        <div class="prompt-pill hidden" data-role="prompt">
          <kbd>E</kbd>
          <span data-role="prompt-text">Enter Car</span>
        </div>

        <div class="right-cluster">
          <div class="speed-panel hidden" data-role="speed-panel">
            <div class="gear-badge" data-role="gear">N</div>
            <div class="speed-readout">
              <span class="speed-val" data-role="speed">0</span>
              <span class="speed-unit">KM/H</span>
            </div>
          </div>
          <div class="controls-bar" data-role="controls"></div>
        </div>
      </div>
    `;

    container.appendChild(this.root);

    this.titleOverlay = this.root.querySelector('[data-role="title"]')!;
    this.playButton = this.root.querySelector('[data-role="play"]')!;
    this.hudLayer = this.root.querySelector('[data-role="hud"]')!;
    this.speedValue = this.root.querySelector('[data-role="speed"]')!;
    this.gearBadge = this.root.querySelector('[data-role="gear"]')!;
    this.speedPanel = this.root.querySelector('[data-role="speed-panel"]')!;
    this.promptPill = this.root.querySelector('[data-role="prompt"]')!;
    this.promptText = this.root.querySelector('[data-role="prompt-text"]')!;
    this.controlsList = this.root.querySelector('[data-role="controls"]')!;
    this.zoneEl = this.root.querySelector('[data-role="zone"]')!;
    this.headingEl = this.root.querySelector('[data-role="heading"]')!;
    this.muteBtn = this.root.querySelector('[data-role="mute"]')!;
    this.minimapWrap = this.root.querySelector('[data-role="minimap-wrap"]')!;
    this.minimapCanvas = this.root.querySelector('[data-role="minimap"]')!;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.mapModal = this.root.querySelector('[data-role="map-modal"]')!;
    this.landmarkInfoModal = this.root.querySelector('[data-role="landmark-info-modal"]')!;
    this.landmarkInfoKicker = this.root.querySelector('[data-role="landmark-info-kicker"]')!;
    this.landmarkInfoTitle = this.root.querySelector('[data-role="landmark-info-title"]')!;
    this.landmarkInfoBody = this.root.querySelector('[data-role="landmark-info-body"]')!;
    this.fullMapCanvas = this.root.querySelector('[data-role="fullmap"]')!;
    this.fullMapCtx = this.fullMapCanvas.getContext('2d')!;
    this.mapView = new MapView(mapData.bounds, this.fullMapCanvas.width, this.fullMapCanvas.height);
    for (const layer of [this.mapPicture, this.mapLabels]) {
      layer.width = this.fullMapCanvas.width;
      layer.height = this.fullMapCanvas.height;
    }
    this.destinationSelect = this.root.querySelector('[data-role="destination"]')!;
    this.streetOption = this.root.querySelector('[data-role="destination-street"]')!;
    this.routeInfo = this.root.querySelector('[data-role="route-info"]')!;
    this.navPanel = new NavPanel(this.hudLayer, () => navigation.setDestination(null));
    this.listenToMap();

    const startSelect = this.root.querySelector<HTMLSelectElement>('[data-role="start-point"]')!;
    startSelect.addEventListener('change', () => onChooseStart(Number(startSelect.value)));
    this.playButton.addEventListener('click', () => {
      // The title only fades out; without this the keys would go on working in it
      startSelect.disabled = true;
      this.playButton.blur();
      onPlay();
    });
    this.muteBtn.addEventListener('click', onToggleMute);
    this.minimapWrap.addEventListener('click', onToggleMap);
    this.root.querySelector('[data-role="map-close"]')!.addEventListener('click', onToggleMap);
    this.root.querySelector('[data-role="landmark-info-close"]')!.addEventListener('click', () => {
      this.setLandmarkInfoOpen(false);
      onCloseLandmarkInfo();
    });
  }

  public setLandmarkInfo(info: LandmarkInfo): void {
    this.landmarkInfoKicker.textContent = info.kicker;
    this.landmarkInfoTitle.textContent = info.name;
    this.landmarkInfoBody.innerHTML = info.paragraphs.map((p) => `<p>${p}</p>`).join('');
  }

  public setLandmarkInfoOpen(open: boolean): void {
    this.landmarkInfoModal.classList.toggle('hidden', !open);
    this.landmarkInfoModal.inert = !open;
    this.landmarkInfoModal.setAttribute('aria-hidden', String(!open));
  }

  public update(snap: HudSnapshot): void {
    const inTitle = snap.mode === 'title';
    this.titleOverlay.classList.toggle('hidden', !inTitle);
    this.hudLayer.classList.toggle('hidden', inTitle);

    if (inTitle) return;

    const driving = snap.mode === 'driving';
    this.speedPanel.classList.toggle('hidden', !driving);
    this.speedValue.textContent = String(snap.speedKmh);
    this.gearBadge.textContent = snap.gear;

    this.promptPill.classList.toggle('hidden', driving || !snap.carAction || snap.mapOpen);
    if (snap.carAction) this.promptText.textContent = snap.carAction === 'steal' ? 'Steal Car' : 'Enter Car';
    this.mapModal.classList.toggle('hidden', !snap.mapOpen);
    // Otherwise the walking keys would go on choosing destinations
    if (!snap.mapOpen && document.activeElement === this.destinationSelect) this.destinationSelect.blur();
    this.navPanel.update(snap.guidance);
    this.showDestination(snap);

    this.zoneEl.textContent = snap.zoneLabel;
    this.headingEl.textContent = snap.headingLabel;
    this.muteBtn.textContent = snap.muted ? '🔇' : '🔊';

    this.controlsList.innerHTML = driving
      ? `<span><kbd>WASD</kbd> Drive</span><span><kbd>Space</kbd> Drift</span><span><kbd>H</kbd> Horn</span><span><kbd>E</kbd> Exit</span><span><kbd>Tab</kbd> Map</span><span><kbd>R</kbd> Reset</span>`
      : `<span><kbd>WASD</kbd> Walk</span><span><kbd>Shift</kbd> Run</span><span><kbd>Space</kbd> Jump</span><span><kbd>E</kbd> Car</span><span><kbd>Tab</kbd> Map</span><span><kbd>R</kbd> Reset</span>`;

    this.lastSnap = snap;
    this.drawMinimap(snap);
    if (snap.mapOpen) {
      this.drawFullMap(snap);
    }
  }

  /** Wheel, dragging, buttons and keys of the full map. */
  private listenToMap(): void {
    const canvas = this.fullMapCanvas;
    /** Canvas pixels per pixel on the page; the map shrinks on small windows. */
    const ratio = (): number => canvas.width / (canvas.getBoundingClientRect().width || canvas.width);
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const { left, top } = canvas.getBoundingClientRect();
      // Mice report big steps, touchpads many small ones, and Firefox counts in lines
      const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 30 : 1;
      const step = Math.max(-120, Math.min(120, event.deltaY * lines * (event.ctrlKey ? 6 : 1)));
      this.mapView.zoomAt(Math.exp(-step * 0.0022), (event.clientX - left) * ratio(), (event.clientY - top) * ratio());
    }, { passive: false });
    let dragged = 0;
    canvas.addEventListener('pointerdown', (event) => {
      dragged = 0;
      canvas.setPointerCapture(event.pointerId);
      canvas.classList.add('dragging');
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!canvas.hasPointerCapture(event.pointerId)) return;
      dragged += Math.hypot(event.movementX, event.movementY);
      this.mapView.pan(event.movementX * ratio(), event.movementY * ratio());
    });
    canvas.addEventListener('click', (event) => {
      if (dragged > CLICK_SLOP) return;
      const { left, top } = canvas.getBoundingClientRect();
      this.chooseSpot((event.clientX - left) * ratio(), (event.clientY - top) * ratio());
    });
    this.destinationSelect.addEventListener('change', () => {
      const landmark = this.mapData.landmarks.find(({ id }) => id === this.destinationSelect.value);
      this.navigation.setDestination(landmark ?? null);
      this.destinationSelect.blur();
    });
    canvas.addEventListener('lostpointercapture', () => canvas.classList.remove('dragging'));

    const zoomIn = (): void => this.mapView.zoomAt(1.6);
    const zoomOut = (): void => this.mapView.zoomAt(1 / 1.6);
    const reset = (): void => this.mapView.reset();
    const locate = (): void => {
      const snap = this.lastSnap;
      if (!snap) return;
      if (snap.mode === 'driving') this.mapView.focus(snap.carX, snap.carZ);
      else this.mapView.focus(snap.playerX, snap.playerZ);
    };
    for (const [role, action] of [['map-zoom-in', zoomIn], ['map-zoom-out', zoomOut], ['map-locate', locate], ['map-reset', reset]] as const) {
      const button = this.root.querySelector<HTMLButtonElement>(`[data-role="${role}"]`)!;
      button.addEventListener('click', () => {
        action();
        // Otherwise the space bar would press it again back in the game
        button.blur();
      });
    }
    // Labels drawn before the web font arrived have to be drawn again
    document.fonts.addEventListener('loadingdone', () => {
      this.mapPictureKey = '';
    });
    window.addEventListener('keydown', ({ key }) => {
      if (!this.lastSnap?.mapOpen) return;
      if (key === '+' || key === '=') zoomIn();
      else if (key === '-') zoomOut();
      else if (key === '0') reset();
    });
  }

  /** A click on the full map: the landmark under the pointer, or else the closest street. */
  private chooseSpot(x: number, y: number): void {
    let best: { pin: LandmarkMarker; distance: number } | null = null;
    for (const [pin, [px, py]] of this.spreadPins(this.mapView.toScreen)) {
      const distance = Math.hypot(px - x, py - y);
      if (distance < (best?.distance ?? PIN_REACH)) best = { pin, distance };
    }
    if (best) this.navigation.setDestination(best.pin);
    else this.navigation.goToStreet(...this.mapView.toWorld(x, y));
  }

  /** Keeps the list and the line below the map in step with the navigation. */
  private showDestination({ guidance }: HudSnapshot): void {
    const { destination } = guidance ?? {};
    const landmark = destination && this.mapData.landmarks.find((candidate) => candidate === destination);
    const value = landmark ? landmark.id : destination ? 'street' : '';
    this.streetOption.hidden = value !== 'street';
    if (value === 'street' && destination && this.streetOption.textContent !== destination.name) this.streetOption.textContent = destination.name;
    if (this.destinationSelect.value !== value && document.activeElement !== this.destinationSelect) this.destinationSelect.value = value;
    const info = guidance ? `Route: ${formatDistance(guidance.remaining)} to ${guidance.destination.name}` : '';
    if (this.routeInfo.textContent !== info) this.routeInfo.textContent = info;
  }

  /** Land, sea, river, parks, streets and buildings, as far as they are on the canvas. */
  private paintCity(ctx: CanvasRenderingContext2D, toScreen: ToScreen, scale: number): void {
    const { bounds, coast, river, parks, paths, buildings } = this.mapData;
    const { width, height } = ctx.canvas;
    const visible = (points: ReadonlyArray<readonly [number, number]>): boolean => {
      let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [wx, wz] of points) {
        const [x, y] = toScreen(wx, wz);
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
      return maxX > -40 && maxY > -40 && minX < width + 40 && minY < height + 40;
    };
    const trace = (points: ReadonlyArray<readonly [number, number]>): void => {
      ctx.beginPath();
      for (const [wx, wz] of points) ctx.lineTo(...toScreen(wx, wz));
    };
    const stroke = (points: ReadonlyArray<readonly [number, number]>, color: string, lineWidth: number): void => {
      trace(points);
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    };
    const box = (area: { x: number; z: number; width: number; depth: number; rotY?: number }, color: string): void => {
      const [x, y] = toScreen(area.x, area.z);
      const reach = Math.hypot(area.width, area.depth) * scale / 2;
      if (x < -reach || y < -reach || x > width + reach || y > height + reach) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-(area.rotY ?? 0));
      ctx.fillStyle = color;
      ctx.fillRect((-area.width * scale) / 2, (-area.depth * scale) / 2, area.width * scale, area.depth * scale);
      ctx.restore();
    };
    ctx.lineJoin = 'round';

    ctx.fillStyle = '#2d373d';
    ctx.fillRect(0, 0, width, height);
    const south = bounds.maxZ + MAP_MARGIN * 4;
    trace([...coast, [coast[coast.length - 1][0], south], [coast[0][0], south]]);
    ctx.fillStyle = '#0f869e';
    ctx.fill();
    stroke(river.points, '#0f869e', Math.max(1.5, river.width * scale));
    for (const park of parks) box(park, '#3f6e3a');

    const wide = scale > STREET_SCALE;
    const shown = paths.filter(({ points }) => visible(points));
    for (const kind of ['runway', 'street', 'main', 'rail'] as const) {
      for (const path of shown) {
        if (path.kind !== kind) continue;
        if (kind === 'rail') stroke(path.points, '#c9b79a', Math.max(1, path.width * scale));
        else if (kind === 'runway') stroke(path.points, '#8b969c', Math.max(3, path.width * scale));
        else if (kind === 'street') stroke(path.points, wide ? '#1b1f23' : '#46525a', Math.max(0.7, path.width * scale));
        else stroke(path.points, wide ? '#1b1f23' : '#d9a441', Math.max(path.divided ? 3 : 2, path.width * scale));
      }
    }
    if (wide) {
      for (const { kind, points, divided } of shown) {
        if (kind !== 'main') continue;
        ctx.setLineDash(divided ? [] : [4, 4]);
        stroke(points, divided ? 'rgba(116, 173, 102, 0.72)' : 'rgba(239, 194, 74, 0.52)', divided ? 2 : 1);
      }
      ctx.setLineDash([]);
    }
    for (const building of buildings) box(building, wide ? '#6c7980' : '#56636b');
  }

  /** The whole city at the scale of the minimap, which shows a part of it. */
  private minimapCity(): HTMLCanvasElement {
    if (this.minimapPicture) return this.minimapPicture;
    const { bounds } = this.mapData;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil((bounds.maxX - bounds.minX + MAP_MARGIN * 2) * MINIMAP_SCALE);
    canvas.height = Math.ceil((bounds.maxZ - bounds.minZ + MAP_MARGIN * 2) * MINIMAP_SCALE);
    this.paintCity(
      canvas.getContext('2d')!,
      (wx, wz) => [(wx - bounds.minX + MAP_MARGIN) * MINIMAP_SCALE, (wz - bounds.minZ + MAP_MARGIN) * MINIMAP_SCALE],
      MINIMAP_SCALE
    );
    this.minimapPicture = canvas;
    return canvas;
  }

  private drawPins(ctx: CanvasRenderingContext2D, toScreen: ToScreen, showLabels: boolean): void {
    const { width, height } = ctx.canvas;
    const onScreen = (x: number, y: number): boolean => x > -20 && y > -20 && x < width + 20 && y < height + 20;

    const spots = showLabels ? this.spreadPins(toScreen) : null;
    for (const pin of this.mapData.landmarks) {
      const [x, y] = spots?.get(pin) ?? toScreen(pin.x, pin.z);
      if (!onScreen(x, y)) continue;
      ctx.beginPath();
      ctx.arc(x, y, showLabels ? PIN_RADIUS : 5.5, 0, Math.PI * 2);
      ctx.fillStyle = pin.kind === 'landmark' ? PIN_COLOR : PLACE_COLOR;
      ctx.fill();
      ctx.strokeStyle = '#10161b';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  /** Pin positions on the full map, nudged apart where places stand close together. */
  private spreadPins(toScreen: ToScreen): Map<LandmarkMarker, [number, number]> {
    const spread = new Map(this.mapData.landmarks.map((pin) => [pin, toScreen(pin.x, pin.z)]));
    const spots = [...spread.values()];
    for (let round = 0; round < 40; round++) {
      spots.forEach((a, i) => {
        for (const b of spots.slice(i + 1)) {
          const dx = b[0] - a[0];
          const dy = b[1] - a[1];
          const distance = Math.hypot(dx, dy) || 0.01;
          const push = (PIN_SPACING - distance) / 2;
          if (push <= 0) continue;
          a[0] -= (dx / distance) * push;
          a[1] -= (dy / distance) * push;
          b[0] += (dx / distance) * push;
          b[1] += (dy / distance) * push;
        }
      });
    }
    return spread;
  }

  private drawFullMapLabels(
    ctx: CanvasRenderingContext2D,
    toScreen: ToScreen,
    width: number,
    height: number
  ): void {
    const pinR = PIN_RADIUS;
    const placed: Array<{ x: number; y: number; w: number; h: number }> = [];
    const overlaps = (
      a: { x: number; y: number; w: number; h: number },
      b: { x: number; y: number; w: number; h: number }
    ): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    const overlapArea = (
      a: { x: number; y: number; w: number; h: number },
      b: { x: number; y: number; w: number; h: number }
    ): number =>
      Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
      Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

    const spots = this.spreadPins(toScreen);
    const spotOf = (pin: LandmarkMarker): [number, number] => spots.get(pin) ?? toScreen(pin.x, pin.z);
    const onScreen = ([x, y]: readonly [number, number]): boolean => x > 0 && y > 0 && x < width && y < height;
    const pins = this.mapData.landmarks.filter((pin) => onScreen(spotOf(pin)));
    for (const lm of pins) {
      const [lx, ly] = spotOf(lm);
      placed.push({ x: lx - pinR - 2, y: ly - pinR - 2, w: pinR * 2 + 4, h: pinR * 2 + 4 });
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const drawOutlined = (text: string, x: number, y: number, fill: string): void => {
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(9, 15, 20, 0.82)';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = fill;
      ctx.fillText(text, x, y);
    };
    // Road names, turned to follow the middle of the road
    const { scale } = this.mapView;
    const sideStreets = scale > STREET_NAME_SCALE;
    ctx.font = `600 ${scale > STREET_SCALE ? 12 : 10}px "Chakra Petch", sans-serif`;
    const named = new Set<string>();
    const roads = this.mapData.paths.filter(({ kind, label }) => label && ((kind === 'main' && scale > MAIN_NAME_SCALE) || (sideStreets && kind === 'street')));
    for (const { kind, label, points } of roads.sort((a, b) => Number(b.kind === 'main') - Number(a.kind === 'main') || b.points.length - a.points.length)) {
      if (!label || named.has(label)) continue;
      const tw = ctx.measureText(label).width;
      // Beside a thin line, on the asphalt of a wide street
      const beside = scale > STREET_SCALE ? 0 : 9;
      const spotAt = (i: number): { x: number; y: number; turn: number; score: number } => {
        const [ax, ay] = toScreen(...points[Math.max(0, i - 2)]);
        const [bx, by] = toScreen(...points[Math.min(points.length - 1, i + 2)]);
        let turn = Math.atan2(by - ay, bx - ax);
        if (Math.abs(turn) > Math.PI / 2) turn += Math.PI;
        const x = (ax + bx) / 2 + Math.sin(turn) * beside;
        const y = (ay + by) / 2 - Math.cos(turn) * beside;
        const w = Math.abs(Math.cos(turn)) * tw + 12;
        const h = Math.abs(Math.sin(turn)) * tw + 12;
        const rect = { x: x - w / 2, y: y - h / 2, w, h };
        return { x, y, turn, score: placed.reduce((sum, other) => sum + overlapArea(rect, other), 0) };
      };
      const candidates = [0.3, 0.42, 0.55, 0.2, 0.68, 0.8, 0.1, 0.9]
        .map((part) => Math.max(1, Math.min(points.length - 1, Math.round(part * (points.length - 1)))));
      // Zoomed in, only a stretch of the road may be left on the map
      const inside = points.flatMap((point, i) => (onScreen(toScreen(...point)) ? [i] : []));
      if (this.mapView.zoom > 1) candidates.push(...[0.5, 0.25, 0.75].flatMap((part) => (inside.length ? [inside[Math.floor(part * inside.length)]] : [])));
      const free = candidates.map(spotAt).filter(({ x, y }) => x > tw / 3 && x < width - tw / 3 && y > 12 && y < height - 12);
      if (free.length === 0) continue;
      const at = free.reduce((best, spot) => (spot.score < best.score ? spot : best));
      if (kind === 'street') {
        const [first, last] = [toScreen(...points[0]), toScreen(...points[points.length - 1])];
        if (at.score > 0 || Math.hypot(last[0] - first[0], last[1] - first[1]) < tw) continue;
      }
      named.add(label);
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.rotate(at.turn);
      drawOutlined(label, 0, 0, 'rgba(255, 232, 185, 0.94)');
      ctx.restore();
      for (let step = -2; step <= 2; step++) {
        placed.push({ x: at.x + Math.cos(at.turn) * step * tw * 0.2 - 10, y: at.y + Math.sin(at.turn) * step * tw * 0.2 - 7, w: 20, h: 14 });
      }
    }
    ctx.font = 'bold 12px "Chakra Petch", sans-serif';
    const seaText = 'M E D I T E R R A N E A N   S E A';
    const seaW = ctx.measureText(seaText).width;
    const seaX = width * 0.62;
    const seaY = height - 17;
    if (this.mapView.zoom === 1) {
      drawOutlined(seaText, seaX, seaY, 'rgba(205, 245, 255, 0.94)');
      placed.push({ x: seaX - seaW / 2 - 4, y: seaY - 10, w: seaW + 8, h: 18 });
    }

    for (const lm of pins) {
      const label = lm.name;
      ctx.font = 'bold 11px "Inter", sans-serif';
      const tw = ctx.measureText(label).width;
      const th = 13;
      const [lx, ly] = spotOf(lm);
      const gap = 7;
      const candidates: Array<[number, number]> = [
        [0, pinR + gap + th / 2],
        [0, -(pinR + gap + th / 2)],
        [pinR + gap + tw / 2, 0],
        [-(pinR + gap + tw / 2), 0],
        [0, pinR + gap + th * 1.9],
        [0, -(pinR + gap + th * 1.9)],
        [pinR + gap + tw / 2, -(pinR + gap + th * 0.65)],
        [pinR + gap + tw / 2, pinR + gap + th * 0.65],
        [-(pinR + gap + tw / 2), -(pinR + gap + th * 0.65)],
        [-(pinR + gap + tw / 2), pinR + gap + th * 0.65],
        [tw / 2, pinR + gap + th / 2],
        [-tw / 2, pinR + gap + th / 2],
        [tw / 2, -(pinR + gap + th / 2)],
        [-tw / 2, -(pinR + gap + th / 2)],
      ];
      let chosen: { x: number; y: number; w: number; h: number } | null = null;
      let bestScore = Number.POSITIVE_INFINITY;
      for (const [ox, oy] of candidates) {
        const rect = {
          x: lx + ox - tw / 2,
          y: ly + oy - th / 2,
          w: tw,
          h: th,
        };
        if (rect.x < 6 || rect.x + rect.w > width - 6 || rect.y < 6 || rect.y + rect.h > height - 6) {
          continue;
        }
        let score = 0;
        placed.forEach((p, i) => {
          // The pins come first in the list; a label must not hide one
          if (overlaps(rect, p)) score += overlapArea(rect, p) * (i < pins.length ? 8 : 1);
        });
        if (score < bestScore) {
          bestScore = score;
          chosen = rect;
          if (score === 0) break;
        }
      }
      if (!chosen) {
        const x = Math.max(8, Math.min(width - 8 - tw, lx - tw / 2));
        const y = Math.max(6, Math.min(height - 20, ly + pinR + gap));
        chosen = { x, y, w: tw, h: th };
      }
      drawOutlined(label, chosen.x + chosen.w / 2, chosen.y + chosen.h / 2, '#fff5e3');
      placed.push({ x: chosen.x - 2, y: chosen.y - 2, w: chosen.w + 4, h: chosen.h + 4 });
    }
  }

  private drawMinimap(snap: HudSnapshot): void {
    const ctx = this.minimapCtx;
    const size = this.minimapCanvas.width;
    const half = size / 2;
    const scale = MINIMAP_SCALE;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    const centerX = snap.mode === 'driving' ? snap.carX : snap.playerX;
    const centerZ = snap.mode === 'driving' ? snap.carZ : snap.playerZ;
    const toScreen = (wx: number, wz: number): [number, number] => [
      half + (wx - centerX) * scale,
      half + (wz - centerZ) * scale,
    ];

    ctx.fillStyle = '#2d373d';
    ctx.fillRect(0, 0, size, size);
    const { bounds } = this.mapData;
    ctx.drawImage(this.minimapCity(), ...toScreen(bounds.minX - MAP_MARGIN, bounds.minZ - MAP_MARGIN));
    if (snap.guidance) drawRoute(ctx, toScreen, snap.guidance, 5);
    this.drawPins(ctx, toScreen, false);
    drawMissionPins(ctx, toScreen, snap.missionPins, 9);
    if (snap.guidance) {
      // Beyond the edge the pin shows the direction
      const { x, z } = snap.guidance.destination;
      const [dx, dy] = [(x - centerX) * scale, (z - centerZ) * scale];
      const shrink = Math.min(1, (half - 20) / (Math.hypot(dx, dy) || 1));
      drawDestination(ctx, half + dx * shrink, half + dy * shrink, 6);
    }

    // Car blip when on foot
    if (snap.mode === 'foot') {
      const [cx, cz] = toScreen(snap.carX, snap.carZ);
      ctx.save();
      ctx.translate(cx, cz);
      ctx.rotate(-snap.carYaw + Math.PI);
      ctx.fillStyle = '#ff4b45';
      ctx.fillRect(-3.5, -5.5, 7, 11);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.strokeRect(-3.5, -5.5, 7, 11);
      ctx.restore();
    }

    // Active arrow at center
    ctx.save();
    ctx.translate(half, half);
    const activeYaw = snap.mode === 'driving' ? snap.carYaw : snap.playerYaw;
    ctx.rotate(-activeYaw + Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 4);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fillStyle = snap.mode === 'driving' ? '#ffcf54' : '#4ce0f5';
    ctx.fill();
    ctx.strokeStyle = '#0f1417';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private drawFullMap(snap: HudSnapshot): void {
    const ctx = this.fullMapCtx;
    const { toScreen, scale, width, height } = this.mapView;
    if (this.mapPictureKey !== this.mapView.key) {
      this.mapPictureKey = this.mapView.key;
      this.paintCity(this.mapPicture.getContext('2d')!, toScreen, scale);
      const labels = this.mapLabels.getContext('2d')!;
      labels.clearRect(0, 0, width, height);
      this.drawPins(labels, toScreen, true);
      this.drawFullMapLabels(labels, toScreen, width, height);
    }
    ctx.drawImage(this.mapPicture, 0, 0);
    if (snap.guidance) drawRoute(ctx, toScreen, snap.guidance, 4);
    ctx.drawImage(this.mapLabels, 0, 0);
    drawMissionPins(ctx, toScreen, snap.missionPins, 10);
    if (snap.guidance) {
      const { destination } = snap.guidance;
      const pin = this.mapData.landmarks.find((candidate) => candidate === destination);
      const [x, y] = (pin && this.spreadPins(toScreen).get(pin)) ?? toScreen(destination.x, destination.z);
      drawDestination(ctx, x, y, 8);
    }

    // Car icon if on foot
    if (snap.mode === 'foot') {
      const [cx, cz] = toScreen(snap.carX, snap.carZ);
      ctx.save();
      ctx.translate(cx, cz);
      ctx.rotate(-snap.carYaw + Math.PI);
      ctx.fillStyle = '#ff4b45';
      ctx.fillRect(-4.5, -7.5, 9, 15);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-4.5, -7.5, 9, 15);
      ctx.restore();
    }

    // Player / Active Car Arrow
    const px = snap.mode === 'driving' ? snap.carX : snap.playerX;
    const pz = snap.mode === 'driving' ? snap.carZ : snap.playerZ;
    const activeYaw = snap.mode === 'driving' ? snap.carYaw : snap.playerYaw;
    const [sx, sz] = toScreen(px, pz);
    ctx.save();
    ctx.translate(sx, sz);
    ctx.rotate(-activeYaw + Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4.5);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fillStyle = snap.mode === 'driving' ? '#ffcf54' : '#4ce0f5';
    ctx.fill();
    ctx.strokeStyle = '#0f1417';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }
}
