import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3003', 10),
  cacheTtlHours: parseInt(process.env.CACHE_TTL_HOURS || '7', 10),
  targetUrl: 'https://ipspeed.info/free-openvpn.php',
  ovpnBaseUrl: 'https://ipspeed.info/ovpn/',
  cacheFilePath: path.resolve(__dirname, '../cache.json'),
  ovpnCacheDir: path.resolve(__dirname, '../cache/certs'),
  certCacheTtlHours: parseInt(process.env.CERT_CACHE_TTL_HOURS || '24', 10)
};
export type Config = typeof config;
