import type { Problem, Template } from './types.js';

/** One word to learn, as `edu-content import` makes it from `content/words`. */
export interface Word {
	/** Stays the same while the list grows: saved mistakes point to it. No colon. */
	id: string;
	theory: number;
	group: string;
	/** The word or phrase in the language being learned. */
	word: string;
	translation: string;
	/** A sentence with the word, which stands between asterisks: "She *borrowed* my pen." */
	example: string;
}

/** An easy question, so new words meet the learner early. */
const RATING = 1100;
const OPTIONS = 4;

/** The example as it is read, without the asterisks. */
export const exampleText = ({ example }: Pick<Word, 'example'>): string =>
	example.replaceAll('*', '');

/**
 * Words as templates, next to the questions of a bank. The seed picks the way a word is asked: its meaning, the word
 * for a meaning, or the word typed into its example. Wrong options are other words of the same lesson.
 */
export function wordTemplates(words: readonly Word[]): Template[] {
	return words.map(item => {
		const { id, theory, group, word, translation, example } = item;
		const solution = {
			en: `${word}: ${translation}. ${exampleText(item)}`,
			ua: `${word}: ${translation}. ${exampleText(item)}`,
		};
		// two words with one translation would both be right
		const others = words.filter(
			other =>
				other.theory === theory && other.word !== word && other.translation !== translation,
		);
		return {
			id,
			theory,
			group,
			level: 1,
			rating: RATING,
			// the kind of the problem that is made may be another one, see `make`
			kind: 'choice',
			fixed: true,
			make: rng => {
				const way = others.length < 2 ? 2 : rng.int(0, 2);
				if (way === 2) {
					const form = /\*([^*]+)\*/.exec(example)![1];
					const sentence = example.replace(/\*[^*]+\*/, '___');
					return {
						kind: 'gap',
						text: {
							en: `${sentence} Type the missing word or phrase (${translation}).`,
							ua: `${sentence} Впишіть пропущене слово або вислів (${translation}).`,
						},
						accepted: { en: [form], ua: [form] },
						answer: [],
						solution,
					};
				}
				const side = way ? 'word' : 'translation';
				const wrong = [...new Set(rng.shuffle(others).map(other => other[side]))];
				const options = rng.shuffle([item[side], ...wrong.slice(0, OPTIONS - 1)]);
				return {
					text: way
						? {
								en: `Which word or phrase means “${translation}”?`,
								ua: `Яке слово або вислів означає «${translation}»?`,
							}
						: { en: `What does “${word}” mean?`, ua: `Що означає «${word}»?` },
					options,
					answer: options.indexOf(item[side]),
					solution,
				} satisfies Partial<Problem>;
			},
		};
	});
}
