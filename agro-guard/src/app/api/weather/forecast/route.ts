import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 1800;

type OpenMeteoDaily = {
  time: string[];
  weather_code: number[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  precipitation_probability_max?: number[];
};

type OpenMeteoResponse = {
  daily?: OpenMeteoDaily;
  daily_units?: Record<string, string>;
};

function defaultCoords(): { lat: number; lon: number } {
  const lat = parseFloat(process.env.WEATHER_DEFAULT_LAT ?? "31.5204");
  const lon = parseFloat(process.env.WEATHER_DEFAULT_LON ?? "74.3587");
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return { lat: 31.5204, lon: 74.3587 };
  }
  return { lat, lon };
}

/**
 * GET /api/weather/forecast?lat=31.5&lon=74.3
 * Proxies Open-Meteo (no API key). Caches via revalidate.
 */
export async function GET(req: NextRequest) {
  let lat = parseFloat(req.nextUrl.searchParams.get("lat") ?? "");
  let lon = parseFloat(req.nextUrl.searchParams.get("lon") ?? "");

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    const d = defaultCoords();
    lat = d.lat;
    lon = d.lon;
  }

  lat = Math.min(90, Math.max(-90, lat));
  lon = Math.min(180, Math.max(-180, lon));

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set(
    "daily",
    "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"
  );
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("forecast_days", "6");

  try {
    const res = await fetch(url.toString(), {
      next: { revalidate: 1800 },
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: "weather_upstream", status: res.status },
        { status: 502 }
      );
    }
    const raw = (await res.json()) as OpenMeteoResponse;
    const daily = raw.daily;
    if (!daily?.time?.length) {
      return NextResponse.json(
        { error: "no_daily_data" },
        { status: 502 }
      );
    }

    const days = daily.time.map((date, i) => ({
      date,
      weatherCode: daily.weather_code[i] ?? 0,
      tempMax: daily.temperature_2m_max[i] ?? null,
      tempMin: daily.temperature_2m_min[i] ?? null,
      precipProb:
        daily.precipitation_probability_max?.[i] ?? null,
    }));

    return NextResponse.json({
      source: "open-meteo",
      latitude: lat,
      longitude: lon,
      days,
    });
  } catch (e) {
    console.error("[weather/forecast]", e);
    return NextResponse.json(
      { error: "weather_fetch_failed" },
      { status: 502 }
    );
  }
}
