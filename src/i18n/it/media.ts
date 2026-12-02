/** Italian copy for the media area. Plain Italian, second person (tu), no technical words. */
const LOCALE = 'it-IT';
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const mb = (bytes: number) => (bytes / 1048576).toLocaleString(LOCALE, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const kb = (bytes: number) => Math.max(1, Math.round(bytes / 1024)).toLocaleString(LOCALE);

export const media = {
  eyebrow: 'Il mio locale · Contenuti',
  title: 'Contenuti',
  tip: 'Per le TV va meglio un MP4 a 1080p, i file grandi conviene comprimerli prima.',
  /** Toolbar count: "12 file" or, filtered, "3 di 12 file". */
  count: (shown: number, total: number) => shown === total ? count(total, 'file', 'file') : `${shown} di ${count(total, 'file', 'file')}`,
  /** "55 MB usati" */
  used: (amount: string) => `${amount} usati`,
  upload: 'Carica foto o video',

  drop: {
    title: 'Trascina qui foto e video',
    release: 'Lascia andare per caricarli',
    formats: 'JPG, PNG, MP4 · i file HEIC vanno prima esportati in JPG',
    choose: 'Scegli dal computer',
    input: 'Scegli foto o video da caricare',
  },

  queue: {
    uploading: (n: number) => `${count(n, 'file', 'file')} in caricamento`,
    finished: (done: number, total: number) => `${done} file su ${total} caricati`,
    failed: (n: number) => n === 1 ? '1 file non caricato' : `${n} file non caricati`,
    clear: 'Pulisci i completati',
    cancel: 'Ferma il caricamento',
    /** "1,8 di 2,8 MB · 64%" */
    progress: (loaded: number, total: number) => {
      const percent = total ? Math.min(100, Math.round((loaded / total) * 100)) : 0;
      const amount = total >= 1048576 ? `${mb(loaded)} di ${mb(total)} MB` : `${kb(loaded)} di ${kb(total)} KB`;
      return `${amount} · ${percent}%`;
    },
    /** "in coda · 46 MB" */
    queued: (size: string) => `in coda · ${size}`,
    checking: 'Controllo del file…',
    done: 'Caricato',
    remove: (name: string) => `Togli ${name} dall’elenco`,
    progressLabel: (name: string) => `Caricamento di ${name}`,
  },

  /** Toasts and errors from the upload itself. */
  result: {
    ready: (n: number) => n === 1 ? '1 file pronto per una playlist.' : `${n} file pronti per una playlist.`,
    someFailed: (n: number) => n === 1 ? '1 file non è stato caricato. Trovi il motivo nell’elenco.' : `${n} file non sono stati caricati. Trovi il motivo nell’elenco.`,
    failed: 'Caricamento non riuscito. Riprova.',
    limit: 'Caricamento non riuscito: il file è troppo grande per il server.',
    interrupted: 'Connessione interrotta. Riprova a caricarlo.',
    cancelled: 'Caricamento fermato.',
  },

  dialog: {
    title: 'Carica foto o video',
    text: 'Dopo il caricamento li trovi in Contenuti, pronti da mettere in una playlist.',
    tip: 'Per le TV va meglio un MP4 a 1080p. I video molto grandi conviene comprimerli prima.',
    limit: 'JPG, PNG, WebP, MP4, WebM · fino a 100 MB l’uno',
    start: (n: number) => n ? `Carica ${count(n, 'file', 'file')}` : 'Carica',
    busy: 'Caricamento…',
    stop: 'Ferma',
  },

  filters: {
    all: 'Tutti',
    image: 'Immagini',
    video: 'Video',
    unused: 'Non usati',
    label: 'Filtra i contenuti',
  },
  search: 'Cerca per nome',

  card: {
    image: 'Immagine',
    video: 'Video',
    sample: 'Contenuto di esempio',
    /** "1080p" */
    resolution: (lines: number) => `${lines}p`,
    /** "1600×900" */
    size: (width: number, height: number) => `${width}×${height}`,
    /** "In Pranzo" / "In 2 playlist" */
    usedIn: (names: string[]) => names.length === 1 ? `In ${names[0]}` : `In ${names.length} playlist`,
    unused: 'Non usato',
    preview: 'Anteprima',
    remove: 'Rimuovi',
    actions: (name: string) => `Azioni per ${name}`,
    open: (name: string) => `Anteprima di ${name}`,
  },

  empty: {
    title: 'Ancora nessun contenuto',
    text: 'Carica le foto e i video del menu, poi mettili in una playlist per mandarli alle TV.',
  },
  noResults: (query: string) => query ? `Nessun contenuto si chiama “${query}”.` : 'Nessun contenuto in questo filtro.',
  showAll: 'Mostra tutti',
};
