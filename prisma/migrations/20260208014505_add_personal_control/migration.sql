-- CreateTable
CREATE TABLE "Empleado" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "apellido" TEXT NOT NULL,
    "dni" TEXT NOT NULL,
    "cargo" TEXT NOT NULL,
    "horaEntrada" TEXT NOT NULL,
    "horaSalida" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "fotoUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "DatosFaciales" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "empleadoId" INTEGER NOT NULL,
    "descriptor" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DatosFaciales_empleadoId_fkey" FOREIGN KEY ("empleadoId") REFERENCES "Empleado" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RegistroAsistencia" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "empleadoId" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "horaRegistro" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metodo" TEXT NOT NULL DEFAULT 'facial',
    "confianza" REAL,
    "fotoCaptura" TEXT,
    "observacion" TEXT,
    "tardanza" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "RegistroAsistencia_empleadoId_fkey" FOREIGN KEY ("empleadoId") REFERENCES "Empleado" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Empleado_codigo_key" ON "Empleado"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Empleado_dni_key" ON "Empleado"("dni");

-- CreateIndex
CREATE INDEX "Empleado_dni_idx" ON "Empleado"("dni");

-- CreateIndex
CREATE INDEX "Empleado_activo_idx" ON "Empleado"("activo");

-- CreateIndex
CREATE INDEX "Empleado_codigo_idx" ON "Empleado"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "DatosFaciales_empleadoId_key" ON "DatosFaciales"("empleadoId");

-- CreateIndex
CREATE INDEX "RegistroAsistencia_empleadoId_idx" ON "RegistroAsistencia"("empleadoId");

-- CreateIndex
CREATE INDEX "RegistroAsistencia_tipo_idx" ON "RegistroAsistencia"("tipo");

-- CreateIndex
CREATE INDEX "RegistroAsistencia_horaRegistro_idx" ON "RegistroAsistencia"("horaRegistro");

-- CreateIndex
CREATE INDEX "RegistroAsistencia_empleadoId_horaRegistro_idx" ON "RegistroAsistencia"("empleadoId", "horaRegistro");
