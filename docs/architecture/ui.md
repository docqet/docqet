# The UI

_How the UI reads only the server's API. Part of [how `docqet` is
built](README.md)._

**The UI reads only the server's API.** It never reads a state file, and works
out no figure: the server combines a product's projects and derives maturity,
readiness, risk and exposure, and the UI shows them. State files are the
CLI's, which writes and sends them, and the server's, which takes them.

- **It loads the product showing at once.** `ui/src/services/docqet/` has a
  module for each resource under `/api/v1/products/{product}`, with `client.ts`
  paging through each list and adding `?project=` and `?initiative=` for
  what's showing. `ui/src/model.ts` reads them all and turns them into the
  docs the pages hold, with each doc's figures on it. Pages and components
  never call the API themselves.
- **What a scope is chosen from is the whole product's**, which a page seen
  through no scope has already read. One opened through a scope reads the
  product's areas, features, personas and initiatives beside it.
- **What no doc's figures cover, it asks for.** Readiness for the capabilities
  in a feature that a persona uses, or that solve a problem, is
  `/status?for=`, with several references for the capabilities they share.
  The gaps a scope puts at stake are `/gaps?for=`. Search is `/search`.
- **Every read can be slow or fail.** `useRead` in `model.ts` cancels a read
  once what it's for changes, so an old answer never replaces a newer one, and
  says whether it's loading or failed, with a retry. A part waiting on one
  shows a skeleton after a moment, keeps what it showed while the next
  arrives, or says what couldn't load. Each page renders inside an error
  boundary, so one that crashes leaves the shell working.
- **Lookups and presentation stay in the UI.** Finding a doc by ID, the cards
  on the map, filtering, ordering and counting what the server sent by what
  it says, and showing only some of a figure's gaps, such as a persona's own,
  are how the UI shows things, not figures. So is coloring a server's number
  by its band or verdict, with the same cutoffs the Guide page shows.
- **Code is read from the repository, never from the server.** A state
  holds a place's file and lines, never its code. `ui/src/code.ts` reads the
  file when a place's code is shown, straight from the repository's host, in
  the browser, through the project's `raw` template,
  with `ui/src/services/repository.ts`. A file at a commit never changes, so
  it's kept in the browser's cache by URL. A host that won't let the browser
  read it, as for a private repository, leaves the place with its link to
  the host, from the `view` template. A 404 from the host means there's nothing at the path, so it's shown as not found, as
  the not-found page is, with why that may be, not as an error to retry.
  `components/code/` shows it, highlighted with lowlight, in the language
  its file's name says.
- **The view is the path, at the server's root.** `ui/src/routes.ts` reads
  the path, such as `/capabilities/deposits`, and builds every link.
  `UIHandler` answers any path that isn't one of the
  UI's files, or under `/api` or `/assets`, with its page. The UI's files and
  the API are at absolute paths, so it's served at the root of its server,
  not under a path.
- **Browsers keep its assets for good**, since each one's name has a hash of
  what's in it, and ask for the page itself every time, so a new build shows at
  once. Only the browser keeps them, not a proxy, as the UI can be behind sign-in.
- **The UI's dev server passes `/api` on** to a running server: `make run`'s,
  or `DOCQET_API`'s. `make examples` loads the examples into it. They're
  folders in this repository rather than repositories of their own, so each
  one's state is sent as it is, at this repository's HEAD.
- **It's styled from the MUI theme alone.** `ui/src/theme.ts` holds every
  color, for light and dark, along with the shadows, breakpoints and MUI
  components' defaults, such as menus and tables. Components style
  themselves with `sx` in the theme's terms, and there are no stylesheets.
  A class name is only a hook another component's `sx` or code reaches
  through, such as `grip`, which the map's canvas uses to tell a drag from
  a click, and each says so where it's set.
