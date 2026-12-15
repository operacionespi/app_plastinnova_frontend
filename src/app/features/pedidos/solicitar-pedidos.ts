import { HttpContext } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { form, FormField, maxLength } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Api } from '../../api/api';
import { pedidoSolicitarPedidos } from '../../api/fn/pedidos-agregado-raiz/pedido-solicitar-pedidos';
import { SolicitudPedidosResponseDto } from '../../api/models/solicitud-pedidos-response-dto';
import { MANEJA_ERRORES } from '../../core/http/contexto';
import { leerProblema } from '../../core/http/problema';

export interface PedidoSeleccionado {
  id: number;
  numero: string;
}

/**
 * Pasa varios pedidos a Solicitado de una vez. Cada uno se cambia por separado: al terminar muestra los que pasaron y
 * los que no, con su motivo. Cierra con el resultado (sin él si se canceló).
 */
@Component({
  selector: 'pi-solicitar-pedidos',
  imports: [
    FormField,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
  ],
  template: `
    <h2 mat-dialog-title>Solicitar pedidos</h2>
    @if (resultado(); as r) {
      <mat-dialog-content>
        @if (r.solicitados?.length) {
          <p class="ok">
            <mat-icon>check_circle</mat-icon>
            {{ r.solicitados?.length }}
            {{ r.solicitados?.length === 1 ? 'pedido pasó' : 'pedidos pasaron' }} a Solicitado:
            {{ r.solicitados?.join(', ') }}.
          </p>
        }
        @if (r.rechazados?.length) {
          <p class="titulo-rechazo">
            {{ r.rechazados?.length }}
            {{ r.rechazados?.length === 1 ? 'pedido no se pudo' : 'pedidos no se pudieron' }}
            solicitar:
          </p>
          <ul class="rechazados">
            @for (p of r.rechazados; track p.pedidoId) {
              <li>
                <strong>{{ p.numeroPedido ?? 'Pedido ' + p.pedidoId }}</strong
                >: {{ p.motivo }}
              </li>
            }
          </ul>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button matButton="filled" type="button" (click)="cerrar()">Cerrar</button>
      </mat-dialog-actions>
    } @else {
      <form (submit)="solicitar($event)" novalidate>
        <mat-dialog-content>
          @if (error(); as mensaje) {
            <p class="mensaje-error" role="alert">{{ mensaje }}</p>
          }
          <p>
            {{ pedidos.length }} {{ pedidos.length === 1 ? 'pedido pasa' : 'pedidos pasan' }} a
            Solicitado y {{ pedidos.length === 1 ? 'queda listo' : 'quedan listos' }} para entrar a
            producción: {{ numeros() }}.
          </p>
          <mat-form-field appearance="outline">
            <mat-label>Observaciones (opcional)</mat-label>
            <textarea matInput rows="2" [formField]="formulario.observaciones"></textarea>
            <mat-hint>Quedan en el historial de cada pedido.</mat-hint>
            @for (e of formulario.observaciones().errors(); track e.kind) {
              <mat-error>{{ e.message }}</mat-error>
            }
          </mat-form-field>
        </mat-dialog-content>
        <mat-dialog-actions align="end">
          <button matButton type="button" mat-dialog-close>Cancelar</button>
          <button matButton="filled" type="submit" [disabled]="enviando()">Solicitar</button>
        </mat-dialog-actions>
      </form>
    }
  `,
  styles: `
    mat-form-field {
      width: 100%;
    }
    p {
      margin: 0 0 12px;
    }
    .ok {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      mat-icon {
        flex: none;
        color: var(--mat-sys-primary);
      }
    }
    .titulo-rechazo {
      font: var(--mat-sys-title-small);
    }
    .rechazados {
      margin: 0;
      padding-inline-start: 20px;
      li {
        margin-bottom: 4px;
      }
    }
    .mensaje-error {
      padding: 12px 16px;
      border-radius: var(--mat-sys-corner-medium);
      background-color: var(--mat-sys-error-container);
      color: var(--mat-sys-on-error-container);
    }
    button {
      min-height: 48px;
      padding-inline: 24px;
    }
  `,
})
export class SolicitarPedidos {
  private readonly api = inject(Api);
  private readonly dialogo = inject(MatDialogRef<SolicitarPedidos, SolicitudPedidosResponseDto>);
  protected readonly pedidos = inject<PedidoSeleccionado[]>(MAT_DIALOG_DATA);

  protected readonly numeros = computed(() => {
    const numeros = this.pedidos.map((p) => p.numero);
    return numeros.length > 10
      ? `${numeros.slice(0, 10).join(', ')} y ${numeros.length - 10} más`
      : numeros.join(', ');
  });
  protected readonly datos = signal({ observaciones: '' });
  protected readonly formulario = form(this.datos, (d) => {
    maxLength(d.observaciones, 500, { message: 'Máximo 500 caracteres.' });
  });
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly resultado = signal<SolicitudPedidosResponseDto | null>(null);

  protected async solicitar(evento: Event): Promise<void> {
    evento.preventDefault();
    if (this.formulario().invalid()) {
      return;
    }
    this.enviando.set(true);
    this.error.set(null);
    try {
      const resultado = await this.api.invoke(
        pedidoSolicitarPedidos,
        {
          body: {
            pedidoIds: this.pedidos.map((p) => p.id),
            observaciones: this.datos().observaciones.trim() || undefined,
          },
        },
        new HttpContext().set(MANEJA_ERRORES, true),
      );
      // Todos pasaron: no hace falta mostrar el detalle
      if (!resultado.rechazados?.length) {
        this.dialogo.close(resultado);
        return;
      }
      this.resultado.set(resultado);
    } catch (e) {
      this.error.set(leerProblema(e).mensaje);
    } finally {
      this.enviando.set(false);
    }
  }

  protected cerrar(): void {
    this.dialogo.close(this.resultado() ?? undefined);
  }
}
