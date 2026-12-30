export const INSTAGRAM_CAPTION_LIMIT = 2200;
export const YOUTUBE_TITLE_LIMIT = 100;
export const MAX_DUPLICATE_CHIPS = 25;

// Matches #tag not preceded by a letter, number, _, / or another # (skips URL fragments and ##).
const HASHTAG_PATTERN = /(^|[^\p{L}\p{N}_/#])#([\p{L}\p{N}_]+)/gu;

export function extractHashtags(text) {
  const value = text == null ? '' : String(text);
  const tags = [];
  HASHTAG_PATTERN.lastIndex = 0;

  let match = HASHTAG_PATTERN.exec(value);
  while (match !== null) {
    tags.push(`#${match[2]}`);
    match = HASHTAG_PATTERN.exec(value);
  }

  return tags;
}

export function analyzeHashtags(hashtags) {
  const byKey = new Map();
  const list = Array.isArray(hashtags) ? hashtags : [];

  for (const item of list) {
    const tag = String(item || '');
    if (!tag) continue;
    const key = tag.toLowerCase();
    const entry = byKey.get(key);
    if (entry) {
      entry.count += 1;
    } else {
      byKey.set(key, { tag, count: 1 });
    }
  }

  const duplicates = [];
  for (const entry of byKey.values()) {
    if (entry.count > 1) {
      duplicates.push({ tag: entry.tag, count: entry.count });
    }
  }

  const duplicateExtraCount = duplicates.reduce((sum, item) => sum + (item.count - 1), 0);

  return {
    totalCount: list.length,
    uniqueCount: byKey.size,
    duplicates,
    duplicateGroups: duplicates.length,
    duplicateExtraCount
  };
}

export function getLimitState(used, limit) {
  const safeLimit = Math.max(1, Number(limit) || 1);
  const safeUsed = Math.max(0, Number(used) || 0);
  const remaining = safeLimit - safeUsed;
  const isOver = remaining < 0;
  const overBy = isOver ? -remaining : 0;
  const percent = Math.min(100, Math.max(0, (safeUsed / safeLimit) * 100));
  const isNear = !isOver && remaining <= Math.max(5, Math.ceil(safeLimit * 0.05));

  return { limit: safeLimit, used: safeUsed, remaining, isOver, overBy, isNear, percent };
}

export function computeCaptionStats(text) {
  const value = text == null ? '' : String(text);
  const chars = value.length;
  const trimmed = value.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const lines = value === '' ? 0 : value.split(/\r\n|\r|\n/).length;
  const tags = extractHashtags(value);
  const tagInfo = analyzeHashtags(tags);

  return {
    chars,
    words,
    lines,
    hashtags: tagInfo.totalCount,
    tags,
    uniqueHashtags: tagInfo.uniqueCount,
    duplicates: tagInfo.duplicates,
    duplicateGroups: tagInfo.duplicateGroups,
    duplicateExtraCount: tagInfo.duplicateExtraCount,
    instagram: getLimitState(chars, INSTAGRAM_CAPTION_LIMIT),
    youtubeTitle: getLimitState(chars, YOUTUBE_TITLE_LIMIT)
  };
}
