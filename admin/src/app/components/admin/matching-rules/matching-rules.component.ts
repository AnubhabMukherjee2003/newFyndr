
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ResolverService } from '@/src/app/services/resolver.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-matching-rules',
  templateUrl: './matching-rules.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
})
export class MatchingRulesComponent {
  // Signals for each setting with default values
  skillWeight = signal(75);
  categoryMatchEnabled = signal(true);
  categoryMatchBoost = signal(20);
  stageCompatibility = signal<'Strict' | 'Flexible'>('Strict');
  geographyPriority = signal<'Local First' | 'Country Wide' | 'Global'>('Local First');

  showSaveConfirmation = signal(false);

  constructor(private api: ResolverService) {

  }

  ngOnInit() {
    this.loadRules();
  }

  loadRules() {
  this.api.getMatchingRules().subscribe({
    next: (res) => {
      // Skill weight
      if (res.skillWeight !== undefined) {
        this.skillWeight.set(res.skillWeight);
      }

      // Category match ON / OFF
      if (res.categoryMatchEnabled !== undefined) {
        this.categoryMatchEnabled.set(res.categoryMatchEnabled);
      }

      // Category match boost (separate rule type)
      if (res.categoryMatchBoost !== undefined) {
        this.categoryMatchBoost.set(res.categoryMatchBoost);
      }

      // Stage compatibility
      if (res.stageCompatibility) {
        this.stageCompatibility.set(
          res.stageCompatibility === 'strict' ? 'Strict' : 'Flexible'
        );
      }

      // Geography priority
      if (res.geographyPriority) {
        this.geographyPriority.set(
          res.geographyPriority === 'local'
            ? 'Local First'
            : res.geographyPriority === 'country'
            ? 'Country Wide'
            : 'Global'
        );
      }
    },
    error: () => {
      Swal.fire('Error', 'Failed to load matching rules', 'error');
    },
  });
}


  saveSettings() {
  const payload = {
    // 1️⃣ Skill weight
    skillWeight: this.skillWeight(),

    // 2️⃣ Category match ON/OFF
    categoryMatchEnabled: this.categoryMatchEnabled(),

    // 3️⃣ Category match boost (separate rule type)
    categoryMatchBoost: this.categoryMatchBoost(),

    // 4️⃣ Stage compatibility
    stageCompatibility:
      this.stageCompatibility() === 'Strict' ? 'strict' : 'flexible',

    // 5️⃣ Geography priority
    geographyPriority:
      this.geographyPriority() === 'Local First'
        ? 'local'
        : this.geographyPriority() === 'Country Wide'
        ? 'country'
        : 'global',
  };

  Swal.fire({
    title: 'Saving matching rules...',
    allowOutsideClick: false,
    didOpen: () => Swal.showLoading(),
  });

  this.api.saveMatchingRules(payload).subscribe({
    next: () => {
      Swal.fire('Saved', 'Matching rules updated successfully', 'success');
      this.loadRules(); // REQUIRED (upsert-by-code)
    },
    error: () => {
      Swal.fire('Error', 'Failed to update matching rules', 'error');
    },
  });
}



  resetDefaults() {
    Swal.fire({
      title: 'Reset matching rules?',
      text: 'All rules will be restored to system defaults',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Reset',
    }).then(result => {
      if (!result.isConfirmed) return;

      this.api.resetRules().subscribe({
        next: () => {
          Swal.fire('Reset', 'Matching rules reset to defaults', 'success');
          this.loadRules();
        },
        error: () => {
          Swal.fire('Error', 'Failed to reset matching rules', 'error');
        },
      });
    });
  }


  // Helper for select change event
  onStageCompatibilityChange(event: Event) {
    this.stageCompatibility.set((event.target as HTMLSelectElement).value as 'Strict' | 'Flexible');
  }

  onGeographyPriorityChange(event: Event) {
    this.geographyPriority.set((event.target as HTMLSelectElement).value as 'Local First' | 'Country Wide' | 'Global');
  }


}
