---
inclusion: fileMatch
fileMatchPattern: "src/**/*.ts"
---

# Keep code traceable to the spec

GraveWatch checks itself against `.kiro/specs/gravewatch/`. When you add or change an exported function in `src/`:

1. Name it after what the requirement says (`parseRequirements`, `renderHtml`), and add a one-line comment that echoes the criterion's wording.
2. If a name cannot echo the wording, add a tag above it: `// @req 4.3`.
3. If the function is not explained by any requirement, either add the requirement to the spec first or do not export it.
4. After finishing, run `npm run scan` and make sure no new ghost or zombie appears.
