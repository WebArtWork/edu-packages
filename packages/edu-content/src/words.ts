/** One word of a list: the `Word` of `@wawjs/edu-practice`. */
export interface Word {
	id: string;
	theory: number;
	group: string;
	word: string;
	translation: string;
	/** A sentence with the word between asterisks. */
	example: string;
}

/**
 * Reads the words of one theory: `content/words/<theory>.md`, a line "- word | переклад | An example with the
 * *word*." for each. `errors` lists everything wrong with the file. The topic (`group`) is filled in by the import.
 */
export function parseWords(source: string, theory: number): { words: Word[]; errors: string[] } {
	const errors: string[] = [];
	const words: Word[] = [];
	const text = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
	if (text.includes('\u2014')) errors.push('an em dash is not allowed');
	const [head, ...lines] = text.split('\n').filter(line => line.trim());
	if (Number(/^# (\d+)\./.exec(head ?? '')?.[1]) !== theory)
		errors.push(`the first line must be "# ${theory}. Title of the theory"`);
	if (!lines.length) errors.push('no words');
	const seen = new Set<string>();
	for (const line of lines) {
		const sides = line.startsWith('- ') ? line.slice(2).split(' | ') : [];
		const [word, translation, example] = sides.map(side => side.trim());
		if (sides.length !== 3 || !word || !translation || !example) {
			errors.push(`not a "- word | переклад | An example with the *word*." line: ${line}`);
			continue;
		}
		if (!/^[^*]*\*[^*\s]([^*]*[^*\s])?\*[^*]*$/.test(example))
			errors.push(`${word}: the example needs the word once between asterisks`);
		if (seen.has(word)) errors.push(`${word}: twice in the list`);
		seen.add(word);
		// the place of the word stays, so saved mistakes still find it when the list grows
		words.push({
			id: `w${theory}-${words.length + 1}`,
			theory,
			group: '',
			word,
			translation,
			example,
		});
	}
	return { words, errors };
}
