// Injected only by game-harness.cjs, inside the game's closure.
// Install counters lazily so unrelated tests use the normal rendering path.
const cullingProbe=(()=>{
 const counts={active:false,calls:0,triangles:0,lines:0};
 let installed=false,measuring=false,last=null;
 function countDraws(){
  if(installed)return counts;
  installed=true;
  const submit=submitDraw,instances=submitPoseInstances;
  submitDraw=(mode,first,count)=>{
   if(counts.active){
    counts.calls++;
    if(mode===gl.TRIANGLES)counts.triangles+=count/3;
    else if(mode===gl.TRIANGLE_STRIP)counts.triangles+=Math.max(0,count-2);
    else if(mode===gl.LINES)counts.lines+=count/2;
   }
   submit(mode,first,count);
  };
  submitPoseInstances=vertices=>{
   if(counts.active){counts.calls++;counts.triangles+=vertices/3*blockInstances.count;}
   instances(vertices);
  };
  if(postEffects){
   const composite=postEffects.end;
   postEffects.end=settings=>{
    if(counts.active){counts.calls+=3;counts.triangles+=6;}
    composite(settings);
   };
  }
  return counts;
 }
 return {
  get counts(){return countDraws();},get last(){return last;},get stats(){return measuring;},
  set stats(enabled){
   if(!enabled||measuring)return;
   measuring=true;countDraws();
   const begin=beginVisibilityFrame,render=renderScene;
   beginVisibilityFrame=view=>{
    begin(view);
    for(const group of groups){
     last.pieces+=group.parts.length;
     if(!renderGroupVisible(group)){last.culled++;last.hiddenPieces+=group.parts.length;}
    }
   };
   renderScene=(...args)=>{
    Object.assign(counts,{active:true,calls:0,triangles:0,lines:0});
    last={groups:groups.length,pieces:0,culled:0,hiddenPieces:0};
    const start=performance.now();
    try{return render(...args);}
    finally{counts.active=false;Object.assign(last,{cpuMs:performance.now()-start,calls:counts.calls,triangles:counts.triangles});}
   };
  }
 };
})();

const productionIntersectsSphere=visibilityFrustum.intersectsSphere;
    window.__testGame={
    setTestCulling:enabled=>{visibilityFrustum.intersectsSphere=enabled?productionIntersectsSphere:()=>true;},
    getFactoryPlant:()=>factoryPlant,batteryFlights,startBatteryService,openFactoryPlant,playFactoryPlant,pauseFactoryPlant,leaveFactoryPlant,
    presses,pressPreview,pressInstall,pressLoad,pressControl,takePressWinch,stowWinch,dropWinch,looseWinches,gripWinch,takePocketWinch,aimLooseWinch,tickLooseWinches,getHeldWinch:()=>heldWinch,pressUse,pressDraw,farmWallHit,
    crawlerTracks,crawlerOwners,crawlerCommand,crawlerExpand,crawlerLayout,crawlerAdd,crawlerClose,crawlerRelease,crawlerChoices,crawlerChassisRecipe,crawlerFrame,crawlerMenuItem,openCrawlerEditor,closeCrawlerEditor,crawlerStep,drawCrawlerTracks,getCrawlerEditor:()=>crawlerEditor, getPocket:()=>playerPocket,farmPocketReceiveQbit,
    aimMountedWinch,beginCrawlerPull,releaseCrawlerPull,tickCrawlerPull,getCrawlerPull:()=>crawlerPull,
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
    drawPreviewReference:(parts,center,q,scale,color=null)=>{
     for(const part of parts){
      const mesh=unitMeshes[part.shape],p=add(center,q.vmult(mul(V(...part.p),scale))),rotation=q.mult(shelfQuaternion(part.q));
      bindGeometry(mesh.buffer);setPose(p,rotation,V(CUBE_SIZE*scale,CUBE_SIZE*scale,CUBE_SIZE*scale));
      if(!color&&!part.mood.externalBattery&&part.shape==='coupler'){
       gl.uniform1f(uniforms.uKind,blackCouplerKind);tint(.20,.23,.24,1);submitDraw(gl.TRIANGLES,0,30);
       gl.uniform1f(uniforms.uKind,5);tint(.53,.59,.58,1);submitDraw(gl.TRIANGLES,30,12);
      }else{
       gl.uniform1f(uniforms.uKind,!color&&!part.mood.externalBattery&&part.shape==='cube'?1:5);
       tint(...(color||(part.mood.externalBattery?[.38,.62,.66,1]:[.58,.61,.61,1])));submitDraw(gl.TRIANGLES,0,mesh.count);
      }
     }
    },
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
    cullingProbe,setRenderView:view=>{renderView=view;},renderVisibility,get renderCounts(){return cullingProbe.counts;},visibilityFrustum,renderGroupRadius,renderGroupVisible,renderShadowVisible,beginVisibilityFrame,renderScene:(...args)=>renderScene(...args),focusPass,ensureFocusPass,disableFocusPass,resize,
    posture,position,keys,canvas,storyWorld,EYE_HEIGHT,frame,sceneFade,tickSceneFade,tickStory,storyInput,wakeUp,renderDialogue,advanceDialogue,resumeGame,openPauseMenu,storyLookAllowed,getHeld:()=>held,
    setRunning:value=>{running=value}};
