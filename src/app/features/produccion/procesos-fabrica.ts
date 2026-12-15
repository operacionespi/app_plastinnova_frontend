import { HttpContext } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { Api } from '../../api/api';
import { fabricaAsignarProcesos } from '../../api/fn/fabricas/fabrica-asignar-procesos';
import { EstadoResponseDto } from '../../api/models/estado-response-dto';
import { FabricaDto } from '../../api/models/fabrica-dto';
import { MANEJA_ERRORES } from '../../core/http/contexto';
import { leerProblema } from '../../core/http/problema';

export interface DatosProcesosFabrica {
  fabrica: FabricaDto;
  /** Etapas que pueden ser procesos. */
  procesos: EstadoResponseDto[];
}

/** Elige los procesos que hace una fábrica. Devuelve la fábrica guardada. */
@Component({
  selector: 'pi-procesos-fabrica',
  imports: [MatButtonModule, MatCheckboxModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Procesos de {{ datos.fabrica.codigo }}</h2>
    <mat-dialog-content>
      <p class="secundario">{{ datos.fabrica.descripcion }}</p>
      @if (error(); as mensaje) {
        <p class="mensaje-error" role="alert">{{ mensaje }}</p>
      }
      <fieldset class="grupo">
        <legend>Procesos que hace</legend>
        @for (p of datos.procesos; track p.id) {
          <mat-checkbox
            [checked]="elegidos().has(p.id ?? 0)"
            (change)="cambiar(p.id ?? 0, $event.checked)"
          >
            {{ p.nombre }}
          </mat-checkbox>
        }
      </fieldset>
      <p class="ayuda">
        No se puede quitar un proceso que la fábrica hace en alguna ruta: cambie primero ese paso a
        otra fábrica.
      </p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" mat-dialog-close>Cancelar</button>
      <button matButton="filled" type="button" [disabled]="guardando()" (click)="guardar()">
        Guardar
      </button>
    </mat-dialog-actions>
  `,
  styleUrl: '../pedidos/dialogo-pedido.scss',
  styles: `
    .grupo {
      display: flex;
      flex-direction: column;
    }
    .secundario {
      margin-top: 0;
      color: var(--mat-sys-on-surface-variant);
    }
  `,
})
export class ProcesosFabrica {
  private readonly api = inject(Api);
  private readonly dialogo = inject(MatDialogRef<ProcesosFabrica, FabricaDto>);
  protected readonly datos = inject<DatosProcesosFabrica>(MAT_DIALOG_DATA);

  protected readonly elegidos = signal(
    new Set((this.datos.fabrica.procesos ?? []).map((p) => p.id ?? 0)),
  );
  protected readonly error = signal<string | null>(null);
  protected readonly guardando = signal(false);

  protected cambiar(id: number, marcado: boolean): void {
    this.elegidos.update((actual) => {
      const copia = new Set(actual);
      if (marcado) {
        copia.add(id);
      } else {
        copia.delete(id);
      }
      return copia;
    });
  }

  protected async guardar(): Promise<void> {
    this.error.set(null);
    this.guardando.set(true);
    try {
      this.dialogo.close(
        await this.api.invoke(
          fabricaAsignarProcesos,
          { id: this.datos.fabrica.id ?? 0, body: { etapaIds: [...this.elegidos()] } },
          new HttpContext().set(MANEJA_ERRORES, true),
        ),
      );
    } catch (e) {
      this.error.set(leerProblema(e).mensaje);
    } finally {
      this.guardando.set(false);
    }
  }
}
