import { Component } from '@angular/core';

@Component({
  selector: 'app-quem-somos',
  standalone: true,
  template: `
    <section class="quem-somos">
      <h1>Quem somos</h1>
      <div class="card perfil">
        <img src="/assets/sirlene.png" alt="Dona Sirlene de Fátima Michelin Silva" />
        <div class="perfil-conteudo">
          <p>
            A Garra Brasil é uma loja dedicada a peças personalizadas,
            feitas para ajudar você a criar algo com a sua identidade.
          </p>
          <p>
            Para tirar dúvidas ou falar sobre seu pedido, entre em contato pelo
            WhatsApp com <strong>Sirlene de Fátima Michelin Silva</strong>.
          </p>
          <a
            class="btn"
            href="https://wa.me/5511966252883"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Conversar com Sirlene pelo WhatsApp"
          >
            WhatsApp: (11) 96625-2883
          </a>
        </div>
      </div>
    </section>
  `,
  styles: [`
    .quem-somos { max-width: 720px; margin: 0 auto; }
    .quem-somos p { margin: 0 0 16px; }
    .perfil { display: flex; align-items: center; gap: 24px; }
    .perfil img { width: 220px; aspect-ratio: 1; object-fit: cover; border-radius: 50%; flex: 0 0 auto; }
    .perfil-conteudo { min-width: 0; }
    @media (max-width: 600px) {
      .perfil { flex-direction: column; align-items: flex-start; }
      .perfil img { width: min(220px, 100%); align-self: center; }
    }
  `],
})
export class QuemSomosComponent {}
