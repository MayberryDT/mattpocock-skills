# Halla customizations

`halla-customizations` carries Tyler's Local Markdown issue-board defaults for `setup-matt-pocock-skills`.

## Update contract

- Upstream remains `mattpocock/skills`.
- The scheduled workflow merges upstream `main` weekly and can also be run manually.
- Clean merges are pushed to `halla-customizations`.
- Merge conflicts fail visibly. Resolve them without dropping the board policy or the tests beneath `skills/engineering/setup-matt-pocock-skills/issue-board/`.
- The installed global `setup-matt-pocock-skills` must remain sourced from `MayberryDT/mattpocock-skills#halla-customizations`.

Verify before pushing:

```bash
node --test skills/engineering/setup-matt-pocock-skills/issue-board/*.test.mjs
git diff --check
```
