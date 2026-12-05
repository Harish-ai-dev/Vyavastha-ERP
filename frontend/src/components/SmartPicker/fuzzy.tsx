import React from 'react';
import { SmartPickerItem } from './types';

export interface MatchRange {
  start: number;
  end: number;
}

export interface ScoredItem {
  item: SmartPickerItem;
  score: number;
  titleMatches: MatchRange[];
  descMatches: MatchRange[];
}

/**
 * Find character ranges for a token in a target string.
 * Supports exact, prefix, word-start, and fuzzy sequence matches.
 */
function findMatches(text: string, token: string): { matched: boolean; ranges: MatchRange[]; scoreBonus: number } {
  if (!text || !token) return { matched: false, ranges: [], scoreBonus: 0 };

  const lowerText = text.toLowerCase();
  const lowerToken = token.toLowerCase();

  // 1. Exact match
  if (lowerText === lowerToken) {
    return {
      matched: true,
      ranges: [{ start: 0, end: text.length }],
      scoreBonus: 1000,
    };
  }

  // 2. Prefix match
  if (lowerText.startsWith(lowerToken)) {
    return {
      matched: true,
      ranges: [{ start: 0, end: token.length }],
      scoreBonus: 800,
    };
  }

  // 3. Word-start match (e.g. "sol" matches "Ultra Solar")
  const wordRegex = new RegExp(`\\b${escapeRegExp(lowerToken)}`, 'i');
  const wordMatch = wordRegex.exec(text);
  if (wordMatch && wordMatch.index !== undefined) {
    return {
      matched: true,
      ranges: [{ start: wordMatch.index, end: wordMatch.index + token.length }],
      scoreBonus: 600,
    };
  }

  // 4. Substring match
  const subIdx = lowerText.indexOf(lowerToken);
  if (subIdx !== -1) {
    return {
      matched: true,
      ranges: [{ start: subIdx, end: subIdx + token.length }],
      scoreBonus: 400,
    };
  }

  // 5. Fuzzy character sequence matching (e.g. "cctv" matches "Commercial CCTV")
  let textIdx = 0;
  let tokenIdx = 0;
  const fuzzyRanges: MatchRange[] = [];
  let totalDistance = 0;
  let lastMatchIdx = -1;

  while (textIdx < lowerText.length && tokenIdx < lowerToken.length) {
    if (lowerText[textIdx] === lowerToken[tokenIdx]) {
      if (lastMatchIdx !== -1) {
        totalDistance += textIdx - lastMatchIdx - 1;
      }
      fuzzyRanges.push({ start: textIdx, end: textIdx + 1 });
      lastMatchIdx = textIdx;
      tokenIdx++;
    }
    textIdx++;
  }

  if (tokenIdx === lowerToken.length) {
    // Merge consecutive ranges
    const merged: MatchRange[] = [];
    for (const r of fuzzyRanges) {
      if (merged.length > 0 && merged[merged.length - 1].end === r.start) {
        merged[merged.length - 1].end = r.end;
      } else {
        merged.push({ ...r });
      }
    }
    const penalty = Math.min(totalDistance * 10, 150);
    return {
      matched: true,
      ranges: merged,
      scoreBonus: Math.max(100, 250 - penalty),
    };
  }

  return { matched: false, ranges: [], scoreBonus: 0 };
}

function escapeRegExp(string: string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Multi-token fuzzy search & ranker.
 * Matches across title, description, category, keywords.
 */
export function fuzzyRankItems(items: SmartPickerItem[], query: string): ScoredItem[] {
  const cleanQuery = query.trim();
  if (!cleanQuery) {
    return items.map(item => ({
      item,
      score: 1,
      titleMatches: [],
      descMatches: [],
    }));
  }

  // Tokenize multi-word queries (e.g. "cctv sol" => ["cctv", "sol"])
  const tokens = cleanQuery.split(/\s+/).filter(Boolean);

  const scored: ScoredItem[] = [];

  for (const item of items) {
    let itemScore = 0;
    const titleMatches: MatchRange[] = [];
    const descMatches: MatchRange[] = [];
    let allTokensMatched = true;

    for (const token of tokens) {
      // Check title
      const tResult = findMatches(item.title, token);
      if (tResult.matched) {
        itemScore += tResult.scoreBonus * 1.5;
        titleMatches.push(...tResult.ranges);
        continue;
      }

      // Check description
      if (item.description) {
        const dResult = findMatches(item.description, token);
        if (dResult.matched) {
          itemScore += dResult.scoreBonus * 0.8;
          descMatches.push(...dResult.ranges);
          continue;
        }
      }

      // Check category
      if (item.category) {
        const cResult = findMatches(item.category, token);
        if (cResult.matched) {
          itemScore += cResult.scoreBonus * 0.6;
          continue;
        }
      }

      // Check keywords
      if (item.keywords && item.keywords.length > 0) {
        let kwMatched = false;
        for (const kw of item.keywords) {
          const kwResult = findMatches(kw, token);
          if (kwResult.matched) {
            itemScore += kwResult.scoreBonus * 0.7;
            kwMatched = true;
            break;
          }
        }
        if (kwMatched) continue;
      }

      // Check item ID / raw code
      const idResult = findMatches(item.id, token);
      if (idResult.matched) {
        itemScore += idResult.scoreBonus * 0.5;
        continue;
      }

      allTokensMatched = false;
      break;
    }

    if (allTokensMatched && itemScore > 0) {
      scored.push({
        item,
        score: itemScore,
        titleMatches: mergeRanges(titleMatches),
        descMatches: mergeRanges(descMatches),
      });
    }
  }

  // Sort descending by score
  return scored.sort((a, b) => b.score - a.score);
}

function mergeRanges(ranges: MatchRange[]): MatchRange[] {
  if (ranges.length <= 1) return ranges;
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const result: MatchRange[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i];
    const prev = result[result.length - 1];

    if (current.start <= prev.end) {
      prev.end = Math.max(prev.end, current.end);
    } else {
      result.push({ ...current });
    }
  }

  return result;
}

/**
 * Highlights matched character ranges in text.
 */
export function renderHighlightedText(text: string, ranges: MatchRange[]): React.ReactNode {
  if (!text || ranges.length === 0) return text;

  const elements: React.ReactNode[] = [];
  let lastIdx = 0;

  ranges.forEach((range, idx) => {
    if (range.start > lastIdx) {
      elements.push(text.slice(lastIdx, range.start));
    }
    elements.push(
      <mark
        key={`match-${idx}`}
        className="bg-[#4F8EF7]/30 text-white font-bold rounded px-0.5"
      >
        {text.slice(range.start, range.end)}
      </mark>
    );
    lastIdx = range.end;
  });

  if (lastIdx < text.length) {
    elements.push(text.slice(lastIdx));
  }

  return <>{elements}</>;
}
