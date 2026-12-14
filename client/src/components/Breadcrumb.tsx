import { ChevronRight } from 'lucide-react';

export function Breadcrumb({ children }: { children: React.ReactNode }) {
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      {children}
    </nav>
  );
}

export function BreadcrumbItem({ children }: { children: React.ReactNode }) {
  return <span className="breadcrumb__item">{children}</span>;
}

export function BreadcrumbLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} className="breadcrumb__link">
      {children}
    </a>
  );
}

export function BreadcrumbSeparator() {
  return <ChevronRight className="breadcrumb__separator" aria-hidden="true" size={14} />;
}
