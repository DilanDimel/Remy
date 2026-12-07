import type { NewsNote } from "../news";

export default { kind: "Fixed", title: "Updates show up without a hard refresh, and Remy opens faster", body: "Some browsers kept showing an older Remy after an update until you pressed Ctrl+Shift+R. A normal reload now brings the newest version, and an open tab moves to it on its own. Remy's first screen also loads about a quarter less to start." } satisfies NewsNote;
