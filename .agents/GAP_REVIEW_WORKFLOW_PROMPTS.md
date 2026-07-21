# Gap Review Workflow Prompts

## Clean-Up Grep Usage Mess
Had a lot of surgical edits to the build docs (IMPLEMENT and addenda) over time. Leaves behind stray references, mentions to previous version changes. Time to condense things, remove outdated notes, excessive context or version changelog history. Then run two breadth subagents, folding in changes. Then a straight read from end to end to be sure nothing is missing and everything flows the way it's supposed to. 

## Build Guide Final Cuts
Remove changelog/provenance and other items that are the wrong context for the final orchestrating agent. Remove slipped-scope rationale, resolved-edges, owner-decision tags, gap-review framing, excessive prose. Want those anchors. Probably don't need scope boundaries if it is made clear that all decisions are made already, but a little context doesn't hurt. 

## Gap Review /Compact Note
1. Gap reviews X-Type are complete and ready to be validated and folded it to drive VERSION-IMPLEMENT. This will require a thorough understanding of the final state of our docs and what comes up next.
2. Here is the NUMBER X-Type Gap Review findings. We need to see if their findings are valid to be folded in, driving VERSION-IMPLEMENT-DOCS to VERSION, working towards our exclusively executable end-goal. Let's see what they found. Don't forget sub-agent reviews after driving document updates.

## In-Session Peer Gate Round — /compact arg + kick-off (DEV_RULES v4.8.0 cadence)
Compact arg: The VERSION packet and its REVIEW_PROMPTS are ready; the next step is running the X/Y/Z-Type gap reviews in-session as peer agents. The session needs a thorough understanding of the current docs, the peer-agent guardrails (DEV_RULES § Running the gate with peer agents), and what comes after the round.
Kick-off prompt: Run the X/Y/Z-Type gap reviews in-session as peer agents from PATH_TO_REVIEW_PROMPTS — each block VERBATIM as the entire prompt, in parallel, a new instance per pass, each writing its own GAP_REVIEW file. Quote each verdict line verbatim when reporting. Then validate every finding against live text (flag-don't-assert), fold the real ones, run the two breadth reviews, update memory, and hand back the compact arg + next kick-off prompt.
Re-scope variant (an angle already READY whose lane a fold touched): Angle X returned READY last round and a fold landed in its lane — re-run it scoped + narrowed: name the folded changes, ask it to confirm ONLY those (the narrowing is deliberate, not a violation of the don't-shrink mandate); do not re-open the full review.