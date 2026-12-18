import { ranges, splitWeight } from "../../components/tag_editor.js";
import { isExternalGroup } from "./external.js";
import { craftOutput, normalizePrompt } from "./join.js";

export const sides = ["positive", "negative"];

function identity(text) {
  const {base, weight} = splitWeight(text);
  return {key: base.trim().replace(/\s+/g, " ").toLowerCase(), weight};
}

// Offsets refer to the unmodified string used by Copy.
function segments(text) {
  const result = [];
  for (const [a,b] of ranges(text)) {
    const raw = text.slice(a,b);
    const token = raw.trim();
    if (!token) continue;
    const start = a + raw.indexOf(token);
    result.push({...identity(token), start, end: start + token.length});
  }
  return result;
}

export function issueFor(side, text) {
  return side.issues.get(identity(normalizePrompt(text)).key);
}

export function analyze(groups, {detectDuplicates = true, detectConflicts = true} = {}) {
  const output = craftOutput(groups);
  const result = {duplicates: 0, conflicts: 0, external: false};
  const index = new Map();
  for (const side of sides) {
    const text = side === "positive" ? output.str_pos : output.str_neg;
    result[side] = {text, tokens: segments(text), issues: new Map(), fields: new Map()};
  }
  groups.forEach((group, i) => {
    if (group.enabled === false) return;
    if (isExternalGroup(group)) { result.external = true; return; }
    for (const side of sides) {
      for (const {key, weight} of segments(normalizePrompt(group[side]))) {
        if (!index.has(key)) index.set(key, {positive: [], negative: []});
        index.get(key)[side].push({id: group.id, title: group.title || "#" + (i + 1), weight});
      }
    }
  });
  for (const [key, rows] of index) {
    const conflict = detectConflicts && rows.positive.length > 0 && rows.negative.length > 0;
    if (conflict) result.conflicts++;
    for (const side of sides) {
      const hits = rows[side];
      if (!hits.length) continue;
      const duplicate = detectDuplicates && hits.length > 1;
      if (!duplicate && !conflict) continue;
      if (duplicate) result.duplicates++;
      const mixed = duplicate && hits.some(h => h.weight !== hits[0].weight);
      const kind = conflict ? "conflict" : mixed ? "weights" : "duplicate";
      const names = conflict ? sides : [side];
      const details = names.map(name => name + " · " +
        rows[name].map(h => h.title + " (" + h.weight + ")").join(", "));
      const reasons = [];
      if (conflict) reasons.push("Positive / negative conflict");
      if (duplicate) reasons.push(mixed ? "Different weights" : "Duplicate");
      const issue = {key, kind, title: [...reasons, ...details].join("\n")};
      result[side].issues.set(key, issue);
      for (const {id} of hits) {
        const fields = result[side].fields;
        if (!fields.has(id)) fields.set(id, new Set());
        fields.get(id).add(issue);
      }
    }
  }
  return result;
}
