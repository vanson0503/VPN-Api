import axios from 'axios';
import * as cheerio from 'cheerio';
import fs from 'fs/promises';
import { config } from '../config';

export interface VpnServer {
  index: number;
  country: string;
  fileName: string;
  fileUrl: string;
  uptime: string;
  ping: string;
  ipAddress: string;
}

interface CacheData {
  timestamp: number;
  servers: VpnServer[];
}

export class ScraperService {
  private memoryCache: CacheData | null = null;

  /**
   * Scrapes the target website for VPN servers
   */
  public async scrape(): Promise<VpnServer[]> {
    console.log(`[ScraperService] Scraping fresh data from: ${config.targetUrl}`);
    
    const response = await axios.get(config.targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
      timeout: 15000,
    });

    const $ = cheerio.load(response.data);
    const servers: VpnServer[] = [];

    $('table.table tbody tr').each((_, element) => {
      const row = $(element);
      
      // Extract components from the row
      const thIndex = row.find('th').first();
      const tds = row.find('td');

      if (tds.length >= 4) {
        const indexText = thIndex.text().trim();
        const index = parseInt(indexText, 10);
        
        const country = $(tds[0]).text().trim();
        
        const linkElement = $(tds[1]).find('a').first();
        const fileUrl = linkElement.attr('href') || '';
        const fileName = linkElement.text().trim();
        
        const uptime = $(tds[2]).text().trim();
        const ping = $(tds[3]).text().trim();

        // Extract IP address from the file name (e.g., "181.46.66.217.ovpn" -> "181.46.66.217")
        const ipAddress = fileName.replace(/\.ovpn$/i, '');

        if (country && fileName && fileUrl) {
          // If the fileUrl is relative, resolve it with base url
          let absoluteFileUrl = fileUrl;
          if (!fileUrl.startsWith('http')) {
            absoluteFileUrl = new URL(fileUrl, config.targetUrl).toString();
          }

          servers.push({
            index: isNaN(index) ? servers.length + 1 : index,
            country,
            fileName,
            fileUrl: absoluteFileUrl,
            uptime,
            ping,
            ipAddress,
          });
        }
      }
    });

    if (servers.length === 0) {
      throw new Error('No servers found. The structure of the website may have changed.');
    }

    console.log(`[ScraperService] Successfully parsed ${servers.length} servers.`);
    return servers;
  }

  /**
   * Retrieves servers, verifying cache status
   */
  public async getServers(): Promise<VpnServer[]> {
    const now = Date.now();
    const ttlMs = config.cacheTtlHours * 60 * 60 * 1000;

    // 1. Check memory cache
    if (this.memoryCache && (now - this.memoryCache.timestamp < ttlMs)) {
      console.log('[ScraperService] Serving from memory cache.');
      return this.memoryCache.servers;
    }

    // 2. Check file cache
    const fileCache = await this.readCacheFile();
    if (fileCache && (now - fileCache.timestamp < ttlMs)) {
      console.log('[ScraperService] Serving from file cache.');
      this.memoryCache = fileCache;
      return fileCache.servers;
    }

    // 3. Cache expired or missing -> scrape and update
    try {
      const freshServers = await this.scrape();
      const newCache: CacheData = {
        timestamp: now,
        servers: freshServers,
      };

      this.memoryCache = newCache;
      await this.writeCacheFile(newCache);
      return freshServers;
    } catch (error) {
      console.error('[ScraperService] Scrape failed:', error);
      
      // Fallback to stale file cache if available
      if (fileCache) {
        console.warn('[ScraperService] Serving stale file cache as fallback.');
        return fileCache.servers;
      }
      
      // Fallback to stale memory cache if available
      if (this.memoryCache) {
        console.warn('[ScraperService] Serving stale memory cache as fallback.');
        return this.memoryCache.servers;
      }

      throw error;
    }
  }

  /**
   * Forces a fresh scrape, bypassing cache, and updates the cache files.
   */
  public async forceRefresh(): Promise<VpnServer[]> {
    console.log('[ScraperService] Forcing a fresh scrape to refresh server list.');
    const freshServers = await this.scrape();
    const now = Date.now();
    const newCache: CacheData = {
      timestamp: now,
      servers: freshServers,
    };

    this.memoryCache = newCache;
    await this.writeCacheFile(newCache);
    return freshServers;
  }

  /**
   * Helper to write cache to file
   */
  private async writeCacheFile(data: CacheData): Promise<void> {
    try {
      await fs.writeFile(config.cacheFilePath, JSON.stringify(data, null, 2), 'utf-8');
      console.log(`[ScraperService] Cache saved to file: ${config.cacheFilePath}`);
    } catch (error) {
      console.error('[ScraperService] Failed to save cache file:', error);
    }
  }

  /**
   * Helper to read cache from file
   */
  private async readCacheFile(): Promise<CacheData | null> {
    try {
      const data = await fs.readFile(config.cacheFilePath, 'utf-8');
      const parsed = JSON.parse(data) as CacheData;
      
      // Validate object structure
      if (parsed && typeof parsed.timestamp === 'number' && Array.isArray(parsed.servers)) {
        return parsed;
      }
      return null;
    } catch (error: any) {
      // File not found is expected on first runs
      if (error.code !== 'ENOENT') {
        console.error('[ScraperService] Failed to read cache file:', error);
      }
      return null;
    }
  }
}
