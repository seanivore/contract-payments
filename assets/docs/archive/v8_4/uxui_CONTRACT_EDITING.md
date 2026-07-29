# Contract Editing

Hmm let's formalize this properly. 

## Overview 

This is a document describing the intended UX behavior that is needed to be understood to both design the UI and to  plan what data flow the backend will require. 

## Flow UI 

The user is first moved through options to edit smaller values. The user then can edit entire sections of the contract on a page-sized UI, changing anything from a word to a decimal, or even one of the values shown on the previous page.

### Access + Lock Editor

The "Contract Editor" is more of a UI dashboard than a file. When edits are being made, it locks, preventing the other party from tying to make simultaneous edits. 

  1. Editor user logs into the platform
  2. Editor clicks "MAKE CHANGES"
  3. Contract editor UI locks other party out during session

### The UI Surfaces

The contract editor first moves the user through a multi-screen or tab modal that is filled with the bottom level variables, where "top level" would represent the larger {{placeholders}} and the smaller "bottom level" {{placeholders}} including outright values like names, costs, fees, numbers, etc. 

**VARIABLE MODAL UI**

  4. Contract editor starts up with a simple screened modal 
  5. Initial screen just gathers 'Contract Change Session' details 
  6. The model can be tabbed between groupings of values to edit (freelancer details, costs, timeline)

  - First screen requests that they "Name and then briefly describe your intended changes".
  - Top title-like text field is there for them to provide a 3 or 4 word, max, name for their change session
  - Below with space for about two short sentences, but with the corner grab to make the text box larger, but not too large that it outgrows the modal — this is where they describe their changes.

  Example: 
  Changing number of payments
  Adding a third payment milestone instead of just two. 

  - There are tabs down the side or across the top of the model for groups of values like "Project description" where there might just be a single, larger text box for a few sentences. 
  
  - The "Freelancer" tab would include Name, Address, Phone, and any other information from the freelancer
  
  - The "Payment" tab would include fields that auto calculate when edited, with a TOTAL COST field, a discount field that has a percent or dollar toggle, and then below payment rows that allow space for an amount or a formula like =50% (or maybe just prefab buttons for them to quick add amounts like half?), and then in the field in the same row, a MILESTONE
    - There is an + to add more of these rows, and a - to remove extra rows
    - Initially the total cost is there and two rows
    - The first rows default is set to "=50%" with the milestone value saying "Deposit paid upon contract signature"
    - The second rows default is set to "remaining" with the milestone value saying "upon deliverable submission"
    - there is a third row added but it is just there with text field labels in the fields to show UX how it works though maybe there are slight instructions 

  - Other groups would mirror the way the contract is sectioned with stipulations that have dates, etc.

Significantly, the modal values are "evergreen" items that any contracted creative project would require. Special case information can go in the next full page section. 

**FULL CONTRACT UI**

Progressing forward, any of the changed variables from the modals be updated in the next UI surface which takes up the entire page, housing text boxes that, across all of them, contain the contract IN ITS ENTIRETY. 

This is more like a dashboard where every proper legal section of the contract is separated into their own text fields. This makes appreciating each part of the contract easier so that it can be properly edited. The text fields maintain the proper text formatting used in contract writing so that it can still be visualized and length of sections understood.

  7. Contract editor can change any of those fields entirely or in part
  8. Any section that contains a variable from the previous modal can be edited again
  9. Those variables are sort of chunked, however, and not simple to accidentally delete; you have to get the cursor up against the box or highlighting that the variable is inside, then hit backspace or deleted to break that "field" at which point the variable can be edited. The prevents someone from CTRL-A select all'ing and deleting a field — the gated variable does not prevent the text field from being edited, but when they hit delete it remains in the box and then new text is added on either side of the variable.
  10. Contract editor can click a small + symbol between the text fields to add in a completely new section for the contract.
  11. Next to each text editor there is a delete icon and clicking it removes the entire text box; if there is a gated variable in it then you get a pop-up informing the contract editor that they cannot remove a text box containing a gated variable unless that gated variable is first added to a different or new text box.
  12. The sticky top menu bar has dropdowns where the contract editor can select any of the gated variables to add next to wherever their cursor is located. Once the gated variable in question is populated in another or new text box, the other text box can be deleted, but not without first approving a confirmation "Are you sure you want to remove a contract section containing a significant value?" — this popup occurs because there are instances where some gated values are in more than one location of the contract, so it helps prevent the user from completely destroying the document 

  - At the corner of every text field there is a little post-it note-like black line icon that shows when you hover or tap
  - If you hover, you then have to tap to keep the notepad open
  - When you make changes to a text box, this little post-it icon automatically lights up and if you expand it you can see details about the changes made; these are provided very simply just like in Google Docs Edits or Word Editor tools showing "removed" and "added" content.
  - There is a section below that auto-populated section that is obviously for adding text, that says "describe your changes" — this is optional, providing a place for a user who is making extensive changes to provide context of what they're doing. 

