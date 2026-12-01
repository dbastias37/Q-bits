const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../assets/js/automation-missions.js');
const clone = value => JSON.parse(JSON.stringify(value));
function send(state,type,payload={}) {
  const before = clone(state), result = M.event(state,type,payload);
  assert.deepEqual(state,before,'reducers must not mutate the caller on '+type);
  assert(result.ok,result.reason+' on '+type);
  assert(M.validate(result.state),'the result must validate after '+type);
  return result;
}
function start(state) { return send(state,'start_attempt').state; }
function emitted(state,count=M.currentGoal(state).cubeUnits) {
  return send(state,'production_emitted',{attemptId:state.attempt.id,count}).state;
}
function batch(state,receiptId='batch-'+state.attempt.batches.length) {
  const goal=M.currentGoal(state);
  return send(state,'batch_accepted',{attemptId:state.attempt.id,receiptId,products:goal.productsPerBatch,product:goal.product,autonomous:true});
}
function fulfill(state) {
  const effects=[];
  if(state.phase==='building')state=start(state);
  state=emitted(state);
  state=send(state,'tick',{dt:.25,active:true,energyJ:1,frameMs:16}).state;
  const batches=M.currentGoal(state).batches;
  for(let i=0;i<batches;i++){
    const result=batch(state); state=result.state; effects.push(...result.effects);
  }
  return {state,effects};
}
function completeMission(id) {
  let state=M.create(id),result;
  while(state.phase!=='complete'){
    result=fulfill(state);state=result.state;
    if(state.phase==='contract_complete')state=send(state,'next_contract').state;
  }
  return state;
}
function rejected(state,type,payload,reason) {
  const before=clone(state),result=M.event(state,type,payload);
  assert.equal(result.ok,false);
  if(reason)assert.equal(result.reason,reason);
  assert.deepEqual(state,before);
  return result;
}

test('A and C define physical stock counts separately from production cube units',()=>{
  const a=M.create('A'),c=M.create('C');
  assert.equal(M.stockPieceCount(a.stock.construction)+a.stock.productionAuthorized,300);
  assert.deepEqual(a.stock.construction,{cube:208,coupler:72,pyramid:0});
  assert.equal(M.stockPieceCount(c.stock.construction)+c.stock.productionAuthorized,600);
  assert.deepEqual(c.stock.construction,{cube:376,coupler:124,pyramid:40});
  assert.deepEqual(M.DEFINITIONS.C.contracts.map(order=>[order.batches,order.productsPerBatch,order.unitsPerProduct]),[[2,10,1],[2,10,2],[3,10,2]]);
  assert.throws(()=>M.create('B'),/desconocida/);
});

test('start, finite emissions and four exact autonomous batches complete A once',()=>{
  let state=M.create('A');
  rejected(state,'batch_accepted',{attemptId:'none',receiptId:'fake',products:5,product:'cube',autonomous:true},'stale_attempt');
  const result=fulfill(state); state=result.state;
  assert.equal(state.phase,'complete');
  assert.equal(state.attempt.emittedCubes,20);
  assert.equal(state.attempt.acceptedProducts,20);
  assert.equal(state.completed.length,1);
  assert.equal(state.stock.reserveCubes,0);
  assert.equal(result.effects.filter(effect=>effect.type==='first_delivery').length,1);
  assert.equal(result.effects.filter(effect=>effect.type==='contract_completed').length,1);
  const again=batch(state,'batch-3');
  assert.equal(again.duplicate,true);
  assert.deepEqual(again.state,state);
  assert.deepEqual(again.effects,[]);
  rejected(state,'retry_attempt',{},'no_retryable_attempt');
  rejected(state,'next_contract',{},'no_next_contract');
});

