import axios from 'axios';
import { LocationData, GeocodingResult, LocationError } from './types.js';
import { buildAddressCandidates } from './address-normalizer.js';
import { NominatimGeocoder, OpenMeteoGeocoder } from './geocoding-providers.js';

export class LocationService {
  private readonly ipApiUrl = 'http://ip-api.com/json/';
  private readonly geocodingUrl = 'https://geocoding-api.open-meteo.com/v1';

  private readonly openMeteo = new OpenMeteoGeocoder(
    axios.create({ timeout: 5000 })
  );

  private readonly nominatim = new NominatimGeocoder({
    // 你可以把 contact 改成你的项目主页或邮箱（更规范）
    userAgent: 'weather-mcp-server/1.0 (MCP; geocoding-fallback; contact=github)',
    timeoutMs: 5000
  });

  constructor() {
    // 使用免费API，无需密钥
  }

  /**
   * 根据地址获取地理坐标（增强：中文规范化 + 多候选降级 + Nominatim fallback）
   */
  async geocodeAddress(address: string): Promise<GeocodingResult> {
    const raw = (address ?? '').trim();
    if (!raw) {
      throw new LocationError('地址不能为空', 'ADDRESS_EMPTY');
    }

    const candidates = buildAddressCandidates(raw);

    // A) 先用 Open-Meteo 对候选逐个尝试
    for (const c of candidates) {
      try {
        const r = await this.openMeteo.geocode(c.value, 'zh,en');
        if (!r) continue;

        return {
          address: r.displayAddress,
          latitude: r.latitude,
          longitude: r.longitude,
          city: r.city ?? c.value,
          country: r.country ?? '',
          confidence: 0.9
        };
      } catch (e) {
        // AstrBot 通常会把 stderr 当日志收集，这里用 warn 方便你排查
        console.warn(`[geocode][open-meteo] failed for "${c.value}" (reason=${c.reason})`);
      }
    }

    // B) Open-Meteo 全失败后，fallback 到 Nominatim
    for (const c of candidates) {
      try {
        const r = await this.nominatim.geocode(c.value);
        if (!r) continue;

        return {
          address: r.displayAddress,
          latitude: r.latitude,
          longitude: r.longitude,
          city: r.city ?? c.value,
          country: r.country ?? '',
          confidence: 0.7
        };
      } catch (e) {
        console.warn(`[geocode][nominatim] failed for "${c.value}" (reason=${c.reason})`);
      }
    }

    // 仍失败：给出“可操作”的提示
    throw new LocationError(
      `无法找到地址: ${raw}。建议：1) 尝试使用英文/拼音地址（如 Beijing、Chaoyang, Beijing）；2) 使用更粗粒度地址（如“北京”）；3) 先用 geocode-address 工具测试地址是否可解析。`,
      'ADDRESS_NOT_FOUND'
    );
  }

  /**
   * 获取当前IP地址的大致位置
   */
  async getCurrentLocation(): Promise<LocationData> {
    try {
      const response = await axios.get(this.ipApiUrl, {
        params: {
          fields: 'status,message,country,city,lat,lon,timezone,query'
        }
      });

      if (response.data.status === 'fail') {
        throw new LocationError(`获取当前位置失败: ${response.data.message}`, 'IP_LOCATION_ERROR');
      }

      const data = response.data;
      return {
        address: `${data.city}, ${data.country}`,
        latitude: data.lat,
        longitude: data.lon,
        city: data.city,
        country: data.country,
        timezone: data.timezone
      };
    } catch (error) {
      if (error instanceof LocationError) {
        throw error;
      }
      throw new LocationError(`获取当前位置失败: ${error instanceof Error ? error.message : '未知错误'}`, 'IP_LOCATION_ERROR');
    }
  }

  /**
   * 反向地理编码：根据坐标获取地址
   */
  async reverseGeocode(latitude: number, longitude: number): Promise<string> {
    try {
      const response = await axios.get(this.geocodingUrl + '/reverse', {
        params: {
          lat: latitude,
          lon: longitude,
          language: 'zh,en',
          format: 'json'
        }
      });

      if (response.data.results && response.data.results.length > 0) {
        const result = response.data.results[0];
        return `${result.name}, ${result.admin1 || ''}, ${result.country}`.replace(/, ,/g, ',').replace(/,$/, '');
      }

      return `${latitude}, ${longitude}`;
    } catch (error) {
      console.warn('反向地理编码失败:', error);
      return `${latitude}, ${longitude}`;
    }
  }

  /**
   * 验证坐标是否有效
   */
  validateCoordinates(latitude: number, longitude: number): boolean {
    return (
      latitude >= -90 && latitude <= 90 &&
      longitude >= -180 && longitude <= 180
    );
  }

  /**
   * 计算两点之间的距离（公里）
   */
  calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // 地球半径（公里）
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }
}