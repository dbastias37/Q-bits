const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../assets/js/mentor-tutorial.js');
const copy = value => JSON.parse(JSON.stringify(value));
const evidence = {
  place_table:['table_placed',{tableId:'workshop'}],
  receive_material:['material_received',{count:20}],
  first_conveyor:['conveyor_placed',{moduleId:100,kind:'straight'}],
  battery_one:['battery_created',{partIds:[1]}],
  battery_two:['battery_created',{partIds:[2]}],
  join_batteries:['batteries_joined',{partIds:[1,2]}],
  connect_power:['battery_connected',{partIds:[1,2],targetId:100}],
  disconnect_power:['battery_disconnected',{partIds:[1,2],targetId:100}],
  reconnect_power:['battery_connected',{partIds:[1,2],targetId:100}],
  left_conveyor:['conveyor_placed',{moduleId:200,kind:'left'}],
  connect_left:['conveyors_connected',{moduleIds:[100,200]}],
  right_conveyor:['conveyor_placed',{moduleId:300,kind:'right'}],
  connect_right:['conveyors_connected',{moduleIds:[200,300]}],
  select_line:['line_selected',{moduleIds:[100,200,300],arrowsVisible:true}],
  open_hub:['hub_opened',{trayId:'hub-a',open:true}],
  bad_demo:['demo_manual_rejected',{reason:'manual',demo:true}],
  good_demo:['demo_autonomous_accepted',{autonomous:true,demo:true}],
  autonomy_demo:['autonomy_demonstrated',{autonomous:true,demo:true}],
  independent_delivery:['solo_delivery',{autonomous:true,demo:false,deliveryId:'delivery-1',attemptId:'attempt-1',reward:{grantId:'grant-1',amount:3,balance:13}}],
  finish_a:['order_completed',{missionId:'A',orderId:'a-1',autonomous:true}],
  enter_c:['mission_entered',{missionId:'C'}],
  shelf:['shelf_placed',{shelfId:4}],
  reservoir:['reservoir_connected',{reservoirId:5,targetId:100}],
  store_blueprint:['blueprint_stored',{blueprintId:'my-line'}],
  deploy_blueprint:['blueprint_deployed',{blueprintId:'my-line'}],
  challenge_1:['challenge_completed',{challengeId:1,autonomous:true}],
  challenge_2:['challenge_completed',{challengeId:2,autonomous:true}],
  challenge_3:['challenge_completed',{challengeId:3,autonomous:true}]
};
function acknowledge(mentor) {
  let count = 0;
  while (mentor.view().canContinue) {
    assert(count++ < 100, 'reading must settle without a hidden action');
    assert(mentor.next().ok);
  }
}
function reach(stepId, options) {
  const mentor = M.create(options);
  let turns = 0;
  while (mentor.view().stepId !== stepId) {
    assert(turns++ < 100, 'requested step must be reachable');
    acknowledge(mentor);
    if (mentor.view().stepId === stepId) break;
    const event = evidence[mentor.view().stepId];
    assert(event, 'no event for '+mentor.view().stepId);
    assert(mentor.event(...copy(event)).matched);
  }
  return mentor;
}
function idle(mentor, seconds, status = {active:true}) {
  for (let i=0;i<seconds;i++) mentor.tick(1,status);
}

test('a new player must read the welcome and perform real actions; continue and time cannot finish a task', () => {
  const mentor = M.create();
  assert.equal(mentor.view().stepId,'welcome');
  assert.equal(mentor.solo().reason,'practice_required');
  idle(mentor,300);
  assert.equal(mentor.view().stepId,'welcome');
  acknowledge(mentor);
  assert.equal(mentor.view().stepId,'place_table');
  assert.equal(mentor.next().reason,'no_dialogue');
  idle(mentor,1000);
  acknowledge(mentor);
  assert.equal(mentor.view().stepId,'place_table');
  assert.equal(mentor.view().helpVisible,true);
  assert.equal(mentor.event('complete',{}).reason,'invalid_event');
  assert.equal(mentor.event('conveyor_placed',{moduleId:100,kind:'straight'}).matched,false);
  assert.equal(mentor.view().stepId,'place_table');
  assert(mentor.event(...evidence.place_table).matched);
  assert.equal(mentor.view().stepId,'receive_material');
});

test('evidence received while an instruction is being read waits for the player acknowledgement', () => {
  const mentor = M.create();
  for (let i=0;i<3;i++) mentor.next();
  assert.equal(mentor.view().stepId,'place_table');
  assert(mentor.view().canContinue);
  assert(mentor.event(...evidence.place_table).matched);
  assert.equal(mentor.view().stepId,'place_table');
  assert.equal(mentor.view().pendingEvidence,true);
  const saved = mentor.snapshot();
  assert(M.validState(saved));
  const restored = M.create({state:saved});
  assert.deepEqual(restored.view(),mentor.view());
  restored.next();
  assert.equal(restored.view().stepId,'receive_material');
});

