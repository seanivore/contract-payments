❯ Hello again -- coming back to this project now after a couple weeks break.                                                                 
                                                                                                                                             
  I started working on this out of `/Users/seanivore/Development/freelance-payments-dev/` but given the details you'll find in the notes I   
  just wrote up to continue this work of modernizing the payments platform to my go-to architecture and services, I think we should probably 
  just start work fresh from this directory.                                                                                                 
                                                                                                                                             
  CHECK THIS OUT: `assets/docs/archive/v8_0/PROJECT_UPDATE.md`                                                                               
                                                                                                                                             
  Previous session preparations which need to be finalized and also updated based on the details in that PROJECT_UPDATE.md you just read:    
                                                                                                                                             
  `/Users/seanivore/Development/freelance-payments-dev/assets/docs/v7_0/kick-off.md`                                                         
  `/Users/seanivore/Development/freelance-payments-dev/assets/docs/v7_0/v7_0_2_HANDOFF.md`                                                   
  `/Users/seanivore/Development/freelance-payments-dev/assets/docs/v7_0/v7_0_2_IMPLEMENT.md`                                                 
  `/Users/seanivore/Development/freelance-payments-dev/assets/docs/v7_0/v7_0_2_REVIEW_PROMPTS.md`                                            
                                                                                                                                             
  Their last compact message was: `the v7.0 freelance-payments refresh is mid-flight. FOUR LOCKED DECISIONS — (1) full vanilla rewrite off   
  React/Vite, (2) Supabase Postgres for runtime state (kills git-as-database), (3) publish Google OAuth app to Production to fix the 7-day   
  token expiry (skip verification), (4) keep Google Docs templates for PDFs. Active plan: assets/docs/v7_0/v7_0_2_IMPLEMENT.md (Slice 0      
  Foundation = executable depth; Slices 1–4 direction; two in-session breadth gap-review rounds folded; 13-entry landmines ledger).          
  v7_0_2_REVIEW_PROMPTS.md holds the certified fresh-instance gate prompts (in-session passes are NOT the gate). .agent/ synced; project     
  memory seeded. STILL TODO: live infra provisioning (Vercel link/env on the EXISTING git-connected project — don't repoint its Production   
  branch; Supabase project+schema+keep-alive cron; Google Production-publish; .env.reference) — outward-facing, awaiting Sean's go; the      
  doc's Slice 0 is the runbook. landmines: Stripe initCheckout (payment-only, no shipping); Vercel 12-fn cap → ?_action=; freelance-payments 
  branch is load-bearing for the live app; .env already gitignored; vercel env add … preview dev (CLI bug #16111).`                          
                                                                                                                                             
  Please read `.agents/DEV_RULES.md` and start a new memory for this project. Commit frequently and push as makes sense to as long as it     
  isn't to PROD.                                                                                                                             
                                                                                                                                             
  Spread out, explore all you need, ask any questions, then present plan for creating the first v8.0.0 version of out implement document.    
                                                                                                                                             
  Ending this session: After created at the end of the session you can provide for me a compact arg to use and then a kick off prompt to be  
  able to jump back in and start the gap reviews. We should start that first new instance by having them look for gaps themself. Then they   
  should run two sub-agents for breadth. Then when ready I will facilitate gap A reviews by running the implement and addenda build guide    
  through Claude.ai so that we get a truly separated from repo and in different interface perspective. Once we reach the 'another pass but   
  narrow' verdict we can purge the document of archeology, changelogs, notes, etc. Other information that isn't relevant for an exclusively  
  executable guide or for the out of repo agent to understand things rather than flagging them. Then do the final gap A review(s). After the 
  verdict is ready to build, the findings are folded in and the two breadth subagents are run as they are after every update of the build    
  guide documents (implement, addenda), we can drive a minor version number increase to v8.1.0. After compacting, we can run B/C/D gap       
  reviews in parallel using Peer-agents with fresh clean context. Loop that compact, run updated prompts, validate and fold in findings      
  until we get the READY TO BUILD okay from all gap reviewers. Then we condense and clean up the document of archeology, changelog,          
  rationale etc again, this time moving it to `.../v8_2/_RATIONALE.md` — make sure any human items are handled during this chat and not left 
  in the build guide documents — then bumping the build guide implement and addenda minor version number again to v8.2.0, adding a           
  recommended orchestration plan of attack (re: parallel or sequential, delegated or personally done) so that the build execution            
  orchestrator can have a starting point and a fresh directory to work. 

