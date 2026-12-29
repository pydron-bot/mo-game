#!/usr/bin/env python3
"""Ella's house, measured. Writes docs/house.json (meters) and both floor plans.

Coordinates in here are the tracing grid of each floor. In the JSON: x runs from the
left outer wall to the right, y from the back wall to the front, both in meters.
Upstairs lies exactly above downstairs."""
import json, os
OUT = os.path.join(os.path.dirname(__file__), '..', 'docs')
W = 12.26
F1 = lambda x, y: (round((x - 110) / 132.9, 3), round((y - 115) / 132.9, 3))
F2 = lambda x, y: (round(W - (1735 - x) / 124.7, 3), round((y - 30) / 124.7, 3))

# rooms: id, name, second line, floor, polygon, label point
R1 = [
 ('living', 'Living room', '', 'carpet', [(125,130),(180,130),(255,50),(650,50),(722,130),(900,130),(900,660),(125,660)], (735,520)),
 ('table', 'Family table', '', 'tile', [(900,130),(1240,130),(1240,683),(1097,683),(1097,580),(938,580),(900,580)], None),
 ('kitchen', 'Kitchen', '', 'tile', [(1240,130),(1724,130),(1724,580),(1632,580),(1545,665),(1545,770),(1240,770)], (1450,550)),
 ('pantry', 'pantry', '', 'closet', [(1632,593),(1724,593),(1724,768),(1553,768),(1553,672)], (1645,700)),
 ('listcloset', 'closet', '', 'closet', [(952,593),(1090,593),(1090,676),(952,676)], (1021,645)),
 ('backhall', 'back hallway', '', 'carpet', [(383,672),(945,672),(945,1032),(710,797),(383,797)], (690,745)),
 ('laundry', 'Laundry', '', 'tile', [(138,672),(370,672),(370,914),(138,914)], (308,745)),
 ('bathroom', 'Bathroom', '', 'tile', [(390,810),(660,810),(660,914),(390,914)], (540,868)),
 ('hall', 'Hall', '', 'tile', [(952,835),(1085,835),(1085,1180),(1238,1180),(1238,1400),(952,1400)], (1050,1270)),
 ('dining', 'Dining room', '', 'carpet', [(1238,783),(1724,783),(1724,1402),(1238,1402)], (1370,1270)),
 ('garage', 'Garage', 'at night: the way to level 4', 'concrete', [(127,928),(822,928),(938,1045),(938,1728),(127,1728)], (520,1330)),
]
R2 = [
 ('parents', "Parents' room", '', 'carpet', [(215,45),(763,45),(763,556),(215,556)], (490,400)),
 ('parentsbath', "Parents'", 'bathroom', 'tile', [(215,570),(536,570),(536,700),(597,700),(597,962),(215,962)], (470,790)),
 ('toilet', '', '', 'tile', [(549,570),(757,570),(757,687),(549,687)], None),
 ('momcloset', "Mom's closet", '', 'carpet', [(610,700),(978,700),(978,973),(610,973)], (775,840)),
 ('storage', 'Storage', 'always locked', 'closet', [(777,45),(1196,45),(1196,425),(777,425)], (985,240)),
 ('storagecloset', 'closet', '', 'closet', [(1210,45),(1288,45),(1288,307),(1210,307)], (1249,130)),
 ('ella', "Ella's room", '', 'carpet', [(1303,45),(1720,45),(1720,405),(1390,405),(1303,325)], (1575,385)),
 ('linen', 'linen', '', 'closet', [(1391,418),(1440,418),(1440,495),(1391,495)], (1416,462)),
 ('ellacloset', 'closet', '', 'closet', [(1454,418),(1720,418),(1720,495),(1454,495)], (1587,465)),
 ('upperhall', 'Upstairs hall', '', 'carpet', [(777,438),(1210,438),(1210,322),(1288,322),(1378,408),(1378,703),(1261,703),(1261,563),(985,563),(985,693),(777,693)], (960,510)),
 ('hallbath', 'Hall bathroom', '', 'tile', [(1391,515),(1720,515),(1720,703),(1391,703)], (1512,655)),
 ('guest', 'Guest room', '', 'carpet', [(1262,717),(1377,717),(1377,809),(1718,809),(1718,1240),(1262,1240)], (1490,1165)),
 ('guestcloset', 'closet', '', 'closet', [(1391,717),(1720,717),(1720,795),(1391,795)], (1555,762)),
 ('open', 'open to', 'the hall below', 'void', [(992,706),(1115,706),(1115,1030),(1248,1030),(1248,1236),(992,1236)], (1100,1120)),
]
# walls: from, to, openings (kind, from, to along the wall in grid units, or 0..1 on a slant)
W1 = [
 (118,122,176,122,[]),(176,122,253,43,[('window',.15,.9)]),(253,43,652,43,[('window',270,635)]),(652,43,728,122,[('window',.1,.85)]),
 (728,122,1732,122,[('glassdoor',905,1150),('window',1350,1475)]),(118,122,118,1735,[]),(1732,122,1732,1410,[]),
 (1230,1410,1732,1410,[('window',1355,1605)]),(945,1408,1230,1408,[('sidelight',975,1017),('door',1027,1150),('sidelight',1160,1196)]),
 (118,1735,945,1735,[('garagedoor',208,858)]),(945,1040,945,1735,[]),(708,803,945,1040,[]),(118,921,826,921,[('door',250,358)]),
 (118,666,945,666,[('open',575,898)]),(376,666,376,921,[('door',690,785)]),(376,803,708,803,[('door',475,565)]),(668,803,668,921,[]),
 (945,586,945,825,[('door',705,808)]),(945,586,1097,586,[('door',973,1068)]),(1097,586,1097,683,[]),(945,683,1230,683,[]),(945,825,1092,825,[]),
 (1230,683,1230,1410,[('rail',975,1190),('open',1190,1355)]),(1230,775,1732,775,[('open',1250,1372)]),
 (1632,586,1732,586,[]),(1632,586,1545,672,[('door',.12,.9)]),(1545,672,1545,775,[]),
]
W2 = [
 (207,36,1728,36,[('window',260,375),('window',593,710),('window',1050,1168),('window',1330,1448)]),(207,36,207,980,[('window',755,945)]),
 (1728,36,1728,1248,[]),(207,980,985,980,[]),(985,700,985,1248,[]),(985,1248,1728,1248,[('window',1043,1197),('window',1375,1605)]),
 (770,36,770,700,[('door',450,545)]),(207,563,770,563,[('door',352,440)]),(542,563,542,693,[('door',585,672)]),(542,693,770,693,[]),(770,700,985,700,[]),
 (603,693,603,980,[('door',755,843)]),(770,432,1203,432,[('lockeddoor',1088,1183)]),(1203,36,1203,432,[('slidingdoor',80,300)]),(1203,314,1295,314,[]),
 (1295,36,1295,325,[]),(1295,325,1384,411,[('door',.12,.9)]),(1384,411,1728,411,[('slidingdoor',1470,1700)]),
 (1384,411,1384,802,[('door',430,485),('door',605,690)]),(1447,411,1447,505,[]),(1384,505,1728,505,[]),
 (1255,710,1728,710,[('door',1272,1365)]),(1255,710,1255,1248,[]),(1384,802,1728,802,[('slidingdoor',1440,1675)]),
]
RAIL1 = [(1092,825,1092,1180)]
RAIL2 = [(985,563,1255,563),(1255,563,1255,710),(985,693,1122,693)]
# things: room, name, box, height, color, lifted by, label (or None)
T1 = [
 ('living','fireplace',128,272,165,517,1.35,'#b8aca4',0,None),('living','hearth',165,272,210,517,.12,'#8c8580',0,None),
 ('living','narrow table with two lamps',250,72,620,112,.75,'#b9bcc2',0,None),('living','lamp left',330,78,360,106,1.35,'#efe9df',.75,None),('living','lamp right',510,78,540,106,1.35,'#efe9df',.75,None),
 ('living','rug',235,265,545,570,.02,'#c9c4bd',0,None),('living','sofa, under the bay window',200,132,640,225,.85,'#66666b',0,'sofa'),('living','sofa, side with the long seat',535,225,640,425,.8,'#66666b',0,None),('living','big footstool',330,285,475,385,.45,'#6f6f75',0,None),('living','white bookshelf',129,180,172,262,1.1,'#ffffff',0,'books'),
 ('living','television cabinet',350,610,545,656,.95,'#a39c94',0,'television'),('living','television',375,650,525,658,2.0,'#17181c',1.25,None),
 ('living','pink snack truck',655,235,810,390,1.5,'#ef8fb8',0,'truck'),('living','two fish tanks, one above the other',745,135,880,185,1.3,'#5aa9d6',0,'fish'),
 ('living','rainbow dumpling',545,335,632,420,1.15,'#e9b7d6',.45,None),
 ('living','toy shelf',900,592,936,655,.9,'#ffffff',0,None),
 ('table','gray rug with a white lattice',925,285,1135,475,.02,'#6b6f73',0,None),('table','family table, short end to the glass door',965,165,1095,395,.75,'#7a4a34',0,'table'),('table','screens and laptop',985,190,1078,240,1.2,'#1f2024',.75,'desk'),('table','office chair',905,195,950,245,1.1,'#26262b',0,None),('table','office chair',1112,195,1157,245,1.1,'#26262b',0,None),('table','wooden chair',912,320,955,363,1.0,'#7a4a34',0,None),('table','wooden chair',1105,310,1148,353,1.0,'#7a4a34',0,None),('table','wooden chair',1008,408,1051,451,1.0,'#7a4a34',0,None),('table','plant table',1108,630,1222,676,.9,'#33292a',0,'plants'),
 ('kitchen','counter with sink',1278,130,1724,212,.92,'#2f2526',0,None),('kitchen','counter',1640,212,1724,578,.92,'#2f2526',0,None),('kitchen','stove',1636,370,1722,472,.95,'#c9ccd0',0,'stove'),
 ('kitchen','wall cabinets',1480,130,1724,172,2.2,'#2f2526',1.45,None),('kitchen','wall cabinets, stove side',1682,172,1724,578,2.2,'#2f2526',1.45,None),('kitchen','wall cabinet by the tree',1278,130,1345,172,2.2,'#2f2526',1.45,None),
 ('kitchen','island',1278,333,1500,445,.95,'#2f2526',0,'island'),('kitchen','fridge',1390,672,1495,768,1.8,'#9aa0a6',0,'fridge'),('kitchen','gingerbread bear in a red hat',1236,405,1272,445,.7,'#b9743c',0,None),('kitchen','big plant',1238,350,1272,384,.8,'#4d7050',0,None),
 ('laundry','washing machine',145,690,243,790,1.0,'#f4f5f6',0,None),('laundry','dryer',145,800,243,898,1.0,'#f4f5f6',0,None),('laundry','wall cabinets',140,680,185,905,2.1,'#2f2526',1.45,None),('laundry','shoe rack and coats',262,676,362,708,.9,'#8d8a92',0,None),
 ('bathroom','sink cabinet',390,812,463,912,.85,'#2f2526',0,None),('bathroom','toilet',612,835,658,892,.75,'#ffffff',0,None),
 ('hall','red doormat',1025,1325,1155,1390,.02,'#c4262c',0,None),
 ('dining','long table',1410,900,1560,1185,.76,'#f3f1ec',0,'long table'),('dining','glass cabinet',1450,787,1660,840,2.0,'#5a3127',0,'glass cabinet'),('dining','small cart',1385,787,1435,830,.85,'#b9bcc2',0,None),
 ('dining','dark bench',1244,960,1300,1120,.45,'#33333a',0,'bench'),('dining','home altar, ours',1255,1375,1335,1400,1.2,'#8a5a3c',0,'altar'),
]
T2 = [
 ('parents','bed',385,75,590,300,.6,'#efe6da',0,'bed'),('parents','tall headboard',375,47,600,75,1.45,'#51474a',0,None),('parents','nightstand left',322,47,368,95,.6,'#b9bcc2',0,None),('parents','nightstand right',607,47,653,95,.6,'#b9bcc2',0,None),
 ('parents','chest of drawers',216,140,262,235,1.15,'#b9b3a8',0,None),('parents','dressing table, heart mirror',216,280,268,410,.75,'#c9ccd0',0,None),
 ('parents','drawers with the photographs',714,150,762,370,.85,'#a39c94',0,None),('parents','television cabinet',470,512,690,555,.8,'#a39c94',0,None),('parents','television',490,548,665,556,1.9,'#17181c',1.05,None),
 ('parentsbath','shower',216,571,330,716,2.0,'#c8dbe2',0,None),('parentsbath','tub',216,735,330,961,.55,'#fbfaf5',0,None),('parentsbath','two sinks',367,886,596,961,.85,'#2f2526',0,None),('parentsbath','towel rack',560,702,596,745,1.7,'#b9bcc2',0,None),
 ('toilet','toilet',710,597,756,660,.75,'#ffffff',0,None),
 ('momcloset','coats and dresses',612,925,976,971,1.7,'#a3757f',0,None),('momcloset','long dresses',935,702,976,925,1.7,'#a3757f',0,None),
 ('ella','bed',1470,120,1700,285,.55,'#f3c6d6',0,'bed'),('ella','white headboard',1700,112,1718,293,1.25,'#ffffff',0,None),('ella','nightstand',1668,300,1716,350,.6,'#ffffff',0,None),
 ('ella','mountain of stuffed animals',1610,47,1716,114,.9,'#c9a3cf',0,'animals'),('ella','desk shelf',1490,47,1590,88,.95,'#ffffff',0,'desk'),('ella','white dresser',1305,110,1352,258,.95,'#ffffff',0,None),
 ('ella','ribbon board',1402,398,1455,404,1.7,'#ef8fb8',.8,None),('ella','round rug',1400,290,1480,370,.02,'#f7f3ee',0,None),
 ('upperhall','white corner shelf with books',1213,324,1268,372,1.2,'#ffffff',0,'books'),('upperhall','red velvet chair',782,600,840,668,.85,'#a51d2a',0,'chair'),
 ('hallbath','sink cabinet',1392,516,1525,592,.85,'#2f2526',0,None),('hallbath','toilet',1548,516,1606,600,.75,'#ffffff',0,None),('hallbath','tub',1626,516,1719,702,.55,'#fbfaf5',0,None),
 ('guest','bed',1470,895,1703,1085,.6,'#6b6b73',0,'bed'),('guest','white headboard with crystal buttons',1703,885,1717,1095,1.2,'#ffffff',0,None),
 ('guest','white shelf desk with television',1264,935,1308,1085,.75,'#ffffff',0,None),('guest','television',1268,955,1280,1065,1.45,'#17181c',.75,None),('guest','small black drawers',1264,860,1306,925,.75,'#26262b',0,None),
 ('guest','two pink drawer carts',1268,1175,1350,1232,.8,'#e79ab8',0,'gifts'),('guest','tall mirror',1300,1233,1355,1239,1.8,'#c9ccd0',0,None),('guest','rolls of wrapping paper',1340,812,1376,842,1.0,'#c4405f',0,None),
]
# which way each thing faces: the side with the doors, the screen, the seat, the opening. back = window side of the
# house, front = street side. From the pictures of the house, never guessed. Two values: one half each way.
FACES = {
 'living': {'fireplace':'right','narrow table with two lamps':'front','sofa, under the bay window':'front','sofa, side with the long seat':'left','white bookshelf':'right','television cabinet':'back','television':'back','pink snack truck':'front','two fish tanks, one above the other':'front','toy shelf':'left','rainbow dumpling':'front'},
 'table': {'screens and laptop':['left','right'],'office chair':['right','left'],'wooden chair':['right','left','back'],'plant table':'back'},
 'kitchen': {'counter with sink':'front','counter':'left','stove':'left','wall cabinets':'front','wall cabinets, stove side':'left','wall cabinet by the tree':'front','island':'back','fridge':'back','gingerbread bear in a red hat':'left'},
 'laundry': {'washing machine':'right','dryer':'right','wall cabinets':'right','shoe rack and coats':'front'},
 'bathroom': {'sink cabinet':'right','toilet':'left'},
 'dining': {'glass cabinet':'front','small cart':'front','dark bench':'right','home altar, ours':'back'},
 'parents': {'bed':'front','tall headboard':'front','nightstand left':'front','nightstand right':'front','chest of drawers':'right','dressing table, heart mirror':'right','drawers with the photographs':'left','television cabinet':'back','television':'back'},
 'parentsbath': {'shower':'right','tub':'right','two sinks':'back','towel rack':'left'}, 'toilet': {'toilet':'left'},
 'momcloset': {'coats and dresses':'back','long dresses':'left'},
 'ella': {'bed':'left','white headboard':'left','nightstand':'left','mountain of stuffed animals':'front','desk shelf':'front','white dresser':'right','ribbon board':'back'},
 'upperhall': {'white corner shelf with books':'front','red velvet chair':'right'},
 'hallbath': {'sink cabinet':'front','toilet':'front','tub':'left'},
 'guest': {'bed':'left','white headboard with crystal buttons':'left','white shelf desk with television':'right','television':'right','small black drawers':'right','two pink drawer carts':'back','tall mirror':'back','rolls of wrapping paper':'front'},
}
def facing(T):
    seen = {}; out = []
    for q in T:
        v = FACES.get(q[0], {}).get(q[1]); n = seen.get(q[:2], 0); seen[q[:2]] = n + 1
        several = sum(1 for o in T if o[:2] == q[:2]) > 1
        out.append({'faces': v[n] if several and isinstance(v, list) else v} if v else {})
    return out
