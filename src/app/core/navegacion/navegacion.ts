import { computed, inject, Service } from '@angular/core';
import { Sesion } from '../auth/sesion';

export interface OpcionMenu {
  etiqueta: string;
  icono: string;
  ruta: string;
  permiso: string;
  /** Si se indica, además del permiso el usuario debe tener uno de estos roles. */
  roles?: readonly string[];
}

export const PERMISOS = {
  verPedidos: 'pedido:ver',
  cambiarEstadoPedido: 'pedido:cambiar-estado',
  fechaEntrega: 'pedido:fecha-entrega',
  reportarAvance: 'detalle:cambiar-estado',
  corregirCantidad: 'detalle:corregir-cantidad',
  noSale: 'detalle:no-sale',
  verIndicadores: 'kpi:ver',
  gestionarEstados: 'estado:gestionar',
  sincronizar: 'sync:ejecutar',
  gestionarUsuarios: 'usuario:gestionar',
  verMateriales: 'material:ver',
  cargarMateriales: 'material:cargar',
  verInventario: 'inventario:ver',
  moverInventario: 'inventario:mover',
  gestionarInventario: 'inventario:gestionar',
  reservarInventario: 'inventario:reservar',
  verProduccion: 'produccion:ver',
  gestionarProduccion: 'produccion:gestionar',
  despacharSolicitudes: 'solicitud:despachar',
  recibirSolicitudes: 'solicitud:recibir',
  verEntregas: 'entrega:ver',
  gestionarEntregas: 'entrega:gestionar',
} as const;

export interface CategoriaMenu {
  etiqueta: string;
  opciones: readonly OpcionMenu[];
}

/** Menú lateral por categorías; la primera opción de Comercial y de Manufactura es su resumen. */
export const CATEGORIAS_MENU: readonly CategoriaMenu[] = [
  {
    etiqueta: 'Comercial',
    opciones: [
      {
        etiqueta: 'Resumen',
        icono: 'monitoring',
        ruta: '/comercial',
        permiso: PERMISOS.verIndicadores,
      },
      {
        etiqueta: 'Pedidos',
        icono: 'list_alt',
        ruta: '/pedidos',
        permiso: PERMISOS.verPedidos,
        roles: ['ADMIN', 'COORDINADOR', 'SUPERVISOR', 'GERENCIA'],
      },
      {
        etiqueta: 'Inventario',
        icono: 'inventory_2',
        ruta: '/inventario',
        permiso: PERMISOS.verInventario,
      },
    ],
  },
  {
    etiqueta: 'Manufactura',
    opciones: [
      {
        etiqueta: 'Resumen',
        icono: 'conveyor_belt',
        ruta: '/manufactura',
        permiso: PERMISOS.reportarAvance,
      },
      // El resto de roles busca desde el listado de pedidos
      {
        etiqueta: 'Buscar pedido',
        icono: 'search',
        ruta: '/operador/buscar',
        permiso: PERMISOS.reportarAvance,
        roles: ['OPERADOR'],
      },
      {
        etiqueta: 'Producción',
        icono: 'precision_manufacturing',
        ruta: '/produccion',
        permiso: PERMISOS.verProduccion,
      },
      {
        etiqueta: 'Solicitudes de material',
        icono: 'move_up',
        ruta: '/solicitudes-material',
        permiso: PERMISOS.verProduccion,
      },
      {
        etiqueta: 'Entregas',
        icono: 'local_shipping',
        ruta: '/entregas',
        permiso: PERMISOS.verEntregas,
      },
      {
        etiqueta: 'Lista de materiales',
        icono: 'schema',
        ruta: '/materiales',
        permiso: PERMISOS.verMateriales,
      },
    ],
  },
  {
    etiqueta: 'Configuración',
    opciones: [
      {
        etiqueta: 'Estados',
        icono: 'account_tree',
        ruta: '/configuracion/estados',
        permiso: PERMISOS.gestionarEstados,
      },
      {
        etiqueta: 'Sincronización',
        icono: 'sync',
        ruta: '/configuracion/sincronizacion',
        permiso: PERMISOS.sincronizar,
      },
      {
        etiqueta: 'Fábricas',
        icono: 'factory',
        ruta: '/produccion/fabricas',
        permiso: PERMISOS.verProduccion,
      },
      {
        etiqueta: 'Rutas de producción',
        icono: 'route',
        ruta: '/produccion/rutas',
        permiso: PERMISOS.verProduccion,
      },
      {
        etiqueta: 'Usuarios',
        icono: 'manage_accounts',
        ruta: '/configuracion/usuarios',
        permiso: PERMISOS.gestionarUsuarios,
      },
    ],
  },
];

