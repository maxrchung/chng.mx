import { Component } from '@angular/core';
import { Form } from './form';

@Component({
  imports: [Form],
  selector: 'mx-root',
  template: `
    <main>
      <h1>chng.mx</h1>
      <p class="subtitle">Hola. This is a link shortener.</p>
      <mx-form />
    </main>
  `,
  styles: `
    main {
      display: flex;
      flex-direction: column;
      justify-content: center;
      min-height: 100vh;
      padding: 1rem;
    }

    h1 {
      font-size: 2rem;
      letter-spacing: -0.02em;
    }

    p {
      margin-bottom: 1rem;
    }
  `,
})
export class Root { }
