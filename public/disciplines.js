// The three contact frames, approach and finish belong to the individual
// fighter. Directional inputs reuse their weapon, never a generic jab.
function set(weapon, combo, beats, poses, finish, air, flight, airHit, low, ground, up, follow, help) {
  return {
    weapon,
    combo,
    beats,
    poses: poses.split(' '),
    finish,
    air,
    flight,
    airHit,
    low,
    ground,
    up,
    follow,
    help,
  }
}
// prettier-ignore
export const disciplines={
  Kitsu:set('fox','Foxfire Cuts',[3,3,5],'wind kick upper strike','reset','Tailspin','wheel','reset','Twin Fuses','cross','Flame Fork','Flashback','Blink to your casting point and cut across the return path.'),
  Goro:set('bell','Bell Ringer',[5,4,6],'guard strike low upper','sky','Anvil Drop','drop','spike','Temple Fault','fault','High Toll','Dead Stop','Brake hard and send a shock ring out from your feet.'),
  Nami:set('wave','Rip Current',[4,4,5],'wind upper reverse strike','pull','Mist Step','float','slow','Tide Pool','inward','Ice Geyser','Riptide','Burst the traveling orb into a whirlpool that pulls foes in.'),
  Rook:set('quill','Crow Steps',[2,3,4],'low kick reverse upper','carry','Talon Kick','swoop','spring','Wing Scissors','split','Updraft','Flock Recall','Call the surviving blades back. Each can cut again on its way home.'),
  Pip:set('bloom','Bud and Thorn',[3,4,6],'low strike wind upper','slow','Dandelion','float','lift','Root Fence','garden','Hollyhock','Wild Growth','Sprout thorn pillars around your bouncing seed.'),
  Mori:set('coin','Small Change',[3,3,5],'wind strike reverse kick','drain','Coin Toss','orbit','pull','Double Entry','inward','Jackpot','Liquidate','Cash in coins still in flight for small healing bursts.'),
  Anko:set('hammer','Forge Rhythm',[5,5,6],'low upper plunge strike','spike','Hot Rivet','drop','lift','Quench Line','late','Chimney Sparks','Bellows','Turn the traveling quake into an upright jet of sparks.'),
  Sable:set('katana','Scabbard Draw',[2,4,5],'low strike wind reverse','cross','Blind Side','reverse','cross','Last Crescent','reverse','Split Moon','Afterimage','Return to your starting point in a rising slash.'),
  Raigo:set('flag','Pike Drill',[4,3,6],'guard upper low strike','lift','Pennant','pole','lift','Hold the Line','split','High Standard','Plant the Flag','Vault vertically and leave spinning spearheads around you.'),
  Iris:set('moon','Lunar Cycle',[4,5,6],'wind upper guard reverse','drain','Dark Side','reverse','drain','Twin Eclipse','inward','Midnight Sun','Swap Orbit','Trade places with your eclipse and leave a burst behind.'),
  Ashpaw:set('paw','Hot Paws',[2,2,4],'wind run kick strike','chase','Flint Skip','bound','spring','Spark Trail','late','Coal Shower','Backdraft','Kick back into the air and scatter three hot coals.'),
  Mistfang:set('ice','Frostbite',[3,3,5],'low run reverse strike','slow','Snow Roll','wheel','slow','White Fangs','garden','Winter Howl','Ice Trail','Leap to your hunting spirit and chill nearby prey.'),
  Embermane:set('mane','Lion Heart',[4,3,6],'guard strike kick upper','push','Fire Wheel','orbit','push','Ring of Fire','split','Fire Crown','Wild Landing','Dive through a fan of fire and kick up a rolling wave.'),
  'Iron Tusk':set('tusk','Rampart Breaker',[5,4,6],'low guard run upper','sky','Tusk Flip','pole','sky','Road Breaker','fault','Gate Lift','Wheel Around','Instantly reverse your charge and launch anyone in the way.'),
  'Hollow King':set('reaper','Debt Collector',[4,4,6],'wind strike reverse upper','drain','Harvest','wheel','drain','Burial Rites','inward','Raise the Dead','Soul Tithe','Consume the returning scythe to raise a life-stealing pillar.'),
  'Storm Dragon':set('thunder','Storm Front',[4,3,6],'wind kick strike upper','shock','Storm Dive','swoop','shock','Storm Cell','garden','Cloud Spear','Sky Split','Rise between two bolts of lightning as they strike the ground.'),
  Rin:set('rapier','First Blood',[2,3,4],'guard strike wind kick','reset','Scarlet Stitch','pierce','reset','Rose Thorns','cross','Flame Needle','Cross Stitch','Send a second blade diagonally up and slide underneath it.'),
  Bolt:set('piston','Ratchet Combo',[2,2,5],'guard strike kick upper','lift','Flywheel','rocket','carry','Short Circuit','late','Upper Deck','Remote Trigger','Detonate your rocket fist where it is. Recoil backward.'),
  Hex:set('hex','Cat Scratch',[3,2,5],'wind strike kick reverse','drain','Lucky Stars','orbit','drain','Black Circle','reverse','Witching Hour','Familiar Call','Recall your wisps as three orbiting familiars.'),
  Tao:set('palm','Three Seals',[3,4,5],'guard kick low strike','push','Mountain Palm','brake','push','Temple Floor','split','Open Sky','Stillness','Brace briefly against a hit and release a second delayed wave.'),
  Skip:set('tongue','Flycatcher',[2,3,4],'low strike reverse kick','pull','Lily Leap','bound','pull','Reed Whip','reverse','Rain Caller','Pond Hop','Vault backward and leave a launching pad where you stood.'),
  Sol:set('sun','Sun Salute',[4,4,5],'guard upper kick strike','push','Corona','float','push','Sun Dogs','split','Dawn Pillar','Supernova','Split the returning disc into five piercing rays.'),
  Scarab:set('horn','Horn Lock',[4,5,6],'low strike guard upper','sky','Horn Drill','pierce','sky','Burrow','garden','Horn Gate','Shell Guard','Stop, tuck into your shell and spin two cutters around it.'),
  Yule:set('arrow','Bow String',[3,4,5],'wind upper guard strike','slow','Snow Flurry','brake','slow','Ice Shelf','fault','Northern Lights','Shatter','Shatter the arrow into a fan of icy splinters.'),
  Tide:set('anchor','Anchor Chain',[4,4,6],'guard strike upper reverse','cross','Rigging Swing','orbit','cross','Low Water','cross','Weigh Anchor','Powder Keg','Turn the bouncing cannonball into a delayed ground mine.'),
  Luma:set('lamp','Firefly Trail',[3,3,5],'wind upper strike kick','drain','Night Flight','float','drain','Lantern Path','late','Sky Lanterns','Release Lights','Launch your circling lanterns as seeking lights.'),
  Crag:set('stone','Stone Mason',[5,5,6],'guard low strike plunge','push','Meteorite','drop','push','Rock Fault','fault','Summit','Raise Wall','Stop both waves with tall rising walls of stone.'),
  Viper:set('fang','Forked Tongue',[3,3,5],'low strike reverse upper','slow','Shed Scales','reverse','slow','Pit Vipers','inward','Cobra Hood','Reel In','Reverse your venom trails and drag foes back with them.'),
  Nova:set('thruster','Ignition',[3,2,5],'wind kick guard strike','push','Thruster Roll','rocket','push','Burn Scar','reverse','Liftoff','Boost Chase','Blast forward, leaving a backward shot at your launch point.'),
  Kite:set('kite','Wind Cutter',[2,3,4],'low kick strike reverse','carry','Tailwind','swoop','carry','Crosswind','cross','Bird of Prey','Wing Swap','Blink to the leading blade and kick off it for height.'),
  Oak:set('staff','Three Knots',[4,3,6],'guard strike upper kick','lift','Bamboo Rotor','wheel','lift','New Shoots','garden','Great Canopy','Bamboo Cage','Close two moving walls of bamboo toward a point ahead.'),
  Fin:set('shark','Feeding Frenzy',[3,4,5],'low run strike reverse','drain','Deep Bite','swoop','drain','Riptide','inward','Breach','Breach Dive','Turn your rush upward with a bite that carries prey over you.'),
  Mochi:set('gum','Sticky Fingers',[3,5,4],'guard strike reverse kick','spring','Taffy Spin','bound','spring','Candy Stretch','split','Sugar Cloud','Slingshot','Snap to your gum drops and rebound with a fresh jump.'),
  Veil:set('fan','Fan Dance',[2,4,5],'wind kick reverse strike','cross','Pirouette','wheel','cross','Silk Hem','cross','Paper Crane','Paper Storm','Stop your knives and drop them straight down from above.'),
  Cinder:set('coal','Blacksmith’s Oath',[5,4,6],'low strike upper guard','spike','Cinder Fall','drop','spike','Burning Ground','late','Firebrand','Kindle','Ignite a row of short-lived mines under the falling coals.'),
  Echo:set('drum','Triplet',[2,5,3],'guard strike kick upper','shock','Offbeat','brake','shock','Syncopation','late','Drum Roll','Reprise','Jump back and leave a third, delayed bass hit in place.')
}
export const outcome = {
  reset: 'Refresh your dodge.',
  sky: 'Throw them high.',
  pull: 'Draw them close.',
  carry: 'Carry them forward.',
  slow: 'Slow their escape.',
  drain: 'Heal on contact.',
  spike: 'Drive them down.',
  cross: 'Throw them behind you.',
  lift: 'Pop them up.',
  chase: 'Pounce after them.',
  push: 'Blast them away.',
  shock: 'Stun them in place.',
  spring: 'Bounce off them.',
}
export const flights = {
  wheel: 'Spin on both sides.',
  drop: 'Hang, then plummet.',
  float: 'Stall in the air.',
  swoop: 'Dive forward.',
  orbit: 'Circle at a distance.',
  reverse: 'Hop back and attack behind you.',
  pole: 'Scoop from below.',
  bound: 'Leap off the air.',
  pierce: 'Lunge horizontally.',
  rocket: 'Jet through the target.',
  brake: 'Recoil as you strike.',
}
export const groundPatterns = {
  cross: 'Cut in front, then behind.',
  fault: 'Smash the floor. Two cracks spread outward.',
  inward: 'Pull both sides toward you.',
  split: 'Strike both sides together.',
  garden: 'Grow spikes from the floor.',
  late: 'A second wave reaches farther.',
  reverse: 'Sweep behind you before turning forward.',
}
export function airEntry(d) {
  return [d.air, flights[d.flight] + ' ' + outcome[d.airHit]]
}

