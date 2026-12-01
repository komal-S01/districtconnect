import { useState } from 'react';
import useFetch from '../../lib/useFetch';
import { fmtDateTime } from '../../lib/format';
import { Empty, ErrorNote, Loading, PageHeader, Select } from '../../components/ui';

const ENTITIES = ['', 'Project', 'AdminFile', 'Action', 'Asset', 'Feedback', 'User', 'Department'];
const NAMES = { AdminFile: 'File', '': 'All records' };

export default function Activity() {
  const [entity, setEntity] = useState('');
  const { data, loading, error, reload } = useFetch(`/activity?limit=300${entity ? `&entity=${entity}` : ''}`, []);
  return (
    <>
      <PageHeader title="Activity log" description="Every sign-in and change made in the system, newest first." />
      <div className="mb-4 max-w-xs">
        <Select value={entity} onChange={(e) => setEntity(e.target.value)} aria-label="Record type">
          {ENTITIES.map((e) => <option key={e} value={e}>{NAMES[e] || e}</option>)}
        </Select>
      </div>
      <ErrorNote message={error} onRetry={reload} />
      {loading ? <Loading /> : (
        <div className="table-wrap">
          {!data.length ? <Empty title="No activity recorded" /> : (
            <table className="table">
              <thead><tr><th>When</th><th>Who</th><th>Did</th><th>Record</th><th>Details</th><th>IP</th></tr></thead>
              <tbody>
                {data.map((a) => (
                  <tr key={a._id}>
                    <td className="whitespace-nowrap text-sm">{fmtDateTime(a.createdAt)}</td>
                    <td className="whitespace-nowrap">{a.userName}</td>
                    <td className="whitespace-nowrap">{a.action.replace(/_/g, ' ')}</td>
                    <td>{NAMES[a.entity] || a.entity}</td>
                    <td className="max-w-[360px] text-sm">{a.details}</td>
                    <td className="whitespace-nowrap text-xs text-muted">{a.ip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}
