# One Muslim Drive metadata companion (#2220 / #2211)

Review only, not deployed. This is the owner-scoped folder and ordering half of
the shared Private Collections architecture. The existing private collection
item is the sole authoritative file row; this companion has no file bytes,
bucket, object path, upload, public post or signed-URL mechanism.

* The authenticated RPCs derive the owner from auth.uid(), serialize changes
  on that owner's revision row, reject stale revisions and validate every
  parent/target. Three user-created root folders maximum, nested folders,
  cycle prevention, rename and deterministic before-sibling reorder.
* Folder and file orders are separate. A null before ID means append; the
  same RPC supports drag/drop or an accessible Move/up/down action. Clients
  must load the authoritative snapshot and revision after a successful write
  or conflict, not pretend an optimistic order persisted. Unplaced files
  remain in the shared library and can be placed by ID. Active file placement
  requires the real source owner and non-deleted row; deletion hides placement
  through RLS. No file deletion is performed here. Restore ordering still
  needs coordinated review (restored hidden placements may share an order
  index; tie-break by stable ID).
* Test fixture uses only a synthetic source table exposing the actual
  id/owner_id/deleted_at contract in a disposable PostgreSQL database.
  It is not proof of hosted Supabase Auth/Storage isolation or migration safety.
* No system folders/protected record deletion, favorites, category ordering,
  file rename, thumbnails, upload, type expansion, recovery, API wiring or
  user-visible UI in this slice. #2211 owns secure storage/upload/signing and
  currently supports only PNG/JPEG/MP4; documents and audio must not be enabled
  before validated expansion. Integration and sensitive review required before
  promotion. No public fallback, localStorage, demo rows, or new storage.
* Next: review shared lifecycle/locking (including deletion and restore),
  real two-account Supabase HTTP parity, owner-scoped snapshot API, persistent
  category ordering and accessible Files/Gallery component wired to authorized
  rows and validated uploads. Do not run hosted migrations without approval.

## Authenticated folder snapshot (review candidate)
The new read-only RPC uses a single MVCC statement and the signed-in user's
RLS, no service key. Root includes unplaced active items, folders are scoped
to the chosen parent, files are paged in 100-item increments. Responses
contain only ID, MIME, byte count, creation time, position, names and a
revision string; no paths, URLs, private contents or owner ID. A missing or
foreign folder is indistinguishable. The new GET /api/drive/snapshot route
verifies a nonanonymous session; RPC and companion metadata grants also deny
anonymous authenticated guests. Offset pages are not a durable cursor:
re-fetch on collection changes and do not treat a partial page as the whole
library for reordering. Future work: folder pagination at scale, collection
change revision/lifecycle coordination, UI and actual upload/delete/recover
routes. This draft is not a hosted schema or a usable gallery yet.

## Authenticated metadata mutation boundary (review candidate)
POST /api/drive/metadata accepts only same-origin JSON up to 4096 actual bytes,
verifies a nonanonymous user and calls the existing owner-derived folder/place
RPCs with exact fields and a lossless decimal revision string. Folder create,
rename, move and before-sibling reorder use kind=folder; existing shared-item
placement uses kind=place. Success acknowledges the actual RPC result; refresh
the authoritative snapshot. Invalid/stale/foreign targets receive the same
409 response. No service credential, owner override, storage upload, removal,
public fallback or UI activation. Unit tests cover the command boundary; actual
Supabase HTTP parity, schema review, shared upload and lifecycle integration,
accessible gallery, touch/device acceptance and release approval remain required.

## Metadata browser review candidate
`app/drive/DriveFolderBrowser.tsx` is an unmounted component, not an enabled user route. It reads the real authenticated snapshot, uses server acknowledgements and refreshes after mutation or conflict, has a two-column folder/file layout, nested navigation, folder creation/rename, accessible sibling ordering and move-to-child/parent for existing file references. Desktop drag of a displayed file to a displayed child folder uses only in-memory IDs from the current authorized snapshot; external drops are not accepted. The caller must bind the component to a verified owner-session key and unmount at sign-out. No actual file previews or upload, deletion, recovery, touch drag, category rails or complete pagination yet; first-page-only file reordering is disabled when the snapshot is truncated, and unplaced items cannot serve as reorder anchors. No public route or storage fallback. Device, auth-session and shared migration review remain required.

## Explicit private preview (review candidate)
The unmounted Drive browser can request one link for a selected PNG, JPEG or
MP4 from the existing #2211 GET /api/drive/media/[id] route. The route still
independently verifies the owner and active row. The UI accepts only HTTPS on
the configured Supabase origin, the private signer bucket and matching item
and extension, with the fixed 60-second server policy. No eager signing,
automatic renewal, persistent URLs, public fallback, or automatic video
playback. Close, account/folder/page change, mutation, tab hide or the
conservative 55-second client deadline clears the preview; this does not
revoke previously issued bearer URLs. The actual signer and combined
authenticated browser/device acceptance must be present before mounting;
this is not a thumbnail service, upload, document/audio or recovery flow.

## Private Gallery browsing (review candidate)
A separate read-only Gallery mode reuses the exact authorized folder snapshot,
with folder rails, page-local counts and photo/video/other filters. It retains
server ordering and uses the existing explicit single-item private preview;
no background signing, mock thumbnails, extra storage or global count claims.
Switching mode/category clears the selected preview; edits remain in Files
so filtered ordering cannot be mistaken for complete sibling ordering. This
is a folder/page projection, not a recursive library search, persisted category
order or thumbnail service. Upload, lifecycle, integrated device and migration
review remain gates before mounting.