---

Last time you were able to loosely put together this IMPLEMENT document other assets to gap review the updating of this project: `assets/docs/v7_0/...`

In coming back I realized a few things. 

  - For "1. **Frontend → full vanilla rewrite.** No React / Vite / TS / Tailwind / build step. pdf.js + signature canvas are vanilla-native already; Stripe Custom Checkout already uses `ui_mode:'custom'`." — I only really hate on React or those kind of builds for being excessively tedious and prone to bugs. I'm okay with "Vite / TS / Tailwind / build step" if we needed those or wanted those. 

  - Also, right now, from how we set things up, we basically created an entire other repo for DEV versus LIVE.
    `/Users/seanivore/Development/freelance-payments`
    `/Users/seanivore/Development/freelance-payments-dev`

As I mentioned in the previous session, I do want this to be modernized using Vercel env and proper branches as outlined in `agents./DEV_RULES.md`

But I'm thinking we should build the fresh version in this directory I just created: `/Users/seanivore/Development/contract-payments`

Having a better understanding of how Stripe and everything works, and because we're not fighting the React build and adapting things to accommodate it rather than debug for days, I think we should also rethink the workflow of the project. For example, previously, each project created two Product Objects each with their own Price Object in Stripe. It seems like we might be better off now just setting things up so that the one product "their contracted work" that they make payments on as requested. We sort of, instead of digging and fighting Stripe bugs forever, created a system that we knew would work rather than creating a system that made the most sense for using Stripe. 

Here's how I'd like to approach this rebuild, so that it accommodates the following flow (note the admin form and front end forms should have the same UI polish): 

