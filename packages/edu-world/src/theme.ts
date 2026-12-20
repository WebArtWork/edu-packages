import type { WorldTheme } from './types';

/** The blue marble hall of the Maths world. A theme only needs the fields it changes. */
export const defaultTheme: WorldTheme = {
	primary: 0x2f5fd0,
	primaryDark: 0x1d3a85,
	primaryLight: 0xa9c0f2,
	stone: 0xe6ddcc,
	stoneDark: 0xb8aa92,
	marble: 0xf1eee8,
	rugs: [
		0x2f5fd0, 0x2c7aa8, 0x4a52b8, 0x2a8f8a, 0x3f6fb5, 0x5a4fb0, 0x2d6e9e, 0x3a8ab8, 0x4b66c9,
	],
	rugInner: 0xdce6fa,
	sky: 0xdde6f6,
	ceiling: 0xe9eef8,
	lamp: 0xfff7e0,
	paper: 0xf6f2ea,
	ink: 0x1f2a44,
	glow: 0x1a3a8a,
	light: { sky: 0xffffff, ground: 0xc9d3ea, sun: 0xfff3dd, fill: 0xdbe6ff },
	floor: { hall: '#f1eee8', room: '#ece8e0' },
	endGlyph: 'π',
	endGlyphFont: 'Georgia, serif',
	numberPrefix: '№',
	font: 'system-ui, "Segoe UI", Roboto, sans-serif',
};

export function resolveTheme(theme?: Partial<WorldTheme>): WorldTheme {
	return {
		...defaultTheme,
		...theme,
		light: { ...defaultTheme.light, ...theme?.light },
		floor: { ...defaultTheme.floor, ...theme?.floor },
	};
}

/** A colour number as a CSS colour. */
export const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
