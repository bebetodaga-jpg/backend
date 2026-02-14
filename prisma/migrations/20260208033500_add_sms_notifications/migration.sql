-- CreateTable
CREATE TABLE "NotificacionSMS" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tipo" TEXT NOT NULL,
    "destinatario" TEXT NOT NULL,
    "mensaje" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'pendiente',
    "twilioSid" TEXT,
    "error" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ConfiguracionSMS" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "stockMinimoAlerta" INTEGER NOT NULL DEFAULT 5,
    "ventaMinimaAlerta" REAL NOT NULL DEFAULT 500,
    "horaInicioEnvio" TEXT NOT NULL DEFAULT '08:00',
    "horaFinEnvio" TEXT NOT NULL DEFAULT '20:00',
    "twilioAccountSid" TEXT,
    "twilioAuthToken" TEXT,
    "twilioPhoneNumber" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT false
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Usuario" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "celular" TEXT,
    "rol" TEXT NOT NULL DEFAULT 'VENDEDOR',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "smsStockBajo" BOOLEAN NOT NULL DEFAULT false,
    "smsVentasGrandes" BOOLEAN NOT NULL DEFAULT false,
    "smsTardanzas" BOOLEAN NOT NULL DEFAULT false,
    "smsAusencias" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Usuario" ("activo", "createdAt", "email", "id", "nombre", "password", "rol", "updatedAt") SELECT "activo", "createdAt", "email", "id", "nombre", "password", "rol", "updatedAt" FROM "Usuario";
DROP TABLE "Usuario";
ALTER TABLE "new_Usuario" RENAME TO "Usuario";
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");
CREATE INDEX "Usuario_email_idx" ON "Usuario"("email");
CREATE INDEX "Usuario_rol_idx" ON "Usuario"("rol");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "NotificacionSMS_tipo_idx" ON "NotificacionSMS"("tipo");

-- CreateIndex
CREATE INDEX "NotificacionSMS_estado_idx" ON "NotificacionSMS"("estado");

-- CreateIndex
CREATE INDEX "NotificacionSMS_createdAt_idx" ON "NotificacionSMS"("createdAt");
