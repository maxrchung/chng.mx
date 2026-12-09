import { Component, signal } from '@angular/core';
import { ShortenIcon } from './shorten-icon';

@Component({
  imports: [ShortenIcon],
  selector: 'mx-form',
  template: `
    <form (submit)="onSubmit($event)">
      <input
        aria-label="URL"
        name="url"
        type="url"
        placeholder="https://github.com/maxrchung/chng.mx"
        [value]="url()"
        (input)="onInput($event)"
        required
      />
      <button type="submit" aria-label="Shorten">
        <mx-shorten-icon />
      </button>
    </form>
  `,
  styles: `
    form {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
    }

    input,
    button {
      color: var(--text);
      background: var(--fg);
      border: none;
      outline: none;
    }

    input:is(:hover, :focus, :active),
    button:is(:hover, :focus, :active) {
      color: var(--fg);
      background: var(--text);
    }

    input {
      flex: 1;
      min-width: 0;
      padding: 0.75rem 1rem;
      caret-shape: block;
      caret-color: var(--fg);
    }

    input::placeholder {
      color: currentColor;
      opacity: 0.5;
    }

    input::selection {
      color: var(--text);
      background: var(--fg);
    }

    button {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 3rem;
      width: 3rem;
      cursor: pointer;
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
