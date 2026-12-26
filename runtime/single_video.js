/**
 * Lets one short video open without opening the feed behind it. The first video
 * reached from anywhere else may stay. Moving on from it to the next one, by
 * scrolling or with an arrow, is the feed again.
 */
const KEY = "ns_single";

function read() {
  try {
    return sessionStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}

function write(id) {
  try {
    if (id) sessionStorage.setItem(KEY, id);
    else sessionStorage.removeItem(KEY);
  } catch {}
}

/**
 * @param {() => Promise<{ ok?: boolean } | null>} takeOne asks for one of today's videos
 */
export function createSingleVideos(takeOne) {
  let asking = { id: "", answer: Promise.resolve(false) };

  return {
    /** A page opened from another site starts fresh. */
    startPage(siteHost) {
      try {
        const from = document.referrer ? new URL(document.referrer).hostname : "";
        const type = performance.getEntriesByType?.("navigation")[0]?.type;
        if (type === "navigate" && from !== siteHost) write("");
      } catch {}
    },
    leave: () => write(""),
    /** Would opening this video be moving on from another one? */
    isNext(id) {
      const open = read();
      return !!open && open !== id;
    },
    /**
     * @param {string} id
     * @param {"limit" | "any"} mode
     * @returns {Promise<"open" | "next_video" | "limit">}
     */
    async check(id, mode) {
      const open = read();
      if (open === id) return "open";
      if (open) return "next_video";
      if (mode === "limit") {
        // The page may ask again before the first answer is in. Take one, not two.
        if (asking.id !== id) asking = { id, answer: takeOne().then((res) => !!res?.ok) };
        const { answer } = asking;
        const ok = await answer;
        if (asking.answer === answer) asking = { id: "", answer: Promise.resolve(false) };
        if (!ok) return "limit";
      }
      write(id);
      return "open";
    }
  };
}
