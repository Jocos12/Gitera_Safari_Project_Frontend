import { ManagerPerm } from '@/components/permissions/ManagerPerm';

export function ReportExportButtons({
  onBack,
  onRefresh,
  onPdf,
  onExcel,
  onPrint,
  backLabel,
  refreshLabel,
  pdfLabel,
  excelLabel,
  printLabel,
  loading,
}: {
  onBack?: () => void;
  onRefresh?: () => void;
  onPdf: () => void;
  onExcel: () => void;
  onPrint: () => void;
  backLabel?: string;
  refreshLabel?: string;
  pdfLabel: string;
  excelLabel: string;
  printLabel: string;
  loading?: boolean;
}) {
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      {onBack && (
        <button className="btn btn-sm" type="button" onClick={onBack}>
          {backLabel ?? 'Back'}
        </button>
      )}
      {onRefresh && (
        <button className="btn btn-sm" type="button" onClick={onRefresh} disabled={loading}>
          {refreshLabel ?? 'Refresh'}
        </button>
      )}
      <ManagerPerm module="REPORTS" action="edit">
        <button className="btn btn-sm" type="button" onClick={onPdf} disabled={loading}>
          {pdfLabel}
        </button>
      </ManagerPerm>
      <ManagerPerm module="REPORTS" action="edit">
        <button className="btn btn-sm" type="button" onClick={onExcel} disabled={loading}>
          {excelLabel}
        </button>
      </ManagerPerm>
      <ManagerPerm module="REPORTS" action="view">
        <button className="btn btn-sm" type="button" onClick={onPrint}>
          {printLabel}
        </button>
      </ManagerPerm>
    </div>
  );
}

