import { Component, signal } from '@angular/core';

@Component({
  selector: 'mx-form',
  template: `
    <form (submit)="onSubmit($event)">
      <input
        aria-label="URL to shorten"
        type="url"
        placeholder="https://example.com/long-url"
        [value]="url()"
        (input)="onInput($event)"
        required
      />
      <button type="submit" [disabled]="!url().trim()">Shorten</button>
    </form>
  `,
  styles: `
    form {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      width: 100%;
    }

    input {
      flex: 1 1 16rem;
      min-width: 0;
      padding: 0.75rem 1rem;
      font-size: 1rem;
      color: #111827;
      background: #ffffff;
      border: 1px solid #d1d5db;
      border-radius: 0.5rem;
    }

    input:focus {
      outline: 2px solid #2563eb;
      outline-offset: 1px;
      border-color: #2563eb;
    }

    button {
      padding: 0.75rem 1.25rem;
      font-size: 1rem;
      font-weight: 600;
      color: #ffffff;
      background: #2563eb;
      border: none;
      border-radius: 0.5rem;
      cursor: pointer;
    }

    button:hover:not(:disabled) {
      background: #1d4ed8;
    }

    button:disabled {
      background: #9ca3af;
      cursor: not-allowed;
    }
  `,
})
export class Form {
  url = signal('');

  onInput(event: Event): void {
    this.url.set((event.target as HTMLInputElement).value);
  }

  onSubmit(event: SubmitEvent): void {
    event.preventDefault();

    const trimmed = this.url().trim();
    if (!trimmed) {
      return;
    }

    this.url.set('');
  }
}
