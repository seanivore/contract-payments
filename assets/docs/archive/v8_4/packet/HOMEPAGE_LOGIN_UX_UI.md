# User Login Homepage 

## **Aesthetic Overview**
Hip-magazine cover, with high-bar typographic and animation FX design. The background is visual artwork I created years ago when producing and selling art history movement inspired single-edition prints. The prints have been animated very slightly just to create motion, then edited to be smooth but very slow so be even more subtle. Over the animation will be a heavy but transparent black layer with the copy and the login container layered and applied with styling so that the characters cutout themselves from the black shade layer. 

### TBD Variation 
Optionally, to be decided when prototyped, the cutouts might be filled with heavily magnetized clear "glass" with curved and shiny border that is reflective with accurate-to-physics refracting of the image's light through the curving of the glass effect.

### Execution
Please complete all necessary research to ensure that we are using not just the exact method for the job to get the results we are looking for, but also that we are using the most modern method that requires the least amount of technical resource heavy coding.  

## **Typographic Animation**
Homepage login, giant typography animation that takes up most of the screen like an interesting, hip magazine. Art smart. Heavy primary block text for the heading/title and then a complimentary but stylistic, thinner, secondary font for the sub-heading informative copy. Together they fill most of the screen, with the final placement of the lettering leaving space for the login form described below. 

### Animated Text
The letters should fall and tumble in; perhaps the title text one letter at a time from different directions and more chaotic, with the sub-text animated in with a smoother feeling consecutive flow. Obviously we don't need much copy on this page at all so it will be rather large, but probably only needs to take a couple second — basically it should be visually enjoyable to watch, without creating a UX where the user is annoyed when logging into the site multiple times over the span of their negotiations of the site. 

### Text Styling
Plan out layering and div containering so that the type blending can use the cutout effect through a heavy black shadow layer, completely clearing where each character is. Similar styling to applying the inverted blending text, but not as simple because of the specific layer application and settings needed to tell the text which background to cut out. I usually get it wrong, but believe that is because of trying to create the effect after building the page; I think that building it from the start might be easier and, though we should research it because I might be wrong, it might be as simple has having the text and the shadow layer inside the same container div.

## **Background Animation**
Through the cutout, and through the rest of the background shadow layer, we will have the actual background be a MP4 video set in the video HTML tag to loop with no audio and no player buttons. On each refresh or new session the background video file should be randomly selected from the options other than the one that was currently selected, if known, otherwise completely randomly chosen. 

### Randomized MP4 Selection
I would also like to provide 3 different background animation video files. We can add them to my portfolio's CDN since we don't have much need for our own CDN for this project — unless you disagree with that because of something I'm overlooking or don't understand — for which there are set-up directions you can find the in global `~/.agents/...` directory to add the three MP4 video files. 

### Video Specifics
The video files are purely aesthetic and meant as an abstract feeling rather than a literal image we need/want the user to be able to see and understand — that isn't the point. For this reason we should make sure that the video is applied so that the shortest side fills to 100% of the VW or VH, without stretching the image at all, so that it is responsive across devices. I've created 1440x1080 px @ 4:3 aspect ratio MP4 videos. The original files are here. Please create the poster .wepb first, as that will need to go to the CDN as well and then be added to the HTML along with alt text. 

### The Files
`assets/.media/bg-anim/bg-anim-1.mp4`
`assets/.media/bg-anim/bg-anim-2.mp4`
`assets/.media/bg-anim/bg-anim-3.mp4`

## **User Login Form**
Fitting with the aesthetics and styling of the typography, and coming into place immediately after that animation finishes. 

### Container Animation
The login modal container should sort of drop in to the bottom right viewport corner, falling CCW so that it seemed like it was just resting with the container's right side as the bottom, outside of the viewport — this ensure that it just needs to rotate 90º CCW to land on the container's actual bottom. Perhaps with a small bounce to confirm the landing of the animation.