test('second battery, joining and reconnection retain the exact learned identities', () => {
  const mentor = reach('battery_two'); acknowledge(mentor);
  assert.equal(mentor.event('battery_created',{partIds:[1]}).matched,false);
  assert.equal(mentor.event('battery_created',{partIds:[1,2]}).matched,false);
  assert(mentor.event(...evidence.battery_two).matched); acknowledge(mentor);
  assert.equal(mentor.event('batteries_joined',{partIds:[1,9]}).matched,false);
  assert.equal(mentor.event('batteries_joined',{partIds:[1,1]}).reason,'invalid_event');
  assert(mentor.event(...evidence.join_batteries).matched); acknowledge(mentor);
  assert.equal(mentor.event('battery_connected',{partIds:[1,2],targetId:999}).matched,false);
  assert(mentor.event(...evidence.connect_power).matched); acknowledge(mentor);
  assert.equal(mentor.event('battery_connected',{partIds:[1,2],targetId:100}).matched,false,'switching power cannot replace a disconnection');
  assert(mentor.event(...evidence.disconnect_power).matched); acknowledge(mentor);
  assert.equal(mentor.event('battery_connected',{partIds:[1,3],targetId:100}).matched,false);
  assert(mentor.event(...evidence.reconnect_power).matched);
  assert.equal(mentor.view().stepId,'left_conveyor');
});

test('belts must be distinct correct types and their actual line must expose arrows', () => {
  const mentor = reach('left_conveyor'); acknowledge(mentor);
  assert.equal(mentor.event('conveyor_placed',{moduleId:200,kind:'right'}).matched,false);
  assert.equal(mentor.event('conveyor_placed',{moduleId:100,kind:'left'}).matched,false);
  assert(mentor.event(...evidence.left_conveyor).matched); acknowledge(mentor);
  assert.equal(mentor.event('conveyors_connected',{moduleIds:[200,999]}).matched,false);
  assert(mentor.event(...evidence.connect_left).matched); acknowledge(mentor);
  assert(mentor.event(...evidence.right_conveyor).matched); acknowledge(mentor);
  assert(mentor.event(...evidence.connect_right).matched); acknowledge(mentor);
  assert.equal(mentor.event('line_selected',{moduleIds:[100,200,300]}).reason,'invalid_event');
  assert.equal(mentor.event('line_selected',{moduleIds:[100,200],arrowsVisible:true}).matched,false);
  assert(mentor.event(...evidence.select_line).matched);
  assert.equal(mentor.view().stepId,'open_hub');
});

test('the HUB lesson needs physical opening and distinguishes unpaid demonstrations from real delivery', () => {
  const mentor = reach('open_hub'); acknowledge(mentor);
  assert.equal(mentor.event('hub_opened',{trayId:'hub-a',open:false}).reason,'invalid_event');
  assert(mentor.event(...evidence.open_hub).matched); acknowledge(mentor);
  assert.equal(mentor.event('demo_manual_rejected',{reason:'wrong-shape',demo:true}).reason,'invalid_event');
  assert.equal(mentor.event('demo_manual_rejected',{reason:'manual',demo:true,paid:true}).reason,'invalid_event');
  assert(mentor.event(...evidence.bad_demo).matched); acknowledge(mentor);
  assert.equal(mentor.event('demo_autonomous_accepted',{autonomous:true,demo:false}).reason,'invalid_event');
  assert(mentor.event(...evidence.good_demo).matched); acknowledge(mentor);
  assert.equal(mentor.solo().reason,'practice_required');
  assert(mentor.event(...evidence.autonomy_demo).matched);
  assert.equal(mentor.view().canSolo,true);
  assert.equal(mentor.view().stepId,'independent_delivery');
  assert.equal(mentor.view().manual.some(topic=>topic.id==='currency'),false);
  assert.equal(mentor.help('currency').reason,'delivery_required');
  acknowledge(mentor);
  assert.equal(mentor.event('solo_delivery',{autonomous:true,demo:true,deliveryId:'d',attemptId:'a'}).reason,'invalid_event');
  assert.equal(mentor.event('solo_delivery',{autonomous:false,demo:false,deliveryId:'d',attemptId:'a'}).reason,'invalid_event');
  assert.equal(mentor.view().stepId,'independent_delivery');
});

