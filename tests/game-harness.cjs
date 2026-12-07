// Headless logic harness: real game/Cannon code, DOM and GPU calls are stubs.
// This cannot validate pixels, shader compilation, real audio or browser input.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
let contactModule;
module.exports = function createGame(options = {}) {
  const root = path.join(__dirname, '..');
  let nextBuffer = 0, nextFrame = 0, seed = 731, nextTimer=0, timerTime=0;
  const buffers = new Set(), frames = new Map(), elements = new Map(), timers=new Map();
  function events(target) {
    const listeners = new Map();
    target.addEventListener = (type, callback, options = {}) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push({callback, once:options?.once === true});
    };
    target.removeEventListener = (type, callback) => {
      listeners.set(type, (listeners.get(type) || []).filter(item => item.callback !== callback));
    };
    target.dispatchEvent = event => {
      event.target ||= target;event.currentTarget = target;
      event.preventDefault ||= function(){this.defaultPrevented=true;};
      event.stopPropagation ||= function(){};
      for (const item of [...(listeners.get(event.type) || [])]) {
        if(item.once)target.removeEventListener(event.type,item.callback);
        item.callback.call(target,event);
      }
      return !event.defaultPrevented;
    };
    return target;
  }
  const gl = options.gl || new Proxy({
    getShaderParameter: () => true, getProgramParameter: () => true,
    getAttribLocation: () => 0, getUniformLocation: () => 0,
    createBuffer: () => { buffers.add(++nextBuffer); return nextBuffer; },
    deleteBuffer: id => buffers.delete(id), createShader: () => ({}), createProgram: () => ({}),
    isContextLost: () => false
  }, { get: (o, key) => key in o ? o[key] : /^[A-Z_]+$/.test(key) ? 0 : () => {} });
  const canvas2d = new Proxy({}, { get: (target,key) => key in target ? target[key] : () => {} });
  function element(key = '') {
    if (elements.has(key)) return elements.get(key);
    if(key.startsWith('#')){
      const created=[...elements.values()].reverse().find(el=>el.id===key.slice(1));
      if(created)return created;
    }
    const attributes = new Map(), classes = new Set();
    const el = events({
      id: key, style: { setProperty() {} }, dataset: {},
      classList: { add(...names){names.forEach(name=>classes.add(name));}, remove(...names){names.forEach(name=>classes.delete(name));}, contains:name=>classes.has(name), toggle(name,force){const enabled=force??!classes.has(name);if(enabled)classes.add(name);else classes.delete(name);return enabled;} }, value: 1, hidden: true,
      checked: false, clientWidth: 1280, clientHeight: 720, offsetWidth: 150, offsetHeight: 30,
      get options(){return this.children;}, children: [], getContext: type => type==='2d'?canvas2d:type==='webgl2'&&!options.webgl2?null:gl,
      setAttribute(name,value) { attributes.set(name,String(value)); }, getAttribute:name=>attributes.get(name)??null,
      removeAttribute(name) { attributes.delete(name); },
      append(...items) { for(const item of items)this.appendChild(item); },
      appendChild(item) { item.parentNode?.removeChild(item);this.children.push(item);item.parentNode=this;return item; },
      removeChild(item) { const at=this.children.indexOf(item);if(at>=0)this.children.splice(at,1);item.parentNode=null;return item; },
      replaceChildren(...items) { for(const item of this.children)item.parentNode=null;this.children=[];this.append(...items); },
      remove() { this.parentNode?.removeChild(this); }, focus() {}, blur() {},
      click() { if(!this.disabled)this.dispatchEvent({type:'click'}); },
      querySelector: query => element(/^#[\w-]+$/.test(query)?query:key+' '+query), querySelectorAll: () => [],
      contains: () => false, matches: () => false, closest: () => null,
      getBoundingClientRect: () => ({ x: 0, y: 0, left: 0, top: 0, right: 1280, bottom: 720, width: 1280, height: 720 })
    });
    elements.set(key, el); return el;
  }
  const document = events({
    querySelector: element, querySelectorAll: () => [], getElementById: id => element('#' + id),
    createElement: tag => element(tag + ' ' + elements.size),
    createElementNS: (_, tag) => element(tag + ' ' + elements.size),
    body: element('body'), documentElement: element('html'),
    hidden: false, activeElement: null, pointerLockElement: null,
    exitPointerLock(){this.pointerLockElement=null;this.dispatchEvent({type:'pointerlockchange'});}
  });
  const seededMath = Object.create(Math);
  seededMath.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const sandbox = events({
    console, document, navigator: { userAgent: 'logic-test' }, performance, URL, Blob,
    Float32Array, Int32Array, Uint32Array, Uint16Array, Uint8Array, ArrayBuffer, Map, Set,
    Math: seededMath, JSON, Promise, localStorage: options.storage || { getItem: () => null, setItem() {} },
    requestAnimationFrame(fn) { frames.set(++nextFrame, fn); return nextFrame; },
    cancelAnimationFrame(id) { frames.delete(id); },
    setTimeout(fn,delay=0,...args) { const id=++nextTimer;timers.set(id,{at:timerTime+Math.max(0,delay),fn,args});return id; },
    clearTimeout(id) { timers.delete(id); }, setInterval() {}, clearInterval() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1
  });
  sandbox.window = sandbox; sandbox.self = sandbox;
  if(options.uiAudio)sandbox.QBitsUIAudio=options.uiAudio;
  if(options.physics)sandbox.QBitsPhysics=options.physics;
  if(options.contactWasm!==false){
    contactModule ||= new WebAssembly.Module(fs.readFileSync(path.join(root,'assets/physics/contact-sweep.wasm')));
    sandbox.QBitsContactModule=contactModule;
  }
  vm.createContext(sandbox);
  let scripts;
  const gameFile = path.join(root, 'assets/js/game.js');
  if (fs.existsSync(gameFile)) {
    const wheelFile=path.join(root,'assets/js/radial-menu.js');
    scripts = [fs.readFileSync(path.join(root, 'assets/js/cannon.min.js'), 'utf8'),
      ...(fs.existsSync(wheelFile)?[fs.readFileSync(wheelFile,'utf8')]:[]), fs.readFileSync(path.join(root,'assets/js/rotor-power.js'),'utf8'), fs.readFileSync(path.join(root,'assets/js/campaign-reconfiguration.js'),'utf8'), fs.readFileSync(path.join(root,'assets/js/progression.js'),'utf8'), fs.readFileSync(path.join(root,'assets/js/campaign-automation.js'),'utf8'), fs.readFileSync(path.join(root,'assets/js/campaign-production.js'),'utf8'), fs.readFileSync(path.join(root,'assets/js/workshop.js'),'utf8'), fs.readFileSync(path.join(root,'assets/js/contact-sensors.js'),'utf8'), ...['furniture-models','charging-rack','linear-rail','tablet-model','tablet-view','context-menu','mechanism-directory','reservoir-model','organizers','families','families-ui','workshop-panel','robot-arm-panel','conveyor-panel','assembler','servo-panel','battery-liquid','propeller-power','route-geometry','trajectory-model','trajectory-drive','trajectory-controller','trajectory-runtime','trajectory-panel','diagnostics','play-benchmark','touch-navigation'].filter(n=>fs.existsSync(path.join(root,'assets/js/'+n+'.js'))).map(n=>fs.readFileSync(path.join(root,'assets/js/'+n+'.js'),'utf8')), ...['controls','subtitles','dialogue-timing','guide-audio','footsteps','join-audio','selection-hud','preferences','graphics','culling','settings'].map(n=>fs.readFileSync(path.join(root,'assets/js/'+n+'.js'),'utf8')), fs.readFileSync(gameFile, 'utf8')];
  } else {
    scripts = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  }
  if (fs.existsSync(gameFile)) scripts.splice(scripts.length-1,0,...['crawler-track','tread-press','campaign-supply','factory-passage','mentor-tutorial','automation-missions','mission-workshop','mission-workshop-panel','tablet-store','lab-room','ceiling-feeder','delivery-hub','dodecahedron-fx','mineral-farm','pneumatic-tubes','tube-planner','inventory-view','save-games'].map(name=>fs.readFileSync(path.join(root,'assets/js/'+name+'.js'),'utf8')));
  const hook = `window.__testGame={
    getFactoryPlant:()=>factoryPlant,batteryFlights,startBatteryService,openFactoryPlant,playFactoryPlant,pauseFactoryPlant,leaveFactoryPlant,
    presses,pressPreview,pressInstall,pressLoad,pressControl,takePressWinch,stowWinch,dropWinch,looseWinches,gripWinch,takePocketWinch,aimLooseWinch,tickLooseWinches,getHeldWinch:()=>heldWinch,pressUse,pressDraw,farmWallHit,
    crawlerTracks,crawlerOwners,crawlerCommand,crawlerExpand,crawlerLayout,crawlerAdd,crawlerClose,crawlerRelease,crawlerChoices,crawlerChassisRecipe,crawlerFrame,crawlerMenuItem,openCrawlerEditor,closeCrawlerEditor,crawlerStep,drawCrawlerTracks,getCrawlerEditor:()=>crawlerEditor, getPocket:()=>playerPocket,farmPocketReceiveQbit,
    railGuides,railCars,railCarFor,railGuideFor,railFrame,railSet,railCommand,railLoad,railDock,railUndock,railStand,railExtend,railSplit,railMountCandidates,railMountSnap,railUnmount,railWorkshopMake,railMenu,railSettingsMenu,railTick,restoreLabCargo,deleteCargo,
    chargingRacks,rackGroups,createChargingRack,rackInsert,rackStartEject,rackEject,rackUpgrade,rackInteraction,aimChargingRack,drawChargingRacks,rackPowerStatus,
    tubeInstall,tubeBuyLot,tubeTick,tubeAim,tubeDraw,tubeOpenPlanner,tubeLines,tubeSnapshot,tubeRestore,tubeClear,tubeCandidate,tubeRidePose,
    openTabletStore,storeSnapshot,buyStoreOffer,storePackedItem,
    ...(typeof directoryInstances==='function'?{directoryInstances,directoryRoomView,refreshDirectory,runDirectoryCommand}:{}),
    ...(typeof farmWallPreview==='function'?{farmWallPreview,farmDesignateWall,farmWallPoint}:{}),
    ...(typeof farmWallInsertWorker==='function'?{farmWallInsertWorker,farmWallDock,farmWallCollect,farmWallSetAutomatic}:{}),
    ...(typeof farmPocketSelect==='function'?{farmPocketSelect,farmPocketPrepareMechanism,farmPocketReceiveOre}:{}),
    ...(typeof farmPickupPose==='function'?{farmPickupPose,farmPickupFlights}:{}),
    ...(typeof transferStorage==='function'?{transferStorage,openStorage,farmPocketRender,storeWorldFamily}:{}),
    cancelUnitCreation,
    farmCameraView,farmBeginZone,farmBeginStation,farmUpgrade,farmSelectOre,farmHandMove,farmReserved,farmBeds,getFarmZone:()=>mineralZone,
    farmBegin,farmDesignate,farmChooseOrder,farmTick,farmPick,farmDrop,farmSell,farmDeposit,farmStartCycle,farmMenu,farmHit,farmMouse,farmDraw,farmTrayPoint,farmLocked,farmWithdraw,runNavigationJobs,getFarm:()=>mineralFarm,getFarmWork:()=>farmWork,getFarmFormation:()=>farmFormation,getFarmHand:()=>farmHand,feederPlacementIssue,newHubTray,dispatchHubLoad,missionInitShop,missionCheckpoint,missionGoal,missionNextContract,missionStartChallenge,missionLeaveChallenge,missionStorePlan,missionRememberPlan,missionLedgerEvent,missionConfigureOrder,missionProductForSource,missionConfirmShelf,missionPrice,missionEquipment,missionTrackStalls,missionDeactivate,missionAttachMentor,missionRender,
    enterAutomationMission,missionSnapshot,missionRequestMaterial,missionInventory,missionPrepare,missionConfirmPlacement,missionCanPrepare,missionRecipe,missionStartAttempt,missionStopAttempt,missionRestoreCheckpoint,missionRestoreSnapshot,missionSave,missionTick,missionStartDemo,missionRepeatSolo,missionInitUI,missionHubIssue,missionReward,missionDelivered,missionEmit,missionObserve,missionCompleteBuilds,selectConveyorLine,conveyorWholeLineSelected,drawSelectedConveyorArrows,
    getMission:()=>automationMission,getMentor:()=>missionMentor,getMissionShop:()=>missionShop,getMissionPending:()=>missionPending,
    room,configureRoom,roomWalls,
    ...(typeof hubTrays==='undefined'?{}:{hubTrays,createHubTray,updateHubPlacement,startHubOrder,resetHubOrder,hubLoad,hubInspect,toggleHubTray,tickDeliveryHub,drawDeliveryHub,aimHub,openHubMenu,hubProducts,hubRecordSignature,hubLiveSignature,restoreDeliveryHub,serializeDeliveryHub,applyHubProductMaterial}),
    ceilingFeeders,feederDrops,createCeilingFeeder,configureFeeder,removeCeilingFeeder,tickCeilingFeeders,serializeCeilingFeeders,aimCeilingFeeder,drawCeilingFeeders,
    assemblerBlueprintTemplate,assemblerStations,assemblerAt,assemblerAction,assemblerForward,assemblerReverse,assemblerPlanRecipe,installAssemblerPlans,assemblerPocket,assemblerChamber,assemblerFeed,assemblerStatus,assemblerOriginals,extendAssembler,showAssemblerMenu,updateAssemblerPanel,tabletMechanism,
    cutterRuns,defaultCutterConfig,validCutterConfig,cutterBlueprintTemplate,canAdaptCutter,adaptCutter,cutterPose,cutterBeam,cutterInputPlan,cutterOutputPoses,setCutterEnabled,tickCutters,showCutterMenu,drawCutters,gameBatteryCapacity,
    beginOpeningSupply,tickOpeningSupply,requestOpeningCompanion,returnOpeningCompanion,recoverOpeningCompanion,openingDestinations,openingStableAt,openingSupply,openingPayload,openingOwnsPart,hideStoryDialogue,beginFactoryPassage,tickFactoryPassage,finishCampaignLevel,storyOnGrab,openingResetPrompt,showLevelSelector,openingProtected,inputLabel,modalReadingActive,guideNarrationPaused,openFloorOrders,connectMenu,passagePayload,openingFloorHeight,drawFactoryPassage,requestOpeningCompanion,readyQuestion,
    getTrajectorySystem,trajectoryPanelSnapshot,trajectoryPanelAction,openTrajectoryPanel,closeTrajectoryPanel,trajectoryWorldClick,finishTrajectoryDraft,cancelTrajectoryDraft,trajectoryPose,trajectoryAnchor,onTrajectoryPartChanged,removeTrajectoryAdaptation,trajectoryObstacle,startTrajectoryFollower,stepTrajectoryFollower,stopTrajectoryFollower,drawTrajectories,getTrajectoryDraft:()=>trajectoryDraft,getTrajectoryPanel:()=>trajectoryPanel,
    ...(typeof groupIntoFamilies==='function'?{families,createFamily,groupIntoFamilies,familyInventoryCount,serializeFamilies,restoreFamilies,splitFamily,mergeFamilies,beginFamilyPlacement,updateFamilyPlacement,confirmFamilyPlacement,cancelFamilyPlacement,getFamilyPlacement:()=>familyPlacement,updateFamilies,clearFamilies,openFamilyMenu,drawFamilies,drawFamilyGlass,drawFamilyPlacement,familyEffects}:{}),
    ...(typeof grabFamily==='function'?{grabFamily,removeFamily,aimFamily}:{}),
    ...(typeof beginContainerPacking==='function'?{beginContainerPacking}:{}),
    ...(typeof startFamilyGrouping==='function'?{startFamilyGrouping,advanceFamilyGrouping,cancelFamilyGrouping,getFamilyGroupingJob:()=>familyGroupingJob}:{}),
    saveStore,saveSession,saveCurrentGame,continueSavedGame,newSavedGame,showSavedGames,refreshSavedGames,requestNewSavedGame,closeSavedGames,autosaveGame,
    getPhysicsStep:()=>FIXED_STEP,
    drawPreviewReference:(parts,center,q,scale)=>{for(const part of parts){const mesh=unitMeshes[part.shape],p=add(center,q.vmult(mul(V(...part.p),scale))),rotation=q.mult(shelfQuaternion(part.q));bindGeometry(mesh.buffer);gl.uniform1f(uniforms.uKind,5);setPose(p,rotation,V(CUBE_SIZE*scale,CUBE_SIZE*scale,CUBE_SIZE*scale));tint(...(part.mood.externalBattery?[.38,.62,.66,1]:part.shape==='cube'?[.3,.34,.35,1]:[.58,.61,.61,1]));submitDraw(gl.TRIANGLES,0,mesh.count);}},
    ...(typeof beginStagedDisassembly==='function'?{beginStagedDisassembly,updateDisassembly,drawDisassembly,disassemblyJobs,pendingDisassemblyCount,scenePartCount,serializeDisassembly,restoreDisassembly,drawShelfContents,shelfPreviewMesh,buildPreviewMesh,drawPreviewMesh,clearDisassembly}:{}),
    ...(typeof mechanicalTopologyIndex==='function'?{mechanicalTopologyIndex,conveyorContactIndex,invalidateConveyorContacts,conveyorContactLoads,conveyorFrictionPairs,conveyorContactMap,setStepCache:value=>{mechanicalStepCache=value;}}:{}),
    ...(typeof connectServoTips==='function'?{restartMechanism,servoMarches,startServoMarch,stopServoMarch,servoMarchFor,servoMarchMembers,servoMarchAction,servoMarchSnapshot,connectServoTips,configureServo,startServo,servoAngle,rotorEndpoint,servoBlueprintTemplate,prepareServoPart,findServoSnap,drawServoGuides}:{}),
    beginPowerCable,cancelPowerCable,powerDraftMaterials,finishPowerCable,addPowerCableMaterial,recoverPowerCable,powerSurfaceRoute,powerCircuitRoute,powerRibbonCaches,powerCableClick,powerTargetText,powerInspectionAvailable,powerAimPort,powerAimCable,powerSurfaceAim,powerMaterialGroups,openPowerCableMenu,openPowerReservoirMenu,powerSecondary,drawPowerReservoirs,drawPowerCables,getPowerDraft:()=>powerDraft,
    spendGripperEnergy,conveyorSpendTraction,powerReservoirs,powerCables,POWER_RESERVOIR_CAPACITY,powerReservoirPlacement,createPowerReservoir,removePowerReservoir,powerPort,powerCableLimit,powerCablePath,powerCableLength,powerCableBlocked,refreshPowerCable,connectPowerCable,extendPowerCable,reroutePowerCable,removePowerCable,updatePowerNetwork,getCableSupply,serializePowerNetwork,restorePowerNetwork,clearPowerNetwork,
    flightStates,propellerBladePose,propellerSocket,propellerBonds,propellerLayout,propellerModules,findPropellerSnap,propellerBlueprintTemplate,flightForGroup,flightConfig,configureFlight,flightSnapshot,startFlight,stopFlight,updateFlights,tickFlightSensors,propellerVisualPose,flightPanelAction,updateFlightPanel,
    ...(typeof conveyorSurfacePoses==='function'?{conveyorSurfacePoses,conveyorSurfaceContact,conveyorPathPoses,conveyorEnsureSurfaces,conveyorRemoveSurfaces,conveyorPortGeometryValid}:{}),
    ...(typeof drawConveyors==='function'?{drawConveyors}:{}),
    ...(typeof conveyorBlueprintTemplate==='function'?{conveyorBlueprintTemplate}:{}),
    ...(typeof detachConveyorModule==='function'?{detachConveyorModule,runningConveyorForGroups,conveyorForPart}:{}),
    ...(typeof conveyorTopology==='function'?{conveyorTopology,conveyorComponentBodies,conveyorComplete,updateConveyors,rigidHiddenFaces,passiveConveyorRollers,virtualizeConveyor,materializeConveyor,syncVirtualConveyors,virtualConveyorCandidates,virtualConveyorVisualPose}:{}),
    ...(typeof createConveyor==='function'?{conveyors,createConveyor,conveyorForGroup,conveyorRotors,conveyorStatus,conveyorReadLoad,configureConveyor,startConveyor,stopConveyor,serializeConveyors,restoreConveyors,conveyorTemplate,restoreConveyorTemplate,clearConveyors,pruneConveyors}:{}),
    ...(typeof conveyorSurfacePoses==='function'?{conveyorSurfacePoses}:{}),
    ...(typeof conveyorPanelAction==='function'?{conveyorPanelAction,conveyorPanelSnapshot,joinCompletedConveyorBlueprint,conveyorBlueprintPlacement,conveyorPortWorld,builtInMechanismRecipes,alphaSceneSnapshot,restoreAlphaScene,clearAlphaScene}:{}),
    conveyorSupportReady,conveyorBlueprintTemplate,robotArmBlueprintTemplate,placeMechanismBlueprint,mechanismBlueprintShape,completeMechanismBlueprint,mechanismRecordParts,showSavedShapes,updateAlphaPanel,cancelBlueprint,copySavedMechanism,
    pruneRobotArms,robotArms,robotGrips,copyGripperConfig,validGripperConfig,configureGripper,gripperGrab,releaseGripper,gripperMatches,gripperFormSignature,gripperFaceDistance,robotArmForGroup,createRobotArm,registerRobotArm,configureRobotArm,teachRobotArmPose,jogRobotArm,startRobotArm,stopRobotArm,robotArmStatus,robotArmRotors,robotReadPose,robotTargetError,serializeRobotArms,restoreRobotArms,robotArmTemplate,restoreRobotArmTemplate,newCargo,
    gripperCheck,robotPowerProblem,robotJointReduction,rotorPowerDescription,switchPanelTab,robotPanelSnapshot,robotPanelAction,updateRobotArmPanel,drawGripperMark,drawRobotArmLights,drawRobotPoseDraft,robotArmSignal,robotKinematics,robotKinematicSample,solveRobotPose,updateRobotPoseDraft,getRobotPoseDraft:()=>robotPoseDraft,
    ...(typeof robotNearbyPickup==='function'?{robotNearbyPickup,gripperNearby,updateRobotArms}:{}),
    shelves,shelfModel,shelfSnapshot,shelfSelectionPlan,shelfPlacementValid,shelfCellPoint,createShelf,beginShelfPlacement,updateShelfPlacement,confirmShelfPlacement,cancelShelfPlacement,aimShelf,openShelfMenu,storeShelfSelection,withdrawShelf,deleteShelf,requestDeleteShelf,serializeShelves,restoreShelves,clearShelves,drawShelves,getShelfPreview:()=>shelfPreview,
    openWorkshopPanel,closeWorkshopPanel,workshopPanelSnapshot,workshopPanelInspect,getWorkshopPanel:()=>workshopPanel,
    onWorkshop,aimWorkshop,removeWorkshop,
    landingProjection,updateGrab,safeGripSweep,safeGripRotation,storyWall,rayPuzzleBox,wallAim,openWallOrganization,
    workshopBodyPreview,workshopBodyApply,previewWorkshopBody,applyWorkshopBody,
    batteryWorkshopCheck,createExternalBattery,restoreExternalBattery,toggleExternalBattery,externalBatteryPack,externalBatteryPackInfo,showWorkshopBatteries,showExternalBatteryMenu,showExternalBatteryGuide,
    batteryVisualPacks,drawBatteryOpaque,drawBatteryGlass,drawBatteriesTransparent,drawGroupSolid,drawBox,
    updateBatteryLiquids,resetBatteryLiquids,batteryLiquidDebug,
    ...(typeof livePartSelection==='function'?{livePartSelection,markAssemblyPart,editMarkedParts}:{}),
    selectionHudSnapshot,selectFromHud,initSelectionHud,updateSelectionHud,onPhysicalKeyDown,onPhysicalKeyUp,keyboardInput,dispatchControlAction,pollGamepadInput,resetGameInputs,gameInputActive,getInputState:()=>({gamepadActive,hudInputActive,gamepadMove:[...gamepadMove]}),setMultiSelection:value=>{multiSelection=value},selectionGroups,drawSelectionMarker,drawWideLines,visualResolution,visualFrameDue,applyPreferences,renderSettingsPreview,initSettingsScreen,getVisuals:()=>visuals,getSettingsScreen:()=>settingsScreen,
    setSceneAuthoringActive:value=>{sceneAuthoringActive=!!value},dodecaSandbox,effectiveWorkshopProfile,awardDodecaDelivery,awardDodecaMission,updateDodecaWallet,purchaseDodecaUnlock,selectDodecaNeon,dodecaTorqueProgress,showWorkshopResearch,getDodecaFX:()=>dodecaFX,
    getWorkshopProfile:()=>workshopProfile,setWorkshopProfile:value=>{workshopProfile=value},getWorkshopBench:()=>workshopBench,contactStates,
    awardWorkshopCredits,setupWorkshop,openWorkshopMenu,applyWorkshopUpgrade,purchaseWorkshopResearch,linkContactSensor,unlinkContactSensor,tickContactSensors,sensorContactActive,sensorConfig,sensorReading,sensorBeam,showSensorMenu,workshopTarget,drawWorkshop,
    setupProduction,tickProduction,productionForces,productionIntervention,productionObjective,startProduction,resetProduction,openProductionMenu,
    setupAutomation,tickAutomation,automationObjective,automationIntervention,tickCampaign,campaignTorqueCap,
    chapters,LEVELS,beginReconfiguration,reconfigurationInput,tickReconfiguration,setupReconfiguration,reconfigurationObjective,showCodex,closeCodex,catalogueRecipe,rememberCatalogueRecipe,groupWorkUnits,showCampaignResults,
    savedMechanisms,mechanismSnapshot,mechanismGroups,mechanismPartCount,savedMechanismValid,saveMechanism,spawnSavedMechanism,persistMechanisms,loadSavedMechanisms,mechanismsExportData,importMechanismsData,serializeRotorState,restoreRotorState,clearPuzzleScene,startPuzzle,leavePuzzle,
    beginCampaignLevel,beginIntro,showMain,hideStoryDialogue,
    aimQubit,planRoute,planCargoPath,startRoute,stopRoute,
    stepPhysics:stepSimulation, // compatibility alias to the production pipeline
    stepPhysicsOnly:stepPhysics,stepSimulation,stepLogic,advanceSimulation,resetSimulationClock,simulationSuspended,
    getTickState:()=>({physicsAccumulator:accumulator,logicAccumulator,simTime,physicsDt:FIXED_STEP,logicDt:LOGIC_DT,...tickStats}),
    groups,cargos,V,Q,world,story,bounds,
    ...(typeof drawRigidOutline==='function'?{drawRigidOutline,drawOutline,drawStructureOutlines,blockPose,moodVisualPose}:{}),
    ...(typeof rotatedGroupBounds==='function'?{rotatedGroupBounds,collisionPoseBounds,collisionEntry,gripPenetration,gripTranslationContact,gripTranslatedDepth}:{}),
    ...(typeof rigidGroupsOverlap==='function'?{rigidCollisionParts,rigidGroupsOverlap}:{}),...(typeof physicalCollisionParts==='function'?{physicalCollisionParts}:{}),stabilizeRotors,poses,corners,drawQubits,drawCargos,drawStoryWorld,drawStoryGlass,updateTarget,updateSpeech,updateStoryMarker,
    measureEncounterBubbles,placeEncounterBubble,addEncounterBubble,encounterBubbles,
    findSnap,weld,makeFragments,detachPart,validPose,physicalGroupPoses,physicalGroupBounds,conveyorGroupSurfaces,settings,spawnQubit,creationShape,updateAlphaHUD,
    rotors,rotorPart,couplerTip,rotorForGroup,rotorForPart,rotorGroups,rotorConnectedGroups,connectRotorTips,configureRotor,disconnectRotor,refreshRotors,spawnRotor,findRotorSnap,updateRotorMotors,allocateUnitId,rotorPowerState,prepareRotorPower,updateRotorPower,updateMoods,mechanismDefaults,
    rotorSets,selectedRotors,rotorSetFor,activeRotorSet,rotorSetMembers,createRotorSet,renameRotorSet,dissolveRotorSet,configureRotorSet,selectRotorSet,toggleRotorSelection,clearRotorSelection,controlRotors,serializeRotorSets,restoreRotorSets,
    externalBatteryState,isExternalBattery,externalBatteryCapacity,externalBatteryCells,externalBatterySummary,externallyPoweredInternalIds,gameBatteryCapacity,rechargeExternalBatteries,
    mechanismPowerScope,setMechanismPower,quickMechanismPower,
    unitProfile,unitFaces,unitGroundHeight,isTBit,normalizeUnitShape,rayPart,obbOverlap,drawUnitMesh,drawUnitOutline,
    touchingUnitFaces,findConvexSnap,duplicateSelection,saveLab,enterLab,rememberLab,updateCooling,createCooler,
    hydrateLabSnapshot,captureLabRuntime,restoreLabRuntime,
    walkingAudioGroups,recordHaulFootstep,updateHauling,rollPoseAt,updateRoutes,makeRollSegment,savedShapeValid,saveShape,savedShapes,blueprintTargets,
    placeBlueprint,activateBlueprint,nearBlueprint,updateBlueprints,blueprints,importShapesData,drawAlpha,
    setHeld:value=>{held=value},setSelected:value=>{selected=value},getSelected:()=>selected,
    setLook:value=>{if(value.camera)camera.splice(0,3,...value.camera);if(value.yaw!==undefined)yaw=value.yaw;if(value.pitch!==undefined)pitch=value.pitch},getCommandState:()=>commandState,handleSecondary,
    puzzle,getLook:()=>({yaw,pitch,camera:[...camera]}),setMarquee:value=>{marquee=value},
    alphaSettings,assemblyValid,...(typeof assemblyPartsOverlap==='function'?{assemblyPartsOverlap}:{}),drawCreationPlacement,startCreationTool,beginCreationPlacement,updateCreationPlacement,confirmCreationPlacement,creationSurfaceAim,getCreationPreview:()=>creationPreview,setPreferences:patch=>{Object.assign(savedPreferences,patch);},conveyorPortWorld,conveyorBlueprintPlacement,
    quickCatalogue,quickSingleRecord,spawnQuickElement,initUnitRadial,openUnitRadial,closeUnitRadial,handleKeyUp,getUnitRadial:()=>unitRadial,
    radialOpen,unitRadialAllowed,storySuspended,onCanvasMouseDown,onCanvasMouseUp,pause,getSimTime:()=>simTime,
    makeGroup,worldParts,addQubit,removeGroup,orientations,clearNarrativeScene,rollGeometry,beginHaul,stopHaul,assignCrew,
    navigationJobs,runNavigationJobs,updatePosture,handleKey,handleWheel,grabQubit,releaseQubit,
    menuFocus,mechanismsUnlocked,mechanismsAvailable,creationChoiceAllowed,saveStoryProgress,showRotorRotation,showRotorSide,updateMechanismPanel,
    heldFocus,heldInspectionStrength,updateHeldFocus,updateMoodCallout,updateMoodSelection,project,screenRay,
    cullingLab,renderVisibility,renderCounts,visibilityFrustum,renderGroupRadius,renderGroupVisible,renderShadowVisible,beginVisibilityFrame,toggleCulling,toggleCullingObserver,toggleCullingStats,startCullingBenchmark,cancelCullingBenchmark,advanceCullingBenchmark,renderScene,focusPass,ensureFocusPass,disableFocusPass,resize,
    posture,position,keys,canvas,storyWorld,EYE_HEIGHT,frame,sceneFade,tickSceneFade,tickStory,storyInput,wakeUp,renderDialogue,advanceDialogue,resumeGame,openPauseMenu,storyLookAllowed,getHeld:()=>held,
    setRunning:value=>{running=value}};`;
  scripts = scripts.map(source => {
    if (!source.includes('function beginCampaignLevel(')) return source;
    if(options.gameSource)source=options.gameSource;
    const at = source.lastIndexOf('})();');
    if (at < 0) throw new Error('Game closure not found');
    return source.slice(0, at) + hook + source.slice(at);
  });
  if(options.glass)sandbox.QBitsGlass=options.glass;
  for (const source of scripts) {
    if(options.graphics===false&&source.includes('function beginCampaignLevel('))sandbox.QBitsGraphics={...sandbox.QBitsGraphics,create:()=>null,surface:()=>null};
    vm.runInContext(source, sandbox, { timeout: 10000 });
  }
  return {
    t: sandbox.__testGame, api: sandbox.QBitsGame, sandbox, buffers,
    get radial() { return sandbox.__testGame.getUnitRadial(); },
    frame(time = performance.now()) { const batch = [...frames.values()]; frames.clear(); for (const fn of batch) fn(time); },
    advanceTimers(ms) {
      const end=timerTime+ms;let count=0;
      while(true){
        const next=[...timers.entries()].filter(([,timer])=>timer.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
        if(!next)break;if(count++>1000)throw new Error('Timer queue did not settle');
        timers.delete(next[0]);timerTime=next[1].at;next[1].fn(...next[1].args);
      }
      timerTime=end;
    },
    navigationUntilIdle(limit = 2000) {
      let turns = 0;
      while (sandbox.__testGame.navigationJobs.size && turns++ < limit) sandbox.__testGame.runNavigationJobs();
      if (sandbox.__testGame.navigationJobs.size) throw new Error('Navigation did not settle');
      return turns;
    }
  };
};


// Walk the same category buttons a player opens. Looking for a command never
// executes a leaf, even when it is disabled or belongs to a nested submenu.
module.exports.commandButton = function commandButton(doc, match) {
  const matches = typeof match === 'function' ? match : label => label === match;
  function find(list) {
    for (const button of list.children) {
      const label = button.dataset.action || button.dataset.branch || button.textContent;
      if (matches(label)) return button;
    }
    for (const branch of list.children.filter(b=>b.dataset.branch&&!b.disabled)) {
      branch.click();
      const panel = doc.getElementById(branch.getAttribute('aria-controls'));
      const found = find(panel.children[1]);
      if (found) return found;
      panel.children[0].click();
    }
    return null;
  }
  return find(doc.getElementById('command-actions'));
};