test('emission quotas and batch validation reject wrong material, quantities and manual deliveries',()=>{
  let state=start(M.create('A'));
  rejected(state,'production_emitted',{attemptId:state.attempt.id,count:21},'invalid_count');
  state=emitted(state,4);
  rejected(state,'batch_accepted',{attemptId:state.attempt.id,receiptId:'b1',products:5,product:'cube',autonomous:true},'unissued_material');
  state=emitted(state,1);
  for(const payload of [
    {products:4,product:'cube',autonomous:true},
    {products:5,product:'pair',autonomous:true},
    {products:5,product:'cube',autonomous:false}
  ])rejected(state,'batch_accepted',{attemptId:state.attempt.id,receiptId:'b1',...payload});
  state=batch(state,'b1').state;
  assert.equal(state.attempt.acceptedProducts,5);
  state=emitted(state,15);
  rejected(state,'production_emitted',{attemptId:state.attempt.id,count:1},'supply_exhausted');
});

test('C grants exactly 50 and 100 pieces once and reserves the second grant cubes for the final recipe',()=>{
  let state=M.create('C');
  let result=fulfill(state);state=result.state;
  const first=result.effects.find(effect=>effect.type==='grant_stock');
  assert.deepEqual(first,{type:'grant_stock',grantId:'C1-stock',construction:{cube:10,coupler:20,pyramid:20},productionCubes:0,pieces:50});
  assert.equal(state.stock.reserveCubes,40);
  assert.deepEqual(state.stock.construction,{cube:386,coupler:144,pyramid:60});
  state=send(state,'next_contract').state;
  assert.equal(M.currentGoal(state).cubeUnits,40);
  result=fulfill(state);state=result.state;
  const second=result.effects.find(effect=>effect.type==='grant_stock');
  assert.deepEqual(second,{type:'grant_stock',grantId:'C2-stock',construction:{cube:0,coupler:40,pyramid:0},productionCubes:60,pieces:100});
  assert.equal(state.stock.reserveCubes,60);
  assert.equal(state.stock.productionAuthorized,120);
  assert.deepEqual(state.stock.construction,{cube:386,coupler:184,pyramid:60});
  assert.deepEqual(state.grantedStock,['C1-stock','C2-stock']);
  state=send(state,'next_contract').state;
  result=fulfill(state);state=result.state;
  assert.equal(state.phase,'complete');
  assert.equal(state.stock.reserveCubes,0);
  assert.equal(state.completed.reduce((sum,item)=>sum+item.cubeUnits,0),120);
  assert.equal(M.stockPieceCount(state.stock.construction),630);
  assert.equal(M.stockPieceCount(state.stock.construction)+state.stock.productionAuthorized,750);
  assert.equal(result.effects.some(effect=>effect.type==='grant_stock'),false);
});

test('a joined pair consumes two emitted cube units, not one physical output body',()=>{
  let state=fulfill(M.create('C')).state;
  state=send(state,'next_contract').state;state=start(state);state=emitted(state,10);
  rejected(state,'batch_accepted',{attemptId:state.attempt.id,receiptId:'b1',products:10,product:'pair',autonomous:true},'unissued_material');
  state=emitted(state,10);state=batch(state,'b1').state;
  assert.equal(state.attempt.acceptedProducts,10);
  assert.equal(state.attempt.emittedCubes,20);
});

test('retry removes partial deliveries and restores the same quota without duplicating earlier contract grants',()=>{
  let state=fulfill(M.create('C')).state;
  state=send(state,'next_contract').state;state=start(state);state=emitted(state,20);state=batch(state,'partial').state;
  const beforeStock=clone(state.stock),oldAttempt=state.attempt.id;
  state=send(state,'intervention',{attemptId:oldAttempt}).state;
  assert.equal(state.phase,'review');
  rejected(state,'batch_accepted',{attemptId:oldAttempt,receiptId:'cannot',products:10,product:'pair',autonomous:true},'not_running');
  const reset=send(state,'retry_attempt');state=reset.state;
  assert.equal(state.phase,'building');
  assert.equal(state.attempt,null);
  assert.deepEqual(state.stock,beforeStock);
  assert.deepEqual(state.grantedStock,['C1-stock']);
  assert.equal(reset.effects[0].type,'restore_attempt');
  assert.equal(reset.effects[0].productionCubes,40);
  assert.equal(reset.effects.some(effect=>/grant|loan/.test(effect.type)),false);
  state=start(state);
  assert.notEqual(state.attempt.id,oldAttempt);
  rejected(state,'production_emitted',{attemptId:oldAttempt,count:1},'stale_attempt');
  rejected(state,'batch_accepted',{attemptId:oldAttempt,receiptId:'partial',products:10,product:'pair',autonomous:true},'stale_attempt');
  assert.equal(state.attempt.acceptedProducts,0);
});

