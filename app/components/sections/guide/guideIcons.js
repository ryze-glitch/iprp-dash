import {
  BarChart3,
  Bell,
  BookOpenCheck,
  Briefcase,
  CalendarClock,
  CalendarDays,
  Circle,
  ClipboardCheck,
  ClipboardList,
  FolderOpen,
  GraduationCap,
  History,
  LayoutGrid,
  Mail,
  Network,
  RefreshCw,
  Search,
  Shield,
  Smartphone,
  TrendingUp,
} from "lucide-react";

// Solo le icone usate dalla guida (niente import dell'intera libreria).
const MAP = {
  BarChart3,
  Bell,
  BookOpenCheck,
  Briefcase,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FolderOpen,
  GraduationCap,
  History,
  LayoutGrid,
  Mail,
  Network,
  RefreshCw,
  Search,
  Shield,
  Smartphone,
  TrendingUp,
};

export function GuideIcon({ name, ...props }) {
  const C = MAP[name] || Circle;
  return <C {...props} />;
}
