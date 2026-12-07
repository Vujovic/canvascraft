import { zipSync } from "fflate";
// src/export.ts
const pad = (n) => String(n).padStart(2, "0");
function timestamp(date = /* @__PURE__ */ new Date()) {
	return `${`${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`}-${`${pad(date.getHours())}.${pad(date.getMinutes())}.${pad(date.getSeconds())}`}`;
}
function extensionFor(encoding) {
	return {
		"image/png": "png",
		"image/jpeg": "jpg",
		"image/webp": "webp"
	}[encoding];
}
function canvasToBlob(canvas, encoding, quality) {
	return new Promise((resolve, reject) => {
		canvas.toBlob((blob) => blob ? resolve(blob) : reject(/* @__PURE__ */ new Error("[canvascraft] toBlob failed (canvas too large?)")), encoding, quality);
	});
}
function downloadBlob(blob, filename) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 1e3);
}
async function zipBlobs(files) {
	const entries = {};
	for (const file of files) entries[file.name] = new Uint8Array(await file.blob.arrayBuffer());
	const zipped = zipSync(entries, { level: 0 });
	return new Blob([zipped], { type: "application/zip" });
}
// src/paper-sizes.ts
const paperSizes = {
	A3: {
		size: [297, 420],
		units: "mm"
	},
	A4: {
		size: [210, 297],
		units: "mm"
	},
	A5: {
		size: [148, 210],
		units: "mm"
	},
	A6: {
		size: [105, 148],
		units: "mm"
	},
	letter: {
		size: [8.5, 11],
		units: "in"
	},
	tabloid: {
		size: [11, 17],
		units: "in"
	},
	postcard: {
		size: [4, 6],
		units: "in"
	},
	poster: {
		size: [18, 24],
		units: "in"
	}
};
// src/units.ts
const INCHES_PER_UNIT = {
	in: 1,
	cm: 1 / 2.54,
	mm: 1 / 25.4,
	pt: 1 / 72
};
const inchesPer = (unit, pixelsPerInch) => unit === "px" ? 1 / pixelsPerInch : INCHES_PER_UNIT[unit];
function convert(value, from, to, pixelsPerInch = 72) {
	if (from === to) return value;
	return value * inchesPer(from, pixelsPerInch) / inchesPer(to, pixelsPerInch);
}
// src/layout.ts
function resolveTrim(settings, parentWidth, parentHeight, ppi) {
	const { dimensions } = settings;
	if (dimensions === void 0) {
		const units = settings.units ?? "px";
		return {
			units,
			trimWidth: convert(parentWidth, "px", units, ppi),
			trimHeight: convert(parentHeight, "px", units, ppi)
		};
	}
	let units;
	let w;
	let h;
	if (typeof dimensions === "string") {
		const paper = paperSizes[dimensions];
		units = settings.units ?? paper.units;
		w = convert(paper.size[0], paper.units, units, ppi);
		h = convert(paper.size[1], paper.units, units, ppi);
	} else {
		units = settings.units ?? "px";
		[w, h] = dimensions;
	}
	const { orientation } = settings;
	if (orientation === "landscape" && h > w || orientation === "portrait" && w > h) [w, h] = [h, w];
	return {
		units,
		trimWidth: w,
		trimHeight: h
	};
}
function computeLayout(settings, parentWidth, parentHeight, devicePixelRatio, exporting = false) {
	const ppi = settings.pixelsPerInch ?? 72;
	const fill = settings.dimensions === void 0;
	const { units, trimWidth, trimHeight } = resolveTrim(settings, parentWidth, parentHeight, ppi);
	const bleed = fill ? 0 : settings.bleed ?? 0;
	const width = trimWidth + bleed * 2;
	const height = trimHeight + bleed * 2;
	const outputWidth = convert(width, units, "px", ppi);
	const outputHeight = convert(height, units, "px", ppi);
	let fit = 1;
	if (!fill && settings.scaleToFit !== false) {
		const pad = settings.padding ?? 40;
		fit = Math.min(1, Math.max(1, parentWidth - pad * 2) / outputWidth, Math.max(1, parentHeight - pad * 2) / outputHeight);
	}
	const styleWidth = outputWidth * fit;
	const styleHeight = outputHeight * fit;
	const pixelRatio = exporting ? settings.exportPixelRatio ?? 1 : settings.pixelRatio ?? devicePixelRatio;
	const baseWidth = exporting ? outputWidth : styleWidth;
	const baseHeight = exporting ? outputHeight : styleHeight;
	const canvasWidth = Math.max(1, Math.round(baseWidth * pixelRatio));
	const canvasHeight = Math.max(1, Math.round(baseHeight * pixelRatio));
	return {
		units,
		width,
		height,
		trimWidth,
		trimHeight,
		bleed,
		canvasWidth,
		canvasHeight,
		styleWidth,
		styleHeight,
		pixelRatio,
		scaleX: canvasWidth / width,
		scaleY: canvasHeight / height
	};
}
// src/timing.ts
function computeTiming(rawTime, settings) {
	const fps = settings.fps ?? 60;
	const duration = settings.duration ?? 1e400;
	const loop = settings.loop ?? true;
	let time = Math.max(0, rawTime);
	let ended = false;
	if (time >= duration) {
		if (loop) time %= duration;
		else {
			time = duration;
			ended = true;
		}
	}
	return {
		time,
		frame: Math.floor(time * fps + 1e-6),
		playhead: Number.isFinite(duration) ? time / duration : 0,
		fps,
		duration,
		totalFrames: Number.isFinite(duration) ? Math.ceil(duration * fps - 1e-6) : 1e400,
		ended
	};
}
// src/create-sketch.ts
const MAX_DELTA = .1;
const isTyping = (target) => target instanceof HTMLElement && (target.isContentEditable || [
	"INPUT",
	"TEXTAREA",
	"SELECT"
].includes(target.tagName));
const instances = [];
const activate = (id) => {
	const index = instances.indexOf(id);
	if (index !== -1) instances.splice(index, 1);
	instances.push(id);
};
async function createSketch(canvas, sketch, initialSettings = {}, options = {}) {
	let settings = { ...initialSettings };
	const id = {};
	const contextType = settings.context ?? "2d";
	const context = canvas.getContext(contextType, settings.attributes);
	if (!context) throw new Error(`[canvascraft] Could not get a "${contextType}" context (unsupported, or this canvas already has another type)`);
	const parent = canvas.parentElement;
	if (!parent) throw new Error("[canvascraft] Canvas must be attached to the DOM");
	const props = {
		canvas,
		context,
		settings
	};
	let hooks = {};
	let rafId = 0;
	let pendingRender = 0;
	let lastNow = 0;
	let accumulated = 0;
	let recordController;
	const listeners = /* @__PURE__ */ new Set();
	const notify = () => {
		for (const listener of listeners) listener(props);
	};
	const resize = () => {
		const layout = computeLayout(settings, parent.clientWidth, parent.clientHeight, window.devicePixelRatio, props.exporting);
		if (canvas.width !== layout.canvasWidth) canvas.width = layout.canvasWidth;
		if (canvas.height !== layout.canvasHeight) canvas.height = layout.canvasHeight;
		canvas.style.width = `${layout.styleWidth}px`;
		canvas.style.height = `${layout.styleHeight}px`;
		Object.assign(props, layout);
		hooks.resize?.(props);
	};
	const setTime = (rawTime) => {
		const { ended, ...timing } = computeTiming(rawTime, settings);
		Object.assign(props, timing);
		if (ended) pause();
	};
	const draw = () => {
		if (!hooks.render) return;
		if (context instanceof CanvasRenderingContext2D) {
			const { background } = settings;
			if (background) {
				context.save();
				if (background === "transparent") context.clearRect(0, 0, canvas.width, canvas.height);
				else {
					context.fillStyle = background;
					context.fillRect(0, 0, canvas.width, canvas.height);
				}
				context.restore();
			}
			context.save();
			context.scale(props.scaleX, props.scaleY);
			hooks.render(props);
			context.restore();
		} else {
			context.viewport(0, 0, canvas.width, canvas.height);
			hooks.render(props);
		}
	};
	const render = () => {
		if (!hooks.render) return;
		if (options.wrapRender) options.wrapRender(draw);
		else draw();
		notify();
	};
	const requestRender = () => {
		if (props.playing || pendingRender) return;
		pendingRender = requestAnimationFrame(() => {
			pendingRender = 0;
			render();
		});
	};
	let pixelRatioQuery;
	const watchPixelRatio = () => {
		pixelRatioQuery?.removeEventListener("change", onPixelRatioChange);
		pixelRatioQuery = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
		pixelRatioQuery.addEventListener("change", onPixelRatioChange);
	};
	const onPixelRatioChange = () => {
		watchPixelRatio();
		if (props.exporting) return;
		resize();
		if (!props.playing) render();
	};
	const load = async (fn) => {
		hooks.unload?.(props);
		hooks = {};
		const result = await fn(props);
		hooks = typeof result === "function" ? { render: result } : result;
		hooks.resize?.(props);
		render();
	};
	const tick = (now) => {
		rafId = requestAnimationFrame(tick);
		accumulated += (now - lastNow) / 1e3;
		lastNow = now;
		if (settings.fps && accumulated < 1 / settings.fps - .002) return;
		props.deltaTime = Math.min(accumulated, MAX_DELTA);
		accumulated = 0;
		setTime(props.time + props.deltaTime);
		render();
	};
	const play = () => {
		if (props.playing || props.recording) return;
		if (props.time >= props.duration) setTime(0);
		props.playing = true;
		lastNow = performance.now();
		accumulated = 0;
		cancelAnimationFrame(pendingRender);
		pendingRender = 0;
		rafId = requestAnimationFrame(tick);
		notify();
	};
	const pause = () => {
		props.playing = false;
		cancelAnimationFrame(rafId);
		notify();
	};
	const togglePlay = () => props.playing ? pause() : play();
	const seek = (time) => {
		if (props.recording) return;
		props.deltaTime = 0;
		setTime(time);
		render();
	};
	const update = (next) => {
		if ((next.context ?? "2d") !== contextType) throw new Error("[canvascraft] `context` cannot change on an existing canvas; create a new one");
		if (props.recording) throw new Error("[canvascraft] Cannot update settings while recording");
		const wasAnimated = settings.animate;
		settings = { ...next };
		props.settings = settings;
		resize();
		setTime(props.time);
		if (settings.animate && !wasAnimated && settings.playing !== false) play();
		else if (!settings.animate && props.playing) pause();
		if (!props.playing) render();
		notify();
	};
	const subscribe = (listener) => {
		listeners.add(listener);
		listener(props);
		return () => {
			listeners.delete(listener);
		};
	};
	const filename = () => {
		const name = settings.name ?? "sketch";
		return settings.timestamp === false ? name : `${timestamp()} - ${name}`;
	};
	const exportFrame = async ({ download = true } = {}) => {
		if (props.recording) throw new Error("[canvascraft] Cannot export while recording");
		const encoding = settings.encoding ?? "image/png";
		props.exporting = true;
		resize();
		render();
		const pending = canvasToBlob(canvas, encoding, settings.encodingQuality);
		props.exporting = false;
		resize();
		render();
		const blob = await pending;
		if (download) downloadBlob(blob, `${filename()}.${extensionFor(encoding)}`);
		return blob;
	};
	const record = async ({ download = true, onProgress, signal } = {}) => {
		if (!Number.isFinite(props.totalFrames)) throw new Error("[canvascraft] record() needs a `duration`");
		if (props.recording) throw new Error("[canvascraft] Already recording");
		const encoding = settings.encoding ?? "image/png";
		const ext = extensionFor(encoding);
		const total = props.totalFrames;
		const digits = String(total - 1).length;
		const frames = [];
		const wasPlaying = props.playing;
		const savedTime = props.time;
		pause();
		props.recording = true;
		props.exporting = true;
		resize();
		setTime(0);
		hooks.begin?.(props);
		try {
			for (let i = 0; i < total; i++) {
				signal?.throwIfAborted();
				setTime(i / props.fps);
				props.deltaTime = i === 0 ? 0 : 1 / props.fps;
				render();
				const blob = await canvasToBlob(canvas, encoding, settings.encodingQuality);
				frames.push({
					name: `${String(i).padStart(digits, "0")}.${ext}`,
					blob
				});
				onProgress?.((i + 1) / total);
			}
		} finally {
			hooks.end?.(props);
			props.recording = false;
			props.exporting = false;
			resize();
			setTime(savedTime);
			props.deltaTime = 0;
			render();
			if (wasPlaying) play();
		}
		const zip = await zipBlobs(frames);
		if (download) downloadBlob(zip, `${filename()}.zip`);
		return zip;
	};
	const onKeyDown = (e) => {
		if (instances.at(-1) !== id) return;
		if (settings.hotkeys === false || isTyping(e.target)) return;
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
			e.preventDefault();
			if (e.shiftKey) {
				recordController = new AbortController();
				console.info("[canvascraft] Recording… (Esc to cancel)");
				record({ signal: recordController.signal }).then(() => console.info("[canvascraft] Recording done")).catch((err) => err instanceof DOMException && err.name === "AbortError" ? console.info("[canvascraft] Recording cancelled") : console.error(err));
			} else exportFrame().catch(console.error);
		} else if (e.key === "Escape" && props.recording) recordController?.abort();
		else if (e.code === "Space" && settings.animate) {
			e.preventDefault();
			togglePlay();
		}
	};
	Object.assign(props, {
		play,
		pause,
		togglePlay,
		render: requestRender,
		playing: false,
		exporting: false,
		recording: false,
		deltaTime: 0
	});
	resize();
	setTime(0);
	await load(sketch);
	const observer = new ResizeObserver(() => {
		if (props.exporting) return;
		resize();
		if (!props.playing) render();
	});
	observer.observe(parent);
	window.addEventListener("keydown", onKeyDown);
	const onPointerDown = () => activate(id);
	canvas.addEventListener("pointerdown", onPointerDown);
	activate(id);
	watchPixelRatio();
	if (settings.animate && settings.playing !== false) play();
	return {
		props,
		play,
		pause,
		togglePlay,
		render,
		exportFrame,
		record,
		reload: load,
		update,
		destroy: () => {
			pause();
			cancelAnimationFrame(pendingRender);
			hooks.unload?.(props);
			hooks = {};
			observer.disconnect();
			pixelRatioQuery?.removeEventListener("change", onPixelRatioChange);
			window.removeEventListener("keydown", onKeyDown);
			canvas.removeEventListener("pointerdown", onPointerDown);
			const index = instances.indexOf(id);
			if (index !== -1) instances.splice(index, 1);
		},
		subscribe,
		seek
	};
}
// src/define.ts
function defineSketch(settings, sketch) {
	return {
		settings,
		sketch
	};
}
// src/math.ts
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const lerp = (a, b, t) => a + (b - a) * t;
const inverseLerp = (a, b, value) => a === b ? 0 : (value - a) / (b - a);
const mapRange = (value, inMin, inMax, outMin, outMax, clamped = false) => {
	const t = inverseLerp(inMin, inMax, value);
	return lerp(outMin, outMax, clamped ? clamp(t) : t);
};
const smoothstep = (edge0, edge1, x) => {
	const t = clamp((x - edge0) / (edge1 - edge0));
	return t * t * (3 - 2 * t);
};
const fract = (x) => x - Math.floor(x);
const pingPong = (t) => 1 - Math.abs(1 - 2 * fract(t));
const damp = (current, target, lambda, deltaTime) => lerp(current, target, 1 - Math.exp(-lambda * deltaTime));
const degToRad = (degrees) => degrees * Math.PI / 180;
const radToDeg = (radians) => radians * 180 / Math.PI;
// src/noise.ts
const F2 = .5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;
const F3 = 1 / 3;
const G3 = 1 / 6;
function grad2(hash, x, y) {
	const h = hash & 7;
	const u = h < 4 ? x : y;
	const v = h < 4 ? y : x;
	return (h & 1 ? -u : u) + (h & 2 ? -2 * v : 2 * v);
}
function grad3(hash, x, y, z) {
	const h = hash & 15;
	const u = h < 8 ? x : y;
	const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
	return (h & 1 ? -u : u) + (h & 2 ? -v : v);
}
function simplexOrder(x, y, z) {
	if (x >= y) {
		if (y >= z) return [
			1,
			0,
			0,
			1,
			1,
			0
		];
		if (x >= z) return [
			1,
			0,
			0,
			1,
			0,
			1
		];
		return [
			0,
			0,
			1,
			1,
			0,
			1
		];
	}
	if (y < z) return [
		0,
		0,
		1,
		0,
		1,
		1
	];
	if (x < z) return [
		0,
		1,
		0,
		0,
		1,
		1
	];
	return [
		0,
		1,
		0,
		1,
		1,
		0
	];
}
function createNoise(random) {
	const p = (/* @__PURE__ */ new Uint8Array(256)).map((_, i) => i);
	for (let i = 255; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		const tmp = p[i];
		p[i] = p[j];
		p[j] = tmp;
	}
	const table = /* @__PURE__ */ new Uint8Array(512);
	for (let i = 0; i < 512; i++) table[i] = p[i & 255];
	const perm = (i) => table[i];
	const corner2 = (x, y, hash) => {
		let t = .5 - x * x - y * y;
		if (t < 0) return 0;
		t *= t;
		return t * t * grad2(hash, x, y);
	};
	const corner3 = (x, y, z, hash) => {
		let t = .6 - x * x - y * y - z * z;
		if (t < 0) return 0;
		t *= t;
		return t * t * grad3(hash, x, y, z);
	};
	return {
		noise2D(x, y) {
			const s = (x + y) * F2;
			const i = Math.floor(x + s);
			const j = Math.floor(y + s);
			const t = (i + j) * G2;
			const x0 = x - (i - t);
			const y0 = y - (j - t);
			const i1 = x0 > y0 ? 1 : 0;
			const j1 = 1 - i1;
			const x1 = x0 - i1 + G2;
			const y1 = y0 - j1 + G2;
			const x2 = x0 - 1 + 2 * G2;
			const y2 = y0 - 1 + 2 * G2;
			const ii = i & 255;
			const jj = j & 255;
			return 40 * (corner2(x0, y0, perm(ii + perm(jj))) + corner2(x1, y1, perm(ii + i1 + perm(jj + j1))) + corner2(x2, y2, perm(ii + 1 + perm(jj + 1))));
		},
		noise3D(x, y, z) {
			const s = (x + y + z) * F3;
			const i = Math.floor(x + s);
			const j = Math.floor(y + s);
			const k = Math.floor(z + s);
			const t = (i + j + k) * G3;
			const x0 = x - (i - t);
			const y0 = y - (j - t);
			const z0 = z - (k - t);
			const [i1, j1, k1, i2, j2, k2] = simplexOrder(x0, y0, z0);
			const ii = i & 255;
			const jj = j & 255;
			const kk = k & 255;
			return 32 * (corner3(x0, y0, z0, perm(ii + perm(jj + perm(kk)))) + corner3(x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3, perm(ii + i1 + perm(jj + j1 + perm(kk + k1)))) + corner3(x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3, perm(ii + i2 + perm(jj + j2 + perm(kk + k2)))) + corner3(x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3, perm(ii + 1 + perm(jj + 1 + perm(kk + 1)))));
		}
	};
}
// src/random.ts
function mulberry32(seed) {
	let state = seed >>> 0;
	return () => {
		state = state + 0x6d2b79f5 >>> 0;
		let t = state;
		t = Math.imul(t ^ t >>> 15, t | 1);
		t ^= t + Math.imul(t ^ t >>> 7, t | 61);
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
}
function hashSeed(seed) {
	const s = String(seed);
	let h = 0x811c9dc5;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}
function createRandom(seed = Math.floor(Math.random() * 1e6)) {
	const hash = hashSeed(seed);
	const next = mulberry32(hash);
	const noise = createNoise(mulberry32(hash ^ 0x9e3779b9));
	const range = (min, max) => max === void 0 ? next() * min : min + next() * (max - min);
	return {
		seed,
		value: next,
		range,
		rangeFloor: (min, max) => Math.floor(range(min, max)),
		boolean: () => next() < .5,
		chance: (probability = .5) => next() < probability,
		sign: () => next() < .5 ? -1 : 1,
		pick(items) {
			if (items.length === 0) throw new Error("[canvascraft] pick() from an empty array");
			return items[Math.floor(next() * items.length)];
		},
		shuffle(items) {
			const out = [...items];
			for (let i = out.length - 1; i > 0; i--) {
				const j = Math.floor(next() * (i + 1));
				const tmp = out[i];
				out[i] = out[j];
				out[j] = tmp;
			}
			return out;
		},
		gaussian(mean = 0, std = 1) {
			const u = 1 - next();
			const v = next();
			return mean + std * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
		},
		insideCircle(radius = 1) {
			const r = radius * Math.sqrt(next());
			const angle = next() * Math.PI * 2;
			return [Math.cos(angle) * r, Math.sin(angle) * r];
		},
		onCircle(radius = 1) {
			const angle = next() * Math.PI * 2;
			return [Math.cos(angle) * radius, Math.sin(angle) * radius];
		},
		noise2D: (x, y, frequency = 1, amplitude = 1) => amplitude * noise.noise2D(x * frequency, y * frequency),
		noise3D: (x, y, z, frequency = 1, amplitude = 1) => amplitude * noise.noise3D(x * frequency, y * frequency, z * frequency)
	};
}
export { clamp, convert, createNoise, createRandom, createSketch, damp, defineSketch, degToRad, fract, inverseLerp, lerp, mapRange, paperSizes, pingPong, radToDeg, smoothstep };
