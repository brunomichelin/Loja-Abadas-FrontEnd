import { Component, Input, OnChanges, OnDestroy, inject } from '@angular/core';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { ApiService } from '../core/api.service';

/** Mostra um arquivo de arte protegido (precisa do token, por isso é baixado como blob). */
@Component({
  selector: 'app-arq-img',
  standalone: true,
  template: `
    @if (url) {
      <img [src]="url" [alt]="alt" class="arq-img" />
    } @else if (erro) {
      <span class="mudo">Prévia indisponível</span>
    } @else {
      <span class="mudo">Carregando…</span>
    }
  `,
  styles: [`.arq-img { max-width: 100%; height: auto; display: block; border: 1px solid var(--borda); border-radius: 6px; background: #fff; }`],
})
export class ArqImgComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) id!: number;
  @Input() alt = 'Arte';

  url: SafeUrl | null = null;
  erro = false;
  private bruta: string | null = null;
  private api = inject(ApiService);
  private san = inject(DomSanitizer);

  ngOnChanges(): void {
    this.liberar();
    this.erro = false;
    this.api.arquivoBlob(this.id).subscribe({
      next: (b) => {
        this.bruta = URL.createObjectURL(b);
        this.url = this.san.bypassSecurityTrustUrl(this.bruta);
      },
      error: () => (this.erro = true),
    });
  }

  ngOnDestroy(): void {
    this.liberar();
  }

  private liberar(): void {
    if (this.bruta) URL.revokeObjectURL(this.bruta);
    this.bruta = null;
    this.url = null;
  }
}
