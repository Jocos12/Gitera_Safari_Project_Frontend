export function ReportFilterBar({
  from,
  to,
  groupBy,
  setFrom,
  setTo,
  setGroupBy,
  onGenerate,
  labels,
}: {
  from: string;
  to: string;
  groupBy: string;
  setFrom: (s: string) => void;
  setTo: (s: string) => void;
  setGroupBy: (s: string) => void;
  onGenerate: () => void;
  labels: Record<string, string>;
}) {
  return (
    <div className="card reports-filter">
      <div className="form-group">
        <label>{labels.from}</label>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
      </div>
      <div className="form-group">
        <label>{labels.to}</label>
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      <div className="form-group">
        <label>{labels.groupBy}</label>
        <select value={groupBy} onChange={(e) => setGroupBy(e.target.value)}>
          <option value="day">{labels.day}</option>
          <option value="week">{labels.week}</option>
          <option value="month">{labels.month}</option>
          <option value="year">{labels.year}</option>
        </select>
      </div>
      <button className="btn btn-primary btn-sm" onClick={onGenerate} type="button">
        {labels.generate}
      </button>
    </div>
  );
}

