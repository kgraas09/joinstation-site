// Does this look like a web address? Careful with real names: will.i.am, AC/DC and Portugal. The Man all pass.
// The Sheet's script has the same check, since a spammer can skip this page. Change both together.
const ENDINGS = "com|net|org|io|co|app|ly|gg|me|xyz|info|link|site|shop|store|online|top|club|live|biz|dev|ai|tv|fm|ru|cn|uk";
const LINK = new RegExp(`https?:|://|\\bwww\\.|[a-z0-9-]\\.(?:${ENDINGS})(?![a-z0-9-]|\\.[a-z0-9])|[a-z0-9-]\\.[a-z]{2,}/\\S`, "i");

export const hasLink = (text) => LINK.test(text);

/** An email, or an Instagram name. A bare "site.com" is neither, unless it's written @site.com. */
export const isContact = (text) =>
  /^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(text) || (/^@?[\w.]{1,30}$/.test(text) && (text.startsWith("@") || !hasLink(text)));