test('currency is only metadata from a real delivery and repeated receipts do not manufacture rewards', () => {
  const events = [], mentor = reach('independent_delivery',{onChange:(_,effects)=>events.push(...effects)});
  acknowledge(mentor);
  assert.equal(mentor.event('reward_granted',{grantId:'g',amount:3,balance:13}).reason,'delivery_required');
  assert(mentor.event(...evidence.independent_delivery).matched);
  assert.equal(mentor.view().stepId,'currency');
  assert.deepEqual(mentor.view().currency,{grantId:'grant-1',amount:3,balance:13});
  const saved = mentor.snapshot();
  assert.equal(mentor.event('reward_granted',{grantId:'grant-1',amount:99,balance:999}).duplicate,true);
  assert.deepEqual(mentor.snapshot(),saved);
  mentor.help('currency'); acknowledge(mentor);
  assert.equal(mentor.snapshot().facts.rewards.length,1);
  assert(!events.some(event=>['grant','spend','create_material','change_machine'].includes(event.type)));
});

test('help during an independent attempt is read-only for receipts and evidence and returns to the action', () => {
  const mentor = reach('independent_delivery'); acknowledge(mentor);
  const before = mentor.snapshot();
  assert(mentor.help('autonomy').ok);
  const restored = M.create({state:mentor.snapshot()});
  assert.equal(restored.view().dialogue.source,'help');
  acknowledge(restored);
  assert.equal(restored.view().stepId,'independent_delivery');
  assert.deepEqual(restored.snapshot().facts,before.facts);
  assert.deepEqual(restored.snapshot().receipts,before.receipts);
  assert.equal(restored.view().helpVisible,true);
});

test('two adapted hints use simulation time, suspend during reading and never spam or complete the task', () => {
  const mentor = reach('place_table'); acknowledge(mentor);
  const paused = mentor.snapshot();
  idle(mentor,200,{active:false});
  assert.deepEqual(mentor.snapshot(),paused);
  idle(mentor,200,{active:true,reading:true});
  idle(mentor,200,{active:true,busy:true});
  assert.deepEqual(mentor.snapshot(),paused);
  idle(mentor,M.HINT_SECONDS[0]-1);
  assert.equal(mentor.view().dialogue,null);
  mentor.tick(1,{active:true});
  assert.equal(mentor.view().dialogue.source,'hint');
  assert.equal(mentor.view().hintLevel,1);
  const saved = mentor.snapshot();
  idle(mentor,300);
  assert.deepEqual(mentor.snapshot(),saved,'a visible hint does not consume idle time');
  const restored = M.create({state:saved}); acknowledge(restored);
  idle(restored,M.HINT_SECONDS[1]);
  assert.equal(restored.view().hintLevel,2);
  assert.notEqual(restored.view().dialogue.text,mentor.view().dialogue.text);
  acknowledge(restored); const done = restored.snapshot();
  idle(restored,500);
  assert.deepEqual(restored.snapshot(),done);
  assert.equal(restored.view().stepId,'place_table');
  assert(restored.hint(1).ok,'an explicit request can replay the simpler hint');
});

test('solo mode requires practice, preserves manual help and lets graduates revisit an independent attempt', () => {
  const mentor = reach('independent_delivery'); acknowledge(mentor);
  assert(mentor.solo().ok);
  const before = mentor.snapshot(); idle(mentor,500);
  assert.deepEqual(mentor.snapshot(),before);
  assert(mentor.help('conveyors').ok);
  assert.equal(mentor.view().helpVisible,true);
  const veteran = M.create({graduated:true});
  assert(veteran.solo().ok);
  assert.equal(veteran.view().stepId,'independent_delivery');
  assert.equal(veteran.snapshot().completed.length,0,'skipping a known lesson does not forge completed actions');
  assert(veteran.snapshot().skipped.includes('battery_one'));
  assert(M.validState(veteran.snapshot()));
  assert.equal(veteran.view().manual.some(topic=>topic.id==='currency'),false);
});

test('an order finishing while currency is read is retained without a second fabricated event', () => {
  const mentor = reach('independent_delivery'); acknowledge(mentor);
  mentor.event(...evidence.independent_delivery);
  assert.equal(mentor.view().stepId,'currency');
  assert(mentor.event(...evidence.finish_a).stored);
  const restored = M.create({state:mentor.snapshot()});
  acknowledge(restored);
  assert.equal(restored.view().stepId,'enter_c');
  assert(restored.snapshot().completed.includes('finish_a'));
  assert.equal(restored.snapshot().receipts.orderA.orderId,'a-1');
});

