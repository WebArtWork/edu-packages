import type * as Three from 'three';
import { buildHall, type Hall } from './hall';
import { resolveTheme } from './theme';
import type { Station, WalkMode, WorldCore, WorldOptions, WorldScene } from './types';

const TURN = 1.8;
const MOVEMENT = [
	'KeyW',
	'KeyA',
	'KeyS',
	'KeyD',
	'ArrowUp',
	'ArrowDown',
	'ArrowLeft',
	'ArrowRight',
];

/**
 * Builds the world inside `host` and starts drawing it. `three` is loaded here, on demand, so it stays out
 * of the main bundle. The world knows nothing about lessons: it calls the app through the options.
 */
export async function createWorld(host: HTMLElement, options: WorldOptions): Promise<WorldScene> {
	const THREE = await import('three');
	const theme = resolveTheme(options.theme);
	const speed = options.speed ?? 5;
	const eye = options.eyeHeight ?? 1.68;
	const renderer = new THREE.WebGLRenderer({ antialias: true });

	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));

	const canvas = renderer.domElement;

	canvas.style.display = 'block';
	canvas.style.touchAction = 'none';
	canvas.tabIndex = -1;
	canvas.style.outline = 'none';
	host.append(canvas);

	const scene = new THREE.Scene();

	scene.background = new THREE.Color(theme.sky);
	scene.fog = new THREE.FogExp2(theme.sky, 0.03);

	const camera = new THREE.PerspectiveCamera(65, 1, 0.05, 80);

	function builtInHall(): Hall {
		if (!options.rooms || !options.board) {
			throw new Error('createWorld needs rooms and board, or a hall of its own.');
		}

		return buildHall(
			THREE,
			scene,
			options as WorldOptions & {
				rooms: NonNullable<WorldOptions['rooms']>;
				board: NonNullable<WorldOptions['board']>;
			},
			theme,
		);
	}

	function customHall(): Hall {
		const own = options.hall!({ THREE, scene, camera });

		return {
			blocked: own.blocked,
			roomAt: own.roomAt,
			stationNear: () => null,
			animate: (time, dt) => own.animate(time, dt, camera),
			setRooms() {},
			setBoard() {},
			setState() {},
			dispose: own.dispose,
		};
	}

	camera.position.set(0, eye, 2.4);
	camera.rotation.order = 'YXZ';
	// the visitor starts facing the overview board on the entrance wall
	camera.rotation.y = Math.PI;

	const world: Hall = options.hall ? customHall() : builtInHall();
	const held = new Set<string>();
	let tween: {
		fromPosition: Three.Vector3;
		toPosition: Three.Vector3;
		fromRotation: Three.Quaternion;
		toRotation: Three.Quaternion;
		t: number;
		seconds: number;
		done?: () => void;
	} | null = null;
	const view = { top: 0, bottom: 0, on: false };
	const events = new AbortController();
	const listener = { signal: events.signal };
	const pad = { forward: 0, right: 0 };
	let mode: WalkMode = 'paused';
	let dragging = false;
	let lastPointer = { x: 0, y: 0 };
	let room: string | null = null;
	let near: Station | null = null;
	let dirty = true;

	/** The free part of the view between the page's panels, never less than a third of it. */
	const freeInsets = () => {
		const room = Math.max(0, host.clientHeight * 0.66 - 1);
		const top = Math.min(view.top, room / 2);

		return { top, bottom: Math.min(view.bottom, room - top) };
	};
	/** While framed, the view is the lower part of a taller one, so its centre is the centre of the free space. */
	const applyView = () => {
		const { clientWidth: width, clientHeight: height } = host;

		if (!width || !height) return;

		if (view.on) {
			const { top, bottom } = freeInsets();
			const full = height + top + bottom;

			camera.aspect = width / full;
			camera.setViewOffset(width, full, 0, bottom, width, height);
		} else {
			camera.clearViewOffset();
			camera.aspect = width / height;
		}

		camera.updateProjectionMatrix();
	};

	const setMode = (next: WalkMode) => {
		if (mode === next) return;

		held.clear();
		pad.forward = pad.right = 0;
		dragging = false;
		mode = next;
		options.onMode(mode);
	};
	const enter = () => {
		canvas.focus({ preventScroll: true });

		const touch = window.matchMedia('(pointer: coarse)').matches;

		if (touch || !canvas.requestPointerLock) {
			setMode('drag');

			return;
		}

		try {
			Promise.resolve(canvas.requestPointerLock()).catch(() => {
				if (!events.signal.aborted) setMode('drag');
			});
		} catch {
			setMode('drag');
		}
	};
	const pause = () => {
		if (document.pointerLockElement === canvas) document.exitPointerLock();

		setMode('paused');
	};
	const use = () => {
		if (!near || mode === 'paused') return;

		const station = near;

		pause();
		options.onUse?.(station);
	};

	function look(dx: number, dy: number, rate: number) {
		dirty = true;
		camera.rotation.y -= dx * rate;
		camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - dy * rate, -1.3, 1.3);
	}

	document.addEventListener(
		'pointerlockchange',
		() => {
			if (document.pointerLockElement === canvas) setMode('locked');
			else if (mode === 'locked') setMode('paused');
		},
		listener,
	);
	document.addEventListener('pointerlockerror', () => setMode('drag'), listener);
	window.addEventListener(
		'keydown',
		event => {
			const target = event.target as HTMLElement | null;

			if (mode === 'paused' || event.altKey || event.ctrlKey || event.metaKey) return;

			if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;

			if (options.onKeyDown?.(event, mode)) return;

			if (mode === 'seated') return;

			if (MOVEMENT.includes(event.code)) {
				held.add(event.code);
				event.preventDefault();
			}

			if (event.code === 'Escape' && mode === 'drag') pause();

			if (event.code === 'KeyE' && !event.repeat) {
				event.preventDefault();
				use();
			}
		},
		listener,
	);
	window.addEventListener('keyup', event => held.delete(event.code), listener);
	window.addEventListener('blur', () => held.clear(), listener);
	canvas.addEventListener(
		'pointerdown',
		event => {
			if (options.onPointerDown?.(event, mode)) return;

			if (mode !== 'drag' || event.button !== 0) return;

			dragging = true;
			lastPointer = { x: event.clientX, y: event.clientY };
			canvas.setPointerCapture(event.pointerId);
		},
		listener,
	);
	canvas.addEventListener(
		'pointermove',
		event => {
			if (!dragging) return;

			look(event.clientX - lastPointer.x, event.clientY - lastPointer.y, 0.005);
			lastPointer = { x: event.clientX, y: event.clientY };
		},
		listener,
	);
	canvas.addEventListener('pointerup', () => (dragging = false), listener);

	if (options.onWheel) {
		canvas.addEventListener(
			'wheel',
			event => {
				if (options.onWheel?.(event, mode)) event.preventDefault();
			},
			{ signal: events.signal, passive: false },
		);
	}

	canvas.addEventListener('lostpointercapture', () => (dragging = false), listener);
	document.addEventListener(
		'mousemove',
		event => {
			if (mode === 'locked') look(event.movementX, event.movementY, 0.0024);
		},
		listener,
	);

	const resize = () => {
		const { clientWidth: width, clientHeight: height } = host;

		if (!width || !height) return;

		renderer.setSize(width, height);
		applyView();
		options.onResize?.();
		dirty = true;
	};
	const observer = new ResizeObserver(resize);

	observer.observe(host);
	resize();

	let previous = 0;

	renderer.setAnimationLoop(time => {
		const dt = Math.min((time - previous) / 1000, 0.05);

		previous = time;

		const walking = mode !== 'paused' && mode !== 'seated' && !tween;
		const key = (...codes: string[]) => Number(codes.some(code => held.has(code)));
		const forward = walking
			? THREE.MathUtils.clamp(
					key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown') + pad.forward,
					-1,
					1,
				)
			: 0;
		const right = walking
			? THREE.MathUtils.clamp(key('KeyD') - key('KeyA') + pad.right, -1, 1)
			: 0;
		const turn = walking ? key('ArrowLeft') - key('ArrowRight') : 0;

		if (turn) {
			camera.rotation.y += turn * TURN * dt;
			dirty = true;
		}

		if (forward || right) {
			dirty = true;

			const { x, z } = camera.position;
			const yaw = camera.rotation.y;
			const travel = (speed * dt) / Math.hypot(forward, right);
			const dx = (right * Math.cos(yaw) - forward * Math.sin(yaw)) * travel;
			const dz = (-forward * Math.cos(yaw) - right * Math.sin(yaw)) * travel;

			// each axis on its own, so walking at an angle slides along a wall
			if (!world.blocked(x + dx, z)) camera.position.x += dx;

			if (!world.blocked(camera.position.x, z + dz)) camera.position.z += dz;
		}

		const nextRoom = world.roomAt(camera.position.x, camera.position.z);

		if (room !== nextRoom) {
			room = nextRoom;
			options.onRoom(room);
		}

		const nextNear = walking ? world.stationNear(camera.position.x, camera.position.z) : null;

		if (near?.id !== nextNear?.id || near?.kind !== nextNear?.kind) {
			near = nextNear;
			options.onNear?.(near);
		}

		if (tween) {
			dirty = true;
			tween.t = Math.min(1, tween.t + dt / tween.seconds);

			const eased = tween.t * tween.t * (3 - 2 * tween.t);

			camera.position.lerpVectors(tween.fromPosition, tween.toPosition, eased);
			camera.quaternion.slerpQuaternions(tween.fromRotation, tween.toRotation, eased);

			if (tween.t >= 1) {
				const done = tween.done;

				tween = null;
				done?.();
			}
		}

		if (options.hall || !options.reduceMotion) world.animate(time / 1000, dt);

		if (dirty || options.hall || !options.reduceMotion) {
			renderer.render(scene, camera);
			dirty = false;
		}
	});

	const core: WorldCore = {
		THREE,
		scene,
		camera,
		canvas,
		mode: () => mode,
		setMode,
		moveCamera(position, rotation, seconds, done) {
			tween = {
				fromPosition: camera.position.clone(),
				toPosition: position,
				fromRotation: camera.quaternion.clone(),
				toRotation: rotation,
				t: 0,
				seconds,
				done,
			};
		},
		retarget(position, rotation) {
			if (tween) {
				tween.toPosition = position;
				tween.toRotation = rotation;
			} else {
				camera.position.copy(position);
				camera.quaternion.copy(rotation);
			}

			dirty = true;
		},
		moving: () => tween !== null,
		setInsets(top, bottom) {
			if (view.top === top && view.bottom === bottom) return;

			view.top = top;
			view.bottom = bottom;
			applyView();
			options.onResize?.();
			dirty = true;
		},
		frame(on) {
			view.on = on;
			applyView();
			dirty = true;
		},
		freeInsets,
		requestRender() {
			dirty = true;
		},
	};

	return {
		core,
		enter,
		pause,
		use,
		setPad(forward, right) {
			pad.forward = forward;
			pad.right = right;
		},
		setRooms(rooms) {
			world.setRooms(rooms);
			dirty = true;
		},
		setBoard(board) {
			world.setBoard(board);
			dirty = true;
		},
		setState(state) {
			world.setState(state);
			dirty = true;
		},
		dispose() {
			events.abort();
			world.dispose?.();

			if (document.pointerLockElement === canvas) document.exitPointerLock();

			observer.disconnect();
			renderer.setAnimationLoop(null);
			scene.traverse(object => {
				const mesh = object as Three.Mesh;

				mesh.geometry?.dispose();

				const materials = Array.isArray(mesh.material)
					? mesh.material
					: mesh.material
						? [mesh.material]
						: [];

				for (const material of materials) {
					(material as Three.MeshBasicMaterial).map?.dispose();
					material.dispose();
				}
			});
			renderer.dispose();
			canvas.remove();
		},
	};
}
