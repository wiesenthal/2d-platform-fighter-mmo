# 2D Platform Fighter MMO

**Play online** — Open the website link under **About** on [the GitHub repository](https://github.com/wiesenthal/2d-platform-fighter-mmo). The host runs the game. Anyone with the current link can join in a browser while the host is online.

**Invite friends** — Choose **Invite** at the top right or press **P**, then **Copy game link**. To include a marker at your current height and position, press **M** and choose **Copy invite link**. A temporary link can change when sharing restarts. Ask the host for the latest invite if the old link has expired.

**Host a world** — [Run from source](#run-from-source) and use `npm run share` or **Share Online.command** on a Mac. The terminal and Invite panel show the public address once it works. A loopback address such as `127.0.0.1` works only on the host.

![Cloudwalk above Sunset Shrine](docs/cloudwalk.jpg)

A playable platform fighter in one persistent, procedurally generated world. Towns line the road, the Cloudwalk runs above the rooftops and the Crystal Caves run beneath your feet. All three routes extend east and west. You can fight players, villagers and creatures anywhere, including on a ladder, in town or during a conversation.

## Climb at Sunset Shrine

Walk 7 m left from the starting point to the lanterns on the long ladder. Hold W or ↑ to climb toward the Cloudwalk. Hold S or ↓ to descend into the Crystal Caves. Let go near a platform to stand on it or between ledges to hang. The ladder pauses briefly at the road so you can step off. Jump or move sideways to leave the ladder. A hit can knock you off.

Follow side ladders and ropes to reach high chests and crystal deposits. Look for Sora above the shrine and a wild spirit below. Press M for an overview of all heights, or choose a single route to inspect it. Arrows next to the distance show whether a person or location is above or below you.

## First five minutes

1. Open **Play.command** on this Mac. If the game is already running, it opens the same world. On a fresh start, leave the Terminal window open.
2. Head right from Sunset Shrine to find Goro or left to reach Reedmarket. People move. Get close to someone and press E when their name appears. You can type your own questions about the cracked bell. If several things are close, the on-screen prompts also offer T and Y.
3. Press Q to claim rewards and read the next chapter. Look for gold sparkles over plants, ore, and treasure. Gather with E, open the bag with G and pitch a camp on open ground. You'll return there after a knockout.
4. Press M and drag or use the arrow keys to pan the map in any direction. Scroll vertically or hold Shift to scroll horizontally. Zoom with + and −. Home returns the view to you. Select a name or a location, then press Track or Mark to see its direction and distance in the world. Clear removes the marker.
5. Press F or tap Fighters. All 36 fighters are available immediately. Pick a portrait and press Enter or tap Equip. Keep an eye on your damage percentage. High damage amplifies knockback. Strong strikes can send you out the top of the world, and a fall into a ravine counts as a knockout.

## Controls

| Action | Keyboard |
| --- | --- |
| Move and turn | A / D or left / right |
| Jump and double jump | Space, then Space again in the air |
| Climb a ladder or rope | Hold W / ↑ to go up or S / ↓ to go down |
| Aim up | W or ↑ |
| Drop through a raised ledge | S or ↓ + Space |
| Fall faster | S or ↓ |
| Three-hit jab | Hold J with no direction |
| Side, up or down tilt | Hold a direction, then J |
| Dash attack | Double-tap left or right, then J while running |
| Neutral, forward, back, up or down air | Press J in the air alone or with a direction. Forward and back use your facing when you jump. |
| Side, up or down smash | Flick the direction and press J together, or aim and press I. Hold to charge and release to fire. |
| Neutral special | B or K with no direction |
| Side special | A or D + B |
| Down special | S + B |
| Up special and midair recovery | W + B, ↑ + B or L |
| Show strike and body hitboxes | V |
| Parry | S + Shift just before a hit |
| Dodge dash | Shift |
| Talk, trade, loot, gather and interact | E or the visible action button |
| Fighters and player name | F |
| Bag, crafting, construction and trails | G |
| Journal and rewards | Q |
| World map and meeting links | M |
| Invite friends and copy the game link | P |
| World chat | Enter |
| Knockout rankings | R |
| Settings, controls and fullscreen | Esc or H |

On a touch screen, use the arrows and action buttons. Landscape provides the largest view. On a standard gamepad, aim with the left stick or D-pad. A jumps, X attacks and B uses your directional special. Up + B or Y recovers. Use a bumper to dodge and the right stick or right trigger to smash. Menus open over live gameplay. A hit closes the menu.

## Fighters

Press F to see all 36 fighters and their moves. Click or tap a portrait, or move the selection with the arrow keys. Press Enter, double-click the portrait or use the gold button to equip. The check mark shows your current fighter. Your player name, position, progress and items carry over. Switching removes your active projectiles and preserves cooldowns.

![Hold a direction and press J for Goro’s hammer, Raigo’s spear, Bolt’s two punches or Viper’s back toss](docs/side-tilts.jpg)

Select Specials, Ground, Air or Smash in the fighter menu and click any move to watch it at 40% speed. Drag the slider to freeze a frame. Press V or click Hitboxes. Red shows where an attack can connect and cyan shows where the fighter can be hit. The animation and the server evaluate the same moving shapes each simulation step. A glow or spark outside these shapes deals no damage.

All four directions of B have separate cooldowns. K also works for every special. A neutral special leaves your upward recovery available. After a jab, sweep or aerial strike connects, you can interrupt the recovery with a jump, dash, L or a special. S + Shift gives a short parry window. A successful parry stuns a melee attacker or returns a standard projectile and refreshes your dodge.

| Fighter | B | Side + B | Down + B | Neutral air | Up + B | Side smash |
| --- | --- | --- | --- | --- | --- | --- |
| Kitsu | Foxfire | Crossfire | Cinder Trap | Tailspin | Flame Spiral | Sun Cleave |
| Goro | Iron Rush | Anchor Chain | Fault Line | Anvil Drop | Skybreaker | Bell Crusher |
| Nami | Tide Orb | Undertow | Whirlpool | Mist Step | Wellspring | Deep Freeze |
| Rook | Feather Fan | Return Flight | Skyfall | Talon Kick | Jetstream | Gale Break |
| Pip | Seed Skip | Bramble vault | Briar snare | Spring Kick | Seedling Step | Bitter Bloom |
| Mori | Loose Change | Wheel kick | Coin fuse | Pinwheel | Purse Swing | Cash Out |
| Anko | Kiln Breaker | Forge ram | Aftershock | Skull Drop | Forge Lift | Drop Hammer |
| Sable | Last Light | Crescent | Steel halo | Flying Kick | Moon Gate | Sheath Cut |
| Raigo | King’s Reach | Banner lance | Spear line | Skull Drop | Standard Vault | Lion’s Standard |
| Iris | Eclipse | Moon gate | Nightfall | Air Brake | Lunar Parallax | Omen |
| Ashpaw | Coal Pounce | Skipping coal | Flare pit | Spring Kick | Coal Skip | Tail Flare |
| Mistfang | Pale Hunt | Whiteout | Cold breath | Flying Kick | Frost Fang | Winter Bite |
| Embermane | Wildfire | Furnace leap | Roar | Pinwheel | Cinder Wheel | Furnace Roar |
| Iron Tusk | Rampage | Tusk hook | Stomp | Skull Drop | Siege Ramp | Gate Crasher |
| Hollow King | Soul Reaper | Grave passage | Royal summons | Pinwheel | Royal Decree | Last Rites |
| Storm Dragon | Thunder Road | Thunder sail | Cloud fracture | Flying Kick | Storm Wing | Thunderjaw |
| Rin | Crimson Arc | Flash cut | Flame pillars | Flying Kick | Scarlet Arch | Heartfire |
| Bolt | Rocket Fist | Piston drive | Magnet lock | Skull Drop | Second Gear | Overdrive |
| Hex | Nine Lives | Black cats | Borrowed breath | Air Brake | Cat’s Cradle | Bad Luck |
| Tao | Open Palm | Temple wheel | Temple tremor | Spring Kick | Temple Step | Temple Bell |
| Skip | Tongue Lash | Reed blade | Lily pad | Spring Kick | Reed Switch | Lily Strike |
| Sol | Daybreak | Sun shield | Solar orbit | Pinwheel | Sun halo | High Noon |
| Scarab | Horn Toss | Horn drill | Shell shock | Skull Drop | Horn Jack | Shell Split |
| Yule | Rime Arrow | Ice fan | Hail curtain | Air Brake | Ice Notch | Ice Rack |
| Tide | Broadside | Boarding line | Keg toss | Flying Kick | Mast Swing | Keelhaul |
| Luma | Lantern Dance | Guiding light | Lantern guard | Spring Kick | Lamp Drift | Star Dust |
| Crag | Rock Garden | Rockslide | Stone spur | Skull Drop | Bedrock | Landslide |
| Viper | Venom Spit | Shed skin | Snakebite | Pinwheel | Sidewinder | Coil Break |
| Nova | Launch Pad | Rail launch | Separation | Flying Kick | Stage Two | Blast Off |
| Kite | Wing Shear | Wind shear | Feather fall | Spring Kick | Thermal | Slip Wing |
| Oak | Bamboo Flute | Split staff | Snaring root | Pinwheel | Canopy | Old Growth |
| Fin | Undertow Bite | Riptide | Deep current | Skull Drop | Rip Current | Breaker |
| Mochi | Gum Drops | Gum roll | Pop pop | Spring Kick | Gum Bounce | Sugar Rush |
| Veil | Paper Parade | Silk shuttle | Silk screen | Pinwheel | Silk Waltz | Encore |
| Cinder | Falling Coals | Oath charge | Ember line | Skull Drop | Ash Column | Burning Oath |
| Echo | Double Beat | Rim shot | Downbeat | Spring Kick | Drum step | Final Beat |

Try the same input with different fighters. Up + B lifts Goro straight overhead, takes Skip in a zigzag and carries Rook into a long glide. Hold a direction for a moment, then press J for a tilt. Raigo hits hardest at the spear tip. Bolt can land a second punch if the target stays close. Viper throws a rival behind her. In the air, try a forward attack with Nova to fire a jet that also pushes you backward.

## The Silent Bell

After the bell cracked, every house set an extra place at breakfast. People forgot who was supposed to sit there. Find the missing register, question witnesses, build a lookout and face a collector on the road. Eleven main chapters lead to a choice with two outcomes, followed by repeatable work. Villagers have personal stories that unlock when you give them the requested supplies. The journal keeps the stories and your choice.

Trees, ore, and herbs regrow after 26 seconds. Chests refill after two minutes. Defeated spirits drop ash directly into your bag. Town shops have a turquoise awning. A camp sets a personal return point, a lookout adds a platform everyone can use, and a workshop makes brewing cheaper for nearby players. Walk to your own structures to pack them up and recover some supplies.

## Play with others

- For a second local player, open the game in a separate browser profile. Concurrent tabs also get separate slots. Use the same browser profile and URL to return to your character.
- For friends on a trusted private network, run **Host on LAN.command** on the Mac. It prints the address to use on their devices. Keep that window open to share. Press Control-C in that window to stop sharing. If the game was already running locally, that local game remains available.
- For online play, install [cloudflared](https://github.com/cloudflare/cloudflared/releases) on the host and run `npm run share`. On a Mac you can open **Share Online.command**. Keep the host awake, connected and running. Run `npm run unshare` or **Stop Sharing.command** to stop the public link. Local play stays available.
- If Cloudflare rejects an active tunnel, the game requests a replacement and verifies the new address against this host. Use **Invite → Copy game link** for the latest address. Anyone using the old link needs a new one.
- **Players** lists everyone online, even far away. **In view** lists visible residents, fighters and creatures. Distant residents labeled Home may be elsewhere when you arrive. **Places & supplies** shows currently available resources, landmarks and buildings.
- The prototype stores a separate player token for each browser and site address. Guests can see player names, levels and locations. Anyone with the link can fight, build and chat in the same saved world. LAN traffic uses HTTP. This build has no moderation, account recovery or production anti-cheat.

## NPCs and saves

The server simulates movement and combat at 60 steps per second and streams nearby activity at 30 updates per second. Players share world chat, the seed, residents, resource depletion and buildings. Only nearby residents run full movement and decision logic. Farther away they keep their saved state and catch up on supplies, rest and work as you return.

For higher quality conversations, install [Ollama](https://ollama.com/) on the host and run `ollama pull qwen3.5:9b`. The game detects the local model while you play. Open a new conversation to see which model is active. Only the server needs a model. The game never downloads one automatically.

On a supported Mac, Residents.swift uses Apple's on-device Foundation Models framework to choose activities for nearby characters. It can also answer questions when the preferred local chat model is unavailable. The simulation handles visiting friends, exchanging supplies, hunting, defending, resting and remembering previous encounters. The chat box opens ready to type. Hit Enter to send and start typing your follow-up while the resident thinks. Escape ends the visit. Combat can interrupt a conversation. Your unsent draft stays in this tab for the next visit.

The model uses each resident’s personality, the current traveler’s recent conversation, relationship, and relevant story facts. The server retains six turns per visitor and resident. The source beneath the conversation identifies a generated reply or a story response. Written story answers cover important facts when the model is unavailable or contradicts a known detail. Freeform answers can still make mistakes. The journal and game server determine rewards and story progress.

The server stores the world, player stats, NPC relationships, recent dialogue, structures and resource timers in data/world.sqlite. Keep the data folder private. For a backup, stop the server and copy the entire data folder. World chat is sent to connected players and is not saved by the game. Clearing browser storage loses the local character token.

## Run from source

Use Node.js 24.18.0 or newer. From a terminal, run

```sh
git clone https://github.com/wiesenthal/2d-platform-fighter-mmo.git
cd 2d-platform-fighter-mmo
npm ci
npm start
```

Open [the local game](http://127.0.0.1:4397/). For online play, run `npm run share` in a second terminal in the same folder. [Sharing instructions](#play-with-others).

| Environment variable | Effect |
| --- | --- |
| PORT | Changes the game port |
| WORLD_SEED | Chooses the terrain seed for a new save. Use 298174 to match the gameplay clip. |
| DATA_FILE | Selects a different SQLite save file. Use :memory: for a disposable test. |
| NPC_AI=off | Uses daily routines without starting a model |
| OLLAMA_MODEL | Overrides the model for both dialogue and activities. Choose a local Ollama model to keep conversations on the host. |

The Mac AI bridge needs the Swift toolchain, Foundation Models and an available system model. Generated replies run on the game host. No paid API is required.

## Smooth movement

The browser draws at the display’s refresh rate. It caches the scenery for the current stretch of road and loads additional fighters as they appear. On supported browsers a worker prepares the sprite sheets in the background. The world canvas is capped at 1620 × 1080 pixels to limit rendering cost on high-density screens. The HUD uses the screen’s native resolution.

Movement, jumps, dashes and attacks begin locally using the same 60 Hz rules as the server. Each server update confirms which inputs it has processed. The browser replays only the remaining inputs and smooths small position corrections. Other fighters and projectiles use the server timeline. The server decides hits, damage, knockouts, rewards and persistent world changes.

During network stalls, the browser predicts up to 30 simulation steps for your fighter and extrapolates other fighters for up to six steps. A longer interruption can still cause a pause or a correction. When playing on the host Mac, the [local address](http://127.0.0.1:4397/) skips the public tunnel. Each site address has its own saved browser identity.

## Live updates

Run the game normally. Saving gameplay modules, dialogue, the AI bridge, browser code, CSS or art triggers a local file watcher. Connected clients receive a version over the existing WebSocket. The server retains the world and sessions. The client keeps the camera, open map, keyboard focus and chat drafts. A stale tab from before live updates were installed needs one refresh. Changes to the watcher itself, the browser bootstrap, launch commands or dependencies require restarting their respective processes.

The browser preloads public/art/arrival.webp with the standing poses for all 36 fighters, residents, scenery and platforms. It downloads animation sheets for visible fighters and the selected preview before adding sharper scenery. The loader retries failed image requests and can read the original sheets if a compact file is unavailable or an animation source has changed.

Game art is delivered as WebP to supported browsers when a current copy is available in public/delivery. The source PNGs and the 18 WebP animation atlases are in public/art. After changing source images or crop coordinates, run node tools/pack-sprites.mjs with sharp installed to regenerate the opening and per-fighter sheets. The archive includes the generated WebP files, so playing requires no image tools.

## Checks and assets

Run npm test for the gameplay and networking tests. Run node test/crowd.mjs for a short local 100-client simulation. The latter equips all 36 fighters across 100 headless WebSocket clients and disables model calls. This is a local simulation only.

[Art prompts and file inventory](Art%20prompts.md) includes the prompts used for the original game art. [Vertical world art](Vertical%20world%20art.md) includes the Cloudwalk and Crystal Caves panoramas and their generation prompt. Jersey 10 and Silkscreen are bundled with their license files in public/fonts. The ws license is in node_modules/ws/LICENSE.
