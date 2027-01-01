# GAMVerse

GAMVerse is a self-hosted virtual office that runs in a browser. Members share a 2D or 3D campus aboard a spaceship drifting in deep space, claim private workrooms, meet in shared spaces, and talk through room or proximity-based audio. The project is an active prototype; the included production Compose profile has not been validated as a public deployment.

## Highlights

| | |
| --- | --- |
| **Walk around your office** | A shared 2D map (press `N` for 3D) where avatars walk, sit, drive, dance and jump. The server owns movement and collision. |
| **Talk like you are there** | Proximity and room-based voice, camera and screen sharing over self-hosted LiveKit. Walk up to someone to join their conversation. |
| **Build your own campus** | Generate a campus from headcount and team count, then edit rooms, roads, buildings and about 2,000 in-house voxel props. Each member can claim a private workroom. |
| **Run meetings** | Book rooms, spotlight a speaker, raise hands, react, take private notes and request consent-based local recordings. |
| **Make it yours** | Upload custom GLB avatars (auto-rigged when possible), set status and nickname, and choose letter size, language (Thai or English), day or evening colours and calm mode. Installable as a PWA. |

## Demo

![GAMVerse demo: walking the 3D campus, then the 2D view and zone map](docs/media/demo.gif)

| Create an office | 3D campus |
| --- | --- |
| ![Create office dialog](docs/media/create-office.png) | ![3D campus view](docs/media/office-3d.png) |
| **2D view** | **Zone map (`M`)** |
| ![2D play view](docs/media/office-2d.png) | ![Zone map](docs/media/zone-map.png) |

Captured from a local Compose stack with one test account, so the voice, multi-user and meeting features are not shown. Sign-in page: [docs/media/sign-in.png](docs/media/sign-in.png). To refresh the media, see [docs/media/README.md](docs/media/README.md).

## Quick tour

1. Start the stack with `docker compose up -d` and open **https://localhost:5173** (see [Run locally](#run-locally)).
2. Register, then create an office. Pick the headcount, name each team and choose Village, Town or Unfurnished space campus.
3. Walk with WASD or the arrow keys. Hold Shift to sprint. Double-click or double-tap a destination to ride there at three times the previous automatic travel speed. Approach a mount and press `E` to ride it. Press `E` again to dismount. Press `N` to switch between 2D and 3D. In 3D, Space jumps and `V` switches to first person and back. Press `M` for the zone map.
4. Walk into a meeting room or next to a teammate. Outdoor conversations use distance. Inside an enclosed room, everyone in the same conversation hears each other at full volume. Walls separate conversations, and meeting areas and private desks keep their own access rules. Voice joins automatically; the microphone and camera stay off until you turn them on.
5. Everything else is in **Menu**: **Invite colleagues**, **Furnish a room**, **Run the office** (members, desks, the map), settings and leaving. **People** and **Rooms** have their own search.

On a phone, tap the floor to walk. The arrows start hidden. Tap **Walking buttons** in the bottom-right dock to show them or **Hide walking buttons** to put them away. This browser remembers your choice. Hiding a held arrow releases it.

Open **Menu → Today** to check appointments and unread messages. On a computer, you can also press the next appointment in the bottom bar. Today stays closed until you open it.

If you’re the only member and can invite people, press **Invite colleagues** on the map or in **People**. Pick **One person** or **Many people**, then press **Make and copy link**. If copying is blocked, the address is selected so you can copy it yourself. When you reopen the panel, you can see which links are active and make a fresh link.

To find a free desk, open **Menu** and choose **Choose my desk**. Only office members and the owner can claim desks. System maintainers visiting without membership can inspect the list. Search by team or desk number. **Walk there to look** leaves it free. **Use this desk** claims it and starts the trip. If someone else takes it first, you can choose again from the refreshed list. **See my desk** appears only when someone else assigns you a desk, including while you’re away.

The map shows one question at a time and counts the others waiting. Press **Not now** to leave a free desk unclaimed. When you choose a status in **Me**, the panel closes and a confirmation appears once the office saves it.

**Free again** stays one press away, even when an appointment takes priority five minutes before it starts. Set yourself free to use **Ask to come** in People. If you leave a meeting while still in the room, **Back to the meeting** lets you rejoin without changing your status. Your mic and camera stay off until you turn them on.

On the map, press `H` or tap **Go to my desk** to walk back to your assigned desk. The desk icon is in the bottom toolbar when you are away from your desk. Use `F` to bring the view back to you without moving, `P` to find people and `R` to find rooms. These keys use the same positions on Thai and English keyboards. They pause while you type, edit the office, use a panel, look at the whole map or watch a shared screen.

After sign-in, regular users land on `/lobby` to choose an office. Maintainers go directly to `/maintainer` even without a character. Direct office, meeting and invitation links keep their destinations.

Open `/character` to choose or change a character after signing in. New accounts start there when entering from the home page. Office invitations and meeting links keep their original address during character selection.

In **Settings → Screen → Advanced**, choose map detail (Auto, Low, Medium, High or Ultra), weather (Auto, Clear, Rain or Fog) and map lighting (Cycle, Day, Sunset or Night). These are local display preferences for 2D and 3D. Existing layouts pick up animation from their saved objects, streets and water without a conversion. The automatic light cycle takes 30 minutes. Power saving limits detail to Low. Reduced motion, disabling idle animations and editing suspend the ambient effects.

The character picker includes 130 voxel characters from 11 series, including 30 from One Piece, with Thai and English names. The 17 original guilds offer seven choices each. Previously selected characters remain available to their owners. Use **Dance** for the selected hero's three-second signature move. Footwork, held equipment and timed effects follow the character's facing in 2D and 3D. Choose a companion from **My character** in the office.

Choose **Upload GLB** to add a personal character. Each account can store three self-contained GLB files up to 15 MiB each. The page selects the new model after upload. Choose **3D** to preview it and **Next** to save your choice.