test('reading help and paused clocks preserve autonomy, while applied interventions invalidate only the active attempt',()=>{
  let state=start(M.create('A'));
  state=send(state,'tick',{dt:.25,active:true,blocked:true,energyJ:2,frameMs:11}).state;
  const metrics=clone(state.attempt.metrics);
  state=send(state,'help_requested').state;
  assert.equal(state.attempt.qualified,true);
  assert.equal(state.telemetry.helpRequests,1);
  for(let i=0;i<4;i++)state=send(state,'tick',{dt:.25,active:false,energyJ:99,frameMs:999}).state;
  assert.deepEqual(state.attempt.metrics,metrics);
  rejected(state,'tick',{dt:30,active:true},'invalid_delta');
  rejected(state,'tick',{dt:.05,active:true,energyJ:-1},'invalid_metrics');
  state=send(state,'intervention',{attemptId:state.attempt.id}).state;
  assert.equal(state.phase,'review');
  assert.equal(state.telemetry.interventions,1);
  const stopped=clone(state.attempt.metrics);
  state=send(state,'tick',{dt:.25,active:true}).state;
  assert.deepEqual(state.attempt.metrics,stopped);
});

test('stalls and elapsed time cannot stand in for a productive delivery',()=>{
  let state=start(M.create('A'));
  for(let i=0;i<100;i++)state=send(state,'tick',{dt:.25,active:true,blocked:true}).state;
  assert.equal(state.phase,'running');
  assert.equal(state.attempt.acceptedProducts,0);
  assert.equal(state.attempt.metrics.activeSeconds,25);
  assert.equal(state.attempt.metrics.blockedSeconds,25);
  assert.equal(state.telemetry.firstDeliverySeconds,null);
});

test('challenges are opt-in after the main mission and use the final recipe at 10, 20 and 30 products',()=>{
  rejected(M.create('A'),'start_challenge',{level:1},'mission_incomplete');
  for(const missionId of ['A','C']){
    let state=completeMission(missionId);
    assert.equal(state.mode,'contract');
    assert.equal(state.challenge,null);
    for(const level of [1,2,3]){
      state=send(state,'start_challenge',{level}).state;
      const goal=M.currentGoal(state);
      assert.equal(goal.products,level*10);
      assert.equal(goal.product,missionId==='A'?'cube':'pair');
      assert.equal(goal.cubeUnits,level*10*(missionId==='A'?1:2));
      assert.equal(state.phase,'building','choosing a challenge does not start its physical pipeline');
      state=send(state,'leave_challenge').state;
    }
  }
});

test('reusable challenge loans never enter normal stock and first-clear rewards use stable keys once',()=>{
  let state=completeMission('C'),baseStock=clone(state.stock);
  let result=send(state,'start_challenge',{level:1});state=result.state;
  assert.equal(result.effects.filter(effect=>effect.type==='prepare_loan').length,1);
  assert.equal(result.effects.find(effect=>effect.type==='prepare_loan').cubeUnits,20);
  result=fulfill(state);state=result.state;
  const reward=result.effects.find(effect=>effect.type==='challenge_first_clear');
  assert.deepEqual(reward,{type:'challenge_first_clear',grantId:'C-challenge-1-first-clear',level:1,products:10,cubeUnits:20});
  assert.deepEqual(state.stock,baseStock);
  result=send(state,'start_challenge',{level:1});state=result.state;
  assert.equal(result.effects.some(effect=>effect.type==='prepare_loan'),false);
  assert(result.effects.some(effect=>effect.type==='restore_loan'));
  result=fulfill(state);state=result.state;
  assert.equal(result.effects.some(effect=>effect.type==='challenge_first_clear'),false);
  assert.equal(state.challengeWins[0].runs,2);
  assert.equal(state.loans.length,1);
  assert.deepEqual(state.stock,baseStock);
  assert.equal('balance' in state,false);
  assert.equal(JSON.stringify(state).includes('dodeca'),false);
});