/** Operadores en la tablet: barra superior con su cola y la búsqueda de pedidos. */
export const OPCIONES_TABLET: readonly OpcionMenu[] = [
  {
    etiqueta: 'Cola de trabajo',
    icono: 'conveyor_belt',
    ruta: '/operador/cola',
    permiso: PERMISOS.reportarAvance,
  },
  {
    etiqueta: 'Buscar pedido',
    icono: 'search',
    ruta: '/operador/buscar',
    permiso: PERMISOS.reportarAvance,
  },
  {
    etiqueta: 'Material',
    icono: 'move_up',
    ruta: '/solicitudes-material',
    permiso: PERMISOS.recibirSolicitudes,
  },
];

/** Pantalla de entrada por rol; los demás roles entran a la primera opción de su menú. */
const INICIO_POR_ROL: Record<string, string> = {
  OPERADOR: '/operador/cola',
  GERENCIA: '/comercial',
  ALMACENISTA: '/solicitudes-material',
};

export const NOMBRES_ROL: Record<string, string> = {
  ADMIN: 'Administrador',
  COORDINADOR: 'Coordinador',
  SUPERVISOR: 'Supervisor',
  OPERADOR: 'Operador',
  GERENCIA: 'Gerencia',
  ALMACENISTA: 'Almacenista',
};

@Service()
export class Navegacion {
  private readonly sesion = inject(Sesion);

  /** Solo operadores: diseño para tablet (barra superior con botones grandes, sin menú lateral). */
  readonly modoTablet = computed(() => {
    const roles = this.sesion.roles();
    return roles.size === 1 && roles.has('OPERADOR');
  });

  /** Categorías del menú lateral con las opciones que el usuario puede ver (sin las vacías). */
  readonly categorias = computed(() =>
    CATEGORIAS_MENU.map((c) => ({
      ...c,
      opciones: c.opciones.filter((o) => this.permitida(o)),
    })).filter((c) => c.opciones.length),
  );

  /** Las opciones del menú en orden: las de la tablet o las de las categorías. */
  readonly opciones = computed(() =>
    this.modoTablet()
      ? OPCIONES_TABLET.filter((o) => this.permitida(o))
      : this.categorias().flatMap((c) => c.opciones),
  );

  /**
   * Ruta de la opción del menú que corresponde a la URL: la más específica que la contiene, así en
   * /produccion/fabricas se marca Fábricas y no también Producción (que sí se marca en /produccion/12).
   */
  opcionActiva(url: string): string | undefined {
    const ruta = url.split(/[?#]/)[0];
    return this.opciones()
      .map((o) => o.ruta)
      .filter((r) => ruta === r || ruta.startsWith(r + '/'))
      .sort((a, b) => b.length - a.length)[0];
  }

  readonly nombreRoles = computed(() =>
    [...this.sesion.roles()].map((r) => NOMBRES_ROL[r] ?? r).join(', '),
  );

  /**
   * Las redirecciones del router se evalúan antes que los guards: sin sesión se va directo al login,
   * así después de ingresar no se termina en una ruta calculada sin roles.
   */
  private permitida(o: OpcionMenu): boolean {
    const roles = this.sesion.roles();
    return this.sesion.tienePermiso(o.permiso) && (!o.roles || o.roles.some((r) => roles.has(r)));
  }

  rutaInicio(): string {
    if (!this.sesion.autenticado()) {
      return '/login';
    }
    if (this.sesion.debeCambiarContrasena()) {
      return '/cuenta';
    }
    const roles = this.sesion.roles();
    const porRol = roles.size === 1 ? INICIO_POR_ROL[[...roles][0]] : undefined;
    return porRol ?? this.opciones()[0]?.ruta ?? '/cuenta';
  }
}
