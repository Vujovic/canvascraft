import { computed, createCommentVNode, createElementBlock, createElementVNode, defineComponent, effect, guardReactiveProps, normalizeProps, openBlock, readonly, ref, renderSlot, shallowReactive, shallowRef, stop, toDisplayString, toValue, unref, useTemplateRef, watch } from "vue";
import { createSketch } from "@canvascraft/core";
// src/use-sketch.ts
const pickState = (p) => ({
	time: p.time,
	frame: p.frame,
	playhead: p.playhead,
	fps: p.fps,
	duration: p.duration,
	totalFrames: p.totalFrames,
	playing: p.playing,
	exporting: p.exporting,
	recording: p.recording,
	width: p.width,
	height: p.height,
	canvasWidth: p.canvasWidth,
	canvasHeight: p.canvasHeight,
	animate: p.settings.animate ?? false
});
const notReady = () => Promise.reject(/* @__PURE__ */ new Error("[canvascraft] Sketch is not ready yet"));
function useSketch(canvas, sketch, settings = {}, options = {}) {
	const manager = shallowRef();
	const error = shallowRef();
	const state = shallowReactive({
		time: 0,
		frame: 0,
		playhead: 0,
		fps: 0,
		duration: 0,
		totalFrames: 0,
		playing: false,
		exporting: false,
		recording: false,
		width: 0,
		height: 0,
		canvasWidth: 0,
		canvasHeight: 0,
		animate: false
	});
	const fail = (err) => {
		error.value = err;
		console.error(err);
	};
	watch(() => toValue(canvas), (element, _previous, onCleanup) => {
		if (!element) return;
		let cancelled = false;
		let current;
		let unsubscribe;
		let runner;
		const wrapRender = options.reactive === false ? void 0 : (draw) => {
			if (runner) runner();
			else runner = effect(draw, { scheduler: () => current?.props.render() });
		};
		onCleanup(() => {
			cancelled = true;
			if (runner) stop(runner);
			unsubscribe?.();
			current?.destroy();
			if (manager.value === current) manager.value = void 0;
		});
		error.value = void 0;
		createSketch(element, unref(sketch), toValue(settings), { wrapRender }).then((created) => {
			if (cancelled) {
				created.destroy();
				return;
			}
			current = created;
			manager.value = created;
			unsubscribe = created.subscribe((props) => Object.assign(state, pickState(props)));
		}).catch(fail);
	}, {
		immediate: true,
		flush: "post"
	});
	const contextOf = (s) => s.context ?? "2d";
	let lastContext = contextOf(toValue(settings));
	watch([() => unref(sketch), () => toValue(settings)], ([nextSketch, nextSettings], [previousSketch]) => {
		const context = contextOf(nextSettings);
		if (context !== lastContext) {
			lastContext = context;
			queueMicrotask(() => {
				if (manager.value && manager.value.props.settings.context !== nextSettings.context) console.warn("[canvascraft] `context` changed: render a new <canvas> (e.g. with :key) to apply it");
			});
			return;
		}
		const current = manager.value;
		if (!current) return;
		try {
			current.update(nextSettings);
		} catch (err) {
			fail(err);
			return;
		}
		if (nextSketch !== previousSketch) current.reload(nextSketch).catch(fail);
	}, { deep: true });
	return {
		manager,
		error,
		state: readonly(state),
		play: () => manager.value?.play(),
		pause: () => manager.value?.pause(),
		togglePlay: () => manager.value?.togglePlay(),
		render: () => manager.value?.render(),
		exportFrame: (options) => manager.value?.exportFrame(options) ?? notReady(),
		record: (options) => manager.value?.record(options) ?? notReady(),
		seek: (time) => manager.value?.seek(time)
	};
}
// src/Sketch.vue
const _hoisted_1$1 = {
	class: "canvascraft",
	style: {
		"position": "relative",
		"width": "100%",
		"height": "100%",
		"min-height": "0",
		"display": "flex",
		"align-items": "center",
		"justify-content": "center",
		"overflow": "hidden"
	}
};
const _sfc_main = /*@__PURE__*/ defineComponent({
	__name: "Sketch",
	props: {
		sketch: {},
		settings: { default: () => ({}) },
		reactive: {
			type: Boolean,
			default: true
		}
	},
	emits: ["ready"],
	setup(__props, { expose: __expose, emit: __emit }) {
		const props = __props;
		const emit = __emit;
		const canvas = useTemplateRef("canvas");
		const contextKey = computed(() => props.settings.context ?? "2d");
		const { manager, error, ...controls } = useSketch(canvas, computed(() => props.sketch), () => props.settings, { reactive: props.reactive });
		watch(manager, (current) => {
			if (current) emit("ready", current);
		});
		__expose({
			manager,
			error,
			...controls
		});
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("div", _hoisted_1$1, [(openBlock(), createElementBlock("canvas", {
				key: contextKey.value,
				ref_key: "canvas",
				ref: canvas,
				style: { "display": "block" }
			})), renderSlot(_ctx.$slots, "default", normalizeProps(guardReactiveProps(controls)))]);
		};
	}
});
// src/SketchControls.vue
const _hoisted_1 = ["disabled"];
const _hoisted_2 = [
	"max",
	"step",
	"value",
	"disabled"
];
const _hoisted_3 = {
	key: 2,
	style: {
		"min-width": "9ch",
		"font-variant-numeric": "tabular-nums",
		"opacity": "0.8"
	}
};
const _hoisted_4 = ["disabled"];
const _hoisted_5 = ["disabled"];
const _sfc_main$1 = /*@__PURE__*/ defineComponent({
	__name: "SketchControls",
	props: { controls: {} },
	setup(__props) {
		const progress = ref(0);
		const recording = shallowRef();
		const state = computed(() => __props.controls.state);
		const loops = computed(() => Number.isFinite(state.value.duration) && state.value.totalFrames > 0);
		const busy = computed(() => state.value.exporting || state.value.recording);
		const maxTime = computed(() => (state.value.totalFrames - 1) / state.value.fps);
		const scrub = (event) => {
			__props.controls.pause();
			__props.controls.seek(Number(event.target.value));
		};
		const save = () => {
			__props.controls.exportFrame().catch(console.error);
		};
		const record = async () => {
			if (recording.value) {
				recording.value.abort();
				return;
			}
			const controller = new AbortController();
			recording.value = controller;
			progress.value = 0;
			try {
				await __props.controls.record({
					signal: controller.signal,
					onProgress: (p) => progress.value = p
				});
			} catch (err) {
				if (!(err instanceof DOMException && err.name === "AbortError")) console.error(err);
			} finally {
				recording.value = void 0;
			}
		};
		const onRecordClick = () => {
			record();
		};
		const bar = {
			position: "absolute",
			left: "50%",
			bottom: "12px",
			transform: "translateX(-50%)",
			display: "flex",
			gap: "8px",
			alignItems: "center",
			padding: "6px 8px",
			borderRadius: "10px",
			background: "rgb(20 20 20 / 0.85)",
			color: "#eee",
			font: "12px/1.2 system-ui, sans-serif",
			userSelect: "none"
		};
		const button = {
			font: "inherit",
			color: "inherit",
			background: "rgb(255 255 255 / 0.1)",
			border: "1px solid rgb(255 255 255 / 0.15)",
			borderRadius: "6px",
			padding: "4px 10px",
			cursor: "pointer"
		};
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("div", {
				class: "canvascraft-controls",
				style: bar
			}, [
				state.value.animate ? (openBlock(), createElementBlock("button", {
					key: 0,
					type: "button",
					style: button,
					disabled: busy.value,
					onClick: _cache[0] || (_cache[0] = ($event) => __props.controls.togglePlay())
				}, toDisplayString(state.value.playing ? "Pause" : "Play"), 9, _hoisted_1)) : createCommentVNode("v-if", true),
				loops.value ? (openBlock(), createElementBlock("input", {
					key: 1,
					type: "range",
					min: "0",
					max: maxTime.value,
					step: 1 / state.value.fps,
					value: state.value.time,
					disabled: busy.value,
					style: { "width": "160px" },
					onInput: scrub
				}, null, 40, _hoisted_2)) : createCommentVNode("v-if", true),
				state.value.animate ? (openBlock(), createElementBlock("span", _hoisted_3, toDisplayString(state.value.frame) + toDisplayString(loops.value ? ` / ${state.value.totalFrames}` : ""), 1)) : createCommentVNode("v-if", true),
				createElementVNode("button", {
					type: "button",
					style: button,
					disabled: busy.value,
					onClick: save
				}, "Export", 8, _hoisted_4),
				loops.value ? (openBlock(), createElementBlock("button", {
					key: 3,
					type: "button",
					style: button,
					disabled: state.value.exporting && !recording.value,
					onClick: onRecordClick
				}, toDisplayString(recording.value ? `Cancel · ${Math.round(progress.value * 100)}%` : "Record"), 9, _hoisted_5)) : createCommentVNode("v-if", true)
			]);
		};
	}
});
export { _sfc_main as Sketch, _sfc_main$1 as SketchControls, useSketch };
