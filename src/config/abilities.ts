import { AbilityBuilder, PureAbility, createMongoAbility } from '@casl/ability';

// Definir los tipos de acciones posibles
export type Actions = 'manage' | 'create' | 'read' | 'update' | 'delete';

// Definir los tipos de recursos (subjects)
export type Subjects = 
  | 'Producto'
  | 'Categoria'
  | 'Proveedor'
  | 'MovimientoInventario'
  | 'Cliente'
  | 'Factura'
  | 'Usuario'
  | 'Empleado'
  | 'Asistencia'
  | 'Camara'
  | 'Reporte'
  | 'Dashboard'
  | 'all';

// Tipo de Ability para la aplicación
export type AppAbility = PureAbility<[Actions, Subjects]>;

// Roles disponibles
export type Role = 'ADMIN' | 'VENDEDOR';

// Interface del usuario para CASL
export interface UserContext {
  id: number;
  email: string;
  nombre: string;
  rol: Role;
}

/**
 * Define las habilidades (permisos) según el rol del usuario
 */
export function defineAbilitiesFor(user: UserContext): AppAbility {
  const { can, cannot, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

  if (user.rol === 'ADMIN') {
    // ADMIN: Acceso total a todo el sistema
    can('manage', 'all');
  } else if (user.rol === 'VENDEDOR') {
    // === DASHBOARD ===
    can('read', 'Dashboard');

    // === INVENTARIO ===
    // Puede ver productos, categorías y proveedores
    can('read', 'Producto');
    can('read', 'Categoria');
    can('read', 'Proveedor');
    
    // No puede crear, editar ni eliminar productos, categorías ni proveedores
    cannot('create', 'Producto');
    cannot('update', 'Producto');
    cannot('delete', 'Producto');
    cannot('create', 'Categoria');
    cannot('update', 'Categoria');
    cannot('delete', 'Categoria');
    cannot('create', 'Proveedor');
    cannot('update', 'Proveedor');
    cannot('delete', 'Proveedor');

    // No puede hacer movimientos de inventario manuales
    cannot('create', 'MovimientoInventario');
    can('read', 'MovimientoInventario');

    // === FACTURACIÓN ===
    // Puede crear y ver facturas (ventas)
    can('create', 'Factura');
    can('read', 'Factura');
    // No puede anular facturas
    cannot('delete', 'Factura');
    cannot('update', 'Factura');

    // Puede crear y ver clientes
    can('create', 'Cliente');
    can('read', 'Cliente');
    can('update', 'Cliente');
    // No puede eliminar clientes
    cannot('delete', 'Cliente');

    // === REPORTES ===
    // Solo puede ver reportes básicos
    can('read', 'Reporte');

    // === USUARIOS ===
    // No puede gestionar usuarios
    cannot('manage', 'Usuario');

    // === PERSONAL ===
    // Puede ver empleados y asistencia (solo lectura)
    can('read', 'Empleado');
    can('read', 'Asistencia');
    // No puede gestionar empleados ni cámara
    cannot('create', 'Empleado');
    cannot('update', 'Empleado');
    cannot('delete', 'Empleado');
    cannot('manage', 'Camara');
  }

  return build();
}

/**
 * Serializa las abilities para enviar al frontend
 */
export function serializeAbilities(ability: AppAbility): Array<{ action: string; subject: string }> {
  return ability.rules.map(rule => ({
    action: Array.isArray(rule.action) ? rule.action[0] : rule.action,
    subject: Array.isArray(rule.subject) ? rule.subject[0] : rule.subject as string,
    inverted: rule.inverted || false
  }));
}
