import { Component, Input, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { mensagemErro } from '../core/auth.interceptor';

@Component({
  selector: 'app-redefinir-senha',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="form-estreito card">
      <h1>Nova senha</h1>
      @if (!token) { <div class="alerta erro">Link inválido. <a routerLink="/recuperar-senha">Peça um novo</a>.</div> }
      @if (msg()) { <div class="alerta ok" role="status">{{ msg() }}</div> }
      @if (erro()) { <div class="alerta erro" role="alert">{{ erro() }}</div> }
      <form (ngSubmit)="salvar()">
        <label for="senha">Nova senha (mínimo 8 caracteres)</label>
        <input id="senha" name="senha" type="password" autocomplete="new-password" minlength="8" required [(ngModel)]="senha" />
        <div class="acoes"><button class="btn" type="submit" [disabled]="enviando() || !token">Salvar senha</button></div>
      </form>
    </div>
  `,
})
export class RedefinirSenhaComponent {
  @Input() token = ''; // query param ?token=...
  private api = inject(ApiService);
  private router = inject(Router);

  senha = '';
  msg = signal('');
  erro = signal('');
  enviando = signal(false);

  salvar(): void {
    this.enviando.set(true);
    this.erro.set('');
    this.api.redefinirSenha(this.token, this.senha).subscribe({
      next: (r) => {
        this.msg.set(r.mensagem);
        setTimeout(() => this.router.navigateByUrl('/login'), 1500);
      },
      error: (e) => { this.erro.set(mensagemErro(e)); this.enviando.set(false); },
    });
  }
}
