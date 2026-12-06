# Pages stay put when Remy's panel opens (Dec 6)

Dilan: opening Remy's side panel "breaks the format" of the page (Home at ~1920: title jumps up, cards jump left, columns squeeze).

Measured on 7 tabs at 1920: the page moved 66 px left and 55-72 px up. Two causes in the shared shell:
- `.page` is centred (max 1440) in `.main`; with the panel open there is less room, so it re-centred.
- Owner desktop hid the top bar when it had no Remy face (`.topbar:not(:has(.remy-dock))`), so the bar left with the face.

Fix (index.css, end of file, CSS only): `.main` is a size container; on 1100 px+ the page's left margin is what it would be with the panel closed (`(100cqw + --asst-w - --page-max) / 2`), so only its right edge moves. Owner desktop floats Remy's face in the top corner (zero-height bar). Page headers keep their buttons beside the title (`nowrap`). Tablets (761-1099, panel overlays) keep a fixed 64 px bar in both states. Result: 0 px move for the title and first card on every tab, owner and student, 1280/1440/1920/2560, 900/1024, 390. No native/ change (website only).
