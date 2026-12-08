(function(root) {
  'use strict';
  const BASELINE = 'dos:ecf35aaf76d8a754ae4e2a6867f9f160f26496317c8d929e2002bbac095c46f3';
  const KEYS = ['schema','baseline_id','protagonist_id','port_id','position','direction','date','gold','stage','building_id','flags'];
  const MAX_BYTES = 1024 * 1024;
  // Actual unsigned canonical bytes, not signed number syntax or $ end-of-line.
  const hex=(s,max)=>typeof s==='string'&&s.length<=max&&s.length%2===0&&!/[^0-9a-f]/.test(s);
  function checkWorld(state) {
    const keys = [...KEYS,'fleet','market_rates','story','voyage','campaign','source'];
    if (!state || typeof state !== 'object' || Array.isArray(state) || Object.keys(state).length !== keys.length || keys.some(k => !(k in state)))
      throw new Error('invalid world snapshot');
    if (state.schema !== 13 || state.baseline_id !== BASELINE) throw new Error('incompatible content');
    const integer = (v, lo, hi) => Number.isSafeInteger(v) && v >= lo && v <= hi;
    if (!integer(state.protagonist_id,0,5) || !integer(state.port_id,0,129) || !integer(state.direction,0,3) || !integer(state.gold,0,600000000))
      throw new Error('invalid world values');
    if (!Array.isArray(state.position) || state.position.length !== 2 || state.position.some(v => !integer(v,0,94)))
      throw new Error('invalid player position');
    if (!Array.isArray(state.date) || state.date.length !== 4 || !integer(state.date[0],1500,1700) || !integer(state.date[1],1,12) || !integer(state.date[2],1,31) || !integer(state.date[3],0,1439))
      throw new Error('invalid world date');
    if (!['port','building','sea'].includes(state.stage) || !integer(state.building_id,0,12) || (state.stage !== 'building' && state.building_id !== 0) || (state.stage === 'building' && state.building_id === 0))
      throw new Error('invalid building stage');
    if (!state.flags || typeof state.flags !== 'object' || Array.isArray(state.flags) || Object.values(state.flags).some(v => typeof v !== 'boolean'))
      throw new Error('invalid event flags');
    {
      const fields = ['model_id','name','cargo_capacity','water','food','lumber','shot','cargo',
        'name_id','crew','crew_capacity','nav_percent','gun_capacity','durability','max_durability','captain_id','health','guns','material','tacking','power','figurehead','gun_type','native_id','lookout_percent'];
      if (!Array.isArray(state.fleet) || state.fleet.length > 10) throw new Error('invalid fleet');
      for (const ship of state.fleet) {
        if (!ship || typeof ship !== 'object' || Object.keys(ship).length !== fields.length || fields.some(k=>!(k in ship))) throw new Error('invalid ship');
        if (!integer(ship.model_id,1,25) || typeof ship.name !== 'string' || Array.from(ship.name).length > 8 || !integer(ship.cargo_capacity,0,1200)) throw new Error('invalid ship');
        if (['water','food','lumber','shot'].some(k=>!integer(ship[k],0,65535)) || !Array.isArray(ship.cargo) || ship.cargo.length !== 5) throw new Error('invalid cargo');
        let occupied = Math.floor(ship.water/10)+Math.floor(ship.food/10)+ship.lumber+ship.shot;
        for (const slot of ship.cargo) {
          if (!slot || typeof slot !== 'object' || Object.keys(slot).length !== 2 || !integer(slot.goods_id,-1,45) || !integer(slot.quantity,0,65535) || (slot.goods_id === -1 && slot.quantity !== 0)) throw new Error('invalid cargo slot');
          occupied += slot.quantity;
        }
        if (occupied > ship.cargo_capacity) throw new Error('cargo exceeds capacity');
        {
          if (!['','snr1:132',`model:${ship.model_id}`].includes(ship.name_id) && !(typeof ship.name_id==='string'&&ship.name_id.startsWith('source:')&&ship.name_id.length>7&&hex(ship.name_id.slice(7),28)&&!ship.name_id.slice(7).match(/../g).includes('00')) || !integer(ship.crew,0,500) || !integer(ship.crew_capacity,ship.crew,500) || !integer(ship.nav_percent,0,100) || !integer(ship.gun_capacity,0,150) || !integer(ship.durability,0,100) || !integer(ship.max_durability,ship.durability,100) || !integer(ship.captain_id,0,119)) throw new Error('invalid ship crew/equipment');
        }
        if (!integer(ship.health,0,100) || !integer(ship.guns,0,ship.gun_capacity)) throw new Error('invalid ship health/guns');
        if(!integer(ship.lookout_percent,0,100-ship.nav_percent))throw new Error('invalid crew assignment');
        if(!integer(ship.native_id,-1,39))throw new Error('invalid native ship identity');
        if((![0,1,2,3,4,6].includes(ship.material)||!integer(ship.tacking,0,100)||!integer(ship.power,0,100)||!integer(ship.figurehead,0,10)||!integer(ship.gun_type,0,6)))throw new Error('invalid shipyard fields');
      }
      if (!state.market_rates || typeof state.market_rates !== 'object' || Array.isArray(state.market_rates)) throw new Error('invalid market rates');
      for (const [port,rates] of Object.entries(state.market_rates)) {
        if (!/^(0|[1-9]\d?)$/.test(port) || !Array.isArray(rates) || rates.length !== 10 || rates.some(v=>!integer(v,0,100))) throw new Error('invalid market rates');
      }
    }
    {
      const hidden='hidden_ports';
      const s=state.story,fields=['party','duties','inventory','pending_model','charm','luck','rank','favor',hidden,'scene','cursor','page'];
      if (!s || typeof s!=='object' || Array.isArray(s) || Object.keys(s).length!==fields.length || fields.some(k=>!(k in s))) throw new Error('invalid story');
      for (const [key,max] of [['pending_model',25],['charm',100],['luck',100],['rank',9],['cursor',10000],['page',256]]) if (!integer(s[key],0,max)) throw new Error('invalid story value');
      for (const [key,count,max] of [['party',30,119],[hidden,130,129]]) if (!Array.isArray(s[key]) || s[key].length>count || new Set(s[key]).size!==s[key].length || s[key].some(v=>!integer(v,0,max))) throw new Error('invalid story list');
      if (!Array.isArray(s.inventory) || s.inventory.length!==20 || s.inventory.some(v=>!integer(v,-1,99))) throw new Error('invalid story inventory');
      if (typeof s.scene!=='string' || s.scene.length>64 || (s.scene===''&&(s.cursor!==0||s.page!==0))) throw new Error('invalid story cursor');
      for (const [key,maxId,maxValue] of [['duties',119,6],['favor',29,100]]) {
        if (!s[key] || typeof s[key]!=='object' || Array.isArray(s[key])) throw new Error('invalid story records');
        for (const [id,value] of Object.entries(s[key])) if (!/^(0|[1-9]\d{0,2})$/.test(id) || +id>maxId || !integer(value,0,maxValue)) throw new Error('invalid story record');
      }
    }
    {
      const v=state.voyage,fields=['position','offset','heading','rng','wind_direction','wind_speed','current_direction','current_speed','days','food_ration','water_ration','route_target','running','lost','start_tick'];
      if (!v || typeof v!=='object' || Array.isArray(v) || Object.keys(v).length!==fields.length || fields.some(k=>!(k in v))) throw new Error('invalid voyage fields');
      for (const [key,x,y] of [['position',2159,1078],['offset',59,59]]) if (!Array.isArray(v[key]) || v[key].length!==2 || !integer(v[key][0],0,x) || !integer(v[key][1],0,y)) throw new Error('invalid voyage vector');
      for (const [key,lo,hi] of [['heading',0,8],['rng',0,4294967295],['wind_direction',0,7],['wind_speed',0,7],['current_direction',0,7],['current_speed',0,7],['days',0,255],['food_ration',0,100],['water_ration',0,100],['route_target',-1,99],['start_tick',0,71]]) if (!integer(v[key],lo,hi)) throw new Error('invalid voyage value');
      if (typeof v.running!=='boolean' || typeof v.lost!=='boolean' || (state.stage!=='sea'&&v.running)) throw new Error('invalid voyage flags');
    }
    {
      const c=state.campaign,keys=['account','nation','equipped','ports','fleet_ops','crew'];
      if(!c||typeof c!=='object'||Array.isArray(c)||Object.keys(c).length!==keys.length+(Object.hasOwn(c,'naval_device')?1:0)||keys.some(k=>!(k in c))||!integer(c.account,-1000000,1000000)||!integer(c.nation,0,6))throw new Error('invalid campaign');
      if(Object.hasOwn(c,'naval_device')){
        const d=c.naval_device,fields=['timer','version','pit_ticks','divider','bios_ticks','fm_accumulator','fm_counter','active','hook_bios','handler_calls','remaining','index','old_vector','ds_segment','dac'];
        const bad=()=>{throw new Error('invalid naval device');};
        if(!d||typeof d!=='object'||Array.isArray(d)||Object.keys(d).length!==fields.length||fields.some(k=>!(k in d))||d.version!==1||!integer(d.pit_ticks,0,Number.MAX_SAFE_INTEGER)||typeof d.active!=='boolean')bad();
        const timerKeys=['f0_counter','f0_accumulator','f1_counter','f1_accumulator'];
        if(!d.timer||typeof d.timer!=='object'||Array.isArray(d.timer)||Object.keys(d.timer).length!==4||timerKeys.some(k=>!Object.hasOwn(d.timer,k)||!integer(d.timer[k],0,k.endsWith('accumulator')?255:65535)))bad();
        const ticks=BigInt(d.pit_ticks);
        if(!integer(d.divider,1,16)||d.divider!==Number(1n+(16n-ticks%16n)%16n)||!integer(d.bios_ticks,0,Number.MAX_SAFE_INTEGER)||d.bios_ticks!==Number((ticks+15n)/16n)||!integer(d.fm_accumulator,0,255)||d.fm_accumulator!==Number(ticks*54n%256n)||!integer(d.fm_counter,0,65535)||d.fm_counter!==Number(ticks*54n/256n%65536n))bad();
        if(!integer(d.hook_bios,-1,d.bios_ticks)||!integer(d.handler_calls,0,d.bios_ticks)||!integer(d.remaining,0,16)||!integer(d.index,0,3)||!integer(d.ds_segment,0,65535)||typeof d.dac!=='string'||(d.dac!==''||d.active)&&(!hex(d.dac,96)||d.dac.length!==96||Array.from({length:48},(_,i)=>parseInt(d.dac.slice(i*2,i*2+2),16)).some(v=>v>63)))bad();
        if(d.hook_bios===-1){if(d.active||d.handler_calls||d.remaining||d.index||!Array.isArray(d.old_vector)||d.old_vector.length||d.ds_segment)bad();}
        else{
          if(d.dac===''||!Array.isArray(d.old_vector)||d.old_vector.length!==2||d.old_vector.some(v=>!integer(v,0,65535))||d.handler_calls>d.bios_ticks-d.hook_bios||d.active&&d.handler_calls!==d.bios_ticks-d.hook_bios)bad();
          const calls=BigInt(d.handler_calls);
          if(d.remaining!==16-Number(calls%17n)||d.index!==Number(calls/17n%4n))bad();
        }
      }
      if(!c.equipped||typeof c.equipped!=='object'||Object.keys(c.equipped).length!==2||!integer(c.equipped.weapon,-1,19)||!integer(c.equipped.armor,-1,19))throw new Error('invalid equipment');
      if(!c.ports||typeof c.ports!=='object'||Array.isArray(c.ports))throw new Error('invalid economic ports');
      for(const [id,p] of Object.entries(c.ports)){
        const fields=['economy','industry','support','market_investment','shipyard_investment'];
        if(!/^(0|[1-9]\d?)$/.test(id)||!p||typeof p!=='object'||Object.keys(p).length!==5||fields.some(k=>!(k in p))||!integer(p.economy,0,1000)||!integer(p.industry,0,1000)||!integer(p.market_investment,0,50000)||!integer(p.shipyard_investment,0,50000)||!Array.isArray(p.support)||p.support.length!==6||p.support.some(v=>!integer(v,0,100)))throw new Error('invalid economic port');
      }
      {
        const o=c.fleet_ops,fields=['orders','reserve','used_stock','ban','rare_figureheads','rare_guns'];
        if(!o||typeof o!=='object'||Object.keys(o).length!==6||fields.some(k=>!(k in o))||typeof o.ban!=='boolean'||!integer(o.rare_figureheads,1,10)||!integer(o.rare_guns,1,7)||!o.orders||typeof o.orders!=='object'||Array.isArray(o.orders)||!Array.isArray(o.reserve)||o.reserve.length>30||!Array.isArray(o.used_stock)||o.used_stock.length>3)throw new Error('invalid fleet operations');
        const nested=ship=>checkWorld({...state,fleet:[ship],campaign:{...c,fleet_ops:{...o,orders:{},reserve:[]}}});
        for(const [port,order] of Object.entries(o.orders)){
          if(!/^(0|[1-9]\d?)$/.test(port)||!order||Object.keys(order).length!==3||!integer(order.days,0,100)||!integer(order.paid,0,600000000)||!order.ship)throw new Error('invalid ship order');nested(order.ship);
        }
        for(const record of o.reserve){if(!record||Object.keys(record).length!==2||!integer(record.port_id,0,99)||!record.ship||record.ship.crew!==0)throw new Error('invalid reserve ship');nested(record.ship);}
        const seen=new Set();for(const stock of o.used_stock){if(!stock||Object.keys(stock).length!==2||!integer(stock.port_id,-1,99)||seen.has(stock.port_id)||!Array.isArray(stock.models)||stock.models.length!==5||stock.models.some(v=>!integer(v,0,25)))throw new Error('invalid used stock');seen.add(stock.port_id);}
      }
      {
        const crew=c.crew,attributes=['leadership','seamanship','knowledge','intuition','courage','swordsmanship','charm','luck'];
        const fields=[...attributes,'navigation_level','battle_level','navigation_experience','battle_experience','loyalty','age','fleet','port','personality','skills','status'];
        if(!crew||typeof crew!=='object'||Array.isArray(crew)||Object.keys(crew).length!==3||!crew.sailors||typeof crew.sailors!=='object'||Array.isArray(crew.sailors)||!crew.wages||typeof crew.wages!=='object'||Array.isArray(crew.wages))throw new Error('invalid crew state');
        for(const [id,record] of Object.entries(crew.sailors)){
          if(!/^(0|[1-9]\d{0,2})$/.test(id)||+id>=120||!record||typeof record!=='object'||Array.isArray(record)||Object.keys(record).length!==fields.length||fields.some(k=>!(k in record)))throw new Error('invalid sailor fields');
          for(const key of fields){const maximum=attributes.includes(key)||['loyalty','navigation_level','battle_level'].includes(key)?100:(key.endsWith('experience')?65535:255);if(!integer(record[key],0,maximum))throw new Error('invalid sailor value');}
          if(record.port>=130&&![254,255].includes(record.port))throw new Error('unknown sailor port');
        }
        for(const [id,wage] of Object.entries(crew.wages))if(!/^(0|[1-9]\d{0,2})$/.test(id)||!state.story.party.includes(+id)||!integer(wage,0,255))throw new Error('invalid mate wage');
        {
          const offer=crew.offer;
          if(!offer||typeof offer!=='object'||Array.isArray(offer))throw new Error('invalid hiring offer');
          if(Object.keys(offer).length&&(Object.keys(offer).length!==4||!integer(offer.id,0,119)||offer.id===state.protagonist_id||state.story.party.includes(offer.id)||!integer(offer.wage,1,20)||!integer(offer.port,0,99)||![2,5].includes(offer.building)||state.stage!=='building'||state.building_id!==offer.building||state.port_id!==offer.port||state.story.scene!==''))throw new Error('hiring offer/location mismatch');
        }
      }
    }
    {
      const ids=[...state.fleet,...state.campaign.fleet_ops.reserve.map(r=>r.ship),...Object.values(state.campaign.fleet_ops.orders).map(o=>o.ship)].map(s=>s.native_id).filter(id=>id>=0);
      if(new Set(ids).size!==ids.length)throw new Error('duplicate native ship identity');
    }
    checkSource(state,integer);
    if(state.port_id>=100){
      const m=state.source.memory,byte=at=>parseInt(m.slice(at*2,at*2+2),16),word=at=>byte(at)+256*byte(at+1),entry=state.source.dispatch.phase==='native_supply_entry',pointer=word(0xc2dc);
      if(m.length!==131072||state.stage==='port'||(state.stage==='building'&&state.building_id!==4)||pointer<0x6a80||pointer>=0x6a80+3700||(pointer-0x6a80)%37||(byte(0xcae)!==state.port_id&&(state.stage!=='sea'||byte(0xcae)!==255))||(!entry&&(byte(0x5f54+22*state.port_id+21)&0x50)!==0x50))throw new Error('invalid special Harbor transport context');
    }
    return JSON.parse(JSON.stringify(state));
  }
  // Mechanical view-only keys from event-pictures.json SHA333b4e21531f8ede937d906f802fd5b6ce58d275e97bc7ea798ca7563599196f.
  // These reject corrupt offline slots; they never authorize a source effect.
  const PICTURE_KEYS = {
    '0:0':['ae4f65f192146d71089aea314c40778f13bfc515c437a96505c602192bd594de','6abc9477e7cfb562ae100605e778f31f873256c093279152cc017ffed88244f1'],
    '0:1':['75922bf94cd40de1c60cd8250d83b8bb85e3b2bf93438acec73b28f35b88c68a','69a4da28a8586858446d32087ec6cee30932b48ceba0db08509db11092c96b09'],
    '0:2':['d9bfce9ab4cc123bdd05faad22da7f0c139406593ec5002427be2dbd93e27b9e','0e7a38b2b2ee40bfc15f0e4d6e024c32f82d65ffe341ff5013f62c7a64877ac0'],
    '0:3':['7cb9094021d24953cd5f888fafcf4340b74d48376929131fbf9d5e3bc6fe1e40','46d23a80c7e567e578effe46b22090f21e6ea472e938b5b76373bcaa8b094541'],
    '0:4':['1fca4370a2e73cd0b17d1e1ea6450e06d460519fcc776686af5fb31213618309','510be48b69d8e014ec200b8b59f4affdb530a35155280731dea68425c425abe3'],
    '1:0':['ae4f65f192146d71089aea314c40778f13bfc515c437a96505c602192bd594de','6abc9477e7cfb562ae100605e778f31f873256c093279152cc017ffed88244f1'],
    '1:1':['75922bf94cd40de1c60cd8250d83b8bb85e3b2bf93438acec73b28f35b88c68a','69a4da28a8586858446d32087ec6cee30932b48ceba0db08509db11092c96b09'],
    '1:2':['1fca4370a2e73cd0b17d1e1ea6450e06d460519fcc776686af5fb31213618309','510be48b69d8e014ec200b8b59f4affdb530a35155280731dea68425c425abe3'],
    '1:3':['d5261ea771c23b3fdb41a74080fca2062085cff38e96eea6f56f6c0420fcfcda','985d585cc5a9400e1494c93e121e996aa0879194d49dc9f1b81fd59aecbe6755'],
    '1:4':['0d87228f1412f9a82b09c291e229cc5db33c323a2a088e77f6dd2bb8c58206de','eca2d78da99e087538e98085cd63cf6b2e453fff88b5e509e8e349dc951c8a91'],
    '1:5':['2b8d6c3090a8da0e604dc49301e5e051b00bd1ac034548acaef6dfa9d2c77f08','1c796e8eef31d9843d1b5ab6ee2948ce1e34dd502be93943fcf0398737a97c14'],
    '2:0':['58c140b2a59ae70987b85abedfeb2720e97bfe95e12c4eb9adae8d3e75ffe34b','5ed79510f9a84361ae7edf6a622f73126e3d85e9e41600bb92ca80a96c384443'],
    '2:1':['3a56a416db0298b17dd85166817b9a43888008a1eb7b063b2feb01bd3707e313','753e750f4575b2632c53ed3e3b2a280c132045e7bcaf9514cfa05d49e94d08e1'],
    '2:2':['56965460055a10234954317539ad9bdcd8ba385775bb08e044ae72794d1a3a11','cd0721d4fae7fab1e30dacb606487f2991dd0b948efc83abfc99f3f7b21041db'],
    '2:3':['43cdd3cd1a630d076d224a84298487e5499c046fe3cb5ee2387c9dcfd87e29bc','00b096394f3b83a6b81c5acac1658338766ee4315c74444c912c6a74d1b5f617'],
    '2:4':['34738400359ea34e440828d5a59e14a66d462ae2767c7130e7f5f702d9ddd9fa','cf17ef25e4150456a67b4a233af08114673ff5f2b6fda3b8fe5da2c355585a0d'],
    '3:0':['dc7fe46898373688c53aa6fde04502eae17a2ba31bf8b90f3e0b037901205677','29bc87dd75565803dd851d48e974b453daf6f1b42ad8bf3c5beebdd994ed38e0'],
    '3:1':['56657ead3a2183b4fc5de65ecd82a996533c14cb43f8b2d75d83798c8f1b22c8','71bd1d9839176636b48ba20776515719a2aabcd94ca019a1a31d613c860bf035'],
    '3:2':['c98f8eddb5fdbbed987e9cc7bf61584a7d2bf758044c1fb671f7de6d3574c9e4','f06f2c2943e4744b4663dfa4ac07c4b9c570e9e9053dfa04ef8cba6a7614db7c'],
    '3:3':['6d6db1193bbad422cd8bb3886bd58f2e8ed9a1273b599205b025e8525f78d0c3','7acf70df5a2dd9a740dcdd84bf31cce458b07254b3e5d0013bdde82bddd87765'],
    '3:4':['1d73c605d72b6fdbe4d16fe7fc5636aca1c7cb57a7c25ae831797c1237013bd8','ff71521b191d4f37c9818f8a7a094fd38612ceac667a5dd3c859db3da4a7b5e2'],
    '4:0':['449d356f8d6ab9882b1db80497cb6192256edc48f59963390f276bd2b5f1ca1e','2fe721506f131ccba544a88a1c3910c18b46b8b5d3f837b480933846a0eb47ce'],
    '4:1':['8ec8b6ba0c2fdad752130b50239bfb602642a7e7cd901d4cfb9f6aad79fb89ea','76b53bd84ad215e47ebccd77a8c7ee1d46c9751857291bc2fb6d9913b865d4b4'],
    '4:2':['fb8eb7884ad19d0defc95cfec63c596ff7378f3522c30af3c5838d25e050b1bb','ca9b6abcd15a915aef91ffd4cf4d73fef6253bc659cba676fd2ea5bca01824ec'],
    '4:3':['01ad6c08eb62bedc9afff3e71ddd78594991764d691a69c1b6b94365627b63e0','4ca2b9e2f6cca869fd5f08d0a97ed117f215927d284a60c1bb14fcc79704a6f6'],
    '4:4':['b166c69bcbe876c23cabaae1d58eba958be91c1c2aee1ea7b1b9a7d27ee02e19','510217b9fffed602c5c044eb3cf59bdbee9ddb19cdf46d6264d7d865be7e3e25'],
    '4:5':['34738400359ea34e440828d5a59e14a66d462ae2767c7130e7f5f702d9ddd9fa','cf17ef25e4150456a67b4a233af08114673ff5f2b6fda3b8fe5da2c355585a0d'],
    '5:0':['f07e7350bbc346bfe6286b3220dd6a28afda0f21a2229e6cb234f7dd3e93e4ad','b1b6a565e659e7e95a7dc15cb19d456e9efb80db260bac939a7411a9297129cc'],
    '5:1':['be51ac58fa8798f7fcccd14cb0844348f51540b052666a1d2573d77b0d3a15d0','696b943b3fe9efc6515bca6b6097ebb9c199246329413fbc731f919d363aa9e9'],
    '5:2':['5447fce5ebe3282e0628c6e6cf49bb065fbcc90929e05b1c09fb7446c5e8f268','064eb5107109b9d79110b0b05e5cdfc30c95d547465ed67bd432b790660218da'],
    '5:3':['5fd0e024c34f77082f0b97ba2777a7f7df4dfdf66561dba8f2ad45b23d2db2ab','f11f55c07ce542b9a6309e37d477f26cf37e2ac443f62fe665113850ec266288']
  };
  // Transport validation; Godot additionally checks the actual catalog context,
  // source instruction bytes, expanded text and canonical restore before commit.
  function checkSource(world,integer) {
    const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>k in o);
    const source=world.source;
    if(!exact(source,['memory','scripts','presentation','duel','dispatch'])||!hex(source.memory,131072)||(source.memory!==''&&source.memory.length!==131072)||!source.scripts||typeof source.scripts!=='object'||Array.isArray(source.scripts))throw new Error('invalid source memory/fields');
    let active=0;
    const keys=['id','section','subsection','pc','base','serial','rng','active','message_id','character_id','position','variables','flags','string_buffer','waiting','advance_section','advance_subsection','force_exit','characters','panel_stack'];
    for(const [key,s] of Object.entries(source.scripts)){
      if(!['0',String(world.protagonist_id+1)].includes(key)||!exact(s,keys)||s.id!==+key)throw new Error('foreign/invalid source script');
      for(const [field,lo,hi] of [['id',0,6],['section',0,255],['subsection',0,255],['pc',0,65535],['base',0,65535],['serial',0,4294967295],['rng',0,4294967295],['flags',0,4294967295],['message_id',-1,65535],['character_id',-1,65535],['position',0,255]])if(!integer(s[field],lo,hi))throw new Error('invalid source cursor');
      if(!Array.isArray(s.variables)||s.variables.length!==64||s.variables.some(v=>!integer(v,0,65535))||!hex(s.string_buffer,2048)||['active','advance_section','advance_subsection','force_exit'].some(k=>typeof s[k]!=='boolean')||!s.waiting||typeof s.waiting!=='object'||Array.isArray(s.waiting))throw new Error('invalid source state');
      if((!Array.isArray(s.characters)||s.characters.length!==4||s.characters.some(v=>!integer(v,-1,65535))||!integer(s.position,0,3)||s.characters[s.position]!==s.character_id||!Array.isArray(s.panel_stack)||s.panel_stack.length>2||new Set(s.panel_stack).size!==s.panel_stack.length||s.panel_stack.some(v=>!integer(v,0,3))))throw new Error('invalid source panel slots');
      if(s.section===255&&(s.active||s.subsection!==0||s.flags!==0||s.advance_section||s.advance_subsection||s.panel_stack?.length))throw new Error('invalid disabled source cursor');
      const e=s.waiting;
      if(s.active){if(!Object.keys(e).length)throw new Error('source save must pause at a real event');active++;}
      else if(s.pc!==0||s.base!==0||Object.keys(e).length)throw new Error('inactive source cursor');
      if(Object.keys(e).length){
        const fields=['type','token','opcode','source_hex','offset','next','message_id','character_id','position',...(e.type==='menu'?['choice_count']:[])];
        const types={199:'dialogue',201:'menu',233:'yes_no',232:'duel'};
        const internal=[192,200,204,205,208,212,220,235,236,237,240,241,242,248,254,255];
        if(!s.active||!exact(e,fields)||!integer(e.opcode,192,255)||internal.includes(e.opcode)||e.type!==(types[e.opcode]||'effect')||!hex(e.source_hex,12)||e.source_hex.length<2||parseInt(e.source_hex.slice(0,2),16)!==e.opcode||e.offset!==s.pc||e.next!==e.offset+e.source_hex.length/2||e.token!==`${s.id}:${s.section}:${s.base}:${s.pc}:${s.serial}`||!integer(e.message_id,-1,65535)||e.character_id!==s.character_id||e.position!==s.position||(e.type!=='menu'&&e.message_id!==s.message_id)||(e.type==='menu'&&!integer(e.choice_count,1,256)))throw new Error('invalid source callback');
      }
    }
    {
      const d=source.dispatch;
      if(!d||typeof d!=='object'||Array.isArray(d))throw new Error('invalid source dispatch');
      const native=d.phase==='native_discovery'?d.owner:d.native_owner;
      if(native!==undefined){
        if(!exact(native,['schema','kind','history_hex','pending'])||native.schema!==13||native.kind!=='port_discovery'||!hex(native.history_hex,1536)||native.history_hex.length!==1536||!native.pending||typeof native.pending!=='object'||Array.isArray(native.pending))throw new Error('invalid native history');
        const p=native.pending;
        if(Object.keys(p).length){
          if(!exact(p,['schema','kind','status','world_hash','history_hex','event','presentation','token','seal'])||p.schema!==13||p.kind!=='port_announcement'||p.status!=='awaiting_prompt'||['world_hash','token','seal'].some(k=>!hex(p[k],64)||p[k].length!==64)||p.history_hex!==native.history_hex||!exact(p.event,['port_id','announcement_type','flags_before','flags_after','history_slot','history_record','adventure_fame_before','adventure_fame_nominal','adventure_fame_delta','adventure_fame_after'])||!integer(p.event.port_id,0,129)||p.event.announcement_type!==0||!integer(p.event.history_slot,0,47)||!integer(p.event.flags_before,0,255)||(p.event.flags_before&48)||p.event.flags_after!==(p.event.flags_before|16)||!Array.isArray(p.event.history_record)||p.event.history_record.length!==8||p.event.history_record.some(v=>!integer(v,0,65535))||p.event.history_record[1]!==9||p.event.history_record[2]!==p.event.port_id||world.stage!=='sea'||active||world.story.scene!=='')throw new Error('invalid native announcement');
          if(!exact(p.presentation,['status','header_source_hex','format_source_hex','name_source_hex','name_ds','fame','required_inputs'])||p.presentation.status!=='pending_source_presentation'||p.presentation.header_source_hex!=='9ef298778139'||p.presentation.format_source_hex!=='a0f49ea12573a0aa81390a'||!hex(p.presentation.name_source_hex,32)||p.presentation.name_ds!==0x5f54+22*p.event.port_id+4||JSON.stringify(p.presentation.required_inputs)!=='["enter","escape"]')throw new Error('invalid native presentation');
          const nominal=p.event.adventure_fame_nominal,old=p.event.adventure_fame_before,delta=Math.min((50000-old)&65535,nominal);
          if(!integer(old,0,65535)||!integer(nominal,0,6375)||(p.event.port_id>=100?nominal!==50:nominal%25)||p.event.adventure_fame_delta!==delta||p.event.adventure_fame_after!==((old+delta)&65535))throw new Error('invalid native fame');
          active++;
        }
      }
      if(d.phase==='native_discovery'){
        if(!exact(d,['phase','owner','page'])||!integer(d.page,0,256)||(!Object.keys(d.owner.pending).length&&d.page!==0))throw new Error('invalid native dispatch');
      }else if(d.phase==='native_supply_entry'){
        const o=d.owner,hash=s=>hex(s,64)&&s.length===64,ram=s=>hex(s,131072)&&s.length===131072,record=n=>integer(n,0x12b6,0x12b6+50*119)&&(n-0x12b6)%50===0;
        if(!exact(d,['phase','owner','page','native_owner'])||d.page!==0||!native||Object.keys(native.pending).length||!exact(o,['schema','kind','port_id','baseline_hash','plan','token'])||o.schema!==13||o.kind!=='native_supply_entry'||!integer(o.port_id,100,129)||o.port_id!==world.port_id||!hash(o.baseline_hash)||!hash(o.token)||world.stage!=='sea'||world.voyage.running||active||world.story.scene!==''||!ram(source.memory))throw new Error('invalid supply entry envelope');
        const p=o.plan;
        if(!exact(p,['schema','kind','sequence','history_hex','records_hex','final_hex'])||p.schema!==13||p.kind!=='special_arrival_plan'||!hex(p.history_hex,1536)||p.history_hex.length!==1536||!hex(p.records_hex,24576)||p.records_hex.length!==24576||p.final_hex!=='')throw new Error('invalid supply entry plan');
        const q=p.sequence,entry=e=>exact(e,['slot','record','amount','mode'])&&integer(e.slot,-1,29)&&record(e.record)&&integer(e.amount,0,10000)&&integer(e.mode,0,2);
        if(!exact(q,['schema','owner','status','memory_hex','entries','cursor','pending','trace'])||q.schema!==13||q.owner!=='native.navigation.arrival.sequence'||q.status!=='awaiting_ack'||!ram(q.memory_hex)||!Array.isArray(q.entries)||q.entries.length<1||q.entries.length>31||!q.entries.every(entry)||!integer(q.cursor,1,q.entries.length)||!Array.isArray(q.trace)||q.trace.length!==q.cursor||q.trace.some((t,i)=>!exact(t,['slot','record','amount','mode','gained'])||!integer(t.gained,0,100)||['slot','record','amount','mode'].some(k=>t[k]!==q.entries[i][k])))throw new Error('invalid supply entry sequence');
        const g=q.pending,last=q.trace[q.trace.length-1];
        if(!exact(g,['schema','owner','status','record','mode','before_hex','memory_hex','deltas','token'])||g.schema!==13||g.owner!=='native.navigation.growth'||g.status!=='awaiting_ack'||!record(g.record)||g.record!==last.record||g.mode!==last.mode||last.gained<=0||!ram(g.before_hex)||g.memory_hex!==q.memory_hex||!Array.isArray(g.deltas)||g.deltas.length!==3||g.deltas.some(n=>!integer(n,0,2))||!hash(g.token))throw new Error('invalid supply growth frame');
        // Bounded plain-value transport only; Godot checks canonical ROM, complete DS, tokens and history.
        active++;
      }else if(d.phase==='native_discovery_menu'){
        const o=d.owner,ram=s=>hex(s,131072)&&s.length===131072,u16=(s,a)=>parseInt(s.slice(a*2,a*2+2),16)+256*parseInt(s.slice(a*2+2,a*2+4),16);
        if(!exact(d,['phase','owner','page'])||d.page!==0||!exact(o,['schema','kind','baseline_dispatch','private_memory'])||o.schema!==13||o.kind!=='discovery_five_row_menu'||world.stage!=='sea'||world.voyage.running||world.voyage.lost||world.fleet.length!==1||active||world.story.scene!==''||!ram(source.memory)||!ram(o.private_memory))throw new Error('invalid discovery menu envelope');
        const b=o.baseline_dispatch,p=o.private_memory,index=parseInt(p.slice(0x8246*2,0x8246*2+2),16),bonus=u16(p,0xbc18),actor=0x12b6+50*world.protagonist_id,fleet=0x2e76+133*parseInt(source.memory.slice((actor+44)*2,(actor+45)*2),16);
        if(!exact(b,['phase','owner','page'])||b.phase!=='native_discovery'||b.page!==0||!b.owner?.pending||Object.keys(b.owner.pending).length||index>99||bonus>75||bonus%5||fleet>=0x52d4||parseInt(source.memory.slice(0x12b5*2,0x12b6*2),16)!==world.protagonist_id||parseInt(p.slice(0x12b5*2,0x12b6*2),16)!==world.protagonist_id||u16(source.memory,0xc2ce)!==actor||u16(p,0xc2ce)!==actor||u16(source.memory,0xc2d4)!==fleet||u16(p,0xc2d4)!==fleet||(parseInt(p.slice((0x7f8c+7*index+6)*2,(0x7f8c+7*index+7)*2),16)&0xf0)!==0x40)throw new Error('invalid discovery menu baseline or prefix');
        const ship=world.fleet[0],id=ship.native_id,byte=(s,a)=>parseInt(s.slice(a*2,a*2+2),16),slot=fleet+43,instance=0x5892+22*id;
        const singleSlot0=s=>integer(id,0,39)&&Array.from({length:10},(_,i)=>(byte(s,slot+9*i+8)&0x30)===0x10).every((enabled,i)=>enabled===(i===0))&&byte(s,slot+7)===id&&u16(s,slot)===ship.crew&&[[2,'durability'],[3,'max_durability'],[4,'tacking'],[5,'power'],[6,'guns']].every(([offset,key])=>byte(s,slot+offset)===ship[key])&&byte(s,instance+15)===ship.model_id-1&&(byte(s,instance+16)&15)===ship.material&&byte(s,instance+17)===ship.gun_capacity&&u16(s,instance+18)===ship.crew_capacity&&u16(s,instance+20)===ship.cargo_capacity;
        if(!singleSlot0(source.memory)||!singleSlot0(p))throw new Error('invalid discovery menu slot0 instance registry');
        // Fixed plain transport only; Godot proves the entire past DS prefix without publishing RNG/costs.
        checkWorld({...world,source:{...source,dispatch:b}});active++;
      }else if(d.phase==='native_battle'){
        const o=d.owner;
        if(!exact(d,['phase','owner','page'])||d.page!==0||!exact(o,['schema','kind','baseline_dispatch','packet'])||o.schema!==13||!['naval_human_menu','naval_turn_ready','naval_human_cannon_step','naval_duel_menu'].includes(o.kind)||!Object.hasOwn(world.campaign,'naval_device')||world.stage!=='sea'||active||world.story.scene!==''||source.memory.length!==131072||!o.baseline_dispatch||typeof o.baseline_dispatch!=='object'||Array.isArray(o.baseline_dispatch)||o.baseline_dispatch.phase==='native_battle')throw new Error('invalid battle envelope');
        const p=o.packet;
        if(!exact(p,['schema','raw_bytes','raw_sha256','zstd_sha256','zstd_b64'])||p.schema!==1||!integer(p.raw_bytes,1,33554432)||!hex(p.raw_sha256,64)||p.raw_sha256.length!==64||!hex(p.zstd_sha256,64)||p.zstd_sha256.length!==64||typeof p.zstd_b64!=='string'||p.zstd_b64.length>Math.ceil(MAX_BYTES/3)*4||p.zstd_b64.length%4||/[^A-Za-z0-9+/=]/.test(p.zstd_b64))throw new Error('invalid battle packet metadata');
        let bytes;try{bytes=atob(p.zstd_b64);}catch(_){throw new Error('invalid battle packet base64');}
        if(btoa(bytes)!==p.zstd_b64||bytes.length<4||bytes.length>MAX_BYTES||[0x28,0xb5,0x2f,0xfd].some((byte,index)=>bytes.charCodeAt(index)!==byte))throw new Error('invalid battle packet framing');
        // Transport only: Godot checks decompression, fixed roles and all capabilities.
        checkWorld({...world,source:{...source,dispatch:o.baseline_dispatch}});
      }else if(Object.keys(d).length){
        const phases=['shared','protagonist','guild_task','audience_national','audience_protagonist','audience_shared'];
        const sharedOwner=['shared','guild_task','audience_national','audience_shared'].includes(d.phase);
        const building=d.phase.startsWith?.('audience_')?6:(d.phase==='guild_task'?7:d.qualifier+1);
        const ordinary=['shared','protagonist'].includes(d.phase);
        if(!exact(d,['phase','selector','qualifier','shared_section','force_exit',...(native!==undefined?['native_owner']:[])])||!phases.includes(d.phase)||!integer(d.selector,0,129)||!integer(d.qualifier,0,21)||!integer(d.shared_section,0,255)||typeof d.force_exit!=='boolean'||(ordinary&&(d.qualifier>11||!source.scripts['0']))||(d.phase==='guild_task'&&(d.qualifier!==6||d.force_exit))||(d.phase.startsWith('audience_')&&(d.qualifier!==(d.phase==='audience_national'?5:21)||d.force_exit))||!source.scripts[sharedOwner?'0':String(world.protagonist_id+1)]?.active||(sharedOwner&&source.scripts['0'].section!==d.shared_section)||world.stage!=='building'||world.port_id!==d.selector||world.building_id!==building)throw new Error('invalid source dispatch ownership/building');
      }
    }
    {
      const d=source.duel;
      if(!d||typeof d!=='object'||Array.isArray(d))throw new Error('invalid source duel');
      if(Object.keys(d).length){
        const s=d.session;
        if(!exact(d,['token','session'])||typeof d.token!=='string'||!/^\d+:\d+:\d+:\d+:\d+$/.test(d.token)||!exact(s,['mode','opponent','balance','turn','histories','fighters','npc_move','outcome','last_damage','last_attack','last_defense'])||s.mode!=='script'||s.opponent===world.protagonist_id)throw new Error('invalid source duel fields');
        for(const [k,hi] of [['opponent',119],['balance',200],['turn',20],['npc_move',2],['last_damage',99],['last_attack',2],['last_defense',2]])if(!integer(s[k],0,hi))throw new Error('invalid duel value');
        if(!Array.isArray(s.histories)||s.histories.length!==2||s.histories.some(h=>!integer(h,0,255)||[0,2,4,6].some(bit=>((h>>bit)&3)===3))||!Array.isArray(s.fighters)||s.fighters.length!==2||s.fighters.some(f=>!exact(f,['swordsmanship','battle_level','weapon','family','armor'])||!integer(f.swordsmanship,0,100)||!integer(f.battle_level,0,100)||!integer(f.weapon,0,40)||!integer(f.family,0,3)||!integer(f.armor,0,70)))throw new Error('invalid duel fighters/history');
        if(!['','win','loss'].includes(s.outcome)||(s.outcome===''&&(s.turn===20||[0,200].includes(s.balance)))||(s.outcome!==''&&s.outcome!==(s.balance>100?'win':'loss')))throw new Error('invalid duel outcome');
        if(s.outcome!==''&&(s.turn===0||(s.turn<20&&![0,200].includes(s.balance))))throw new Error('invalid duel completion');
        if(s.outcome===''&&parseInt(source.memory.slice(0x9c2a*2,0x9c2a*2+2),16)!==s.balance)throw new Error('source duel balance mismatch');
        const parts=d.token.split(':').map(Number);if(parts.some(n=>!Number.isSafeInteger(n))||parts[1]>255||parts[2]>65535||parts[3]>65535||parts[4]>4294967295||d.token!==parts.join(':'))throw new Error('invalid duel token');
        const owner=source.scripts[String(world.protagonist_id+1)];
        if(!owner||d.token.split(':')[0]!==String(world.protagonist_id+1)||(s.outcome===''&&(!owner.active||owner.waiting.type!=='duel'||owner.waiting.token!==d.token||parseInt(owner.waiting.source_hex.slice(2,4),16)!==s.opponent))||(s.outcome!==''&&owner.waiting.token===d.token))throw new Error('source duel callback mismatch');
      }
    }
    const ui=source.presentation;
    if(active&&source.memory.length===131072){
      const at=0x12ae*2;
      const wallet=Array.from({length:4},(_,i)=>parseInt(source.memory.slice(at+i*2,at+i*2+2),16)).reduce((n,b,i)=>n+b*2**(i*8),0);
      if(wallet!==world.gold)throw new Error('source/world wallet mismatch');
    }
    if(active>1||(active&&world.story.scene!=='')||(source.memory===''&&Object.keys(source.scripts).length)||!exact(ui,['page','music_track','panel_epoch',...'picture ending payroll retirement_seen sea_frame'.split(' ').filter(k=>ui&&Object.prototype.hasOwnProperty.call(ui,k))])||!integer(ui.page,0,256)||!integer(ui.music_track,-1,21)||!integer(ui.panel_epoch,0,4294967295)||(!active&&ui.page!==0))throw new Error('invalid source presentation/ownership');
    if(Object.prototype.hasOwnProperty.call(ui,'sea_frame')){
      const p=ui.sea_frame,d=source.dispatch,v=world.voyage,n=2*(1+9216+0xe400+4*38400);
      if(!exact(p,['data','seal'])||!hex(p.seal,64)||p.seal.length!==64||!hex(p.data,n)||p.data.length!==n)throw new Error('invalid sea frame packet');
      const led=parseInt(p.data.slice(0,2),16);
      if(led>7&&led!==255)throw new Error('invalid sea frame indicator');
      if(Object.keys(ui).length!==4||source.memory.length!==131072||d.phase!=='native_discovery'||Object.keys(d.owner.pending).length||active||(Object.keys(source.duel).length&&source.duel.session.outcome==='')||world.story.scene!==''||world.stage!=='sea'||v.running||v.lost||v.route_target!==-1||!world.fleet.length)throw new Error('invalid sea frame owner');
      const byte=at=>parseInt(source.memory.slice(at*2,at*2+2),16),word=at=>byte(at)+256*byte(at+1);
      const person=0x12b6+50*world.protagonist_id,fleet=word(0xc2d4),tick=byte(0x535);
      if(word(0xc2ce)!==person||byte(person+44)>=70||fleet!==0x2e76+133*byte(person+44)||byte(0x12b5)!==world.protagonist_id||byte(0xcae)!==255||byte(0x3ea)!==0||byte(0xa9c8)!==0||tick>=72||byte(0x533)>=12||byte(0x534)>=31||byte(0xc2d6)>1||(byte(0x8c1d)>7&&byte(0x8c1d)!==255))throw new Error('invalid sea frame cursor');
      if(source.memory.slice(0xcaa*2,0xcae*2)!==source.memory.slice(0x532*2,0x536*2)||world.date.join(',')!==[1501+byte(0x532),1+byte(0x533),1+byte(0x534),20*tick].join(','))throw new Error('invalid sea frame date');
      if(v.position[0]!==word(fleet)||v.position[1]!==word(fleet+2)||v.offset[0]!==byte(fleet+24)||v.offset[1]!==byte(fleet+25)||v.heading!==byte(fleet+26)||v.start_tick!==tick||v.days!==byte(0x2e18)||v.rng!==word(0xbd88)+65536*word(0xbd8a)||v.wind_direction*8+v.wind_speed!==(byte(0xcb1)&63)||v.current_direction*8+v.current_speed!==(byte(0xcb2)&63))throw new Error('invalid sea frame voyage');
      for(let i=0;i<48;i++)if(byte(0xbcd6+i)>15)throw new Error('invalid sea frame palette');
    }
    const retired = source.memory.length===131072 && source.memory.slice(0x3ea*2,0x3eb*2)==='10' && source.memory.slice(0x532*2,0x536*2).toLowerCase()==='350c1f00';
    if(Object.prototype.hasOwnProperty.call(ui,'retirement_seen')&&(!retired||ui.retirement_seen!==true))throw new Error('invalid campaign retirement phase');
    if(!retired&&world.date[0]===1554&&source.memory.slice(0x3ea*2,0x3eb*2)==='10')throw new Error('invalid campaign retirement marker');
    if(retired){
      const byte=at=>parseInt(source.memory.slice(at*2,at*2+2),16),person=0x12b6+world.protagonist_id*50;
      const names=[0,13].map(offset=>source.memory.slice((person+offset)*2,(person+offset+13)*2).match(/../g));
      if(world.date.join(',')!=='1554,1,1,0'||world.voyage.running||active||world.story.scene!==''||ui.payroll||byte(0x12b5)!==world.protagonist_id||byte(0xc2ce)+256*byte(0xc2cf)!==person||names.some(name=>!name.includes('00')))throw new Error('invalid campaign retirement context');
    }
    if(Object.prototype.hasOwnProperty.call(ui,'payroll')){
      const p=ui.payroll,byte=at=>parseInt(source.memory.slice(at*2,at*2+2),16);
      const yearEnd=p?.year_end===true;
      if(!exact(p,yearEnd?['total','paid','year_end']:['total','paid'])||!integer(p.total,1,76500)||typeof p.paid!=='boolean')throw new Error('invalid sea payroll notice');
      const wallet=byte(0x12ae)+256*byte(0x12af)+65536*byte(0x12b0)+16777216*byte(0x12b1);
      if(world.stage!=='sea'||world.voyage.lost||source.memory.length!==131072||byte(0xcae)!==255||(byte(0xcb3)&15)||byte(0x12b5)!==world.protagonist_id||wallet!==world.gold)throw new Error('invalid sea payroll context');
      if(yearEnd){
        if(world.date[1]!==12||world.date[2]!==31||world.date[3]!==1420||world.date[0]!==1501+byte(0x532)||byte(0x533)!==11||byte(0x534)!==31||byte(0x535)!==0||byte(0x3ea)!==0)throw new Error('invalid year-end payroll context');
      }else if(world.date[2]!==1||world.date[3]!==0)throw new Error('invalid sea payroll date');
      let total=0;
      for(let slot=0;slot<30;slot++){
        const actor=byte(0x2e1b+slot);
        if(actor===255)continue;
        if(actor>=120||!world.story.party.includes(actor))throw new Error('invalid sea payroll roster');
        if(!p.paid&&!(byte(0x12b6+50*actor+49)&128))throw new Error('invalid unpaid sea payroll roster');
        total+=10*byte(0x2e39+slot);
      }
      if(total!==p.total||(!p.paid&&world.gold>=total))throw new Error('invalid sea payroll amount');
    }
    if(Object.prototype.hasOwnProperty.call(ui,'ending')){
      const end=ui.ending,hero=world.protagonist_id,s=source.scripts[String(hero+1)],e=s?.waiting;
      if(!exact(end,['token','hero','packet_hex','phase'])||end.hero!==hero||!['playing','complete'].includes(end.phase)||typeof end.token!=='string'||!hex(end.packet_hex,66)||end.packet_hex.length!==66||!s?.active||active!==1||e?.type!=='effect'||e.opcode!==244||e.source_hex!==`f4${hero.toString(16).padStart(2,'0')}`||end.token!==e.token||source.memory.length!==131072)throw new Error('invalid ending checkpoint');
      const byte=at=>parseInt(source.memory.slice(at*2,at*2+2),16),person=0x12b6+50*hero;
      if(byte(0x12b5)!==hero||byte(0xc2ce)+256*byte(0xc2cf)!==person)throw new Error('ending current player identity mismatch');
      // MAIN1C916..1C939 builds the current names before copying the 21-byte launcher prefix.
      const names=[];
      for(let part=0;part<2;part++){
        const field=Array.from({length:13},(_,i)=>byte(person+13*part+i)),end=field.indexOf(0);
        if(end<0)throw new Error('ending name terminator required');
        if(part===1)names.push(32);
        names.push(...field.slice(0,end));
      }
      names.push(0);if(names.length>21)throw new Error('ending name packet bounds');
      const prefix=Array.from({length:21},(_,i)=>byte(0xbb14+i));names.forEach((value,i)=>prefix[i]=value);
      const checksum=((hero<<7)^0x1565)&65535;
      const packet=prefix.map(b=>b.toString(16).padStart(2,'0')).join('')+'00000000'+[checksum&255,checksum>>8].map(b=>b.toString(16).padStart(2,'0')).join('')+'000000000000';
      if(end.packet_hex!==packet)throw new Error('ending checkpoint source mismatch');
    }
    if(Object.prototype.hasOwnProperty.call(ui,'picture')){
      const p=ui.picture;
      if(!exact(p,['protagonist','record','x','y','raw_sha256','pixel_indices_sha256'])||p.protagonist!==world.protagonist_id||!integer(p.record,0,255)||p.x!==112||p.y!==24||source.memory.length!==131072)throw new Error('invalid source picture');
      const known=PICTURE_KEYS[`${p.protagonist}:${p.record}`];
      const word=at=>parseInt(source.memory.slice(at*2,at*2+2),16)+256*parseInt(source.memory.slice(at*2+2,at*2+4),16);
      if(!known||p.raw_sha256!==known[0]||p.pixel_indices_sha256!==known[1]||word(0x8a62)!==1||word(0x8a64)!==0xe76)throw new Error('invalid source picture binding');
    }
  }
  async function digest(body) {
    const hash = await crypto.subtle.digest('SHA-256', typeof body==='string'?new TextEncoder().encode(body):body);
    return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2,'0')).join('');
  }
  async function checkRuntimeWire(state) {
    const source=state.source,p=source.presentation.sea_frame;
    if(p&&await digest(source.memory+source.dispatch.owner.history_hex+p.data)!==p.seal)throw new Error('sea frame checkpoint checksum mismatch');
    if(source.dispatch.phase!=='native_battle')return;
    const battle=source.dispatch.owner.packet;
    if(await digest(Uint8Array.from(atob(battle.zstd_b64),byte=>byte.charCodeAt(0)))!==battle.zstd_sha256)throw new Error('battle packet wire checksum mismatch');
  }
  async function seal(state) {
    const body = JSON.stringify(checkWorld(state));
    await checkRuntimeWire(state);
    const raw=JSON.stringify({format: 'uw2-godot-world', body, sha256: await digest(body)});
    if(new TextEncoder().encode(raw).length>MAX_BYTES)throw new Error('invalid save size');
    return raw;
  }
  async function validate(raw) {
    if (typeof raw !== 'string' || new TextEncoder().encode(raw).length > MAX_BYTES) throw new Error('invalid save size');
    const envelope = JSON.parse(raw);
    if (!envelope || envelope.format !== 'uw2-godot-world' || typeof envelope.body !== 'string') throw new Error('invalid world envelope');
    if (await digest(envelope.body) !== envelope.sha256) throw new Error('save checksum mismatch');
    const state=checkWorld(JSON.parse(envelope.body));
    await checkRuntimeWire(state);
    return state;
  }
  function createStore(idb) {
    let queue = Promise.resolve();
    function open() {
      return new Promise((resolve,reject) => {
        const request = idb.open('uw2-godot-world-v1',1);
        let blocked = false;
        request.onupgradeneeded = () => request.result.createObjectStore('world');
        request.onsuccess = () => { if (blocked) request.result.close(); else resolve(request.result); };
        request.onerror = () => reject(request.error);
        request.onblocked = () => { blocked = true; reject(new Error('database blocked')); };
      });
    }
    async function transaction(mode, operation) {
      const db = await open();
      try {
        return await new Promise((resolve,reject) => {
          const tx = db.transaction('world',mode);
          const result = operation(tx.objectStore('world'));
          tx.oncomplete = () => resolve(result());
          tx.onerror = () => reject(tx.error || new Error('world transaction failed'));
          tx.onabort = () => reject(tx.error || new Error('world transaction aborted'));
        });
      } finally { db.close(); }
    }
    async function loadRaw(currentKey = 'current', backupKey = 'backup') {
      const values = await transaction('readonly', store => {
        const current = store.get(currentKey), backup = store.get(backupKey);
        return () => [current.result,backup.result];
      });
      for (const raw of values) {
        if (raw !== undefined) { try { await validate(raw); return raw; } catch (_) {} }
      }
      if (values.every(v => v === undefined)) return null;
      throw new Error('no valid world save or backup');
    }
    async function commit(raw, currentKey = 'current', backupKey = 'backup') {
      const state = await validate(raw);
      let previous = null;
      try { previous = await loadRaw(currentKey,backupKey); }
      catch (error) { if (error.message !== 'no valid world save or backup') throw error; }
      await transaction('readwrite', store => {
        if (previous !== null) store.put(previous,backupKey);
        store.put(raw,currentKey);
        return () => null;
      });
      return state;
    }
    function slotRequest(payload, saving) {
      let value;
      try { value = JSON.parse(payload); } catch (_) { throw new Error('invalid save slot'); }
      const keys = saving ? ['slot','snapshot'] : ['slot'];
      if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== keys.length || keys.some(k => !(k in value)) || !Number.isSafeInteger(value.slot) || value.slot < 0 || value.slot >= 10)
        throw new Error('invalid save slot');
      return value;
    }
    async function run(action,payload) {
      if (action === 'load') { const raw = await loadRaw(); return raw === null ? null : validate(raw); }
      if (action === 'save') return commit(await seal(JSON.parse(payload)));
      if (action === 'save_slot' || action === 'load_slot') {
        const value = slotRequest(payload,action === 'save_slot');
        const currentKey = `slot:${value.slot}:current`, backupKey = `slot:${value.slot}:backup`;
        if (action === 'save_slot') return commit(await seal(value.snapshot),currentKey,backupKey);
        const raw = await loadRaw(currentKey,backupKey);
        if (raw === null) throw new Error('empty save slot');
        return validate(raw);
      }
      if (action === 'list_slots') {
        if (payload !== '') throw new Error('invalid save slot preview request');
        const rows = [];
        // shortcut: previews are advisory across tabs; revalidate the chosen slot before load/overwrite.
        for (let slot = 0; slot < 10; slot++) {
          try {
            const raw = await loadRaw(`slot:${slot}:current`,`slot:${slot}:backup`);
            if (raw === null) rows.push({slot,state:'empty'});
            else {
              const state = await validate(raw);
              const m=state.source.memory,starred=m!==''&&(parseInt(m.slice(2*0xca4,2*0xca4+2),16)&0x42)!==0x42;
              rows.push({slot,state:'ready',protagonist_id:state.protagonist_id,port_id:state.port_id,date:state.date.slice(),starred});
            }
          } catch (error) {
            if (error.message !== 'no valid world save or backup') throw error;
            rows.push({slot,state:'corrupt'});
          }
        }
        return rows;
      }
      if (action === 'export') {
        const raw = await seal(JSON.parse(payload));
        const url = URL.createObjectURL(new Blob([raw],{type:'application/json'}));
        const link = document.createElement('a'); link.href = url; link.download = 'uw2-godot-world.json'; link.click();
        setTimeout(() => URL.revokeObjectURL(url),1000);
        return validate(raw);
      }
      throw new Error('unknown world-store action');
    }
    return {request(action,payload,callback) {
      if (action === 'pick') {
        const input = document.createElement('input'); input.type = 'file'; input.accept = '.json,application/json';
        let completed = false;
        const answer = result => { if (!completed) { completed = true; callback(JSON.stringify(result)); } };
        input.oncancel = () => answer({ok:false,data:null,error:'',cancelled:true});
        input.onchange = async () => {
          const file = input.files[0];
          if (!file) { answer({ok:false,data:null,error:'',cancelled:true}); return; }
          try {
            if (file.size > MAX_BYTES) throw new Error('invalid save size');
            answer({ok:true,data:await validate(await file.text()),error:'',candidate:true});
          } catch (error) { answer({ok:false,data:null,error:String(error)}); }
        };
        input.click(); return;
      }
      const job = () => run(action,payload).then(
        data => callback(JSON.stringify({ok:true,data,error:''})),
        error => callback(JSON.stringify({ok:false,data:null,error:String(error)})));
      queue = queue.then(job,job);
    }};
  }
  if (typeof module !== 'undefined') module.exports = {seal,validate,createStore,checkWorld};
  if (root && root.indexedDB) root.uw2WorldStore = createStore(root.indexedDB);
})(typeof window !== 'undefined' ? window : null);
