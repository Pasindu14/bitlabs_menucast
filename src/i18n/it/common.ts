/** Words and formats shared by every page. Time zone Europe/Rome, 24 h times, "4 file su 6", "€ 13,50". */
const LOCALE = 'it-IT';

export const common = {
  locale: LOCALE,
  cancel: 'Annulla',
  close: 'Chiudi',
  back: 'Indietro',
  next: 'Avanti',
  save: 'Salva',
  saving: 'Salvataggio…',
  remove: 'Rimuovi',
  edit: 'Modifica',
  change: 'Cambia',
  retry: 'Riprova',
  loading: 'Caricamento…',
  search: 'Cerca',
  clearSearch: 'Cancella la ricerca',
  showAll: 'Mostra tutto',
  all: 'Tutti',
  more: 'Altre azioni',
  noMatch: (what: string, query: string) => query ? `Nessun risultato per “${query}” in ${what}.` : `Niente in questo filtro.`,
  /** "4 file su 6" */
  filesOf: (done: number, total: number) => `${done} file su ${total}`,
  count: (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`,
  screens: (n: number) => `${n} ${n === 1 ? 'schermo' : 'schermi'}`,
  /** "1,8 MB" with an Italian decimal comma. */
  bytes: (bytes: number) => bytes < 1048576
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1048576).toLocaleString(LOCALE, { maximumFractionDigits: 1, minimumFractionDigits: 1 })} MB`,
  /** "€ 12,50" */
  price: (euros: number) => `€ ${euros.toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
  /** "mercoledì 2 dicembre" */
  longDate: (at: Date | string, timeZone = 'Europe/Rome') => new Date(at).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', timeZone }),
  /** "2 dic" */
  shortDate: (at: Date | string, timeZone = 'Europe/Rome') => new Date(at).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', timeZone }).replace('.', ''),
  /** "12:04" */
  time: (at: Date | string, timeZone = 'Europe/Rome') => new Date(at).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }),
  /** "da 14 minuti", "da 2 ore", "da 3 giorni" — how long something has been true. */
  since: (minutes: number) => minutes < 1 ? 'da adesso'
    : minutes < 60 ? `da ${minutes} ${minutes === 1 ? 'minuto' : 'minuti'}`
    : minutes < 1440 ? `da ${Math.floor(minutes / 60)} ${Math.floor(minutes / 60) === 1 ? 'ora' : 'ore'}`
    : `da ${Math.floor(minutes / 1440)} ${Math.floor(minutes / 1440) === 1 ? 'giorno' : 'giorni'}`,
  /** "14 min", "2 ore", "2 giorni" — short form for list columns. */
  ago: (minutes: number) => minutes < 1 ? 'adesso'
    : minutes < 60 ? `${minutes} min`
    : minutes < 1440 ? `${Math.floor(minutes / 60)} ${Math.floor(minutes / 60) === 1 ? 'ora' : 'ore'}`
    : `${Math.floor(minutes / 1440)} ${Math.floor(minutes / 1440) === 1 ? 'giorno' : 'giorni'}`,
  /** "5 minuti fa" */
  agoLong: (minutes: number) => minutes < 1 ? 'adesso'
    : minutes < 60 ? `${minutes} min fa`
    : minutes < 1440 ? `${Math.floor(minutes / 60)} ${Math.floor(minutes / 60) === 1 ? 'ora' : 'ore'} fa`
    : `${Math.floor(minutes / 1440)} ${Math.floor(minutes / 1440) === 1 ? 'giorno' : 'giorni'} fa`,
  weekdays: ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'],
  /** Monday first, as Italian calendars are. */
  weekdaysFromMonday: ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'],
  errors: {
    unreachable: 'Il server non risponde. Controlla la connessione e riprova.',
    failed: 'Non è andata a buon fine. Riprova.',
    notLoaded: 'Il locale non si è caricato.',
    noServer: 'Il server non risponde.',
  },
  offline: {
    banner: 'Sei offline. Vedi gli ultimi dati caricati; per le modifiche serve la connessione. Gli schermi continuano a funzionare.',
    refreshFailed: 'Aggiornamento non riuscito. Vedi gli ultimi dati caricati.',
  },
};
