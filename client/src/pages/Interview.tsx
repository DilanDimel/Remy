import { Mic } from "lucide-react";
import { PageHead } from "../components/common";
import { StoryDeck } from "../components/StoryDeck";
import { PitchCard } from "../components/PitchCard";
import { InterviewCoach } from "../components/InterviewCoach";
import { useOwnerView } from "../lib/store";
import { RemyAskInline } from "../components/RemyAskInline";

/** Interview prep (Dilan, Nov 19: its own place in the left bar, not a Resume tab): true stories from the resume,
 *  practiced out loud, and a 30-second pitch. The LinkedIn coach stays with the resume. */
export default function Interview() {
  // Owners (Nov 27): the step-by-step coach (Learn, Build, Practice, Mock interviews), components/InterviewCoach.tsx.
  if (useOwnerView()) return <InterviewCoach />;
  return (
    <>
      <PageHead hue="int" icon={<Mic />} title="Interview" line={<p className="hide-phone">True stories from your resume for "Tell me about a time when…", and a 30-second pitch for career fairs and coffee chats.</p>} />
      <div className="stack-lg"><RemyAskInline page="Interview" placeholder="Ask Remy about interviews…" starters={["How do I answer “tell me about yourself”?", "What should I ask the interviewer?"]} /><StoryDeck /><PitchCard /></div>
    </>
  );
}