**STICKY TOP MENU BAR**

  - We mentioned the option to add gated variables to text boxes
  - The menu bar also has a "RESET" button to revert changes they made since this part of the Contract editor UI loaded
  - It also has a dropdown that lists the most important clauses, so they could be "quick added" if needed
  - Finally there is a large top right button on the bar to FINALIZE CHANGES 

## Hard Submission Gate 

### Intentional Session End Only

We were thinking before that logout or other random unintentional session end before submitting contract changes should count as finalizing changes to send to the other users, but in writing the UX/UI it is clear that is not how this should work. 

Instead the process should feel very intentional. Formal by force. 

The editing user must reach the end and hit that finalize button to finalize and submit their changes. 

### Easy Return Memory

If they make changes and leave their computer, or exit the tab, or turn off their phone, changes are not sent, but also not lost. The session would be unlocked and no notification is sent to the other party. 

When that same user logs in again later, we should offer "continue your editing session?" with the options "YES" for "DISCARD EDITS". If they select yes, then the editor UI would lock access to just them again and then the changes they had started are still present and waiting for them to finalize.

### Attempting Second Change Submission

Changes do not "queue" — instead the status is available when the user logs in. Perhaps there is a button next to the status where you can "remind" the other party triggering a reminder email to be sent about need for approval, etc. Here is an example. 

  1. If party A made changes and then tomorrow wants to make more changes, they should get prompted with "The other party has not seen and approved your changes yet. You can finish and submit these changes now, or discard them"
  2. Yes = lock access
  3. Discard = no changes to the contract 
  4. If yes, as they move through the flow they can see the updates they had made. 

## Contract Approval

At any time, either party, after paging through the contract one time, can approve the contract, indicating they have no desire to make any changes of their own. If the other user already approved, you would also see this in your profile when you log in. Regardless, either party can always make changes until both parties have simultaneously approved. 

### Reviewing Edits

After one party submits contract changes, the other user gets an email. The email has a URL that takes them to the admin so they can log in. When they do they can see a change counter. The change counter counts changed variables in the modal section, and each section changed, added, or removed, counts as a single change. 

There is a REVIEW button that opens up a modal that is similar to the contract editor UI that does also start by presenting the NAME and DESCRIPTION that the other party gave their changes. It also includes the date and time the changes were completed. 

When there are pending items for review, the contract editor is locked to the other party. 

The difference is that this modal is wider, as it intends to show a 'diff' of the changes. There are still tabs, counter numbers however are distributed across the tabs showing the number for number of changes to that variable group. When the user goes to any of those tabs they see the text field that was changes has an illuminated stroke. Above or below the field the original value is shown, and opposite that above or below, each variable has it's open ICON for approve or reject, a green check mark or a red X. There is also a orange dot that lets you propose a different value. 

At any point, at the bottom right of any tab there is the post-it note icon we're familiar with where they can click to add thoughts if they want for why they're rejecting. Or perhaps these post-it notes just popup automatically and, demand a response? That seems like it might be more sensible to create the "negotiation" vibe. 

When they go to the next section, the experience is similar except — due to space and to save time — perhaps it actually presents each section to you in the order they were changed, sort of like an online course or slide show. The post-it note is open so you can see the changes. If you click and hold down the post-it icon, you can preview the previous text in full with the new text removed. Releasing that button reverts it to the changes you're previewing. Each has the same approve or reject icons, as well as the orange button where you can make your own changes. Again in all cases you must add notes to proceed. 

Yes the adding notes should be required because if you're doing to counter something then you need to be able to speak up when you do it. Or you might offer a suggested range they might try instead. 

This continues until all changes have been reviewed in the order they were made. 

Upon completion there is a pop-up model asking if the user wants to (A) make any other of their own  contract edits or (B) APPROVE the current state — and then (C) there is room where they must again add a message to the other party about your decisions, and a send button. 

A and B must be check boxes or toggles that you can only pick one or the other so that, after hitting send, it either takes you directly to make contract edits, or takes you back to your profile where you can see you approved the contract at the time and date. 

### Receiving Edit Feedback

The other user gets the message included in the final send message. 

The message can detail each of the value changes, or maybe just direct them to the same walk through that the approving user justs had. 

Just like the approving user, or like making initial changes, it is locked, and then they can see the responses they made in turn with the notes they added. This allows them to directly adapt their changes to perhaps what was suggested in a note. 

Again, any changes are sent to the other party. Or if they approve, then the contract is approved by both parties and triggers the next phase of the application flow. 