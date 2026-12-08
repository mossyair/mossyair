# Zippora on mosszini.xyz

- `zippora-project.json`: the Zippora project entry (EN/ES/CA) stored in the site's D1 content.
- `index.js.diff`: change deployed to the `mosszini-studio` Worker on 2026-12-08
  (version 938b4004-8454-45de-be8f-7aae219d63be). It adds the "Talk with Zippora on WhatsApp" button:
  - server render: button on /work/zippora (and /es, /ca);
  - `/api/site.js`: serves `/js/site.js` with the same button added; pages now load this instead.
    If `/js/site.js` changes and the patch anchors no longer match, the original is served unchanged.
- Rollback: redeploy the previous version 960821a4-b9da-486d-a6d1-192f61c9ea44.
- If the site is ever redeployed from its own source, apply this change there or the button disappears.
