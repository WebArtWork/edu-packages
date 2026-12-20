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
    rows: {
        label: string;
        done: number;
        total: number;
    }[];
    hint: string[];
}
export type WalkMode = 'paused' | 'locked' | 'drag';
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
    light: {
        sky: number;
        ground: number;
        sun: number;
        fill: number;
    };
    /** Floor tints, written as CSS colours. */
    floor: {
        hall: string;
        room: string;
    };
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
export interface WorldOptions {
    rooms: WorldRoom[];
    board: WorldBoard;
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
    /** The visitor stands next to a lectern or a table, or stepped away (null). */
    onNear(station: Station | null): void;
    /** The visitor used the station next to them (E, or the page's button). */
    onUse(station: Station): void;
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
    dispose(): void;
}
