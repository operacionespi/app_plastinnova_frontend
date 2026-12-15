import { OrdenProduccionResumenDto } from '../../api/models/orden-produccion-resumen-dto';
import { SolicitudMaterialDto } from '../../api/models/solicitud-material-dto';
import { EntregaProcesoDto } from '../../api/models/entrega-proceso-dto';

export type EstadoOrden = NonNullable<OrdenProduccionResumenDto['estado']>;

export const NOMBRE_ESTADO_ORDEN: Record<EstadoOrden, string> = {
  PROGRAMADA: 'Programada',
  EN_PRODUCCION: 'En producción',
  TERMINADA: 'Terminada',
  ANULADA: 'Anulada',
};

/** Programadas y en producción: aún no terminan ni se anulan. */
export const ESTADOS_ABIERTOS: EstadoOrden[] = ['PROGRAMADA', 'EN_PRODUCCION'];

export const NOMBRE_TIPO_ENTREGA: Record<NonNullable<EntregaProcesoDto['tipo']>, string> = {
  AVANCE: 'Entrega',
  DEVOLUCION: 'Devolución',
  BAJA: 'Baja',
};

/** Estado de pedido cuyas líneas entran a producción (app.produccion.estado-pedido-para-orden en el backend). */
export const ESTADO_PEDIDO_PARA_ORDEN = 'SOLICITADO';

export type EstadoSolicitud = NonNullable<SolicitudMaterialDto['estado']>;

export const NOMBRE_ESTADO_SOLICITUD: Record<EstadoSolicitud, string> = {
  PENDIENTE: 'Por despachar',
  DESPACHADA: 'Despachada',
  RECIBIDA: 'Recibida',
  ANULADA: 'Anulada',
};
