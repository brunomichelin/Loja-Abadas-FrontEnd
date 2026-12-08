import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { mensagemErro } from '../core/auth.interceptor';

@Component({
  selector: 'app-recuperar-senha',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="form-estreito card">
      <h1>Recuperar senha</h1>
      @if (msg()) { <div class="alerta ok" role="status">{{ msg() }}</div> }
      @if (erro()) { <div class="alerta erro" role="alert">{{ erro() }}</div> }
      <form (ngSubmit)="enviar()">
        <label for="email">E-mail da sua conta</label>
        <input id="email" name="email" type="email" required [(ngModel)]="email" />
        <div class="acoes"><button class="btn" type="submit" [disabled]="enviando()">Enviar link</button></div>
      </form>
      <p><a routerLink="/login">Voltar ao login</a></p>
    </div>
  `,
})
export class RecuperarSenhaComponent {
  private api = inject(ApiService);
  email = '';
  msg = signal('');
  erro = signal('');
  enviando = signal(false);

  enviar(): void {
    this.enviando.set(true);
    this.erro.set('');
    this.api.recuperarSenha(this.email).subscribe({
      next: (r) => { this.msg.set(r.mensagem); this.enviando.set(false); },
      error: (e) => { this.erro.set(mensagemErro(e)); this.enviando.set(false); },
    });
  }
}
