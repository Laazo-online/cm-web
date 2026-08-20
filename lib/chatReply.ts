// lib/chatReply.ts
// Reply is a client-only convention layered on top of the existing plain
// text `content` field -- cm-server has no reply/thread concept and isn't
// changed for this (see cm-server's chat domain: message content is just
// a string). A reply is sent as one ordinary message whose content
// carries a small machine-readable quote header ahead of the user's own
// text, so the receiving side can render the same quoted-preview UI
// without any new socket/API field. Anything that doesn't start with the
// marker (every message sent before this feature existed, or a message
// from a build that doesn't have it) parses as plain text -- this must
// never throw or produce visible garbage for those. Ported unchanged from
// cm-app's lib/chatReply.ts.

const ZWSP = String.fromCharCode(0x200b);
const REPLY_MARKER = ZWSP + ZWSP + "QR" + ZWSP;
const REPLY_END = ZWSP + ZWSP;
const MAX_QUOTE_LINES = 3;
const MAX_QUOTE_CHARS = 160;

export interface QuotedPreview {
  senderUserId: string;
  text: string;
}

export interface ParsedMessageContent {
  quote: QuotedPreview | null;
  text: string;
}

function sanitizeForEmbedding(text: string): string {
  return text.split(ZWSP).join("");
}

export function truncateForQuote(text: string): string {
  const lines = text.split("\n");
  const clippedByLines = lines.length > MAX_QUOTE_LINES;
  let truncated = lines.slice(0, MAX_QUOTE_LINES).join("\n");
  const clippedByChars = truncated.length > MAX_QUOTE_CHARS;
  if (clippedByChars) {
    truncated = truncated.slice(0, MAX_QUOTE_CHARS);
  }
  return clippedByLines || clippedByChars
    ? `${truncated.trimEnd()}…`
    : truncated;
}

export function parseMessageContent(raw: string): ParsedMessageContent {
  if (!raw.startsWith(REPLY_MARKER)) return { quote: null, text: raw };

  const endIdx = raw.indexOf(REPLY_END, REPLY_MARKER.length);
  if (endIdx === -1) return { quote: null, text: raw };

  const jsonPart = raw.slice(REPLY_MARKER.length, endIdx);
  try {
    const parsed = JSON.parse(jsonPart) as Partial<QuotedPreview>;
    if (
      typeof parsed.senderUserId !== "string" ||
      typeof parsed.text !== "string"
    ) {
      return { quote: null, text: raw };
    }
    return {
      quote: { senderUserId: parsed.senderUserId, text: parsed.text },
      text: raw.slice(endIdx + REPLY_END.length),
    };
  } catch {
    return { quote: null, text: raw };
  }
}

export function buildReplyContent(
  quotedSenderUserId: string,
  quotedRawContent: string,
  ownText: string,
): string {
  const { text: quotedPlainText } = parseMessageContent(quotedRawContent);
  const quote: QuotedPreview = {
    senderUserId: quotedSenderUserId,
    text: sanitizeForEmbedding(truncateForQuote(quotedPlainText)),
  };
  return `${REPLY_MARKER}${JSON.stringify(quote)}${REPLY_END}${ownText}`;
}
