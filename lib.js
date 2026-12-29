// Exercise library. One line per exercise:
// id | name | standard muscle split | versions (own split after ":", dumbbells held after "*") | flags | also known as | how-to steps
// flags: u = one side at a time (also after * for one version), t = timed in seconds, o = only these versions. Order = how common it is, used until there is a history.
// Splits are estimates in percent; each person can edit them on the exercise page.
const MUS = {
  ch: 'Chest', fd: 'Front delts', sd: 'Side delts', rd: 'Rear delts', bi: 'Biceps', tr: 'Triceps', fo: 'Forearms',
  la: 'Lats', ub: 'Upper back', lb: 'Lower back', ab: 'Abs', gl: 'Glutes', qu: 'Quads', ha: 'Hamstrings', ca: 'Calves', ad: 'Adductors'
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

// Parts of a muscle group: [group, name]. HEADS holds how an exercise shares its chest work between upper, mid and lower,
// and its biceps work between long head, short head and brachialis, in percent. Estimates from bench angle, arm position and grip.
const PART = { uc: ['ch', 'Upper chest'], mc: ['ch', 'Mid chest'], lc: ['ch', 'Lower chest'], bl: ['bi', 'Biceps long head'], bs: ['bi', 'Biceps short head'], br: ['bi', 'Brachialis'] };
const HEADS = {
  ch: { '': '30 42 28', bench: '30 42 28', incline: '55 30 15', fly: '28 46 26', dip: '12 33 55', cgbench: '38 38 24', decline: '15 35 50', pushup: '27 43 30', frontraise: '90 10 0', pullover: '20 35 45' },
  bi: { '': '38 37 25', curl: '38 37 25', hammer: '28 17 55', behindcurl: '58 22 20', inclinecurl: '55 25 20', preacher: '22 48 30', preachham: '17 25 58', concurl: '25 45 30', revcurl: '18 12 70',
    chinup: '35 35 30', pullup: '28 27 45', pulldown: '28 27 45', seatedrow: '30 25 45', 'seatedrow|wb': '26 22 52', seatedma: '30 25 45', bentrow: '28 27 45', onerow: '30 25 45', csrow: '30 25 45', tbar: '30 25 45', facepull: '35 30 35', uprow: '30 20 50' }
};
for (const g in HEADS) for (const e in HEADS[g]) HEADS[g][e] = HEADS[g][e].split(' ').map(Number);

const LIB = `
bench|Bench press|ch50 tr27 fd23|bb,db:ch55 tr20 fd25,sm:ch52 tr27 fd21,ma:ch57 tr23 fd20,cb:ch58 tr18 fd24||chest press;flat bench press;iso-lateral chest press|Lie with your eyes under the bar, feet flat and shoulder blades pulled back and down.;Lower under control to the middle or lower chest, forearms vertical.;Press up until your arms are straight, keeping your shoulder blades in place.
incline|Incline press|ch45 fd32 tr23|db:ch48 fd33 tr19,bb,sm:ch47 fd30 tr23,ma:ch50 fd29 tr21,cb:ch50 fd32 tr18||incline bench press;incline chest press;incline dumbbell press|Set the bench to about 30 degrees. Steeper moves work towards the shoulders.;Lower to the upper chest with your elbows slightly tucked.;Press up and slightly back, without shrugging.
fly|Chest fly|ch80 fd20|cb*2,ma:ch85 fd15,db:ch78 fd22||butterfly;pec deck;cable fly crossovers;cable crossover;low cable fly crossovers;seated chest fly|Keep a small, fixed bend in your elbows.;Open your arms until you feel a stretch across the chest.;Bring your hands together in a wide arc and squeeze briefly.
ohp|Overhead press|fd48 tr27 sd25|db:fd46 tr22 sd32,bb,sm:fd50 tr28 sd22,ma:fd50 tr27 sd23||shoulder press;military press;seated shoulder press;standing military press;seated overhead press|Start with the weight at shoulder height and your ribs down.;Press up until your arms are straight and in line with your ears.;Lower under control to about chin or shoulder height.
latraise|Lateral raise|sd80 fd8 ub12|db,cb*1u:sd84 fd6 ub10,ma:sd86 fd5 ub9||side lateral raise;seated lateral raise;single arm lateral raise|Stand tall with a slight bend in your elbows.;Raise your arms out to the sides to about shoulder height, leading with the elbows.;Lower slowly instead of letting the weight drop.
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
shrug|Shrug|ub88 fo12|db,bb,sm,tb,ma||shrug|Stand tall holding the weight with straight arms.;Lift your shoulders straight up towards your ears.;Lower slowly. Don't roll your shoulders.
pullover|Pullover|la68 ch22 tr10|db*1,cb,ma:la82 ch10 tr8||dumbbell pullover|Lie with the weight held over your chest.;Lower it back behind your head with a slight elbow bend.;Pull it back over your chest.
uprow|Upright row|sd52 ub36 bi12|cb,ez,db,bb||upright row|Hold the weight slightly wider than shoulder width.;Pull your elbows up and out to about shoulder height.;Lower slowly. Stop if it pinches your shoulders.
revcurl|Reverse curl|fo62 bi38|ez,db,cb,bb||reverse curl;reverse grip curl|Grip with your palms facing down.;Curl up while your wrists stay straight.;Lower slowly.
wrist|Wrist curl|fo100|db,bb,cb||seated wrist curl;seated palms up wrist curl;behind the back wrist curl|Rest your forearms on your thighs or a bench.;Let the weight roll down towards your fingers.;Curl your wrists up.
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
deadlift|Deadlift|gl30 ha26 lb20 ub12 qu8 fo4|bb,tb:gl29 qu25 ha19 lb13 ub10 fo4||conventional deadlift|Stand with the bar over the middle of your feet.;Grip, brace your stomach and flatten your back.;Push the floor away with the bar close to your legs, then stand tall.
sumo|Sumo deadlift|gl32 qu20 ha18 ad16 lb10 fo4|bb,db*1||sumo deadlift|Stand wide with your toes turned out.;Grip inside your legs and drop your hips.;Push your knees out and stand up with the bar close.
goblet|Goblet squat|qu55 gl28 ad9 ab8|db*1,kb*1||goblet squat|Hold the weight close to your chest.;Squat down between your knees with a tall chest.;Push up through your whole foot.
frontsq|Front squat|qu60 gl24 ad8 ub4 ab4|bb,sm,db||front squat|Rest the weight on the front of your shoulders with your elbows high.;Squat down with your upper body as upright as you can.;Drive up without dropping your elbows.
stepup|Step-up|qu44 gl40 ha8 ad8|db,bw,bb,kb*2|u|step up;dumbbell step up|Place your whole foot on a stable box.;Step up by pushing through the top leg.;Lower slowly instead of dropping down.
slrdl|Single-leg Romanian deadlift|ha46 gl40 lb10 fo4|db*1,kb*1,bb,cb|u|single leg romanian deadlift;single leg rdl|Stand on one leg with a slight bend in the knee.;Push your hips back and let the other leg go behind you.;Stand up without twisting your hips.
glutekick|Glute kickback|gl88 ha12|cb,ma|u|glute kickback;cable glute kickback;standing cable glute kickbacks;rear kick|Stand supported with a slight forward lean.;Push your leg back without arching your lower back.;Return slowly.
goodmorning|Good morning|ha44 gl30 lb26|bb,sm||good morning|Hold the bar on your upper back with slightly bent knees.;Push your hips back with a flat back.;Stand up by driving your hips forward. Start light.
backext|Back extension|lb42 gl32 ha26|bw,ma:lb65 gl22 ha13,pl||hyperextension;back extension hyperextension;reverse hyperextension|Set the pad just below your hips.;Bend forward with a flat back.;Rise until your body is straight, not further.
swing|Kettlebell swing|gl46 ha32 lb14 fd8|kb*1,db*1||kettlebell swing|Hinge at your hips and swing the weight back between your legs.;Snap your hips forward so the weight floats up.;Let it fall and hinge again.
hanging|Hanging leg raise|ab88 fo12|bw||hanging knee raise;knee raise parallel bars;leg raise parallel bars;captains chair|Hang with straight arms, without swinging.;Lift your knees or legs by curling your pelvis up.;Lower slowly.
cablecrunch|Cable crunch|ab100|cb,ma||crunch machine;kneeling cable crunch;abdominal crunch machine|Kneel with the rope beside your head.;Curl your ribs towards your hips.;Return slowly without pulling with your arms.
crunch|Crunch|ab100|bw,pl||crunch;decline crunch;sit up;crunch weighted|Lie with your knees bent.;Curl your shoulders off the floor.;Lower slowly without pulling on your neck.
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
