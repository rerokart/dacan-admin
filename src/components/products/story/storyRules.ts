// Product story rules shared by the story section and the Content tab (the server re-checks).

/** A product can have at most 5 story pictures (409 above that). */
export const MAX_STORY_IMAGES = 5;
/** The app and the website show the pictures only from this many. */
export const MIN_STORY_IMAGES_SHOWN = 2;
/** Story pictures are cropped to 4:3. */
export const STORY_ASPECT = 4 / 3;
export const STORY_ALT_MAX = 150;

const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

const parse = (text: string): URL | null => {
  const trimmed = text.trim();
  if (!trimmed) return null;
  try {
    // A link pasted without "https://" is read as https.
    return new URL(HAS_SCHEME.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
};

/**
 * The 11-character video id of a YouTube link, or null. Accepts youtube.com/watch?v=ID
 * (also m. and www.), youtu.be/ID, youtube.com/shorts/ID and youtube.com/embed/ID over
 * http or https; other query parameters are ignored. Same forms as the server.
 */
export const youtubeId = (text: string): string | null => {
  const url = parse(text);
  if (!url || (url.protocol !== "https:" && url.protocol !== "http:")) return null;
  const host = url.hostname.toLowerCase();
  let id: string | null = null;
  if (host === "youtu.be") {
    id = url.pathname.slice(1);
  } else if (YOUTUBE_HOSTS.has(host)) {
    if (url.pathname === "/watch") id = url.searchParams.get("v");
    else {
      const match = /^\/(?:shorts|embed)\/([^/]+)$/.exec(url.pathname);
      id = match ? match[1] : null;
    }
  }
  return id && VIDEO_ID.test(id) ? id : null;
};

/** The link as the server stores it (https://www.youtube.com/watch?v=ID), or null. */
export const cleanYoutubeUrl = (text: string): string | null => {
  const id = youtubeId(text);
  return id ? `https://www.youtube.com/watch?v=${id}` : null;
};

export const youtubeThumbnail = (id: string): string => `https://img.youtube.com/vi/${id}/hqdefault.jpg`;

/** Field error for the story video box; blank is fine (the video is optional). */
export const storyVideoProblem = (text: string): string | null =>
  !text.trim() || youtubeId(text) ? null : "Paste a YouTube link";

/** "3 of 5" */
export const storyCountText = (count: number): string => `${count} of ${MAX_STORY_IMAGES}`;

/** One picture alone blocks publishing (the server's publish check); null otherwise. */
export const storyPublishHint = (count: number): string | null =>
  count === 1 ? "Add one more picture, or delete this one, before publishing." : null;

/** The ids with the one at `from` moved to `to`. */
export const moveId = (ids: string[], from: number, to: number): string[] => {
  const next = [...ids];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};
