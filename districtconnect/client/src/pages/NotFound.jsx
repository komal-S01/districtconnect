import { Link } from 'react-router-dom';
import { Empty } from '../components/ui';

export default function NotFound() {
  return (
    <div className="panel">
      <Empty title="This page does not exist" action={<Link to="/" className="font-semibold text-pine underline">Go to the overview</Link>}>
        The link may be out of date, or the record may have been removed.
      </Empty>
    </div>
  );
}
