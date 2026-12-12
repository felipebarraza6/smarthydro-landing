import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Building2,
  Check,
  ChevronDown,
  CircleAlert,
  CloudUpload,
  Cpu,
  Factory,
  FileCheck2,
  Fish,
  Gauge,
  HardHat,
  Headset,
  LayoutDashboard,
  Mail,
  MapPin,
  Menu,
  Phone,
  RadioTower,
  ShieldCheck,
  Sprout,
  Waves,
  X,
  Zap,
  type IconNode,
} from 'lucide';

/** Único set de íconos del sitio: Lucide, trazo 1.5, caja 24×24. */
export const ICONS = {
  activity: Activity,
  'arrow-down': ArrowDown,
  'arrow-right': ArrowRight,
  'arrow-up-right': ArrowUpRight,
  bell: BellRing,
  building: Building2,
  check: Check,
  'chevron-down': ChevronDown,
  alert: CircleAlert,
  'cloud-upload': CloudUpload,
  cpu: Cpu,
  factory: Factory,
  'file-check': FileCheck2,
  fish: Fish,
  gauge: Gauge,
  'hard-hat': HardHat,
  headset: Headset,
  dashboard: LayoutDashboard,
  mail: Mail,
  'map-pin': MapPin,
  menu: Menu,
  phone: Phone,
  'radio-tower': RadioTower,
  shield: ShieldCheck,
  sprout: Sprout,
  waves: Waves,
  x: X,
  zap: Zap,
} satisfies Record<string, IconNode>;

export type IconName = keyof typeof ICONS;

const escape = (v: string | number) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/** SVG en línea (decorativo por defecto) para usar desde componentes .astro. */
export function iconSvg(name: IconName, className = '') {
  const children = ICONS[name]
    .map(([tag, attrs]) => {
      const a = Object.entries(attrs)
        .map(([k, v]) => `${k}="${escape(v as string | number)}"`)
        .join(' ');
      return `<${tag} ${a}/>`;
    })
    .join('');
  return `<svg class="icon ${className}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${children}</svg>`;
}
