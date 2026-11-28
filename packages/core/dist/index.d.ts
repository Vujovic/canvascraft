type ImageEncoding = "image/png" | "image/jpeg" | "image/webp";
export declare const paperSizes: {
  readonly A3: {
    readonly size: readonly [297, 420];
    readonly units: "mm";
  };
  readonly A4: {
    readonly size: readonly [210, 297];
    readonly units: "mm";
  };
  readonly A5: {
    readonly size: readonly [148, 210];
    readonly units: "mm";
  };
  readonly A6: {
    readonly size: readonly [105, 148];
    readonly units: "mm";
  };
  readonly letter: {
    readonly size: readonly [8.5, 11];
    readonly units: "in";
  };
  readonly tabloid: {
    readonly size: readonly [11, 17];
    readonly units: "in";
  };
  readonly postcard: {
    readonly size: readonly [4, 6];
    readonly units: "in";
  };
  readonly poster: {
    readonly size: readonly [18, 24];
    readonly units: "in";
  };
};
type PaperSize = keyof typeof paperSizes;
type Unit = "px" | "in" | "cm" | "mm" | "pt";
export declare function convert(value: number, from: Unit, to: Unit, pixelsPerInch?: number): number;
interface ContextMap {
  "2d": CanvasRenderingContext2D;
  webgl: WebGLRenderingContext;
  webgl2: WebGL2RenderingContext;
}
interface AttributesMap {
  "2d": CanvasRenderingContext2DSettings;
  webgl: WebGLContextAttributes;
  webgl2: WebGLContextAttributes;
}
type ContextType = keyof ContextMap;
interface SketchProps<T extends ContextType = "2d"> {
  canvas: HTMLCanvasElement;
  context: ContextMap[T];
  settings: Readonly<SketchSettings<T>>;
  width: number;
  height: number;
  trimWidth: number;
  trimHeight: number;
  bleed: number;
  units: Unit;
  canvasWidth: number;
  canvasHeight: number;
  styleWidth: number;
  styleHeight: number;
  pixelRatio: number;
  scaleX: number;
  scaleY: number;
  time: number;
  deltaTime: number;
  frame: number;
  playhead: number;
  fps: number;
  duration: number;
  totalFrames: number;
  playing: boolean;
  exporting: boolean;
  recording: boolean;
  play(): void;
  pause(): void;
  togglePlay(): void;
  render(): void;
}
type RenderFn<T extends ContextType = "2d"> = (props: SketchProps<T>) => void;
interface SketchHooks<T extends ContextType = "2d"> {
  render?: RenderFn<T>;
  resize?: RenderFn<T>;
  begin?: RenderFn<T>;
  end?: RenderFn<T>;
  unload?: RenderFn<T>;
}
type SketchFn<T extends ContextType = "2d"> = (props: SketchProps<T>) => RenderFn<T> | SketchHooks<T> | Promise<RenderFn<T> | SketchHooks<T>>;
interface SketchSettings<T extends ContextType = "2d"> {
  background?: string;
  context?: T;
  attributes?: AttributesMap[T];
  dimensions?: readonly [width: number, height: number] | PaperSize;
  units?: Unit;
  pixelsPerInch?: number;
  orientation?: "portrait" | "landscape";
  bleed?: number;
  scaleToFit?: boolean;
  padding?: number;
  pixelRatio?: number;
  animate?: boolean;
  playing?: boolean;
  fps?: number;
  duration?: number;
  loop?: boolean;
  exportPixelRatio?: number;
  name?: string;
  timestamp?: boolean;
  encoding?: ImageEncoding;
  encodingQuality?: number;
  hotkeys?: boolean;
}
interface RecordOptions {
  download?: boolean;
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}
interface SketchManager<T extends ContextType = "2d"> {
  readonly props: SketchProps<T>;
  play(): void;
  pause(): void;
  togglePlay(): void;
  render(): void;
  update(settings: SketchSettings<T>): void;
  exportFrame(options?: {
    download?: boolean;
  }): Promise<Blob>;
  record(options?: RecordOptions): Promise<Blob>;
  reload(sketch: SketchFn<T>): Promise<void>;
  destroy(): void;
  subscribe(listener: (props: SketchProps<T>) => void): () => void;
  seek(time: number): void;
}
interface CreateSketchOptions {
  wrapRender?: (draw: () => void) => void;
}
export declare function createSketch<T extends ContextType = "2d">(canvas: HTMLCanvasElement, sketch: SketchFn<T>, initialSettings?: SketchSettings<T>, options?: CreateSketchOptions): Promise<SketchManager<T>>;
interface SketchDefinition<T extends ContextType = "2d"> {
  settings: SketchSettings<T>;
  sketch: SketchFn<T>;
}
export declare function defineSketch<T extends ContextType = "2d">(settings: SketchSettings<T>, sketch: SketchFn<T>): SketchDefinition<T>;
export declare const clamp: (value: number, min?: number, max?: number) => number;
export declare const lerp: (a: number, b: number, t: number) => number;
export declare const inverseLerp: (a: number, b: number, value: number) => number;
export declare const mapRange: (value: number, inMin: number, inMax: number, outMin: number, outMax: number, clamped?: boolean) => number;
export declare const smoothstep: (edge0: number, edge1: number, x: number) => number;
export declare const fract: (x: number) => number;
export declare const pingPong: (t: number) => number;
export declare const damp: (current: number, target: number, lambda: number, deltaTime: number) => number;
export declare const degToRad: (degrees: number) => number;
export declare const radToDeg: (radians: number) => number;
interface Random {
  readonly seed: string | number;
  value(): number;
  range(min: number, max?: number): number;
  rangeFloor(min: number, max?: number): number;
  boolean(): boolean;
  chance(probability?: number): boolean;
  sign(): 1 | -1;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
  gaussian(mean?: number, std?: number): number;
  insideCircle(radius?: number): [x: number, y: number];
  onCircle(radius?: number): [x: number, y: number];
  noise2D(x: number, y: number, frequency?: number, amplitude?: number): number;
  noise3D(x: number, y: number, z: number, frequency?: number, amplitude?: number): number;
}
export declare function createRandom(seed?: string | number): Random;
interface Noise {
  noise2D(x: number, y: number): number;
  noise3D(x: number, y: number, z: number): number;
}
export declare function createNoise(random: () => number): Noise;
export type { AttributesMap, ContextMap, ContextType, CreateSketchOptions, ImageEncoding, Noise, PaperSize, Random, RecordOptions, RenderFn, SketchDefinition, SketchFn, SketchHooks, SketchManager, SketchProps, SketchSettings, Unit };