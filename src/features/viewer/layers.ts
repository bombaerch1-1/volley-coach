/** Gemeinsame Typen für Player und 3D-Bühne (ohne three.js-Abhängigkeit). */
export type CameraPreset = 'auto' | 'trainer' | 'bird' | 'player' | 'free';

export interface Layers {
  paths: boolean;
  ball: boolean;
  zones: boolean;
  view: boolean;
  timing: boolean;
  cues: boolean;
}

export const DEFAULT_LAYERS: Layers = { paths: true, ball: false, zones: true, view: false, timing: true, cues: true };
