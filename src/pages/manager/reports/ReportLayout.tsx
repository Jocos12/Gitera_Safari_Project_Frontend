import { ReactNode } from 'react';

export function ReportLayout({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <div className="page-header suppliers-page-header">
        <div className="page-title">
          <h1>{title}</h1>
        </div>
        {actions}
      </div>
      {children}
    </>
  );
}

