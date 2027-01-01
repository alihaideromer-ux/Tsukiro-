'use strict';
var assert=require('assert');
var fs=require('fs');
var vm=require('vm');
var source=fs.readFileSync(__dirname+'/../packages/yozora-watch-runtime/tsukiro-host-adapter.js','utf8');
function makeTarget(){
  return {children:[],appendChild:function(node){this.children.push(node);node.parentNode=this;},removeChild:function(node){this.children=this.children.filter(function(item){return item!==node;});node.parentNode=null;},
    get firstChild(){return this.children[0]||null;}};
}
function makeStorage(initial){
  var values={};
  if(initial)values.tsukiro_continue_watching_v1=JSON.stringify(initial);
  return {getItem:function(key){return Object.prototype.hasOwnProperty.call(values,key)?values[key]:null;},
    setItem:function(key,value){values[key]=value;},read:function(){return JSON.parse(values.tsukiro_continue_watching_v1||'[]');}};
}
function makeHarness(){
  var mountOptions=null,destroyed=0,dispatched=[];
  var runtime={context:null,options:{autoSearch:true},updateAutoSearchStates:[],searchCalls:[],selectedIndex:null,resolved:0,destroy:function(){destroyed++;},getRuntimeInfo:function(){return {runtimeVersion:'0.1.4'};},
    updateContext:function(next){this.updateAutoSearchStates.push(this.options.autoSearch);this.context=next;return this;},
    search:function(query){this.searchCalls.push(query);this.lastSearch=query;return Promise.resolve({count:1});},
    getDiscoveryResults:function(){return [{index:0,title:this.lastSearch||'Frieren'}];},
    selectResult:function(index){this.selectedIndex=index;return {title:'Frieren'};},
    resolve:function(){this.resolved++;return Promise.resolve({provider:'Xanime'});},
    requestEpisodeNavigation:function(direction){var media=this.context.media;return mountOptions.onEvent({eventVersion:1,type:'episode.navigation-requested',media:{seriesId:media.seriesId,episodeId:media.episodeId},data:{direction:direction,fromEpisodeId:media.episodeId,episode:media.episode}});}};
  var win={
    URL:URL,URLSearchParams:URLSearchParams,Date:Date,Promise:Promise,Error:Error,Number:Number,String:String,Object:Object,Array:Array,isFinite:isFinite,
    location:{search:'?title=Frieren&season=1&episode=2&tmdbId=100&anilistId=154587&malId=52991&poster=https%3A%2F%2Fimg.example%2Fposter.jpg'},
    document:{createElement:function(){return {setAttribute:function(){}};},head:{appendChild:function(){}}},
    YozoraWatchRuntimeLoader:{version:'1.1.0',mount:function(options){mountOptions=options;runtime.context=options.context;return Promise.resolve(runtime);}},
    CustomEvent:function(name,options){this.type=name;this.detail=options.detail;},
    dispatchEvent:function(event){dispatched.push(event);return true;}
  };
  var context={window:win,URL:URL,URLSearchParams:URLSearchParams,Date:Date,Promise:Promise,Error:Error,Number:Number,String:String,Object:Object,Array:Array,isFinite:isFinite};
  vm.runInNewContext(source,context);
  return {adapter:win.TsukiroYozoraHostAdapter,window:win,getMountOptions:function(){return mountOptions;},
    destroyed:function(){return destroyed;},dispatched:dispatched,runtime:runtime};
}
function config(){
  return {channel:'staging',manifestUrl:'https://yozora-watch-runtime-staging.alihaideromer.workers.dev/channels/staging.json',
    loaderUrl:'https://yozora-watch-runtime-staging.alihaideromer.workers.dev/bootstrap/yozora-watch-loader.js',
    loaderIntegrity:'sha384-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==',
    loaderVersion:'1.1.0'};
}
var titlePage=fs.readFileSync(__dirname+'/../index.html','utf8');
assert.ok(titlePage.indexOf('get("watchRuntimeFixture")==="1"')>=0,'title page must expose an explicit staging fixture mode');
assert.ok(titlePage.indexOf('return "examples/watch-runtime-host-adapter-fixture.html?"+q.toString()')>=0,'title-page Watch and episode actions must pass their selected title/episode route into the fixture');
assert.ok(titlePage.indexOf('return "watch.html?"+q.toString()')>=0,'normal title-page navigation must continue to target the real Watch Page outside fixture mode');
var watchPage=fs.readFileSync(__dirname+'/../watch.html','utf8');
assert.ok(watchPage.indexOf("params.get('watchRuntimeHostAdapter')==='1'")>=0,'watch.html must route the preview integration flag to the hosted Runtime page');
assert.ok(watchPage.indexOf("params.get('legacyPlayer')==='1'")>=0,'legacy player must remain explicitly available as a fallback');
assert.ok(watchPage.indexOf("!preview||params.get('watchRuntimeHostAdapter')==='1'")>=0,'production Watch Page must route to the hosted Runtime by default');
var hostedWatch=fs.readFileSync(__dirname+'/../watch-runtime.html','utf8');
var hostedScriptPattern=new RegExp('<script(?:\\s[^>]*)?>([\\s\\S]*?)</script>','gi'),hostedScriptMatch;
while((hostedScriptMatch=hostedScriptPattern.exec(hostedWatch))!==null){
  if(hostedScriptMatch[1].trim())new vm.Script(hostedScriptMatch[1],{filename:'watch-runtime.html'});
}
assert.ok(hostedWatch.indexOf("CHANNEL=IS_PREVIEW&&requestedChannel!=='stable'?'staging':'stable'")>=0,'preview hosts default to staging, allow an explicit stable smoke test, and production always uses stable');
assert.ok(hostedWatch.indexOf("watchRuntimeHostAdapter")>=0,'episode navigation must retain the hosted Watch Page route');
assert.ok(hostedWatch.indexOf("instance.prepareResumeForTitle(selectedTitle)")>=0,'real Watch Page must prepare title-specific Continue Watching before provider resolution');
assert.ok(hostedWatch.indexOf("runtime.stream.select(directItem)")>=0,'real Watch Page must use the handed-off AniList identity fast path');
assert.ok(hostedWatch.indexOf("playback.resume-applied")>=0,'real Watch Page must expose player-owned resume restoration events');
assert.ok(hostedWatch.indexOf("resolveEpisode:function(request)")>=0,'real Watch Page must keep episode navigation under Tsukiro host control');
assert.ok(hostedWatch.indexOf("tsukiro-pr-preview")>=0,'Watch Page must select staging only on preview hosts unless stable is explicitly requested');
assert.ok(hostedWatch.indexOf("watchRuntimeChannel")>=0,'episode route persistence must preserve an explicit stable-channel preview test');
assert.ok(titlePage.indexOf('q.set("source","title-page")')>=0,'normal Watch Page handoffs must identify their catalogue origin for automatic start');
var fixture=fs.readFileSync(__dirname+'/../examples/watch-runtime-host-adapter-fixture.html','utf8');
var scriptPattern=/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi,scriptMatch;
while((scriptMatch=scriptPattern.exec(fixture))!==null){
  if(scriptMatch[1].trim())new vm.Script(scriptMatch[1],{filename:'watch-runtime-host-adapter-fixture.html'});
}
assert.ok(fixture.indexOf("DEFAULT_FIXTURE_TITLE='Frieren: Beyond Journey")>=0,'fixture must define a stable default test title');
assert.ok(fixture.indexOf('history.replaceState')>=0,'fixture must keep its canonical title/episode route in the URL for reloads');
assert.ok(fixture.indexOf('persistFixtureRoute(route)')>=0,'episode navigation must persist the updated fixture route');
assert.ok(fixture.indexOf("fixtureEntryParams.get('source')==='title-page'")>=0,'episode route persistence must retain title-page auto-start mode for refresh');
assert.ok(fixture.indexOf("fixtureEntryParams.get('source')!=='title-page'")>=0,'automatic playback must be limited to title-page fixture handoffs');
assert.ok(fixture.indexOf('runtime.search(title,{autoSelect:true,waitForAll:true})')>=0,'fixture must retain complete Runtime confidence discovery as a name-only fallback');
assert.ok(fixture.indexOf("var anilistId=Number(fixtureEntryParams.get('anilistId'))||0;")>=0,'fixture must use the canonical AniList ID already handed off by the title page');
assert.ok(fixture.indexOf("runtime.stream.select(directItem)")>=0,'fixture must mirror the Lab fast path by selecting the handed-off AniList identity directly');
assert.ok(fixture.indexOf("without title discovery")>=0,'fixture must log that the direct identity path skips redundant title discovery');
assert.ok(fixture.indexOf('function fixtureTitleAliases(item)')>=0,'fixture must recognize English, romaji, native and alternate title aliases');
assert.ok(fixture.indexOf('function sameFixtureIdentity(candidate,item)')>=0,'fixture must map Runtime selection by AniList/MAL/provider identity');
assert.ok(fixture.indexOf('var rawResults=Array.isArray(runtime.results)?runtime.results:[];')>=0,'fixture must map the confidence-selected Runtime identity against the full raw result list, not display-only results');
assert.ok(fixture.indexOf('var candidate=result&&result.selected||runtime.selected||')>=0,'fixture must read the selected identity from the Runtime instance because Runtime.search returns display-safe results');
assert.ok(fixture.indexOf('runtime.selectResult(selectableIndex)')>=0,'fixture must apply the Runtime-selected identity using its raw selectable result index');
assert.ok(fixture.indexOf('Runtime did not expose a confident selectable identity')>=0,'fixture must distinguish low-confidence discovery from a missing title');
assert.ok(fixture.indexOf('runtime.resolve()')>=0,'title-page handoff must automatically resolve the selected episode');
assert.ok(fixture.indexOf("manifestUrl:DISTRIBUTION+'/channels/staging.json'")>=0,'fixture must follow the active staging channel pointer instead of pinning a Runtime release URL');
assert.ok(fixture.indexOf("fetch(DISTRIBUTION+'/bootstrap/loader-integrity.json'")>=0,'fixture must fetch the active staging loader integrity metadata before mounting');
assert.ok(fixture.indexOf('playback.resume-applied')>=0,'fixture event log must expose player-owned resume application for browser acceptance');
assert.ok(fixture.indexOf('instance.prepareResumeForTitle(selectedTitle)')>=0,'automatic title-page playback must prepare the Runtime-selected title resume position before selecting and resolving it');
(async function(){
  var stableHarness=makeHarness();
  var stableConfig={channel:'stable',manifestUrl:'https://yozora-watch-runtime.alihaideromer.workers.dev/channels/stable.json',
    loaderUrl:'https://yozora-watch-runtime.alihaideromer.workers.dev/bootstrap/yozora-watch-loader.js',
    loaderIntegrity:'sha384-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==',loaderVersion:'1.1.0'};
  var stableHost=await stableHarness.adapter.mount({target:makeTarget(),runtimeConfig:stableConfig,storage:makeStorage([])});
  assert.strictEqual(stableHarness.getMountOptions().channel,'stable','host adapter must accept the production stable channel');
  stableHost.destroy();
  var h=makeHarness(),route=h.adapter.parseRoute('?title=Frieren&season=1&episode=2&tmdbId=100&anilistId=154587&malId=52991');
  assert.strictEqual(route.title,'Frieren');
  assert.strictEqual(route.season,1);
  assert.strictEqual(route.episode,2);
  assert.strictEqual(h.adapter.progressKey(route),'100_1_2');
  var context=h.adapter.buildContext(route,null);
  assert.strictEqual(context.contractVersion,1);
  assert.strictEqual(context.media.seriesId,'tmdb-100');
  assert.strictEqual(context.media.episodeId,'tmdb-100_s1_e2');
  assert.strictEqual(context.media.identities.anilistId,'154587');

  var wrongLoader=makeHarness();
  wrongLoader.window.YozoraWatchRuntimeLoader.version='1.0.0';
  await assert.rejects(wrongLoader.adapter.mount({target:makeTarget(),runtimeConfig:config()}),/version does not match host configuration/);
  var storage=makeStorage([{key:'100_1_2',tmdbId:'100',title:'Frieren',season:1,episode:2,position:31,duration:100,updatedAt:1}]);
  var target=makeTarget();
  var host=await h.adapter.mount({target:target,runtimeConfig:config(),storage:storage});
  await assert.rejects(h.adapter.mount({target:target,runtimeConfig:config(),storage:storage}),/already mounted/);
  var mounted=h.getMountOptions();
  assert.ok(mounted);
  assert.strictEqual(mounted.channel,'staging');
  assert.strictEqual(mounted.context.playback.resumeAt,31);
  assert.strictEqual(mounted.context.media.episodeId,'tmdb-100_s1_e2');
  assert.strictEqual(Object.prototype.hasOwnProperty.call(mounted,'workerBase'),false,'host must not provide Yozora Worker configuration');

  mounted.onEvent({eventVersion:1,type:'playback.progress',media:{},data:{position:40,duration:100}});
  assert.strictEqual(storage.read()[0].position,31,'progress must wait until resume restoration is confirmed');
  mounted.onEvent({eventVersion:1,type:'playback.resume-applied',media:{},data:{position:31,target:31}});
  mounted.onEvent({eventVersion:1,type:'playback.progress',media:{seriesId:'tmdb-100',episodeId:'old-episode'},data:{position:38,duration:100}});
  assert.strictEqual(storage.read()[0].position,31,'events from a different episode must be ignored');
  mounted.onEvent({eventVersion:1,type:'playback.progress',media:{seriesId:'tmdb-100',episodeId:'tmdb-100_s1_e2'},data:{position:40,duration:100}});
  assert.strictEqual(storage.read()[0].position,40);

  mounted.onEvent({eventVersion:1,type:'discovery.selected',media:{},data:{title:'Frieren: Beyond Journey’s End'}});
  assert.strictEqual(host.route.title,'Frieren','discovery display titles must not mutate the catalogue route identity');
  assert.strictEqual(host.getProgressKey(),'100_1_2');
  mounted.onEvent({eventVersion:1,type:'playback.ended',media:{},data:{position:95,duration:100}});
  assert.strictEqual(storage.read().length,0,'completed episodes must be removed from Continue Watching');

  mounted.onEvent({eventVersion:1,type:'episode.navigation-requested',media:{},data:{direction:1}});
  assert.strictEqual(h.dispatched.length,1,'sequential navigation may proceed without an episode-count upper bound');
  mounted.onEvent({eventVersion:1,type:'episode.navigation-requested',media:{},data:{direction:0}});
  assert.strictEqual(h.dispatched.length,1,'invalid directions must be rejected');
  var navigationCalls=[];
  var bounded=await h.adapter.mount({target:makeTarget(),runtimeConfig:config(),storage:makeStorage(),search:'?title=Frieren&season=1&episode=2&episodeCount=28&tmdbId=100',onNavigate:function(data,route){navigationCalls.push({data:data,route:route});}});
  h.getMountOptions().onEvent({eventVersion:1,type:'discovery.selected',media:{seriesId:'tmdb-100',episodeId:'tmdb-100_s1_e2'},data:{title:'Frieren: Beyond Journey’s End'}});
  assert.strictEqual(bounded.route.title,'Frieren','provider discovery must not replace the catalogue-owned series title');
  h.getMountOptions().onEvent({eventVersion:1,type:'episode.navigation-requested',media:{seriesId:'tmdb-100',episodeId:'tmdb-100_s1_e2'},data:{direction:1,fromEpisodeId:'title-unknown-anime_s1_e1',episode:1}});
  assert.strictEqual(navigationCalls.length,0,'navigation from a stale Runtime episode context must be rejected');
  h.getMountOptions().onEvent({eventVersion:1,type:'episode.navigation-requested',media:{seriesId:'tmdb-100',episodeId:'tmdb-100_s1_e2'},data:{direction:1,fromEpisodeId:'tmdb-100_s1_e2',episode:2}});
  assert.strictEqual(h.dispatched.length,2);
  assert.strictEqual(h.dispatched[1].type,'tsukiro:episode-navigation-requested');
  assert.strictEqual(h.dispatched[1].detail.direction,1);
  assert.strictEqual(h.dispatched[1].detail.targetEpisode,3);
  assert.strictEqual(navigationCalls.length,1,'valid navigation must reach the host route callback');
  assert.strictEqual(navigationCalls[0].data.targetEpisode,3);
  assert.strictEqual(navigationCalls[0].data.seriesId,'tmdb-100','navigation must retain the host catalogue series identity');
  assert.strictEqual(navigationCalls[0].route.episode,2);

  var catalogueCalls=[];
  var connected=await h.adapter.mount({target:makeTarget(),runtimeConfig:config(),storage:makeStorage(),
    search:'?title=Frieren&season=1&episode=2&tmdbId=100',
    resolveEpisode:function(request){
      catalogueCalls.push(request);
      return Promise.resolve({season:request.route.season,episode:request.route.episode+request.direction,episodeCount:28,
        episodeName:'Episode '+(request.route.episode+request.direction)});
    },
    onNavigate:function(data,route,context){navigationCalls.push({data:data,route:route,context:context});}
  });
  await connected.runtime.search('Frieren: Beyond Journey’s End');
  connected.runtime.selectResult(0);
  h.getMountOptions().onEvent({eventVersion:1,type:'discovery.selected',media:{seriesId:'tmdb-100',episodeId:'tmdb-100_s1_e2'},data:{title:'Frieren: Beyond Journey’s End'}});
  var priorEpisodeId=connected.context.media.episodeId;
  var applied=await connected.runtime.requestEpisodeNavigation(1);
  assert.strictEqual(catalogueCalls.length,1,'Runtime navigation request must reach the Tsukiro catalogue resolver');
  assert.strictEqual(catalogueCalls[0].direction,1);
  assert.strictEqual(applied.available,true);
  assert.strictEqual(connected.context.media.episodeId,'tmdb-100_s1_e3');
  assert.strictEqual(connected.runtime.context.media.episodeId,'tmdb-100_s1_e3','updated host context must be returned to Yozora Runtime');
  assert.deepStrictEqual(connected.runtime.searchCalls,['Frieren: Beyond Journey’s End'],'episode navigation must reuse the selected identity without issuing a second title search');
  assert.strictEqual(connected.runtime.context.media.title,'Frieren: Beyond Journey’s End','the new Runtime context must retain the selected discovery title for automatic and explicit search');
  assert.deepStrictEqual(connected.runtime.updateAutoSearchStates,[false],'the adapter must suppress Runtime implicit auto-search while rebuilding the episode context');
  assert.strictEqual(connected.runtime.options.autoSearch,true,'the Runtime auto-search setting must be restored after the context rebuild');
  assert.deepStrictEqual(connected.runtime.searchCalls,['Frieren: Beyond Journey’s End'],'only the initial title selection search should have run');
  assert.strictEqual(connected.runtime.selectedIndex,0);
  assert.strictEqual(connected.runtime.resolved,1,'Yozora must resolve the new episode after restoring the selected title');
  assert.notStrictEqual(connected.context.media.episodeId,priorEpisodeId);
  assert.strictEqual(connected.route.episode,3);
  assert.strictEqual(navigationCalls[navigationCalls.length-1].data.targetEpisode,3);
  connected.destroy();
  var noTitleEvents=[];
  var noTitle=await h.adapter.mount({target:makeTarget(),runtimeConfig:config(),storage:makeStorage(),search:'?episode=1',
    resolveEpisode:function(request){return Promise.resolve({season:1,episode:request.route.episode+request.direction});},
    onEvent:function(event){noTitleEvents.push(event);}
  });
  var unchangedEpisode=noTitle.context.media.episodeId;
  var blocked=await noTitle.runtime.requestEpisodeNavigation(1);
  assert.strictEqual(blocked,null,'navigation without a selected title must stop before resetting playback');
  assert.strictEqual(noTitle.context.media.episodeId,unchangedEpisode,'missing title must leave the active Runtime episode untouched');
  assert.ok(noTitleEvents.some(function(event){return event.type==='host.navigation-error'&&/Select a Yozora title/.test(event.data.message);}), 'missing title must report a clear host navigation error');
  noTitle.destroy();
  h.getMountOptions().onEvent({eventVersion:1,type:'episode.navigation-requested',media:{},data:{direction:-1}});
  assert.strictEqual(h.dispatched.length,3);
  var boundary=await h.adapter.mount({target:makeTarget(),runtimeConfig:config(),storage:makeStorage(),search:'?title=Frieren&season=1&episode=28&episodeCount=28&tmdbId=100'});
  h.getMountOptions().onEvent({eventVersion:1,type:'episode.navigation-requested',media:{},data:{direction:1}});
  assert.strictEqual(h.dispatched.length,3,'next episode beyond the known season boundary must not be dispatched');
  boundary.destroy();
  bounded.destroy();

  var aliasStorage=makeStorage([{key:'frieren-beyond-journey-s-end_1_1',title:'Frieren: Beyond Journey’s End',season:1,episode:1,position:63,duration:120,updatedAt:2}]);
  var aliasHost=await h.adapter.mount({target:makeTarget(),runtimeConfig:config(),storage:aliasStorage,
    search:'?title=Frieren&season=1&episode=1'});
  assert.strictEqual(aliasHost.context.playback.resumeAt,0,'catalogue title may not yet match the discovered provider title at initial mount');
  var preparedResume=aliasHost.prepareResumeForTitle('Frieren: Beyond Journey’s End');
  assert.strictEqual(preparedResume,63,'title discovery must find saved progress under the selected provider title');
  assert.strictEqual(aliasHost.runtime.context.playback.resumeAt,63,'saved position must be placed into Runtime context before resolve');
  assert.strictEqual(aliasHost.runtime.updateAutoSearchStates[0],false,'resume context refresh must suppress competing implicit discovery');
  assert.strictEqual(aliasHost.runtime.options.autoSearch,true,'resume preparation must restore the Runtime auto-search setting');
  h.getMountOptions().onEvent({eventVersion:1,type:'playback.progress',media:{},data:{position:70,duration:120}});
  assert.strictEqual(aliasStorage.read()[0].position,63,'progress must not overwrite the saved position before resume is applied');
  h.getMountOptions().onEvent({eventVersion:1,type:'playback.resume-applied',media:{},data:{position:63,target:63}});
  h.getMountOptions().onEvent({eventVersion:1,type:'playback.progress',media:{},data:{position:70,duration:120}});
  assert.strictEqual(aliasStorage.read()[0].position,70,'progress may advance after the restored position is applied');
  aliasHost.destroy();

  var reloadStorage=makeStorage();
  var firstSession=await h.adapter.mount({target:makeTarget(),runtimeConfig:config(),storage:reloadStorage,
    search:'?title=Frieren&season=1&episode=2&tmdbId=100'});
  h.getMountOptions().onEvent({eventVersion:1,type:'playback.progress',media:{},data:{position:47,duration:100}});
  assert.strictEqual(reloadStorage.read()[0].position,47,'fixture session must persist playback progress before reload');
  firstSession.destroy();
  var reentered=await h.adapter.mount({target:makeTarget(),runtimeConfig:config(),storage:reloadStorage,
    search:'?title=Frieren&season=1&episode=2&tmdbId=100'});
  assert.strictEqual(h.getMountOptions().context.playback.resumeAt,47,'re-entering the same canonical title/episode route must restore saved playback position');
  reentered.destroy();

  assert.strictEqual(host.getRuntimeInfo().runtimeVersion,'0.1.4');
  host.destroy();
  host.destroy();
  assert.strictEqual(h.destroyed(),8,'each mounted Runtime instance must be destroyed exactly once');
  process.stdout.write('Tsukiro Yozora host adapter tests passed.\n');
})().catch(function(error){process.stderr.write(error.stack+'\n');process.exitCode=1;});