### Form Styling
The ideal is that the container itself is a cutout just like the typographic text. All of the information needed to be conveyed should have either been communicated in the large animated text, or in the form field placeholder text. Then the actual form fields should be almost black, just slightly transparent, static inside the container as it moved. As soon as the animation is complete, possibly even milliseconds before, the user's cursor is already in the form fields and allowing them to type and enter white, bold, monospace system-font text. The edges of the form field feel curved and soft, and the corners have a very small radius applied to curve them a tiny bit. The container itself has sharp four corners. If the user is typing in a password, the form field's label text should just show something like 'type • • • • & hit enter' so that we don't need a login button. Those • should be much larger, like the normal dots used to hide a password as it is typed. There should also be an eye closed icon inside the password form field at the far right, and slightly transparent — this is the helpful UI that when clicked, turns to an open eye icon, then allowing the user to SEE the password as they are typing it — love this UX. 

### Form Submission 
When the user hits enter to submit the information, the container border should have a white-light stoke that flashes quick enough to FEEL like it turned on and brightened as the RETURN/ENTER keyboard button is hit and reaches it's completely pressed state, then fades quick enough to feel it is just like the key pulling away from being fully pressed is what the animation moves in sync with. 

## **Loading Indicator Overview**
The indicator shapes how the wait feels rather than reporting literal load progress. Each time the user hits ENTER/RETURN, a script builds a fresh animation from bounded random values, so no two logins look identical and the indicator reads as live. Every variation follows the same arc: steady, then slow, then a fast finish. The arc is designed around how people judge a wait, covered in Perceived-Progress Design below.

### Visual UI Styling
The loading wait period should be conveyed using a trim-segment animated white-light colored stroke that starts a point 0.0 and then draws itself around the login container until it reaches 1.0, the full length around the container.

