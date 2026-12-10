// WMO weather interpretation codes, as used by Open-Meteo.

interface Condition {
  emoji: string;
  /** Emoji to use at night, when different. */
  night?: string;
  label: string;
}

const CONDITIONS: Record<number, Condition> = {
  0: { emoji: '☀️', night: '🌙', label: 'Clear sky' },
  1: { emoji: '🌤️', night: '🌙', label: 'Mainly clear' },
  2: { emoji: '⛅', night: '☁️', label: 'Partly cloudy' },
  3: { emoji: '☁️', label: 'Overcast' },
  45: { emoji: '🌫️', label: 'Fog' },
  48: { emoji: '🌫️', label: 'Freezing fog' },
  51: { emoji: '🌦️', label: 'Light drizzle' },
  53: { emoji: '🌦️', label: 'Drizzle' },
  55: { emoji: '🌧️', label: 'Heavy drizzle' },
  56: { emoji: '🌧️', label: 'Freezing drizzle' },
  57: { emoji: '🌧️', label: 'Heavy freezing drizzle' },
  61: { emoji: '🌦️', label: 'Light rain' },
  63: { emoji: '🌧️', label: 'Rain' },
  65: { emoji: '🌧️', label: 'Heavy rain' },
  66: { emoji: '🌧️', label: 'Freezing rain' },
  67: { emoji: '🌧️', label: 'Heavy freezing rain' },
  71: { emoji: '🌨️', label: 'Light snow' },
  73: { emoji: '🌨️', label: 'Snow' },
  75: { emoji: '❄️', label: 'Heavy snow' },
  77: { emoji: '🌨️', label: 'Snow grains' },
  80: { emoji: '🌦️', label: 'Light showers' },
  81: { emoji: '🌧️', label: 'Showers' },
  82: { emoji: '⛈️', label: 'Violent showers' },
  85: { emoji: '🌨️', label: 'Snow showers' },
  86: { emoji: '❄️', label: 'Heavy snow showers' },
  95: { emoji: '⛈️', label: 'Thunderstorm' },
  96: { emoji: '⛈️', label: 'Thunderstorm with hail' },
  99: { emoji: '⛈️', label: 'Severe thunderstorm with hail' },
};

export function describe(code: number, isDay = true): { emoji: string; label: string } {
  const condition = CONDITIONS[code];
  if (!condition) return { emoji: '🌡️', label: 'Unknown' };
  return {
    emoji: !isDay && condition.night ? condition.night : condition.emoji,
    label: condition.label,
  };
}
