import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-shorten-form',
  template: `
    <form class="shorten-form" (submit)="onSubmit($event)">
      <label class="sr-only" for="url-input">URL to shorten</label>
      <input
        id="url-input"
        type="url"
        placeholder="https://example.com/long-url"
        [value]="url()"
        (input)="onInput($event)"
        required
      />
      <button type="submit" [disabled]="!url().trim()">Shorten</button>
    </form>

    @if (submittedUrl(); as link) {
      <p class="status">Ready to shorten: <span>{{ link }}</span></p>
    }
  `,
  styles: `
    .shorten-form {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      width: 100%;
    }

    .shorten-form input {
      flex: 1 1 16rem;
      min-width: 0;
      padding: 0.75rem 1rem;
      font-size: 1rem;
      color: #111827;
      background: #ffffff;
      border: 1px solid #d1d5db;
      border-radius: 0.5rem;
    }

    .shorten-form input:focus {
      outline: 2px solid #2563eb;
      outline-offset: 1px;
      border-color: #2563eb;
    }

    .shorten-form button {
      padding: 0.75rem 1.25rem;
      font-size: 1rem;
      color: #ffffff;
      background: #2563eb;
      border: none;
      border-radius: 0.5rem;
      cursor: pointer;
    }

    .shorten-form button:hover:not(:disabled) {
      background: #1d4ed8;
    }

    .shorten-form button:disabled {
      background: #9ca3af;
      cursor: not-allowed;
    }

    .status {
      margin-top: 1rem;
      font-size: 0.95rem;
      color: #374151;
      word-break: break-all;
    }

    .status span {
      color: #111827;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }
  `,
})
export class ShortenForm {
  url = signal('');
  submittedUrl = signal<string | null>(null);

  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.url.set(input.value);
  }

  onSubmit(event: SubmitEvent): void {
    event.preventDefault();

    const trimmed = this.url().trim();
    if (!trimmed) {
      return;
    }

    this.submittedUrl.set(trimmed);
    this.url.set('');
  }
}
