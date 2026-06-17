import { Router } from 'express';
import { vpnController } from '../controllers/vpn.controller';

const router = Router();

// Route to get list of unique countries
router.get('/countries', vpnController.getCountries.bind(vpnController));

// Route to suggest country based on countryCode
router.get('/countries/suggest', vpnController.suggestCountry.bind(vpnController));

// Route to download random OVPN config file for a country
router.get('/countries/:country/random-cert', vpnController.getRandomCert.bind(vpnController));

export default router;