# trees: room, name, point, height, color
X1 = [('living','white tree with a pink glow',195,590,2.1,'#f6c3cf'),('living','small pink tree in the window',450,90,.75,'#ef8fb8'),('kitchen','slim white tree',1212,170,1.9,'#f4e4ea'),('backhall','snowy silver tree',1035,872,1.9,'#aebfca'),('stairs','red and white tree on the landing',1185,728,2.0,'#d2848a'),('dining','the big family tree',1480,1335,2.3,'#3f7d4c')]
X2 = [('parents','green tree with a star',246,85,1.8,'#3f7d4c'),('parents','white glowing tree',728,85,1.8,'#f1e2b8'),('ella','slim pink tree',1335,70,1.7,'#ef8fb8'),('upperhall','small white tree',880,665,1.7,'#f4f1f1'),('guest','a dress form as a tree, gold and pink',1290,1135,1.6,'#c79a3d')]
ACC = {'dining':('right','#b3202c'),'ella':('right','#c79a3d')}
WALLC = {'living':'#ece7df','table':'#ece7df','kitchen':'#ece7df','hall':'#eeeae2','upperhall':'#efece6','dining':'#a9adb0','bathroom':'#a9adb0','laundry':'#e9e6df','parents':'#9fa3a0','parentsbath':'#a3a9ab','hallbath':'#a9b2ba','ella':'#efb9cb','guest':'#aab4c2','storage':'#ece7df'}

