import { Question, questionTemplates, Template } from '@wawjs/edu-practice';
import questions from '../../../data/practice/questions.json';

/**
 * Problems made by code, with new numbers every time (see `Template` of @wawjs/edu-practice, and the Maths app for
 * many examples). Leave it empty when every question is written in `content/questions`.
 */
export const GENERATED: Template[] = [];

/** Everything the app can ask. */
export const TEMPLATES: Template[] = [...questionTemplates(questions as Question[]), ...GENERATED];
