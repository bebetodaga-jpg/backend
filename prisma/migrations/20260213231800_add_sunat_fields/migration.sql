-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Factura" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "numeroFactura" TEXT NOT NULL,
    "clienteId" INTEGER,
    "vendedorId" INTEGER,
    "fechaEmision" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "subtotal" REAL NOT NULL,
    "descuento" REAL NOT NULL DEFAULT 0,
    "impuestos" REAL NOT NULL DEFAULT 0,
    "total" REAL NOT NULL,
    "metodoPago" TEXT NOT NULL DEFAULT 'efectivo',
    "estado" TEXT NOT NULL DEFAULT 'pagada',
    "tipoComprobante" TEXT,
    "serieSunat" TEXT,
    "correlativoSunat" INTEGER,
    "estadoSunat" TEXT,
    "codigoHash" TEXT,
    "enlacePdf" TEXT,
    "enlaceXml" TEXT,
    "enlaceCdr" TEXT,
    "sunatDescription" TEXT,
    "enviadoSunat" BOOLEAN NOT NULL DEFAULT false,
    "fechaEnvioSunat" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Factura_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Factura_vendedorId_fkey" FOREIGN KEY ("vendedorId") REFERENCES "Usuario" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Factura" ("clienteId", "createdAt", "descuento", "estado", "fechaEmision", "id", "impuestos", "metodoPago", "numeroFactura", "subtotal", "total", "updatedAt", "vendedorId") SELECT "clienteId", "createdAt", "descuento", "estado", "fechaEmision", "id", "impuestos", "metodoPago", "numeroFactura", "subtotal", "total", "updatedAt", "vendedorId" FROM "Factura";
DROP TABLE "Factura";
ALTER TABLE "new_Factura" RENAME TO "Factura";
CREATE UNIQUE INDEX "Factura_numeroFactura_key" ON "Factura"("numeroFactura");
CREATE INDEX "Factura_vendedorId_idx" ON "Factura"("vendedorId");
CREATE INDEX "Factura_tipoComprobante_idx" ON "Factura"("tipoComprobante");
CREATE INDEX "Factura_estadoSunat_idx" ON "Factura"("estadoSunat");
CREATE INDEX "Factura_serieSunat_correlativoSunat_idx" ON "Factura"("serieSunat", "correlativoSunat");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
