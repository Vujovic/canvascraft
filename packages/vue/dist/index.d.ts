import { ContextType, RecordOptions, SketchFn, SketchManager, SketchSettings } from "@canvascraft/core";
import { MaybeRef, MaybeRefOrGetter } from "vue";
interface SketchState {
  time: number;
  frame: number;
  playhead: number;
  fps: number;
  duration: number;
  totalFrames: number;
  playing: boolean;
  exporting: boolean;
  recording: boolean;
  width: number;
  height: number;
  canvasWidth: number;
  canvasHeight: number;
  animate: boolean;
}
interface SketchControls {
  state: Readonly<SketchState>;
  play(): void;
  pause(): void;
  togglePlay(): void;
  render(): void;
  exportFrame(options?: {
    download?: boolean;
  }): Promise<Blob>;
  record(options?: RecordOptions): Promise<Blob>;
  seek(time: number): void;
}
interface UseSketchOptions {
  reactive?: boolean;
}
export declare function useSketch<T extends ContextType = "2d">(canvas: MaybeRefOrGetter<HTMLCanvasElement | null | undefined>, sketch: MaybeRef<SketchFn<T>>, settings?: MaybeRefOrGetter<SketchSettings<T>>, options?: UseSketchOptions): {
  state: Readonly<SketchState>;
  play(): void;
  pause(): void;
  togglePlay(): void;
  render(): void;
  exportFrame(options?: {
    download?: boolean;
  }): Promise<Blob>;
  record(options?: RecordOptions): Promise<Blob>;
  seek(time: number): void;
  manager: import("vue").ShallowRef<SketchManager<T> | undefined, SketchManager<T> | undefined>;
  error: import("vue").ShallowRef<unknown, unknown>;
};
declare const __VLS_export$1: <T extends ContextType = "2d">(__VLS_props: NonNullable<Awaited<typeof __VLS_setup>>["props"], __VLS_ctx?: __VLS_PrettifyLocal<Pick<NonNullable<Awaited<typeof __VLS_setup>>, "attrs" | "emit" | "slots">>, __VLS_exposed?: NonNullable<Awaited<typeof __VLS_setup>>["expose"], __VLS_setup?: Promise<{
  props: import("vue").PublicProps & __VLS_PrettifyLocal<{
    sketch: SketchFn<T>;
    settings?: SketchSettings<T>;
    reactive?: boolean;
  } & {
    onReady?: ((manager: SketchManager<T>) => any) | undefined;
  }> & (typeof globalThis extends {
    __VLS_PROPS_FALLBACK: infer P;
  } ? P : {});
  expose: (exposed: import("vue").ShallowUnwrapRef<{
    state: Readonly<SketchState>;
    play(): void;
    pause(): void;
    togglePlay(): void;
    render(): void;
    exportFrame(options?: {
      download?: boolean;
    }): Promise<Blob>;
    record(options?: import("@canvascraft/core").RecordOptions): Promise<Blob>;
    seek(time: number): void;
    manager: import("vue").ShallowRef<SketchManager<T> | undefined, SketchManager<T> | undefined>;
    error: import("vue").ShallowRef<unknown, unknown>;
  }>) => void;
  attrs: any;
  slots: {
    default?: (controls: SketchControls) => unknown;
  };
  emit: (evt: "ready", manager: SketchManager<T>) => void;
}>) => import("vue").VNode & {
  __ctx?: NonNullable<Awaited<typeof __VLS_setup>>;
};
declare const _default: typeof __VLS_export$1;
type __VLS_PrettifyLocal<T> = (T extends any ? { [K in keyof T]: T[K]; } : { [K in keyof T as K]: T[K]; }) & {};
type __VLS_Props = {
  controls: SketchControls;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default$1: typeof __VLS_export;
export { _default as Sketch, _default$1 as SketchControls, type SketchState, type UseSketchOptions };