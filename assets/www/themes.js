/* Themes: how the whole app looks. Settings > Theme picks one, and `look` puts it on.
   A theme is one entry here, one stylesheet in themes/ (loaded after app.css, and only while the theme is on), a picture of it in themes/ for the picker, and its fonts in fonts/.
   Nothing else has to know about it. What a screen holds, its words, the difficulty colours and the satellite, OpenStreetMap and US government maps are the same in every theme.
   Loaded before app.js, whose names are only used once something is called. */
'use strict';
/* An entry:
   say: one line for the picker. tone: 'light' or 'dark' panels, for the picker's filter. dark: dark by itself. night: for a theme that is light by itself, the colours of its dark map. Such a theme has both versions, and its stylesheet has the dark colours under html.dim. day: the original, which is dark by itself and has light panels under html.day, on the same map.
   map: colours for the Topo style, by the names in style.js. hl and cas: the picked trail or route and its edge. hi: the light side of hills. edge and cw: another colour and width for the edge of a route.
   solid: height profiles are a filled shape instead of a line. hero: what the card of a trail shows under its first line: 'hills', 'stars' (its shape), 'line' (its hills as a line), 'blocks' (its hills in squares), 'lines' (its hills drawn with thin upright lines), 'scene' (a landscape with its hills in front), 'edge' (its hills become the top of the panel) or 'notes' (written out mile by mile). ahead: how many turns after the next one are listed while driving.
   style: the map style that belongs to the theme, 'sat' for instance. Choosing the theme turns it on, and leaving it brings the old one back. mark: hl, cas, edge and cw for every map style, where a theme has no `map` of its own.
   home: what shows while no panel is open, on a phone and on a wide screen: 'list', 'cards', 'quick', 'table', 'key', 'sentence' or nothing. See home.js.
   phone: tab: height kept free at the bottom for the buttons. foot: where panels stand. dy: how much taller the top is than in the original. bar: height of the search box where it stands on top of the buttons. side: width of a bar down the side, on the side of the hand that holds the phone, for a theme with its buttons there instead of at the bottom.
   wide, for the website from 900 px: bar: what is taken off the map for good on the left, top, right and bottom. shut and open: what lies over the map besides, without and with a panel. top: the buttons run along a bar at the top. */
