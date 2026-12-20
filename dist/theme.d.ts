import type { WorldTheme } from './types';
/** The blue marble hall of the Maths world. A theme only needs the fields it changes. */
export declare const defaultTheme: WorldTheme;
export declare function resolveTheme(theme?: Partial<WorldTheme>): WorldTheme;
/** A colour number as a CSS colour. */
export declare const css: (color: number) => string;
