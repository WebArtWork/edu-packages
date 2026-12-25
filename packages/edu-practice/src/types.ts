/** Text in both languages of the EduDB apps. */
export interface Bilingual {
	en: string;
	ua: string;
}

/**
 * How a problem is answered:
 * - number: one value, typed as an integer, a decimal (dot or comma) or a fraction like 3/8
 * - roots: every value that fits, typed in any order, separated by ; or , or "and"
 * - choice: one option out of several
 * - multi: every correct option out of several
 */
export type ProblemKind = 'number' | 'roots' | 'choice' | 'multi';

/** One generated problem. It can be rebuilt from `id` alone, so a missed one can be asked again. */
export interface Problem {
	/** `<template>:<seed>` */
	id: string;
	template: string;
	/** The theory it practises, by number. */
	theory: number;
	/** The topic id. */
	group: string;
	level: number;
	/** A rating of the problem, like a player's: 1000 is the easiest, 2000 and above the hardest. */
	rating: number;
	kind: ProblemKind;
	text: Bilingual;
	/** Language neutral options for choice and multi problems, e.g. "(2; +∞)". */
	options?: string[];
	/** number: the value. roots: every value. choice: the option index. multi: the option indexes. */
	answer: number | number[];
	solution: Bilingual;
}

/** A kind of problem. `make` builds the text, the answer and the solution from the same numbers. */
export interface Template {
	id: string;
	theory: number;
	group: string;
	level: number;
	rating: number;
	kind: ProblemKind;
	make(rng: Rng): Pick<Problem, 'text' | 'solution' | 'answer' | 'options'>;
}

/** A small seeded random generator, so the same seed gives the same problem. */
export interface Rng {
	/** An integer from a to b, both included. */
	int(a: number, b: number): number;
	pick<T>(items: readonly T[]): T;
	shuffle<T>(items: readonly T[]): T[];
}

export interface Verdict {
	/** Whether the answer is fully right. */
	correct: boolean;
	/** Share of the answer found, 0 to 1. */
	score: number;
	/** The input could not be read as an answer; nothing is recorded. */
	unreadable?: boolean;
}