const THEMES=[
  {id:'classic',name:'Original',say:'Dark green and orange',tone:'dark',day:true,phone:{tab:64,foot:64,dy:0},wide:()=>({bar:[0,0,0,0],shut:[84,0,0,0],open:[476,0,0,0]})},
  {id:'park',name:'Park map',say:'Black, white and big numbers, like a park brochure',tone:'light',solid:true,hero:'hills',home:{phone:'list',wide:'key'},phone:{tab:64,foot:64,dy:52},
    wide:()=>({top:1,bar:[0,104,0,48],shut:[0,0,0,0],open:[0,0,420,0]}),
    map:{bg:'#e9eed9',wood:'#c4d8a8',grass:'#d8e4bf',wet:'#bcd8cc',rock:'#e6e3cb',park:'#5c8f4c',water:'#9fcfe6',wline:'#5fa8cc',wtext:'#1d638c',road:'#ffffff',major:'#c8473a',case:'#9a9478',track:'#6e5a44',text:'#1c1c1a',halo:'#f8faf0',cont:'#a89a6c',bld:'#c9c4ae',bound:'#6d7a5f',area:'#4f5f45',town:'#dcd8c2',hs:'#47542f',hl:'#111111',cas:'#ffffff'},
    night:{bg:'#1f261b',wood:'#314128',grass:'#283321',wet:'#2c3d3a',rock:'#2a3025',park:'#73a456',water:'#3d5d64',wline:'#538498',wtext:'#b7d8e2',road:'#888d81',major:'#e2735f',case:'#11150f',track:'#999d91',text:'#f1f3e6',halo:'#161b13',cont:'#494f44',bld:'#3c4337',bound:'#888d81',area:'#bfc2b5',town:'#30362b',hs:'#000000',hi:'#5e6458',hl:'#fffbe6',cas:'#11150f'}},
  {id:'signs',name:'Road signs',say:'Green for trails, brown for camping, blue for fuel',tone:'light',solid:true,hero:'hills',home:{phone:'quick',wide:''},phone:{tab:64,foot:64,dy:-52,bar:68},
    wide:()=>({bar:[0,0,0,0],shut:[0,0,0,0],open:[466,0,0,0]}),
    map:{bg:'#f1f1ec',wood:'#dfe7d9',grass:'#e8ecdf',wet:'#d6e6e2',rock:'#eae9e2',park:'#7a4a24',water:'#b5d4ea',wline:'#7db0d6',wtext:'#0b4f94',road:'#ffffff',major:'#f6c52c',case:'#4b4f4c',track:'#6b665c',text:'#111513',halo:'#ffffff',cont:'#c4beb0',bld:'#d2d0c6',bound:'#8a8a86',area:'#6a4a30',town:'#e2e1d9',hs:'#585d5c',hl:'#00694a',cas:'#ffffff'},
    night:{bg:'#262b2b',wood:'#343f39',grass:'#2d3532',wet:'#313f48',rock:'#303535',park:'#69876e',water:'#415b70',wline:'#547ca1',wtext:'#b7d3ea',road:'#8d918f',major:'#f6c52c',case:'#151818',track:'#9da19f',text:'#f3f6f3',halo:'#1b1e1e',cont:'#4f5453',bld:'#434747',bound:'#8d918f',area:'#c2c5c3',town:'#363b3b',hs:'#000000',hi:'#646867',hl:'#2fe0a0',cas:'#151818'}},
  {id:'seventies',name:'Seventies truck',say:'Brown, with stripes that follow the trail\'s hills',tone:'dark',solid:true,hero:'edge',home:{phone:'cards',wide:'cards'},phone:{tab:64,foot:64,dy:4},
    wide:()=>({top:1,bar:[0,72,0,190],shut:[0,0,0,0],open:[0,0,420,0]}),
    map:{bg:'#f7dca4',wood:'#dcc583',grass:'#ead28f',wet:'#a9cdb8',rock:'#f3cf92',park:'#4f7d54',water:'#5fb0ae',wline:'#3a8f90',wtext:'#0e5557',road:'#fff6df',major:'#c93a22',case:'#8c5a2c',track:'#7a3b16',text:'#33150a',halo:'#fff1cf',cont:'#d28a3e',bld:'#d6aa6a',bound:'#8a4b2a',area:'#70401f',town:'#efcd94',hs:'#8f451a',hi:'#fff2c8',hl:'#3a1408',cas:'#fff3d6'},
    night:{bg:'#47200f',wood:'#53371c',grass:'#4d2b16',wet:'#4b3728',rock:'#502a18',park:'#7d8b4d',water:'#50574b',wline:'#577e76',wtext:'#b7cfb6',road:'#a38466',major:'#ee6a1f',case:'#271208',track:'#b29474',text:'#ffe8bd',halo:'#32160b',cont:'#6c4832',bld:'#613c27',bound:'#a38466',area:'#d3b893',town:'#56301d',hs:'#000000',hi:'#7e5c43',hl:'#ffe08a',cas:'#271208'}},
  {id:'sky',name:'Night sky',say:'Dark blue all day, almost nothing but map',tone:'dark',dark:true,solid:true,hero:'stars',phone:{tab:98,foot:10,dy:-52},
    wide:()=>({bar:[0,0,0,0],shut:[0,76,0,84],open:[0,0,404,0]}),
    map:{bg:'#1b2358',wood:'#1c2d5e',grass:'#1e2b60',wet:'#1d3a6b',rock:'#222a63',park:'#5d72c4',water:'#35589f',wline:'#4f7cc8',wtext:'#a9ccff',road:'#6c77bd',major:'#d9bd72',case:'#10153d',track:'#8d93d4',text:'#eef0ff',halo:'#141a47',cont:'#5660a8',bld:'#2f3a7c',bound:'#7f86c9',area:'#b9c0f2',town:'#252e6b',hs:'#070a28',hi:'#4a58a8',hl:'#ffe08a',cas:'#10153d'}},
  {id:'board',name:'Trail board',say:'A list of trails first, with the map beside it',tone:'light',solid:true,hero:'hills',home:{phone:'list',wide:'table'},phone:{tab:64,foot:64,dy:4},
    wide:w=>({top:1,bar:[Math.round(Math.min(840,w*.56)),72,0,0],shut:[0,0,0,0],open:[0,0,0,0]}),
    map:{bg:'#f6fafd',wood:'#d9e9e8',grass:'#e6f0ef',wet:'#cfe6ee',rock:'#eaf2f8',park:'#3c8a7c',water:'#86c0ee',wline:'#4f9bdc',wtext:'#0d4fa8',road:'#ffffff',major:'#9fb4c9',case:'#8ba3ba',track:'#5c738c',text:'#0c1f3d',halo:'#ffffff',cont:'#a3bdd6',bld:'#cbd8e4',bound:'#8ca0b6',area:'#4a647f',town:'#e0eaf2',hs:'#2f5584',hl:'#1443d6',cas:'#ffffff'},
    night:{bg:'#12203a',wood:'#1c384a',grass:'#172c42',wet:'#1c345a',rock:'#1d2a44',park:'#408e86',water:'#294f85',wline:'#3a70ba',wtext:'#a3caff',road:'#7d889d',major:'#8fa8cf',case:'#0a1220',track:'#8e99ac',text:'#e8f0ff',halo:'#0d1629',cont:'#3d4a61',bld:'#303d56',bound:'#7d889d',area:'#b5bed0',town:'#23314a',hs:'#000000',hi:'#525e75',hl:'#8db2ff',cas:'#0a1220'}},
  {id:'spruce',name:'Spruce and fireweed',say:'Dark green and pink, every button under your thumb',tone:'dark',dark:true,hero:'hills',home:{phone:'',wide:'list'},phone:{tab:0,foot:0,dy:-52,side:82},
    wide:w=>({bar:[w<1200?424:494,0,0,0],shut:[0,0,0,0],open:[0,0,0,0]}),
    map:{bg:'#143a30',wood:'#0f3027',grass:'#18443a',wet:'#15464a',rock:'#1d473c',park:'#7fc08f',water:'#2d6f86',wline:'#4f9db4',wtext:'#b3e3ee',road:'#8fae9f',major:'#d8dcb2',case:'#0a231c',track:'#9dbcab',text:'#eef7ea',halo:'#0c2a22',cont:'#3c6a5a',bld:'#2a574a',bound:'#77a08f',area:'#b5d6c2',town:'#1f5042',hs:'#03130e',hi:'#3c6f5f',hl:'#ff8ac4',cas:'#0a231c'}},
  {id:'mug',name:'Camp mug',say:'Blue enamel and white plates, with a sentence to fill in',tone:'light',solid:true,hero:'hills',home:{phone:'sentence',wide:'sentence'},phone:{tab:72,foot:72,dy:8},
    wide:w=>({top:1,bar:[28,166,Math.round(Math.min(436,w*.33))+48,28],shut:[0,0,0,0],open:[0,0,0,0]}),
    map:{bg:'#eef8f5',wood:'#cfe8d8',grass:'#dff0e0',wet:'#c5e6e4',rock:'#e6f2ef',park:'#2e7d5b',water:'#7cc9d1',wline:'#3fa6b2',wtext:'#07606d',road:'#ffffff',major:'#f2b84b',case:'#7ba6a3',track:'#4f7674',text:'#0e2f3d',halo:'#ffffff',cont:'#a9cfc9',bld:'#bcd9d5',bound:'#82aaa7',area:'#3d6964',town:'#d5ebe7',hs:'#1e6468',hi:'#ffffff',hl:'#123a52',cas:'#ffffff'},
    night:{bg:'#0f333a',wood:'#214a49',grass:'#183e41',wet:'#1c4a53',rock:'#1a3d43',park:'#629d7f',water:'#2f6a75',wline:'#46929f',wtext:'#ade1e7',road:'#7c9598',major:'#ffcf5a',case:'#081c20',track:'#8da5a6',text:'#e9f7f5',halo:'#0b2429',cont:'#3b5a5f',bld:'#2e4e54',bound:'#7c9598',area:'#b5c8c8',town:'#204349',hs:'#000000',hi:'#506e72',hl:'#ffcf5a',cas:'#081c20'}},
  {id:'rally',name:'Rally book',say:'The trail written out mile by mile, with a yellow highlighter',tone:'light',solid:true,hero:'notes',ahead:2,home:{phone:'list',wide:'list'},phone:{tab:76,foot:76,dy:4},
    wide:w=>({top:1,bar:[Math.round(Math.min(460,w*.4)),72,0,0],shut:[0,0,0,0],open:[0,0,0,0]}),
    map:{bg:'#fbfafd',wood:'#e9eee6',grass:'#f1f3ec',wet:'#dfebee',rock:'#f3f0f6',park:'#5b7d52',water:'#bcd7ea',wline:'#7fb0d2',wtext:'#1f5b86',road:'#ffffff',major:'#b9b2c6',case:'#8d8699',track:'#6d6579',text:'#1d1429',halo:'#ffffff',cont:'#cfc8da',bld:'#dcd6e4',bound:'#9a92a8',area:'#5c5468',town:'#ece8f1',hs:'#6f667f',hl:'#4a1a8c',cas:'#ffffff',edge:'#ffe52e',cw:16},
    night:{bg:'#211a2f',wood:'#32303c',grass:'#292536',wet:'#30304c',rock:'#2c2539',park:'#70826e',water:'#444e75',wline:'#5d73a6',wtext:'#bfcdf2',road:'#8b8596',major:'#b79be8',case:'#120e1a',track:'#9b96a6',text:'#f4effc',halo:'#171221',cont:'#4b4558',bld:'#3f384c',bound:'#8b8596',area:'#c1bccb',town:'#322b3f',hs:'#000000',hi:'#605a6d',hl:'#ffe52e',cas:'#120e1a'}},
  {id:'above',name:'From above',say:'Satellite photos fill the screen, with the words on top',tone:'dark',dark:true,style:'sat',mark:{hl:'#35e6ff',cas:'#04222b',cw:10},solid:true,hero:'line',phone:{tab:76,foot:0,dy:60,bar:72},
    wide:()=>({top:1,bar:[0,0,0,0],shut:[0,84,0,0],open:[500,84,0,0]})},
  {id:'lamp',name:'Red headlamp',say:'Dim red, easy on eyes used to the dark',tone:'dark',dark:true,hero:'hills',home:{phone:'',wide:'list'},phone:{tab:96,foot:0,dy:0},
    wide:w=>({top:1,bar:[w<1200?360:420,0,0,0],shut:[0,0,0,104],open:[0,0,0,104]}),
    map:{bg:'#170404',wood:'#1d0606',grass:'#1b0505',wet:'#1f0809',rock:'#210807',park:'#a84a3c',water:'#3d1114',wline:'#7a2a2a',wtext:'#e89387',road:'#8a3a30',major:'#c95a48',case:'#0c0101',track:'#a04a3c',text:'#ffb9ad',halo:'#170404',cont:'#4d1813',bld:'#3a120e',bound:'#8a4035',area:'#d98777',town:'#260a08',hs:'#000000',hi:'#5a1d16',hl:'#ffc4b5',cas:'#170404'}},
  {id:'jacket',name:'Nineties ski jacket',say:'Purple, teal and yellow, closed with a zip',tone:'light',solid:true,hero:'hills',home:{phone:'cards',wide:''},phone:{tab:64,foot:64,dy:34},
    wide:()=>({top:1,bar:[0,96,0,0],shut:[0,0,0,0],open:[0,0,440,0]}),
    map:{bg:'#f8f6f4',wood:'#cdebdd',grass:'#e2f3e8',wet:'#c8eaea',rock:'#f4eef2',park:'#168a78',water:'#56c7d4',wline:'#22a5b5',wtext:'#07616e',road:'#ffffff',major:'#ffc928',case:'#8d80a8',track:'#5f5185',text:'#241345',halo:'#ffffff',cont:'#d9cfe3',bld:'#dcd3e6',bound:'#8f84ab',area:'#4d3f70',town:'#ebe4f1',hs:'#6a51a3',hi:'#ffffff',hl:'#e0118a',cas:'#ffffff'},
    night:{bg:'#1f1440',wood:'#1f3052',grass:'#1f2249',wet:'#232e59',rock:'#2a1f4a',park:'#1f9896',water:'#27527b',wline:'#2d7fa5',wtext:'#9ed5ef',road:'#8981a0',major:'#ffc928',case:'#110b23',track:'#9a92af',text:'#f3edff',halo:'#160e2d',cont:'#493f66',bld:'#3d325b',bound:'#8981a0',area:'#c0b9d1',town:'#30254f',hs:'#000000',hi:'#5f5579',hl:'#ff4fb4',cas:'#110b23'}},
  {id:'poster',name:'Park poster',say:'Plum and peach, with a landscape made from the trail\'s hills',tone:'dark',solid:true,hero:'scene',home:{phone:'cards',wide:'cards'},phone:{tab:64,foot:64,dy:8},
    wide:w=>({bar:[Math.round(Math.max(360,Math.min(440,w*.31))),0,0,0],shut:[0,w<1380?140:76,0,0],open:[0,w<1380?140:76,0,0]}),
    map:{bg:'#f2c8b6',wood:'#9db596',grass:'#cfc6a0',wet:'#a5c0b4',rock:'#edb9a3',park:'#2f6b5c',water:'#4f929a',wline:'#2f7882',wtext:'#0f4a55',road:'#fff1e2',major:'#b8452f',case:'#9a5d5c',track:'#6a3350',text:'#351733',halo:'#fbe3d5',cont:'#d2937f',bld:'#d09a88',bound:'#8d5568',area:'#5f3152',town:'#e9b7a2',hs:'#6a3a63',hi:'#ffe9da',hl:'#3d1a3f',cas:'#fff1e2'},
    night:{bg:'#3c2048',wood:'#443453',grass:'#402a4e',wet:'#413259',rock:'#462a4f',park:'#62807d',water:'#484c70',wline:'#506b8c',wtext:'#b5c2c7',road:'#9e8591',major:'#f2946a',case:'#211228',track:'#ad959d',text:'#ffe9da',halo:'#2a1632',cont:'#634865',bld:'#573c5c',bound:'#9e8591',area:'#d0b9b7',town:'#4c3054',hs:'#000000',hi:'#775c74',hl:'#ffcf9a',cas:'#211228'}},
  {id:'flannel',name:'Flannel shirt',say:'Mustard check with stitched patches',tone:'light',solid:true,hero:'hills',home:{phone:'quick',wide:''},phone:{tab:64,foot:64,dy:4,bar:76},
    wide:()=>({top:1,bar:[0,108,0,0],shut:[0,0,0,0],open:[440,0,0,0]}),
    map:{bg:'#e9e9e2',wood:'#c5ceb0',grass:'#d6dac5',wet:'#c3d1cb',rock:'#e0ddd0',park:'#4f6b3a',water:'#9dbccb',wline:'#6795ab',wtext:'#1d4f68',road:'#ffffff',major:'#e5a91c',case:'#77736a',track:'#5a5348',text:'#1f1c18',halo:'#f5f5ef',cont:'#bdb6a2',bld:'#cbc7ba',bound:'#85806f',area:'#4a4638',town:'#dad8cc',hs:'#4a463b',hi:'#ffffff',hl:'#26221d',cas:'#ffffff'},
    night:{bg:'#2e2a24',wood:'#3e3e2f',grass:'#36342a',wet:'#3b3e3d',rock:'#38342d',park:'#7b8659',water:'#4d5a5f',wline:'#637d89',wtext:'#c0cecd',road:'#928b7e',major:'#c9922a',case:'#191714',track:'#a19b8c',text:'#f5ecd8',halo:'#201d19',cont:'#565148',bld:'#4a453d',bound:'#928b7e',area:'#c5bdad',town:'#3e3a32',hs:'#000000',hi:'#6a645a',hl:'#f5b31c',cas:'#191714'}},
  {id:'leather',name:'Saddle leather',say:'Charcoal with a stitched tan bar',tone:'dark',dark:true,hero:'hills',home:{phone:'',wide:'list'},phone:{tab:94,foot:0,dy:-52,bar:82},
    wide:w=>({bar:[120,0,0,0],shut:[0,0,w<1200?372:436,0],open:[0,0,w<1200?372:436,0]}),
    map:{bg:'#2b2724',wood:'#2c3029',grass:'#30312b',wet:'#2c3637',rock:'#332d29',park:'#93a878',water:'#3a5a68',wline:'#5f8a9c',wtext:'#b8d8e4',road:'#8f8379',major:'#cf9a5f',case:'#191614',track:'#ab9d90',text:'#f5ede4',halo:'#1c1917',cont:'#51473f',bld:'#453c36',bound:'#8f8277',area:'#cdbfb1',town:'#3a332e',hs:'#000000',hi:'#63564c',hl:'#ffdcae',cas:'#1c1917'}},
  {id:'gazette',name:'Trail gazette',say:'A small-town newspaper, trails as headlines',tone:'light',solid:true,hero:'lines',home:{phone:'list',wide:'list'},phone:{tab:64,foot:64,dy:8},
    wide:w=>({top:1,bar:[Math.round(Math.max(390,Math.min(560,w*.39))),146,0,0],shut:[0,0,0,0],open:[0,0,0,0]}),
    map:{bg:'#efefec',wood:'#dadad5',grass:'#e6e6e1',wet:'#d8dbdb',rock:'#e9e8e4',park:'#4e4e4a',water:'#bcc3c6',wline:'#8b979c',wtext:'#3b474c',road:'#ffffff',major:'#9a9a95',case:'#7a7a75',track:'#555550',text:'#111110',halo:'#f7f7f4',cont:'#bdbdb7',bld:'#c6c6c0',bound:'#7d7d78',area:'#45453f',town:'#dededa',hs:'#383835',hl:'#111110',cas:'#ffffff'},
    night:{bg:'#262625',wood:'#3e3e3b',grass:'#323230',wet:'#393c3c',rock:'#30302f',park:'#94948c',water:'#545a5c',wline:'#758083',wtext:'#ccd3d2',road:'#8b8b87',major:'#a9a9a2',case:'#151514',track:'#9b9b96',text:'#f0efe8',halo:'#1b1b1a',cont:'#4e4e4c',bld:'#424240',bound:'#8b8b87',area:'#c0bfb9',town:'#363635',hs:'#000000',hi:'#636260',hl:'#ffffff',cas:'#151514'}},
  {id:'game',name:'Pocket game',say:'Four greens and blocky hills',tone:'light',solid:true,hero:'blocks',home:{phone:'list',wide:''},phone:{tab:69,foot:69,dy:-52,bar:60},
    wide:()=>({bar:[0,0,0,0],shut:[0,96,0,118],open:[0,0,440,0]}),
    map:{bg:'#c6d68c',wood:'#a2bd69',grass:'#b5ca7a',wet:'#9fbd7c',rock:'#cfdb9a',park:'#2f5a2c',water:'#6e9a62',wline:'#4f7d4c',wtext:'#1d4020',road:'#eaf2c2',major:'#f1f7d0',case:'#4d6b36',track:'#3c5930',text:'#10260f',halo:'#dbe7ac',cont:'#a5ba6c',bld:'#8fa85a',bound:'#56753c',area:'#2b4a24',town:'#b6c97c',hs:'#466632',hi:'#eaf2c2',hl:'#10260f',cas:'#f1f7d0'},
    night:{bg:'#1d3b1c',wood:'#2f5026',grass:'#264621',wet:'#2d4f2e',rock:'#274423',park:'#739e4b',water:'#426946',wline:'#5d8a64',wtext:'#b4d29f',road:'#7e9366',major:'#c6d68c',case:'#10200f',track:'#8ea172',text:'#dfeab0',halo:'#142914',cont:'#445e3a',bld:'#385431',bound:'#7e9366',area:'#b0c08c',town:'#2d4928',hs:'#000000',hi:'#577048',hl:'#eef5c8',cas:'#10200f'}},
  {id:'comic',name:'Comic book',say:'Inked panels, dots and a speech bubble',tone:'light',solid:true,hero:'hills',home:{phone:'cards',wide:'cards'},phone:{tab:64,foot:64,dy:4},
    wide:w=>({top:1,bar:[20,92,Math.round(Math.min(476,w*.4)),20],shut:[0,0,0,0],open:[0,0,0,0]}),
    map:{bg:'#fffbe3',wood:'#b5ea94',grass:'#dcf5b0',wet:'#b5ecdf',rock:'#fff1bd',park:'#0c7a3a',water:'#3fc4f6',wline:'#0c98d6',wtext:'#00507a',road:'#ffffff',major:'#ffd21f',case:'#1a1a1a',track:'#333333',text:'#0a0a0a',halo:'#ffffff',cont:'#e6d68a',bld:'#efcf9a',bound:'#555555',area:'#222222',town:'#ffe7a3',hs:'#8a6fd1',hi:'#ffffff',hl:'#0a0a0a',cas:'#2fd0ff'},
    night:{bg:'#1e1b3a',wood:'#263b47',grass:'#222b40',wet:'#233758',rock:'#292644',park:'#43af76',water:'#2b5e82',wline:'#338db5',wtext:'#a9e7fb',road:'#8f8d9d',major:'#ffd21f',case:'#110f20',track:'#a19fac',text:'#ffffff',halo:'#151329',cont:'#4b4961',bld:'#3e3b56',bound:'#8f8d9d',area:'#c9c8d0',town:'#302d4a',hs:'#000000',hi:'#625f75',hl:'#3fcaf7',cas:'#110f20'}}];

