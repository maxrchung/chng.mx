import { Component, signal } from '@angular/core';

@Component({
  selector: 'mx-form',
  template: `
    <form (submit)="onSubmit($event)">
      <input
        aria-label="URL"
        type="url"
        placeholder="https://github.com/maxrchung/chng.mx"
        [value]="url()"
        (input)="onInput($event)"
        required
      />
      <button type="submit">Shorten</button>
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
      flex: 1 1 16rem;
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
      padding: 0.75rem 1.25rem;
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
