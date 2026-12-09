import { Component } from '@angular/core';

@Component({
  selector: 'mx-check-icon',
  template: `
    <svg viewBox="0 -960 960 960" aria-hidden="true">
      <path d="M382-240 154-468l57-57 171 171 367-367 57 57-424 424Z" />
    </svg>
  `,
  styles: `
    svg {
      display: block;
      width: 1.5rem;
      height: 1.5rem;
      fill: currentColor;
    }
  `,
})
export class CheckIcon {}
