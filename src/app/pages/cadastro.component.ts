import { Component, Input, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { mensagemErro } from '../core/auth.interceptor';
import { mascaraCelular, mascaraCpf } from '../shared/util';

@Component({
  selector: 'app-cadastro',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="form-estreito card">
      <h1>Criar conta</h1>
      @if (erro()) { <div class="alerta erro" role="alert">{{ erro() }}</div> }
      <form (ngSubmit)="cadastrar()">
        <label for="nome">Nome completo</label>
        <input id="nome" name="nome" autocomplete="name" required [(ngModel)]="nome" />
        <label for="cpf">CPF</label>
        <input id="cpf" name="cpf" inputmode="numeric" autocomplete="off" required [ngModel]="cpf" (ngModelChange)="cpf = mascaraCpf($event)" placeholder="000.000.000-00" />
        <label for="email">E-mail</label>
        <input id="email" name="email" type="email" autocomplete="email" required [(ngModel)]="email" />
        <label for="cel">Celular (WhatsApp)</label>
        <input id="cel" name="cel" inputmode="tel" autocomplete="tel" required [ngModel]="celular" (ngModelChange)="celular = mascaraCelular($event)" placeholder="(11) 90000-0000" />
        <label for="senha">Senha (mínimo 8 caracteres)</label>
        <input id="senha" name="senha" type="password" autocomplete="new-password" minlength="8" required [(ngModel)]="senha" />
        <label class="check">
          <input type="checkbox" name="aceite" [(ngModel)]="aceite" />
          <span>Li e aceito os termos de uso e a política de privacidade (LGPD). Entendo que peças personalizadas são feitas sob encomenda.</span>
        </label>
        <div class="acoes">
          <button class="btn" type="submit" [disabled]="enviando()">Criar conta</button>
        </div>
      </form>
      <p>Já tem conta? <a routerLink="/login" [queryParams]="voltar ? { voltar } : null">Entrar</a></p>
    </div>
  `,
})
export class CadastroComponent {
  @Input() voltar = '';
  private auth = inject(AuthService);
  private router = inject(Router);

  nome = '';
  cpf = '';
  email = '';
  celular = '';
  senha = '';
  aceite = false;
  erro = signal('');
  enviando = signal(false);
  mascaraCpf = mascaraCpf;
  mascaraCelular = mascaraCelular;

  cadastrar(): void {
    this.erro.set('');
    if (this.senha.length < 8) { this.erro.set('A senha deve ter pelo menos 8 caracteres.'); return; }
    if (!this.aceite) { this.erro.set('É necessário aceitar os termos de uso e a política de privacidade.'); return; }
    this.enviando.set(true);
    this.auth.cadastrar({
      nome: this.nome, cpf: this.cpf, email: this.email, celular: this.celular, senha: this.senha, aceiteTermos: this.aceite,
    }).subscribe({
      next: () => {
        const v = this.voltar ?? '';
        const destino = v.startsWith('/') && !v.startsWith('//') ? v : '/';
        this.router.navigateByUrl(destino);
      },
      error: (e) => { this.erro.set(mensagemErro(e)); this.enviando.set(false); },
    });
  }
}
