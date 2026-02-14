import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Seed de datos iniciales para producción
 * 
 * Este archivo está vacío por defecto para producción.
 * Agrega tus propios datos iniciales según necesites.
 * 
 * Ejemplo de uso:
 * - Crear categorías de productos iniciales
 * - Crear el primer usuario administrador (ya se crea automáticamente en app.ts)
 * - Crear configuraciones por defecto
 */

async function main() {
  console.log('🌱 Ejecutando seed de producción...');
  
  // No hay datos demo - agregar datos reales según necesidades
  // Ejemplo:
  // await prisma.categoria.createMany({
  //   data: [
  //     { nombre: 'Herramientas', descripcion: 'Herramientas manuales y eléctricas' },
  //     { nombre: 'Pinturas', descripcion: 'Pinturas y accesorios' },
  //     { nombre: 'Electricidad', descripcion: 'Material eléctrico' },
  //   ],
  //   skipDuplicates: true,
  // });

  console.log('✅ Seed completado');
}

main()
  .catch((error) => {
    console.error('❌ Error en seed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