### Script Preparation
Creating the dynamic, on-Demand, unique load animation for every login can be done by defining variables (#) for each third of the UI animation length, providing a range of allowed values for each of those third's variables, and then writing a script that randomly selects from the provided ranges to put together the animation JS code on the fly. 

1. **Create three segments**: Do this by defining allowed (A) length for each of the three segments (placement 1, 2, 3) to add up to the full 1.0 distance.
2. **Identify segment variables**: Each segment will have a different allowed (B) speed along with varying (C) acceleration and (D) deceleration. 
3. **Define variable value ranges**: Create subsets of value ranges for the segment lengths, and then for the speed and velocity that each segment is permitted to move.
4. **Write script**: Randomly selects two of the three segments, a length for each, then find the difference for the third segment, maintaining their placements. Then randomly select from each placement's range for speed, acceleration, and deceleration. Put together the resulting code-defined animation from those randomly selected values.

### Perceived-Progress Design
The value ranges must guarantee the same three-beat arc from any random draw:

  1. **Steady.** The indicator appears and moves at a moderate pace, confirming the submission registered.
  2. **Slow.** It slows noticeably through the middle, which resets the user's expectation of how long the rest will take.
  3. **Fast finish.** It completes faster than that expectation, so the wait ends on a small, unexpected payoff.

Two findings ground this. People remember an experience mostly by its most intense moment and its ending, not by its length: the peak-end rule (Kahneman, Fredrickson, Schreiber and Redelmeier, "When More Pain Is Preferred to Less: Adding a Better End," Psychological Science, 1993). And progress indicators of identical duration feel faster or slower depending on how they move (Harrison, Amento, Kuznetsov and Bell, "Rethinking the Progress Bar," UIST 2007).

The slow middle carries the design, because it sets the expectation the finish beats. Its length and speed must be tuned so it registers without tipping into annoyance: long enough to set the expectation, short enough that the fast finish arrives well before patience runs out.

The login is a client's first experience of the platform, and first impressions tend to frame what follows. Ending that first wait on a pleasant surprise is meant to carry into how the rest of the app is perceived.

### Timing Relative to Real Sign-In (Open Decision)
The indicator does not track real load progress, but it has to relate to the real sign-in time. There are two options. The choice is made by testing both in a real session, not on paper.

  - **Option A, cover the real sign-in only.** The indicator never adds wait. The script scales `T` to the sign-in round-trip, so the shaping only changes how time the user spends anyway is perceived. If sign-in returns early, the remaining segments compress into the fast finish. If it runs late, the indicator holds near the end until sign-in completes, so the ranges need margin.
  - **Option B, run the full designed duration.** `T` stays within 1640 to 5610 ms whatever the sign-in takes, so the arc always plays as designed, and some logins take longer than they need to. This is the option that most needs testing against repeat logins, since a client signs in many times over a negotiation.

The deciding test: ship whichever option, in real use, leaves the login feeling faster and more pleasant than a plain spinner, on the fifth login as well as the first.

## **Indicator Script**
Steps the script should take, defining values to select from randomly or calculate, and additional logic rules to apply when the definition fits. For the average speed of segment 1, 2, and 3, I defer to the orchestrating agent to provide a starting point and initial visual to work from. If this document or document portion is made into a future resource, then it should be updated as such when these values are identified or other specifics adjusted. 

| Variable         | Value | Calculated      |
| ---------------- | ----- | --------------- |
| Segment 1 length | = X   | =0.24 to 0.34   |
| Segment 2 length | = Y   | =0.38 to 0.47   |
| Segment 3 length | = Z   | =1.0–(X+Y)      |
| X speed          | = Q   | =ms range tbd** |
| Y speed          | = R   | =ms range tbd** |
| Z speed          | = S   | =ms range tbd** |
| 1.0 duration*    | = T   | =Q+R+S          |
*initially calculated duration that is used to inform logic that applies adjustments in velocity and thus changes resulting end total duration
**note ** in segment sections below, and then calculate ranges so that T = between 1640 to 5610 ms

### Segment 1
- Moderately moving speed of `X` from `0.0 to around 0.24 to 0.34` of the total 1.0 distance.
- **`Q` aka "moderate" speed range must still be identified.
- **Velocity adjustment `rule 1.1`**: If `T` is on the longer side of possible range, then add an acceleration to this segment.
- **Velocity adjustment `rule 1.2`**: If `T` is not on the longer side of possible range AND `X` is on the shorter side of possible length, then add a deceleration to this segment.
- **Velocity adjustment `rule 1.3`**: If `rule 1.1` AND `rule 1.2` do not apply, then randomize the inclusion of an acceleration to this segment.
- **Velocity adjustment `rule 1.4`**: If `rule 1.1` AND `rule 1.2` do not apply, then randomize the inclusion of an deceleration to this segment.

### Segment 2 
- Deliberately slow movement speed of `Y` through another `0.38 to 0.47` of the total 1.0 distance.
- **`R` aka "deliberately slow" speed range must still be identified.
- **Velocity adjustment `rule 2.1`**: If `T` is not on the longer side of possible range AND `Y` is on the shorter side of possible length AND if `rule 1.2` did not apply AND if `rule 1.4` did not apply, then add a deceleration to this segment.
- **Velocity adjustment `rule 2.2`**: If `Y` is on the longer side of possible range AND `R` is on the slower side of possible range, then add an acceleration to the middle of this segment.

### Segment 3
- Rapid or reassuringly, comfortingly quick, but never literally instant, final distance speed of `Z` as calculated by `=1.0–(X+Y)` which might be anywhere between `0.19 to 0.38` of the total 1.0 distance, making the full distance around the container.
- **`S` aka "Rapid or reassuringly, comfortingly quick, but never literally instant" speed range must still be identified.
- **Velocity adjustment `rule 3.1`**: If `Z` is on the longer side of the length range AND if `Y` is on the longer side of the length range, then add acceleration to this segment.
- **Velocity adjustment `rule 3.2`**: If `R` is on the slower side of the speed range then add acceleration to this segment.
- **Velocity adjustment `rule 3.3`**: If `T` is on the longer side of possible range, add an acceleration to this segment.
- **Velocity adjustment `rule 3.4`**: Never add a deceleration to this segment.

### Script Flow
1. User triggers form submission calling loading indicator, starting script to calculate animation
2. Script randomly selects `X`, `Y` length value from each of their provided possible ranges
3. Script randomly selects `Q`, `R`, `S` ms speed values from each of their provided possible ranges
4. Script calculates `Z` length value
5. Script calculates `T` speed value for duration for animation before applying velocity rules
6. Script applies 3 velocity rules to segment 1
7. Script applies 2 velocity rules to segment 2
8. Script applies 4 velocity rules to segment 3
9. Script takes final segment 1, 2, 3 specifics and writes resulting animation specifics
10. Final loading indicator animates according to calculated randomized specifics