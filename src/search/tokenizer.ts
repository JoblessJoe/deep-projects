const CJK_RUN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu

/** Words (CJK stripped), plus per CJK run: single characters and overlapping bigrams when indexing; only bigrams
 *  (or the lone character) for a query, so 日本 matches 日本語 and 猫 matches 猫がいる without unigram noise. */
export const tokens = (s: string, query = false) => {
  const out = s.replace(CJK_RUN, ' ').toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []
  for (const run of s.match(CJK_RUN) ?? []) {
    const cs = [...run] // code points, so astral Han characters are not split
    if (!query || cs.length === 1) out.push(...cs)
    for (let i = 0; i + 2 <= cs.length; i++) out.push(cs[i] + cs[i + 1])
  }
  return out
}
