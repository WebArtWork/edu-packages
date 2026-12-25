import { Component, computed, input } from '@angular/core';

/** The text a question asks about, paragraph by paragraph. Shows nothing when the question has none. */
@Component({
	selector: 'app-passage',
	template: `
		@if (paragraphs().length) {
			<div class="flex flex-col gap-3 rounded-lg bg-soft p-4">
				@for (paragraph of paragraphs(); track $index) {
					<p class="m-0 text-base leading-relaxed">{{ paragraph }}</p>
				}
			</div>
		}
	`,
})
export class PassageComponent {
	readonly text = input<string>();
	protected readonly paragraphs = computed(() => this.text()?.split('\n') ?? []);
}
