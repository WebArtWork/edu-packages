import type { WorldBoard, WorldTheme } from './types';
export type Painter = (context: CanvasRenderingContext2D, width: number, height: number) => void;
export declare function roundRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void;
/** The sign of a room: its name in white on the dark accent. */
export declare function paintSign(theme: WorldTheme, title: string): Painter;
/** The plaque over a lectern: the lesson's number and title. */
export declare function paintPlaque(theme: WorldTheme, n: number, title: string): Painter;
/** The sheet on a table: the lesson number in a circle. */
export declare function paintSheet(theme: WorldTheme, n: number): Painter;
/** The round sign on the far wall of the hall. */
export declare function paintEndSign(theme: WorldTheme): Painter;
/** The overview board in the entrance hall: a title, a progress bar for each row and a few hints. */
export declare function paintBoard(theme: WorldTheme, board: WorldBoard): Painter;
