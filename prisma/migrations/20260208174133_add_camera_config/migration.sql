-- CreateTable
CREATE TABLE "ConfiguracionCamara" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nombre" TEXT NOT NULL DEFAULT 'Cámara Principal',
    "tipo" TEXT NOT NULL DEFAULT 'ezviz',
    "ip" TEXT,
    "puerto" INTEGER NOT NULL DEFAULT 554,
    "usuario" TEXT,
    "password" TEXT,
    "rtspPath" TEXT NOT NULL DEFAULT '/h264_stream',
    "activo" BOOLEAN NOT NULL DEFAULT false,
    "usarParaAsistencia" BOOLEAN NOT NULL DEFAULT true
);
