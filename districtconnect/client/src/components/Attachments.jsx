import { useEffect, useState } from 'react';
import { FileText, Paperclip } from 'lucide-react';
import api from '../lib/api';

/** Uploaded files need the sign-in token, so they are fetched as blobs. */
function useBlobUrl(name) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!name) return;
    let revoked = false;
    let objectUrl;
    api
      .get(`/uploads/${name}`, { responseType: 'blob' })
      .then((r) => {
        if (revoked) return;
        objectUrl = URL.createObjectURL(r.data);
        setUrl(objectUrl);
      })
      .catch(() => setUrl(null));
    return () => {
      revoked = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [name]);
  return url;
}

function Thumb({ file }) {
  const url = useBlobUrl(file.name);
  if (file.mimeType?.startsWith('image/'))
    return (
      <a href={url || '#'} target="_blank" rel="noreferrer" className="block h-20 w-24 overflow-hidden rounded border border-line bg-canvas">
        {url && <img src={url} alt={file.originalName} className="h-full w-full object-cover" />}
      </a>
    );
  return (
    <a
      href={url || '#'}
      target="_blank"
      rel="noreferrer"
      download={file.originalName}
      className="flex h-20 w-24 flex-col items-center justify-center gap-1 rounded border border-line bg-canvas px-1 text-center text-[11px] text-muted hover:text-ink"
    >
      <FileText className="h-5 w-5" />
      <span className="line-clamp-2 break-all">{file.originalName}</span>
    </a>
  );
}

export function AttachmentList({ files = [] }) {
  if (!files.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {files.map((f) => (
        <Thumb key={f.name} file={f} />
      ))}
    </div>
  );
}

export function FilePicker({ files, onChange, accept = 'image/jpeg,image/png,image/webp,application/pdf', label = 'Attach files', multiple = true }) {
  return (
    <div>
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-line bg-canvas px-3 py-2 text-sm font-medium text-pine hover:border-pine-3">
        <Paperclip className="h-4 w-4" />
        {label}
        <input
          type="file"
          className="sr-only"
          accept={accept}
          multiple={multiple}
          onChange={(e) => onChange(Array.from(e.target.files || []).slice(0, 5))}
        />
      </label>
      <p className="mt-1 text-xs text-muted">
        {files.length
          ? files.map((f) => f.name).join(', ')
          : `${accept.includes('pdf') ? 'JPG, PNG, WEBP or PDF' : 'JPG, PNG or WEBP'} · up to 4 MB${multiple ? ' each · max 5' : ''}`}
      </p>
    </div>
  );
}
