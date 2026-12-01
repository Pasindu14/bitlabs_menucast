import { RESTAURANT_HEADER, RESTAURANT_PARAM, type Media } from './types';

// Each tab remembers its own restaurant, so switching in one tab never redirects another tab's saves.
// sessionStorage is per tab and survives a reload.
const KEY = 'menucast-restaurant';
let selected: string | undefined;

export function selectedRestaurant() {
  if (selected === undefined && typeof window !== 'undefined') selected = sessionStorage.getItem(KEY) || '';
  return selected || '';
}

/** An empty id forgets the choice; the next load then uses the last restaurant picked in this browser. */
export function selectRestaurant(id: string) {
  selected = id;
  if (id) sessionStorage.setItem(KEY, id);
  else sessionStorage.removeItem(KEY);
}

/** Pass `restaurant` explicitly when several requests must reach the same one, such as a multi-file upload. */
export function adminFetch(url: string, init: RequestInit = {}, restaurant = selectedRestaurant()) {
  const headers = new Headers(init.headers);
  if (restaurant) headers.set(RESTAURANT_HEADER, restaurant);
  return fetch(url, { ...init, headers });
}

// <img> and <video> cannot send headers, so media links carry the restaurant in the query string.
export function mediaUrl(media: Media) {
  if (media.demo) return `/${media.storagePath}`;
  const restaurant = selectedRestaurant();
  return `/api/admin/media/${media.id}${restaurant ? `?${RESTAURANT_PARAM}=${encodeURIComponent(restaurant)}` : ''}`;
}