def floor(f, R, Ws, Rl, T, X, st):
    m = lambda x, y: list(f(x, y))
    def wall(w):
        a, b, c, d, op = w; p, q = m(a, b), m(c, d); L = ((q[0]-p[0])**2+(q[1]-p[1])**2)**.5; o = []
        for k, s, e in op:
            if a == c: s, e = (s-b)/(d-b), (e-b)/(d-b)
            elif b == d: s, e = (s-a)/(c-a), (e-a)/(c-a)
            o.append({'kind': k, 'from': round(s*L, 2), 'to': round(e*L, 2)})
        return {'from': p, 'to': q, 'openings': o}
    return {'rooms': [{'id': i, 'name': (n+' '+s).strip(), 'floor': fl, 'outline': [m(*p) for p in poly], 'walls': WALLC.get(i, '#ece7df'), 'accent': ({'side': ACC[i][0], 'color': ACC[i][1]} if i in ACC else None)} for i, n, s, fl, poly, _ in R],
      'walls': [wall(w) for w in Ws], 'railings': [{'from': m(*r[:2]), 'to': m(*r[2:])} for r in Rl],
      'things': [{'room': r, 'name': n, 'min': m(a, b), 'max': m(c, d), 'base': z, 'top': h, 'color': col, **w} for (r, n, a, b, c, d, h, col, z, _), w in zip(T, facing(T))],
      'trees': [{'room': r, 'name': n, 'at': m(x, y), 'height': h, 'color': c} for r, n, x, y, h, c in X], 'stairs': st}
