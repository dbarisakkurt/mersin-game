/** Students playing football on the pitch of İçel Anadolu Lisesi. */
import { sites } from '../../data/city';
import { PITCH } from '../../world/items/icelLisesiGrounds';
import { toWorld } from '../../world/plots';
import type { Speaker } from '../pedestrians';
import type { Figure } from './crowd';
import { createLook, type Look } from './look';
import { poseFor } from './pose';

/** Only drawn this close to the camera. */
const VIEW = 130;
/** Top of the turf. */
const TURF = 0.155;
/** Radians of the running movement per metre. */
const STRIDE = 3;
const SHIRTS = [0xd8322b, 0x1f5f92] as const;

interface Runner {
  /** Middle and half the size of the loop, along (x) and across (z) the pitch. */
  readonly x: number;
  readonly z: number;
  readonly a: number;
  readonly b: number;
  /** Metres per second; negative runs the other way round. */
  readonly speed: number;
}

/** Each keeps to their own part of the pitch, so nobody runs into anybody. */
const RUNNERS: readonly Runner[] = [
  { x: -8.5, z: -5, a: 5, b: 3, speed: 2.7 },
  { x: -8, z: 5, a: 4.5, b: 3.2, speed: -2.4 },
  { x: 8.5, z: -5, a: 4.8, b: 3.2, speed: -2.9 },
  { x: 8.5, z: 5, a: 5, b: 2.8, speed: 2.5 },
];
/** Both goalkeepers, and one with the ball at the centre spot. */
const STANDING = [{ x: -PITCH.length / 2 + 4.2, z: 0, yaw: Math.PI / 2 }, { x: PITCH.length / 2 - 4.2, z: 0, yaw: -Math.PI / 2 }, { x: 0.7, z: 0.8, yaw: Math.PI / 2 }] as const;

/** School trousers or skirt, a team shirt and no school bag. */
function playerLook(i: number): Look {
  const look = createLook('student', i * 29 + 7);
  return { ...look, top: SHIRTS[i % 2], backpack: undefined };
}
const LOOKS = [...RUNNERS, ...STANDING].map((_, i) => playerLook(i));
/** The boy with the ball, who has something to say. */
const talker = STANDING[2];
const talkerLook = LOOKS[RUNNERS.length + 2];
Object.assign(talkerLook, { hairStyle: 'short', skirt: undefined, shin: talkerLook.legs } satisfies Partial<Look>);

const school = sites.find(({ type }) => type === 'icelLisesi');
const pitch = school && (() => {
  const rotY = (school.rotDeg * Math.PI) / 180;
  return { ...toWorld({ x: school.x, z: school.z, rotY }, PITCH.x, PITCH.z), rotY: rotY + PITCH.rotY };
})();

export const PITCH_SPEAKER: Speaker | undefined = pitch && { ...toWorld(pitch, talker.x, talker.z), y: TURF + 2.05 * talkerLook.scale, topic: 'football' };

/** Everybody on the pitch at this moment, or nobody when the camera is far away. */
export function pitchPlayers(camera: { x: number; z: number }, time: number): Figure[] {
  if (!pitch || Math.hypot(camera.x - pitch.x, camera.z - pitch.z) > VIEW) return [];
  const running = RUNNERS.map(({ x, z, a, b, speed }, i): Figure => {
    const radius = (a + b) / 2;
    const angle = (time * speed) / radius + i;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const direction = Math.sign(speed);
    return {
      ...toWorld(pitch, x + a * cos, z + b * sin), y: TURF, yaw: pitch.rotY + Math.atan2(-a * sin * direction, b * cos * direction),
      look: LOOKS[i], pose: poseFor('jog', time * Math.abs(speed) * STRIDE + i, time),
    };
  });
  const standing = STANDING.map(({ x, z, yaw }, i): Figure => ({
    ...toWorld(pitch, x, z), y: TURF, yaw: pitch.rotY + yaw, look: LOOKS[RUNNERS.length + i], pose: poseFor('stand', 0, time + i * 3.7),
  }));
  return [...running, ...standing];
}
