import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpContext } from '@angular/common/http';
import { Component, computed, inject, resource, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../api/api';
import { solicitudMaterialAnular } from '../../api/fn/solicitudes-de-material/solicitud-material-anular';
import { solicitudMaterialListar } from '../../api/fn/solicitudes-de-material/solicitud-material-listar';
import { solicitudMaterialRecibir } from '../../api/fn/solicitudes-de-material/solicitud-material-recibir';
import { SolicitudMaterialDto } from '../../api/models/solicitud-material-dto';
import { Sesion } from '../../core/auth/sesion';
import { MANEJA_ERRORES } from '../../core/http/contexto';
import { leerProblema } from '../../core/http/problema';
import { PERMISOS } from '../../core/navegacion/navegacion';
import { Avisos } from '../../core/ui/avisos';
import { Confirmacion, DatosConfirmacion } from '../../core/ui/confirmacion';
import { UtcPipe } from '../../core/ui/fechas';
import { DatosJustificacion, Justificacion } from '../../core/ui/justificacion';
import { DespacharSolicitud } from './despachar-solicitud';
import { EstadoSolicitud, NOMBRE_ESTADO_SOLICITUD } from './produccion';

const POR_PAGINA = 25;

type Vista = EstadoSolicitud | 'TODAS';

/**
 * Bandeja de solicitudes de material, de la más antigua: el almacén despacha las pendientes y la fábrica confirma las
 * despachadas. Las solicitudes se crean desde el detalle de cada orden de producción.
 */
@Component({
  selector: 'pi-solicitudes-material',
  imports: [
    DatePipe,
    DecimalPipe,
    FormField,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressBarModule,
    RouterLink,
    UtcPipe,
  ],
  template: `
    <h1>Solicitudes de material</h1>
    <p class="ayuda">
      Lo que las órdenes de producción piden a los almacenes para la fábrica de su primer proceso.
      El almacén despacha cada solicitud completa (traslado a la fábrica, con la reserva de la
      orden) y la fábrica confirma que le llegó. Se piden desde el detalle de la orden.
    </p>

    <div class="filtros">
      <mat-button-toggle-group
        [value]="vista()"
        (change)="cambiarVista($event.value)"
        aria-label="Estado de las solicitudes"
        hideSingleSelectionIndicator
      >
        @for (v of vistas; track v) {
          <mat-button-toggle [value]="v">{{ nombreVista(v) }}</mat-button-toggle>
        }
      </mat-button-toggle-group>
      <form class="busqueda" role="search" (submit)="buscar($event)" novalidate>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Solicitud, orden o componente</mat-label>
          <input matInput type="search" autocomplete="off" [formField]="formulario.texto" />
        </mat-form-field>
        <button matButton="filled" type="submit">
          <mat-icon>search</mat-icon>
          Buscar
        </button>
      </form>
    </div>

    @if (error(); as mensaje) {
      <div class="mensaje-error" role="alert">
        <span>{{ mensaje }}</span>
        <button matButton type="button" (click)="solicitudes.reload()">Reintentar</button>
      </div>
    } @else if (solicitudes.hasValue()) {
      @let pagina = solicitudes.value();
      @if (pagina.content?.length) {
        <ul class="solicitudes">
          @for (s of pagina.content ?? []; track s.id) {
            <li>
              <article class="solicitud" [attr.aria-labelledby]="'solicitud-' + s.id">
                <header>
                  <div class="titulo">
                    <h2 [id]="'solicitud-' + s.id">
                      <span class="codigo">{{ s.numero }}</span>
                      {{ s.bodegaOrigen?.codigo }}
                      <mat-icon aria-label="hacia">arrow_forward</mat-icon>
                      {{ s.fabrica?.codigo }}
                    </h2>
                    <span class="secundario">
                      <a class="enlace" [routerLink]="['/produccion', s.ordenProduccionId]">{{
                        s.numeroOrdenProduccion
                      }}</a>
                      · pedida {{ s.fechaCreacion | utc | date: 'd MMM y, h:mm a' }} ·
                      {{ s.usuarioCreacion }}
                    </span>
                  </div>
                  <span [class]="'estado ' + s.estado">{{
                    nombreEstado[s.estado ?? 'PENDIENTE']
                  }}</span>
                </header>
                <ul class="lineas" [attr.aria-label]="'Componentes de ' + s.numero">
                  @for (l of s.lineas ?? []; track l.id) {
                    <li>
                      <span>
                        <span class="codigo">{{ l.itemCodigo }}</span>
                        <span class="secundario">
                          {{ l.itemDescripcion }} · para {{ l.productoCodigo }}</span
                        >
                      </span>
                      <span class="cantidad">
                        {{ l.cantidadDespachada ?? l.cantidad | number: '1.0-6' }} {{ l.unidad }}
                        @if (
                          l.cantidadDespachada !== undefined &&
                          l.cantidadDespachada !== null &&
                          l.cantidadDespachada !== l.cantidad
                        ) {
                          <span class="secundario"
                            >de {{ l.cantidad | number: '1.0-6' }} pedidas</span
                          >
                        }
                      </span>
                    </li>
                  }
                </ul>
                <footer>
                  <span class="secundario">
                    @if (s.fechaDespacho) {
                      Despachada {{ s.fechaDespacho | utc | date: 'd MMM y, h:mm a' }} ·
                      {{ s.usuarioDespacho }}
                    }
                    @if (s.fechaRecepcion) {
                      · recibida {{ s.fechaRecepcion | utc | date: 'd MMM y, h:mm a' }} ·
                      {{ s.usuarioRecepcion }}
                    }
                    @if (s.fechaAnulacion) {
                      Anulada {{ s.fechaAnulacion | utc | date: 'd MMM y, h:mm a' }}:
                      {{ s.motivoAnulacion }}
                    }
                  </span>
                  <span class="espacio"></span>
                  @if (s.estado === 'PENDIENTE') {
                    @if (puede.anular) {
                      <button matButton type="button" [disabled]="ocupado()" (click)="anular(s)">
                        Anular
                      </button>
                    }
                    @if (puede.despachar && atiende(s.bodegaOrigen?.codigo)) {
                      <button
                        matButton="filled"
                        type="button"
                        [disabled]="ocupado()"
                        (click)="despachar(s)"
                      >
                        <mat-icon>local_shipping</mat-icon>
                        Despachar
                      </button>
                    }
                  } @else if (
                    s.estado === 'DESPACHADA' && puede.recibir && atiende(s.fabrica?.codigo)
                  ) {
                    <button
                      matButton="filled"
                      type="button"
                      [disabled]="ocupado()"
                      (click)="recibir(s)"
                    >
                      <mat-icon>inventory</mat-icon>
                      Confirmar recepción
                    </button>
                  }
                </footer>
              </article>
            </li>
          }
        </ul>
        @if ((pagina.page?.totalElements ?? 0) > (pagina.page?.size ?? 0)) {
          <mat-paginator
            [length]="pagina.page?.totalElements ?? 0"
            [pageIndex]="pagina.page?.number ?? 0"
            [pageSize]="pagina.page?.size ?? 25"
            [hidePageSize]="true"
            aria-label="Páginas de solicitudes"
            (page)="numeroPagina.set($event.pageIndex)"
          />
        }
      } @else {
        <p class="vacio">
          {{ filtro() ? 'No hay solicitudes con ese filtro.' : vacio() }}
        </p>
      }
    } @else {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando solicitudes" />
    }
  `,
  styles: `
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
      gap: 12px 24px;
      align-items: center;
      margin-bottom: 16px;
    }
    .busqueda {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .solicitudes {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .solicitud {
      padding: 16px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--mat-sys-corner-medium);
      background-color: var(--mat-sys-surface-container-lowest);
    }
    header,
    footer {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    footer {
      margin-top: 12px;
    }
    .titulo {
      display: flex;
      flex: 1;
      flex-direction: column;
    }
    h2 {
      display: flex;
      gap: 8px;
      align-items: center;
      margin: 0;
      font: var(--mat-sys-title-medium);
    }
    .codigo {
      font-weight: 600;
    }
    .secundario {
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
    .enlace {
      color: var(--mat-sys-primary);
    }
    .lineas {
      margin: 12px 0 0;
      padding: 0;
      list-style: none;

      li {
        display: flex;
        gap: 16px;
        justify-content: space-between;
        padding: 6px 0;
        border-top: 1px solid var(--mat-sys-outline-variant);
      }
      .secundario {
        display: block;
      }
    }
    .cantidad {
      text-align: end;
      white-space: nowrap;
    }
    .espacio {
      flex: 1;
    }
    .estado {
      padding: 2px 10px;
      border-radius: var(--mat-sys-corner-full);
      background-color: var(--mat-sys-secondary-container);
      color: var(--mat-sys-on-secondary-container);
      font: var(--mat-sys-label-large);
      white-space: nowrap;

      &.DESPACHADA {
        background-color: var(--mat-sys-tertiary-container);
        color: var(--mat-sys-on-tertiary-container);
      }
      &.RECIBIDA {
        background-color: var(--mat-sys-primary-container);
        color: var(--mat-sys-on-primary-container);
      }
      &.ANULADA {
        background-color: var(--mat-sys-error-container);
        color: var(--mat-sys-on-error-container);
      }
    }
    .vacio {
      color: var(--mat-sys-on-surface-variant);
    }
  `,
})
export class SolicitudesMaterial {
  private readonly api = inject(Api);
  private readonly dialogos = inject(MatDialog);
  private readonly avisos = inject(Avisos);
  private readonly sesion = inject(Sesion);

  protected readonly puede = {
    despachar: this.sesion.tienePermiso(PERMISOS.despacharSolicitudes),
    recibir: this.sesion.tienePermiso(PERMISOS.recibirSolicitudes),
    anular: this.sesion.tienePermiso(PERMISOS.gestionarProduccion),
  };
  protected readonly nombreEstado = NOMBRE_ESTADO_SOLICITUD;
  protected readonly vistas: Vista[] = ['PENDIENTE', 'DESPACHADA', 'RECIBIDA', 'ANULADA', 'TODAS'];
  /** Quien despacha empieza por las pendientes; quien solo recibe, por las despachadas. */
  protected readonly vista = signal<Vista>(
    !this.puede.despachar && this.puede.recibir ? 'DESPACHADA' : 'PENDIENTE',
  );
  protected readonly datos = signal({ texto: '' });
  protected readonly formulario = form(this.datos);
  protected readonly filtro = signal('');
  protected readonly numeroPagina = signal(0);
  protected readonly ocupado = signal(false);

  protected readonly solicitudes = resource({
    params: () => ({
      texto: this.filtro(),
      estado: this.vista() === 'TODAS' ? undefined : [this.vista() as EstadoSolicitud],
      pagina: this.numeroPagina(),
      tamano: POR_PAGINA,
    }),
    loader: ({ params }) =>
      this.api.invoke(solicitudMaterialListar, params, new HttpContext().set(MANEJA_ERRORES, true)),
  });
  protected readonly error = computed(() =>
    this.solicitudes.error() ? leerProblema(this.solicitudes.error()).mensaje : null,
  );
  /** Bodegas asignadas al usuario (V29): sin ninguna atiende todas. */
  private readonly misBodegas = computed(() => new Set(this.sesion.usuario()?.bodegas ?? []));

  protected atiende(codigo: string | undefined): boolean {
    const mias = this.misBodegas();
    return !mias.size || mias.has(codigo ?? '');
  }

  protected readonly vacio = computed(() => {
    if (this.sesion.usuario()?.sinBodegas) {
      return 'No tiene bodegas asignadas: pida al administrador que le asigne sus almacenes.';
    }
    switch (this.vista()) {
      case 'PENDIENTE':
        return 'No hay solicitudes por despachar.';
      case 'DESPACHADA':
        return 'No hay solicitudes despachadas por confirmar.';
      default:
        return 'No hay solicitudes.';
    }
  });

  protected nombreVista(v: Vista): string {
    return v === 'TODAS' ? 'Todas' : NOMBRE_ESTADO_SOLICITUD[v];
  }

  protected cambiarVista(v: Vista): void {
    this.numeroPagina.set(0);
    this.vista.set(v);
  }

  protected buscar(evento: Event): void {
    evento.preventDefault();
    this.numeroPagina.set(0);
    this.filtro.set(this.datos().texto.trim());
  }

  protected despachar(s: SolicitudMaterialDto): void {
    this.dialogos
      .open<DespacharSolicitud, SolicitudMaterialDto, SolicitudMaterialDto>(DespacharSolicitud, {
        data: s,
        width: '560px',
        maxWidth: '95vw',
      })
      .afterClosed()
      .subscribe((despachada) => {
        if (despachada) {
          this.avisos.exito(`${despachada.numero} despachada a ${despachada.fabrica?.codigo}.`);
          this.solicitudes.reload();
        }
      });
  }

  protected async recibir(s: SolicitudMaterialDto): Promise<void> {
    const confirmado = await firstValueFrom(
      this.dialogos
        .open<Confirmacion, DatosConfirmacion, boolean>(Confirmacion, {
          data: {
            titulo: `Confirmar recepción de ${s.numero}`,
            mensaje: `${s.fabrica?.codigo} confirma que le llegó lo despachado desde ${s.bodegaOrigen?.codigo}.`,
            accion: 'Confirmar',
          },
        })
        .afterClosed(),
    );
    if (!confirmado) {
      return;
    }
    this.ocupado.set(true);
    try {
      const recibida = await this.api.invoke(
        solicitudMaterialRecibir,
        { id: s.id ?? 0 },
        new HttpContext().set(MANEJA_ERRORES, true),
      );
      this.avisos.exito(`${recibida.numero} recibida.`);
      this.solicitudes.reload();
    } catch (e) {
      this.avisos.error(leerProblema(e).mensaje);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected anular(s: SolicitudMaterialDto): void {
    this.dialogos
      .open<Justificacion, DatosJustificacion, SolicitudMaterialDto>(Justificacion, {
        data: {
          titulo: `Anular ${s.numero}`,
          mensaje: `El almacén ya no despacha esta solicitud. Lo reservado por ${s.numeroOrdenProduccion} sigue reservado en ${s.bodegaOrigen?.codigo} y se puede pedir de nuevo.`,
          accion: 'Anular solicitud',
          ejecutar: (justificacion) =>
            this.api.invoke(
              solicitudMaterialAnular,
              { id: s.id ?? 0, body: { justificacion } },
              new HttpContext().set(MANEJA_ERRORES, true),
            ),
        },
        width: '520px',
        maxWidth: '95vw',
      })
      .afterClosed()
      .subscribe((anulada) => {
        if (anulada) {
          this.avisos.exito(`${anulada.numero} anulada.`);
          this.solicitudes.reload();
        }
      });
  }
}
