import type { WorldOptions, WorldScene } from './types';
/**
 * Builds the world inside `host` and starts drawing it. `three` is loaded here, on demand, so it stays out
 * of the main bundle. The world knows nothing about lessons: it calls the app through the options.
 */
export declare function createWorld(host: HTMLElement, options: WorldOptions): Promise<WorldScene>;
