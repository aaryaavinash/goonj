import { LucideIcon } from 'lucide-react';
import { ReactNode } from 'react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] py-14 px-6 text-center flex flex-col items-center">
      <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-[#1B2025] border border-zinc-200 dark:border-[#282E33] flex items-center justify-center text-zinc-500 dark:text-[#A4A9B0] mb-4">
        <Icon size={22} />
      </div>
      <h3 className="text-base font-semibold text-zinc-900 dark:text-white">{title}</h3>
      <p className="text-sm text-zinc-500 dark:text-[#A4A9B0] max-w-md mt-1.5">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