Before entering an office, you can check your microphone level, play a speaker test, preview the camera and test screen sharing locally. The browser asks which screen to preview. Leaving this step stops the preview. You can skip future checks in settings.

Office toolbars follow the selected light or dark theme and keep their frosted glass appearance.

Members can open **Menu → Furnish room** when prop editing is enabled. Map editing and office management still require the appropriate role.

Open **Map tools** at the lower left to switch views, recenter or zoom. The inner arc selects a view. The outer arc holds navigation and mode-specific controls. In third person, **Turn the view with me** turns the camera with your character. After the first 3D visit, the office keeps both views ready and pauses the inactive one. The minimap at the lower right follows your character, with north up in 2D. The minimap and the full map show the same 2D streets, trees, buildings and furniture. Team numbers sit on light labels and yellow dots show other people. Coloured shapes keep the maps usable while the picture loads or if it is unavailable. In 3D and first person the map rotates with the camera. The arrow points up when the character faces the same way as the camera. Press a place on it to walk there; the button on its corner opens the full map. A strip at the top shows the current conversation. Camera-off participants appear as avatars. Select a tile to enlarge it or open the participant list. For large groups, use the arrows to page through participants. Your own tile stays in place. This device remembers your choice of compact or expanded view. Choose a desk from **Menu**. Turning headphones off sets your office status to Busy. Turning them on sets it to Free and leaves your microphone and camera off.

Offices open in 2D unless you chose 3D on this device. You can walk and furnish rooms in 2D while 3D loads. Hovering over or focusing a 3D control can download the scene code during browser idle time. The office starts WebGL only when you choose a 3D view. Nearby objects appear first as the scene fills in. A progress ring appears on the 3D button or on Map tools when collapsed. Choose 2D to cancel. **Through my eyes**, the 3D map editor and the optional 3D character preview also load 3D on demand. On a fresh page, uploaded characters use a named stand-in in 2D until you open the 3D world and return.

In 2D and third person, the zoom-out limit adapts to the office and screen size. On wide screens, pan to see the ends of a tall map.

New offices start with **Village**, **Town** or **Unfurnished space campus**. Existing offices keep their saved layouts and furniture.

### Village and Town

Choose **Village** for garden paths and a village square, or **Town** for city streets, landscaped courtyards and a skyline. In both layouts each member can claim a furnished 5 × 5 m office. Each team has a reception lounge with facing sofas and a coffee counter, plus a separate meeting room. Town Hall seats everyone. The large meeting room seats 24. Both layouts have a basketball court and a park.

Both layouts support up to 1,000 people with 1–30 people per team. The form allows up to 250 teams and reduces that limit to 245 at 1,000 people to leave space for shared rooms. Village and Town allocate one private office per member. The unfurnished campus reserves 14–16 desks per team. Creating an office leaves saved offices and their furniture unchanged.

### A village for 140 people

**Make a new office** starts in Village with 140 members in 10 teams. You can return to this preset with **Use 10 teams of 14**. You can still edit the names or change the layout before you press **Make the office**. Each team has 14 private offices, a reception lounge and a separate meeting room with 14 seats.

Look for the same team number, 01–10, on the map and in **Rooms**. On a phone, open **Menu** and choose **Rooms and places** to go straight to **Walk**. Search by name or number in **Walk somewhere**. Choose the team for its desks or the meeting room to join a meeting. **Book a room** shows how many seats the room has. Locking the meeting room leaves the desks accessible. Creating this layout leaves saved offices unchanged.

### Moving an existing office

Only the office owner can move it. From the office, open **Menu → Run the office → Members and invitations**. In **Office layout**, choose **Preview 10 teams of 14**. This works for a Campus, a restored office or an older village. Review the rooms, desk owners, bookings and objects before confirming. Nobody moves until you confirm. Everyone in the office then sees the new layout. An active trip can stop if the path has changed.

The standard move to Village keeps teams of up to 30 together. The **10 teams of 14** preset has a fixed capacity. Each team gets 14 desks. Extra desks from a larger team use free places in other houses. The preview shows affected teams and rooms. More than 140 people or desks, more than ten teams, a missing occupied desk or a booking that cannot fit will stop the preset move. Furniture that cannot be placed goes on **ของจากออฟฟิศเดิม**. Search the shelf to place an item when there is space. Older objects without a safe location stay there.

Use **Restore the layout before the last move** to review and undo the last change. Open **Layouts saved before moves** for earlier layouts. Every switch saves the layout you leave, including its latest edits and shelf. Current desk owners and active bookings take priority when restoring. The office allows 12 layout changes in a rolling 24 hours. Returning from a village to the original office and undoing a move to the ten-team village remain available at this limit.

## Features in this repository

