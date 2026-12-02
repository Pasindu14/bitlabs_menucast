import type { Fit, LayoutType } from '@/lib/types';

/** "Bar", "Bar and Patio", "Bar, Patio and Window" */
const join = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
/** "42 s", "1 min 20 s", "3 min" */
const seconds = (s: number) => s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`;
/** "0:42", "12:05" — the preview's clock. */
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;
const items = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;
const screens = (n: number) => `${n} ${n === 1 ? 'screen' : 'screens'}`;
const filesOf = (done: number, total: number) => `${done} of ${total} files`;
const since = (minutes: number) => minutes < 1 ? 'just now'
  : minutes < 60 ? `for ${minutes} min`
  : minutes < 1440 ? `for ${Math.floor(minutes / 60)} ${Math.floor(minutes / 60) === 1 ? 'hour' : 'hours'}`
  : `for ${Math.floor(minutes / 1440)} ${Math.floor(minutes / 1440) === 1 ? 'day' : 'days'}`;

/** English copy for the playlists area. Plain words, second person, no technical terms. Same shape as it/playlists.ts. */
export const playlists = {
  join,
  seconds,
  clock,
  items,

  /** Names, a short form for sentences ("Layout: video on the left") and one line of help. */
  layouts: {
    fullscreen: { name: 'Full screen', short: 'full screen', text: 'One item at a time, edge to edge.' },
    'only-video': { name: 'Video only', short: 'video only', text: 'Videos full screen. A single video repeats without a pause.' },
    'only-image': { name: 'Images only', short: 'images only', text: 'Pictures full screen, one at a time.' },
    'video-top': { name: 'Video on top', short: 'video on top', text: 'Videos above, pictures below.' },
    'video-bottom': { name: 'Video at bottom', short: 'video at the bottom', text: 'Pictures above, videos below.' },
    'video-left': { name: 'Video on left', short: 'video on the left', text: 'Videos on the left, pictures on the right.' },
    'video-right': { name: 'Video on right', short: 'video on the right', text: 'Pictures on the left, videos on the right.' },
    'video-portrait-left': { name: 'Vertical + images', short: 'vertical video on the left', text: 'A vertical (9:16) video on the left, full pictures on the right.' },
    'video-portrait-right': { name: 'Images + vertical', short: 'vertical video on the right', text: 'Full pictures on the left, a vertical (9:16) video on the right.' },
    'dual-video': { name: 'Wide + vertical', short: 'wide and vertical video', text: 'A wide video on the left; vertical videos take turns on the right.' },
    carousel: { name: 'Carousel', short: 'picture carousel', text: 'Pictures only, as a full-screen carousel.' },
  } satisfies Record<LayoutType, { name: string; short: string; text: string }>,
  fits: {
    screen: 'Same as the screen',
    contain: 'Whole, with bars',
    cover: 'Fill, edges cropped',
    fill: 'Stretch, shapes distort',
  } satisfies Record<Fit | 'screen', string>,

  /** The layout picker, also used by the screen settings. */
  picker: {
    title: 'Layout',
    split: 'Video width',
    images: 'Pictures',
    scroll: 'Scroll',
    slide: 'One at a time',
    speed: 'Speed',
    speeds: { slow: 'Slow', medium: 'Medium', fast: 'Fast' },
    fitTitle: 'How they fill the space',
    videoFit: 'Videos',
    imageFit: 'Pictures',
    hints: {
      split: 'Videos play in order in the video area, pictures in the other. You need at least one video and one picture.',
      portrait: 'Made for vertical (9:16) videos on a landscape TV.',
      dual: 'The left side plays the main area in order; vertical videos take turns on the right, muted. A TV that can only play one video at a time shows everything full screen instead.',
      onlyVideo: 'Only videos go on air: pictures in the list are skipped.',
      onlyImages: 'Only pictures go on air: videos in the list are skipped.',
    },
  },

  /** The list page. */
  page: {
    title: 'Playlists',
    crumb: (venue: string) => venue ? `${venue} · Playlists` : 'Playlists',
    /** The toolbar count: "4 playlists", or "2 of 4" while a filter or search hides some. */
    count: (shown: number, total: number) => shown === total ? `${total} ${total === 1 ? 'playlist' : 'playlists'}` : `${shown} of ${total}`,
    facts: (total: number, live: number, changes: number) => [
      `${total} ${total === 1 ? 'playlist' : 'playlists'}`,
      live ? `${live} live` : '',
      changes ? `${changes} with changes to publish` : '',
    ].filter(Boolean).join(' · '),
    create: 'New playlist',
    search: 'Search playlists',
    filterLabel: 'Show playlists',
    filters: { all: 'All', live: 'Live', changes: 'With changes', draft: 'Drafts' },
    where: 'playlists',
    empty: {
      title: 'No playlists yet',
      text: 'A playlist says what goes on air and in what order. Make one with your photos and videos, then publish it to your screens.',
    },
    emptyPlaylist: 'Empty',
    loop: (s: number) => `one loop: ${seconds(s)}`,
    videos: (n: number) => `${n} ${n === 1 ? 'video' : 'videos'}`,
    onAir: (names: string[]) => `Live on ${join(names)}`,
    chosen: (names: string[]) => `Chosen for ${join(names)}, not published yet`,
    unused: 'No screen uses it',
    version: (v: number) => `version ${v}`,
    published: (when: string) => `Published ${when}`,
    edited: (when: string) => `Edited ${when}`,
    saved: (when: string) => `Saved ${when}`,
    publish: 'Publish',
    publishing: 'Publishing…',
    republish: 'Publish again',
    edit: 'Edit',
    remove: 'Remove',
    more: (name: string) => `More actions for ${name}`,
  },

  /** The full-page editor. */
  editor: {
    back: 'Playlists',
    backLabel: 'Back to playlists',
    name: 'Playlist name',
    namePlaceholder: 'Name it',
    newBadge: 'New',
    facts: {
      onAir: (v: number, names: string[]) => names.length ? `Live as version ${v} on ${join(names)}` : `Version ${v}, no screen uses it`,
      never: 'Never published',
      fresh: 'Not saved yet',
      saved: (time: string) => `saved at ${time}`,
      savedOn: (date: string, time: string) => `saved on ${date} at ${time}`,
      unsaved: 'unsaved changes',
    },
    revert: 'Undo changes',
    saveDraft: 'Save draft',
    saveDraftShort: 'Save',
    publishOn: (n: number) => n ? `Publish to ${screens(n)}` : 'Save and publish',
    publishShort: 'Publish',
    description: 'Description',
    descriptionHint: 'A note for you: it does not show on the TV.',
    descriptionPlaceholder: 'For example: lunch menu, Monday to Friday',
    preview: 'Preview on the TV',
    previewShape: 'TV shape in the preview',
    landscape: 'Landscape',
    portrait: 'Portrait',
    previewEmpty: 'Choose photos and videos from Media',
    play: 'Play the preview',
    pause: 'Pause the preview',
    loopUnknown: 'working out the length',
    order: 'Playing order',
    orderHintAreas: 'Each area loops on its own · drag to reorder',
    orderHint: 'Drag to reorder',
    orderEmpty: 'Choose photos and videos from Media: they appear here, in the order they go on air.',
    areas: { all: 'Sequence', video: 'Video area', images: 'Picture area', main: 'Main area', side: 'Vertical column', skipped: 'Not shown with this layout' },
    areaEmpty: 'Nothing here yet.',
    loop: (s: number) => `one loop: ${seconds(s)}`,
    scrolling: 'scrolling continuously',
    addTo: (area: string) => `Add to ${area}`,
    unit: 's',
    durationLabel: (name: string) => `Seconds on screen for ${name}`,
    inCarousel: 'in the carousel',
    video: 'video',
    skipped: 'skipped',
    move: (name: string) => `Move ${name}: use the arrow keys`,
    moved: (name: string, position: number, total: number) => `${name}: position ${position} of ${total}.`,
    removeItem: (name: string) => `Remove ${name}`,
    toSide: (name: string) => `Move ${name} to the vertical column`,
    toMain: (name: string) => `Move ${name} to the main area`,
    missing: 'Item no longer available',
    library: 'Media',
    upload: 'Upload',
    search: 'Search by name',
    typeLabel: 'Kind of media',
    types: { all: 'All', image: 'Pictures', video: 'Videos' },
    libraryEmpty: 'You have no media yet. Upload a photo or video to begin.',
    noResults: 'Nothing with this name.',
    add: (name: string) => `Add ${name}`,
    take: (name: string) => `Remove ${name} from the playlist`,
    full: 'A playlist holds up to 100 items.',
    errors: {
      name: 'Give the playlist a name.',
      duration: 'Each picture stays on screen for 3 to 3600 seconds.',
      empty: 'Add at least one item before publishing.',
    },
    problems: {
      needsBoth: 'This layout needs at least one video and one picture.',
      needsSide: 'Put at least one video in the vertical column.',
      needsMain: 'Keep at least one item in the main area.',
      needsVideo: 'This layout needs at least one video.',
      needsImage: 'This layout needs at least one picture.',
    },
    problemHint: 'You can save the draft; fix this before publishing.',
    discard: {
      title: 'Leave without saving?',
      text: 'The changes you made here have not been saved.',
      keep: 'Keep editing',
      leave: 'Leave without saving',
    },
  },

  /** The confirmation before publishing: what changes, which screens, what happens to the offline ones. */
  publish: {
    eyebrow: 'Publish',
    title: (name: string, v: number) => `“${name}” becomes version ${v}`,
    summary: (n: number) => n ? `Goes to ${screens(n)}.` : 'No screen uses it yet.',
    changes: 'What changes',
    first: 'This is the first publication: all of this goes on air.',
    none: 'Nothing new compared with what is on air: the screens get the same version again.',
    more: (n: number) => n === 1 ? 'and 1 more change' : `and ${n} more changes`,
    goesTo: (n: number) => n === 1 ? 'Goes to 1 screen' : `Goes to ${n} screens`,
    noScreens: 'No screen uses this playlist. Publish it now and choose it on a screen later.',
    ownLayout: (names: string[]) => `${join(names)} ${names.length === 1 ? 'has its' : 'have their'} own layout: only the content changes there.`,
    nowVersion: (v: number) => `now version ${v}`,
    nowFirst: 'now the first version',
    nowNothing: 'nothing on air yet',
    consequence: {
      live: 'changes when the current item ends',
      paused: 'shows it when you reopen',
      offline: 'gets it as soon as it is back online',
      unpaired: 'gets it when you connect it',
    },
    note: 'Never a black screen: each TV downloads the new version first and keeps showing the old one meanwhile.',
    confirm: (n: number) => n ? `Publish to ${screens(n)}` : 'Publish',
    publishing: 'Publishing…',
    blocked: (problem: string, screen?: string) => screen ? `${screen}: ${problem.charAt(0).toLowerCase()}${problem.slice(1)} Edit the playlist or the screen’s layout.` : `${problem} Edit the playlist, then publish.`,
  },

  /** One line per difference between the playlist and what its screens show now. */
  changes: {
    added: (name: string, area: string) => `Added ${name}${area}`,
    removed: (name: string) => `Removed ${name}`,
    duration: (name: string, now: number, before: number) => `${name} now lasts ${now} seconds (was ${before})`,
    toSide: (name: string) => `${name} moves to the vertical column`,
    toMain: (name: string) => `${name} moves to the main area`,
    reordered: 'New playing order',
    renamed: (now: string, before: string) => `New name: “${now}” (was “${before}”)`,
    layout: (label: string) => `Layout: ${label}`,
    split: (now: number, before: number) => `Video width: ${now}% (was ${before}%)`,
    carousel: (slide: boolean): string => slide ? 'Pictures: one at a time (they used to scroll)' : 'Pictures: scroll (were one at a time)',
    speed: (now: string, before: string) => `Carousel speed: ${now.toLowerCase()} (was ${before.toLowerCase()})`,
    videoFit: (fit: string) => `Videos: ${fit.toLowerCase()}`,
    imageFit: (fit: string) => `Pictures: ${fit.toLowerCase()}`,
    areas: { all: '', video: ' to the video area', images: ' to the picture area', main: ' to the main area', side: ' to the vertical column', skipped: ' (not shown with this layout)' },
    missing: 'an item',
    symbols: { add: 'Added', change: 'Changed', remove: 'Removed' },
  },

  /** The follow-up toasts after something is sent to the screens. */
  rollout: {
    titleVersion: (name: string, v: number) => `${name}, version ${v}`,
    titleArriving: (name: string) => `${name}, on its way`,
    screensArriving: (n: number) => `${screens(n)}, on their way`,
    progress: (done: number, total: number, time: string) => `${done} of ${total} · since ${time}`,
    labels: { live: 'Live', download: 'Downloading', arriving: 'On its way', waiting: 'Waiting' },
    downloading: (done: number, total: number) => `${filesOf(done, total)} · changes when the current item ends`,
    arriving: 'The TV is getting the new version.',
    showing: 'Already showing the new version.',
    offline: (minutes: number) => `Offline ${since(minutes)}: it updates as soon as it reconnects.`,
    unpaired: 'Gets it when you connect it.',
    connecting: 'Waiting for the TV to connect.',
    later: 'If it takes more than half an hour, you will find it in “To check”.',
    doneOne: (name: string, v?: number) => `${name} shows ${v ? `version ${v}` : 'the latest changes'}`,
    doneAll: (n: number, v?: number) => `${n === 2 ? 'Both screens show' : `All ${n} screens show`} ${v ? `version ${v}` : 'the latest changes'}`,
    doneSome: (done: number, total: number, v?: number) => `${done} of ${total} screens ${done === 1 ? 'shows' : 'show'} ${v ? `version ${v}` : 'the latest changes'}`,
    changedAt: (time: string) => `Changed at ${time}`,
    stillWaiting: (names: string[]) => `${join(names)} ${names.length === 1 ? 'is' : 'are'} still waiting`,
    sentTitle: 'Sent to your screens',
    sentOffline: (names: string[]) => names.length === 1
      ? `${names[0]} is offline: it gets it as soon as it is back online.`
      : `${join(names)} are offline: they get it as soon as they are back online.`,
    slowTitle: 'Taking a little longer',
    slowText: 'Each TV finishes the current item first. If it takes more than half an hour, you will find it in “To check”.',
    close: 'Close',
  },
};
