import indexData from '../../../data/theory/theories-index.json';
import groupData from '../../../data/theory/groups.json';
import { Lang, TheoryGroup, TheoryIndexItem } from './theory.interface';

export const THEORY_INDEX = indexData as TheoryIndexItem[];

/** The theories of a topic. */
export const inGroup = (group: TheoryGroup) =>
	THEORY_INDEX.filter((theory) => theory.n >= group.from && theory.n <= group.to);

/** The topics that have theories already: the list in `content` may be ahead of the lessons. */
export const THEORY_GROUPS = (groupData as TheoryGroup[]).filter((group) => inGroup(group).length);

export const groupLabel = (group: TheoryGroup, lang: Lang) =>
	lang === 'ua' ? (group.labelUa ?? group.label) : group.label;

export function groupOf(n: number): TheoryGroup {
	return THEORY_GROUPS.find((group) => n >= group.from && n <= group.to)!;
}

export function theoryByNumber(n: number): TheoryIndexItem | undefined {
	return THEORY_INDEX.find((theory) => theory.n === n);
}

export const THEORY_INTRO = [
	'Every theory has a short version and a detailed explanation with a worked example and the common mistakes.',
	'Read the short version first. Try the worked example yourself before checking the solution.',
];
