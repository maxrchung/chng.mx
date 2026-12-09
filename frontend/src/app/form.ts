import { Component, signal } from '@angular/core';
import { CheckIcon } from './check-icon';
import { CopyIcon } from './copy-icon';
import { ShortenIcon } from './shorten-icon';

type FormState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'success'; shortUrl: string };

@Component({
  imports: [ShortenIcon, CopyIcon, CheckIcon],
  selector: 'mx-form',
  template: `
    @let current = state();
    <form novalidate (submit)="onSubmit($event)">
      <input
        aria-label="url"
        name="url"
        type="url"
        placeholder="https://github.com/maxrchung/chng.mx"
        [value]="url()"
        [disabled]="current.kind === 'loading'"
        (input)="onInput($event)"
      />
      <button type="submit" aria-label="Shorten" [disabled]="current.kind === 'loading'">
        <mx-shorten-icon />
      </button>
    </form>

    <div class="result" aria-live="polite">
      @switch (current.kind) {
        @case ('loading') {
          <span class="spinner" role="status" aria-label="Shortening"></span>
        }
        @case ('error') {
          <p class="error" role="alert">{{ current.message }}</p>
        }
        @case ('success') {
          <a
            [href]="current.shortUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            {{ current.shortUrl }}
          </a>
          <button
            type="button"
            [attr.aria-label]="copied() ? 'Copied' : 'Copy link'"
            (click)="onCopy(current.shortUrl)"
          >
            @if (copied()) {
              <mx-check-icon />
            } @else {
              <mx-copy-icon />
            }
          </button>
        }
      }
    </div>
  `,
  styles: `
    form {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
    }

    input,
    button,
    a {
      color: var(--text);
      background: var(--fg);
      border: none;
      outline: none;
    }

    input:not(:disabled):is(:hover, :focus, :active),
    button:not(:disabled):is(:hover, :focus, :active),
    a:is(:hover, :focus, :active) {
      color: var(--fg);
      background: var(--text);
    }

    input:disabled,
    button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    input,
    a {
      flex: 1;
      min-width: 0;
      height: 3rem;
      padding: 0.75rem 1rem;
      line-height: 1.5rem;
      text-decoration: none;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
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

    .result {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      height: 3rem;
      margin-top: 1rem;
    }

    .spinner {
      width: 1.5rem;
      height: 1.5rem;
      border: 0.5rem solid var(--fg);
      background: var(--text);
      animation: spin 1s ease-in-out infinite;
    }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }

    .error {
      color: var(--fg);
    }
  `,
})
export class Form {
  url = signal('');
  state = signal<FormState>({ kind: 'idle' });
  copied = signal(false);
  copyTimer?: ReturnType<typeof setTimeout>;
  errorTimer?: ReturnType<typeof setTimeout>;

  showError(message: string): void {
    clearTimeout(this.errorTimer);
    if (this.state().kind === 'error') {
      this.state.set({ kind: 'idle' });
      this.errorTimer = setTimeout(() => {
        this.state.set({ kind: 'error', message });
      }, 100);
    } else {
      this.state.set({ kind: 'error', message });
    }
  }

  onCopy(shortUrl: string): void {
    navigator.clipboard?.writeText(shortUrl);
    this.copied.set(true);
    clearTimeout(this.copyTimer);
    this.copyTimer = setTimeout(() => {
      this.copied.set(false);
    }, 3000);
  }

  onInput(event: Event): void {
    this.url.set((event.target as HTMLInputElement).value);

    clearTimeout(this.errorTimer);
    if (this.state().kind === 'error') {
      this.state.set({ kind: 'idle' });
    }
  }

  onSubmit(event: SubmitEvent): void {
    event.preventDefault();

    if (this.state().kind === 'loading') {
      return;
    }

    const trimmed = this.url().trim();
    if (!trimmed) {
      this.showError('Enter a link.');
      return;
    }

    const candidate = /^[a-zA-Z][a-zA-Z\d+-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;

    let parsed: URL;
    try {
      parsed = new URL(candidate);
    } catch {
      this.showError('Enter a valid link.');
      return;
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      this.showError('Use an http or https link.');
      return;
    }

    const host = parsed.hostname;
    if (!host.includes('.') || host.startsWith('.') || host.endsWith('.') || host.includes('..')) {
      this.showError('Enter a valid link.');
      return;
    }

    if (host === 'chng.mx' || host.endsWith('.chng.mx')) {
      this.showError('Already a chng.mx link.');
      return;
    }

    clearTimeout(this.errorTimer);
    clearTimeout(this.copyTimer);
    this.copied.set(false);
    this.state.set({ kind: 'loading' });

    // TODO: replace with Go API call using parsed.href
    setTimeout(() => {
      this.state.set({ kind: 'success', shortUrl: 'https://chng.mx/abc123' });
    }, 1000);
  }
}
