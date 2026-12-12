// Email upgrades (key `emails2`): when the bounce/complaint webhook (#837) stopped Remy's emails to this student's address,
// say so where they set up emails, instead of letting reminders go quiet without a word. Sign-in codes still go.
import { useEffect, useState } from "react";
import { MailWarning } from "lucide-react";
import { api, useStore } from "../lib/store";
import { useAccess } from "./ComingSoon";

export function EmailBlocked() {
  const { run } = useStore();
  const open = useAccess()("emails2") === "open";
  const [d, setD] = useState<{ blocked: "bounced" | "complained" | null; email: string } | null>(null);
  useEffect(() => { if (open) run(() => api<{ blocked: "bounced" | "complained" | null; email: string }>("GET", "/api/email/status")).then((r) => r && setD(r)); }, [open]);
  if (!d?.blocked) return null;
  return (
    <div className="notice notice-warn row" role="status" data-testid="notice-email-blocked" style={{ gap: 10, alignItems: "flex-start" }}>
      <MailWarning size={18} aria-hidden style={{ flex: "none" }} />
      <span className="sm">Remy stopped emailing {d.email} because {d.blocked === "complained" ? "one email was marked as spam" : "an email bounced"}, so reminders and digests aren't arriving. Sign-in codes still go. To get them again, set a different application email in Profile, or email hello@remyai.org and we'll turn them back on.</span>
    </div>
  );
}
