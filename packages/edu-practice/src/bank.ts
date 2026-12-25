import { createRng } from './random.js';
import type { Problem, Template } from './types.js';

const MAX_SEED = 1_000_000_000;

export interface PracticeBank {
	readonly templates: readonly Template[];
	/** Rebuilds a problem from its id (`template:seed`); null when its template no longer exists. */
	build(id: string): Problem | null;
	/**
	 * A new problem near a rating, from one topic (a group id) or from everything (`mixed`). The kinds of
	 * the problems in `avoid` (their ids) are skipped while there are others.
	 */
	pick(scope: string, rating: number, avoid?: readonly string[]): Problem | null;
	/** A new problem for one theory, not from `avoidTemplate` while there are others. */
	forTheory(theory: number, avoidTemplate?: string): Problem | null;
	/** How many templates a topic has. */
	count(scope: string): number;
	/**
	 * The problems of a race, as ids for `build`. The same seed, scope and count always give the same
	 * list, from easy to hard, so only those three numbers need saving.
	 */
	round(seed: number, scope: string, count: number): string[];
}

/** Everything an app can do with its list of problem templates. `random` is replaced in tests. */
export function createBank(
	templates: readonly Template[],
	random: () => number = Math.random,
): PracticeBank {
	const byId = new Map(templates.map(template => [template.id, template]));
	const inScope = (scope: string) =>
		templates.filter(template => scope === 'mixed' || template.group === scope);

	const build = (id: string): Problem | null => {
		const [templateId, seed] = id.split(':');
		const template = byId.get(templateId);
		if (!template || !/^\d+$/.test(seed ?? '')) return null;
		const { make, ...rest } = template;
		return { ...rest, id, template: template.id, ...template.make(createRng(Number(seed))) };
	};
	const fresh = (template: Template) =>
		build(`${template.id}:${Math.floor(random() * MAX_SEED)}`);

	return {
		templates,
		build,
		count: scope => inScope(scope).length,
		pick(scope, rating, avoid = []) {
			const pool = inScope(scope);
			if (!pool.length) return null;
			// weight each template by how close its rating is to the learner's: a bell curve, so a beginner is not given hard problems
			const weighted = pool.map(template => ({
				template,
				weight: Math.max(0.001, Math.exp(-(((template.rating - rating) / 150) ** 2))),
			}));
			const recent = new Set(avoid.map(id => id.split(':')[0]));
			const unseen = weighted.filter(item => !recent.has(item.template.id));
			const options = unseen.length ? unseen : weighted;
			let left = random() * options.reduce((sum, item) => sum + item.weight, 0);
			for (const item of options) {
				left -= item.weight;
				if (left <= 0) return fresh(item.template);
			}
			return fresh(options[0].template);
		},
		forTheory(theory, avoidTemplate) {
			const pool = templates.filter(template => template.theory === theory);
			if (!pool.length) return null;
			const unseen = pool.filter(template => template.id !== avoidTemplate);
			const options = unseen.length ? unseen : pool;
			return fresh(options[Math.floor(random() * options.length)]);
		},
		round(seed, scope, count) {
			const pool = inScope(scope);
			if (!pool.length) return [];
			const rng = createRng(seed);
			const items: { id: string; rating: number }[] = [];
			// every problem type once before any repeats, so a round is varied
			while (items.length < count) {
				for (const template of rng.shuffle(pool)) {
					if (items.length >= count) break;
					items.push({
						id: `${template.id}:${rng.int(1, 999_999_999)}`,
						rating: template.rating,
					});
				}
			}
			// stable sort by problem rating: easier first, ties keep the shuffled order
			return items.sort((a, b) => a.rating - b.rating).map(item => item.id);
		},
	};
}