const look={css:null,on:'classic',
  get now(){const k=typeof S==='undefined'?look.on:S.look;return THEMES.find(t=>t.id===k)||THEMES[0]},
  /* Whether there is a map yet. Until app.js has made one, the name means the page's own box for it. */
  up(){try{return!!map&&!!map.getCenter}catch(e){return false}},
  wide:()=>!!window.SITE&&innerWidth>=900,
  foot:()=>look.now.phone.foot,dy:()=>look.now.phone.dy,
  /* Width of the bar down the side of a phone, or 0. Narrower where the screen is, and two columns where one would leave too little height for each button, as on a phone on its side. */
  side(){const n=look.now.phone.side;if(!n||look.wide())return 0;const k=typeof S==='undefined'?1:grow(1);return look.twin()?132:innerWidth/k<340?72:n},
  twin:()=>!!look.now.phone.side&&!look.wide()&&innerHeight/(typeof S==='undefined'?1:grow(1))<470,
  /* How much a panel, or the strip under a drive, covers at the bottom. What lies on the map stands on top of that. */
  low(){const h=i=>document.getElementById(i).offsetHeight;if(look.now.phone.side)document.documentElement.style.setProperty('--panel',(h('sheet')||h('dbar'))+'px')},
  /* With a bar down the side, what to do with a trail or a place stands there too. These press the real buttons in the panel. */
  acts(){if(!look.now.phone.side)return;let n=document.getElementById('acts');if(!n){const I={back:['Back','M15 5l-7 7 7 7'],share:['Share','M12 15V3M8 7l4-4 4 4M5 12v8h14v-8'],mark:['Save','M6 3h12v18l-6-5-6 5z'],to:['Route here','M12 20V4M5 11l7-7 7 7']};n=document.createElement('nav');n.id='acts';n.setAttribute('aria-label','This place');
      n.innerHTML=Object.entries(I).map(([k,[t,d]])=>`<button type="button" data-a="${k}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg><span>${t}</span></button>`).join('');n.onclick=e=>{const b=e.target.closest('[data-a]'),o=b&&document.querySelector(b.dataset.a==='back'?'#x':`#sb .row>[data-d=${b.dataset.a}]`);if(o)o.click()};document.getElementById('sheet').before(n)}
    for(const b of n.children){const o=b.dataset.a==='back'||document.querySelector(`#sb .row>[data-d=${b.dataset.a}]`);b.hidden=!o;if(o&&o!==true&&b.lastChild.textContent!==o.textContent)b.lastChild.textContent=o.textContent}},
  /* The theme's own map colours, or nothing where the map style isn't drawn by the app. A dark theme keeps them on the Night style too. */
  map(style){const t=look.now;return look.paper?null:style==='night'?t.night||t.dark&&t.map||null:style==='topo'&&(look.shade()==='dark'&&t.night||t.map)||null},
  /* The picked trail or route and its edge. On paper, and in themes without colours for it, the usual ones. */
  mark(style){return look.map(style)||!look.paper&&look.now.mark||{}},
  /* What directions call the route: pink only where it is. */
  line:()=>look.mark(stand.look()).hl?'marked line':'pink line',
  ground:s=>(look.map(s)||{bg:s==='night'?'#18211d':'#efe9d9'}).bg,
  /* Lengths taken by bars and panels: bar is off the map, over lies on it. Both are [left, top, right, bottom]. */
  box(open=!!sheet.id){const w=look.now.wide(innerWidth);return{bar:w.bar,over:open?w.open:w.shut}},
  /* Tells the stylesheets how much room there is, and where its middle is. */
  place(){const h=document.documentElement,s=(k,v)=>h.style.setProperty(k,v+'px'),W=look.wide(),t=look.now.phone;h.classList.toggle('wide',W);h.classList.toggle('topbar',W&&!!look.now.wide(innerWidth).top);h.classList.toggle('twin',look.twin());{/* Panels on the left: then what belongs to a drive goes to the right. */const w=look.now.wide(innerWidth);h.classList.toggle('pl',W&&(w.open[0]>0||w.bar[0]>100))}if(look.side())s('--side',look.side());else h.style.removeProperty('--side');look.low();look.acts();const m=document.getElementById('tmap');if(m)m.textContent=look.now.home&&look.now.home.wide==='table'?'Trails':'Map';
    if(!W){for(const k of['--bl','--bt','--br','--bb','--fl','--ft','--fr','--fb','--cx','--nl'])h.style.removeProperty(k);s('--tab',t.tab);s('--foot',t.foot);s('--dy',t.dy);return}
    for(const k of['--tab','--foot','--dy'])h.style.removeProperty(k);const{bar:b,over:o}=look.box();['l','t','r','b'].forEach((k,i)=>{s('--b'+k,b[i]);s('--f'+k,b[i]+o[i])});s('--nl',t===THEMES[0].phone?488:b[0]+o[0]+14);s('--cx',(b[0]+o[0]-b[2]-o[2])/2)},
  /* The spot in the middle of the map that can be seen. */
  mid(){const c=map.getCenter();if(look.now.id==='classic')return[c.lng,c.lat];const r=map.getContainer().getBoundingClientRect();let x=r.width/2,y=r.height/2;
    if(look.wide()){const{over:o}=look.box();x+=(o[0]-o[2])/2;y+=(o[1]-o[3])/2}else if(!sheet.id){const top=grow(62+look.dy());y=(top+Math.max(top+80,r.bottom-home.tall()))/2-r.top}const p=map.unproject([x,y]);return[p.lng,p.lat]},
  /* Puts the theme on. The new stylesheet is in before the old one goes, so the screen never shows without either. */
  apply(){const t=look.now;if(t.id===look.on&&document.documentElement.dataset.look===t.id)return;look.on=t.id;try{localStorage.look=t.id}catch(e){}look.sheet(t.id);look.place();look.tone()},
  sheet(id){const h=document.documentElement,old=look.css,done=()=>{/* All others, also one that was passed over before it had loaded. */for(const l of document.querySelectorAll('link[href^="themes/"]'))if(l!==look.css)l.remove();h.dataset.look=id;h.classList.remove('menu');if(look.css===n&&look.up()){map.resize();home.soon();sheet.cross()}};let n=null;
    if(id!=='classic'){n=document.createElement('link');n.rel='stylesheet';n.href='themes/'+id+'.css';n.onload=()=>look.css===n&&done();n.onerror=()=>{n.remove();if(look.css===n)look.css=old};document.head.append(n)}look.css=n;if(!n)done()},
  /* A theme with a map style of its own turns it on, and the next theme gets the old one back. S.was is that old one, emptied as soon as the user picks a style themselves. No photos are asked for with no signal or while saving data: then the map stays, and the user is told. Night at sunset goes on working, with the daytime style swapped under it. */
  swap(from,to){if(from.style&&S.was){if(S.day===from.style)S.day=S.was;else if(S.theme===from.style){S.theme=S.was;S.duskK='';if(S.dusk)dusk.tick(true)}}S.was='';const s=to.style,old=S.day||S.theme;if(!s||S.theme===s)return;
    if(s==='sat'&&(!N.online()||saver.soft()))return toast(N.online()?'Data saver is on, so your map stays. For photos, choose Satellite in Map layers.':'No signal, so your map stays. For photos, choose Satellite in Map layers.');S.was=old;S.day='';S.theme=s},
  pick(id){const was=look.mark(S.theme).hl,old=S.theme;look.swap(look.now,THEMES.find(t=>t.id===id)||THEMES[0]);S.look=id;saveS();look.apply();home.key='';if(was||look.mark(S.theme).hl||S.theme!==old)nav.on?restyle():wipe(restyle);else look.tone();setTimeout(()=>{if(look.up())map.resize()},400)},
  /* Light and dark. Themes with `night`, and the original, have both versions, and the user picks for each theme: 'day' (light while the sun is up), 'light' or 'dark'. Without a choice a theme stays as it was drawn. */
  SHADE:[['day','Light by day'],['light','Always light'],['dark','Always dark']],
  two:t=>!!(t.night||t.day),own:t=>t.night?'light':t.tone,
  sun(){try{const n=Date.now();return dusk.key(n,dusk.at(n))[0]==='d'}catch(e){return true}},
  shade(t=look.now){const v=look.two(t)&&typeof S!=='undefined'&&S.shade&&S.shade[t.id];return v==='day'?look.sun()?'light':'dark':v||look.own(t)},
  /* html.dim is a light theme shown dark. The Night map asks for it too, in every theme. html.day is the original shown light, and html.lite is on whenever panels are light. */
  tone(){const h=document.documentElement,t=look.now,n=document.body.classList.contains('night'),v=look.shade(),d=n||!!t.night&&v==='dark',y=!!t.day&&v==='light'&&!n;look.lit=v;h.classList.toggle('dim',d);h.classList.toggle('lite',y||t.tone==='light'&&!d);h.classList.toggle('mapdark',look.up()?look.dark(stand.look()):d);
    const was=h.classList.contains('day')+look.was;h.classList.toggle('day',y);look.was=''+d;/* Height profiles are drawn in the colours of the panel. */if(was!==y+look.was)for(const c of document.querySelectorAll('canvas.prof'))if(c.again)c.again();try{localStorage.dim=d?'1':'';localStorage.day=y?'1':''}catch(e){}},was:'false',
  set(v,t=look.now){S.shade={...S.shade,[t.id]:v};saveS()},
  /* Whether the map on screen is a dark one. */
  dark:s=>s==='night'||s==='topo'&&!look.paper&&(!!look.now.dark||!!look.now.night&&look.shade()==='dark'),
  redo(){if(look.up()&&look.lit!==look.shade()&&!stand.hold())look.paint()},
  /* Photos and the other ready-made maps stay as they are; only the panels change. */
  paint(){!look.now.night||stand.look()!=='topo'?look.tone():nav.on?restyle():wipe(restyle)},
  pic:(t,v=look.shade(t))=>`themes/${t.id}${v===look.own(t)?'':'-'+v}.jpg`,
  row:()=>`<button class="li" id="lo" type="button"><div>Themes and sizes<small>${look.now.name}${look.shade()===look.own(look.now)?'':', '+look.shade()}${haz.WEB?'':', interface '+look.SIZE.find(s=>s[0]===S.size)[1].toLowerCase()}, text ${look.TEXT.find(s=>s[0]===S.text)[1].toLowerCase()}</small></div>›</button>`,
  SIZE:[['.85','Small'],['1','Normal'],['1.15','Large'],['1.3','Largest']],TEXT:[['1','Normal'],['1.15','Large'],['1.3','Larger'],['1.6','Largest']],
  /* A browser enlarges the website's buttons itself, so only the app has a size for them. */
  show(){const pic=t=>`<button type="button" data-v="${t.id}" aria-pressed="${t===look.now}"><img src="${look.pic(t)}" alt="" width="312" height="480" loading="lazy"><b>${t.name}</b><small>${t.say}</small></button>`;
    const b=open('theme','Themes and sizes',(haz.WEB?'':pick('size','Interface size',look.SIZE))+pick('text','Text size',look.TEXT)+(haz.WEB?'<p class="dim">To make everything bigger, use the zoom of your browser.</p>':'')+
      `<div id="shd">${look.shades()}</div><h3>Theme</h3><div class="chips sets tones">${[['','All'],['light','Light'],['dark','Dark']].map(([v,n])=>`<button type="button" data-t="${v}"${v?'':' class="on"'}>${n}</button>`).join('')}</div><div class="skins">${THEMES.map(pic).join('')}</div><p class="dim">Themes change colours, letters, layout and the Topo map. Satellite, OpenStreetMap and the US government\'s map look the same in all of them.</p>`);
    let f='';const mark=()=>{for(const o of b.querySelectorAll('.skins [data-v]')){const t=THEMES.find(t=>t.id===o.dataset.v),two=look.two(t),src=look.pic(t,f&&two?f:look.shade(t)),i=o.querySelector('img');o.hidden=!!f&&!two&&t.tone!==f;o.setAttribute('aria-pressed',t===look.now&&(!f||look.shade()===f));if(i.getAttribute('src')!==src)i.src=src}const h=$('#shd'),n=look.shades();if(h.innerHTML!==n)h.innerHTML=n};
    segs(b,(k,v)=>{if(k==='shade'){look.set(v);look.redo();return mark()}S[k]=v;saveS();tune();if(k==='text')restyle();home.key='';home.soon()});
    /* With Light or Dark chosen above the pictures, a theme that has both comes in that version. */
    b.onclick=e=>{const c=e.target.closest('[data-t]'),x=e.target.closest('.skins [data-v]');if(c){f=c.dataset.t;for(const o of c.parentNode.children)o.classList.toggle('on',o===c);mark()}
      else if(x){const t=THEMES.find(t=>t.id===x.dataset.v);if(f&&look.two(t)&&look.shade(t)!==f)look.set(f,t);if(t!==look.now)look.pick(t.id);else look.redo();mark()}}},
  shades:()=>look.two(look.now)?`<div class="o"><span>Light or dark</span>${seg('shade',look.SHADE,(S.shade||{})[look.now.id]||look.own(look.now))}</div><p class="dim">Light by day turns dark after sunset. On the Night map, panels are always dark.</p>`:'',
  start(){const ro=new ResizeObserver(look.low);for(const i of['sheet','dbar'])ro.observe(document.getElementById(i));new MutationObserver(look.acts).observe(document.getElementById('sb'),{childList:true,subtree:true,characterData:true});
    /* The sun comes up and goes down. */setInterval(look.redo,6e4);document.addEventListener('visibilitychange',()=>document.hidden||look.redo());
    addEventListener('resize',()=>{look.place();if(look.up())home.soon()});
    /* Themes without a row of buttons at the bottom of a phone fold them into a menu. */
    const h=document.documentElement,m=document.getElementById('menu'),set=v=>{h.classList.toggle('menu',v);m.setAttribute('aria-expanded',v)};m.onclick=()=>set(!h.classList.contains('menu'));
    addEventListener('click',e=>{if(h.classList.contains('menu')&&!e.target.closest('#menu'))set(false)},true);document.getElementById('rq').onclick=()=>document.querySelector(window.SITE?'#tabs [data-s=route]':'#recB').click()}};
/* The last theme, straight away: the settings take a moment to read. */
try{const k=localStorage.look;if((!k||k==='classic')&&localStorage.day)document.documentElement.classList.add('day');if(THEMES.some(t=>t.id===k)&&k!=='classic'){look.on=k;document.documentElement.dataset.look=k;if(localStorage.dim)document.documentElement.classList.add('dim');look.sheet(k)}}catch(e){}
look.start();
