import axios from 'axios';
import fs from 'fs/promises';
import path from 'path';
import { ScraperService, VpnServer } from './scraper.service';
import { config } from '../config';
import { getCountryCode } from '../utils/country';
import regionsConfig from '../config/regions.json';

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
   * Retrieves a random .ovpn certificate content for a specific country, using a 1-day local file cache.
   * If a selected server's cert fails to download, it retries automatically with other servers.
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

    const maxRetries = Math.min(countryServers.length, 5); // Retry up to 5 times or total available servers
    let attempts = 0;
    
    // Clone candidate array to modify during retry failures
    const candidates = [...countryServers];

    while (candidates.length > 0 && attempts < maxRetries) {
      attempts++;
      
      // Pick a random server from the remaining candidates
      const randomIndex = Math.floor(Math.random() * candidates.length);
      const selectedServer = candidates[randomIndex];

      console.log(`[VpnService] Attempt ${attempts}/${maxRetries} for ${countryName}: IP=${selectedServer.ipAddress}, file=${selectedServer.fileName}`);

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
          timeout: 8000, // Faster failure timeout to speed up retries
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
      } catch (error: any) {
        console.warn(`[VpnService] Attempt ${attempts} failed for IP ${selectedServer.ipAddress}: ${error.message}`);
        
        // On the very first download failure, automatically force-refresh the country/server list from ipspeed.info
        if (attempts === 1) {
          console.log('[VpnService] First failure detected. Re-fetching fresh server list from ipspeed.info...');
          try {
            const freshServers = await this.scraperService.forceRefresh();
            
            // Re-filter candidates from the newly fetched list
            const freshCountryServers = freshServers.filter(s => 
              s.country.toLowerCase() === countryName.toLowerCase()
            );
            
            // Clear current candidates and populate with the updated list (excluding the failed one)
            candidates.length = 0;
            candidates.push(...freshCountryServers.filter(s => s.ipAddress !== selectedServer.ipAddress));
            console.log(`[VpnService] Candidate list refreshed. Found ${candidates.length} fresh candidate servers for ${countryName}.`);
          } catch (refreshError: any) {
            console.error('[VpnService] Failed to refresh server list during retry:', refreshError.message);
            // Fallback: just remove the failed candidate from current candidates
            candidates.splice(randomIndex, 1);
          }
        } else {
          // For subsequent attempts, just remove the failed candidate
          candidates.splice(randomIndex, 1);
        }
      }
    }

    throw new Error(`Failed to download OVPN configuration after ${attempts} attempts`);
  }

  /**
   * Suggests a country profile based on the client's countryCode (e.g. "VN").
   * It looks up the countryCode in regions.json, finds the highest priority preferred country
   * that is currently online, and returns it. If none is online or code is not found, it falls back.
   */
  public async suggestCountry(countryCode?: string): Promise<CountryInfo | null> {
    const availableCountries = await this.getCountries();
    if (availableCountries.length === 0) {
      return null;
    }

    const code = countryCode ? countryCode.toUpperCase() : 'default';
    const configMap: Record<string, string[]> = regionsConfig;

    // Retrieve preferences for the given code, fallback to 'default'
    let preferences = configMap[code] || configMap['default'] || [];

    // Find the first country in the preferences that is currently available
    for (const preferredName of preferences) {
      const match = availableCountries.find(c => c.name.toLowerCase() === preferredName.toLowerCase());
      if (match) {
        return match;
      }
    }

    // Secondary fallback: if nothing in custom preferences is online, check the 'default' config (if we haven't already)
    if (code !== 'default') {
      const defaultPrefs = configMap['default'] || [];
      for (const preferredName of defaultPrefs) {
        const match = availableCountries.find(c => c.name.toLowerCase() === preferredName.toLowerCase());
        if (match) {
          return match;
        }
      }
    }

    // Ultimate fallback: return the first available country in the list
    return availableCountries[0];
  }
}
export const vpnService = new VpnService();

