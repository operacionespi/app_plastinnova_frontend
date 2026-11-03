import { HttpContext } from '@angular/common/http';
import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { Api } from '../../api/api';
import { fabricaCambiarTipo } from '../../api/fn/fabricas/fabrica-cambiar-tipo';
import { fabricaListar } from '../../api/fn/fabricas/fabrica-listar';
import { rutaProduccionProcesos } from '../../api/fn/rutas-de-produccion/ruta-produccion-procesos';
import { FabricaDto } from '../../api/models/fabrica-dto';
import { Sesion } from '../../core/auth/sesion';
import { MANEJA_ERRORES } from '../../core/http/contexto';
import { leerProblema } from '../../core/http/problema';
import { PERMISOS } from '../../core/navegacion/navegacion';
import { Avisos } from '../../core/ui/avisos';
import { DatosProcesosFabrica, ProcesosFabrica } from './procesos-fabrica';

type TipoBodega = NonNullable<FabricaDto['tipo']>;

const TIPOS: readonly { valor: TipoBodega; nombre: string }[] = [
  { valor: 'FABRICA', nombre: 'Fábrica' },
  { valor: 'ALMACEN', nombre: 'Almacén' },
  { valor: 'PRODUCTO_TERMINADO', nombre: 'Producto terminado' },
  { valor: 'OTRO', nombre: 'Otro (indirecta)' },
];

/**
 * Tipo de cada bodega (almacén, fábrica, producto terminado) y procesos de las fábricas: los pasos de las rutas solo
 * los hacen fábricas con ese proceso.
 */
@Component({
  selector: 'pi-fabricas',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    RouterLink,
  ],
  template: `
    <a matButton class="volver" routerLink="/produccion/rutas">
      <mat-icon>arrow_back</mat-icon>
      Rutas de producción
    </a>
    <h1>Fábricas</h1>
    <p class="ayuda">
      Los almacenes guardan materiales y semiterminados y atienden las solicitudes de las fábricas;
      las fábricas hacen los procesos de las rutas; el producto terminado se despacha a los
      clientes.
    </p>

    <div class="filtros">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Tipo</mat-label>
        <mat-select [value]="tipo()" (valueChange)="tipo.set($event)">
          <mat-option [value]="null">Todos</mat-option>
          @for (t of tipos; track t.valor) {
            <mat-option [value]="t.valor">{{ t.nombre }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Buscar</mat-label>
        <input
          matInput
          autocomplete="off"
          [value]="texto()"
          (input)="texto.set($any($event.target).value)"
        />
      </mat-form-field>
    </div>

    @if (error(); as mensaje) {
      <div class="mensaje-error" role="alert">
        <span>{{ mensaje }}</span>
        <button matButton type="button" (click)="bodegas.reload()">Reintentar</button>
      </div>
    } @else if (bodegas.hasValue()) {
      <ul class="bodegas">
        @for (b of visibles(); track b.id) {
          <li>
            <div class="datos">
              <h2>{{ b.codigo }} · {{ b.descripcion }}</h2>
              @if (b.tipo === 'FABRICA') {
                <ul class="procesos" [attr.aria-label]="'Procesos de ' + b.codigo">
                  @for (p of b.procesos ?? []; track p.id) {
                    <li>{{ p.nombre }}</li>
                  } @empty {
                    <li class="vacio">Sin procesos</li>
                  }
                </ul>
              }
            </div>
            <div class="acciones">
              @if (puedeCambiarTipo) {
                <mat-form-field appearance="outline" subscriptSizing="dynamic" class="tipo">
                  <mat-label>Tipo</mat-label>
                  <mat-select [value]="b.tipo" (valueChange)="cambiarTipo(b, $event)">
                    @for (t of tipos; track t.valor) {
                      <mat-option [value]="t.valor">{{ t.nombre }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
              } @else {
                <span class="etiqueta">{{ nombreTipo(b.tipo) }}</span>
              }
              @if (b.tipo === 'FABRICA' && puedeGestionar && procesos.hasValue()) {
                <button matButton="outlined" type="button" (click)="editarProcesos(b)">
                  <mat-icon>edit</mat-icon>
                  Procesos
                </button>
              }
            </div>
          </li>
        } @empty {
          <li class="vacio">No hay bodegas con ese filtro.</li>
        }
      </ul>
    } @else {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando bodegas" />
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .volver {
      margin: -8px 0 8px -12px;
    }
    h1 {
      margin: 0;
      font: var(--mat-sys-headline-small);
    }
    .ayuda {
      margin: 8px 0 16px;
      color: var(--mat-sys-on-surface-variant);
    }
    .filtros {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 16px;

      mat-form-field {
        flex: 0 1 240px;
      }
    }
    .bodegas {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin: 0;
      padding: 0;
      list-style: none;

      > li {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
        padding: 16px;
        border: 1px solid var(--mat-sys-outline-variant);
        border-radius: var(--mat-sys-corner-large);
      }
    }
    .datos {
      display: flex;
      flex: 1 1 320px;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }
    h2 {
      margin: 0;
      font: var(--mat-sys-title-medium);
    }
    .procesos {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      margin: 4px 0 0;
      padding: 0;
      list-style: none;

      li {
        padding: 4px 10px;
        border-radius: var(--mat-sys-corner-full);
        background-color: var(--mat-sys-surface-container-high);
        font: var(--mat-sys-label-large);
      }
    }
    .acciones {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;

      button {
        min-height: 48px;
      }
    }
    .tipo {
      width: 200px;
    }
    .etiqueta {
      padding: 2px 10px;
      border-radius: var(--mat-sys-corner-full);
      background-color: var(--mat-sys-surface-container-high);
      font: var(--mat-sys-label-medium);
    }
    .vacio {
      color: var(--mat-sys-on-surface-variant);
    }
    .mensaje-error {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 8px 8px 8px 16px;
      border-radius: var(--mat-sys-corner-medium);
      background-color: var(--mat-sys-error-container);
      color: var(--mat-sys-on-error-container);
    }
  `,
})
export class Fabricas {
  private readonly api = inject(Api);
  private readonly dialogos = inject(MatDialog);
  private readonly avisos = inject(Avisos);
  private readonly sesion = inject(Sesion);

