<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Quotation module
- Keep client-safe quotation schemas, money calculations, filters and WhatsApp formatting in `src/lib/quotation.ts`; reuse them for server validation to avoid divergent rules.
- Keep quotation business-rule tests in `src/test/quotation.test.ts`; expected values must reflect the owner's requirements.
- A provisional warm patisserie design and sample catalog are authorized; label sample catalog values visibly until the owner supplies real products.
- Use a public catalog SELECT policy and a narrowly validated quotation-creation RPC that recomputes prices from active products; quotation rows are never publicly readable.
- Keep Cloud RPC declarations in `quotation.functions.ts`, the publishable server client in `quotation.server.ts`, and catalog Query options in `catalog.query.ts`; this preserves the server boundary and loader caching.
- Category and name search live in route search parameters; selected items and unsaved customer data stay in React state, never persistent browser storage.
- Use CDN asset pointers for product photographs; `product-images.ts` supplies sample images by product ID while catalog-provided image URLs take precedence.
