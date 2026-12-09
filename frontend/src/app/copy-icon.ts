import { Component } from '@angular/core';

@Component({
  selector: 'mx-copy-icon',
  template: `
    <svg viewBox="0 -960 960 960" aria-hidden="true">
      <path d="M280-280V-840H840V-280ZM360-360H760V-760H360ZM120-120V-680H200V-200H680V-120Z" />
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
export class CopyIcon {}