// Horizontal speed and vertical impulse at takeoff and on the turn frame.
// Negative horizontal speed retreats relative to the fighter's starting face.
function rush(name, hint, vx, vy, turn, exitX, exitY, hit) {
  return { name, hint, vx, vy, turn, exitX, exitY, hit }
}
// prettier-ignore
const dashes={
 fox:rush('Flash Cut','Slice through and refresh your dodge.',1240,0,10,160,0,'reset'),
 bell:rush('Bell Tower','Stop short and launch them overhead.',848,0,8,0,-278,'sky'),
 wave:rush('Undercurrent','Retreat with the target in tow.',610,0,8,-812,0,'pull'),
 quill:rush('Crow Hop','Rebound and restore a jump.',1070,-185,10,482,-185,'spring'),
 bloom:rush('Bramble Slide','Skid to a stop and slow them.',790,0,11,0,0,'slow'),
 coin:rush('Pickpocket','Steal health and spring back.',932,0,8,-728,-336,'drain'),
 hammer:rush('Drop Forge','Hop into a downward blow.',684,-341,9,461,709,'spike'),
 katana:rush('Draw and Pass','Cross through and throw them behind.',1350,0,11,430,0,'cross'),
 flag:rush('Cavalry','Carry them on the point of your pike.',960,0,7,1340,0,'carry'),
 moon:rush('Eclipse Step','Lure them inward and drift up.',536,0,7,-321,-452,'pull'),
 paw:rush('Flint Leap','Pounce after the first hit.',952,-182,8,1012,-276,'chase'),
 ice:rush('Ice Slide','Slow them as you slide past.',1190,0,12,781,0,'slow'),
 mane:rush('Pride Pounce','Leap high and drive them away.',901,-420,10,789,412,'push'),
 tusk:rush('Gore','Push up from a low charge.',771,0,9,1080,-448,'lift'),
 reaper:rush('Grave Robber','Draw life with a long retreating hook.',432,0,6,-567,0,'drain'),
 thunder:rush('Forked Bolt','Stun them and bolt upward.',1150,-166,8,-305,-601,'shock'),
 rapier:rush('Lunge and Recover','Thrust, step back and regain dodge.',1392,0,7,-583,0,'reset'),
 piston:rush('Ejector','Punch high and bounce backward.',1000,0,7,-874,-188,'sky'),
 hex:rush('Cat Leap','Hop over your rival and drain life.',858,-438,12,604,0,'drain'),
 palm:rush('Mountain Gate','Plant your feet and repel a charge.',662,0,6,0,0,'push'),
 tongue:rush('Reed Swing','Catch them as you spring away.',767,-134,9,-774,-376,'pull'),
 sun:rush('Sunrise','Lift your rival and follow them up.',580,0,8,369,-563,'lift'),
 horn:rush('Shell Charge','Roll forward and toss them behind.',968,0,9,785,0,'cross'),
 arrow:rush('Frost Step','Slow your rival and flip back.',843,0,7,-866,-434,'slow'),
 anchor:rush('Keelhaul','Heave them back toward you.',477,0,10,-340,0,'pull'),
 lamp:rush('Will-o’-Wisp','Drift up and heal on contact.',628,-215,8,431,-386,'drain'),
 stone:rush('Landslide','Build speed into a heavy shove.',426,0,6,1008,0,'push'),
 fang:rush('Sidewinder','Hook them behind as you retreat.',897,0,9,-1006,0,'cross'),
 thruster:rush('Afterburner','Blast through and carry them ahead.',1372,-137,10,1555,-117,'carry'),
 kite:rush('Loop the Loop','Catch them on a rising turn.',1110,-192,9,-563,-464,'lift'),
 staff:rush('Vaulting Pole','Vault off them for another jump.',516,0,7,820,-614,'spring'),
 shark:rush('Chum Run','Bite and drive straight through.',1115,-164,8,935,366,'drain'),
 gum:rush('Gumball','Hop in and bounce off the target.',695,-285,11,-432,0,'spring'),
 fan:rush('Silk Switch','Flip your opponent behind you.',941,-306,11,717,254,'cross'),
 coal:rush('Slag Drop','Crash down with a burning blade.',739,-348,8,551,830,'spike'),
 drum:rush('Backbeat','Stun them and hop out of reach.',894,0,8,-650,-276,'shock')
}
for (const d of Object.values(disciplines)) d.dash = dashes[d.weapon]
