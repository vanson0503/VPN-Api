import { Request, Response } from 'express';
import { vpnService } from '../services/vpn.service';

export class VpnController {
  /**
   * GET /api/countries
   * Returns list of available countries
   */
  public async getCountries(req: Request, res: Response): Promise<void> {
    try {
      const countryCode = req.query.countryCode as string | undefined;
      const countries = await vpnService.getCountries();
      const fastestCountry = await vpnService.suggestCountry(countryCode);

      res.status(200).json({
        success: true,
        count: countries.length,
        fastestCountry,
        countries,
      });
    } catch (error: any) {
      console.error('[VpnController] Error in getCountries:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve country list',
        error: error.message || error,
      });
    }
  }

  /**
   * GET /api/countries/:country/random-cert
   * Downloads a random OVPN configuration file for a given country
   */
  public async getRandomCert(req: Request, res: Response): Promise<void> {
    try {
      const { country } = req.params;
      
      if (!country) {
        res.status(400).json({
          success: false,
          message: 'Country parameter is required',
        });
        return;
      }

      const cert = await vpnService.getRandomCert(country);

      if (!cert) {
        res.status(404).json({
          success: false,
          message: `No VPN servers found for country: '${country}'`,
        });
        return;
      }

      // Check if download attachment is explicitly requested via query parameter (?download=true)
      const download = req.query.download === 'true';

      if (download) {
        res.setHeader('Content-Disposition', `attachment; filename="${cert.fileName}"`);
        res.setHeader('Content-Type', 'application/x-openvpn-profile');
      } else {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      }
      
      // Send OVPN content
      res.status(200).send(cert.content);
    } catch (error: any) {
      console.error('[VpnController] Error in getRandomCert:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to download OVPN configuration file',
        error: error.message || error,
      });
    }
  }

  /**
   * GET /api/countries/suggest
   * Suggests a country profile based on the client's countryCode (e.g. ?countryCode=VN)
   */
  public async suggestCountry(req: Request, res: Response): Promise<void> {
    try {
      const countryCode = req.query.countryCode as string | undefined;

      const suggestedCountry = await vpnService.suggestCountry(countryCode);

      if (!suggestedCountry) {
        res.status(404).json({
          success: false,
          message: 'No active VPN countries available for suggestion',
        });
        return;
      }

      res.status(200).json({
        success: true,
        countryCode: countryCode ? countryCode.toUpperCase() : undefined,
        suggestedCountry,
      });
    } catch (error: any) {
      console.error('[VpnController] Error in suggestCountry:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to suggest a country',
        error: error.message || error,
      });
    }
  }
}

export const vpnController = new VpnController();