test('saved blueprints and three challenges require the matching design and distinct verified challenge identities', () => {
  const mentor = reach('deploy_blueprint'); acknowledge(mentor);
  assert.equal(mentor.event('blueprint_deployed',{blueprintId:'another-line'}).matched,false);
  assert(mentor.event(...evidence.deploy_blueprint).matched); acknowledge(mentor);
  assert.equal(mentor.view().learningComplete,true);
  assert.equal(mentor.view().optional,true);
  assert.equal(mentor.snapshot().graduated,true);
  assert.equal(mentor.event('challenge_completed',{challengeId:1,autonomous:false}).reason,'invalid_event');
  assert(mentor.event(...evidence.challenge_1).matched); acknowledge(mentor);
  assert.equal(mentor.event(...evidence.challenge_1).matched,false);
  assert.equal(mentor.view().stepId,'challenge_2');
  assert(mentor.event(...evidence.challenge_2).matched); acknowledge(mentor);
  assert(mentor.event(...evidence.challenge_3).matched);
  assert.equal(mentor.view().stepId,'graduation');
  acknowledge(mentor);
  assert.equal(mentor.view().completed,true);
  assert.equal(mentor.snapshot().graduated,true);
  assert.equal(mentor.view().helpVisible,true);
});

test('checkpoints request a physical restore and do not themselves reset the scene or mentor', () => {
  const effects = [], mentor = reach('left_conveyor',{onChange:(_,values)=>effects.push(...values)});
  const before = mentor.snapshot();
  assert.equal(mentor.replay('challenge_3').reason,'unknown_checkpoint');
  assert(mentor.replay('batteries_ready').ok);
  assert.deepEqual(mentor.snapshot(),before);
  assert.deepEqual(effects.at(-1),{type:'restore_checkpoint',checkpointId:'batteries_ready'});
  assert(effects.some(event=>event.type==='checkpoint'&&event.checkpointId==='power_ready'));
});

test('every action and pending instruction round-trips without callbacks or mutable external references', () => {
  let mentor = M.create(), iterations = 0;
  while (!mentor.view().completed) {
    assert(iterations++<100);
    acknowledge(mentor);
    if (mentor.view().completed) break;
    const fixture = copy(evidence[mentor.view().stepId]);
    mentor.event(...fixture);
    const saved = mentor.snapshot();
    assert(M.validState(saved), 'valid snapshot after '+fixture[0]);
    const before = mentor.view();
    mentor = M.create({state:saved});
    assert.deepEqual(mentor.view(),before);
    saved.stepId='garbage';
    assert.notEqual(mentor.snapshot().stepId,'garbage');
  }
  assert.equal(mentor.snapshot().completed.length,M.STEPS.length);
});

test('malformed progress, duplicate material, unknown checkpoints and dialogue indices are rejected', () => {
  const initial = M.create().snapshot();
  for (const mutate of [
    s=>s.version=99,
    s=>s.stepId='currency',
    s=>s.solo=true,
    s=>s.dialogue.index=999,
    s=>s.hints.unknown=1,
    s=>s.checkpoints.push('challenge_3'),
    s=>s.facts.batteryOne=[1,1],
    s=>s.facts.rewards=[{grantId:'g',amount:1,balance:1}],
    s=>s.pending={type:'table_placed',payload:{tableId:1}}
  ]) {
    const broken = copy(initial); mutate(broken);
    assert.equal(M.validState(broken),false);
    assert.throws(()=>M.create({state:broken}),/mentor/);
  }
});

test('labels and target selectors are adapted without writing DOM or hardcoding a keyboard layout', () => {
  const mentor = M.create({labels:{tablet:'Botón Y',primary:'Gatillo derecho'},targets:{shop:'#mission-shop'}});
  mentor.next(); mentor.next(); mentor.next();
  assert.match(mentor.view().dialogue.text,/Botón Y/);
  assert.equal(mentor.view().target.selector,'#mission-shop');
  mentor.hint(2);
  assert.match(mentor.view().dialogue.text,/Gatillo derecho/);
  const positional = M.create(mentor.snapshot(),{tablet:'T'},()=>{});
  assert(M.validState(positional.snapshot()));
});

test('destroy stops subsequent notifications and rejects actions without changing its snapshot', () => {
  const effects = [], mentor = M.create({onChange:state=>effects.push(state)});
  mentor.destroy(); const saved = mentor.snapshot();
  assert.equal(mentor.next().reason,'destroyed');
  assert.equal(mentor.help().reason,'destroyed');
  assert.equal(mentor.event(...evidence.place_table).reason,'destroyed');
  assert.equal(mentor.solo().reason,'destroyed');
  assert.equal(mentor.replay().reason,'destroyed');
  assert.deepEqual(mentor.snapshot(),saved);
  assert.equal(effects.length,0);
});
