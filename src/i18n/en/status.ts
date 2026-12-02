/** Status words. Every state has a label and a dot, never colour alone. */
const quoted = (names: string[]) => names.map(n => `“${n}”`).join(', ');

export const status = {
  screen: {
    live: 'Live',
    updating: 'Updating',
    offline: 'Offline',
    review: 'Needs review',
    paused: 'Paused',
    unpaired: 'Not connected',
  },
  playlist: {
    draft: 'Draft',
    changes: 'Unpublished changes',
    live: 'Live',
  },
  /** What the TV reports while the menu is still playing. */
  notes: {
    downloaded: 'Playing the video saved on the TV, so it keeps going without internet.',
    streaming: 'The video comes from the internet instead of being saved, so it stops if the connection drops.',
    muted: 'Playing without sound: the TV’s browser blocked the audio.',
  },
  /** The TV's technical reports, said plainly. The original text stays available in the screen details. */
  problems: {
    missing: (name: string) => `A file saved on the TV is missing (${name}). It downloads again by itself once there’s internet.`,
    unreachable: 'The TV can’t reach the internet. Check the Wi-Fi near the TV.',
    videoStart: 'A video won’t start on this TV. The player is trying other ways to play it by itself.',
    stalled: 'A video got stuck and was skipped.',
    storage: 'The TV doesn’t have enough space for the new version. The current one stays on screen.',
    verification: 'A downloaded file was damaged. The TV is downloading it again; the current version stays on screen.',
    disconnected: 'The TV was disconnected from the console. Connect it again.',
    nothing: 'Nothing has been published for this TV yet.',
    other: 'The TV is reporting a problem. Open the details to read it.',
  },
  business: {
    allDay: 'Screens stay on all day',
    openAllDay: 'Open all day',
    openUntil: (time: string) => `closes at ${time}`,
    closedUntil: (time: string) => `reopens at ${time}`,
    closedUntilTomorrow: (time: string) => `reopens tomorrow at ${time}`,
    closedUntilDay: (day: string, time: string) => `reopens ${day} at ${time}`,
    closed: 'Closed',
    open: 'Open',
    shut: 'Closed',
  },
  removal: {
    mediaInPlaylists: (names: string[]) => `It’s used in ${quoted(names)}. Take it out there and publish, then try again.`,
    mediaOnScreens: (names: string[]) => `${quoted(names)} ${names.length === 1 ? 'still shows' : 'still show'} it. Publish the playlist changes, then try again.`,
    playlistOnScreens: (names: string[]) => `${quoted(names)} ${names.length === 1 ? 'uses' : 'use'} this playlist. First pick another one for ${names.length === 1 ? 'that screen' : 'those screens'}.`,
  },
  upload: {
    type: 'This file type isn’t supported (JPG, PNG, WebP, MP4, WebM).',
    heic: 'HEIC photos don’t show on TVs. Export it as JPG or PNG.',
    empty: 'The file is empty.',
    tooBig: 'It’s over 100 MB.',
  },
  setup: {
    upload: { title: 'Upload your menu', text: 'Your photos or videos.' },
    playlist: { title: 'Create a playlist', text: 'Choose what plays and in what order.' },
    publish: { title: 'Publish it', text: 'Publishing sends it to your screens.' },
    connect: { title: 'Connect a TV', text: 'Type the code shown on the TV.' },
  },
  attention: {
    offline: (name: string) => `${name} is offline`,
    offlineText: 'It still shows the menu saved on the TV. Check the power and Wi-Fi.',
    waiting: (name: string) => `${name} has never been connected`,
    waitingText: 'Turn on the TV and open the player to see the code.',
    problem: (name: string) => `${name} has a problem`,
    stuck: (name: string) => `Update stuck on ${name}`,
    stuckText: (done: number, total: number) => `Saved ${done} of ${total} ${total === 1 ? 'file' : 'files'}. Try sending the version again.`,
    publish: (name: string) => `“${name}” has unpublished changes`,
    publishText: (screens: number) => screens
      ? `${screens === 1 ? 'One screen still shows' : `${screens} screens still show`} the previous version.`
      : 'No screen uses it yet.',
  },
};
