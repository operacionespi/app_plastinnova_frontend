import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { COORDINADOR, GERENTE, OPERADOR } from '../../../testing/jwt';
import { Sesion } from '../auth/sesion';
import { Navegacion } from './navegacion';

type Usuario = typeof OPERADOR & { debeCambiarContrasena?: boolean };

function navegacionPara(usuario: Usuario | null): Navegacion {
  const actual = signal(usuario);
  const sesion = {
    autenticado: () => actual() !== null,
    roles: () => new Set(actual()?.roles ?? []),
    tienePermiso: (p: string) => actual()?.permisos.includes(p) ?? false,
    debeCambiarContrasena: () => !!actual()?.debeCambiarContrasena,
  };
  TestBed.configureTestingModule({ providers: [{ provide: Sesion, useValue: sesion }] });
  return TestBed.inject(Navegacion);
}

describe('Navegacion', () => {
  it('operador: cola y búsqueda en modo tablet, entra a la cola', () => {
    const nav = navegacionPara(OPERADOR);
    expect(nav.opciones().map((o) => o.etiqueta)).toEqual(['Cola de trabajo', 'Buscar pedido']);
    expect(nav.modoTablet()).toBe(true);
    expect(nav.rutaInicio()).toBe('/operador/cola');
  });

  it('coordinador: menú por categorías, sin búsqueda de operador, entra al resumen comercial', () => {
    const nav = navegacionPara(COORDINADOR);
    expect(nav.categorias().map((c) => [c.etiqueta, c.opciones.map((o) => o.etiqueta)])).toEqual([
      ['Comercial', ['Resumen', 'Pedidos']],
      ['Manufactura', ['Resumen']],
      ['Configuración', ['Estados', 'Sincronización']],
    ]);
    expect(nav.modoTablet()).toBe(false);
    expect(nav.rutaInicio()).toBe('/comercial');
  });

  it('sin sesión el inicio es el login (la redirección corre antes que los guards)', () => {
    expect(navegacionPara(null).rutaInicio()).toBe('/login');
  });

  it('gerencia: solo consulta comercial, entra al resumen comercial', () => {
    const nav = navegacionPara(GERENTE);
    expect(nav.categorias().map((c) => c.etiqueta)).toEqual(['Comercial']);
    expect(nav.opciones().map((o) => o.etiqueta)).toEqual(['Resumen', 'Pedidos']);
    expect(nav.rutaInicio()).toBe('/comercial');
    expect(nav.nombreRoles()).toBe('Gerencia');
  });

  it('administrador: además gestiona usuarios', () => {
    const admin = {
      ...COORDINADOR,
      roles: ['ADMIN'],
      permisos: [...COORDINADOR.permisos, 'usuario:gestionar'],
    };
    expect(navegacionPara(admin).opciones().at(-1)?.etiqueta).toBe('Usuarios');
  });

  it('con producción: fábricas y rutas en Configuración; se marca la opción más específica', () => {
    const nav = navegacionPara({
      ...COORDINADOR,
      permisos: [...COORDINADOR.permisos, 'produccion:ver'],
    });
    expect(nav.categorias().at(-1)?.opciones.map((o) => o.etiqueta)).toEqual([
      'Estados',
      'Sincronización',
      'Fábricas',
      'Rutas de producción',
    ]);
    expect(nav.opcionActiva('/produccion/fabricas')).toBe('/produccion/fabricas');
    expect(nav.opcionActiva('/produccion/rutas?x=1')).toBe('/produccion/rutas');
    expect(nav.opcionActiva('/produccion/12')).toBe('/produccion');
    expect(nav.opcionActiva('/produccionx')).toBeUndefined();
  });

  it('con contraseña temporal entra a cambiarla', () => {
    const nav = navegacionPara({ ...OPERADOR, permisos: [], debeCambiarContrasena: true });
    expect(nav.opciones()).toEqual([]);
    expect(nav.rutaInicio()).toBe('/cuenta');
  });
});