test('a challenge retry returns its existing loan without resetting first-clear history or completed contracts',()=>{
  let state=completeMission('A');state=send(state,'start_challenge',{level:2}).state;
  state=fulfill(state).state;
  state=send(state,'start_challenge',{level:2}).state;state=start(state);state=emitted(state,5);state=batch(state).state;
  const wins=clone(state.challengeWins),completed=clone(state.completed),loans=clone(state.loans);
  const reset=send(state,'retry_attempt');state=reset.state;
  assert.equal(reset.effects[0].loanId,'A-challenge-2-loan');
  assert.equal(reset.effects.some(effect=>effect.type==='prepare_loan'||effect.type==='challenge_first_clear'),false);
  assert.deepEqual(state.challengeWins,wins);assert.deepEqual(state.completed,completed);assert.deepEqual(state.loans,loans);
  assert.equal(state.phase,'building');
});

test('leaving an active challenge returns its loan and preserves the finished mission',()=>{
  let state=completeMission('C');state=send(state,'start_challenge',{level:3}).state;state=start(state);state=emitted(state,30);
  const stock=clone(state.stock),id=state.attempt.id,result=send(state,'leave_challenge');state=result.state;
  assert.equal(state.phase,'complete');assert.equal(state.mode,'contract');assert.equal(state.attempt,null);
  assert.deepEqual(state.stock,stock);assert.equal(state.completed.length,3);
  assert.deepEqual(result.effects,[{type:'return_loan',loanId:'C-challenge-3-loan',attemptId:id}]);
});

test('snapshots restore active quotas, receipts and metrics without mutable sharing',()=>{
  let state=start(M.create('A'));state=emitted(state,10);state=batch(state,'first').state;
  state=send(state,'tick',{dt:.125,active:true,frameMs:25}).state;
  const saved=M.snapshot(state),restored=M.snapshot(saved);
  saved.attempt.batches.push('forged');saved.stock.construction.cube=0;
  assert(M.validate(restored));assert.equal(restored.attempt.batches.length,1);
  assert.equal(restored.attempt.metrics.frameMsMax,25);
  const duplicate=batch(restored,'first');assert.equal(duplicate.duplicate,true);
});

test('invalid stocks, duplicated receipts, future grants and broken loans are rejected',()=>{
  const running=emitted(start(M.create('A')),10);
  for(const mutate of [
    s=>s.stock.reserveCubes++,
    s=>s.stock.construction.cube++,
    s=>s.stock.productionAuthorized++,
    s=>s.grantedStock.push('C1-stock'),
    s=>s.attempt.acceptedProducts=100,
    s=>{s.attempt.batches=['same','same'];s.attempt.acceptedProducts=10;},
    s=>s.attempt.metrics.blockedSeconds=10,
    s=>s.mode='challenge',
    s=>s.phase='complete',
    s=>s.telemetry.attempts=900
  ]){
    const broken=clone(running);mutate(broken);
    assert.equal(M.validate(broken),false);
    assert.throws(()=>M.snapshot(broken),/válido/);
    assert.equal(M.event(broken,'tick',{dt:.05,active:true}).reason,'invalid_state');
  }
  let challenge=completeMission('C');challenge=send(challenge,'start_challenge',{level:1}).state;
  challenge.loans[0].cubeUnits=999;
  assert.equal(M.validate(challenge),false);
});
