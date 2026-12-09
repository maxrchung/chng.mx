import { Component } from '@angular/core';
import { Form } from './form';

@Component({
  imports: [Form],
  selector: 'mx-root',
  template: `
    <main class="container">
      <h1>chng.mx</h1>
      <p class="subtitle">Paste a long link to shorten it.</p>
      <mx-form />
    </main>
  `,
  styles: `
    :host {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      padding: 2rem 1rem;
    }

    .container {
      width: 100%;
      max-width: 560px;
    }

    h1 {
      margin: 0 0 0.5rem;
      font-size: 2rem;
      font-weight: 700;
      letter-spacing: -0.02em;
    }

    .subtitle {
      margin: 0 0 1.5rem;
      color: #4b5563;
    }
  `,
})
export class Root {}
