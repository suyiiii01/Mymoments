# Reference: Muse-runtime server source

`actions.ts` + `schema.ts` are the original server code that runs inside the
Muse space (database, blob storage and the vision model are provided by that
runtime). They will not run as-is on your own host.

`../backend/server.js` is the same logic rewritten for your own website:
same actions, same response shapes, zero dependencies, plain Node.js.
`../backend/schema.sql` is the same data model as SQL, for when you move to a
hosted database.
