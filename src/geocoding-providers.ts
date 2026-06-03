import axios, { AxiosInstance } from "axios";

export type ProviderName = "open-meteo" | "nominatim";

export type ProviderGeocodeResult = {
  provider: ProviderName;
  displayAddress: string;
  latitude: number;
  longitude: number;
  city?: string;
  country?: string;
};

type RateLimiter = {
  minIntervalMs: number;
  lastTs: number;
  wait: () => Promise<void>;
};

function createRateLimiter(minIntervalMs: number): RateLimiter {
  return {
    minIntervalMs,
    lastTs: 0,
    wait: async function () {
      const now = Date.now();
      const delta = now - this.lastTs;
      if (delta < this.minIntervalMs) {
        await new Promise((r) => setTimeout(r, this.minIntervalMs - delta));
      }
      this.lastTs = Date.now();
    },
  };
}

export class OpenMeteoGeocoder {
  private readonly baseUrl = "https://geocoding-api.open-meteo.com/v1";
  private readonly http: AxiosInstance;

  constructor(http?: AxiosInstance) {
    this.http = http ?? axios.create({ timeout: 5000 });
  }

  async geocode(name: string, language = "zh,en"): Promise<ProviderGeocodeResult | null> {
    const resp = await this.http.get(this.baseUrl + "/search", {
      params: {
        name,
        count: 1,
        language,
        format: "json",
      },
    });

    const results = resp.data?.results;
    if (!results || results.length === 0) return null;

    const r = results[0];
    const displayAddress = `${r.name}, ${r.admin1 || ""}, ${r.country}`
      .replace(/, ,/g, ",")
      .replace(/,$/, "")
      .trim();

    return {
      provider: "open-meteo",
      displayAddress,
      latitude: r.latitude,
      longitude: r.longitude,
      city: r.name,
      country: r.country,
    };
  }
}

export class NominatimGeocoder {
  private readonly baseUrl = "https://nominatim.openstreetmap.org";
  private readonly http: AxiosInstance;
  private readonly limiter = createRateLimiter(1100); // 约 1 次/秒
  private readonly userAgent: string;

  constructor(opts?: { userAgent?: string; timeoutMs?: number }) {
    this.userAgent =
      opts?.userAgent ??
      "weather-mcp-server/1.0 (MCP; contact=unknown; purpose=geocoding-fallback)";
    this.http = axios.create({ timeout: opts?.timeoutMs ?? 5000 });
  }

  async geocode(query: string, acceptLanguage = "zh-CN,zh,en"): Promise<ProviderGeocodeResult | null> {
    await this.limiter.wait();

    const resp = await this.http.get(this.baseUrl + "/search", {
      params: {
        q: query,
        format: "json",
        limit: 1,
        addressdetails: 1,
      },
      headers: {
        "User-Agent": this.userAgent,
        "Accept-Language": acceptLanguage,
      },
    });

    const arr = resp.data;
    if (!Array.isArray(arr) || arr.length === 0) return null;

    const r = arr[0];
    const lat = Number(r.lat);
    const lon = Number(r.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

    const displayAddress = String(r.display_name ?? query);

    const addr = r.address ?? {};
    const city = addr.city || addr.town || addr.village || addr.county;
    const country = addr.country;

    return {
      provider: "nominatim",
      displayAddress,
      latitude: lat,
      longitude: lon,
      city,
      country,
    };
  }
}