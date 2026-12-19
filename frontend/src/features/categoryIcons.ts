import { Wrench, Zap, SprayCan, Snowflake, WashingMachine, PaintRoller, Hammer, Bug, Car, Laptop, type LucideIcon } from 'lucide-react';

// Presentation only: categories themselves always come from the API.
const icons: Record<string, LucideIcon> = {
  plumbing: Wrench,
  'electrical-services': Zap,
  'home-cleaning': SprayCan,
  'ac-repair-and-maintenance': Snowflake,
  'appliance-repair': WashingMachine,
  painting: PaintRoller,
  carpentry: Hammer,
  'pest-control': Bug,
  'vehicle-repair': Car,
  'computer-and-laptop-repair': Laptop,
};

export const iconForCategory = (slug: string): LucideIcon => icons[slug] ?? Wrench;
