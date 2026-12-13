# Before and after: account notes tools

The deliberately poor example is in `src/bad-design-example.ts`. Its vague
`manage` name does not match the user's request, its optional fields accept
many ambiguous inputs, and its empty description does not tell a model when
to call it. It is not registered by the production server.

The production server separates `list_notes`, `get_note`, `create_note`, and
`delete_note`. Each name and description identifies one job, each Zod schema
constrains that job's inputs, and the read and destructive actions have
different annotations: hosts can treat reads as safe and may ask before a
destructive delete. The read tools return short text alongside structured
data, and missing IDs produce an actionable error instead of a success-shaped
fallback.