- Account registration and sign-in with a username and password or with Google (optional, maintainer-controlled), office invitations, office-scoped owner/admin/member roles, and a separate maintainer portal.
- Platform operations for maintainers: account recovery, account role management and suspension, office-management audit history, and an aggregate system health overview. New accounts can be turned off for the whole platform.
- Undo for offices: owners and admins can bring back earlier furniture or an earlier map (kept for 30 days) in Manage office, a deleted office can be brought back for 30 days, and an owner can hand the office to a member. Both editors have Undo and Redo, ask before unsaved work is left, and keep a copy in the browser. If somebody else saved the map first, you can join both maps or keep yours as a version of its own. Accounts and offices are never deleted because nobody used them.
- The owner can switch between a saved office and a village. [Moving to a village and restoring a layout](#moving-an-existing-office) explains how previews, bookings, desk ownership and the shelf work.
- **Sports park**. New Village, Town and unfurnished campus templates include a park on the south side, or the east side on deep maps. Newly generated village moves and expansions also include the park. The park fits up to nine activities, subject to available map space and platform settings. When map editing is off or settings cannot be read during creation, the template omits the park. Existing offices and archived maps keep their saved layouts.
- **In-world sports and chess**. In a Colyseus office, choose **Edit map → Objects & activities → Activities**, place a venue on clear ground and save. Press **E** nearby to join. Maintainers can disable each game under **Platform**. Its matches end and the placed object stays in the office.
  - In kart racing, football, basketball, tennis, badminton, table tennis and mini golf, press **FPP** on the scoreboard for first person or **TPP** for the chase or court view. **V** switches between them in 3D.
  - **Kart circuit** fits a 32 × 44 m area and seats 2–6 drivers. Press **E** on the track to join. The first driver starts the three-lap race. Hold **W** to accelerate around the assisted oval, use **A / D** to change lanes and **S** to brake. Arrow keys and touch controls also work. Hold **Space** at speed and release when prompted for a short boost. The host can start a rematch after the race.
  - **Tennis singles** uses a 10 × 24 m court. Press **E** to join, then stand on your team's half. The first player takes blue and serves with **Space**. Move toward the landing ring and press **Space** to return before the second bounce, or **F** to smash a high ball. Face left or right to angle your shot. The point winner serves next. First to 7 wins.
  - **Football 3v3** uses an 18 × 28 m pitch with up to three players per side. Press **E** to join, then **E** near the ball to take possession or tackle. Move to dribble, press **F** to pass to the nearest teammate and **Space** to shoot at the opposing goal. The first team to score three goals wins. In 2D the view fits the whole pitch.
  - **Mini golf** uses a 6 × 16 m lane with one hole. Up to four players can play independently. Walk to the white ball near the tee and press **E** to join. Aim starts toward the cup. Use **J / L** or the arrow buttons to adjust it. Hold **Space** or the putt button to build power, then release in the green band for the suggested distance. If you miss, walk to your stopped ball for another stroke. **Play again** resets only your ball and stroke count.
  - **Table tennis singles** uses a 6 × 9 m playing area. Stand at opposite ends, each press **E**, then serve with **Space**. Wait for the ball to bounce on your side and press **Space** to return or **F** to smash a high ball. The point winner serves next. First to 7 wins.
  - First person starts facing the opposite end. Drag to look around. Your hands show the racket swing or basketball action, and a gold arrow points toward an offscreen shuttle or ball. Use the same sports controls in both views.
  - **Badminton singles** uses a 6 × 14 m court. Press **E** to join. The first player takes the blue end and serves once a second player joins on orange. Follow the landing ring and press **Space** to serve or return, or **F** to smash a high shuttle. You can press up to half a second early and return while backing away. The rally winner serves next. First to 7 points wins.
  - **3v3 basketball** uses a 14 × 24 m court. Allow enough room if replacing a previous 6 × 10 m shooting court. Walk to the ball, move with your avatar, press **E** to pick it up or steal and **F** to pass to the nearest teammate. Hold **Space** to aim automatically at your attacking hoop and release in the green band for a jump shot. Without the ball, press **Space** to jump and block an opposing shot within reach. A steal interrupts a charged shot. A successful block sends the ball back into play, where either team can recover it. Ordinary jumping returns when you leave basketball. Shots are worth two or three points. First team to 11 wins. You can practise alone or play with up to six people.
  - **Running** starts at the blue gate. The first runner starts the countdown. Stay behind the line until the signal, then run down the track to the opposite line.
  - **Chess** starts when the second player joins. Click a piece and a highlighted destination on the physical 3D table, or use the arrow keys and Enter. Leaving an active match resigns.
- A server-authoritative multiplayer world with movement, collision, presence, room zones, walks to a pressed place or a colleague, vehicles, seats, and beds that avatars can lie on after standing nearby.
- Releasing the last direction key sends a stop immediately. Your character comes to rest on your screen even while earlier movement updates are still in transit. The room checks the actual position and corrects it when necessary.
- Spacebar jumps in 3D view; jumps are shared with other players and do not bypass ground collision.
- In every zone, all props (trees, park, buildings, lights, bins, signals, furniture) render only while their own footprint touches a directional area around the character, independently of camera panning: 100 world units in front (the direction the character faces, not the camera), 50 to each side and 25 behind, shaped as two half-ellipses. A 15-unit exit buffer (added to the side and rear semi-axes for props already visible) prevents boundary flicker, including while turning; spatial groups only speed up rejection. Repeated scenery stays instanced and drops out-of-area instances individually. During map/prop editing, the same culling follows the editor camera so panning loads nearby props; collision is unchanged.
- In 3D, rooms outside your current zone have a closed roof and skip rendering their interior props. Occupant names appear on the covered room with a status color dot; entering a zone opens its roof and restores its props. Map and prop editing keeps every room open. In 2D, zooming to 20% or less switches to a simplified zone overview with player markers; zoom in to restore detailed interiors. Editing always shows the detailed view.
- Maintainers can turn office creation on or off in Platform Controls; when disabled, the Create office button is disabled and new office requests are rejected for all users. The lobby refreshes the switch periodically and when the tab regains focus.
- A campus map generator driven by total people and team count. During office creation, enter a required name for each team; defaults are Team 1, Team 2, and so on, and the names appear on that team's generated offices and map region. New campuses start with empty interiors. Saved offices keep their contents. Office owners and admins can edit room zones, doors, spawn point, roads, outdoor building components, finished buildings, and transporters; office members can edit room props and their interactions. Each member can claim one private workroom through a stable desk identity. Ownership survives room movement; deleting a desk retires that identity, and return-to-desk resolves the current owner and geometry on the server.
- The Edit Props and Edit Map libraries show the props used by map templates and furniture sets. The transporter menu offers 40 rides including 25 animals, five cars, five motorcycles and five aircraft. New Town and Village layouts have 7–20 pickup points spread across roads and flat public ground. Saved maps keep their existing placements. Press **E** near a ride to board and press **E** again to dismount. Aircraft and the Pegasus lift off while moving and descend when stopped. They follow the same collision rules as ground vehicles. Saved props keep their models and collision dimensions.
- In Edit Map, open Outdoor objects to search by name or browse a category. On a phone, choosing an object folds the picker away so you can tap the map to place it. Use the back arrow to return to the same results.
- New campuses are laid out as the deck of a spaceship: 6 × 6 m studios in back-to-back rows, one shared alley between teams, 6 m corridors, a hull with bow, bridge and engines, a wooded garden and an aircraft landing area. In previously furnished campuses, seats follow headcount. The Town Hall seats everyone in rows of twenty and each team meeting room (12 m deep) seats its team at two conference islands. Restrooms are 8 × 6 m with four stalls and a three-basin vanity. Studios hold nine pieces: an L-desk with its monitor, chair, single bed, fridge and counter, bookcase, plant and lamp, with a glazed entrance wall. Roadside mounts are distributed across new campuses.
- A fixed-angle oblique 2.5D play view with brighter floors and larger avatars (N toggles 2D/3D; M opens the zone map) alongside the Three.js world, with labelled rooms, shared floor colors, height-projected walls, depth-sorted model sprites, upright tree/streetlight silhouettes, and rounded prop symbols at overview zoom. Avatars retain directional idle/walking/seated/lying sprites, screen-sized names and foreground speaking/raised-hand indicators; pets use directional sprites from their voxel models. Outdoor proximity groups appear under a translucent dome with 20% opacity in 2D and 3D. Indoor areas have no dome or ring. Chairs and beds use their shared seating anchors. Double-click the ground to ride to a destination. Drivers stay in their vehicles. Doors animate open near players and close after they leave. Props are culled by distance, and walls that visually cover the local avatar fade. The view uses the same world metres, movement, collision and media membership as 3D. The 2D presentation selector offers Simplified, Immersive and Auto; Auto switches detail with stable zoom thresholds, and manual choice persists on this device. If the browser cannot start WebGL, the office opens a playable 2D map automatically and offers Retry 3D when the browser is ready. Pet silhouettes include species features such as a giraffe neck, elephant trunk and shark fin. Characters, pets, props, vehicles and blasters are GAMVerse's own voxel models built in code; no third-party art packs are used.
- The office sidebar includes People, Chat, Rooms, Activities and Menu. Activities groups recent office events (up to 100 in the last 24 hours) and personal notifications for messages and nudges. Message events open their conversation. Nearby message alerts and nudges stay in the current browser for up to 24 hours, scoped to the office and account. Nearby message content remains session-only. Rooms includes appointments, booking and places. The bottom toolbar groups media and reactions, status, desk travel and leaving the office. Per-device screen settings (letters 100, 125 or 150 %, Thai or English for the translated parts, day, evening or like the computer, calm mode), available from the settings icon at the top of the sign-in and registration screens. Use the eye icon to show or hide the password. Switching between these forms hides the password again. Owners, admins and maintainers can open **Menu → Invite colleagues** to make or close one-person and reusable member links. Removing a member ends all open share links and one-time links of the office, so the person cannot come back with one. Recipients sign in before joining; one-use and username invitations remain available in Manage office. Sign out in the lobby or office asks for confirmation; Cancel and Escape keep you signed in. Settings use native modal focus and Escape behavior; guide keyboard focus stays inside its card. The People directory includes offline members and shares person actions with map selection; offline members can receive direct messages. Zoom and Back to me are in Map tools. Chat has channel labels, remembered DM selections, message metadata, and a multiline composer (Enter sends; Shift+Enter adds a line).
- Lobby office cards and invitations show a short Office ID; its full value is available in the tooltip and can be copied, so offices with identical names can be distinguished. The lobby scrolls within the available viewport, with responsive cards and wrapping actions on narrow screens.
- The lobby checks for invitations when you return to the page and every 30 seconds while it is visible. **Accept and enter** opens the office entry page after the server confirms membership. In **Members and invitations**, display names appear above sign-in names when they differ.
- The lobby guide is collapsed on first visit and available from Help. The office guide opens on first visit.
- Nearby chat, persisted office and direct-message threads with one unsent draft for each conversation, kept in the browser, emoji reactions (Menu → Emoji and actions, or React on the bar during a talk), and a hand-raise button in the bar during a talk. Office and direct messages are kept; a badge counts what you have not read, also messages written while you were away.
- **Emoji and actions** lets you choose an action or an item to carry by group. Select the same action to restart it, **Stop action** to end it or **Put away** to clear the item you selected. An action such as Drink supplies its own cup until you stop the action. The original **Signature dance** toggle is on the Emoji tab. Everyone sees these actions and items on the built-in characters in both 2D and 3D. Short actions finish on their own. Walking ends a repeating action and keeps the chosen item. First person shows items at the palm, with large items scaled down to keep the view clear. Put a toy away to see the selected action or item again. With reduced motion, actions hold one pose until they end. Uploaded models keep their own animations.
- Member-editable prop notes, HTTPS links, and embeds for YouTube, Google Docs/Slides, Figma, Miro, and Excalidraw. Links show their destination hostname before opening.
- During a talk with cameras and screen sharing off, the desktop map shows up to four colleagues and their voice status. Open **In the talk** to see everyone or turn off **Show names on the map**. This browser remembers the choice. The phone count includes you and colleagues still in the talk. People who stopped listening or lost their connection stay listed with their status. The 2D map keeps talk partners in view when they fit and gives your figure and name priority.
- When yours is the only camera on, you see a small preview alongside the names or phone count. Another camera or a shared screen brings back the face tiles. You can enlarge one person or everyone in place of the map, including full screen.
- Owner/admin spotlight controls with a separate office-wide media session and explicit speaker publishing consent. The speaker can share microphone, camera and screen; everybody in the office hears and sees it, slides in a large view that each person can make smaller.
- Avatars turn along the shortest angle. First-person aim controls facing while standing or strafing, and switching to third person gives the map view back as you left it; seats and vehicles retain their facing rules.
- Camera follow smooths both position and aim in the orbit frame. V toggles third-person and first-person views in 3D and is ignored in explicit 2D. Use the wheel or **Map tools → Closer / Further** to zoom in either 2D or 3D. Third-person view starts behind the character and follows their facing direction. While heading lock is on, W/S walk along the character's facing and holding A/D turns in 45° steps; pressing S turns the character around once and walks in that direction. Right-drag releases heading lock; the separate camera-lock action toggles it, and Focus character recenters without changing the lock setting. Hold G to pass through props and cars when prompted; walls and locked rooms remain solid. The view keeps the selected zoom while walls, doors, and collision props blocking the avatar fade temporarily. Crossing doorways or media zones preserves zoom, elevation and view mode; reduced motion and world/view changes snap. In first person the left and right arrows and a mouse drag turn the view. A and D step aside. Escape or V returns to third person. **2D** in Map tools returns to the map. Pitch is limited to ±75°. At eye level you walk at 2.4 m/s and roll at 4.8 m/s. The zoom controls in Map tools work in two steps. The view shows your own arms, the sky, far hills and closed roofs. In first person, choose **Weapons** in Map tools or press B. The inventory offers 18 blasters and 20 additional weapon appearances. Blasters fire at range, the bow fires a projectile trace, and melee weapons swing with shorter server-checked reach and different cooldowns. Sword swings also show a short cosmetic wave that does not extend their reach.
- Release the last direction key to stop walking. Your avatar finishes the step smoothly. On a slow connection you may see a final adjustment as the office confirms where you stopped.
- Person details use a nonmodal profile panel so viewing someone does not stop walking or automatic travel. Soft footstep sounds follow actual movement in both 2D and 3D; Settings → Sound → Ambient sounds controls footsteps and the vehicle engine together, and is on by default. Seated, driving, paused, hidden and deafened states remain silent for footsteps.
- Follow shows who you're following and offers a Stop following button. Automatic follow uses the target's walking, riding or driving speed.
- Hold Shift for 2× walking speed. Horse travel runs at 2× walking speed. Use Stop or a direction key to dismount. Arrival ends the ride automatically.
- Open Menu near a seat or bed to sit or lie down. The same menu lets you stand up or claim an available desk.
- Vehicle collision follows the model's driving size. Furniture and other props use their catalog collision dimensions independently of the editor's placement grid.
- Small props can be placed and moved freely on tables and shelves using their own footprint.
- Entering an office starts with microphone and camera off by default. Reloading an office in the same browser tab resumes that office after access is verified. Before joining, select **Monitor microphone** to hear your microphone live through the selected output. Use headphones to avoid feedback. Monitoring stays local, makes no recording and stops on exit or device changes. The speaker test plays a separate tone. Camera settings include a private preview with the original background, blur or a built-in office image.
- The local avatar plays soft footsteps while walking. Mounts breathe and move their heads and tails at rest. Their legs follow the distance travelled in both 2D and 3D. Turning off idle animation keeps stationary mounts still.
- LiveKit audio for meeting rooms, private rooms, and nearby groups with voice recovery that keeps trying by itself and says so, and camera and screen sharing controls. The microphone comes back as you left it, and you can switch it off at any time, also while voice is reconnecting. Only the people in your conversation receive your sound and pictures. A short loss of the office connection (up to 8 seconds) does not interrupt a conversation. A shared browser tab can bring its sound along. If the browser holds the sound back after a reload, a button releases it; the speaker can be chosen wherever the browser allows it.
- Signing out ends calls in every office using that sign-in, including calls in other tabs. A separate sign-in on another device stays connected.
- In **Rooms and places**, select the meeting room, date, start time and duration. The topic is optional. Expand the schedule to see reservations. If a time becomes unavailable, pick the suggested alternative or choose a new start before confirming.
- Meeting links preserve their route through sign-in and refresh. Members can reserve configured meeting rooms up to 90 days ahead, see booked/free slots and configured seat counts, set expected attendance within the room's seating capacity, download an `.ics` calendar event with a direct office-and-room link, give their own rooms back with an Undo for 10 seconds, and navigate to a booked room; opening the link and joining the office routes them to that room. Office admins can cancel any booking; the person who booked is told, also when they come back later. Overlapping reservations and current seating capacity are rechecked by the server.
- Choose a day, room, start and length together in **Rooms and places → Book a room**. After booking or in **My bookings**, choose **Copy the invitation** to share the title, date, times, room and members-only meeting link. The link gives no office access. If copying is blocked, the invitation stays selected for manual copying.
- Meeting notes and action items are private to the current browser and office. Action items support an optional owner and due date and export with the notes as a text file. A removed item can be put back.
- Meeting participants can request a local screen-and-audio recording. Everyone currently in that meeting room must consent; people may leave without ending it, while a newcomer ends it, because that person has not agreed. The recording holds the voice of the person who records while their microphone is on. The others are heard through the shared sound, so share this tab, or a screen with its sound. What was recorded until then is always saved. If the recorder's connection drops for a moment, the recording pauses and continues once the office has confirmed that everybody still agrees. The requester’s browser downloads the file directly to their device, and GAMVerse does not upload or store it.
- Server-authorized conversation snapshots drive media targets while the existing voice session owns media connections. Raised hands appear in server-confirmed conversation order; lowering and re-raising moves a hand to the end. Token grants recheck office/session access and the exact conversation target before and after issuance.
- Menu → Talks and doors lists public conversations and offers server-routed approach, Listen, Join and media-off controls. Listen requests a subscriber-only token and clears publishing intent; Join does not unmute automatically. Walking into a server-confirmed conversation joins automatically by default, without enabling microphone or camera. The automatic-join preference and explicit Listen/media-off choices persist for their existing scopes. Go to walks to a colleague and stops beside them. Ask to come lets the called person walk to you, and Meet brings both to a free meeting room; both can be accepted, declined, cancelled and expire. When there is no way, for example because a room is locked, both people read why.
- Room privacy in Talks and doors supports server-authorized locking, knocking, admission and revocation. Lockers can add an optional access note that members see when requesting entry. Knocks expire after 30 seconds and guest access after 10 minutes. Changes rotate the room's media epoch; revoked guests lose private audio/chat access, and a failed media transition exposes a retry. New guest admissions start muted. Existing occupants retain microphone intent, but camera and screen sharing stop across an epoch change, including admission or departure, and require explicit re-enabling. Existing desk-owner and meeting-occupant permissions apply.
- Account edits preserve the office session; transient realtime drops attempt to resume the reserved session before automatically joining again.
- Per-device idle-animation preference and office-persisted availability with custom text, emoji and expiry. Busy and Away turn voice off and hold back waves and requests; the waves wait and are shown when the status ends, and the sender is told so. In meeting keeps the meeting or private room you are in and holds back everything else. Lunch, Coffee break, Restroom and Back soon turn your microphone and camera off while you still hear others. Selecting Restroom starts a walk to the nearest accessible restroom. Back soon leaves you in place. The bar shows the status and the way back to Free, which keeps microphone and camera off until you turn them on.
- In the 3D campus view, translucent nameplates identify nearby team areas above their rooms.
- Press Z while standing still to dance. The standard looping routine combines hip-hop grooves, a low spin and a backflip in both 3D and 2D. The character picker also includes GAMVerse's own cast of 80 original people in eight guilds of ten (Harbour, Mountain post, Night market, Winter court, Forest, Town, Quarry, Sky and stars). Each has a dance of their own, named in the picker, and all are the same size as everybody else. Accounts keep the character that they saved; Shade Reaper and Iron Fist and the 59 office people stay valid even when the picker does not list them.
- Personal character uploads accept self-contained GLB files, including Meshopt-compressed GLB, up to 15 MiB each, with up to three models (45 MiB total) per account. Embed looping `Idle` and in-place `Walk` clips to animate human or animal characters in 3D and 2D. For static models with recognizable upright two-leg or four-leg geometry, the app can generate a rig and Idle and Walk clips in memory. For two-legged models with detectable arms, the generated walk also swings the arms. Shapes it cannot classify remain static. The importer also recognises animal clips such as `Rest` and `Trot`. A named run or jog clip can substitute for walking. If no locomotion clip is recognised, humanoid models can use automatic skeletal motion: upright humanoid skeleton structure and limb positions determine the limbs and rotation axes, with known bone names as a fallback. Models need a skeleton bound to the mesh; unusual body layouts may remain unsupported.
- Character models fit a height between 1.3 and 1.5 m and 0.7 m width/depth at load time. Uniform scaling preserves the original proportions; unusually wide or deep models become shorter to fit. The world, character preview and 2D sprites share this sizing rule.
- Authoritative travel progress, cancel and failure feedback. Destination markers are hidden after replacing an active route or a response timeout until the office session resets, because the existing route protocol has no request identifiers.
- A voice roster shows nearby or same-zone participants, their status, and active microphone, camera, and screen-share tracks. Minimize Voice People to keep a scrollable list of participant names below its heading and expand button. Participant cards keep a 16:9 ratio for both small and large groups on desktop and mobile. Everybody's camera is shown side by side, up to 12 at once with whoever spoke last among them; select one to see it alone. A screen share takes the large view, with the sharer's camera as a small overlay. In the open, sound reaches only people within earshot. Use the roster camera/screen buttons or the on-screen selector to switch sources. Minimize the viewer and expand it again without stopping video. The view moves to another active source when the selected one stops; camera and screen permission errors identify which browser or system access to check; each participant can adjust another member's playback volume or mute that member's published track in their current voice zone. Office owners/admins can mute a media source for everyone in their current zone.
- Office-wide people discovery and detailed movement use separate update rates: exact player transforms are sent for the local player and others within 100 world units, while distant player markers update once per second.
- Sound settings select input and output devices, test the microphone locally, and configure noise reduction. **Test my connection** says in one sentence whether voice works in this network and what to do, without using the microphone, and copies a result for the IT department. The office says when your microphone delivers no sound, was taken by another app, lost its permission, or is off because you came to another conversation. Camera settings select and preview a camera locally and apply a blurred or image background to the local camera track.
- The Profile dialog lets each account set an optional nickname. Name tags use the player's presence status color.

See [PROJECT_DOCS.md](PROJECT_DOCS.md) for architecture, data flow, deployment notes and open work. [AGENTS.md](AGENTS.md) is the development guide for contributors and coding agents.

## Stack

| Layer | Implementation |
| --- | --- |
| Browser | React, TypeScript, Three.js, Vite |
| Realtime world | Colyseus room and server-owned movement/collision |
| HTTP API | Express and PostgreSQL |
| Media | Self-hosted LiveKit |
| Local and single-host deployment | Docker Compose and Caddy |

The API and realtime processes are separate. They share the server package and PostgreSQL; there is no distributed presence service or multi-host room routing yet.

The web client is installable as a Progressive Web App (PWA) in supported browsers when served over HTTPS. Use **Install GAMVerse** from the sign-in page or office lobby when the browser offers installation, or use the browser's install command. The installed app opens in its own window and still needs an internet connection to sign in, enter offices, and use voice or video. Only static app-shell files are cached; account and room data are not stored for offline use. A new version is applied by itself on the sign-in page and in the lobby. Inside an office a message offers the reload, so a running session is not interrupted.

## Run locally

Docker Desktop or Docker Engine with the Compose plugin is the supported way to run the complete local stack:

```sh
docker compose up -d
```

Open **https://localhost:5173**. Caddy uses a local development certificate, so the browser may ask you to trust its local CA before HTTPS, WebSockets, and media signaling work. The first start installs workspace packages in the development container and initializes PostgreSQL. A regular account can register from the page and create an office.

If Safari displays `Load failed` during sign-in or registration, check
`https://<DEV_HOST>:2567/health/ready` using your configured hostname or IP.
The API should return `{"status":"ready","service":"api"}`. Allowing the
app's certificate at port 5173 alone may still leave the API blocked at port
2567; review the local development certificate and trust its CA for the browser
before retrying. LiveKit signaling uses a separate HTTPS endpoint at port 7880.

For a custom local hostname, set `DEV_HOST` in an ignored `.env` file and make that hostname resolve to your machine. The same value is used for the client, realtime endpoint, and LiveKit signaling. `DEV_IP` controls the address LiveKit advertises for local media connections.

The realtime process reads `OFFICE_PROTOCOL` once at startup. Leave it unset for Colyseus. To try the version 1 WebSocket in one office, set it to that office's lowercase UUID. A comma-separated list selects several offices and `all` selects every office. An invalid list or more than 1,024 configured seats (three times `ROOM_MAX_CLIENTS`, including reservations) keeps everyone on Colyseus. Unset the variable and restart realtime to roll back.

The experimental Rust realtime binary runs separately from Compose. It speaks office protocol v1 with the unchanged client. It supports desk travel, live map edits, chat and direct messages, profile and availability changes, booking notices, whole-office speaking and avatar actions. Node and Colyseus remain the defaults. For voice tests it reads `LIVEKIT_URL`, `LIVEKIT_INTERNAL_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`. Its `/health/ready` response includes voice availability. See [the Rust phase and local verification steps](PROJECT_DOCS.md#rust-realtime-server) for the PostgreSQL fixture, map exporter and performance tests.

The page asks `GET /media/office-protocol/<officeId>` before joining. A version of 1 selects `/office-socket` on the realtime port. Both lines enter the same office using the existing sign-in cookie. If the preference request or the new connection fails, the page uses Colyseus. A refusal from the office applies to both lines.

Maintainers open the system workspace at `/maintainer`. The person icon opens **My account** with **Profile** and **Sign-in**. The settings icon opens **Screen**, **Devices** and **Permissions**. Close either dialog with Escape or the close button. The four sections use the same Thai or English text and letter size as the office. Open **Offices and accounts** to manage accounts or read the change history. In **Platform settings**, specify who can help with a forgotten password. Forgot password submits a request to **Offices and accounts → Accounts**. A maintainer must verify the person independently, create a single-use link and share it privately. Pending requests expire after seven days. Links expire after 15 minutes. GAMVerse sends no email. To grant the first maintainer role to a registered account, substitute its name for `your_username` in the command below.

```sh
docker compose exec postgres-dev psql -U gammyverse -d gammyverse -c "UPDATE app_users SET is_maintainer = TRUE WHERE username = 'your_username';"
```

Open **System checks** at `/maintainer/diagnostics` to see service, event type and office filters,
expandable event details and numbered pagination with Previous/Next controls.
Each visible page contains up to 10 events, fetched in bounded 50-event cursor batches.
Filters apply to the visible page. **Refresh events** returns to the newest events. The page shows technical incidents across all offices
for platform maintainers only (office owners/admins cannot read it). PostgreSQL
migration `030` adds seven-day persistence; the API prunes expired events hourly.
API and realtime record sampled backend error event names and process CPU and event-loop stalls.
Each event shows the service, time and measurements. Expand it for its identifier, UTC timestamp and original event data.
Raw error messages and stack traces stay in backend logs. Browser events are excluded.
Each backend process records at most one event per category per minute. Refresh the panel to load new events. Server CPU uses one-core units (100% = one core,
including worker threads), not container-wide CPU. See the
diagnostics notes in [PROJECT_DOCS.md](PROJECT_DOCS.md)
for thresholds and remaining verification limits.

### macOS client

On a Mac with Xcode, run `bash apps/macos/build.sh https://office.example.org` with your own HTTPS office origin. The command runs `make -C apps/macos test`, then prints the paths to a universal macOS 13+ app and a ZIP under `apps/macos/dist/`. The build uses ad hoc signing for local testing. It does not include the server or a database.

The app opens the same office as the website, with its own sign-in session. Keep the server running. Allow microphone and camera access when you want to use them. Use the browser for browser-only features such as external sign-in if your provider requires it.

For local development, the optional second argument is a path to a trusted **public** CA certificate in PEM format. With this option the app validates the configured host and port against that CA, without modifying the Mac’s trust store. Use a single HTTPS origin for the web app, API and media signaling, or make sure the other services already have certificates trusted by macOS. Keep local certificates and built apps out of Git.

The Rust/Tauri 2 version is available alongside Swift. With Xcode, Rust and the locked crates cached locally, run `bash apps/desktop/build.sh https://office.example.org` with the same optional public CA argument. The script runs Cargo tests offline and writes an ad hoc signed macOS 13+ app and ZIP to `apps/desktop/dist/release.*/`. It builds for Apple silicon and adds Intel when the `x86_64-apple-darwin` Rust target is installed. No Node or Tauri CLI is needed.

Quit the Swift app before trying the Rust build. Both use the same bundle ID and default WebKit data store, so an active sign-in for the same office should carry over. Keep the bundled `ThirdPartyNotices.txt` and MPL source archive with the app.

### Google sign-in (optional)

Google sign-in is off until the server has OAuth keys **and** a maintainer turns it on. Email addresses come only from Google: username registration has no email field, and an account's email is the verified address of its linked Google account.

1. In Google Cloud Console, configure the OAuth consent screen (External; scopes `openid`, `email`, `profile`). While it is in Testing mode, add the Google accounts that may sign in as test users.
2. Create an OAuth client of type **Web application** with:
   - Authorized JavaScript origin: `https://localhost:5173`
   - Authorized redirect URI: `https://localhost:2567/auth/google/callback` (in development the browser reaches the API on port 2567)
3. Put the values in the ignored `.env` file and recreate the app container so it picks them up:

   ```sh
   GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-xxxx
   GOOGLE_REDIRECT_URI=https://localhost:2567/auth/google/callback
   ```

   ```sh
   docker compose up -d --force-recreate office-dev
   ```

4. Sign in as a maintainer, open **Platform settings** and turn on **Sign in with Google**. The switch stays disabled while the keys are incomplete. `GET https://localhost:2567/auth/config` then returns `{"google":true}`.

Accounts are matched by Google's account ID, never by email. A username account adds Google from **Settings → Security → Connect Google** while signed in with its password; a Google-only account can set a password there before disconnecting Google. Maintainers can disconnect a user's Google account or clear a stored email from the account dialog. Turning the switch off stops new Google sign-ins, sign-ups and links immediately; disconnecting still works. Design and security decisions: [PROJECT_DOCS.md](PROJECT_DOCS.md).

Stop the local stack with `docker compose down`. PostgreSQL and Caddy state remain in named volumes unless those volumes are explicitly removed.

### Workspace commands

Node.js 22+ and pnpm 11 are used for local tooling:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm test
```

`pnpm dev` starts the three application processes but does not start PostgreSQL, LiveKit, or the Caddy routing/TLS profile. Use Compose for the full office experience. The root `pnpm test` script runs the shared-package and client connection, camera, and Gather feature tests; the server package also has its own test script. Server tests named `*.pg.test.ts` need a PostgreSQL server and are skipped without one: set `GAMVERSE_TEST_DATABASE_URL` to a role that may create databases. Each file makes a throwaway database and removes it.

### Testing the village with 140 people

Run this separately from your regular office. It uses Docker Compose with `!override` support, Chrome, and the workspace dependencies above. It needs free loopback ports 15173, 12567, 17880, 7881 (TCP) and 7882 (UDP). The last two may already belong to another LiveKit instance.

```sh
npm install --prefix .loadtest --no-save --package-lock=false --ignore-scripts playwright-core@1.66.1
sh scripts/village-load-test/stack.sh start
sh scripts/village-load-test/stack.sh run
sh scripts/village-load-test/stack.sh stop
```

The separate `gamverse-ten-qa` project uses a test database named `gamverse_10x14_test`. Each run creates one office and 140 test accounts. Stopping keeps the data. Run once per fresh start so registrations stay within the normal per-process rate limits. For a short setup check, use `smoke` in place of `run` (30 seconds per phase).

The full run lasts a little over half an hour. The same 140 sessions spend 15 minutes moving in groups in the square, then 15 minutes in ten meetings. Two synthetic speakers in each room send distinct tones. No microphone, camera or audible playback is needed. The terminal reports movement delay, server tick time and received audio separately. This measures the local stack. It does not measure a remote network or rendering on 140 devices.

## CI and releases

- Every pull request and push to `main` runs `pnpm build` and the shared, client and server test suites; both must pass.
- To release, open **Actions → Release → Run workflow** on `main` and pick `patch`, `minor` or `major`. The workflow bumps the package versions, commits `chore(release): vX.Y.Z` to `main`, pushes tag `vX.Y.Z`, creates a GitHub Release with generated notes and the client bundle zip, and pushes `ghcr.io/<owner>/gamverse-server` and `gamverse-web` images tagged with the version and `latest`.

## Repository layout

```text
packages/client/src           React UI, Three.js world, client asset loaders
packages/client/public/assets Runtime images, Draco decoder and office-prop previews
packages/client/assets        Generated pixel and voxel art sources (built into public/assets)
packages/server/src           HTTP API, realtime room, auth, office, and media modules
packages/server/migrations    PostgreSQL schema migrations
packages/shared/src           Shared map model, prop catalog, movement, and collision rules
PROJECT_DOCS.md               Consolidated project documentation and historical notes
AGENTS.md                     Contributor and coding-agent rules (CLAUDE.md imports it)
```

## Production profile

The repository includes `compose.production.yaml`, `Caddyfile`, and `.env.production.example` for a single Linux host. Set a public `DOMAIN`, a `LIVEKIT_DOMAIN`, and distinct database, internal-service, and LiveKit secrets before starting it. The deployment also needs DNS, firewall rules for WebRTC/TURN, backups, and external-network verification. Details are in [PROJECT_DOCS.md](PROJECT_DOCS.md).

To enable Google sign-in in production:

1. In the Google OAuth client, add the origin `https://<DOMAIN>` and the redirect URI `https://<DOMAIN>/auth/google/callback`, and publish the consent screen (Testing mode allows at most 100 listed test users).
2. On the host, set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_REDIRECT_URI=https://<DOMAIN>/auth/google/callback` in `.env.production` (never commit it). `GOOGLE_STATE_SECRET` is optional; by default the state-signing key is derived from `INTERNAL_SERVICE_TOKEN`.
3. Restart the API: `docker compose --env-file .env.production -f compose.production.yaml up -d api`. Caddy already routes `/auth/*` to the API, and the API trusts Caddy's `X-Forwarded-For` (`TRUST_PROXY_HEADERS=1`) for the auth rate limit.
4. A maintainer turns on **Sign in with Google** in **Platform settings**. Turn it off at any time without redeploying.

## Assets and licensing

The GAMVerse source code is licensed under the **GNU Affero General Public License v3.0** ([LICENSE](LICENSE), SPDX `AGPL-3.0-only`). You may use, modify and self-host it; if you run a modified version for other people over a network, you must offer them its source code under the same license.

Art and sounds are made in-house in code and are covered by the same license; the bundled fonts keep their own OFL licences in `packages/client/public/fonts`. Anime characters offered as avatar presets belong to their respective rights holders and are **not** licensed by this project.

Contributions are accepted under the same license. See [CONTRIBUTING](.github/CONTRIBUTING.md) and the [code of conduct](.github/CODE_OF_CONDUCT.md).
