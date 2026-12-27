import * as THREE from 'three';
import { districtAt } from './world/zones';
import './styles.css';
import './ui/mainMenu.css';
import type { BoxCollider, GameMode, Heading, LandmarkInfo } from './types';
import { missions as missionData, models, views } from './data/city';
import type { ShotView } from './data/city/types';
import { createBackdrop } from './world/backdrop';
import { buildMersinStreet } from './world/mersinStreet';
import { resolvePlacement } from './world/layout';
import { COAST } from './world/roadNetwork';
import { keepCameraClear } from './systems/underpassCamera';
import { buildParkedCars } from './world/parkedCars';
import { PlayerController } from './entities/player';
import { CarEntry } from './entities/carEntry';
import { CarEntity } from './entities/car';
import { buildDrivenVehicle } from './entities/drivenVehicle';
import { StreetCars, type CarChoice } from './entities/streetCars';
import { DEFAULT_CHARACTER } from './systems/character';
import { InputManager } from './systems/input';
import { setLanguage, text, type Language } from './systems/language';
import { GameAudio } from './systems/audio';
import { Navigator, streetDestination, type Destination } from './systems/navigation';
import { Missions, type MissionEvent } from './systems/missions';
import { buyFood, foodOffer } from './systems/foodSale';
import { isRepairPlace, repairPrice } from './systems/garage';
import { SaveStore } from './systems/saveGame';
import { SettingsStore } from './systems/settings';
import { PictureFinisher } from './systems/picture';
import { Reflections } from './systems/reflections';
import { TitleCamera } from './systems/titleCamera';
import { formatMoney, rewardFor, Wallet } from './systems/wallet';
import { circlesTouch, isCircleClear } from './systems/collision';
import { EARSHOT, SpeechBubbles } from './systems/speech';
import { VENDORS } from './world/vendors';
import { foodPlaceAt } from './world/foodPlaces';
import { isOpenWater } from './world/openWater';
import { takeBoat } from './world/castleBoat';
import { isRoofLevel, takeElevator } from './world/rooftop';
import { isPhoneOrTablet, readDeviceTraits } from './systems/device';
import { Daylight } from './systems/daylight';
import { DeathScreen } from './ui/deathScreen';
import { GameHud } from './ui/hud';
import { MainMenu } from './ui/mainMenu';
import { DistrictTitle } from './ui/districtTitle';
import { MissionPanel } from './ui/missionPanel';
import { WalletPanel } from './ui/walletPanel';
import { showMobileNotice } from './ui/mobileNotice';
import type { TimeOfDay } from './world/night';
import { MissionObjects } from './world/missionObjects';
import { PedestrianSystem } from './entities/pedestrians';
import { CyclistSystem } from './entities/cyclists';
import { RouteGuide } from './entities/routeGuide';
import { TrafficSystem } from './entities/traffic';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addInstancedModelPlacements, placementCollider, replaceTransmissiveGlass, type ModelPlacement } from './world/instancing';

function getHeading(yaw: number): Heading {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const angle = Math.atan2(fx, -fz);
  const deg = ((angle * 180) / Math.PI + 360) % 360;
  if (deg >= 337.5 || deg < 22.5) return 'N';
  if (deg < 67.5) return 'NE';
  if (deg < 112.5) return 'E';
  if (deg < 157.5) return 'SE';
  if (deg < 202.5) return 'S';
  if (deg < 247.5) return 'SW';
  if (deg < 292.5) return 'W';
  return 'NW';
}

/** Seconds between driving into the water and starting again. */
const DEATH_SECONDS = 3;
/** The game is also saved whenever something is earned or paid, and when the page is left. */
const SAVE_SECONDS = 10;
/** How long the camera takes to settle behind a car that was just entered. */
const GLIDE_SECONDS = 1.3;
/** From this damage on the engine smokes. */
const SMOKING = 1;

const removeLoadingScreen = (): void => document.getElementById('loading')?.remove();

