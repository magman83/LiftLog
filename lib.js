// Exercise library. One line per exercise:
// id | name | standard muscle split | versions (own split after ":", dumbbells held after "*") | flags | also known as | how-to steps
// flags: u = one side at a time (also after * for one version), t = timed in seconds, o = only these versions. Order = how common it is, used until there is a history.
// Splits are estimates in percent; each person can edit them on the exercise page.
const MUS = {
  ch: 'Chest', fd: 'Front delts', sd: 'Side delts', rd: 'Rear delts', bi: 'Biceps', br: 'Brachialis', tr: 'Triceps', fo: 'Forearms',
  la: 'Lats', ub: 'Upper back', tp: 'Traps', lb: 'Lower back', ab: 'Abdominals', gl: 'Glutes', qu: 'Quads', ha: 'Hamstrings', ca: 'Calves', ad: 'Adductors'
};
const EQ = {
  bb: 'Barbell', db: 'Dumbbell', sm: 'Smith machine', ma: 'Machine', cb: 'Cable', bw: 'Bodyweight',
  ez: 'EZ bar', kb: 'Kettlebell', tb: 'Trap bar', bd: 'Band', pl: 'Plate', rp: 'Rope', ba: 'Bar', vg: 'V-grip', wb: 'Wide bar' // these four hang on a cable
};
const DAYS = [
  ['Push', 'ch fd sd tr'], ['Pull', 'la ub rd bi fo'], ['Legs', 'qu ha gl ca ad'],
  ['Chest', 'ch'], ['Back', 'la ub lb'], ['Shoulders', 'fd sd rd'], ['Biceps', 'bi fo'], ['Triceps', 'tr'],
  ['Glutes', 'gl'], ['Core', 'ab lb']
].map(([n, m]) => ({ n, m: m.split(' ') }));

// Traps are the upper part, from the neck to the shoulders. The middle and lower part pull the shoulder blades together and count as upper back.

// Parts of a muscle group: [group, name]. HEADS holds how an exercise shares its chest work between upper, mid and lower,
// and its biceps work between long head and short head, in percent. Estimates from bench angle, arm position and grip.
// tr is long, lateral and medial head. Only the long head crosses the shoulder: it does less in presses, where the arm moves forward or up, and all the
// work where a straight arm is pulled down. In extensions it does about half: it is the largest head, and it grew the most both overhead and with the arms down (Maeo 2023).
// The third number under bi is the brachialis: a muscle of its own under the biceps. In the lines below, bi is the two together, and BRA is how much of that goes to the brachialis.
const PART = { uc: ['ch', 'Upper chest'], mc: ['ch', 'Mid chest'], lc: ['ch', 'Lower chest'], bl: ['bi', 'Biceps long head'], bs: ['bi', 'Biceps short head'], tl: ['tr', 'Triceps long head'], tt: ['tr', 'Triceps lateral head'], tm: ['tr', 'Triceps medial head'] };
const HEADS = {
  ch: { '': '30 42 28', bench: '30 42 28', incline: '55 30 15', fly: '28 46 26', lowfly: '58 29 13', dip: '12 33 55', cgbench: '38 38 24', decline: '15 35 50', pushup: '27 43 30', frontraise: '90 10 0', pullover: '20 35 45' },
  bi: { '': '38 37 25', curl: '38 37 25', hammer: '28 17 55', behindcurl: '58 22 20', inclinecurl: '55 25 20', preacher: '22 48 30', preachham: '17 25 58', concurl: '25 45 30', revcurl: '18 12 70',
    chinup: '35 35 30', pullup: '28 27 45', pulldown: '28 27 45', seatedrow: '30 25 45', 'seatedrow|wb': '26 22 52', seatedma: '30 25 45', bentrow: '28 27 45', onerow: '30 25 45', csrow: '30 25 45', tbar: '30 25 45', facepull: '35 30 35', uprow: '30 20 50' },
  tr: { '': '28 40 32', pushdown: '46 30 24', ohtri: '52 26 22', skull: '49 28 23', kickback: '44 31 25', bench: '24 42 34', incline: '22 43 35', decline: '26 41 33', pushup: '24 42 34', ohp: '26 41 33', arnold: '26 41 33', dip: '30 39 31', cgbench: '28 40 32', straightarm: '100 0 0', pullover: '100 0 0' }
};
for (const g in HEADS) for (const e in HEADS[g]) HEADS[g][e] = HEADS[g][e].split(' ').map(Number);
const BRA = {}; for (const e in HEADS.bi) { const [l, s, b] = HEADS.bi[e]; BRA[e] = b; HEADS.bi[e] = [100 * l / (l + s), 100 * s / (l + s)]; }

