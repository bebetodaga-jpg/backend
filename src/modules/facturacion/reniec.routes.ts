import { Router } from 'express';
import { ReniecController } from './reniec.controller';

const router = Router();

// Consultar documento (auto-detecta DNI o RUC)
router.get('/consulta/:documento', ReniecController.consultarDocumento);

// Consultar DNI específicamente
router.get('/dni/:dni', ReniecController.consultarDNI);

// Consultar RUC específicamente
router.get('/ruc/:ruc', ReniecController.consultarRUC);

export default router;
