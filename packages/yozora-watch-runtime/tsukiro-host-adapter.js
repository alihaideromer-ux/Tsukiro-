(function(root){
'use strict';
var STORAGE_KEY='tsukiro_continue_watching_v1';
var loaderPromise=null;
var activeTargets=typeof WeakMap==='function'?new WeakMap():null;
function text(value){return String(value==null?'':value);}
function positive(value,fallback){
  var number=Number(value);
  return isFinite(number)&&number>0?Math.floor(number):fallback;
}
function slug(value){
  return text(value).toLowerCase().replace(/[^a-z0-9]+/g,'-')||'unknown-title';
}
function normalizeTitle(value){
  return text(value).toLowerCase().replace(/[^a-z0-9]+/g,'');
}
function parseRoute(search){
  var params=new URLSearchParams(search==null?(root.location&&root.location.search||''):search);
  var title=text(params.get('title')||'Unknown anime').trim();
  var tmdbId=text(params.get('tmdbId')||'').trim();
  var anilistId=text(params.get('anilistId')||'').trim();
  var malId=text(params.get('malId')||'').trim();
  return {
    title:title,
    season:positive(params.get('season'),1),
    episode:positive(params.get('episode'),1),
    episodeName:text(params.get('name')||('Episode '+positive(params.get('episode'),1))),
    poster:text(params.get('poster')||''),
    tmdbId:tmdbId||null,
    anilistId:anilistId||null,
    malId:malId||null,
    episodeCount:positive(params.get('episodeCount'),null),
    mode:params.get('mode')==='dub'?'dub':'sub'
  };
}
function seriesIdentity(route){
  if(route.tmdbId)return 'tmdb-'+route.tmdbId;
  if(route.anilistId)return 'anilist-'+route.anilistId;
  if(route.malId)return 'mal-'+route.malId;
  return 'title-'+slug(route.title);
}
function progressKey(route,titleOverride){
  return (route.tmdbId||slug(titleOverride||route.title))+'_'+route.season+'_'+route.episode;
}
function buildContext(route,entry){
  return {
    contractVersion:1,
    media:{
      title:route.title,
      seriesId:seriesIdentity(route),
      episodeId:seriesIdentity(route)+'_s'+route.season+'_e'+route.episode,
      season:route.season,
      episode:route.episode,
      episodeTitle:route.episodeName,
      poster:route.poster,
      identities:{anilistId:route.anilistId,malId:route.malId,tmdbId:route.tmdbId}
    },
    playback:{resumeAt:entry&&Number(entry.position)>5?Number(entry.position):0,mode:route.mode}
  };
}
function storageOrDefault(storage){
  if(storage)return storage;
  try{return root.localStorage||null;}catch(ignore){return null;}
}
function readProgress(storage){
  try{
    var value=storage&&storage.getItem(STORAGE_KEY);
    var parsed=JSON.parse(value||'[]');
    return Array.isArray(parsed)?parsed:[];
  }catch(ignore){return [];}
}
function writeProgress(storage,items){
  try{if(storage)storage.setItem(STORAGE_KEY,JSON.stringify(items.slice(0,20)));return true;}
  catch(ignore){return false;}
}
function findProgress(storage,key){
  var items=readProgress(storage);
  for(var i=0;i<items.length;i++)if(items[i]&&items[i].key===key)return items[i];
  return null;
}
function validateRuntimeConfig(config){
  if(!config||!['staging','stable'].includes(config.channel))throw new Error('A Yozora Runtime channel is required.');
  var manifest,loader;
  try{manifest=new URL(config.manifestUrl);loader=new URL(config.loaderUrl);}
  catch(error){throw new Error('Yozora Runtime distribution URLs are invalid.');}
  if(manifest.protocol!=='https:'||loader.protocol!=='https:'||manifest.origin!==loader.origin)throw new Error('Yozora Runtime loader and channel must share a trusted HTTPS origin.');
  var expected=config.channel==='staging'?'yozora-watch-runtime-staging.alihaideromer.workers.dev':'yozora-watch-runtime.alihaideromer.workers.dev';
  if(manifest.hostname!==expected||loader.hostname!==expected)throw new Error('Yozora Runtime channel origin does not match its configured environment.');
  if(loader.pathname!=='/bootstrap/yozora-watch-loader.js'||manifest.pathname!=='/channels/'+config.channel+'.json')throw new Error('Yozora Runtime distribution paths are invalid.');
  if(!/^sha384-[A-Za-z0-9+/=]+$/.test(text(config.loaderIntegrity)))throw new Error('A pinned SHA-384 Runtime loader integrity value is required.');
  if(config.loaderVersion&&config.loaderVersion!=='1.1.0')throw new Error('This host adapter requires Runtime Loader 1.1.0 or later.');
  return {channel:config.channel,manifestUrl:manifest.href,loaderUrl:loader.href,loaderIntegrity:text(config.loaderIntegrity),loaderVersion:text(config.loaderVersion||'1.1.0')};
}
function ensureLoader(config){
  if(root.YozoraWatchRuntimeLoader&&typeof root.YozoraWatchRuntimeLoader.mount==='function'){
    if(root.YozoraWatchRuntimeLoader.version!==config.loaderVersion)return Promise.reject(new Error('Loaded Yozora Runtime Loader version does not match host configuration.'));
    return Promise.resolve(root.YozoraWatchRuntimeLoader);
  }
  if(loaderPromise)return loaderPromise;
  loaderPromise=new Promise(function(resolve,reject){
    var script=root.document.createElement('script');
    script.src=config.loaderUrl;
    script.integrity=config.loaderIntegrity;
    script.crossOrigin='anonymous';
    script.referrerPolicy='no-referrer';
    script.async=true;
    script.onload=function(){
      var loader=root.YozoraWatchRuntimeLoader;
      if(!loader||typeof loader.mount!=='function'){reject(new Error('Yozora Runtime Loader did not register.'));return;}
      if(loader.version!==config.loaderVersion){reject(new Error('Loaded Yozora Runtime Loader version does not match host configuration.'));return;}
      resolve(loader);
    };
    script.onerror=function(){reject(new Error('Pinned Yozora Runtime Loader failed its integrity or network check.'));};
    root.document.head.appendChild(script);
  }).catch(function(error){loaderPromise=null;throw error;});
  return loaderPromise;
}
function dispatchNavigation(route,data,context){
  var raw=Number(data&&data.direction);
  var hostSeriesId=context&&context.media?context.media.seriesId:seriesIdentity(route);
  if(raw!==1&&raw!==-1)return {available:false,reason:'invalid-direction',seriesId:hostSeriesId};
  if(data&&data.fromEpisodeId&&context&&context.media&&data.fromEpisodeId!==context.media.episodeId)return {available:false,reason:'stale-episode-context',seriesId:hostSeriesId};
  var targetEpisode=route.episode+raw;
  if(targetEpisode<1||route.episodeCount&&targetEpisode>route.episodeCount)return {available:false,reason:'outside-known-season',seriesId:hostSeriesId};
  var detail={available:true,direction:raw,season:route.season,episode:route.episode,targetEpisode:targetEpisode,
    episodeCount:route.episodeCount,seriesId:hostSeriesId};
  if(typeof root.CustomEvent==='function'&&root.dispatchEvent){
    root.dispatchEvent(new root.CustomEvent('tsukiro:episode-navigation-requested',{detail:detail}));
  }
  return detail;
}
function mount(options){
  options=options||{};
  var target=options.target;
  if(typeof target==='string')target=root.document&&root.document.querySelector(options.target);
  if(!target||typeof target.appendChild!=='function')return Promise.reject(new Error('Tsukiro host adapter requires a valid Runtime mount target.'));
  var config;
  try{config=validateRuntimeConfig(options.runtimeConfig||root.TSUKIRO_YOZORA_CONFIG&&root.TSUKIRO_YOZORA_CONFIG.runtime);}
  catch(error){return Promise.reject(error);}
  if(activeTargets&&activeTargets.has(target))return Promise.reject(new Error('A Yozora Runtime is already mounted in this Tsukiro host target.'));
  if(activeTargets)activeTargets.set(target,true);
  var targetReleased=false;
  function releaseTarget(){if(!targetReleased){targetReleased=true;if(activeTargets)activeTargets.delete(target);}}
  var storage=storageOrDefault(options.storage);
  var route=parseRoute(options.search);
  var displayTitle=route.title&&route.title!=='Unknown anime'?route.title:'';
  var key=progressKey(route,displayTitle);
  var resumeEntry=findProgress(storage,key);
  var resumeAt=resumeEntry&&Number(resumeEntry.position)>5?Number(resumeEntry.position):0;
  var resumeRestored=resumeAt<=0;
  var context=buildContext(route,resumeEntry);
  var runtime=null,destroyed=false,navigationSequence=0;
  function removeCurrentProgress(){
    var items=readProgress(storage).filter(function(item){return !item||item.key!==key;});
    writeProgress(storage,items);
  }
  function prepareResumeForTitle(title){
    var selectedTitle=text(title||displayTitle||route.title).trim();
    if(!selectedTitle)return 0;
    displayTitle=selectedTitle;
    key=progressKey(route,displayTitle);
    var entry=findProgress(storage,key);
    resumeAt=entry&&Number(entry.position)>5?Number(entry.position):0;
    resumeRestored=resumeAt<=0;
    context=buildContext(route,entry);
    context.media.title=displayTitle;
    if(runtime&&typeof runtime.updateContext==='function'){
      var previousAutoSearch,hadAutoSearch=!!(runtime.options&&Object.prototype.hasOwnProperty.call(runtime.options,'autoSearch'));
      if(runtime.options){previousAutoSearch=runtime.options.autoSearch;runtime.options.autoSearch=false;}
      try{runtime.updateContext(context);}
      finally{if(runtime.options){if(hadAutoSearch)runtime.options.autoSearch=previousAutoSearch;else delete runtime.options.autoSearch;}}
    }
    return resumeAt;
  }
  function persist(position,duration){
    position=Number(position)||0;duration=Number(duration)||0;
    if(destroyed||resumeAt>0&&!resumeRestored||!duration||!isFinite(duration)||position<1)return false;
    var items=readProgress(storage).filter(function(item){return !item||item.key!==key;});
    if(position/duration>=0.92){writeProgress(storage,items);return true;}
    items.unshift({key:key,tmdbId:route.tmdbId||'',title:displayTitle,season:route.season,episode:route.episode,
      episodeName:route.episodeName,poster:route.poster,position:Math.floor(position),duration:Math.floor(duration),updatedAt:Date.now()});
    writeProgress(storage,items);
    return true;
  }
  function handleEvent(event){
    if(!event||event.eventVersion!==1||destroyed)return;
    if(event.media&&event.media.seriesId&&event.media.seriesId!==context.media.seriesId)return;
    if(event.media&&event.media.episodeId&&event.media.episodeId!==context.media.episodeId)return;
    if(event.type==='discovery.selected'&&event.data&&event.data.title){
      displayTitle=text(event.data.title);
      var nextKey=progressKey(route,displayTitle);
      if(nextKey!==key)key=nextKey;
    }
    if(event.type==='playback.resume-applied')resumeRestored=true;
    if(event.type==='diagnostic.summary'&&event.data&&event.data.category==='resume'&&event.data.code==='resume-failed')resumeRestored=true;
    if(event.type==='playback.progress'&&event.data)persist(event.data.position,event.data.duration);
    if(event.type==='playback.ended'&&event.data)persist(event.data.position,event.data.duration);
    if(event.type==='episode.navigation-requested'){
      var request=event.data||{},direction=Number(request.direction);
      if(direction!==1&&direction!==-1)return;
      if(request.fromEpisodeId&&request.fromEpisodeId!==context.media.episodeId)return;
      var sequence=++navigationSequence;
      if(typeof options.resolveEpisode==='function'){
        return Promise.resolve().then(function(){
          return options.resolveEpisode({direction:direction,route:Object.assign({},route),context:context});
        }).then(function(resolved){
          if(destroyed||sequence!==navigationSequence)return null;
          if(!resolved)return {available:false,reason:'catalogue-episode-unavailable',seriesId:context.media.seriesId};
          var next=resolved.route||resolved;
          var nextSeason=positive(next.season,route.season);
          var nextEpisode=positive(next.episode,null);
          if(!nextEpisode)throw new Error('Tsukiro catalogue resolver returned an invalid episode.');
          if(!displayTitle||displayTitle==='Unknown anime')throw new Error('Select a Yozora title before switching episodes; the active stream has been kept intact.');
          var nextRoute=Object.assign({},route,{season:nextSeason,episode:nextEpisode,
            episodeName:text(next.episodeName||next.name||('Episode '+nextEpisode)),
            episodeCount:positive(next.episodeCount,route.episodeCount)});
          if(seriesIdentity(nextRoute)!==context.media.seriesId)throw new Error('Tsukiro catalogue resolver changed the active series identity.');
          route.season=nextRoute.season;route.episode=nextRoute.episode;route.episodeName=nextRoute.episodeName;route.episodeCount=nextRoute.episodeCount;
          key=progressKey(route,displayTitle);
          var nextEntry=findProgress(storage,key);
          resumeAt=nextEntry&&Number(nextEntry.position)>5?Number(nextEntry.position):0;
          resumeRestored=resumeAt<=0;
          context=buildContext(route,nextEntry);
          context.media.title=displayTitle;
          // Runtime.updateContext() rebuilds the player/stream and normally auto-searches
          // through WatchUI. The adapter owns restoration, so suppress that implicit
          // search for this synchronous rebuild and perform exactly one awaited search
          // below. Two concurrent searches can race and leave the new episode unresolved.
          var autoSearchSetting;
          var hasAutoSearchSetting=!!(runtime&&runtime.options&&Object.prototype.hasOwnProperty.call(runtime.options,'autoSearch'));
          if(runtime&&runtime.options) {
            autoSearchSetting=runtime.options.autoSearch;
            runtime.options.autoSearch=false;
          }
          try {
            if(runtime&&typeof runtime.updateContext==='function')runtime.updateContext(context);
          } finally {
            if(runtime&&runtime.options) {
              if(hasAutoSearchSetting)runtime.options.autoSearch=autoSearchSetting;
              else delete runtime.options.autoSearch;
            }
          }
          var navigation={available:true,direction:direction,season:route.season,episode:route.episode,
            targetEpisode:route.episode,episodeCount:route.episodeCount,seriesId:context.media.seriesId,
            episodeId:context.media.episodeId,context:context};
          if(typeof root.CustomEvent==='function'&&root.dispatchEvent)root.dispatchEvent(new root.CustomEvent('tsukiro:episode-navigation-applied',{detail:navigation}));
          var restoreSelection=Promise.resolve();
          if(runtime&&displayTitle&&typeof runtime.getDiscoveryResults==='function'){
            var wanted=normalizeTitle(displayTitle),existingResults=runtime.getDiscoveryResults()||[],existingMatch=-1;
            for(var existingIndex=0;existingIndex<existingResults.length;existingIndex++){
              if(normalizeTitle(existingResults[existingIndex].title)===wanted){existingMatch=Number(existingResults[existingIndex].index);break;}
            }
            if(existingMatch>=0){
              // Runtime carries the selected provider identity across episode contexts.
              // Re-select it and resolve directly instead of repeating catalogue discovery.
              runtime.selectResult(existingMatch);
              restoreSelection=typeof runtime.resolve==='function'?runtime.resolve():Promise.resolve(null);
            }else if(typeof runtime.search==='function'){
              restoreSelection=runtime.search(displayTitle).then(function(searchResult){
                if(destroyed||sequence!==navigationSequence)return null;
                var results=searchResult&&Array.isArray(searchResult.results)?searchResult.results:(runtime.getDiscoveryResults()||[]);
                var match=-1;
                for(var i=0;i<results.length;i++)if(normalizeTitle(results[i].title)===wanted){match=Number(results[i].index);break;}
                if(match<0)throw new Error('Yozora found no exact match for the previously selected title on episode '+route.episode+'. Search returned '+results.length+' result(s).');
                runtime.selectResult(match);
                return typeof runtime.resolve==='function'?runtime.resolve():null;
              });
            }
          }
          return restoreSelection.then(function(){
            if(destroyed||sequence!==navigationSequence)return null;
            if(typeof options.onNavigate==='function')options.onNavigate(navigation,route,context);
            return navigation;
          });
        }).catch(function(error){
          if(typeof options.onEvent==='function')try{options.onEvent({eventVersion:1,type:'host.navigation-error',media:context.media,data:{message:text(error&&error.message||error)}});}catch(ignore){}
          return null;
        });
      }
      var navigation=dispatchNavigation(route,request,context);
      if(navigation.available&&typeof options.onNavigate==='function')options.onNavigate(navigation,route);
      else if(!navigation.available&&typeof options.onEvent==='function')try{options.onEvent({eventVersion:1,type:'host.navigation-unavailable',media:context.media,data:navigation});}catch(ignore){}
      return navigation;
    }
    if(typeof options.onEvent==='function')try{options.onEvent(event);}catch(ignore){}
  }
  return ensureLoader(config).then(function(loader){
    if(destroyed)throw new Error('Tsukiro host adapter was destroyed before Runtime mount.');
    return loader.mount({target:target,channel:config.channel,manifestUrl:config.manifestUrl,context:context,onEvent:handleEvent});
  }).then(function(instance){
    if(destroyed){if(instance&&typeof instance.destroy==='function')instance.destroy();throw new Error('Tsukiro host adapter was destroyed during Runtime mount.');}
    runtime=instance;
    var hostApi={
      runtime:runtime,
      route:route,
      getContext:function(){return context;},
      getProgressKey:function(){return key;},
      prepareResumeForTitle:prepareResumeForTitle,
      destroy:function(){if(destroyed)return;destroyed=true;navigationSequence++;if(runtime&&typeof runtime.destroy==='function')runtime.destroy();runtime=null;releaseTarget();},
      getRuntimeInfo:function(){return runtime&&runtime.getRuntimeInfo?runtime.getRuntimeInfo():null;}
    };
    Object.defineProperty(hostApi,'context',{enumerable:true,get:function(){return context;}});
    return hostApi;
  }).catch(function(error){
    releaseTarget();
    if(!destroyed&&target){
      while(target.firstChild)target.removeChild(target.firstChild);
      var message=root.document.createElement('p');
      message.setAttribute('role','alert');
      message.textContent='Yozora Watch Runtime is unavailable. Return to the catalogue and try again.';
      target.appendChild(message);
    }
    if(typeof options.onError==='function')try{options.onError(error);}catch(ignore){}
    throw error;
  });
}
root.TsukiroYozoraHostAdapter={
  version:'1.0.0',
  mount:mount,
  parseRoute:parseRoute,
  buildContext:buildContext,
  progressKey:progressKey,
  readProgress:readProgress
};
})(typeof window!=='undefined'?window:this);