S1 = {'width': .92, 'lower': {'min': F1(1100,835), 'max': F1(1222,1175), 'up': 'back', 'steps': 10}, 'landing': {'min': F1(1100,690), 'max': F1(1222,835), 'height': 1.85}, 'upper': {'min': F1(955,690), 'max': F1(1100,815), 'up': 'left', 'steps': 5}}
OUTSIDE = {'porch': {'min': [6.35, 9.8], 'max': [8.45, 11.3]}, 'driveway': {'min': [.45, 12.3], 'max': [5.75, 18.0]}, 'frontTree': {'at': [10.4, 12.9], 'ring': .8, 'height': 7},
  'herbs': {'min': [4.95, -.7], 'max': [6.0, -.25], 'height': .35}, 'backTrees': 'a close row of tall dark evergreens, 9 m behind the house', 'backSteps': 'ours: three wooden steps from the glass door to the lawn',
  'frontWindows': 'the upper hall window has a round arch; both windows of the right part have dark shutters'}
data = {'about': "Ella's house, measured. Meters. x: left to right, y: back to front, 0/0 at the back left outer corner. Openings in meters along their wall. faces: the side with the doors, screen, seat or opening; back = toward y 0, front = toward the street.", 'story': 2.75, 'ceiling': 2.44, 'wall': .11, 'outerWall': .15, 'doorHeight': 2.03,
  'first': floor(F1, R1, W1, RAIL1, T1, X1, S1), 'upper': floor(F2, R2, W2, RAIL2, T2, X2, S1), 'outside': OUTSIDE}

