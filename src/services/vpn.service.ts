import axios from 'axios';
import fs from 'fs/promises';
import path from 'path';
import { ScraperService, VpnServer } from './scraper.service';
import { config } from '../config';
import { getCountryCode } from '../utils/country';

export interface VpnCert {
  fileName: string;
  content: string;
}

export interface CountryInfo {
  name: string;
  code: string | null;
}

export class VpnService {
  private scraperService: ScraperService;

  constructor() {
    this.scraperService = new ScraperService();
  }

  /**
   * Returns a list of unique countries available along with their country codes
   */
  public async getCountries(): Promise<CountryInfo[]> {
    const servers = await this.scraperService.getServers();
    const countries = servers.map(s => s.country);
    
    // De-duplicate and sort
    const uniqueCountries = Array.from(new Set(countries)).sort((a, b) => 
      a.localeCompare(b, undefined, { sensitivity: 'base' })
    );

    return uniqueCountries.map(name => ({
      name,
      code: getCountryCode(name),
    }));
  }

  /**
   * Retrieves a random .ovpn certificate content for a specific country, using a 1-day local file cache
   */
  public async getRandomCert(countryName: string): Promise<VpnCert | null> {
    const servers = await this.scraperService.getServers();
    
    // Filter servers for the specified country (case-insensitive)
    const countryServers = servers.filter(s => 
      s.country.toLowerCase() === countryName.toLowerCase()
    );

    if (countryServers.length === 0) {
      return null;
    }

    // Pick a random server
    const randomIndex = Math.floor(Math.random() * countryServers.length);
    const selectedServer = countryServers[randomIndex];

    console.log(`[VpnService] Selected server for ${countryName}: IP=${selectedServer.ipAddress}, file=${selectedServer.fileName}`);

    const cacheFilePath = path.join(config.ovpnCacheDir, selectedServer.fileName);
    const ttlMs = config.certCacheTtlHours * 60 * 60 * 1000;

    // 1. Check if cached .ovpn file exists and is still valid (less than 24 hours old)
    try {
      const stats = await fs.stat(cacheFilePath);
      const now = Date.now();
      
      if (now - stats.mtimeMs < ttlMs) {
        console.log(`[VpnService] Serving cached OVPN file from: ${cacheFilePath}`);
        const content = await fs.readFile(cacheFilePath, 'utf-8');
        return {
          fileName: selectedServer.fileName,
          content,
        };
      }
      console.log(`[VpnService] OVPN cache expired for: ${selectedServer.fileName}. Re-downloading...`);
    } catch (err: any) {
      // File doesn't exist, proceed to download
      if (err.code !== 'ENOENT') {
        console.error('[VpnService] Error reading cache file stats:', err);
      }
    }

    // 2. Download the .ovpn file content
    try {
      const response = await axios.get(selectedServer.fileUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)',
        },
        timeout: 10000,
        responseType: 'text',
      });

      // 3. Save the downloaded content to cache file
      try {
        await fs.mkdir(config.ovpnCacheDir, { recursive: true });
        await fs.writeFile(cacheFilePath, response.data, 'utf-8');
        console.log(`[VpnService] Saved downloaded OVPN config to local cache: ${cacheFilePath}`);
      } catch (cacheWriteError) {
        console.error('[VpnService] Failed to write OVPN file to cache:', cacheWriteError);
      }

      return {
        fileName: selectedServer.fileName,
        content: response.data,
      };
    } catch (error) {
      console.error(`[VpnService] Failed to download OVPN file from ${selectedServer.fileUrl}:`, error);
      throw new Error(`Failed to download certificate from target server: ${selectedServer.fileName}`);
    }
  }
}
export const vpnService = new VpnService();

