import type * as Three from 'three';
import type { Station, ThreeModule, WorldBoard, WorldOptions, WorldRoom, WorldState, WorldTheme } from './types';
export declare const HALL = 3.75;
export declare const FRONT = 7;
export declare const RADIUS = 0.25;
export declare const USE_DISTANCE = 1.6;
/** What the engine asks the built hall. */
export interface Hall {
    blocked(x: number, z: number): boolean;
    roomAt(x: number, z: number): string | null;
    stationNear(x: number, z: number): Station | null;
    animate(seconds: number): void;
    setRooms(rooms: WorldRoom[]): void;
    setBoard(board: WorldBoard): void;
    setState(state: WorldState): void;
}
export declare function buildHall(THREE: ThreeModule, scene: Three.Scene, options: WorldOptions, theme: WorldTheme): Hall;
