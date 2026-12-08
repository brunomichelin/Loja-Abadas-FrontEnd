import { StatusPedido } from '../core/models';

/** Salva um blob como arquivo (download). */
export function baixarBlob(blob: Blob, nome: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Classe de cor do selo de status. */
export function classeStatus(s: StatusPedido): string {
  switch (s) {
    case 'ENTREGUE':
    case 'PRONTO':
    case 'ENVIADO':
      return 'ok';
    case 'PAGO':
    case 'EM_PRODUCAO':
    case 'ARTE_EM_ANALISE':
    case 'AGUARDANDO_SALDO':
      return 'info';
    case 'ARTE_REPROVADA':
    case 'EXPIRADO':
    case 'CANCELADO':
      return 'ruim';
    default:
      return 'aviso';
  }
}

/** Remove tudo que não for dígito. */
export function soDigitos(v: string): string {
  return v.replace(/\D/g, '');
}

export function mascaraCpf(v: string): string {
  const d = soDigitos(v).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1-$2');
}

export function mascaraCelular(v: string): string {
  const d = soDigitos(v).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
