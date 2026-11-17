import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Shared shell every lab page renders inside. Gives every lab the same
 * header/title treatment and page padding — change it here, every lab
 * updates. Lab-specific content goes through <ng-content>.
 *
 * Usage in a lab page template:
 *   <app-lab-layout title="8-Puzzle Solver" subtitle="Search algorithm visualizer">
 *     ...lab-specific markup...
 *   </app-lab-layout>
 */
@Component({
  selector: 'app-lab-layout',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="lab-shell">
      <header class="lab-header">
        <h1>{{ title }}</h1>
        <p *ngIf="subtitle" class="lab-subtitle">{{ subtitle }}</p>
      </header>
      <main class="lab-content">
        <ng-content></ng-content>
      </main>
    </div>
  `,
  styles: [`
    .lab-shell {
      min-height: 100vh;
      background: var(--lab-bg);
      color: var(--lab-text);
      font-family: var(--lab-font);
    }
    .lab-header {
      background: var(--lab-header-bg);
      padding: 20px 32px;
      border-bottom: 1px solid var(--lab-border);
    }
    .lab-header h1 {
      margin: 0;
      font-size: 1.5rem;
      color: var(--lab-header-text);
    }
    .lab-subtitle {
      margin: 4px 0 0;
      color: var(--lab-header-text);
      opacity: 0.85;
      font-size: 0.9rem;
    }
    .lab-content {
      padding: 24px 32px 48px;
    }
  `],
})
export class LabLayoutComponent {
  @Input() title = '';
  @Input() subtitle = '';
}
