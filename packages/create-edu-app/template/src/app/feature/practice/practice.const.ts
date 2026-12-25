import { Rank } from '@wawjs/edu-practice';

/** Give the ranks names from your subject. A learner starts at 1000; questions are rated 1200, 1500 and 1800 by level. */
export const RANKS: Rank[] = [
	{ name: 'Beginner', nameUa: 'Новачок', from: 0 },
	{ name: 'Student', nameUa: 'Учень', from: 1100 },
	{ name: 'Explorer', nameUa: 'Дослідник', from: 1250 },
	{ name: 'Specialist', nameUa: 'Фахівець', from: 1450 },
	{ name: 'Expert', nameUa: 'Експерт', from: 1650 },
	{ name: 'Scientist', nameUa: 'Науковець', from: 1850 },
];
