import {
  Utensils,
  Zap,
  Fuel,
  ShoppingBag,
  BookOpen,
  Gamepad2,
  HeartPulse,
  MoreHorizontal,
  Users,
  GraduationCap,
  Coins,
  type LucideIcon,
} from 'lucide-react';

interface CategoryVisual {
  icon: LucideIcon;
  bgClass: string;
  textClass: string;
}

const CATEGORY_VISUALS: Record<string, CategoryVisual> = {
  'Ăn uống': {
    icon: Utensils,
    bgClass: 'bg-emerald-100 dark:bg-emerald-950/70',
    textClass: 'text-emerald-600 dark:text-emerald-400',
  },
  'Tiền điện': {
    icon: Zap,
    bgClass: 'bg-amber-100 dark:bg-amber-950/70',
    textClass: 'text-amber-600 dark:text-amber-400',
  },
  'Xăng xe': {
    icon: Fuel,
    bgClass: 'bg-sky-100 dark:bg-sky-950/70',
    textClass: 'text-sky-600 dark:text-sky-400',
  },
  'Mua sắm': {
    icon: ShoppingBag,
    bgClass: 'bg-pink-100 dark:bg-pink-950/70',
    textClass: 'text-pink-600 dark:text-pink-400',
  },
  'Học tập': {
    icon: BookOpen,
    bgClass: 'bg-violet-100 dark:bg-violet-950/70',
    textClass: 'text-violet-600 dark:text-violet-400',
  },
  'Giải trí': {
    icon: Gamepad2,
    bgClass: 'bg-cyan-100 dark:bg-cyan-950/70',
    textClass: 'text-cyan-600 dark:text-cyan-400',
  },
  'Y tế': {
    icon: HeartPulse,
    bgClass: 'bg-rose-100 dark:bg-rose-950/70',
    textClass: 'text-rose-600 dark:text-rose-400',
  },
  'Chi phí khác': {
    icon: MoreHorizontal,
    bgClass: 'bg-slate-100 dark:bg-slate-800',
    textClass: 'text-slate-600 dark:text-slate-300',
  },
  'Bố mẹ gửi': {
    icon: Users,
    bgClass: 'bg-emerald-100 dark:bg-emerald-950/70',
    textClass: 'text-emerald-600 dark:text-emerald-400',
  },
  'Gia sư': {
    icon: GraduationCap,
    bgClass: 'bg-teal-100 dark:bg-teal-950/70',
    textClass: 'text-teal-600 dark:text-teal-400',
  },
  'Thu nhập khác': {
    icon: Coins,
    bgClass: 'bg-lime-100 dark:bg-lime-950/70',
    textClass: 'text-lime-600 dark:text-lime-400',
  },
};

export function CategoryIconBadge({ category }: { category: string }) {
  const visual = CATEGORY_VISUALS[category] ?? CATEGORY_VISUALS['Chi phí khác'];
  const Icon = visual.icon;

  return (
    <div
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${visual.bgClass} ${visual.textClass}`}
    >
      <Icon className="h-4 w-4" />
    </div>
  );
}
