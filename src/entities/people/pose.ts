/** Body language: joint angles for whatever someone is doing. No Three.js here. */

export type Activity =
  | 'walk' | 'jog' | 'push' | 'phone' | 'stand' | 'chat' | 'startled'
  | 'sit' | 'tea' | 'tavla' | 'fishing' | 'photo' | 'pose' | 'jump' | 'work' | 'cane';

/** Angles in radians, turning around the sideways axis; negative swings a limb forwards. */
export interface Pose {
  /** Lifts the whole body, in metres. */
  lift: number;
  lean: number;
  thighL: number;
  thighR: number;
  kneeL: number;
  kneeR: number;
  armL: number;
  armR: number;
  /** Arms away from the body. */
  spreadL: number;
  spreadR: number;
  elbowL: number;
  elbowR: number;
  headTurn: number;
  headNod: number;
}
export type Joint = keyof Pose;

export const REST: Readonly<Pose> = {
  lift: 0, lean: 0, thighL: 0, thighR: 0, kneeL: 0, kneeR: 0, armL: 0.04, armR: 0.04, spreadL: 0.08, spreadR: 0.08,
  elbowL: -0.15, elbowR: -0.15, headTurn: 0, headNod: 0,
};
export const JOINTS = Object.keys(REST) as Joint[];

/** Height of the hips above the ground, standing. */
export const HIP_HEIGHT = 0.88;

/** 0 most of the time, rising to 1 and back once per `period`. */
function nowAndThen(time: number, period: number, share: number): number {
  const at = (((time / period) % 1) + 1) % 1;
  return at < share ? Math.sin((at / share) * Math.PI) : 0;
}

const legs = (phase: number, reach: number, bend: number): Partial<Pose> => ({
  thighL: Math.sin(phase) * reach,
  thighR: -Math.sin(phase) * reach,
  // The knee bends while the leg swings forwards
  kneeL: Math.max(0, -Math.cos(phase)) * bend + 0.06,
  kneeR: Math.max(0, Math.cos(phase)) * bend + 0.06,
  lift: Math.abs(Math.cos(phase)) * 0.03 - 0.015,
});

/** `phase` advances with the distance walked, `time` in seconds; `seat` is the height sat on. */
export function poseFor(activity: Activity, phase: number, time: number, seat = 0.46): Pose {
  const idle = Math.sin(time * 1.3);
  const seated: Partial<Pose> = {
    lift: seat + 0.1 - HIP_HEIGHT, thighL: -1.5, thighR: -1.42, kneeL: 1.45, kneeR: 1.35, armL: -0.1, armR: -0.1, elbowL: -0.85, elbowR: -0.85,
    headTurn: Math.sin(time * 0.35) * 0.5, lean: 0.03 + idle * 0.01,
  };
  switch (activity) {
    case 'walk': {
      const swing = Math.sin(phase);
      return { ...REST, ...legs(phase, 0.5, 0.75), armL: -swing * 0.4, armR: swing * 0.4, elbowL: -0.3, elbowR: -0.3, headTurn: Math.sin(time * 0.4) * 0.15 };
    }
    case 'jog': {
      const swing = Math.sin(phase);
      return { ...REST, ...legs(phase, 0.8, 1.4), lean: 0.12, armL: -swing * 0.75, armR: swing * 0.75, elbowL: -1.6, elbowR: -1.6 };
    }
    case 'push':
      return { ...REST, ...legs(phase, 0.45, 0.7), lean: 0.06, armL: -0.85, armR: -0.85, elbowL: -0.35, elbowR: -0.35, headNod: 0.15 };
    case 'cane':
      return { ...REST, ...legs(phase, 0.32, 0.5), lean: 0.16, armL: -Math.sin(phase) * 0.2, armR: -0.35 + Math.sin(phase) * 0.12, elbowR: -0.35, headNod: 0.1 };
    case 'phone':
      return { ...REST, ...legs(phase, 0.42, 0.65), armL: -Math.sin(phase) * 0.35, armR: -0.75, spreadR: 0.35, elbowR: -2.3, headTurn: -0.12 };
    case 'chat': {
      const talk = nowAndThen(time, 4.6, 0.55);
      return {
        ...REST, armR: -0.5 * talk, elbowR: -0.3 - 1.1 * talk - Math.sin(time * 7) * 0.2 * talk, armL: -0.15 * talk, elbowL: -0.4 - 0.5 * talk,
        headNod: Math.sin(time * 2.1) * 0.06, headTurn: Math.sin(time * 0.7) * 0.25, lift: 0, lean: idle * 0.02,
      };
    }
    case 'startled':
      return { ...REST, armL: -1.5, armR: -1.5, spreadL: 0.5, spreadR: 0.5, elbowL: -0.9, elbowR: -0.9, lean: -0.12, kneeL: 0.15, kneeR: 0.15 };
    case 'sit':
      return { ...REST, ...seated } as Pose;
    case 'tea': {
      const sip = nowAndThen(time, 7.5, 0.3);
      return { ...REST, ...seated, armR: -0.6 - 0.45 * sip, elbowR: -0.85 - 1.35 * sip, headNod: 0.12 * sip } as Pose;
    }
    case 'tavla': {
      const move = nowAndThen(time, 3.4, 0.45);
      return { ...REST, ...seated, lean: 0.24, headTurn: 0, headNod: 0.3, armR: -0.85 - 0.35 * move, elbowR: -0.65 + 0.45 * move } as Pose;
    }
    case 'fishing': {
      const reel = Math.sin(time * 5) * 0.12 * nowAndThen(time, 9, 0.35);
      return { ...REST, armL: -0.75, armR: -0.7, spreadL: -0.12, spreadR: -0.06, elbowL: -0.75 + reel, elbowR: -0.7, headNod: 0.12, headTurn: Math.sin(time * 0.3) * 0.3, lean: 0.04 };
    }
    case 'photo':
      return { ...REST, armL: -1.25, armR: -1.25, spreadL: -0.28, spreadR: -0.28, elbowL: -0.5, elbowR: -0.5, lean: idle * 0.02, kneeL: 0.12, kneeR: 0.12 };
    case 'pose': {
      const wave = nowAndThen(time, 6, 0.5);
      return { ...REST, armL: 0.1, spreadL: 0.75, elbowL: -1.5, armR: -2.5 * wave, spreadR: 0.1 + 0.3 * wave, elbowR: -0.4 + Math.sin(time * 8) * 0.25 * wave, headTurn: 0.1 };
    }
    case 'jump': {
      const hop = Math.abs(Math.sin(time * 5.2));
      return { ...REST, lift: hop * 0.22, armL: -0.4, armR: -0.4, spreadL: 0.7, spreadR: 0.7, elbowL: -0.9 + hop * 0.3, elbowR: -0.9 + hop * 0.3, kneeL: 0.5 * (1 - hop), kneeR: 0.5 * (1 - hop), thighL: -0.3 * (1 - hop), thighR: -0.3 * (1 - hop) };
    }
    case 'work': {
      const heave = Math.sin(time * 2.6) * 0.5 + 0.5;
      return { ...REST, lean: 0.15 + 0.5 * heave, armL: -1.1, armR: -1.1, elbowL: -0.3 - 0.5 * heave, elbowR: -0.3 - 0.5 * heave, kneeL: 0.3 * heave, kneeR: 0.3 * heave };
    }
    case 'stand':
      return { ...REST, headTurn: Math.sin(time * 0.45) * 0.6, lean: idle * 0.015, elbowL: -0.35, elbowR: -0.35 };
  }
}