D = '#3a2f2a'; FC = {'carpet':'#efe5d6','tile':'#ddd3c4','closet':'#e3d8c6','concrete':'#d9d6cf','void':'#ffffff'}
TINT = {'ella':'#f8e0e8','parents':'#ecdccb','guest':'#dde2ea','storage':'#e3dfd8'}
def svg(key, f, R, Ws, T, X, name, depth, yard):
    k = 66; ox = 26; oy = 26 + (170 if yard else 0); s = []; t = []
    P = lambda p: (ox + p[0]*k, oy + p[1]*k)
    fl = data[key]
    H = oy + depth*k + 24; WW = 2*ox + W*k
    if yard:
        s.append(f'<rect x="{ox}" y="14" width="{W*k:.0f}" height="{oy}" fill="#cfdfc0"/>'); s += [f'<circle cx="{ox+22+i*42}" cy="{30+(i*7)%9}" r="{20+(i*5)%6}" fill="#6f8f6a"/>' for i in range(20)]; s.append(f'<rect x="{ox+4.95*k:.0f}" y="{oy-46}" width="90" height="30" fill="#a9814f" stroke="{D}"/>'); t.append(f'<text x="{ox+4.95*k+45:.0f}" y="{oy-27}" font-size="11" text-anchor="middle">herbs</text><text x="{WW*.8:.0f}" y="110" font-size="20" font-weight="700" text-anchor="middle">Backyard</text>')
        z = [P(F1(*q)) for q in ((668, 803), (708, 803), (826, 921), (668, 921))]; s.append('<path d="M' + 'L'.join(f'{q[0]:.0f} {q[1]:.0f}' for q in z) + 'Z" fill="#b5aa9c"/>')  # closed off, no room
        a = P((8.46, 9.86)); b = P((12.26, 14.6)); g = P((0, 12.3)); s.append(f'<rect x="{g[0]:.0f}" y="{a[1]:.0f}" width="{W*k:.0f}" height="{b[1]-a[1]:.0f}" fill="#cfdfc0"/><rect x="{g[0]+30:.0f}" y="{g[1]:.0f}" width="{5.3*k:.0f}" height="{b[1]-g[1]:.0f}" fill="#dcd9d2"/><rect x="{P((6.35,0))[0]:.0f}" y="{a[1]:.0f}" width="{2.1*k:.0f}" height="{1.5*k:.0f}" fill="#e6e3dc"/><path d="M{P((6.35,0))[0]:.0f} {a[1]+1.5*k:.0f}h{2.1*k:.0f}V{a[1]+1.2*k:.0f}" stroke="#fff" stroke-width="3"/>'); c = P((10.4, 12.9)); s.append(f'<circle cx="{c[0]:.0f}" cy="{c[1]:.0f}" r="52" fill="#6b5645" stroke="#f2efe8" stroke-width="7"/><circle cx="{c[0]:.0f}" cy="{c[1]:.0f}" r="12" fill="#8a6a4c"/>'); t.append(f'<text x="{c[0]:.0f}" y="{c[1]+34:.0f}" font-size="11" text-anchor="middle" fill="#fff">tree</text><text x="{P((7.4,0))[0]:.0f}" y="{a[1]+45:.0f}" font-size="11" text-anchor="middle">porch</text><text x="{c[0]-60:.0f}" y="{b[1]-22:.0f}" font-size="20" font-weight="700" text-anchor="middle">Front yard</text><text x="{P((3.1,0))[0]:.0f}" y="{b[1]-22:.0f}" font-size="13" text-anchor="middle">driveway</text>')
    for r in fl['rooms']:
        c = TINT.get(r['id'], FC[r['floor']]); s.append('<polygon points="'+' '.join('%.1f,%.1f' % P(p) for p in r['outline'])+f'" fill="{c}"/>')
    st = fl['stairs']
    for part in ('lower','landing','upper'):
        a, b = P(st[part]['min']), P(st[part]['max']); s.append(f'<rect x="{a[0]:.1f}" y="{a[1]:.1f}" width="{b[0]-a[0]:.1f}" height="{b[1]-a[1]:.1f}" fill="#d8c6ae"/>')
        n = st[part].get('steps', 0)
        for i in range(n+1 if n else 0):
            if part == 'lower': y = a[1]+(b[1]-a[1])*i/n; s.append(f'<path d="M{a[0]:.1f} {y:.1f}H{b[0]:.1f}" stroke="#a48e74" stroke-width="1.4"/>')
            else: x = a[0]+(b[0]-a[0])*i/n; s.append(f'<path d="M{x:.1f} {a[1]:.1f}V{b[1]:.1f}" stroke="#a48e74" stroke-width="1.4"/>')
    lab = {q[1]+q[0]: q[9] for q in T}
    for q in fl['things']:
        if q['base'] > .5: continue
        a, b = P(q['min']), P(q['max']); s.append(f'<rect x="{a[0]:.1f}" y="{a[1]:.1f}" width="{b[0]-a[0]:.1f}" height="{b[1]-a[1]:.1f}" rx="2" fill="{q["color"]}" stroke="{D}" stroke-width="1"/>')
        for w in ([q['faces']] if isinstance(q.get('faces'), str) else q.get('faces', [])):
            dx, dy = {'back': (0, -1), 'front': (0, 1), 'left': (-1, 0), 'right': (1, 0)}[w]; mx = (a[0]+b[0])/2+dx*(b[0]-a[0])/2; my = (a[1]+b[1])/2+dy*(b[1]-a[1])/2
            t.append(f'<path d="M{mx-dy*6+dx:.1f} {my+dx*6+dy:.1f}L{mx+dx*8:.1f} {my+dy*8:.1f}L{mx+dy*6+dx:.1f} {my-dx*6+dy:.1f}Z" fill="#ffd23f" stroke="{D}" stroke-width="1"/>')
        l = lab[q['name']+q['room']]
        if l:
            dark = sum(int(q['color'][i:i+2], 16) for i in (1,3,5)) < 380; w = b[0]-a[0]; h = b[1]-a[1]
            rot = f' transform="rotate(-90 {(a[0]+b[0])/2:.1f} {(a[1]+b[1])/2:.1f})"' if h > w*1.4 and w < 60 else ''
            t.append(f'<text x="{(a[0]+b[0])/2:.1f}" y="{(a[1]+b[1])/2+4:.1f}" font-size="11" text-anchor="middle" fill="{"#fff" if dark else D}"{rot}>{l}</text>')
    for w in fl['walls']:
        p, q = w['from'], w['to']; L = ((q[0]-p[0])**2+(q[1]-p[1])**2)**.5; at = lambda d: P((p[0]+(q[0]-p[0])*d/L, p[1]+(q[1]-p[1])*d/L)); pos = 0
        seg = lambda a, b, c, wd, x='': s.append('<path d="M%.1f %.1fL%.1f %.1f" stroke="%s" stroke-width="%s" %s/>' % (*at(a), *at(b), c, wd, x))
        for o in sorted(w['openings'], key=lambda o: o['from']):
            seg(pos, o['from'], D, 8, 'stroke-linecap="square"'); pos = o['to']
            kd = o['kind']
            if kd in ('window','glassdoor','sidelight'): seg(o['from'], o['to'], '#6fa8d6', 8)
            elif kd == 'rail': seg(o['from'], o['to'], '#8a5a3c', 5)
            elif kd in ('slidingdoor','garagedoor','door'): seg(o['from'], o['to'], '#fff', 4)
            elif kd == 'lockeddoor': seg(o['from'], o['to'], '#a59a8c', 8)
        seg(pos, L, D, 8, 'stroke-linecap="square"')
    for r in fl['railings']: s.append('<path d="M%.1f %.1fL%.1f %.1f" stroke="#8a5a3c" stroke-width="5"/>' % (*P(r['from']), *P(r['to'])))
    ac = [P(f(1722, 790)), P(f(1722, 1398))] if key == 'first' else [P(f(1717, 50)), P(f(1717, 402))]
    s.append('<path d="M%.1f %.1fL%.1f %.1f" stroke="%s" stroke-width="6"/>' % (*ac[0], *ac[1], '#c4202e' if key == 'first' else '#c79a3d'))
    for x in fl['trees']: c = P(x['at']); s.append(f'<circle cx="{c[0]:.1f}" cy="{c[1]:.1f}" r="13" fill="{x["color"]}" stroke="{D}" stroke-width="1.6"/><text x="{c[0]:.1f}" y="{c[1]+5:.1f}" font-size="13" text-anchor="middle" fill="#fff" stroke="{D}" stroke-width=".5">★</text>')
    for i, n, sub, _, _, lp in R:
        if not lp: continue
        x, y = P(f(*lp)); big = i in ('living','kitchen','hall','dining','garage','parents','guest','ella','upperhall'); z = 17 if big else 13 if n[0].isupper() else 11
        t.append(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{z}" font-weight="{700 if n[0].isupper() else 400}" text-anchor="middle">{n}</text>')
        if sub: t.append(f'<text x="{x:.1f}" y="{y+16:.1f}" font-size="{z if sub == "bathroom" else 11}" font-weight="{700 if sub == "bathroom" else 400}" text-anchor="middle">{sub}</text>')
    if key == 'first':
        for x, y, l in ((1090,1312,'front door'),(1660,1360,'red wall')): a = P(f(x, y)); t.append(f'<text x="{a[0]:.1f}" y="{a[1]:.1f}" font-size="11" text-anchor="middle">{l}</text>')
        a = P(f(1025, 755)); t.append(f'<text x="{a[0]:.1f}" y="{a[1]:.1f}" font-size="10" text-anchor="middle">basement</text>')
    else:
        g = P((3.2, 8.75)); t.append(f'<text x="{g[0]:.1f}" y="{g[1]:.1f}" font-size="13" fill="#7a746c" text-anchor="middle">garage roof</text>')
    open(os.path.join(OUT, name), 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WW:.0f} {H:.0f}" fill="none" font-family="Helvetica,Arial,sans-serif"><rect width="{WW:.0f}" height="{H:.0f}" fill="#faf7f1"/>'+''.join(s)+'<g fill="#2b2320">'+''.join(t)+'</g></svg>\n')
    return WW, H
print(svg('first', F1, R1, W1, T1, X1, 'house.svg', 14.6, True), svg('upper', F2, R2, W2, T2, X2, 'house-upstairs.svg', 9.85, False))
open(os.path.join(OUT, 'house.json'), 'w').write(json.dumps(data, separators=(',', ':'), ensure_ascii=False).replace('},{', '},\n{')+'\n')
