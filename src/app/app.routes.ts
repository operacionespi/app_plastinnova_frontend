import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import {
  autenticadoGuard,
  contrasenaTemporalGuard,
  invitadoGuard,
  permisoGuard,
} from './core/auth/guards';
import { Navegacion, PERMISOS } from './core/navegacion/navegacion';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Ingresar',
    canActivate: [invitadoGuard],
    loadComponent: () => import('./features/login/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [autenticadoGuard],
    canActivateChild: [contrasenaTemporalGuard, permisoGuard],
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: () => inject(Navegacion).rutaInicio() },
      // Operador (tablet)
      {
        path: 'operador/cola',
        title: 'Cola de trabajo',
        loadComponent: () => import('./features/operador/cola-trabajo').then((m) => m.ColaTrabajo),
        data: { permiso: PERMISOS.reportarAvance },
      },
      {
        path: 'operador/buscar',
        title: 'Buscar pedido',
        loadComponent: () =>
          import('./features/operador/buscar-pedido').then((m) => m.BuscarPedido),
        data: { permiso: PERMISOS.reportarAvance },
      },
      {
        path: 'pedidos',
        title: 'Pedidos',
        loadComponent: () =>
          import('./features/pedidos/listado-pedidos').then((m) => m.ListadoPedidos),
        data: { permiso: PERMISOS.verPedidos },
      },
      {
        path: 'pedidos/:id',
        title: 'Detalle del pedido',
        loadComponent: () =>
          import('./features/pedidos/detalle-pedido').then((m) => m.DetallePedido),
        data: { permiso: PERMISOS.verPedidos },
      },
      {
        path: 'pedidos/:id/materiales',
        title: 'Materiales del pedido',
        loadComponent: () =>
          import('./features/materiales/materiales-pedido').then((m) => m.MaterialesPedido),
        data: { permiso: PERMISOS.verMateriales },
      },
      {
        path: 'pedidos/:id/entregas',
        title: 'Entregas del pedido',
        loadComponent: () =>
          import('./features/entregas/entregas-pedido').then((m) => m.EntregasPedido),
        data: { permiso: PERMISOS.verEntregas },
      },
      {
        path: 'produccion',
        title: 'Órdenes de producción',
        loadComponent: () =>
          import('./features/produccion/ordenes-produccion').then((m) => m.OrdenesProduccion),
        data: { permiso: PERMISOS.verProduccion },
      },
      {
        path: 'produccion/nueva',
        title: 'Nueva orden de producción',
        loadComponent: () => import('./features/produccion/nueva-orden').then((m) => m.NuevaOrden),
        data: { permiso: PERMISOS.gestionarProduccion },
      },
      {
        path: 'produccion/rutas',
        title: 'Rutas de producción',
        loadComponent: () =>
          import('./features/produccion/rutas-produccion').then((m) => m.RutasProduccion),
        data: { permiso: PERMISOS.verProduccion },
      },
      {
        path: 'produccion/fabricas',
        title: 'Fábricas',
        loadComponent: () => import('./features/produccion/fabricas').then((m) => m.Fabricas),
        data: { permiso: PERMISOS.verProduccion },
      },
      {
        path: 'solicitudes-material',
        title: 'Solicitudes de material',
        loadComponent: () =>
          import('./features/produccion/solicitudes-material').then((m) => m.SolicitudesMaterial),
        data: { permiso: PERMISOS.verProduccion },
      },
      {
        path: 'produccion/:id',
        title: 'Orden de producción',
        loadComponent: () =>
          import('./features/produccion/detalle-orden').then((m) => m.DetalleOrden),
        data: { permiso: PERMISOS.verProduccion },
      },
      {
        path: 'entregas',
        title: 'Entregas',
        loadComponent: () => import('./features/entregas/remisiones').then((m) => m.Remisiones),
        data: { permiso: PERMISOS.verEntregas },
      },
      {
        path: 'entregas/:id',
        title: 'Remisión',
        loadComponent: () =>
          import('./features/entregas/detalle-remision').then((m) => m.DetalleRemision),
        data: { permiso: PERMISOS.verEntregas },
      },
      {
        path: 'materiales',
        title: 'Lista de materiales',
        loadComponent: () =>
          import('./features/materiales/lista-materiales').then((m) => m.ListaMateriales),
        data: { permiso: PERMISOS.verMateriales },
      },
      {
        path: 'inventario',
        title: 'Inventario',
        loadComponent: () =>
          import('./features/inventario/pagina-inventario').then((m) => m.PaginaInventario),
        data: { permiso: PERMISOS.verInventario },
      },
      {
        path: 'inventario/slots',
        title: 'Slots',
        loadComponent: () => import('./features/inventario/slots').then((m) => m.Slots),
        data: { permiso: PERMISOS.gestionarInventario },
      },
      {
        path: 'configuracion/estados',
        title: 'Estados',
        loadComponent: () =>
          import('./features/configuracion/configuracion-estados').then(
            (m) => m.ConfiguracionEstados,
          ),
        data: { permiso: PERMISOS.gestionarEstados },
      },
      {
        path: 'configuracion/sincronizacion',
        title: 'Sincronización',
        loadComponent: () =>
          import('./features/configuracion/sincronizacion').then((m) => m.Sincronizacion),
        data: { permiso: PERMISOS.sincronizar },
      },
      {
        path: 'configuracion/usuarios',
        title: 'Usuarios',
        loadComponent: () =>
          import('./features/usuarios/gestion-usuarios').then((m) => m.GestionUsuarios),
        data: { permiso: PERMISOS.gestionarUsuarios },
      },
      // Resúmenes de las categorías del menú
      {
        path: 'comercial',
        title: 'Comercial',
        loadComponent: () => import('./features/gerencia/tablero').then((m) => m.Tablero),
        data: { permiso: PERMISOS.verIndicadores, titulo: 'Resumen comercial' },
      },
      {
        path: 'manufactura',
        title: 'Manufactura',
        loadComponent: () => import('./features/operador/cola-trabajo').then((m) => m.ColaTrabajo),
        data: { permiso: PERMISOS.reportarAvance, titulo: 'Resumen de manufactura' },
      },
      // Enlaces anteriores al menú por categorías
      { path: 'gerencia/tablero', redirectTo: 'comercial' },
      {
        path: 'cuenta',
        title: 'Cambiar contraseña',
        loadComponent: () =>
          import('./features/cuenta/cambiar-contrasena').then((m) => m.CambiarContrasena),
      },
      {
        path: 'sin-acceso',
        title: 'Sin acceso',
        loadComponent: () => import('./features/errores/sin-acceso').then((m) => m.SinAcceso),
      },
      {
        path: '**',
        title: 'Página no encontrada',
        loadComponent: () => import('./features/errores/no-encontrada').then((m) => m.NoEncontrada),
      },
    ],
  },
];
