/** Poses as directions in body space: x outward from the body's midline, y up, z forward. */
export type V3 = [number, number, number];
export interface Arm { u: V3; f: V3; h?: V3; /** which way the palm faces; down when the forearm is level, otherwise towards the body */ palm?: V3; roll?: number; curl?: number; thumb?: number; shrug?: number }
export interface Leg { t: V3; s: V3; foot?: number; out?: number }
export interface Pose {
  arm?: Arm; armL?: Arm; armR?: Arm; leg?: Leg; legL?: Leg; legR?: Leg;
  spine?: V3; neck?: V3; tilt?: V3; hip?: number; still?: boolean; /** keep these arms while walking */ carry?: boolean;
}
const LEG: Leg = { t: [0.05, -1, 0.02], s: [0.02, -1, -0.03] };
const SIT: Leg = { t: [0.16, -0.12, 1], s: [0.02, -1, 0.04], out: 0.1 };

export const POSES = {
  stand: { arm: { u: [0.13, -1, -0.03], f: [0.05, -1, 0.24], curl: 0.45 }, leg: LEG },
  /** hands shoved in jacket pockets */
  pockets: { arm: { u: [0.24, -1, -0.22], f: [-0.32, -0.72, 0.52], h: [-0.4, -0.9, 0.2], palm: [-0.5, 0, -1], curl: 0.6 }, leg: LEG, spine: [0.03, 0, 0], neck: [0.04, 0, 0] },
  /** one thumb on the belt */
  belt: { armL: { u: [0.36, -1, -0.12], f: [-0.62, -0.62, 0.42], h: [-0.3, -1, 0.1], palm: [-0.7, 0, -1], curl: 0.7 }, armR: { u: [0.14, -1, 0], f: [0.05, -1, 0.3], curl: 0.45 }, legL: { t: [0.12, -1, 0.05], s: [0.05, -1, -0.02] }, legR: LEG, spine: [-0.02, 0.05, 0.02] },
  /** carrying the heater by its handle */
  heater: { armR: { u: [0.16, -1, 0.05], f: [0.1, -1, 0.2], h: [0, -1, 0.05], curl: 1.2 }, armL: { u: [0.2, -1, -0.05], f: [0.05, -1, 0.4], curl: 0.5 }, leg: LEG, spine: [0.04, 0, -0.06], carry: true },
  sledge: { armR: { u: [0.15, -1, 0.1], f: [0.0, -0.9, 0.5], h: [0, -0.8, 0.6], palm: [-1, 0, 0], curl: 1.4 }, armL: { u: [0.2, -1, -0.05], f: [0.05, -1, 0.35], curl: 0.5 }, leg: LEG, spine: [0.05, 0, 0], carry: true },
  /** reaching to something at chest height */
  reach: { armR: { u: [0.12, -0.35, 0.95], f: [-0.05, 0.25, 1], h: [0, 0.2, 1], palm: [-1, -0.5, 0], curl: 0.3 }, armL: { u: [0.13, -1, -0.03], f: [0.05, -1, 0.3], curl: 0.45 }, leg: LEG, spine: [0.08, 0, 0], neck: [0.05, 0, 0] },
  /** hat in both hands */
  hat: { arm: { u: [0.16, -1, 0.05], f: [-0.62, -0.35, 0.72], h: [-0.8, -0.2, 0.5], palm: [0, 0.4, -1], curl: 0.8 }, leg: LEG, spine: [0.07, 0, 0], neck: [0.14, 0, 0] },
  /** forehead near a wall, one palm flat on it */
  wall: { armR: { u: [0.2, 0.1, 1], f: [0, 0.7, 0.8], h: [0, 1, 0.05], palm: [0, 0, 1], curl: 0.05 }, armL: { u: [0.13, -1, 0], f: [0.05, -1, 0.3], curl: 0.45 }, leg: LEG, spine: [0.14, 0, 0], neck: [0.24, 0, 0] },
  sit: { arm: { u: [0.16, -1, 0.22], f: [-0.22, -0.08, 1], h: [-0.2, -0.15, 1], curl: 0.35 }, leg: SIT, hip: -0.44, spine: [0.05, 0, 0] },
  /** at a desk, hands on the edge */
  desk: { arm: { u: [0.2, -0.95, 0.42], f: [-0.28, 0.12, 1], h: [-0.2, -0.05, 1], curl: 0.3 }, leg: SIT, hip: -0.44, spine: [0.1, 0, 0], neck: [0.04, 0, 0] },
  /** elbows on the kitchen table */
  table: { arm: { u: [0.3, -0.72, 0.75], f: [-0.75, 0.12, 0.7], h: [-0.9, 0.05, 0.4], curl: 0.5 }, leg: SIT, hip: -0.44, spine: [0.2, 0, 0], neck: [0.06, 0, 0] },
  /** in a hard chair: straight-backed, hands folded, listening */
  listen: { arm: { u: [0.1, -0.85, 0.5], f: [-0.62, 0.16, 0.8], h: [-0.8, 0.05, 0.5], curl: 0.35 }, leg: { t: [0.03, -0.1, 1], s: [0, -1, 0.02] }, hip: -0.44, spine: [-0.02, 0, 0], neck: [-0.03, 0.12, 0.1], still: true },
  /** video call, phone propped on the counter */
  call: { armL: { u: [0.3, -0.75, 0.6], f: [-0.55, 0.62, 0.45], h: [-0.4, 0.8, 0.1], palm: [-1, 0, -0.4], curl: 0.7 }, armR: { u: [0.22, -0.95, 0.35], f: [-0.7, 0.05, 0.7], curl: 0.4 }, leg: LEG, spine: [0.12, 0, 0] },
  /** on the floor, back against something, one leg out */
  slump: { arm: { u: [0.25, -1, 0.1], f: [0.05, -0.75, 0.6], h: [0, -0.5, 1], curl: 0.4 }, legL: { t: [0.14, 0.1, 1], s: [0.02, -0.12, 1], foot: -0.9 }, legR: { t: [0.2, 0.75, 1], s: [0.0, -1, 0.5] }, hip: -0.8, spine: [-0.14, 0, 0.05], neck: [0.3, 0, 0.1] },
  /** down beside somebody on the floor */
  kneel: { armL: { u: [0.2, -0.8, 0.6], f: [-0.1, -0.5, 1], curl: 0.3 }, armR: { u: [0.2, -0.8, 0.6], f: [-0.1, -0.5, 1], curl: 0.3 }, legL: { t: [0.1, -0.15, 1], s: [0, -1, 0] }, legR: { t: [0.1, -1, 0.15], s: [0, -0.1, -1], foot: 1.0 }, hip: -0.45, spine: [0.3, 0, 0], neck: [0.1, 0, 0] },
  mouth: { armR: { u: [0.3, -0.72, 0.6], f: [-0.62, 1.0, 0.18], h: [-0.7, 0.55, -0.15], palm: [0, 0.1, -1], curl: 0.35 }, armL: { u: [0.22, -0.95, 0.35], f: [-0.6, 0.05, 0.8], curl: 0.4 }, leg: LEG, spine: [0.1, 0, 0] },
  /** seated, turned to the next console */
  aside: { arm: { u: [0.18, -1, 0.25], f: [-0.15, -0.12, 1], h: [-0.1, -0.2, 1], curl: 0.35 }, leg: SIT, hip: -0.44, spine: [0.04, 0.35, 0] },
} satisfies Record<string, Pose>;
