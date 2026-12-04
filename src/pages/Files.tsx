import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  IconButton,
  Modal,
  Segmented,
  Select,
  TextInput,
  useToast,
} from '../components/ui';
import { Icon, type IconName } from '../components/Icon';
import { useStore } from '../lib/store';
import { getBlob, estimateUsage } from '../lib/db';
import { formatBytes } from '../lib/assets';
import { saveFile } from '../lib/desktop';
import { cn, formatDate } from '../lib/utils';

const folderFor = (name: string): string => {
  const extension = name.split('.').pop()?.toLowerCase() ?? '';
  if (['pdf'].includes(extension)) return 'Documents';
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(extension)) return 'Images';
  if (['md', 'txt', 'html', 'docx', 'pptx'].includes(extension)) return 'Exports';
  return 'Attachments';
};

const iconFor = (mime: string, name: string): IconName => {
  if (mime.startsWith('image/')) return 'image';
  if (mime === 'application/pdf' || name.endsWith('.pdf')) return 'book';
  return 'files';
};

export const FilesPage = () => {
  const { data, addFile, deleteFile } = useStore();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [folder, setFolder] = useState('');
  const [kind, setKind] = useState<'all' | 'attachment' | 'export'>('all');
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [usage, setUsage] = useState({ usage: 0, quota: 0 });
  const [preview, setPreview] = useState<{ name: string; url: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const uploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void estimateUsage().then(setUsage);
  }, [data.files.length]);

  const folders = useMemo(
    () => Array.from(new Set(data.files.map((file) => file.folder))).sort(),
    [data.files],
  );

  const visible = useMemo(() => {
    const search = query.trim().toLowerCase();
    return [...data.files]
      .filter((file) => (folder ? file.folder === folder : true))
      .filter((file) => (kind === 'all' ? true : file.kind === kind))
      .filter((file) =>
        search
          ? file.name.toLowerCase().includes(search) || file.tags.some((tag) => tag.includes(search))
          : true,
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data.files, folder, kind, query]);

  const handleUpload = async (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files)) {
      addFile(
        {
          name: file.name,
          mime: file.type || 'application/octet-stream',
          size: file.size,
          folder: folderFor(file.name),
          tags: [],
          kind: 'attachment',
        },
        file,
      );
    }
    toast(`${files.length} file${files.length === 1 ? '' : 's'} added to the library`, 'success');
  };

  const openFile = async (id: string, name: string, mime: string) => {
    const blob = await getBlob(id);
    if (!blob) {
      toast('The stored copy of this file is missing.', 'danger');
      return;
    }
    if (mime.startsWith('image/') || mime === 'application/pdf') {
      setPreview({ name, url: URL.createObjectURL(blob) });
      return;
    }
    const buffer = new Uint8Array(await blob.arrayBuffer());
    const result = await saveFile(name, buffer);
    toast(result.saved ? `Saved ${name}` : result.error ?? 'Could not save the file');
  };

  const totalSize = data.files.reduce((sum, file) => sum + file.size, 0);

  return (
    <div className="page files-page">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">Library</p>
          <h1 className="page-title">Files</h1>
          <p className="page-subtitle">
            Attachments and exports stay on this computer. Large files are stored once and referenced, never duplicated.
          </p>
        </div>
        <div className="page-actions">
          <Button variant="primary" icon="upload" onClick={() => uploadRef.current?.click()}>
            Add files
          </Button>
          <input
            ref={uploadRef}
            type="file"
            multiple
            hidden
            onChange={(event) => {
              void handleUpload(event.target.files);
              event.target.value = '';
            }}
          />
        </div>
      </header>

      <div className="files-toolbar">
        <TextInput
          data-search-input
          icon="search"
          value={query}
          placeholder="Search files and tags"
          aria-label="Search files"
          onChange={(event) => setQuery(event.target.value)}
        />
        <Select value={folder} onChange={(event) => setFolder(event.target.value)} aria-label="Folder">
          <option value="">All folders</option>
          {folders.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
        <Segmented
          value={kind}
          size="sm"
          ariaLabel="File kind"
          onChange={(next) => setKind(next)}
          options={[
            { value: 'all', label: 'All' },
            { value: 'attachment', label: 'Files' },
            { value: 'export', label: 'Exports' },
          ]}
        />
        <span className="grow" />
        <Segmented
          value={layout}
          size="sm"
          ariaLabel="File layout"
          onChange={(next) => setLayout(next)}
          options={[
            { value: 'grid', label: '', icon: 'grid' },
            { value: 'list', label: '', icon: 'list' },
          ]}
        />
      </div>

      <Card className="storage-card">
        <div className="row row--between wrap">
          <div>
            <span className="section-title">Local storage</span>
            <p className="small muted">
              {data.files.length} items · {formatBytes(totalSize)} of attachments
              {usage.quota ? ` · ${formatBytes(usage.usage)} used by Hafez` : ''}
            </p>
          </div>
          <Badge tone="success" icon="shield">
            Offline only
          </Badge>
        </div>
      </Card>

      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon="files"
            title={data.files.length === 0 ? 'No files yet' : 'Nothing matches this filter'}
            description={
              data.files.length === 0
                ? 'Add PDFs, images or slides. They are copied into Hafez’s local library so your notes never depend on a cloud path.'
                : 'Try another search, folder or kind.'
            }
            action={
              <Button variant="primary" icon="upload" onClick={() => uploadRef.current?.click()}>
                Add files
              </Button>
            }
          />
        </Card>
      ) : layout === 'grid' ? (
        <div className="file-grid">
          {visible.map((file) => (
            <article key={file.id} className="file-card">
              <span className="file-card__icon">
                <Icon name={iconFor(file.mime, file.name)} size={22} />
              </span>
              <div className="file-card__body">
                <strong className="truncate" title={file.name}>
                  {file.name}
                </strong>
                <span className="tiny muted">
                  {formatBytes(file.size)} · {formatDate(file.createdAt)}
                </span>
                <span className="row">
                  <Badge tone={file.kind === 'export' ? 'accent' : 'neutral'}>{file.folder}</Badge>
                </span>
              </div>
              <div className="file-card__actions">
                <IconButton icon="external" label={`Open ${file.name}`} onClick={() => void openFile(file.id, file.name, file.mime)} />
                <IconButton icon="trash" label={`Delete ${file.name}`} tone="danger" onClick={() => setDeleteTarget(file.id)} />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Card className="file-table">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Folder</th>
                <th>Size</th>
                <th>Added</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {visible.map((file) => (
                <tr key={file.id}>
                  <td>
                    <button type="button" className="link-button" onClick={() => void openFile(file.id, file.name, file.mime)}>
                      <Icon name={iconFor(file.mime, file.name)} size={14} /> {file.name}
                    </button>
                  </td>
                  <td>{file.folder}</td>
                  <td>{formatBytes(file.size)}</td>
                  <td>{formatDate(file.createdAt)}</td>
                  <td className="row">
                    <IconButton icon="trash" label={`Delete ${file.name}`} tone="danger" onClick={() => setDeleteTarget(file.id)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Card>
        <CardHeader title="How the library works" icon="info" />
        <ul className="focus-tips">
          <li>Attachments are stored in the app’s local database, one copy per file.</li>
          <li>Notes and tasks reference the file instead of copying it.</li>
          <li>Exports you create from VSnote are registered here for quick access.</li>
          <li>JSON backups include your notes and tasks; binary attachments stay in the local database.</li>
        </ul>
      </Card>

      <Modal
        open={preview !== null}
        onClose={() => {
          if (preview) URL.revokeObjectURL(preview.url);
          setPreview(null);
        }}
        title={preview?.name ?? 'Preview'}
        size="lg"
      >
        {preview ? (
          preview.name.toLowerCase().endsWith('.pdf') ? (
            <iframe className="file-preview" src={preview.url} title={preview.name} />
          ) : (
            <img className="file-preview" src={preview.url} alt={preview.name} />
          )
        ) : null}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this file?"
        message="The stored copy is removed from this device. Notes that referenced it will show a missing attachment."
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteFile(deleteTarget);
          setDeleteTarget(null);
          toast('File deleted');
        }}
      />

      <span className={cn('sr-only')}>{!visible.length ? 'No files' : `${visible.length} files`}</span>
    </div>
  );
};
