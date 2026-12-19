# Weather Integration (Open-Meteo)

Baari uses the free, keyless [Open-Meteo Forecast API](https://open-meteo.com/) for the F7 cold-night check.

## Verified Endpoint & Query

Live-verified on **2026-12-19** (HTTP `200`, Delhi / AIIMS Gate 2 coordinates):

```text
GET https://api.open-meteo.com/v1/forecast
  ?latitude=28.5672
  &longitude=77.21
  &hourly=temperature_2m
  &forecast_hours=14
  &timezone=Asia%2FKolkata
```

## Confirmed Response Fields

- `hourly_units.temperature_2m`: `"°C"`
- `hourly.time`: array of 14 ISO-8601 local timestamps in `Asia/Kolkata`
- `hourly.temperature_2m`: array of 14 numeric temperatures in degrees Celsius (`number[]`)

## Live Sample Response (2026-12-19)

```json
{
  "latitude": 28.576448,
  "longitude": 77.18678,
  "utc_offset_seconds": 19800,
  "timezone": "Asia/Kolkata",
  "timezone_abbreviation": "GMT+5:30",
  "hourly_units": {
    "time": "iso8601",
    "temperature_2m": "°C"
  },
  "hourly": {
    "time": [
      "2026-12-19T18:00",
      "2026-12-19T19:00",
      "...",
      "2026-12-20T07:00"
    ],
    "temperature_2m": [15.8, 15.2, 14.7, 14, 13.6, 13.2, 12.8, 12.3, 11.9, 11.8, 11.4, 11.1, 10.8, 10.8]
  }
}
```

## Cold-Night Rule (F7)

- Minimum value across `hourly.temperature_2m` (next 14 hours) is rounded to nearest integer/1 decimal and compared against `COLD_THRESHOLD_C` (`8`).
- If `lowC <= 8`: set `coldNight = true`, store `coldLowC = lowC`, text the operator once (if `operatorPhone` is set), and display:
  `Cold night: low of {lowC} °C. Wait indoors. Your number holds your place.`
- EventBridge Schedule runs hourly from `16:00` to `23:00` IST (`cron(30 10-17 * * ? *)` UTC).
