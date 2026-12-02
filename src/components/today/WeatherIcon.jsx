import { Cloud, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun } from "lucide-react";
import { weatherKind } from "@/lib/outside";

const ICONS = {
  sun: Sun,
  partly: CloudSun,
  cloud: Cloud,
  rain: CloudRain,
  snow: CloudSnow,
  storm: CloudLightning,
};

export default function WeatherIcon({ code, className = "h-3.5 w-3.5" }) {
  const Icon = ICONS[weatherKind(code)] || Cloud;
  return <Icon className={className} aria-hidden="true" />;
}