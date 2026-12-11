import { Component, isDevMode, signal } from '@angular/core';
import { CheckIcon } from './icons/check-icon';
import { CopyIcon } from './icons/copy-icon';
import { ShortenIcon } from './icons/shorten-icon';
import { Spinner } from './spinner';

type FormState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'success'; id: string; url: string };

@Component({
  imports: [ShortenIcon, CopyIcon, CheckIcon, Spinner],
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

    <div aria-live="polite">
      @switch (current.kind) {
        @case ('loading') {
          <mx-spinner />
        }
        @case ('error') {
          <p role="alert">{{ current.message }}</p>
        }
        @case ('success') {
          <a
            [href]="current.url"
            target="_blank"
            rel="noopener noreferrer"
          >
            chng.mx/{{ current.id }}
          </a>
          <button
            type="button"
            [attr.aria-label]="copied() ? 'Copied' : 'Copy link'"
            (click)="onCopy(current.url)"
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

    div {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      height: 3rem;
      margin-top: 1rem;
    }

    p {
      color: var(--fg);
    }
  `,
})
export class Form {
  api = isDevMode() ? 'http://localhost:8080/shorten' : '/shorten';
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

  async onCopy(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      this.copied.set(true);
      clearTimeout(this.copyTimer);
      this.copyTimer = setTimeout(() => {
        this.copied.set(false);
      }, 3000);
    } catch {}
  }

  onInput(event: Event): void {
    this.url.set((event.target as HTMLInputElement).value);

    clearTimeout(this.errorTimer);
    if (this.state().kind === 'error') {
      this.state.set({ kind: 'idle' });
    }
  }

  async onSubmit(event: SubmitEvent) {
    event.preventDefault();

    if (this.state().kind === 'loading') {
      return;
    }

    const trimmed = this.url().trim();
    if (!trimmed) {
      this.showError('Enter a link.');
      return;
    }

    if (trimmed.length > 2048) {
      this.showError('Enter a link under 2048 characters.');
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
      this.showError('Enter an http or https link.');
      return;
    }

    const host = parsed.hostname;
    if (!host.includes('.') || host.startsWith('.') || host.endsWith('.') || host.includes('..')) {
      this.showError('Enter a valid link.');
      return;
    }

    if (host === 'chng.mx' || host.endsWith('.chng.mx')) {
      this.showError('Enter a link outside of chng.mx.');
      return;
    }

    clearTimeout(this.errorTimer);
    clearTimeout(this.copyTimer);
    this.copied.set(false);
    this.state.set({ kind: 'loading' });

    const minDelay = new Promise((resolve) => setTimeout(resolve, 1000));

    try {
      const res = await fetch(this.api, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: parsed.href }),
      });

      const data: { id?: string; url?: string; error?: string } = await res.json();
      await minDelay;

      if (!res.ok || !data?.id || !data?.url) {
        this.showError(data?.error ?? 'Wait a moment and try again.');
        return;
      }

      this.state.set({ kind: 'success', id: data.id, url: data.url });
    } catch {
      await minDelay;
      this.showError('Wait a moment and try again.');
    }
  }
}