  protected readonly tipos = TIPOS;
  protected readonly puedeGestionar = this.sesion.tienePermiso(PERMISOS.gestionarProduccion);
  protected readonly puedeCambiarTipo = this.sesion.tienePermiso(PERMISOS.gestionarInventario);
  protected readonly tipo = signal<TipoBodega | null>('FABRICA');
  protected readonly texto = signal('');

  protected readonly bodegas = resource({
    loader: () => this.api.invoke(fabricaListar, {}, new HttpContext().set(MANEJA_ERRORES, true)),
  });
  protected readonly procesos = resource({
    loader: () =>
      this.api.invoke(rutaProduccionProcesos, {}, new HttpContext().set(MANEJA_ERRORES, true)),
  });
  protected readonly error = computed(() =>
    this.bodegas.error() ? leerProblema(this.bodegas.error()).mensaje : null,
  );
  protected readonly visibles = computed(() => {
    const tipo = this.tipo();
    const texto = this.texto().trim().toLowerCase();
    return (this.bodegas.value() ?? []).filter(
      (b) =>
        (!tipo || b.tipo === tipo) &&
        (!texto || `${b.codigo} ${b.descripcion}`.toLowerCase().includes(texto)),
    );
  });

  protected nombreTipo(tipo: FabricaDto['tipo']): string {
    return TIPOS.find((t) => t.valor === tipo)?.nombre ?? '';
  }

  protected async cambiarTipo(bodega: FabricaDto, tipo: TipoBodega): Promise<void> {
    try {
      const guardada = await this.api.invoke(
        fabricaCambiarTipo,
        { id: bodega.id ?? 0, body: { tipo } },
        new HttpContext().set(MANEJA_ERRORES, true),
      );
      this.reemplazar(guardada);
      this.avisos.exito(`${guardada.codigo} ahora es ${this.nombreTipo(guardada.tipo)}.`);
    } catch (e) {
      // El select ya muestra el nuevo valor: se recarga para volver al real
      this.bodegas.reload();
      this.avisos.error(leerProblema(e).mensaje);
    }
  }

  protected editarProcesos(fabrica: FabricaDto): void {
    this.dialogos
      .open<ProcesosFabrica, DatosProcesosFabrica, FabricaDto>(ProcesosFabrica, {
        data: { fabrica, procesos: this.procesos.value()?.procesos ?? [] },
        width: '480px',
        maxWidth: '95vw',
      })
      .afterClosed()
      .subscribe((guardada) => {
        if (guardada) {
          this.reemplazar(guardada);
          this.avisos.exito(`Procesos de ${guardada.codigo} guardados.`);
        }
      });
  }

  private reemplazar(bodega: FabricaDto): void {
    this.bodegas.update((lista) => lista?.map((b) => (b.id === bodega.id ? bodega : b)));
  }
}