1. I have a new client. I go to `contract.august.style` (new subdomain, we can delete the old from the Cloudflare DNS using the Cloudflare CLI because I have the token for DNS edits in the terminal shell for agents to be able to make these changes and setups)
2. I log in to the platform with my admin details
3. I am able to easily create a new client
4. I add details which creates their login details
5. It provides me with a form to fill out with details negotiated with the client; these details will be editable until the contract is produced, meaning I could email the client a URL to log in and fill in any missing details
6. The system facilitates this back-and-forth, tracking changes, and flagging for each party any changes that there are to be reviewed
7. In the end the entire contract, section by section, can be edited if needed creating more flexibility for project type and relationship type being contracted; we should accommodate this using the same Google Docs template system (unless there is some other system that would output perfectly formatted contract PDF in the end because last build we tried to find one and none existed that wouldn't have taken eternity to get the formatting just right); the same system could be used just by expanding the {{placeholders}} that needed to be filled in, and having these details be prefab, but editable before being finalized in the contract creation
8. The back and forth can be facilitated by us setting up an email for the agent using the details in here `/Users/seanivore/Development/get-paid/hunt/tools/cloud-mail-email/...` and the note or two about how you can send and receive from Cloudflare now, found in here `/Users/seanivore/Development/get-paid/hunt/COLD_OUTREACH_ENGINE.md`
9. Once both parties have agreed on the contract being final, admin gets notified by email so that they can go in simply activate the workflow for getting the contract signed, which emails the client an invoice showing the full amount and the amount owed — this is a PDF so they can keep it for their records — they ar eprompted to go to the platform to log in and sign contract and make firs tpayment
10. They then click through, log into the platform, final review of the contract, then sign it, and after a confirmation modal tells them that the final contract has been emailed to them in PDF form wit both signatures 
11. Next screen is showing them the amount with any relevant details that were probably on the invoice, showing what they'll owe still after this payment, any discounts they got, etc.
12. They click to make the payment and then do so through Stripe
13. The confirmation screen loads after payment and triggers a simple receipt created by Stripe
14. Later, when project is complete or whenever the next payment is due, if possible because it is based on a date, it will send email to client for them to make the next payment. Or in the case of a project-based contract, I will have to log into the platform, mark the project as completed which triggers an email to the client asking that they log in and make payment
15. Email to client with the URL to make last payment has another invoice jsut like the last one except this time the details are filled in to show that things will be paid in full after they make this payment; they konw ohw much they're paying before even clicking through, they can save that PDF attachment invoice
16. They click through, log in, and are taken right away to the payment page just like before showing any details basically like a digital version of the invoice but informal.
17. They click MAKE PAYMENT and make the payment through stripe and get confirmation screen; the project officially marked completely in database

DETAILS: 
- Let's pull as much as we can from the directories from the old platform.
- We should work with Claude Design as much as possible which there are lots of details here though I don't think we'll need a design funnel: `.agents/_DESIGN/CLAUDE_DESIGN_COLLAB.md`
- Do lots of research on our systems like the changes to how we'll be using Stripe
- Note the changes to the unique ID script from the agent that just updated the tool below
- No git or Github based automations
- Deploy through Vercel
- Create Vercel env with both dev/preview and prod secrets all at the same time and all over the Vercel CLI
- Record all the secrets at `.env.reference` because we will inevitably need need to pull one of them for something and Vercel usually blocks copying them after they're added so this prevents needing to reset all the keys every time this happens
- Use a Supabase directory, Claude, application ID 893bc8a9-16af-4c77-be23-19296ec7a9e8 as authorized to use organization tbehcmaddjhffderojlj (https://supabase.com/dashboard/org/tbehcmaddjhffderojlj) on 24/03/2026, 15:40:47 so you should be able to do everything through the Supabase CLI — not the MCP it has issues
- Once of the endpoints we create will need to be given a CRON job that pings the Database once a day to keep it alive otherwise in 3 days it will "pause" which is very annoying; this is how we avoided that in other projects 


Use the two templates: 
`/Users/seanivore/Development/contract-payments/.agents/_TEMPLATES/PROJECT_NAME.md`
`/Users/seanivore/Development/contract-payments/.agents/_TEMPLATES/README.md`

To create: 
`README.md`
`Users/seanivore/Development/contract-payments/assets/docs/CONTRACT_PAYMENTS.md`

THE GOAL: Create a new `/Users/seanivore/Development/contract-payments/assets/docs/archive/v8_0/v8_0_0_IMPLEMENT.md`

Do all research and digging to make it as exclusively executable as possible before starting gap reviews. 


--Note for the rebuild agent about unique ID script--
Shared scripts have changed. Nothing needs to work with the old system.
This is a clean rebuild. The previous platform doesn't function, only one client ever used it, and their outstanding second payment is a deliberate test of the new flow — not a compatibility constraint. Do not preserve any legacy format, filename, or script. Old symlinks and dead files have already been deleted; if you find more, break them freely.
ID generation lives in ~/Development/scripts (see its README.md for the full command index).
Use mkid, never uid. uid exists only for repos with the legacy uid-abc-123 format baked into existing filenames. This project has no such obligation. If any old code shells out to uid and regexes Generated UID: ... out of the output, discard it — the command now prints a bare ID, and you shouldn't be calling it anyway.
Generate document sets with --family:
mkid --prefix job --family cus,cou,pay
job_7k2mfq4x9btz3n
cus_7k2mfq4x9btz3n
cou_7k2mfq4x9btz3n
pay_7k2mfq4x9btz3n
One stem, one prefix per document type. The shared stem is intentional — a client receives several documents per job, and the matching stem is how they tell at a glance which ones go together. Do not give related documents unrelated IDs. Pass --in <dir> and a stem is only issued when every member of the family is free.
The only hard requirement on the ID is that it must not be sequential. A 0001 counter would show clients how many customers have been through the system; that's the entire reason these IDs exist. Random satisfies it.
Do not use mkid --uuid7 here. UUIDv7 is time-ordered, so IDs sort chronologically and leak creation sequence — a softer version of the same counter problem.
Stripe object IDs are supplied deliberately so they line up across documents; that behavior is intended, keep it.
What I cleaned up
~/bin/job — deleted. Symlinked into freelance-payments, would have dangled the moment you merged the directories.
freelance-payments/assets/scripts/workflow_id.py — deleted and committed. A byte-identical broken decoy that raised ImportError on any import. Removed specifically so the rebuild agents don't mistake it for reference material when they read the old repo.
~/bin/*.backup files — removed.
Left deliberately: new_job.py in freelance-payments. Its pricing logic — dollars→cents, splitting a total across two payments, coupon toggling — is the best surviving record of how the flow actually worked, and worth reading before rebuilding it.
Untouched: freelance-payments-dev, since you had it open in another terminal. It still has its own copy of the dead workflow_id.py
  if you want it gone.