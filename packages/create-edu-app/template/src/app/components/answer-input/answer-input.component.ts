import {
	afterNextRender,
	afterRenderEffect,
	Component,
	computed,
	ElementRef,
	inject,
	Injector,
	input,
	model,
	output,
	viewChild,
} from '@angular/core';
import { isTyped, optionText, Problem } from '@wawjs/edu-practice';
import { I18nService } from '../../feature/i18n/i18n.service';
import { TPipe } from '../../feature/i18n/t.pipe';
import { Answer, unreadableHint } from '../../feature/practice/practice.util';
import { langOf } from '../../feature/theory/theory.util';

/** The field, the options, the steps, the pairs or the questions about a text of any kind of problem. The page keeps the answer and checks it. */
@Component({
	selector: 'app-answer-input',
	imports: [TPipe],
	templateUrl: './answer-input.component.html',
	host: { class: 'flex flex-col gap-3' },
})
export class AnswerInputComponent {
	private readonly _i18n = inject(I18nService);
	private readonly _injector = inject(Injector);
	private readonly _field = viewChild<ElementRef<HTMLInputElement>>('field');

	readonly problem = input.required<Problem>();
	/** Starts as `startAnswer(problem)`. */
	readonly answer = model.required<Answer>();
	/** After the answer is checked. */
	readonly locked = input(false);
	/** The last check could not read the answer. */
	readonly unreadable = input(false);
	/** Enter in the text field: check, or go on when the answer is locked. */
	readonly enter = output<void>();

	protected readonly typed = computed(() => isTyped(this.problem()));
	protected readonly chosen = computed(() => this.answer() as number[]);
	protected readonly hint = computed(() => unreadableHint(this.problem()));
	private readonly _lang = computed(() => langOf(this._i18n.language()));
	protected readonly options = computed(() =>
		(this.problem().options ?? []).map((option) => optionText(option, this._lang())),
	);
	protected readonly targets = computed(() =>
		(this.problem().targets ?? []).map((target) => optionText(target, this._lang())),
	);

	/** Long targets, like whole notices, do not fit into a select: they stand above it, and it offers their letters. */
	protected readonly lettered = computed(() => this.targets().some((target) => target.length > 45));
	protected readonly letter = (index: number) => String.fromCharCode(65 + index);
	protected readonly items = computed(() =>
		(this.problem().items ?? []).map(({ text, options }) => ({
			text: optionText(text, this._lang()),
			options: options.map((option) => optionText(option, this._lang())),
		})),
	);

	constructor() {
		// every new problem that is typed takes the keyboard
		afterRenderEffect(() => {
			this.problem();
			this._field()?.nativeElement.focus();
		});
	}

	protected onType(event: Event) {
		this.answer.set((event.target as HTMLInputElement).value);
	}

	protected toggle(index: number) {
		if (this.problem().kind === 'choice') this.answer.set([index]);
		else
			this.answer.set(
				this.chosen().includes(index)
					? this.chosen().filter((item) => item !== index)
					: [...this.chosen(), index],
			);
	}

	/** Moves a step up or down. The button moves with it, so it gets the focus back. */
	protected move(place: number, by: -1 | 1, event: Event) {
		const other = place + by;
		if (this.locked() || other < 0 || other >= this.chosen().length) return;
		const steps = [...this.chosen()];
		[steps[place], steps[other]] = [steps[other], steps[place]];
		this.answer.set(steps);
		const button = event.currentTarget as HTMLElement;
		afterNextRender(() => button.focus(), { injector: this._injector });
	}

	protected pair(option: number, event: Event) {
		this.set(option, Number((event.target as HTMLSelectElement).value));
	}

	/** Sets the answer at one place: the target of an option, or the option of a question about a text. */
	protected set(place: number, value: number) {
		this.answer.set(this.chosen().map((item, index) => (index === place ? value : item)));
	}
}
