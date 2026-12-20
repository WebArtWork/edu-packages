import { css } from './theme';
import type { WorldBoard, WorldTheme } from './types';

export type Painter = (context: CanvasRenderingContext2D, width: number, height: number) => void;

/** Wraps text into lines no wider than `width`, at the context's current font. */
function wrapText(context: CanvasRenderingContext2D, text: string, width: number): string[] {
	const lines: string[] = [];
	let line = '';

	for (const word of text.split(/\s+/)) {
		const attempt = line ? `${line} ${word}` : word;

		if (line && context.measureText(attempt).width > width) {
			lines.push(line);
			line = word;
		} else line = attempt;
	}

	if (line) lines.push(line);

	return lines;
}

/** Writes text centred in a box, at the biggest size (down to `min`) where it fits in `maxLines` lines. */
function fitText(
	context: CanvasRenderingContext2D,
	font: string,
	text: string,
	x: number,
	y: number,
	width: number,
	height: number,
	weight: string,
	start: number,
	min: number,
	maxLines: number,
) {
	let size = start;
	let lines: string[] = [];

	for (; size >= min; size -= 2) {
		context.font = `${weight} ${size}px ${font}`;
		lines = wrapText(context, text, width);

		if (lines.length <= maxLines && lines.length * size * 1.2 <= height) break;
	}

	context.textAlign = 'center';
	context.textBaseline = 'middle';

	const top = y - ((lines.length - 1) * size * 1.2) / 2;

	lines.forEach((line, index) => context.fillText(line, x, top + index * size * 1.2, width));
}

export function roundRect(
	context: CanvasRenderingContext2D,
	x: number,
	y: number,
	width: number,
	height: number,
	radius: number,
) {
	context.beginPath();
	context.roundRect(x, y, width, height, radius);
}

/** The sign of a room: its name in white on the dark accent. */
export function paintSign(theme: WorldTheme, title: string): Painter {
	return (context, w, h) => {
		context.fillStyle = css(theme.primaryDark);
		roundRect(context, 4, 4, w - 8, h - 8, h * 0.18);
		context.fill();
		context.lineWidth = 6;
		context.strokeStyle = css(theme.primaryLight);
		context.stroke();
		context.fillStyle = '#ffffff';
		fitText(
			context,
			theme.font,
			title,
			w / 2,
			h / 2,
			w - 70,
			h - 40,
			'bold',
			Math.round(h * 0.5),
			20,
			2,
		);
	};
}

/** The plaque over a lectern: the lesson's number and title. */
export function paintPlaque(theme: WorldTheme, n: number, title: string): Painter {
	return (context, w, h) => {
		context.fillStyle = 'rgba(255,255,255,0.94)';
		roundRect(context, 4, 4, w - 8, h - 8, 24);
		context.fill();
		context.lineWidth = 5;
		context.strokeStyle = css(theme.primary);
		context.stroke();
		context.fillStyle = css(theme.primary);
		context.font = `bold 64px ${theme.font}`;
		context.textAlign = 'center';
		context.textBaseline = 'middle';
		context.fillText(`${theme.numberPrefix} ${n}`.trim(), w / 2, 64);
		context.fillStyle = css(theme.ink);
		fitText(context, theme.font, title, w / 2, h / 2 + 50, w - 50, h - 130, '600', 54, 22, 4);
	};
}

/** The sheet on a table: the lesson number in a circle. */
export function paintSheet(theme: WorldTheme, n: number): Painter {
	return (context, w, h) => {
		context.fillStyle = '#fbfaf6';
		context.fillRect(0, 0, w, h);
		context.strokeStyle = css(theme.primary);
		context.lineWidth = 4;
		context.strokeRect(3, 3, w - 6, h - 6);
		context.beginPath();
		context.arc(w / 2, h / 2, w * 0.3, 0, Math.PI * 2);
		context.stroke();
		context.fillStyle = css(theme.primary);
		context.font = `bold ${Math.round(w * 0.3)}px ${theme.font}`;
		context.textAlign = 'center';
		context.textBaseline = 'middle';
		context.fillText(String(n), w / 2, h / 2 + 3);
	};
}

/** The round sign on the far wall of the hall. */
export function paintEndSign(theme: WorldTheme): Painter {
	return (context, w, h) => {
		context.fillStyle = css(theme.primaryDark);
		context.beginPath();
		context.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2);
		context.fill();
		context.lineWidth = 8;
		context.strokeStyle = css(theme.primaryLight);
		context.stroke();
		context.fillStyle = '#ffffff';
		context.font = `bold 300px ${theme.endGlyphFont}`;
		context.textAlign = 'center';
		context.textBaseline = 'middle';
		context.fillText(theme.endGlyph, w / 2, h / 2 + 20);
	};
}

/** The overview board in the entrance hall: a title, a progress bar for each row and a few hints. */
export function paintBoard(theme: WorldTheme, board: WorldBoard): Painter {
	return (context, w, h) => {
		const gradient = context.createLinearGradient(0, 0, w, h);

		gradient.addColorStop(0, css(theme.primaryDark));
		gradient.addColorStop(1, css(theme.primary));
		context.fillStyle = gradient;
		roundRect(context, 6, 6, w - 12, h - 12, 36);
		context.fill();
		context.lineWidth = 8;
		context.strokeStyle = css(theme.primaryLight);
		context.stroke();
		context.fillStyle = '#ffffff';
		context.textAlign = 'left';
		context.textBaseline = 'alphabetic';
		context.font = `bold 84px ${theme.font}`;
		context.fillText(board.title, 90, 150, w - 180);

		let y = 270;

		for (const row of board.rows) {
			context.font = `600 48px ${theme.font}`;
			context.fillStyle = '#ffffff';
			context.textAlign = 'left';
			context.fillText(row.label, 90, y, w * 0.55);
			context.textAlign = 'right';
			context.fillText(`${row.done} / ${row.total}`, w - 90, y);
			context.fillStyle = 'rgba(255,255,255,0.25)';
			roundRect(context, 90, y + 22, w - 180, 28, 14);
			context.fill();

			if (row.total && row.done) {
				context.fillStyle = '#ffffff';
				roundRect(
					context,
					90,
					y + 22,
					Math.max(28, ((w - 180) * row.done) / row.total),
					28,
					14,
				);
				context.fill();
			}

			y += 150;
		}

		context.fillStyle = '#d6e2fb';
		context.textAlign = 'left';
		context.font = `36px ${theme.font}`;
		board.hint.forEach((line, index) =>
			context.fillText(line, 90, y + 20 + index * 50, w - 180),
		);
	};
}
