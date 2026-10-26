import { OrdenProduccionResumenDto } from '../../api/models/orden-produccion-resumen-dto';
import { EntregaProcesoDto } from '../../api/models/entrega-proceso-dto';

export type EstadoOrden = NonNullable<OrdenProduccionResumenDto['estado']>;

export const NOMBRE_ESTADO_ORDEN: Record<EstadoOrden, string> = {
  ABIERTA: 'Abierta',
  TERMINADA: 'Terminada',
  ANULADA: 'Anulada',
};

export const NOMBRE_TIPO_ENTREGA: Record<NonNullable<EntregaProcesoDto['tipo']>, string> = {
  AVANCE: 'Entrega',
  DEVOLUCION: 'Devolución',
  BAJA: 'Baja',
};

/** Estado de pedido cuyas líneas entran a producción (app.produccion.estado-pedido-para-orden en el backend). */
export const ESTADO_PEDIDO_PARA_ORDEN = 'SOLICITADO';
