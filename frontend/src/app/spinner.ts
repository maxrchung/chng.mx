import { Component } from '@angular/core';

@Component({
  selector: 'mx-spinner',
  template: `<span role="status" aria-label="Shortening"></span>`,
  styles: `
    span {
      display: block;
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
  `,
})
export class Spinner {}
