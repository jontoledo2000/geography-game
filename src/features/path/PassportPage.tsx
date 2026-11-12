import type { ReactNode } from 'react';
import './Passport.css';

/** A page of the passport (S7 Expedición): paper, a dashed header with its title and number. */
export function PassportPage({
  title,
  page,
  className,
  children,
}: {
  title: string;
  page: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`passport-page${className ? ` ${className}` : ''}`}>
      <div className="passport-page__head">
        <span>{title}</span>
        <span aria-hidden="true">{page}</span>
      </div>
      {children}
    </div>
  );
}
