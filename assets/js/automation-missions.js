/* Finite A/C mission ledger. Physical IDs, placement, motion and reward balances
 * remain owned by the game adapter. All reducers return an independent state. */
(function(root, factory) {
  'use strict';
  const model = factory();
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.QBitsAutomationMissions = model;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const VERSION = 1, MAX_TICK_SECONDS = .25;
  const SHAPES = Object.freeze(['cube','coupler','pyramid']);
  const CHALLENGE_PRODUCTS = Object.freeze([10,20,30]);
  const stock = (cube=0,coupler=0,pyramid=0) => ({cube,coupler,pyramid});
  const clone = value => JSON.parse(JSON.stringify(value));
  function deepFreeze(value) { if (value && typeof value === 'object') { Object.values(value).forEach(deepFreeze); Object.freeze(value); } return value; }
  const order = (id,title,product,productsPerBatch,batches,reward=null) => ({id,title,product,productsPerBatch,batches,unitsPerProduct:product === 'pair' ? 2 : 1,reward});
  const DEFINITIONS = deepFreeze({
    A:{id:'A',title:'El primer recorrido',initial:{construction:stock(208,72),productionCubes:20},
      contracts:[order('A1','El primer pedido','cube',5,4)]},
    C:{id:'C',title:'Ampliar el taller',initial:{construction:stock(376,124,40),productionCubes:60},
      contracts:[
        order('C1','Arranque','cube',10,2,{id:'C1-stock',construction:stock(10,20,20),productionCubes:0}),
        // The 60 cubes of the second supply are reserved for the final order.
        order('C2','Fabricación','pair',10,2,{id:'C2-stock',construction:stock(0,40),productionCubes:60}),
        order('C3','Ampliación','pair',10,3)
      ]}
  });
  const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const integer = (value,max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && value >= 0 && value <= max;
  const finite = value => Number.isFinite(value) && value >= 0;
  const identifier = value => typeof value === 'string' && value.length > 0 && value.length <= 160 && !/[\u0000-\u001f]/.test(value);
  const equalStock = (a,b) => object(a) && Object.keys(a).length === SHAPES.length && SHAPES.every(shape=>a[shape] === b[shape]);
  const sumStock = value => SHAPES.reduce((total,shape)=>total+value[shape],0);
  function addStock(target,addition) { for (const shape of SHAPES) target[shape] += addition[shape]; }
  function totals(definition,completedCount) {
    const construction = clone(definition.initial.construction);
    let productionAuthorized = definition.initial.productionCubes, deliveredCubes = 0;
    const grants = [];
    for (const item of definition.contracts.slice(0,completedCount)) {
      deliveredCubes += item.productsPerBatch*item.batches*item.unitsPerProduct;
      if (item.reward) { addStock(construction,item.reward.construction); productionAuthorized += item.reward.productionCubes; grants.push(item.reward.id); }
    }
    return {construction,productionAuthorized,deliveredCubes,reserveCubes:productionAuthorized-deliveredCubes,grants};
  }
  function currentGoal(state) {
    const definition = DEFINITIONS[state?.missionId]; if (!definition) return null;
    let base;
    if (state.mode === 'challenge') {
      if (!state.challenge || ![1,2,3].includes(state.challenge.level)) return null;
      base = definition.contracts.at(-1);
      const products = CHALLENGE_PRODUCTS[state.challenge.level-1];
      return {id:state.missionId+'-challenge-'+state.challenge.level,title:'Desafío '+state.challenge.level,
        product:base.product,productsPerBatch:base.productsPerBatch,batches:products/base.productsPerBatch,
        unitsPerProduct:base.unitsPerProduct,products,cubeUnits:products*base.unitsPerProduct,
        challengeLevel:state.challenge.level,loanId:state.challenge.loanId};
    }
    base = definition.contracts[state.contractIndex]; if (!base) return null;
    const products = base.productsPerBatch*base.batches;
    return {id:base.id,title:base.title,product:base.product,productsPerBatch:base.productsPerBatch,batches:base.batches,
      unitsPerProduct:base.unitsPerProduct,products,cubeUnits:products*base.unitsPerProduct};
  }
  function create(missionId) {
    const definition = DEFINITIONS[missionId]; if (!definition) throw new TypeError('Misión de automatización desconocida.');
    const initial = totals(definition,0);
    return {version:VERSION,missionId,mode:'contract',phase:'building',contractIndex:0,serial:0,
      stock:{construction:initial.construction,productionAuthorized:initial.productionAuthorized,reserveCubes:initial.reserveCubes},
      completed:[],grantedStock:[],attempt:null,challenge:null,loans:[],challengeWins:[],
      telemetry:{attempts:0,retries:0,interventions:0,helpRequests:0,activeSeconds:0,firstDeliverySeconds:null,completedRuns:0}};
  }
  function validMetrics(value) {
    return object(value) && ['activeSeconds','blockedSeconds','energyJ','frameMsSum','frameMsMax'].every(key=>finite(value[key])) && integer(value.frameCount) && value.blockedSeconds <= value.activeSeconds+.000001 && (value.frameCount !== 0 || value.frameMsSum === 0 && value.frameMsMax === 0);
  }
  function validate(state) {
    try {
      if (!object(state) || state.version !== VERSION || !DEFINITIONS[state.missionId] || !['contract','challenge'].includes(state.mode) || !['building','running','review','contract_complete','complete'].includes(state.phase)) return false;
      const definition = DEFINITIONS[state.missionId];
      if (!integer(state.contractIndex,definition.contracts.length-1) || !integer(state.serial) || !Array.isArray(state.completed) || state.completed.length > definition.contracts.length) return false;
      for (let index=0;index<state.completed.length;index++) {
        const record = state.completed[index], item = definition.contracts[index], units = item.productsPerBatch*item.batches*item.unitsPerProduct;
        if (!object(record) || record.contractId !== item.id || !identifier(record.attemptId) || record.products !== units/item.unitsPerProduct || record.cubeUnits !== units || !validMetrics(record.metrics)) return false;
      }
      const authorized = totals(definition,state.completed.length);
      if (!object(state.stock) || !equalStock(state.stock.construction,authorized.construction) || state.stock.productionAuthorized !== authorized.productionAuthorized || state.stock.reserveCubes !== authorized.reserveCubes) return false;
      if (!Array.isArray(state.grantedStock) || JSON.stringify(state.grantedStock) !== JSON.stringify(authorized.grants)) return false;
      const t = state.telemetry;
      if (!object(t) || !['attempts','retries','interventions','helpRequests','completedRuns'].every(key=>integer(t[key])) || !finite(t.activeSeconds) || t.firstDeliverySeconds !== null && !finite(t.firstDeliverySeconds) || t.attempts !== state.serial || t.completedRuns < state.completed.length) return false;
      if (!Array.isArray(state.loans) || state.loans.length > 3 || new Set(state.loans.map(entry=>entry.level)).size !== state.loans.length) return false;
      const last = definition.contracts.at(-1);
      for (const entry of state.loans) if (!object(entry) || ![1,2,3].includes(entry.level) || entry.id !== state.missionId+'-challenge-'+entry.level+'-loan' || entry.cubeUnits !== CHALLENGE_PRODUCTS[entry.level-1]*last.unitsPerProduct) return false;
      if (!Array.isArray(state.challengeWins) || state.challengeWins.length > 3 || new Set(state.challengeWins.map(entry=>entry.level)).size !== state.challengeWins.length) return false;
      for (const entry of state.challengeWins) {
        if (!object(entry) || ![1,2,3].includes(entry.level) || entry.grantId !== state.missionId+'-challenge-'+entry.level+'-first-clear' || !identifier(entry.attemptId) || !integer(entry.runs) || entry.runs < 1 || !finite(entry.bestSeconds) || !state.loans.some(loan=>loan.level===entry.level)) return false;
      }
      if (state.mode === 'challenge') {
        if (state.contractIndex !== definition.contracts.length-1) return false;
        if (state.completed.length !== definition.contracts.length || !object(state.challenge) || ![1,2,3].includes(state.challenge.level) || !state.loans.some(loan=>loan.level===state.challenge.level&&loan.id===state.challenge.loanId) || state.phase === 'contract_complete') return false;
      } else {
        if (state.challenge !== null) return false;
        if (state.phase === 'complete' && (state.completed.length !== definition.contracts.length || state.contractIndex !== definition.contracts.length-1)) return false;
        if (state.phase === 'contract_complete' && (state.completed.length !== state.contractIndex+1 || state.completed.length === definition.contracts.length)) return false;
        if (['building','running','review'].includes(state.phase) && state.completed.length !== state.contractIndex) return false;
      }
      const attempt = state.attempt, goal = currentGoal(state);
      if (attempt !== null) {
        if (!object(attempt) || !identifier(attempt.id) || attempt.id !== state.missionId+'-'+goal.id+'-attempt-'+state.serial || !integer(attempt.emittedCubes,goal.cubeUnits) || !integer(attempt.acceptedProducts,goal.products) || !Array.isArray(attempt.batches) || attempt.batches.length > goal.batches || !validMetrics(attempt.metrics) || typeof attempt.qualified !== 'boolean') return false;
        if (!attempt.batches.every(receipt=>identifier(receipt)) || new Set(attempt.batches).size !== attempt.batches.length || attempt.acceptedProducts !== attempt.batches.length*goal.productsPerBatch || attempt.acceptedProducts*goal.unitsPerProduct > attempt.emittedCubes) return false;
        if (state.phase === 'running' && !attempt.qualified || state.phase === 'review' && attempt.qualified || state.phase === 'building') return false;
        if (['contract_complete','complete'].includes(state.phase) && (attempt.acceptedProducts !== goal.products || !attempt.qualified)) return false;
      } else if (['running','review','contract_complete'].includes(state.phase) || state.mode === 'challenge' && state.phase === 'complete') return false;
      return true;
    } catch { return false; }
  }
  function snapshot(state) {
    if (!validate(state)) throw new TypeError('El estado de la misión no es válido.');
    return clone(state);
  }
  function failure(reason,message) { return {ok:false,reason,message}; }
  function event(state,type,payload = {}) {
    if (!validate(state)) return failure('invalid_state','El estado de la misión no es válido.');
    if (!object(payload)) return failure('invalid_payload','El evento no contiene datos válidos.');
    const next = clone(state), effects = [], goal = currentGoal(state), definition = DEFINITIONS[state.missionId];
    const success = extra => validate(next) ? ({ok:true,state:next,effects,...extra}) : failure('invalid_transition','La operación produciría un estado de misión inconsistente.');
    const attemptMatches = () => next.attempt && payload.attemptId === next.attempt.id;
    switch (type) {
      case 'start_attempt': {
        if (next.phase !== 'building') return failure('not_building','Prepara o reinicia el intento antes de ponerlo en marcha.');
        if (next.mode === 'contract' && next.stock.reserveCubes < goal.cubeUnits) return failure('insufficient_supply','La reserva no alcanza para el pedido completo.');
        next.serial++; next.telemetry.attempts++;
        next.attempt = {id:next.missionId+'-'+goal.id+'-attempt-'+next.serial,emittedCubes:0,acceptedProducts:0,batches:[],qualified:true,
          metrics:{activeSeconds:0,blockedSeconds:0,energyJ:0,frameMsSum:0,frameMsMax:0,frameCount:0}};
        next.phase = 'running';
        effects.push({type:'start_attempt',attemptId:next.attempt.id,goal:clone(goal),productionCubes:goal.cubeUnits,loanId:next.challenge?.loanId || null});
        return success();
      }
      case 'production_emitted': {
        if (next.phase !== 'running' || !attemptMatches()) return failure('stale_attempt','La emisión no pertenece a la ejecución activa.');
        if (!integer(payload.count,goal.cubeUnits) || payload.count < 1) return failure('invalid_count','La cantidad emitida no es válida.');
        if (next.attempt.emittedCubes+payload.count > goal.cubeUnits) return failure('supply_exhausted','La cuota de este intento ya está agotada.');
        next.attempt.emittedCubes += payload.count;
        return success();
      }
      case 'batch_accepted': {
        if (!attemptMatches()) return failure('stale_attempt','La entrega no pertenece a la ejecución activa.');
        if (!identifier(payload.receiptId)) return failure('invalid_receipt','La entrega necesita un recibo único.');
        if (next.attempt.batches.includes(payload.receiptId)) return success({duplicate:true});
        if (next.phase !== 'running' || !next.attempt.qualified) return failure('not_running','Este intento no puede acreditar más entregas.');
        if (payload.autonomous !== true) return failure('not_autonomous','El pedido requiere transporte autónomo verificado.');
        if (payload.product !== goal.product || payload.products !== goal.productsPerBatch) return failure('wrong_batch','El producto o la cantidad de esta tanda no coincide con el pedido.');
        const products = next.attempt.acceptedProducts+payload.products;
        if (products > goal.products) return failure('too_many_products','El pedido ya contiene todas sus unidades.');
        if (products*goal.unitsPerProduct > next.attempt.emittedCubes) return failure('unissued_material','La entrega contiene más materia de la emitida en este intento.');
        const first = next.attempt.acceptedProducts === 0;
        next.attempt.acceptedProducts = products; next.attempt.batches.push(payload.receiptId);
        effects.push({type:'batch_accepted',attemptId:next.attempt.id,receiptId:payload.receiptId,products:payload.products,product:goal.product,challenge:next.mode==='challenge'});
        if (first) {
          if (next.telemetry.firstDeliverySeconds === null) next.telemetry.firstDeliverySeconds = next.telemetry.activeSeconds;
          effects.push({type:'first_delivery',attemptId:next.attempt.id,receiptId:payload.receiptId,challenge:next.mode==='challenge'});
        }
        if (products !== goal.products) return success();
        next.telemetry.completedRuns++;
        if (next.mode === 'challenge') {
          const level = next.challenge.level;
          let win = next.challengeWins.find(entry=>entry.level===level);
          if (!win) {
            win = {level,grantId:next.missionId+'-challenge-'+level+'-first-clear',attemptId:next.attempt.id,runs:1,bestSeconds:next.attempt.metrics.activeSeconds};
            next.challengeWins.push(win);
            effects.push({type:'challenge_first_clear',grantId:win.grantId,level,products:goal.products,cubeUnits:goal.cubeUnits});
          } else { win.runs++; win.bestSeconds = Math.min(win.bestSeconds,next.attempt.metrics.activeSeconds); }
          next.phase = 'complete';
          effects.push({type:'challenge_completed',level,attemptId:next.attempt.id,loanId:next.challenge.loanId});
          return success();
        }
        const contract = definition.contracts[next.contractIndex];
        next.completed.push({contractId:contract.id,attemptId:next.attempt.id,products:goal.products,cubeUnits:goal.cubeUnits,metrics:clone(next.attempt.metrics)});
        next.stock.reserveCubes -= goal.cubeUnits;
        if (contract.reward) {
          const grant = contract.reward;
          addStock(next.stock.construction,grant.construction);
          next.stock.productionAuthorized += grant.productionCubes; next.stock.reserveCubes += grant.productionCubes;
          next.grantedStock.push(grant.id);
          effects.push({type:'grant_stock',grantId:grant.id,construction:clone(grant.construction),productionCubes:grant.productionCubes,pieces:sumStock(grant.construction)+grant.productionCubes});
        }
        next.phase = next.completed.length === definition.contracts.length ? 'complete' : 'contract_complete';
        effects.push({type:'contract_completed',contractId:contract.id,attemptId:next.attempt.id,missionComplete:next.phase==='complete'});
        return success();
      }
      case 'tick': {
        if (!Number.isFinite(payload.dt) || payload.dt < 0 || payload.dt > MAX_TICK_SECONDS) return failure('invalid_delta','El reloj debe avanzar con pasos de simulación de hasta 0,25 s.');
        if (payload.active !== true || next.phase !== 'running' || payload.dt === 0) return success();
        if (payload.energyJ !== undefined && !finite(payload.energyJ) || payload.frameMs !== undefined && (!finite(payload.frameMs) || payload.frameMs > 60000)) return failure('invalid_metrics','La muestra de rendimiento no es válida.');
        const metrics = next.attempt.metrics;
        metrics.activeSeconds += payload.dt; next.telemetry.activeSeconds += payload.dt;
        if (payload.blocked === true) metrics.blockedSeconds += payload.dt;
        if (payload.energyJ !== undefined) metrics.energyJ += payload.energyJ;
        if (payload.frameMs !== undefined) { metrics.frameCount++; metrics.frameMsSum += payload.frameMs; metrics.frameMsMax = Math.max(metrics.frameMsMax,payload.frameMs); }
        return success();
      }
      case 'help_requested': next.telemetry.helpRequests++; return success();
      case 'intervention': {
        if (next.phase !== 'running') return success({ignored:true});
        if (payload.attemptId !== undefined && !attemptMatches()) return failure('stale_attempt','La intervención pertenece a otro intento.');
        next.attempt.qualified = false; next.phase = 'review'; next.telemetry.interventions++;
        effects.push({type:'attempt_invalidated',attemptId:next.attempt.id}); return success();
      }
      case 'retry_attempt': case 'stop_attempt': {
        if (!['running','review'].includes(next.phase) || !next.attempt) return failure('no_retryable_attempt','No hay un intento pendiente que restaurar.');
        const previous = next.attempt.id;
        next.phase = 'building'; next.attempt = null; next.telemetry.retries++;
        effects.push({type:'restore_attempt',attemptId:previous,goal:clone(goal),productionCubes:goal.cubeUnits,loanId:next.challenge?.loanId || null});
        return success();
      }
      case 'next_contract': {
        if (next.mode !== 'contract' || next.phase !== 'contract_complete' || next.contractIndex+1 >= definition.contracts.length) return failure('no_next_contract','El siguiente contrato aún no está disponible.');
        next.contractIndex++; next.attempt = null; next.phase = 'building';
        effects.push({type:'contract_ready',contractId:definition.contracts[next.contractIndex].id}); return success();
      }
      case 'start_challenge': {
        if (state.completed.length !== definition.contracts.length || !['complete','building'].includes(next.phase) || next.mode==='contract'&&next.phase!=='complete') return failure('mission_incomplete','Completa el pedido principal antes de elegir un desafío.');
        if (![1,2,3].includes(payload.level)) return failure('invalid_challenge','Elige uno de los tres desafíos.');
        if (next.challenge && next.challenge.level !== payload.level) effects.push({type:'return_loan',loanId:next.challenge.loanId});
        const level = payload.level, loanId = next.missionId+'-challenge-'+level+'-loan';
        let loan = next.loans.find(entry=>entry.level===level);
        if (!loan) {
          loan = {id:loanId,level,cubeUnits:CHALLENGE_PRODUCTS[level-1]*definition.contracts.at(-1).unitsPerProduct};
          next.loans.push(loan); effects.push({type:'prepare_loan',loanId,cubeUnits:loan.cubeUnits});
        } else effects.push({type:'restore_loan',loanId,cubeUnits:loan.cubeUnits});
        next.mode = 'challenge'; next.phase = 'building'; next.attempt = null; next.challenge = {level,loanId};
        effects.push({type:'challenge_ready',level,goal:currentGoal(next)}); return success();
      }
      case 'leave_challenge': {
        if (next.mode !== 'challenge') return failure('not_in_challenge','No hay un desafío activo.');
        effects.push({type:'return_loan',loanId:next.challenge.loanId,attemptId:next.attempt?.id || null});
        next.mode = 'contract'; next.phase = 'complete'; next.attempt = null; next.challenge = null;
        return success();
      }
      default: return failure('unknown_event','Evento de misión desconocido.');
    }
  }
  return Object.freeze({VERSION,MAX_TICK_SECONDS,SHAPES,CHALLENGE_PRODUCTS,DEFINITIONS,create,snapshot,validate,event,currentGoal,
    stockPieceCount:sumStock});
});
