/** English copy for the media area. Plain English, second person, no technical words. */
const LOCALE = 'en-GB';
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const mb = (bytes: number) => (bytes / 1048576).toLocaleString(LOCALE, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const kb = (bytes: number) => Math.max(1, Math.round(bytes / 1024)).toLocaleString(LOCALE);

export const media = {
  eyebrow: 'My restaurant · Media',
  title: 'Media',
  tip: 'TVs play 1080p MP4 best, so shrink big files first.',
  /** Toolbar count: "12 files" or, filtered, "3 of 12 files". */
  count: (shown: number, total: number) => shown === total ? count(total, 'file', 'files') : `${shown} of ${count(total, 'file', 'files')}`,
  /** "55 MB used" */
  used: (amount: string) => `${amount} used`,
  upload: 'Upload photos or videos',

  drop: {
    title: 'Drag photos and videos here',
    release: 'Let go to upload them',
    formats: 'JPG, PNG, MP4 · export HEIC files to JPG first',
    choose: 'Choose from your computer',
    input: 'Choose photos or videos to upload',
  },

  queue: {
    uploading: (n: number) => `Uploading ${count(n, 'file', 'files')}`,
    finished: (done: number, total: number) => `${done} of ${total} ${total === 1 ? 'file' : 'files'} uploaded`,
    failed: (n: number) => n === 1 ? '1 file not uploaded' : `${n} files not uploaded`,
    clear: 'Clear finished',
    cancel: 'Stop uploading',
    /** "1.8 of 2.8 MB · 64%" */
    progress: (loaded: number, total: number) => {
      const percent = total ? Math.min(100, Math.round((loaded / total) * 100)) : 0;
      const amount = total >= 1048576 ? `${mb(loaded)} of ${mb(total)} MB` : `${kb(loaded)} of ${kb(total)} KB`;
      return `${amount} · ${percent}%`;
    },
    /** "waiting · 46 MB" */
    queued: (size: string) => `waiting · ${size}`,
    checking: 'Checking the file…',
    done: 'Uploaded',
    remove: (name: string) => `Remove ${name} from the list`,
    progressLabel: (name: string) => `Uploading ${name}`,
  },

  /** Toasts and errors from the upload itself. */
  result: {
    ready: (n: number) => n === 1 ? '1 file ready for a playlist.' : `${n} files ready for a playlist.`,
    someFailed: (n: number) => n === 1 ? '1 file wasn’t uploaded. You’ll find why in the list.' : `${n} files weren’t uploaded. You’ll find why in the list.`,
    failed: 'Upload failed. Try again.',
    limit: 'Upload failed: the file is too big for the server.',
    interrupted: 'The connection dropped. Try uploading it again.',
    cancelled: 'Upload stopped.',
  },

  dialog: {
    title: 'Upload photos or videos',
    text: 'Once uploaded, you’ll find them in Media, ready to add to a playlist.',
    tip: 'TVs play 1080p MP4 best. Shrink very large videos first.',
    limit: 'JPG, PNG, WebP, MP4, WebM · up to 100 MB each',
    start: (n: number) => n ? `Upload ${count(n, 'file', 'files')}` : 'Upload',
    busy: 'Uploading…',
    stop: 'Stop',
  },

  filters: {
    all: 'All',
    image: 'Photos',
    video: 'Videos',
    unused: 'Unused',
    label: 'Filter media',
  },
  search: 'Search by name',

  card: {
    image: 'Photo',
    video: 'Video',
    sample: 'Sample media',
    /** "1080p" */
    resolution: (lines: number) => `${lines}p`,
    /** "1600×900" */
    size: (width: number, height: number) => `${width}×${height}`,
    /** "In Lunch" / "In 2 playlists" */
    usedIn: (names: string[]) => names.length === 1 ? `In ${names[0]}` : `In ${names.length} playlists`,
    unused: 'Unused',
    preview: 'Preview',
    remove: 'Remove',
    actions: (name: string) => `Actions for ${name}`,
    open: (name: string) => `Preview of ${name}`,
  },

  empty: {
    title: 'No media yet',
    text: 'Upload your menu photos and videos, then add them to a playlist to send them to your TVs.',
  },
  noResults: (query: string) => query ? `Nothing is called “${query}”.` : 'No media in this filter.',
  showAll: 'Show all',
};
