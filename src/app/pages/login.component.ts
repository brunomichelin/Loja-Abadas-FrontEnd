import { Component, Input, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { mensagemErro } from '../core/auth.interceptor';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="form-estreito card">
      <h1>Entrar</h1>
      @if (voltar) { <div class="alerta info">Entre na sua conta para continuar a compra.</div> }
      @if (erro()) { <div class="alerta erro" role="alert">{{ erro() }}</div> }
      <form (ngSubmit)="entrar()">
        <label for="email">E-mail</label>
        <input id="email" name="email" type="email" autocomplete="username" required [(ngModel)]="email" />
        <label for="senha">Senha</label>
        <input id="senha" name="senha" type="password" autocomplete="current-password" required [(ngModel)]="senha" />
        <div class="acoes">
          <button class="btn" type="submit" [disabled]="enviando()">Entrar</button>
        </div>
      </form>
      <p><a routerLink="/recuperar-senha">Esqueci minha senha</a></p>
      <p>Ainda não tem conta? <a routerLink="/cadastro" [queryParams]="voltar ? { voltar } : null">Criar conta</a></p>
    </div>
  `,
})
export class LoginComponent {
  @Input() voltar = '';
  private auth = inject(AuthService);
  private router = inject(Router);

  email = '';
  senha = '';
  erro = signal('');
  enviando = signal(false);

  entrar(): void {
    this.enviando.set(true);
    this.erro.set('');
    this.auth.login(this.email, this.senha).subscribe({
      next: (r) => {
        // só aceita caminhos internos, para não virar redirecionamento aberto
        const v = this.voltar ?? '';
        const destino = v.startsWith('/') && !v.startsWith('//')
          ? v
          : r.usuario.papel === 'ADMIN' ? '/admin' : '/';
        this.router.navigateByUrl(destino);
      },
      error: (e) => { this.erro.set(mensagemErro(e)); this.enviando.set(false); },
    });
  }
}
