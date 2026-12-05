import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './Action.module.css';
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode };
export function Action({ className = '', type = 'button', ...props }: ButtonProps) {
  return <button className={`${styles.action} ${className}`} type={type} {...props} />;
}
export function ActionLink({
  to,
  children,
  state,
}: {
  to: string;
  children: ReactNode;
  state?: unknown;
}) {
  return (
    <Link className={styles.action} to={to} state={state}>
      {children}
    </Link>
  );
}
