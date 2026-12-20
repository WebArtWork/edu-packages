import type * as Three from 'three';

export type ThreeModule = typeof Three;

/** One lesson as the world shows it: a lectern (to read it) and a table (to practise it). */
export interface WorldItem {
	/** Stable id the app knows the lesson by (a slug). */
	id: string;
	/** The number written on the plaque and on the table. */
	n: number;
	/** Already in the active language. */
	title: string;
}

/** A room: one group of lessons. Texts are already in the active language. */
export interface WorldRoom {
	id: string;
	title: string;
	items: WorldItem[];
}

/** The overview board in the entrance hall. */
export interface WorldBoard {
	title: string;
	rows: { label: string; done: number; total: number }[];
	hint: string[];
}

/** `seated` is for apps that put the visitor at a table: walking stops, the app handles the keys and clicks. */
export type WalkMode = 'paused' | 'locked' | 'drag' | 'seated';

/** Something the visitor can use: a lectern opens the lesson, a table opens a practice task. */
export interface Station {
	kind: 'lectern' | 'table';
	id: string;
}

/** Which lecterns were read and which tables were solved (by item id). */
export interface WorldState {
	lecterns: Record<string, boolean>;
	tables: Record<string, boolean>;
}

/**
 * How the world looks. Every colour is a number (0xrrggbb). The apps pass their own theme, so a maths
 * hall can be blue marble and a chess hall can be dark wood, with the same walking and the same layout.
 */
export interface WorldTheme {
	/** The accent: the runner, the friezes, the lit table and the plaque border. */
	primary: number;
	/** The sign and the board background. */
	primaryDark: number;
	/** Borders on the signs, the read book and the idle solid. */
	primaryLight: number;
	/** Walls and the base of the lecterns. */
	stone: number;
	/** The table tops before a task is solved. */
	stoneDark: number;
	/** Columns, lectern bodies and table legs. */
	marble: number;
	/** The rug of each room, in order (it repeats). */
	rugs: number[];
	/** A small inner rug laid over each rug. */
	rugInner: number;
	/** Background and fog. */
	sky: number;
	ceiling: number;
	/** The ceiling lamps. */
	lamp: number;
	/** The paper of an unread book and of the sheet on a table. */
	paper: number;
	/** Text on plaques. */
	ink: number;
	/** The light that falls on the table solid once solved. */
	glow: number;
	/** Light colours. */
	light: { sky: number; ground: number; sun: number; fill: number };
	/** Floor tints, written as CSS colours. */
	floor: { hall: string; room: string };
	/** The big symbol on the far wall of the hall, for example a pi. */
	endGlyph: string;
	endGlyphFont: string;
	/** Shown before the lesson number on a plaque, for example `№`. */
	numberPrefix: string;
	/** The font of every text drawn in the world. */
	font: string;
	/** The solids that turn above the tables (one per room, in order, repeating). Default: simple solids. */
	solids?: (THREE: ThreeModule) => Three.BufferGeometry[];
}

/** What an app's own hall gets to build into. */
export interface HallContext {
	THREE: ThreeModule;
	scene: Three.Scene;
	camera: Three.PerspectiveCamera;
}

/**
 * A hall the app builds itself, in place of the built-in hall of rooms, lecterns and tables. The engine keeps
 * the walking, the looking, the camera, the touch pad and the cleanup; the hall keeps the geometry.
 */
export interface WorldHall {
	/** Whether the visitor (a circle at x, z) may not stand there. */
	blocked(x: number, z: number): boolean;
	/** The id of the room at x, z, or null for the hall. */
	roomAt(x: number, z: number): string | null;
	/** Called every frame with the time and the step in seconds. */
	animate(time: number, dt: number, camera: Three.PerspectiveCamera): void;
	dispose?(): void;
}

export interface WorldOptions {
	/** The rooms of the built-in hall. Not needed with `hall`. */
	rooms?: WorldRoom[];
	/** The overview board of the built-in hall. Not needed with `hall`. */
	board?: WorldBoard;
	/** Builds the app's own hall instead of the built-in one. */
	hall?: (context: HallContext) => WorldHall;
	/** Missing fields fall back to the default theme. */
	theme?: Partial<WorldTheme>;
	/** Walking speed in metres per second. Default 5. */
	speed?: number;
	/** Eye height in metres. Default 1.68. */
	eyeHeight?: number;
	/** Keeps the scene still: no spinning solids, and a frame is drawn only when something changes. */
	reduceMotion: boolean;
	onMode(mode: WalkMode): void;
	/** The visitor moved into a room, or back into the hall (null). */
	onRoom(id: string | null): void;
	/** The visitor stands next to a lectern or a table, or stepped away (null). Built-in hall only. */
	onNear?(station: Station | null): void;
	/** The visitor used the station next to them (E, or the page's button). Built-in hall only. */
	onUse?(station: Station): void;
	/** A key went down while the world is active. Return true when the app handled it. */
	onKeyDown?(event: KeyboardEvent, mode: WalkMode): boolean | void;
	/** A pointer went down on the canvas. Return true when the app handled it. */
	onPointerDown?(event: PointerEvent, mode: WalkMode): boolean | void;
	/** The wheel turned over the canvas. Return true when the app handled it (the page does not scroll). */
	onWheel?(event: WheelEvent, mode: WalkMode): boolean | void;
	/** The canvas changed size. */
	onResize?(): void;
}

/**
 * The engine's handles, for apps that bring their own hall and need more than walking: a camera that moves
 * to a seat, a view framed between the page's panels, the scene itself.
 */
export interface WorldCore {
	THREE: ThreeModule;
	scene: Three.Scene;
	camera: Three.PerspectiveCamera;
	canvas: HTMLCanvasElement;
	/** The current mode. */
	mode(): WalkMode;
	setMode(mode: WalkMode): void;
	/** Moves the camera to a position and rotation over some seconds, then calls `done`. Walking waits. */
	moveCamera(
		position: Three.Vector3,
		rotation: Three.Quaternion,
		seconds: number,
		done?: () => void,
	): void;
	/** Changes where the camera is going: in a move it is the target, otherwise the camera jumps. */
	retarget(position: Three.Vector3, rotation: Three.Quaternion): void;
	/** Whether a camera move is running. */
	moving(): boolean;
	/** Frames the view between the page's panels (heights in pixels): the middle of the free space is the middle of the view. */
	setInsets(top: number, bottom: number): void;
	/** Turns the framing on or off (on while the visitor is seated). */
	frame(on: boolean): void;
	/** The free part of the view between the panels, never less than a third of it. */
	freeInsets(): { top: number; bottom: number };
	/** Draws a frame even when `reduceMotion` is on. */
	requestRender(): void;
}

export interface WorldScene {
	/** Starts walking: locks the mouse, or switches to drag-to-look on touch screens. */
	enter(): void;
	/** Stops walking and releases the mouse. */
	pause(): void;
	/** Uses the station the visitor stands next to. */
	use(): void;
	/** Moves with the on-screen pad: each of forward and right is -1, 0 or 1. */
	setPad(forward: number, right: number): void;
	/** Writes new texts on the signs (after a language change). */
	setRooms(rooms: WorldRoom[]): void;
	setBoard(board: WorldBoard): void;
	/** Colours the lecterns of read lessons and the tables that were solved. */
	setState(state: WorldState): void;
	/** For apps with their own hall: the engine's handles. */
	core: WorldCore;
	dispose(): void;
}