function bootstrap(): void {
  const container = document.getElementById('app')!;

  // Renderer
  const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
  // Asking the graphics card for errors after every shader makes the start wait for it
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Shadow map re-renders only when the sun focus moves or every few frames
  // (for moving pedestrians/traffic), not unconditionally every frame.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  container.appendChild(renderer.domElement);

  // Scene
  const scene = new THREE.Scene();
  const daylight = new Daylight(scene, renderer);

  // Everything on the horizon travels with the camera
  const backdrop = createBackdrop(renderer, daylight.offset);

  const reflections = new Reflections(scene, renderer, backdrop);
  reflections.show(daylight.time);

  const world = buildMersinStreet(scene);
  scene.add(backdrop.group);
  const parkedCars = new Set(buildParkedCars(scene, world.colliders));
  world.hideWhenFar([...parkedCars]);

  // Ready-made CC0 3D models (Kenney Train Kit + 3DAssets.dev shipyard pack)
  // for the harbour/gar, where procedural boxes read as primitive.
  {
    const loader = new GLTFLoader();
    type LoadedPlacement = { file: string; solid: boolean } & ModelPlacement;
    const placements: LoadedPlacement[] = [];
    for (const model of models.placements) {
      const { x, z, rotY } = resolvePlacement(model);
      for (let i = 0; i < (model.count ?? 1); i++) {
        placements.push({
          file: model.file,
          x: x + i * (model.step ?? 0) * Math.cos(rotY),
          y: model.y,
          z: z - i * (model.step ?? 0) * Math.sin(rotY),
          scale: model.scale,
          rotY,
          solid: model.solid ?? true,
        });
      }
    }
    // Load each file once, clone for every placement
    const byFile = new Map<string, LoadedPlacement[]>();
    for (const pl of placements) {
      const list = byFile.get(pl.file) ?? [];
      list.push(pl);
      byFile.set(pl.file, list);
    }
    const modelRuntime = window as unknown as {
      __modelsLoaded: boolean;
      __modelAssetsSettled: boolean;
      __modelLoadErrors: string[];
    };
    modelRuntime.__modelsLoaded = false;
    modelRuntime.__modelAssetsSettled = false;
    modelRuntime.__modelLoadErrors = [];
    let loaded = 0;
    const done = (file: string, error?: unknown): void => {
      if (error !== undefined) {
        // eslint-disable-next-line @typescript-eslint/no-base-to-string -- better a vague message than none
        const detail = error instanceof Error ? error.message : String(error);
        modelRuntime.__modelLoadErrors.push(`${file}: ${detail}`);
        console.error(`Failed to load model ${file}: ${detail}`);
      }
      loaded++;
      if (loaded === byFile.size) {
        world.hideWhenFar(scene.children.filter((object) => object.name.startsWith('model-instances') && !parkedCars.has(object)));
        modelRuntime.__modelsLoaded = modelRuntime.__modelLoadErrors.length === 0;
        modelRuntime.__modelAssetsSettled = true;
      }
    };
    for (const [file, list] of byFile) {
      loader.load(
        `models/${file}`,
        (gltf) => {
          try {
            replaceTransmissiveGlass(gltf.scene);
            const bounds = new THREE.Box3().setFromObject(gltf.scene);
            for (const placement of list) {
              if (placement.solid) world.colliders.push(placementCollider(bounds, placement, file));
            }
            const instanced = addInstancedModelPlacements(scene, gltf.scene, list);
            if (!instanced) {
              for (const pl of list) {
                const model = gltf.scene.clone(true);
                model.scale.setScalar(pl.scale);
                model.rotation.y = pl.rotY;
                model.position.set(pl.x, 0, pl.z);
                model.updateMatrixWorld(true);
                const bbox = new THREE.Box3().setFromObject(model);
                model.position.y = pl.y - bbox.min.y;
                model.traverse((obj) => {
                  if (obj instanceof THREE.Mesh) {
                    obj.castShadow = true;
                    obj.receiveShadow = true;
                  }
                });
                scene.add(model);
              }
            }
            done(file);
          } catch (error) {
            done(file, error);
            throw error;
          }
        },
        undefined,
        (error) => done(file, error)
      );
    }
  }

  // In front of the museum, facing it with the six minarets of Muğdat Camii behind, unless another point is chosen on the title screen
  let start = views.startPoints[0];

  const player = new PlayerController();
  scene.add(player.group);

  const car = new CarEntity(scene);
  scene.add(car.group);

  /** Puts the player and the car where the game begins. */
  const placeAtStart = (): void => {
    for (const [who, { x, z, rotDeg }] of [[player, start.player], [car, start.car]] as const) {
      who.position.set(x, world.groundHeightAt(x, z), z);
      who.yaw = THREE.MathUtils.degToRad(rotDeg);
      who.group.position.copy(who.position);
      who.group.rotation.y = who.yaw;
    }
  };
  placeAtStart();

  // City life around the player: people on the pavements and promenade, traffic on the main roads
  const pedestrians = new PedestrianSystem(scene, start.player);
  const cyclists = new CyclistSystem(scene, start.player);
  const traffic = new TrafficSystem(scene, start.player);
  const speech = new SpeechBubbles(scene);
  const isLevel = (y: number) => ({ minY = -Infinity, maxY = Infinity }: BoxCollider): boolean => y >= minY && y <= maxY;
  const streetCars = new StreetCars(scene, car, traffic, (x, z) => world.colliderGrid.near(x, z), world.bounds);
  /** What someone at a point could bump into right now. */
  /** Everything solid around a vehicle. */
  const collidersNear = ({ x, y, z }: { x: number; y: number; z: number }): BoxCollider[] =>
    [...streetCars.getColliders(world.colliderGrid.near(x, z)), ...traffic.getColliders()].filter(isLevel(y));
  /** The same for someone on foot, who fits through gates that are closed to cars. */
  const collidersOnFoot = (at: { x: number; y: number; z: number }): BoxCollider[] => collidersNear(at).filter(({ vehiclesOnly }) => !vehiclesOnly);

  // Camera
  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.25, 1500);
  const picture = new PictureFinisher(renderer, scene, camera);
  let cameraYaw = 0; // 0 looks North (-Z)
  let cameraPitch = 0.26;
  let cameraDist = 7.4;
  const smoothLookAt = new THREE.Vector3();
  const desiredCamPos = new THREE.Vector3();

  /** Moves the camera to its place behind `smoothLookAt` at once. */
  const snapCamera = (): void => {
    camera.position.set(
      smoothLookAt.x + Math.sin(cameraYaw) * cameraDist * Math.cos(cameraPitch),
      smoothLookAt.y + cameraDist * Math.sin(cameraPitch),
      smoothLookAt.z + Math.cos(cameraYaw) * cameraDist * Math.cos(cameraPitch)
    );
  };

  // Systems
  const input = new InputManager(renderer.domElement);
  const audio = new GameAudio();

  const titleCamera = new TitleCamera(views.title, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let mode: GameMode = 'title';
  let mapOpen = false;
  /** A landmark card or the end of the missions covers the screen, and the game waits. */
  let cardOpen = false;
  let landmarkInfoContactId: string | null = null;
  let elapsed = 0;
  /** How much the last crash still shakes the camera, 0 to 1. */
  let shake = 0;
  let frameCount = 0;
  let lastShadowX = Number.POSITIVE_INFINITY;
  let lastShadowZ = Number.POSITIVE_INFINITY;
  let lastTime = performance.now();
  let lastDragTime = -10;

  const setTimeOfDay = (time: TimeOfDay): void => {
    daylight.set(time, world.lamps, backdrop);
    reflections.show(time);
  };

  const navigator = new Navigator();
  const routeGuide = new RouteGuide(scene);

  const saves = new SaveStore();
  const saved = saves.load();
  /** What the player looks like; the character screen begins with the one of the last game. */
  let character = saved?.character ?? DEFAULT_CHARACTER;
  /** Chosen on the title screen; otherwise a saved game goes on at its own time of day. */
  let chosenTime: TimeOfDay | null = null;

  /** When the game left the main menu. */
  let begunAt = 0;

  /** From the title screen into the city. */
  const beginAt = (yaw: number): void => {
    audio.unlock();
    mode = 'foot';
    begunAt = elapsed;
    mapOpen = false;
    camera.fov = 58;
    cameraYaw = yaw;
    cameraPitch = 0.24;
    cameraDist = 7.2;
    smoothLookAt.set(player.position.x, player.position.y + 1.5, player.position.z);
    // The camera glides down from the title screen, but does not fly across the whole city
    if (camera.position.distanceTo(smoothLookAt) > 150) snapCamera();
  };

  const settings = new SettingsStore();
  // Before everyone else who listens, so that they find the new language
  settings.listen(({ language }) => setLanguage(language));
  const toggleSound = (): void => {
    audio.unlock();
    settings.change({ sound: !settings.current.sound });
  };

  const hud = new GameHud(
    container,
    world.mapData,
    toggleSound,
    () => {
      // The start button lies over the minimap, which a double click would open
      if (mode !== 'title' && !cardOpen && elapsed - begunAt > 0.4) mapOpen = !mapOpen;
    },
    () => {
      cardOpen = false;
    },
    {
      setDestination: (destination: Destination | null) => navigator.setDestination(destination),
      goToStreet: (x: number, z: number) => navigator.setDestination(streetDestination(x, z)),
    }
  );

  const menu = new MainMenu(container, settings, views.startPoints, {
    newGame: () => {
      player.dress(character);
      beginAt(THREE.MathUtils.degToRad(start.cameraDeg));
      saveGame();
    },
    continueGame: saved && (() => {
      const { player: at, car: { data, damage, ...spot } } = saved;
      wallet.restore(saved.money);
      walletPanel.sync();
      missions.restore(saved.missions);
      streetCars.clearSpot(spot.x, spot.z, 3);
      car.swap(buildDrivenVehicle(data), spot.x, spot.y, spot.z, spot.yaw, damage);
      car.setDriverVisible(false);
      player.dress(saved.character);
      character = saved.character;
      player.placeAt(at.x, at.y, at.z, at.yaw);
      setTimeOfDay(chosenTime ?? saved.time);
      beginAt(at.yaw + Math.PI);
    }),
    character,
    chooseCharacter: (chosen) => {
      character = chosen;
    },
    chooseStart: (index) => {
      start = views.startPoints[index];
      placeAtStart();
    },
    chooseTime: (time) => {
      chosenTime = time;
      setTimeOfDay(time);
    },
  });

  /** Where the player is, on foot or in the car. */
  const activeSpot = (): [x: number, z: number] => {
    const { x, z } = mode === 'driving' ? car.position : player.position;
    return [x, z];
  };

  const missions = new Missions(missionData, world.landmarkInfos);
  const missionObjects = new MissionObjects(scene, missionData);
  const missionPanel = new MissionPanel(
    hud.hudLayer,
    missions,
    (id) => navigator.setDestination(missions.nextGoal(id, ...activeSpot())),
    () => {
      cardOpen = false;
    }
  );
  const districtTitle = new DistrictTitle(hud.hudLayer);
  const wallet = new Wallet(missionData.startMoney);
  const walletPanel = new WalletPanel(hud.hudLayer, wallet);
  let shownLanguage: Language | null = null;
  settings.listen(({ units, sound, language, graphics }) => {
    picture.setQuality(graphics);
    hud.setUnits(units);
    if (language !== shownLanguage) {
      shownLanguage = language;
      hud.translate();
      missionPanel.translate();
      walletPanel.sync();
    }
    if (audio.muted === sound) audio.toggleMute();
  });
  /** Playing time in seconds once all missions are done, until the last screen is shown. */
  let finaleSeconds: number | null = null;
  const handleMissionEvents = (events: readonly MissionEvent[]): void => {
    if (!events.length) return;
    missionPanel.tell(events);
    for (const event of events) {
      if (event.type === 'raceStarted') navigator.setDestination(event.race.to);
      if (event.type === 'raceWon' || event.type === 'raceFailed') navigator.setDestination(null);
      if (event.type === 'gameDone') finaleSeconds = event.seconds;
      wallet.earn(rewardFor(event, missionData.rewards));
    }
    saveGame();
    const has = (type: MissionEvent['type']): boolean => events.some((event) => event.type === type);
    audio.playJingle(has('raceFailed') ? 'lost' : has('missionDone') || has('raceWon') ? 'won' : 'found');
  };

  const deathScreen = new DeathScreen(container);
  /** Seconds until the game starts again; null while the player lives. */
  let restartIn: number | null = null;

  /** What E does here, if there is a car next to the player. */
  let carChoice: CarChoice | null = null;

  const carEntry = new CarEntry(car, player, { door: () => audio.playDoor(), engine: () => audio.playStarter() });
  /** Seconds in which the camera still moves gently to its place behind the car. */
  let glide = 0;

  const enterCar = (choice: CarChoice): void => {
    const { driver, alarm } = choice.take();
    if (driver) speech.say({ topic: 'driver', x: driver.x, y: driver.y + 1.9, z: driver.z });
    if (alarm) audio.playAlarm();
    carEntry.begin(() => {
      mode = 'driving';
      player.setVisible(false);
      car.setDriverVisible(true);
      // Look around with the mouse and the camera stays there
      lastDragTime = -10;
      glide = GLIDE_SECONDS;
    });
  };

  /** Where the driver stands after getting out. */
  const spotBesideCar = (): THREE.Vector3 => {
    const candidates = car.exits();
    const spot = candidates.find((c) => isCircleClear(c.x, c.z, player.radius, collidersOnFoot(c), world.bounds)) ?? candidates[0];
    return spot.setY(world.groundHeightAt(spot.x, spot.z, spot.y));
  };

  const exitCar = (): void => {
    player.position.copy(spotBesideCar());
    player.yaw = car.yaw;
    player.group.position.copy(player.position);
    player.setVisible(true);
    car.setDriverVisible(false);
    mode = 'foot';
    cameraDist = 7.2;
    carEntry.leave();
    audio.playDoor();
  };

  let saveIn = SAVE_SECONDS;
  const saveGame = (): void => {
    // Not from the title screen, and not while the car sinks
    if (mode === 'title' || shotActive || restartIn !== null) return;
    saveIn = SAVE_SECONDS;
    const { x, y, z } = mode === 'driving' ? spotBesideCar() : player.position;
    saves.write({
      money: wallet.balance,
      time: daylight.time,
      character,
      missions: missions.progress,
      player: { x, y: world.groundHeightAt(x, z, y), z, yaw: mode === 'driving' ? car.yaw : player.yaw },
      car: { x: car.position.x, y: car.position.y, z: car.position.z, yaw: car.yaw, damage: car.damage, data: car.model.data },
    });
  };
  window.addEventListener('pagehide', saveGame);

  /** Repairs the car if the player asks for it here; returns what to tell about it. */
  const offerRepair = (): string | null => {
    const price = repairPrice(car.damage);
    if (price === 0 || !isRepairPlace(car.position.x, car.position.z)) return null;
    if (Math.abs(car.speed) > 1.5) return text('stopToRepair');
    if (wallet.balance < price) return text('repairTooExpensive', { price: formatMoney(price), money: formatMoney(wallet.balance) });
    if (!input.repairPressed) return text('repairOffer', { price: formatMoney(price) });
    wallet.spend(price);
    car.repair();
    audio.playJingle('found');
    missionPanel.say(text('repaired', { price: formatMoney(price) }), 'good');
    saveGame();
    return null;
  };

  /** Sells food to the player on foot if they ask for it here; returns what there is. */
  const offerFood = (): string | null => {
    const place = isRoofLevel(player.position.y) ? null : foodPlaceAt(player.position.x, player.position.z);
    if (!place) return null;
    const number = input.numberPressed(place.sells.length);
    if (number === null) return foodOffer(place);
    const { bought, message } = buyFood(place, number - 1, wallet);
    missionPanel.say(message, bought ? 'good' : 'bad');
    if (!bought) return null;
    audio.playJingle('found');
    speech.say({ topic: 'sold', ...place.seller, y: player.position.y + 2 });
    saveGame();
    return null;
  };

  const resetAll = (): void => {
    restartIn = null;
    carEntry.cancel();
    handleMissionEvents(missions.stopRace());
    missionPanel.closeFinale();
    deathScreen.hide();
    cardOpen = false;
    landmarkInfoContactId = null;
    hud.setLandmarkInfoOpen(false);
    streetCars.reset();
    car.reset();
    car.setDriverVisible(mode === 'driving');
    player.reset();
    placeAtStart();
    player.setVisible(mode === 'foot');
    cameraYaw = mode === 'driving' ? car.yaw + Math.PI : THREE.MathUtils.degToRad(start.cameraDeg);
  };

  /** The car is in the water: let it sink, then start again on foot where the game begins. */
  const drown = (): void => {
    restartIn = DEATH_SECONDS;
    mapOpen = false;
    car.speed = 0;
    car.lateralSpeed = 0;
    audio.playSplash();
    deathScreen.show(text('drowned'));
  };

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    picture.resize();
  });

  const draw = (): void => {
    // Three.js uploads moving instances once per frame number, and a shadow pass uses up the number of
    // the next frame too. Without this, bodies lag behind their heads whenever the shadows are not redrawn.
    renderer.info.render.frame++;
    picture.render(daylight.time);
  };

  let shotActive = false;
  const animateWithShotRef: { current: (now: number) => void } = {
    current: () => undefined,
  };

  // Main animation loop
  const animate = (now: number): void => {
    requestAnimationFrame(animateWithShotRef.current);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;

    const trafficObstacle = mode === 'driving' ? car.position : player.position;
    world.update(elapsed, dt, camera.position, trafficObstacle);
    backdrop.update(elapsed);
    if (daylight.time === 'night') daylight.update(camera.position, mode === 'driving' ? { x: car.position.x, y: car.position.y, z: car.position.z, yaw: car.yaw } : null, traffic.positions);
    const playing = mode !== 'title';
    pedestrians.update(
      dt,
      elapsed,
      {
        x: playing ? trafficObstacle.x : 99999,
        z: playing ? trafficObstacle.z : 99999,
        inCar: mode === 'driving',
        speed: mode === 'driving' ? Math.abs(car.speed) : 0,
      },
      trafficObstacle,
      camera.position,
      [...traffic.workers(elapsed), ...streetCars.people(elapsed)],
      (speaker) => speech.say(speaker)
    );
    // The traffic waits while the player looks at the map
    if (!mapOpen) {
      cyclists.update(dt, playing ? trafficObstacle : null);
      traffic.update(dt, elapsed, trafficObstacle, camera.position, {
        people: pedestrians.positions,
        obstacles: mode === 'driving' ? streetCars.standing : [...streetCars.standing, car.position],
        onHorn: playing
          ? (x, z, intensity) => {
              const d = Math.hypot(x - trafficObstacle.x, z - trafficObstacle.z);
              if (d > 90) return;
              const pan = Math.max(-1, Math.min(1, (x - trafficObstacle.x) / 35));
              audio.playTrafficHorn(intensity * Math.max(0.08, 1 - d / 90), pan);
              if (d < EARSHOT) speech.say({ topic: 'driver', x, y: 1.9, z });
            }
          : undefined,
      });
    }
    if (!cardOpen && !mapOpen) streetCars.update(dt, world.groundHeightAt);
    if (playing && !shotActive) {
      // From inside a car one only hears those who had to jump aside
      speech.update(dt, camera.position, () =>
        // and nobody hears the street from the top of Metropol
        mode === 'driving' || isRoofLevel(player.position.y)
          ? []
          : [
              ...pedestrians.speakers(trafficObstacle, EARSHOT),
              ...VENDORS.filter(({ x, z }) => Math.hypot(x - trafficObstacle.x, z - trafficObstacle.z) < EARSHOT),
            ]
      );
    } else {
      speech.clear();
    }

    if (input.mutePressed) toggleSound();
    if (mode !== 'title' && input.escapePressed) {
      mapOpen = false;
      if (cardOpen) {
        cardOpen = false;
        hud.setLandmarkInfoOpen(false);
        missionPanel.closeFinale();
      }
    }
    if (mode !== 'title' && input.mapPressed && !cardOpen && restartIn === null) {
      mapOpen = !mapOpen;
    }
    if (mode !== 'title' && input.missionsPressed && !mapOpen && !cardOpen) missionPanel.toggleList();
    if (!mapOpen && input.stopNavigationPressed) navigator.setDestination(null);
    if (mode !== 'title' && input.resetPressed) {
      resetAll();
    }

    const pointer = input.consumePointerDeltas();
    if (!mapOpen && !cardOpen && (Math.abs(pointer.dx) > 0 || Math.abs(pointer.dy) > 0)) {
      cameraYaw -= pointer.dx * 0.0055;
      cameraPitch = Math.max(0.08, Math.min(0.88, cameraPitch + pointer.dy * 0.0045));
      lastDragTime = elapsed;
    }
    if (!mapOpen && !cardOpen && Math.abs(pointer.wheel) > 0) {
      cameraDist = Math.max(4.5, Math.min(18.0, cameraDist + pointer.wheel * 0.007));
    }

    if (restartIn !== null) {
      restartIn -= dt;
      car.position.y -= dt * 0.7;
      car.group.position.copy(car.position);
      if (restartIn <= 0) {
        mode = 'foot';
        resetAll();
        smoothLookAt.set(player.position.x, player.position.y + 1.5, player.position.z);
      }
    }

    carChoice = null;

    if (mode === 'title') {
      const { name, fade } = titleCamera.update(elapsed, camera);
      menu.showBackdrop(name, fade, elapsed);
    } else if (mode === 'foot') {
      const carCollider = car.getCollider();

      if (!cardOpen && !mapOpen) {
        car.update({
          dt,
          throttle: 0,
          steer: 0,
          handbrake: false,
          driven: false,
          colliders: collidersNear(car.position),
          bounds: world.bounds,
          groundHeightAt: world.groundHeightAt,
        });
      }

      carEntry.update(mapOpen || cardOpen ? 0 : dt);
      if (!mapOpen && !cardOpen && !carEntry.isActive) {
        player.update({
          dt,
          forwardInput: input.forward,
          rightInput: input.right,
          sprint: input.sprint,
          jumpPressed: input.spacePressed,
          cameraYaw,
          colliders: collidersOnFoot(player.position),
          bounds: world.bounds,
          carCollider,
          groundHeightAt: world.groundHeightAt,
        });
        const arrival = takeElevator(player.position) ?? takeBoat(player.position);
        if (arrival) {
          player.placeAt(arrival.x, arrival.y, arrival.z, arrival.yaw);
          cameraYaw = arrival.yaw + Math.PI;
          cameraPitch = 0.42;
          smoothLookAt.set(arrival.x, arrival.y + 1.55, arrival.z);
          // The camera comes along at once instead of flying up the tower or across the water
          snapCamera();
          audio.playDoor();
        }
      }

      carChoice = carEntry.isActive ? null : streetCars.choose(player.position);
      if (carChoice && !mapOpen && !cardOpen && input.interactPressed) enterCar(carChoice);

      const lookTarget = new THREE.Vector3(
        player.position.x,
        player.position.y + 1.55,
        player.position.z
      );
      smoothLookAt.lerp(lookTarget, Math.min(1, dt * 10));

      const horizDist = Math.cos(cameraPitch) * cameraDist;
      const vertDist = Math.sin(cameraPitch) * cameraDist;
      desiredCamPos.set(
        smoothLookAt.x + Math.sin(cameraYaw) * horizDist,
        smoothLookAt.y + vertDist,
        smoothLookAt.z + Math.cos(cameraYaw) * horizDist
      );
      keepCameraClear(desiredCamPos, player.position, 0.8);
      camera.position.lerp(desiredCamPos, Math.min(1, dt * 10));
      keepCameraClear(camera.position, player.position, 0.6);
      camera.fov += (58 - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
      camera.lookAt(smoothLookAt);
    } else if (mode === 'driving') {
      if (!mapOpen && !cardOpen && restartIn === null) {
        const damageBefore = car.damage;
        car.update({
          dt,
          throttle: input.forward,
          steer: input.right,
          handbrake: input.space,
          driven: true,
          colliders: collidersNear(car.position),
          bounds: world.bounds,
          groundHeightAt: world.groundHeightAt,
          onImpact: ({ strength, side }) => {
            audio.playCrash(strength, -side);
            shake = Math.max(shake, strength);
          },
        });
        if (damageBefore < SMOKING && car.damage >= SMOKING) {
          missionPanel.say(text('smoking'), 'bad');
        }
        if (isOpenWater(car.position.x, car.position.z)) drown();
      }

      player.position.copy(car.position);
      player.yaw = car.yaw;

      if (!mapOpen && !cardOpen && restartIn === null && input.interactPressed) {
        exitCar();
      }

      glide = Math.max(0, glide - dt);
      if (glide > 0) {
        const ease = Math.min(1, dt * 4.5);
        cameraPitch += (0.24 - cameraPitch) * ease;
        cameraDist += (6.2 + car.halfLength * 1.14 - cameraDist) * ease;
      }
      if (elapsed - lastDragTime > 1.35 && (glide > 0 || Math.abs(car.speed) > 0.6)) {
        // Looks where the car is going, so that one sees the slide
        const behindYaw = car.yaw + (car.course - car.yaw) * 0.55 + Math.PI;
        let diff = behindYaw - cameraYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        cameraYaw += diff * Math.min(1, dt * 3.2);
      }

      const lookTarget = new THREE.Vector3(car.position.x, car.position.y + 0.95 + car.halfLength * 0.22, car.position.z);
      smoothLookAt.lerp(lookTarget, Math.min(1, dt * 11));

      const speedNorm = Math.min(1, Math.abs(car.speed) / 30);
      const dynamicDist = cameraDist + speedNorm * 2.2;
      const horizDist = Math.cos(cameraPitch) * dynamicDist;
      const vertDist = Math.sin(cameraPitch) * dynamicDist + 0.6;

      desiredCamPos.set(
        smoothLookAt.x + Math.sin(cameraYaw) * horizDist,
        smoothLookAt.y + vertDist,
        smoothLookAt.z + Math.cos(cameraYaw) * horizDist
      );
      keepCameraClear(desiredCamPos, car.position, 1.2);
      camera.position.lerp(desiredCamPos, Math.min(1, dt * (9 - (glide / GLIDE_SECONDS) * 5.5)));
      keepCameraClear(camera.position, car.position, 1);

      const targetFov = 58 + speedNorm * 14;
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 5);
      camera.updateProjectionMatrix();
      camera.lookAt(smoothLookAt);
      // A crash shakes the picture for a moment, high speed only a little
      shake *= Math.exp(-dt * 5.5);
      const tremble = shake * 0.05 + (car.speed > 25 ? (car.speed - 25) * 0.00006 : 0);
      if (tremble > 0.0001) {
        camera.rotateX(Math.sin(elapsed * 71) * tremble);
        camera.rotateY(Math.sin(elapsed * 57 + 1) * tremble);
        camera.rotateZ(Math.sin(elapsed * 43 + 2) * tremble * 0.7);
      }
    }

    if (mode !== 'title') {
      const activePosition = mode === 'driving' ? car.position : player.position;
      const actorRadius =
        mode === 'driving'
          ? Math.hypot(car.halfWidth, car.halfLength)
          : player.radius;
      let touchingInfo: LandmarkInfo | null = null;
      if (!mapOpen) {
        for (const info of world.landmarkInfos) {
          if (
            circlesTouch(
              activePosition.x,
              activePosition.z,
              actorRadius,
              info.x,
              info.z,
              1.08
            )
          ) {
            touchingInfo = info;
            break;
          }
        }
      }

      if (touchingInfo && landmarkInfoContactId !== touchingInfo.id && !cardOpen) {
        cardOpen = true;
        mapOpen = false;
        hud.setLandmarkInfo(touchingInfo);
        hud.setLandmarkInfoOpen(true);
        handleMissionEvents(missions.visitLandmark(touchingInfo.id));
        if (mode === 'driving') {
          car.speed = 0;
          car.lateralSpeed = 0;
        }
      }
      landmarkInfoContactId = touchingInfo ? touchingInfo.id : null;

      const driving = mode === 'driving';
      const waiting = mapOpen || cardOpen || restartIn !== null;
      const { x, z } = activePosition;
      handleMissionEvents(missions.update({ dt: waiting ? 0 : dt, x, z, radius: driving ? car.halfLength : player.radius, driving, speed: car.speed }));
      if (finaleSeconds !== null && !cardOpen) {
        missionPanel.openFinale(finaleSeconds);
        finaleSeconds = null;
        cardOpen = true;
        mapOpen = false;
      }
      const atStart = missions.startAt(x, z);
      const raceHint = atStart && text(atStart.cargo ? (driving ? 'stopForDelivery' : 'comeByCarForDelivery') : driving ? 'stopForRace' : 'comeByCar');
      const offer = waiting ? null : driving ? (raceHint ? null : offerRepair()) : offerFood();
      missionPanel.update(waiting ? 0 : dt, offer ?? raceHint);
      walletPanel.update(waiting ? 0 : dt, offer !== null);
      districtTitle.update(waiting ? 0 : dt, elapsed, districtAt(x, z));
      saveIn -= dt;
      if (saveIn <= 0) saveGame();
      missionObjects.update(elapsed, missions, camera.position);
    }

    // Keep directional sunlight shadow frustum centered around active player/car!
    const focusX = mode === 'title' ? titleCamera.focus.x : mode === 'driving' ? car.position.x : player.position.x;
    const focusZ = mode === 'title' ? titleCamera.focus.z : mode === 'driving' ? car.position.z : player.position.z;
    const height = mode === 'driving' ? car.position.y : mode === 'title' ? 0 : player.position.y;
    // Up on a roof or in the hills the shadows have to come along
    const focusY = height > 2 ? height : 0;
    daylight.key.target.position.set(focusX, focusY, focusZ);
    daylight.key.position.copy(daylight.key.target.position).add(daylight.offset);
    frameCount++;
    if (
      Math.hypot(focusX - lastShadowX, focusZ - lastShadowZ) > 3 ||
      frameCount % 4 === 0
    ) {
      renderer.shadowMap.needsUpdate = true;
      lastShadowX = focusX;
      lastShadowZ = focusZ;
    }

    // Audio
    const activeX = mode === 'driving' ? car.position.x : player.position.x;
    const activeZ = mode === 'driving' ? car.position.z : player.position.z;
    const seaProximity = Math.max(0, Math.min(1, 1 - (COAST.project(activeX, activeZ).distance - 12) / 85));
    const waitingForPlayer = mapOpen || cardOpen || restartIn !== null;
    audio.update({
      dt,
      // The engine is silent too while the map is open
      inCar: mode === 'driving' && !mapOpen,
      speedKmh: car.speed * 3.6,
      throttle: mapOpen || cardOpen ? 0 : input.forward,
      skid: waitingForPlayer ? 0 : car.skid,
      scraping: waitingForPlayer ? 0 : car.scraping,
      pitch: car.model.mass > 2.5 ? 0.62 : 1,
      horn: !mapOpen && !cardOpen && input.hornDown,
      steps: player.steps,
      sprinting: !mapOpen && !cardOpen && player.isSprinting,
      seaProximity,
    });

    audio.updateCity({ dt, time: elapsed, listener: { x: activeX, z: activeZ }, cameraYaw, inCar: mode === 'driving', cars: mapOpen ? [] : traffic.positions });

    // HUD
    const activeYaw = mode === 'driving' ? car.yaw : player.yaw;
    const guidance = mode === 'title' ? null : navigator.update(dt, activeX, activeZ, activeYaw);
    routeGuide.update(guidance);
    hud.update({
      time: elapsed,
      mode,
      speedKmh: car.getSpeedKmh(),
      gear: car.getGear(),
      carAction: carChoice?.action ?? null,
      muted: audio.muted,
      mapOpen,
      playerX: player.position.x,
      playerZ: player.position.z,
      playerYaw: player.yaw,
      carX: car.position.x,
      carZ: car.position.z,
      carYaw: car.yaw,
      cameraYaw,
      heading: getHeading(activeYaw),
      zoneLabel: world.getZoneLabel(activeX, activeZ),
      guidance,
      missionPins: missions.pins,
    });

    input.endFrame();
    if (!shotActive) {
      backdrop.group.position.set(camera.position.x, camera.position.y * 0.55, camera.position.z);
      draw();
    }
  };

  // Deterministic screenshot views for development (HUD hidden, fixed camera).
  const shotViews: Partial<Record<string, ShotView>> = views.shots;
  const shotName = new URLSearchParams(window.location.search).get('shot');
  let shot = shotName ? shotViews[shotName] : undefined;
  if (shot) {
    mode = 'foot';
    shotActive = true;
    missionObjects.hide();
    menu.close();
    document.body.classList.add('screenshot-mode');
  }
  (window as unknown as { __mersin: unknown }).__mersin = {
    scene,
    camera,
    renderer,
    picture,
    world,
    pedestrians,
    traffic,
    speech,
    missions,
    wallet,
    player,
    car,
    streetCars,
    /** What E does at this moment. */
    carAction: () => carChoice?.action ?? null,
    setTimeOfDay,
    setShot: (name: string): boolean => {
      const view = shotViews[name];
      if (!view) return false;
      shot = view;
      mode = 'foot';
      shotActive = true;
      missionObjects.hide();
      menu.close();
      document.body.classList.add('screenshot-mode');
      return true;
    },
  };

  const shotTarget = new THREE.Vector3();
  const animateWithShot = (now: number): void => {
    animateWithShotRef.current = animateWithShot;
    // Also before the update, which hides what is far from the camera
    if (shot) camera.position.fromArray(shot.cam);
    animate(now);
    if (shot) {
      camera.position.fromArray(shot.cam);
      camera.fov = 55;
      camera.updateProjectionMatrix();
      camera.lookAt(shotTarget.fromArray(shot.look));
      backdrop.group.position.set(camera.position.x, camera.position.y * 0.55, camera.position.z);
      draw();
    }
  };
  animateWithShotRef.current = animateWithShot;
  requestAnimationFrame((now) => {
    animateWithShot(now);
    removeLoadingScreen();
  });
}

// The city is not even built on phones and tablets: it could exhaust their memory
if (isPhoneOrTablet(readDeviceTraits())) {
  removeLoadingScreen();
  showMobileNotice(document.getElementById('app')!);
}
else bootstrap();
