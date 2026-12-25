import type { Problem, Verdict } from './types.js';

/** "3/8", "-2,5", "1.25", "−4" (with a minus sign) to a number; NaN when it is not one. */
export function parseNumber(input: string): number {
	const text = input.trim().replace(/\s+/g, '').replace(/[−–]/g, '-').replace(',', '.');
	if (!text) return NaN;
	const fraction = /^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/.exec(text);
	if (fraction)
		return Number(fraction[2]) === 0 ? NaN : Number(fraction[1]) / Number(fraction[2]);
	return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : NaN;
}

/**
 * Several numbers separated by ; , or "and"/"і"/"та". A comma between digits with a space after it separates.
 * Empty when any of them is not a number: a part that cannot be read is never just left out.
 */
export function parseNumbers(input: string): number[] {
	const values = input
		.replace(/(?<!\p{L})(and|і|та)(?!\p{L})/giu, ';')
		.replace(/,\s+/g, ';')
		.split(/[;|]/)
		.filter(part => part.trim())
		.map(part => parseNumber(part));
	return values.some(value => Number.isNaN(value)) ? [] : values;
}

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));

/** `input` is the typed text for number and roots; the chosen option indexes for choice and multi. */
export function check(problem: Problem, input: string | number[]): Verdict {
	switch (problem.kind) {
		case 'number': {
			const value = parseNumber(String(input));
			if (Number.isNaN(value)) return { correct: false, score: 0, unreadable: true };
			const ok = close(value, problem.answer as number);
			return { correct: ok, score: ok ? 1 : 0 };
		}
		case 'roots': {
			const values = parseNumbers(String(input));
			if (!values.length) return { correct: false, score: 0, unreadable: true };
			const answer = problem.answer as number[];
			const found = answer.filter(root => values.some(value => close(value, root))).length;
			const extra = values.filter(value => !answer.some(root => close(value, root))).length;
			const ok = found === answer.length && extra === 0;
			return { correct: ok, score: ok ? 1 : Math.max(0, (found - extra) / answer.length) };
		}
		case 'choice': {
			const chosen = input as number[];
			if (!chosen.length) return { correct: false, score: 0, unreadable: true };
			const ok = chosen[0] === problem.answer;
			return { correct: ok, score: ok ? 1 : 0 };
		}
		case 'multi': {
			const chosen = [...new Set(input as number[])];
			if (!chosen.length) return { correct: false, score: 0, unreadable: true };
			const answer = problem.answer as number[];
			const hits = chosen.filter(index => answer.includes(index)).length;
			const wrong = chosen.length - hits;
			const ok = hits === answer.length && wrong === 0;
			return { correct: ok, score: ok ? 1 : Math.max(0, (hits - wrong) / answer.length) };
		}
	}
}

/** A number as it can be typed back: "0.75", "1/3" when the decimal never ends, else 12 decimals. */
function numberText(value: number): string {
	const short = Math.round(value * 1e6) / 1e6;
	if (close(short, value)) return String(short);
	for (let bottom = 3; bottom <= 1000; bottom++) {
		const top = Math.round(value * bottom);
		if (top && close(top / bottom, value)) return `${top}/${bottom}`;
	}
	return value.toFixed(12).replace(/0+$/, '');
}

/** The correct answer as text, for showing after a miss. `check` accepts it when it is typed back. */
export function answerText(problem: Problem): string {
	switch (problem.kind) {
		case 'number':
			return numberText(problem.answer as number);
		case 'roots':
			return (problem.answer as number[]).map(numberText).join('; ');
		case 'choice':
			return problem.options![problem.answer as number];
		case 'multi':
			return (problem.answer as number[]).map(index => problem.options![index]).join('; ');
	}
}
