import { DecimalPipe } from '@angular/common';
import { HttpContext } from '@angular/common/http';
import { Component, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { Api } from '../../api/api';
import { solicitudMaterialDespachar } from '../../api/fn/solicitudes-de-material/solicitud-material-despachar';
import { solicitudMaterialObtener } from '../../api/fn/solicitudes-de-material/solicitud-material-obtener';
import { SolicitudMaterialDto } from '../../api/models/solicitud-material-dto';
import { MANEJA_ERRORES } from '../../core/http/contexto';
import { leerProblema } from '../../core/http/problema';

/**
 * Despacho completo de una solicitud: cada componente pasa del almacén a la fábrica. Por defecto sale de los slots con
 * más saldo; se puede elegir de qué slot sale primero cada línea. Devuelve la solicitud despachada.
 */
@Component({
  selector: 'pi-despachar-solicitud',
  imports: [
    DecimalPipe,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatProgressBarModule,
    MatSelectModule,
  ],
  template: `
    <h2 mat-dialog-title>Despachar {{ datos.numero }}</h2>
    <mat-dialog-content>
      <p class="mensaje">
        Todo lo solicitado sale de {{ datos.bodegaOrigen?.codigo }} y entra a
        {{ datos.fabrica?.codigo }}, reservado para {{ datos.numeroOrdenProduccion }}.
      </p>
      @if (error(); as mensaje) {
        <p class="mensaje-error" role="alert">{{ mensaje }}</p>
      }
      @if (detalle.hasValue()) {
        <ul class="lineas">
          @for (l of detalle.value().lineas ?? []; track l.id) {
            <li>
              <div class="componente">
                <span class="codigo">{{ l.itemCodigo }}</span>
                <span class="secundario"
                  >{{ l.itemDescripcion }} · para {{ l.productoCodigo }}</span
                >
              </div>
              <span class="cantidad">{{ l.cantidad | number: '1.0-6' }} {{ l.unidad }}</span>
              @if (l.saldos?.length) {
                <mat-form-field appearance="outline" subscriptSizing="dynamic" class="slot">
                  <mat-label>Sale primero de</mat-label>
                  <mat-select
                    [value]="slots()[l.id ?? 0] ?? null"
                    (valueChange)="elegir(l.id ?? 0, $event)"
                  >
                    <mat-option [value]="null">Slots con más saldo</mat-option>
                    @for (s of l.saldos; track s.slotId) {
                      <mat-option [value]="s.slotId"
                        >{{ s.slotCodigo }} · {{ s.cantidad | number: '1.0-6' }}</mat-option
                      >
                    }
                  </mat-select>
                </mat-form-field>
              } @else {
                <span class="falta">Sin existencias en {{ datos.bodegaOrigen?.codigo }}</span>
              }
            </li>
          }
        </ul>
      } @else if (detalle.isLoading()) {
        <mat-progress-bar mode="indeterminate" aria-label="Cargando la solicitud" />
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" mat-dialog-close>Cancelar</button>
      <button
        matButton="filled"
        type="button"
        [disabled]="enviando() || !detalle.hasValue()"
        (click)="despachar()"
      >
        Despachar
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .mensaje {
      margin-top: 0;
    }
    .lineas {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 4px 16px;
      align-items: center;
    }
    .componente {
      display: flex;
      flex-direction: column;
    }
    .codigo {
      font: var(--mat-sys-title-small);
    }
    .secundario {
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
    .cantidad {
      font: var(--mat-sys-title-medium);
      text-align: end;
    }
    .slot,
    .falta {
      grid-column: 1 / -1;
    }
    .falta {
      color: var(--mat-sys-error);
    }
  `,
})
export class DespacharSolicitud {
  private readonly api = inject(Api);
  private readonly dialogo = inject(MatDialogRef<DespacharSolicitud, SolicitudMaterialDto>);
  protected readonly datos = inject<SolicitudMaterialDto>(MAT_DIALOG_DATA);

  protected readonly detalle = resource({
    params: () => ({ id: this.datos.id ?? 0 }),
    loader: ({ params }) =>
      this.api.invoke(
        solicitudMaterialObtener,
        params,
        new HttpContext().set(MANEJA_ERRORES, true),
      ),
  });
  /** Slot elegido por línea. */
  protected readonly slots = signal<Record<number, number | null>>({});
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected elegir(lineaId: number, slotId: number | null): void {
    this.slots.update((s) => ({ ...s, [lineaId]: slotId }));
  }

  protected async despachar(): Promise<void> {
    this.enviando.set(true);
    this.error.set(null);
    const slots = Object.entries(this.slots())
      .filter(([, slotId]) => slotId !== null)
      .map(([lineaId, slotId]) => ({ lineaId: Number(lineaId), slotId: slotId as number }));
    try {
      this.dialogo.close(
        await this.api.invoke(
          solicitudMaterialDespachar,
          { id: this.datos.id ?? 0, body: { slots } },
          new HttpContext().set(MANEJA_ERRORES, true),
        ),
      );
    } catch (e) {
      this.error.set(leerProblema(e).mensaje);
    } finally {
      this.enviando.set(false);
    }
  }
}
