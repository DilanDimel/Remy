import type { NewsNote } from "../news";

export default { kind: "New", to: "/progress", title: "Tracker and Community are open", body: "Tracker keeps every application in one table and tells you what to do next. The filter now reads \"All applications\" and \"Waiting on you\" (rows where the next step is yours), and it hides until you have a row. Community keeps track of the people you meet." } satisfies NewsNote;
