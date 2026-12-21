import { Component, Input } from '@angular/core';
import { ModuleInputType } from '../../../services/admin-configuration.service';
import { optionsOf } from './module-presentation';

@Component({
  selector: 'app-question-preview',
  standalone: true,
  template: `
    <div class="rounded-lg border border-gray-200 bg-gray-50 p-3" aria-label="Question preview">
      <p class="mb-3 break-words text-sm font-semibold text-gray-800">{{ question || 'Your question will appear here' }}</p>
      @switch (inputType) {
        @case ('SINGLE_SELECT') {
          @for (answer of answers; track $index) {
            <div class="mb-1 flex items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm text-gray-600"><span class="h-4 w-4 shrink-0 rounded-full border border-gray-400"></span>{{ answer.label || answer.value }}</div>
          } @empty { <p class="text-xs text-gray-500">Add answer options to preview them.</p> }
        }
        @case ('MULTI_SELECT') {
          @for (answer of answers; track $index) {
            <div class="mb-1 flex items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm text-gray-600"><span class="h-4 w-4 shrink-0 rounded border border-gray-400"></span>{{ answer.label || answer.value }}</div>
          } @empty { <p class="text-xs text-gray-500">Add answer options to preview them.</p> }
        }
        @case ('BOOLEAN') { <div class="flex gap-2"><span class="rounded-md border bg-white px-4 py-2 text-sm text-gray-600">Yes</span><span class="rounded-md border bg-white px-4 py-2 text-sm text-gray-600">No</span></div> }
        @case ('RANGE') { <div class="grid grid-cols-2 gap-2"><span class="rounded-md border bg-white p-2 text-sm text-gray-500">Minimum</span><span class="rounded-md border bg-white p-2 text-sm text-gray-500">Maximum</span></div> }
        @case ('NUMBER') { <div class="rounded-md border bg-white p-3 text-sm text-gray-500">Enter a number</div> }
        @case ('TEXTAREA') { <div class="min-h-20 rounded-md border bg-white p-3 text-sm text-gray-500">Write your answer</div> }
        @default { <div class="rounded-md border bg-white p-3 text-sm text-gray-500">Enter your answer</div> }
      }
    </div>
  `,
})
export class QuestionPreviewComponent {
  @Input() question: string | null | undefined = '';
  @Input() inputType: ModuleInputType = 'TEXT';
  @Input() options: unknown;
  get answers() { return optionsOf(this.options); }
}
