import { RoutineStep } from "@shared/sahachariData";
import {
  Armchair,
  Backpack,
  BookOpen,
  Bus,
  CheckCircle2,
  Clock,
  Droplets,
  Footprints,
  Hand,
  Headphones,
  Heart,
  Home,
  Hospital,
  Ship,
  Sparkles,
  Ticket,
} from "lucide-react";

const ICON_MAP: Record<RoutineStep["icon"], React.ComponentType<{ className?: string }>> = {
  bag: Backpack,
  shoes: Footprints,
  bus: Bus,
  ship: Ship,
  ticket: Ticket,
  seat: Armchair,
  headphones: Headphones,
  water: Droplets,
  heart: Heart,
  hospital: Hospital,
  clock: Clock,
  book: BookOpen,
  sparkles: Sparkles,
  home: Home,
  check: CheckCircle2,
  hand: Hand,
};

export function StepIcon({
  icon,
  className = "w-8 h-8",
}: {
  icon: RoutineStep["icon"];
  className?: string;
}) {
  const IconComp = ICON_MAP[icon] ?? Sparkles;
  return <IconComp className={className} aria-hidden="true" />;
}
