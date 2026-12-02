/** Status words. Every state has a label and a dot, never colour alone. */
export const status = {
  screen: {
    live: 'In onda',
    updating: 'In aggiornamento',
    offline: 'Offline',
    review: 'Da rivedere',
    paused: 'In pausa',
    unpaired: 'Da collegare',
  },
  playlist: {
    draft: 'Bozza',
    changes: 'Modifiche non pubblicate',
    live: 'In onda',
  },
  /** What the TV reports while the menu is still playing. */
  notes: {
    downloaded: 'Mostra il video salvato sulla TV: va avanti anche senza internet.',
    streaming: 'Il video arriva da internet invece di essere salvato: si ferma se cade la connessione.',
    muted: 'Va senza audio: il browser della TV ha bloccato il suono.',
  },
  /** The TV's technical reports, said plainly. The original text stays available in the screen details. */
  problems: {
    missing: (name: string) => `Manca un file salvato sulla TV (${name}). Si riscarica da solo con internet.`,
    unreachable: 'La TV non riesce a raggiungere internet. Controlla il Wi-Fi vicino alla TV.',
    videoStart: 'Un video non parte su questa TV. Il player prova da solo gli altri modi di riprodurlo.',
    stalled: 'Un video si è bloccato ed è stato saltato.',
    storage: 'Sulla TV non c’è abbastanza spazio per la nuova versione. Resta in onda quella attuale.',
    verification: 'Un file scaricato era danneggiato. La TV lo riscarica; resta in onda la versione attuale.',
    disconnected: 'La TV è stata scollegata dalla console. Va collegata di nuovo.',
    nothing: 'Non c’è ancora niente di pubblicato per questa TV.',
    other: 'La TV segnala un problema. Apri i dettagli per leggerlo.',
  },
  business: {
    allDay: 'Gli schermi restano accesi tutto il giorno',
    openAllDay: 'Aperto tutto il giorno',
    openUntil: (time: string) => `chiude alle ${time}`,
    closedUntil: (time: string) => `riapre alle ${time}`,
    closedUntilTomorrow: (time: string) => `riapre domani alle ${time}`,
    closedUntilDay: (day: string, time: string) => `riapre ${day} alle ${time}`,
    closed: 'Chiuso',
    open: 'Aperto',
    shut: 'Chiuso',
  },
  removal: {
    mediaInPlaylists: (names: string[]) => `È usato in ${names.map(n => `“${n}”`).join(', ')}. Toglilo da lì e pubblica, poi riprova.`,
    mediaOnScreens: (names: string[]) => `${names.map(n => `“${n}”`).join(', ')} ${names.length === 1 ? 'lo mostra' : 'lo mostrano'} ancora. Pubblica le modifiche alla playlist, poi riprova.`,
    playlistOnScreens: (names: string[]) => `${names.map(n => `“${n}”`).join(', ')} ${names.length === 1 ? 'usa' : 'usano'} questa playlist. Prima scegline un’altra per ${names.length === 1 ? 'quello schermo' : 'quegli schermi'}.`,
  },
  upload: {
    type: 'Formato non supportato (JPG, PNG, WebP, MP4, WebM).',
    heic: 'Le foto HEIC non si vedono sulle TV: esportala in JPG o PNG.',
    empty: 'Il file è vuoto.',
    tooBig: 'Supera i 100 MB.',
  },
  setup: {
    upload: { title: 'Carica il menu', text: 'Le tue foto o i tuoi video.' },
    playlist: { title: 'Crea una playlist', text: 'Scegli cosa va in onda e in che ordine.' },
    publish: { title: 'Pubblicala', text: 'Pubblicando la mandi agli schermi.' },
    connect: { title: 'Collega una TV', text: 'Scrivi il codice che compare sulla TV.' },
  },
  attention: {
    offline: (name: string) => `${name} è offline`,
    offlineText: 'Mostra ancora il menu salvato sulla TV. Controlla corrente e Wi-Fi.',
    waiting: (name: string) => `${name} non è mai stata collegata`,
    waitingText: 'Accendi la TV e apri il player per leggere il codice.',
    problem: (name: string) => `${name} ha un problema`,
    stuck: (name: string) => `Aggiornamento fermo su ${name}`,
    stuckText: (done: number, total: number) => `Salvati ${done} file su ${total}. Riprova a inviare la versione.`,
    publish: (name: string) => `“${name}” ha modifiche non pubblicate`,
    publishText: (screens: number) => screens
      ? `${screens === 1 ? 'Uno schermo mostra' : `${screens} schermi mostrano`} ancora la versione precedente.`
      : 'Nessuno schermo la usa ancora.',
  },
};
