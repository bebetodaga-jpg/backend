-- CreateTable
CREATE TABLE "Devolucion" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "numeroDevolucion" TEXT NOT NULL,
    "facturaId" INTEGER NOT NULL,
    "motivo" TEXT,
    "montoDevuelto" REAL NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'pendiente',
    "fechaDevolucion" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Devolucion_facturaId_fkey" FOREIGN KEY ("facturaId") REFERENCES "Factura" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DetalleDevolucion" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "devolucionId" INTEGER NOT NULL,
    "productoId" INTEGER NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "precioUnitario" REAL NOT NULL,
    "subtotal" REAL NOT NULL,
    CONSTRAINT "DetalleDevolucion_devolucionId_fkey" FOREIGN KEY ("devolucionId") REFERENCES "Devolucion" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DetalleDevolucion_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "Producto" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Devolucion_numeroDevolucion_key" ON "Devolucion"("numeroDevolucion");

-- CreateIndex
CREATE INDEX "Devolucion_facturaId_idx" ON "Devolucion"("facturaId");

-- CreateIndex
CREATE INDEX "Devolucion_estado_idx" ON "Devolucion"("estado");

-- CreateIndex
CREATE INDEX "Devolucion_fechaDevolucion_idx" ON "Devolucion"("fechaDevolucion");