const LIB = `
bench|Bench press|ch50 tr27 fd23|bb,db:ch55 tr20 fd25,sm:ch52 tr27 fd21,ma:ch57 tr23 fd20,cb:ch58 tr18 fd24||chest press;flat bench press;iso-lateral chest press|Lie with your eyes under the bar, feet flat and shoulder blades pulled back and down.;Lower under control to the middle or lower chest, forearms vertical.;Press up until your arms are straight, keeping your shoulder blades in place.
incline|Incline press|ch45 fd32 tr23|db:ch48 fd33 tr19,bb,sm:ch47 fd30 tr23,ma:ch50 fd29 tr21,cb:ch50 fd32 tr18||incline bench press;incline chest press;incline dumbbell press|Set the bench to about 30 degrees. Steeper moves work towards the shoulders.;Lower to the upper chest with your elbows slightly tucked.;Press up and slightly back, without shrugging.
fly|Chest fly|ch80 fd20|cb*2,ma:ch85 fd15,db:ch78 fd22||butterfly;pec deck;cable fly crossovers;cable crossover;seated chest fly|Keep a small, fixed bend in your elbows.;Open your arms until you feel a stretch across the chest.;Bring your hands together in a wide arc and squeeze briefly.
lowfly|Low cable fly|ch70 fd30|cb*2||low cable fly crossovers;low to high cable fly;low cable crossover;upper chest cable fly|Set the pulleys at the bottom and stand in the middle with one foot in front.;Keep a small, fixed bend in your elbows.;Sweep your hands up and together in front of your upper chest, then lower slowly.
ohp|Overhead press|fd48 tr27 sd25|db:fd46 tr22 sd32,bb,sm:fd50 tr28 sd22,ma:fd50 tr27 sd23||shoulder press;military press;seated shoulder press;standing military press;seated overhead press|Start with the weight at shoulder height and your ribs down.;Press up until your arms are straight and in line with your ears.;Lower under control to about chin or shoulder height.
latraise|Lateral raise|sd80 fd8 tp12|db,cb*1u:sd84 fd6 tp10,ma:sd86 fd5 tp9||side lateral raise;seated lateral raise;single arm lateral raise|Stand tall with a slight bend in your elbows.;Raise your arms out to the sides to about shoulder height, leading with the elbows.;Lower slowly instead of letting the weight drop.
pushdown|Triceps pushdown|tr92 fo8|rp,ba|o|triceps rope pushdown;tricep pushdown;triceps pressdown;rope pushdown|Pin your elbows to your sides.;Push down until your arms are straight.;Let the weight up slowly without your elbows drifting forward.
ohtri|Overhead triceps extension|tr93 fo7|rp,ba,db*1,ez,ma||triceps extension;seated triceps extension;overhead tricep extension|Hold the weight overhead with your elbows pointing forward or up.;Bend only at the elbows until you feel a stretch.;Straighten your arms without flaring your elbows wide.
dip|Dip|ch42 tr40 fd18|bw,ma:ch38 tr46 fd16||chest dip;triceps dip;tricep dip;seated dip machine|Start with straight arms and your shoulders down.;Lower until your upper arms are about parallel to the floor. Lean forward for more chest.;Press up without locking out hard.
cgbench|Close-grip bench press|tr48 ch32 fd20|bb,sm,db:tr42 ch38 fd20||bench press close grip;close grip bench|Grip the bar at about shoulder width.;Lower to the lower chest with your elbows close to your body.;Press up and finish by straightening your arms fully.
decline|Decline press|ch58 tr27 fd15|bb,db:ch62 tr22 fd16,sm,ma||decline bench press;decline chest press|Secure your legs before you take the weight.;Lower to the lower chest.;Press straight up. Have someone help you with a heavy bar.
pushup|Push-up|ch45 tr27 fd20 ab8|bw||push up;pushup;push ups|Hands slightly wider than your shoulders, body in a straight line.;Lower until your chest is just above the floor.;Push up without letting your hips sag.
skull|Skull crusher|tr94 fo6|ez,db,bb,cb||skullcrusher;lying triceps extension|Lie down with straight arms angled slightly back.;Bend your elbows and lower towards or just behind your head.;Straighten your arms while your upper arms stay still.
frontraise|Front raise|fd75 sd15 ch10|db,cb,pl,bb||front lateral raise|Stand tall with your arms in front of your thighs.;Raise to about shoulder height without swinging.;Lower slowly.
kickback|Triceps kickback|tr95 rd5|db*1,cb|u|tricep kickback|Lean forward with your upper arm along your body.;Straighten your arm behind you.;Pause briefly, then bend slowly.
arnold|Arnold press|fd48 sd30 tr22|db||arnold press|Start with your palms facing you at shoulder height.;Turn your palms forward as you press up.;Reverse the same path on the way down.
pulldown|Lat pulldown|la55 bi22 ub18 fo5|cb,ma:la58 bi20 ub18 fo4,bd||lat pulldown close grip;close grip pulldown;wide grip lat pulldown;reverse grip lat pulldown;iso-lateral pulldown|Sit with your thighs secured and lean back slightly.;Pull your elbows down towards your ribs until the bar is near your upper chest.;Let your arms go fully straight again under control.
pullup|Pull-up|la52 bi22 ub18 fo8|bw,bd||pull up;pullup;pull up weighted;wide pull up|Hang with straight arms and your palms facing away.;Pull your chest towards the bar by driving your elbows down.;Lower all the way under control.
seatedrow|Seated cable row|la38 ub36 bi18 rd8|vg,wb:ub46 la25 bi12 rd13 sd4|o|seated row;seated cable row v grip;seated cable row bar grip;seated cable row bar wide grip;cable row;low row|Sit tall with a slight bend in your knees.;V-grip: pull to your stomach with your elbows close to your body. Wide bar: pull to your lower chest with your elbows out to the sides.;Bring your shoulder blades together, then reach forward again without rounding your lower back.
seatedma|Seated row machine|ub44 la32 bi14 rd10|ma||seated row machine;machine row;iso-lateral row;iso-lateral low row|Set the seat so the handles are level with your stomach and your chest rests on the pad.;Pull your elbows back past your body and bring your shoulder blades together.;Reach forward slowly without your chest leaving the pad.
bentrow|Bent-over row|ub38 la32 bi13 rd9 lb8|bb,db:ub38 la35 bi14 rd9 lb4,sm:ub40 la33 bi13 rd9 lb5,cb||bent over row;barbell row;pendlay row|Hinge at your hips with a flat back.;Pull towards your lower ribs or stomach.;Lower under control without changing your back angle.
onerow|One-arm row|la44 ub32 bi15 rd9|db*1,cb,ma,kb*1|u|dumbbell row;single arm row;single arm cable row;one arm dumbbell row|Support yourself on a bench with a flat back.;Pull your elbow towards your hip.;Lower until your arm is straight without twisting your body.
curl|Biceps curl|bi82 fo18|db,ez,bb,cb*1:bi85 fo15,ma:bi88 fo12||bicep curl;ez bar biceps curl;machine curl;cable curl|Stand tall with your elbows by your sides.;Curl up without swinging your body.;Lower until your arms are almost straight.
hammer|Hammer curl|bi62 fo38|db,cb||hammer curl;cross body hammer curl;rope hammer curl;seated incline hammer curl|Hold the weights with your palms facing each other.;Curl up while your elbows stay still.;Lower slowly.
behindcurl|Behind-the-back curl|bi86 fo14|cb||behind the back curl;bayesian curl|Face away from a low cable with your arm slightly behind your body.;Curl up without letting your elbow drift forward.;Lower slowly until you feel a stretch.
preachham|Preacher hammer curl|bi60 fo40|db*1|u|seated incline hammer curl preacher;hammer curl preacher|Rest the back of your upper arm on the pad with your palm facing in.;Curl up while your wrist stays straight.;Lower slowly, stopping just before your arm locks out.
facepull|Face pull|rd52 ub38 bi10|cb,bd||face pull|Set the cable at about face height.;Pull towards your face with your elbows high and out.;Finish with your hands beside your ears, then return slowly.
reardelt|Rear delt fly|rd72 ub28|db,ma:rd76 ub24,cb*2||rear delt reverse fly;reverse fly;reverse pec deck|Hinge forward, or sit facing the pad on the machine.;Open your arms out to the sides with a slight elbow bend.;Return slowly without using momentum.
preacher|Preacher curl|bi86 fo14|ez,bb,ma,db||preacher curl|Rest the backs of your upper arms on the pad.;Curl up without lifting your elbows.;Lower slowly, stopping just before your arms lock out.
inclinecurl|Incline curl|bi86 fo14|db||seated incline curl;incline dumbbell curl|Sit back on an incline bench with your arms hanging down.;Curl up while your upper arms stay still.;Lower all the way for a full stretch.
chinup|Chin-up|la46 bi32 ub15 fo7|bw,bd||chin up;chin up weighted;chinup|Hang with your palms facing you, about shoulder width.;Pull up until your chin passes the bar.;Lower until your arms are straight.
csrow|Chest-supported row|ub46 la30 rd12 bi12|db,ma,bb||chest supported incline row;chest supported row;incline row;seal row|Lie face down on an incline bench or against the pad.;Pull your elbows back and squeeze your shoulder blades.;Lower fully without lifting your chest.
tbar|T-bar row|ub42 la32 bi13 rd8 lb5|ma,bb*1||t bar row;landmine row;chest supported t bar row|Stand over the bar, or lie against the pad, with a flat back.;Pull towards your chest or stomach.;Lower until your arms are straight.
straightarm|Straight-arm pulldown|la82 tr10 rd8|rp,ba|o|straight arm lat pulldown;rope straight arm pulldown|Stand leaning slightly forward with almost straight arms.;Pull the rope or bar down in an arc to your thighs.;Return until you feel your lats stretch.
shrug|Shrug|tp80 fo12 ub8|db,bb,sm,tb,ma||shrug|Stand tall holding the weight with straight arms.;Lift your shoulders straight up towards your ears.;Lower slowly. Don't roll your shoulders.
pullover|Pullover|la68 ch22 tr10|db*1,cb,ma:la82 ch10 tr8||dumbbell pullover|Lie with the weight held over your chest.;Lower it back behind your head with a slight elbow bend.;Pull it back over your chest.
uprow|Upright row|sd52 tp26 bi12 ub10|cb,ez,db,bb||upright row|Hold the weight slightly wider than shoulder width.;Pull your elbows up and out to about shoulder height.;Lower slowly. Stop if it pinches your shoulders.
revcurl|Reverse curl|fo62 bi38|ez,db,cb,bb||reverse curl;reverse grip curl|Grip with your palms facing down.;Curl up while your wrists stay straight.;Lower slowly.
wrist|Wrist curl|fo100|db,bb,cb||seated wrist curl;seated palms up wrist curl|Rest your forearms on your thighs or a bench.;Let the weight roll down towards your fingers.;Curl your wrists up.
bbwrist|Behind-the-back wrist curl|fo100|bb||behind the back wrist curl;standing wrist curl|Stand with the bar behind you, palms facing back.;Let the bar roll down towards your fingers.;Curl your wrists up with your arms straight.
concurl|Concentration curl|bi90 fo10|db*1,cb|u|concentration curl|Sit with your elbow against the inside of your thigh.;Curl up towards your shoulder.;Lower until your arm is almost straight.
squat|Squat|qu50 gl30 ad10 lb5 ha5|bb,sm:qu56 gl30 ad10 ha4,ma:qu58 gl28 ad10 ha4,bw||back squat;barbell squat;box squat;pendulum squat;belt squat|Stand at about shoulder width with your toes slightly out.;Sit down between your hips while your whole foot stays on the floor.;Drive up with your knees in line with your toes.
legpress|Leg press|qu58 gl28 ad9 ha5|ma||leg press horizontal;seated leg press|Place your feet about shoulder width in the middle of the plate.;Lower until just before your lower back lifts off the pad.;Press up without locking your knees hard.
rdl|Romanian deadlift|ha48 gl34 lb14 fo4|bb,db:ha49 gl35 lb12 fo4,sm:ha49 gl37 lb11 fo3,kb*2||stiff leg deadlift;rdl|Stand tall with a slight bend in your knees.;Push your hips back with the weight close to your legs, until your hamstrings stretch.;Drive your hips forward to stand up.
bss|Bulgarian split squat|qu48 gl38 ad9 ha5|db,sm:qu50 gl38 ad8 ha4,bb:qu48 gl38 ad10 ha4,bw,kb*2|u|bulgarian split squat;rear foot elevated split squat|Put your back foot on a bench and your front foot well forward.;Lower straight down until your front thigh is about parallel to the floor.;Push up through your whole front foot.
legext|Leg extension|qu100|ma|| leg extension;single leg extensions|Line your knees up with the machine's pivot point.;Straighten your legs and pause at the top.;Lower slowly.
legcurl|Seated leg curl|ha92 ca8|ma||seated leg curl;leg curl|Line your knees up with the machine's pivot point and lock the thigh pad down.;Bend your knees and pull your heels under you.;Return slowly until your legs are almost straight.
lyingcurl|Lying leg curl|ha91 ca9|ma,cb,bd||lying leg curl;standing leg curl|Place the pad just above your heels, with your knees in line with the pivot point.;Bend your knees as far as you can without lifting your hips.;Return slowly.
hipthrust|Hip thrust|gl72 ha18 qu10|bb,sm,ma:gl75 ha16 qu9,db*1||hip thrust;barbell hip thrust;glute bridge|Rest your upper back on a bench with the weight over your hips.;Drive your hips up until your body is straight from shoulder to knee.;Squeeze your glutes at the top, then lower.
calf|Standing calf raise|ca100|ma,sm,db,bw,bb||calf raise;calf press;calf extension;standing calf raise|Stand with the balls of your feet on an edge.;Lower your heels until you feel a stretch.;Rise as high as you can and pause.
hack|Hack squat|qu65 gl25 ad7 ha3|ma,bb||hack squat;reverse hack squat|Place your shoulders under the pads and your feet in the middle of the plate.;Lower as deep as you can with your back against the pad.;Push up without locking your knees hard.
lunge|Lunge|qu45 gl38 ad9 ha8|db,bb,sm,bw,kb*2|u|walking lunge;reverse lunge;forward lunge;split squat|Take a long step and keep your upper body tall.;Lower until both knees are bent about 90 degrees.;Push off with your front leg.
seatedcalf|Seated calf raise|ca100|ma,db,sm||seated calf raise|Place the pad just above your knees.;Lower your heels all the way.;Press up and pause at the top.
abduct|Hip abduction|gl100|ma,cb,bd||hip abduction|Sit with your back against the pad.;Push your knees apart.;Return slowly without letting the weights drop.
adduct|Hip adduction|ad100|ma,cb||hip adduction|Start with your legs apart at a comfortable stretch.;Squeeze your knees together.;Open slowly again.
deadlift|Deadlift|gl30 ha26 lb20 tp8 qu8 ub4 fo4|bb,tb:gl29 qu25 ha19 lb13 tp8 ub2 fo4||conventional deadlift|Stand with the bar over the middle of your feet.;Grip, brace your stomach and flatten your back.;Push the floor away with the bar close to your legs, then stand tall.
sumo|Sumo deadlift|gl32 qu20 ha18 ad16 lb10 fo4|bb,db*1||sumo deadlift|Stand wide with your toes turned out.;Grip inside your legs and drop your hips.;Push your knees out and stand up with the bar close.
goblet|Goblet squat|qu55 gl28 ad9 ab8|db*1,kb*1||goblet squat|Hold the weight close to your chest.;Squat down between your knees with a tall chest.;Push up through your whole foot.
frontsq|Front squat|qu60 gl24 ad8 ub4 ab4|bb,sm,db||front squat|Rest the weight on the front of your shoulders with your elbows high.;Squat down with your upper body as upright as you can.;Drive up without dropping your elbows.
stepup|Step-up|qu44 gl40 ha8 ad8|db,bw,bb,kb*2|u|step up;dumbbell step up|Place your whole foot on a stable box.;Step up by pushing through the top leg.;Lower slowly instead of dropping down.
slrdl|Single-leg Romanian deadlift|ha46 gl40 lb10 fo4|db*1,kb*1,bb,cb|u|single leg romanian deadlift;single leg rdl|Stand on one leg with a slight bend in the knee.;Push your hips back and let the other leg go behind you.;Stand up without twisting your hips.
glutekick|Glute kickback|gl88 ha12|cb,ma|u|glute kickback;cable glute kickback;standing cable glute kickbacks;rear kick|Stand supported with a slight forward lean.;Push your leg back without arching your lower back.;Return slowly.
goodmorning|Good morning|ha44 gl30 lb26|bb,sm||good morning|Hold the bar on your upper back with slightly bent knees.;Push your hips back with a flat back.;Stand up by driving your hips forward. Start light.
backext|Back extension|lb42 gl32 ha26|bw,ma:lb65 gl22 ha13,pl||hyperextension;back extension hyperextension;reverse hyperextension;back extension weighted hyperextension;weighted back extension|Set the pad just below your hips.;Bend forward with a flat back.;Rise until your body is straight, not further.
swing|Kettlebell swing|gl46 ha32 lb14 fd8|kb*1,db*1||kettlebell swing|Hinge at your hips and swing the weight back between your legs.;Snap your hips forward so the weight floats up.;Let it fall and hinge again.
hanging|Hanging leg raise|ab88 fo12|bw||leg raise parallel bars;toes to bar|Hang with straight arms, without swinging.;Lift your legs by curling your pelvis up.;Lower slowly.
kneeraise|Hanging knee raise|ab88 fo12|bw||knee raise parallel bars;captains chair;captains chair knee raise|Hang with straight arms, without swinging.;Pull your knees up to your chest and curl your pelvis up.;Lower slowly.
cablecrunch|Cable crunch|ab100|cb,ma||crunch machine;kneeling cable crunch;abdominal crunch machine|Kneel with the rope beside your head.;Curl your ribs towards your hips.;Return slowly without pulling with your arms.
crunch|Crunch|ab100|bw,pl||crunch;sit up;crunch weighted|Lie with your knees bent.;Curl your shoulders off the floor.;Lower slowly without pulling on your neck.
declcrunch|Decline crunch|ab100|bw,pl,db*1||decline crunch weighted;weighted decline crunch;decline sit up|Lock your legs at the top of a declined bench.;Curl your shoulders up and your ribs towards your hips.;Lower slowly until your back is on the bench.
abwheel|Ab wheel|ab82 la12 fd6|bw||ab wheel;ab rollout|Kneel with the wheel under your shoulders.;Roll forward as far as you can without sagging in your lower back.;Pull yourself back with your stomach tight.
plank|Plank|ab85 gl8 fd7|bw|t|plank;side plank|Elbows under your shoulders, body in a straight line.;Squeeze your stomach and glutes.;Stop when your hips begin to sag.
twist|Russian twist|ab100|bw,db*1,pl,kb*1||russian twist;russian twist weighted|Sit leaning back with your knees bent.;Turn your shoulders from side to side.;Move slowly and keep your chest up.
`.trim().split('\n').map((line, rank) => {
  const [id, n, m, vs, fl, al, how] = line.split('|');
  const split = s => Object.fromEntries(s.split(' ').map(x => [x.slice(0, 2), +x.slice(2)]));
  const v = {};
  for (const part of vs.split(',')) {
    const [head, own] = part.split(':'), [q, h] = head.split('*');
    v[q] = { h: h ? parseInt(h) : q === 'db' ? 2 : 1, ...(h?.endsWith('u') && { u: true }) };
    if (own) v[q].m = split(own);
  }
  return { id, n, m: split(m), v, u: fl.includes('u'), t: fl.includes('t'), o: fl.includes('o'), al: al.split(';').map(s => s.trim()), how: how.split(';').map(s => s.trim()), rank };
});
// Stretches, mobility and warm-up: id | name | muscles and how much of each | flags: t = timed in seconds, u = one side at a time | usual seconds or reps | also known as | how-to steps
// They are kept apart from the strength exercises: they have no weight and never count in volume, muscle shares, records or the coach. Written by tools/player/stretches.py.
const SMUS = { ...Object.fromEntries(Object.entries(MUS)), hf: 'Hip flexors', av: 'Outer hips', ti: 'Shins', ob: 'Obliques', ne: 'Neck' }, SMAP = { hf: 'qu', av: 'gl', ti: 'ca', ob: 'ab', ne: 'tp' };
const STRETCH = /*STRETCH*/`
# Warm-up
legswf|Leg swing, forward|hf100 ha80 gl60|u|15|leg swings front to back;forward leg swings|Stand tall and hold on to something with one hand.;Swing the outer leg forward and back in a relaxed arc.;Start small and let the swing grow a little each time.;Do all your reps, then change leg.
legsws|Leg swing, side to side|av100 ad90 gl50|u|15|lateral leg swings;side leg swings|Face a wall or a rail and hold on with both hands.;Swing one leg out to the side, then across in front of the other.;Keep your hips facing forward and start with small swings.;Do all your reps, then change leg.
wlunge|Bodyweight lunge|qu100 gl90 ha45 ad40 ca30||10|bodyweight lunges;forward lunge;warm-up lunge|Stand with your feet hip-width apart.;Take a long step forward and lower until the back knee is just above the floor.;Push off the front foot and come back up.;Change leg every rep.
wsquat|Bodyweight squat|qu100 gl85 ad50 ha35||10|bodyweight squats;air squat;warm-up squat|Stand with your feet about shoulder-width apart, toes slightly out.;Sit down between your heels as low as you can with a flat back.;Stand up again and breathe out.
heeltoe|Heel to toe to squat|qu100 ca80 ti50 gl70||8|knees over toes;heel toe squat;heel to toe rock|Rock back on your heels and lift your toes.;Roll forward and rise up on your toes.;Lower your heels and sit into a deep squat. Let your knees travel forward over your toes.;Stand up and start again.
calfecc|Eccentric calf lower|ca100||10|eccentric calf lowers;heel drops|Stand with the front of your feet on a step and hold on to something.;Rise up on your toes.;Lower your heels slowly, 3 to 5 seconds, until they are below the step.;Rise up again and repeat.
hipcirc|Hip circle|av100 hf70 gl60|u|10|hip circles;standing hip circles|Stand on one leg with your hands on your hips.;Lift the other knee in front of you, open it out to the side and circle it back down.;Make the circles as big as you can without leaning.;Do all your reps, then change leg.
kneehug|Walking knee hug|gl100 ha60 ca50||10|knee hugs;walking knee hugs|Take a step and lift one knee.;Pull it towards your chest with both hands and rise tall.;Let go, step forward and change leg.
latlunge|Side lunge|ad100 gl90 qu90 ha35||10|lateral lunge;lateral lunges;side lunges|Stand with your feet together.;Take a wide step to the side and sit back over that leg. The other leg stays straight.;Push back to the start and change side.
lungetw|Lunge with twist|qu100 gl90 ha45 ad40 ca30 ob60 ab50||10|walking lunge with twist;lunge with rotation|Take a long step forward and lower into a lunge.;Turn your upper body towards the front leg.;Turn back, stand up and step through with the other leg.
squatst|Squat to stand|ha100 gl70 qu60 ad50 lb40||8|squat to stand;toe touch squat|Bend down and take hold of your toes. Bend your knees as much as you need.;Pull yourself down into a deep squat with your chest up.;Reach your arms overhead, then lift the hips and straighten the legs again.
armcirc|Arm circle|sd100 fd70 rd70 tp30||15|arm circles|Stand tall with your arms out to the sides.;Make circles that start small and grow.;Do half of the reps forward and half backward.
stickpt|Stick pass-through|fd80 rd70 ch40 ub40||10|broomstick pass-throughs;shoulder dislocates;pass through|Hold a stick or a towel with a wide grip in front of you.;Lift it with straight arms over your head and as far back as feels good.;Bring it back the same way. Use a wider grip if it is tight.
hiknee|High knees|hf100 qu90 ca80 gl50 ab50|t|30|high knees;running in place|Run on the spot.;Lift your knees to about hip height.;Land softly on the front of your feet and use your arms.
jacks|Jumping jack|ca100 sd80 av60 qu60 ad50||20|jumping jacks|Stand with your feet together and arms by your sides.;Jump your feet apart while your arms go up over your head.;Jump back together and keep a steady rhythm.
heelwalk|Heel and toe walk|ca100 ti90|t|30|heel and toe walks;toe walks;heel walks|Walk a few steps high up on your toes.;Then walk a few steps on your heels with your toes lifted.;Take small steps and stand tall.
# Hips and glutes
butterfly|Butterfly stretch|ad100 gl50 hf30|t|30|butterfly;seated groin stretch|Sit tall with the soles of your feet together and your knees out to the sides.;Hold your feet and let your knees sink towards the floor.;Lean forward from the hips with a long back until you feel the inside of your thighs.;Hold and breathe slowly.
pigeon|Pigeon pose|gl100 av60 hf60 qu30|tu|30|pigeon;pigeon stretch|From hands and knees, bring one knee forward and lay the shin across in front of you.;Slide the other leg straight back.;Keep your hips level and lower them towards the floor.;Walk your hands forward and lean over the front leg. Hold, then change side.
h9090|90/90 hip rotation|gl100 av70 ad70 hf50||10|90/90;90 90 hip switch;hip switches|Sit with one leg bent in front of you and the other bent to the side, both knees at about 90 degrees.;Lift your knees and turn them over to the other side without moving your feet much.;Sit tall and change side slowly. Lean on your hands behind you if you need to.
glbridge|Glute bridge|gl100 ha70 qu30 ab30||12|bridge;hip bridge|Lie on your back with your knees bent and feet flat on the floor.;Push through your heels and lift your hips until your body is straight from shoulders to knees.;Squeeze your glutes for a second, then lower slowly.
wgs|World’s greatest stretch|hf100 ad80 gl70 ab50 ob80 ub50||6|worlds greatest stretch;world greatest stretch|From a push-up position, step one foot up outside your hand.;Let your hips sink and keep the back leg long.;Lift the hand by the front foot and turn your chest up towards the ceiling.;Put the hand down, step back and change side.
spider|Spiderman stretch|hf100 ad80 gl70 ab50||8|spiderman lunge;low lunge|From a push-up position, step one foot up outside your hand.;Let your hips sink and hold for a breath.;Step back and change side.
hipflex|Hip flexor stretch|hf100 qu70 gl40|tu|30|half kneeling hip flexor stretch;kneeling hip flexor;couch stretch|Kneel on one knee with the other foot in front of you.;Squeeze the glute of the back leg and tuck your hips under.;Shift forward until you feel the front of the back hip. Rock gently or hold, then change side.
frog|Frog stretch|ad100 gl70 hf50|t|30|frog rock-backs;frog pose|Start on hands and knees and slide your knees wide apart.;Keep your feet in line with your knees.;Rock your hips slowly back towards your heels and forward again.
figure4|Figure four stretch|gl100 av70 lb30|tu|30|figure 4;lying glute stretch;piriformis stretch|Lie on your back and put one ankle over the other knee.;Take hold behind the thigh and pull it towards you.;Keep your head and shoulders down. Hold, then change side.
kneechest|Knee to chest|gl100 lb70 ha30|tu|30|knee to chest stretch;knees to chest|Lie on your back with your legs straight.;Pull one knee towards your chest with both hands.;Keep the other leg long on the floor. Hold, then change side.
cossack|Cossack squat|ad100 qu90 gl85 ha35||8|cossack squats|Stand with your feet very wide.;Sit down over one leg while the other stays straight, toes up if you need to.;Come up and go over to the other side.
groin|Side lunge stretch|ad100 ha50|tu|30|groin stretch;adductor stretch|Stand with your feet very wide and toes forward.;Bend one knee and move your hips over that foot. The other leg stays straight.;Hold when you feel the inside of the straight leg, then change side.
hydrant|Fire hydrant|av100 gl90|u|12|fire hydrants|Start on hands and knees.;Lift one bent knee out to the side without leaning over.;Lower slowly. Do all your reps, then change side.
# Legs and calves
wallcalf|Wall calf stretch|ca100|tu|30|calf stretch;gastrocnemius stretch;standing calf stretch|Stand facing a wall with your hands on it and one foot well behind the other.;Keep the back leg straight and its heel on the floor, toes pointing forward.;Lean your hips towards the wall until you feel the calf. Hold, then change side.
bentcalf|Bent-knee calf stretch|ca100|tu|30|bent knee calf stretch;soleus stretch|Stand facing a wall with your hands on it and one foot a short step behind the other.;Bend both knees and sink down with the back heel on the floor.;You feel it lower down, close to the Achilles tendon. Hold, then change side.
kneewall|Knee to wall|ca100 ti50|u|10|ankle mobility;ankle dorsiflexion;knee to wall ankle|Kneel with one foot in front of you, a few centimetres from a wall.;Push the front knee forward over the toes until it touches the wall.;Keep the heel down. Move the foot further back as it gets easier, then change side.
seatquad|Seated quad stretch|qu100 hf70|tu|30|seated quadricep stretch;seated quadriceps stretch;half hero|Sit on the floor with one leg straight in front of you.;Bend the other leg back so the foot is beside your hip.;Put your hands behind you and lean back slowly until you feel the front of the thigh. Hold, then change side.
standquad|Standing quad stretch|qu100 hf60|tu|30|quad stretch;standing quadriceps stretch|Stand on one leg. Hold on to something if you need to.;Take hold of the other foot behind you and pull the heel towards your glutes.;Keep your knees close together and push the hip forward. Hold, then change side.
toetouch|Standing toe touch|ha100 lb60 ca40 gl30|t|30|toe touch;standing forward fold|Stand with your feet together or hip-width apart.;Bend forward from the hips and let your arms and head hang.;Reach for your toes with almost straight legs. Hold and breathe.
seattoe|Seated toe touch, left, right and both|ha100 ad70 lb50 ca30|t|30|seated toe touch;seated straddle;wide leg toe touch|Sit with your legs wide apart and straight.;Reach for the toes of your left foot and hold, then your right foot.;Last, reach forward in the middle with both hands.;Log the seconds for each position, or all of them together.
seatfold|Seated forward fold|ha100 lb60 ca40 gl30|t|30|seated toe touch both legs;sit and reach|Sit with your legs straight and together.;Lean forward from the hips and reach for your feet.;Relax your neck, breathe out and let yourself sink a little deeper.
lyingham|Lying hamstring stretch|ha100 ca50|tu|30|supine hamstring stretch;hamstring stretch|Lie on your back with your legs straight.;Lift one leg and take hold behind the thigh.;Straighten the knee and pull the leg gently towards you. Hold, then change side.
downdog|Downward dog|ha100 ca80 la60 fd40|t|30|downward facing dog|Start on hands and knees with your toes tucked under.;Push your hips up and back.;Straighten your legs as much as you can and press your heels towards the floor.
anklecirc|Ankle circle|ti100 ca90|u|10|ankle circles|Sit and lift one foot off the floor.;Draw slow, big circles with your toes.;Do half each way, then change foot.
# Back and core
catcamel|Cat camel|ab100 lb80 ub60||10|cat cow;cat-camel;cat camel stretch|Start on hands and knees.;Breathe out and round your back up towards the ceiling.;Breathe in, let your stomach sink and look forward.;Move slowly between the two.
childcobra|Child’s pose to cobra|lb100 ab80 la60 gl40||8|child pose to cobra pose;childs pose to cobra|Sit back on your heels with your arms stretched out in front of you.;Come forward over your hands.;Lower your hips and lift your chest into cobra.;Push back to child’s pose and repeat.
childpose|Child’s pose|lb100 la90 gl50|t|30|childs pose;child pose|Kneel and sit back on your heels.;Reach your arms forward and lower your chest and forehead.;Relax and breathe into your back.
cobra|Cobra|lb100 tr60 ab50||8|cobra pose;cobra stretch;prone press-up|Lie on your stomach with your hands under your shoulders.;Push your chest up while your hips stay on the floor.;Hold for a breath and lower again.
birddog|Bird-dog|ab100 gl80 lb70 fd40||10|bird dog;bird-dog exercise|Start on hands and knees with a flat back.;Reach one arm forward and the opposite leg back.;Hold for a second, then change side.
openbook|Open book|ob100 ub60 ch50|u|8|thoracic rotations;thoracic rotation;open book rotation|Lie on your side with your knees bent and your arms straight in front of you.;Open the top arm in a big arc over to the other side.;Follow the hand with your eyes and keep your knees together on the floor.;Do all your reps, then change side.
quadrot|Kneeling back rotation|ob100 ub80 rd40|u|8|quadruped thoracic rotation;kneeling thoracic rotation|Start on hands and knees and put one hand behind your head.;Turn the elbow down towards the other arm.;Then open it up towards the ceiling. Do all your reps, then change side.
spinetwist|Lying spinal twist|ob100 lb80 gl50 ch30|tu|30|supine twist;supine spinal twist|Lie on your back with your knees bent up and arms out to the sides.;Let both knees fall to one side.;Look the other way and keep both shoulders down. Hold, then change side.
sidebend|Standing side bend|ob100 la80 av30|tu|20|side bend stretch;lat stretch|Stand tall with one hand on your hip and the other arm overhead.;Lean over to the side of the hand on the hip.;Hold when you feel the long side of your body, then change side.
foamroll|Upper back over foam roller|lb100 ub70 ch40||8|foam roller;thoracic extension|Lie with a foam roller under your upper back and your hands behind your head.;Lean back slowly over the roller.;Come up again. Move the roller a little and repeat.
deadbug|Dead bug|ab100 hf50 fd20||10|dead bugs|Lie on your back with your arms up and your knees over your hips.;Press your lower back into the floor.;Lower one arm and the opposite leg, come back and change side.
# Shoulders, neck and wrists
wallangel|Wall angel|ub100 rd70 sd60 tp50||10|wall angels;wall slides|Stand with your back, head and arms against a wall, feet a small step out.;Start with your elbows bent and your hands up.;Slide your arms up along the wall, then slowly down again.
cheststr|Wall chest stretch|ch100 fd80 bi50|tu|30|pec stretch;chest stretch;doorway stretch|Stand beside a wall with one arm out along it at shoulder height.;Turn your body slowly away from the arm.;Hold when you feel the chest and the front of the shoulder, then change side.
crossbody|Cross-body shoulder stretch|rd100 ub50 sd40|tu|30|rear delt stretch;shoulder stretch|Bring one straight arm across your chest.;Pull it closer with the other arm.;Hold, then change side.
tristretch|Overhead triceps stretch|tr100 la60|tu|30|triceps stretch;tricep stretch|Lift one arm and bend it so the hand reaches down your back.;Take hold of the elbow with the other hand and pull gently.;Hold, then change side.
deadhang|Dead hang|fo100 la40 ub30|t|30|bar hang;hanging stretch|Take hold of a bar with your arms straight.;Let your body hang and relax.;Breathe slowly and step down when your grip gives up.
necktilt|Neck side stretch|ne100 tp80|tu|20|neck stretch;lateral neck stretch|Sit tall with relaxed shoulders.;Tilt your ear towards one shoulder.;Hold gently, then change side.
chintuck|Chin tuck|ne100 ub40||10|chin tucks;neck retraction|Sit tall and look straight ahead.;Pull your chin straight back, as if you make a double chin.;Hold for 2 seconds and let go.
shroll|Shoulder roll|tp100 ub90||10|shoulder rolls|Sit or stand tall.;Roll your shoulders up, back and down in big, slow circles.
chestopen|Seated chest opener|ub100 ch70 lb50||10|seated thoracic extension|Sit tall with your hands behind your head.;Open your elbows, lift your chest and lean back a little over your upper back.;Come back and round forward slightly.
wristflex|Wrist stretch, palm up|fo100|tu|20|wrist flexor stretch;forearm stretch|Hold one arm straight in front of you with the palm up.;Pull the fingers down and back with the other hand.;Hold, then change side.
wristext|Wrist stretch, palm down|fo100|tu|20|wrist extensor stretch|Hold one arm straight in front of you with the palm down.;Pull the back of the hand towards you with the other hand.;Hold, then change side.
`/*END*/.trim().split('\n').reduce((o, l) => {
  if (l[0] === '#') { o.push({ n: l.slice(2), l: [] }); return o; }
  const [id, n, m, fl, d, al, how] = l.split('|'), a = m.split(' ').map(x => [x.slice(0, 2), +x.slice(2)]), sp = {}; for (const [k, p] of a) sp[SMAP[k] || k] = Math.max(sp[SMAP[k] || k] || 0, p);
  const t = Object.values(sp).reduce((x, y) => x + y, 0), e = { id, n, m: Object.fromEntries(Object.entries(sp).map(([k, p]) => [k, 100 * p / t])), v: { bw: { h: 1 } }, u: fl.includes('u'), t: fl.includes('t'), o: true, s: true, d: +d, mt: a.map(([k]) => SMUS[k]), mk: Object.fromEntries(a), al: al.split(';'), how: how.split(';'), rank: 300 };
  o.at(-1).l.push(e); LIB.push(e); return o;
}, []);
