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
 * - gap: a word or a short phrase, typed; it stands at `___` in the text
 * - order: all the options, put in the right order
 * - match: a target for every option; there may be more targets than options
 * - quiz: several questions about one text, or its numbered gaps, each with options of its own
 */
export type ProblemKind =
	'number' | 'roots' | 'choice' | 'multi' | 'gap' | 'order' | 'match' | 'quiz';

/** An option: the same in every language, like "(2; +∞)", or written in both. */
export type Option = string | Bilingual;

/** One question of a quiz. The text of a gap is its number, like "(1)". */
export interface QuizItem {
	text: Option;
	options: Option[];
}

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
	/** A text to read first, the same in every language. Paragraphs are parted by a line break. */
	passage?: string;
	/** quiz: the questions, in the order of the text. */
	items?: QuizItem[];
	/** choice, multi, order: what to choose from or to put in order. match: the left side. */
	options?: Option[];
	/** match: the right side, in the order it is shown. */
	targets?: Option[];
	/** gap: every accepted spelling by language, the one to show first. An answer in either language counts. */
	accepted?: { en: string[]; ua: string[] };
	/** Its text is always the same, so it is one problem whatever its seed is. */
	fixed?: boolean;
	/**
	 * number: the value. roots: every value. choice: the option index. multi: the option indexes. order: the
	 * option indexes in the right order. match: for every option, the index of its target. quiz: for every
	 * item, the index of its option. gap: not used, [].
	 */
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
	/** Always the same text (a question of a bank). */
	fixed?: boolean;
	make(rng: Rng): Pick<
		Problem,
		'text' | 'solution' | 'answer' | 'options' | 'targets' | 'accepted' | 'passage' | 'items'
	> &
		/** Only when the seed also picks the kind. */
		Partial<Pick<Problem, 'kind'>>;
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
