"""Build the Argus launch-film Bloodshot project.

Rendered output is kept outside the repository for review and upload. Run from
any directory; the project JSON and relative assets resolve beside this file.
"""
import json
import logging
import math
from pathlib import Path
from typing import Any, Sequence

LOGGER = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO, format="%(message)s")

W,H = 1920,1080
FPS = 60
FRAMES = 900
BG = "#07131B"
CYAN = "#72D3E8"
WHITE = "#F4FAFC"
MUTED = "#9CB6C4"
DIM = "#466A7B"

def keys(pairs: Sequence[tuple[int, float | int]], ease: str = "smooth") -> list[dict[str, Any]]:
    out: list[dict[str, Any]]=[]
    for i,(t,v) in enumerate(pairs):
        k={"at":t,"value":v}
        if i < len(pairs)-1: k["ease"]=ease
        out.append(k)
    return out

def fade_keys(dur: int, fin: int = 18, fout: int = 18, start: float = 0, end: float = 1) -> list[dict[str, Any]]:
    ks: list[dict[str, Any]]=[{"at":0,"value":start,"ease":"smooth"},{"at":fin,"value":end}]
    if fout:
        ks += [{"at":dur-fout-1,"value":end},{"at":dur-1,"value":start}]
    return ks

def circle(cx: float, cy: float, r: float) -> list[list[Any]]:
    k=0.5522847498307936*r
    return [["M",cx+r,cy],
            ["C",cx+r,cy+k,cx+k,cy+r,cx,cy+r],
            ["C",cx-k,cy+r,cx-r,cy+k,cx-r,cy],
            ["C",cx-r,cy-k,cx-k,cy-r,cx,cy-r],
            ["C",cx+k,cy-r,cx+r,cy-k,cx+r,cy]]

def arc(cx: float, cy: float, r: float, a0: float, a1: float) -> list[list[Any]]:
    # cubic approximation over segments <= 90 deg
    n=max(1,math.ceil(abs(a1-a0)/90))
    pts: list[list[Any]]=[]
    da=(a1-a0)/n
    for i in range(n):
        s=math.radians(a0+da*i); e=math.radians(a0+da*(i+1))
        p0=(cx+r*math.cos(s),cy+r*math.sin(s)); p3=(cx+r*math.cos(e),cy+r*math.sin(e))
        t=4/3*math.tan((e-s)/4)
        p1=(p0[0]-t*r*math.sin(s),p0[1]+t*r*math.cos(s))
        p2=(p3[0]+t*r*math.sin(e),p3[1]-t*r*math.cos(e))
        if i==0: pts.append(["M",round(p0[0],2),round(p0[1],2)])
        pts.append(["C",round(p1[0],2),round(p1[1],2),round(p2[0],2),round(p2[1],2),round(p3[0],2),round(p3[1],2)])
    return pts

def ellipse_rot(cx: float, cy: float, rx: float, ry: float, deg: float) -> list[list[Any]]:
    # closed 4-cubic ellipse, rotated clockwise deg
    th=math.radians(deg); co,si=math.cos(th),math.sin(th)
    def pt(x: float, y: float) -> tuple[float, float]:
        dx,dy=x-cx,y-cy
        return (cx+dx*co-dy*si, cy+dx*si+dy*co)
    k=0.5522847498307936
    raw=[(cx+rx,cy),
         (cx+rx,cy+k*ry,cx+k*rx,cy+ry,cx,cy+ry),
         (cx-k*rx,cy+ry,cx-rx,cy+k*ry,cx-rx,cy),
         (cx-rx,cy-k*ry,cx-k*rx,cy-ry,cx,cy-ry),
         (cx+k*rx,cy-ry,cx+rx,cy-k*ry,cx+rx,cy)]
    cmds: list[list[Any]]=[["M",*[round(v,2) for v in pt(*raw[0])]]]
    for seg in raw[1:]:
        out: list[float]=[]
        for j in range(0,6,2):
            p=pt(seg[j],seg[j+1]); out += [round(p[0],2),round(p[1],2)]
        cmds.append(["C",*out])
    cmds.append(["Z"])
    return cmds

media={"bg":{"type":"solid","color":BG}}
clips=[]
tracks={"bg":0,"decor":3,"copy":4,"eye":5,"labels":6}

next_track=0
def add_clip(id: str, src: str, track: int, at: int, dur: int, rect: Sequence[float],
             transform: dict[str, Any] | None = None,
             effects: list[dict[str, Any]] | None = None, in_: int = 0) -> None:
    global next_track
    rect=[int(v)//2*2 for v in rect]
    c: dict[str, Any]={"id":id,"src":src,"track":next_track,"at":at,"in":in_,"duration":dur,"rect":rect}
    if transform: c["transform"]=transform
    if effects: c["effects"]=effects
    clips.append(c)
    next_track += 1

def text(id: str, text_: str, size: int, color: str, font: str = "ArialMT", align: str = "left",
         line_height: int | None = None, weight: str | None = None) -> None:
    m: dict[str, Any]={"type":"text","text":text_,"size":size,"color":color,"font":font,"align":align}
    if line_height: m["line_height"]=line_height
    if weight and font in ("system","mono","tabular"): m["weight"]=weight
    media[id]=m

def solid(id: str, color: str, radius: int = 0) -> None:
    media[id]={"type":"solid","color":color,"radius":radius}

def path(id: str, viewbox: list[int], commands: list[list[Any]], stroke: str, width: int,
         trim_end: list[dict[str, Any]] | None = None,
         trim_start: list[dict[str, Any]] | None = None, fill: str | None = None) -> None:
    m: dict[str, Any]={"type":"path","viewbox":viewbox,"commands":commands,"stroke":stroke,"stroke_width":width}
    if trim_end is not None: m["trim_end"]=trim_end
    if trim_start is not None: m["trim_start"]=trim_start
    if fill: m["fill"]=fill
    media[id]=m

# background and atmosphere
add_clip("bg","bg",0,0,FRAMES,[0,0,W,H],transform={"opacity":keys([(0,0.2),(24,1)],"smooth")})
media["wash"]={"type":"gradient","from":"#103447AA","to":"#07131B00","angle":22}
add_clip("wash","wash",1,0,FRAMES,[0,0,W,H],transform={"opacity":keys([(0,0),(36,1)],"smooth")})
media["vignette"]={"type":"gradient","from":"#07131B00","to":"#020A10CC","angle":90}
add_clip("vignette","vignette",2,30,FRAMES-30,[0,0,W,H])

# fine frame marks
solid("line_cold","#315262",0)
add_clip("top_rule","line_cold",3,0,90,[120,170,760,2],transform={"scale_x":keys([(0,0),(44,1)],"smooth")})
add_clip("bottom_rule","line_cold",3,0,90,[120,988,760,2],transform={"scale_x":keys([(0,0),(50,1)],"smooth")})
solid("tick","#A8E6F2",0)
add_clip("corner_tick_l","tick",3,0,FRAMES,[84,84,2,28],transform={"opacity":keys([(0,0),(45,0.65)])})
add_clip("corner_tick_t","tick",3,0,FRAMES,[84,84,28,2],transform={"opacity":keys([(0,0),(45,0.65)])})
add_clip("left_rail","tick",3,0,FRAMES,[119,297,2,190],transform={"opacity":keys([(0,0),(55,0.65)]),"scale_y":keys([(0,0),(55,1)],"smooth")})

# copy
text("eyebrow","ARGUS / VISION-MODEL E2E",22,CYAN,"Menlo-Regular")
add_clip("eyebrow","eyebrow",4,0,FRAMES,[120,104,900,40],transform={
    "opacity":keys([(0,0),(24,1)],"smooth"),"tx":keys([(0,-20),(28,0)],"smooth")})

heads=[
("RECORD ONCE.\nREPLAY FREE.","Record a browser flow once. Cache every step."),
("HEAL THE DRIFT.\nNOT THE TEAM.","Replay from cache. Heal only on UI drift."),
("EVERY RUN HAS\nA PRICE.","See the exact model cost on every pull request."),
]
for i,(head,sub) in enumerate(heads):
    mid=f"head{i}"; sid=f"sub{i}"
    text(mid,head,112,WHITE,"Arial-BoldMT",line_height=124,weight="bold")
    text(sid,sub,34,MUTED,"ArialMT",line_height=46)
    at=i*300; dur=300
    op=keys([(0,0),(20,1),(272,1),(299,0)],"smooth")
    add_clip(mid,mid,4,at,dur,[120,292,1040,290],transform={"opacity":op,"ty":keys([(0,26),(26,0)],"smooth")})
    sop=keys([(0,0),(26,1),(270,1),(299,0)],"smooth")
    add_clip(sid,sid,4,at,dur,[120,610,930,70],transform={"opacity":sop,"ty":keys([(0,16),(30,0)],"smooth")})

# metric cards
cards=[("$0.0014","COLD RUN / 3 OF 3 PASS"),("0 of 6","WARM VISION CALLS"),("npm","ARGUS-REVIEWER-E2E")]
for i,(val,lab) in enumerate(cards):
    x=120+i*315; at=620+i*58; dur=FRAMES-at
    solid(f"card{i}","#0E2634E6",18)
    text(f"cardv{i}",val,38,WHITE,"Arial-BoldMT",weight="bold")
    text(f"cardl{i}",lab,15,CYAN,"Menlo-Regular")
    tr={"opacity":keys([(0,0),(24,1)],"smooth"),"ty":keys([(0,22),(28,0)],"smooth")}
    add_clip(f"card{i}",f"card{i}",4,at,dur,[x,790,295,126],transform=tr)
    add_clip(f"cardv{i}",f"cardv{i}",4,at+5,dur-5,[x+24,805,247,50],transform=tr)
    add_clip(f"cardl{i}",f"cardl{i}",4,at+10,dur-10,[x+24,862,260,32],transform=tr)

text("footer","GEMINI-2.5-FLASH-LITE / MEASURED 2026-09-30",16,"#6F909F","Menlo-Regular")
add_clip("footer","footer",4,760,140,[120,1010,900,32],transform={"opacity":keys([(0,0),(28,1),(120,1),(139,0)],"smooth")})

# eye geometry, viewbox 900x900, rect 1010x70
VR=[1010,70,900,900]; C=450
path("eye_outer",[900,900],circle(C,C,326),"#2D6175",3,
     trim_end=keys([(0,0),(78,100)],"smooth"))
add_clip("eye_outer","eye_outer",5,0,FRAMES,VR,transform={"opacity":keys([(0,0),(20,0.9)],"smooth")})

# fine radial ticks
cmds=[]
for j in range(48):
    a=math.radians(j*7.5); r0=346 if j%4 else 336; r1=368
    cmds += [["M",round(C+r0*math.cos(a),2),round(C+r0*math.sin(a),2)],["L",round(C+r1*math.cos(a),2),round(C+r1*math.sin(a),2)]]
path("eye_ticks",[900,900],cmds,"#83D7E7",3)
add_clip("eye_ticks","eye_ticks",5,0,FRAMES,VR,transform={
    "opacity":keys([(0,0),(60,0.42)],"smooth"),"rotation":keys([(0,0),(FRAMES,120)],"linear")})

path("eye_mid",[900,900],circle(C,C,262),"#256074",2,
     trim_end=keys([(20,0),(118,100)],"smooth"))
add_clip("eye_mid","eye_mid",5,0,FRAMES,VR,transform={"opacity":keys([(0,0),(35,0.95)],"smooth")})

path("eye_inner",[900,900],circle(C,C,188),"#5FBBD0",3,
     trim_end=keys([(45,0),(145,100)],"smooth"))
add_clip("eye_inner","eye_inner",5,0,FRAMES,VR,transform={"opacity":keys([(0,0),(50,0.9)],"smooth")})

# iris radial ticks
cmds=[]
for j in range(36):
    a=math.radians(j*10)
    r0=204; r1=228 if j%3 else 236
    cmds += [["M",round(C+r0*math.cos(a),2),round(C+r0*math.sin(a),2)],["L",round(C+r1*math.cos(a),2),round(C+r1*math.sin(a),2)]]
path("eye_iris_ticks",[900,900],cmds,"#80D0E0",3)
add_clip("eye_iris_ticks","eye_iris_ticks",5,0,FRAMES,VR,transform={
    "opacity":keys([(60,0),(140,0.55)],"smooth"),"rotation":keys([(0,0),(FRAMES,-180)],"linear")})

# scan arc rotating around outer ring
path("scan_arc",[900,900],arc(C,C,294,-72,-18),"#9AEBFA",7)
add_clip("scan_arc","scan_arc",5,0,FRAMES,VR,transform={
    "opacity":keys([(0,0),(40,0.9)],"smooth"),
    "rotation":keys([(0,0),(FRAMES,1440)],"linear")},
    effects=[{"type":"glow","tint":[0.38,0.82,0.95,0.8],"radius":34,"intensity":1.8}])

# second scan arc opposite phase
path("scan_arc2",[900,900],arc(C,C,230,44,82),"#72D3E8",4)
add_clip("scan_arc2","scan_arc2",5,0,FRAMES,VR,transform={
    "opacity":keys([(0,0),(70,0.55)],"smooth"),
    "rotation":keys([(0,0),(FRAMES,720)],"linear")})

# tilted orbit around the white core
path("orbit",[900,900],ellipse_rot(C,C,376,116,-18),"#6FCADF",3,
     trim_end=keys([(70,0),(180,100)],"smooth"))
add_clip("orbit","orbit",5,0,FRAMES,VR,transform={"opacity":keys([(0,0),(80,0.72)],"smooth"),"rotation":keys([(0,0),(FRAMES,120)],"linear")})

# core aura + core
solid("aura","#5ECBE422",120)
add_clip("aura","aura",5,0,FRAMES,[1330,390,260,260],transform={
    "opacity":keys([(0,0),(55,0.35),(300,0.55),(450,0.3),(600,0.55),(750,0.28),(899,0.4)],"smooth"),
    "scale_x":keys([(0,0.72),(60,1),(160,1.10),(260,1.0),(360,1.10),(460,1.0),(560,1.10),(660,1.0),(760,1.10),(860,1.0),(899,1.02)],"smooth"),
    "scale_y":keys([(0,0.72),(60,1),(160,1.10),(260,1.0),(360,1.10),(460,1.0),(560,1.10),(660,1.0),(760,1.10),(860,1.0),(899,1.02)],"smooth")})

solid("core","#F6FCFD",100)
add_clip("core","core",5,0,FRAMES,[1355,455,210,210],transform={
    "opacity":keys([(0,0),(38,1)],"smooth"),
    "scale_x":keys([(0,0.70),(60,1),(160,1.08),(260,1.0),(360,1.08),(460,1.0),(560,1.08),(660,1.0),(760,1.08),(860,1.0),(899,1.02)],"smooth"),
    "scale_y":keys([(0,0.70),(60,1),(160,1.08),(260,1.0),(360,1.08),(460,1.0),(560,1.08),(660,1.0),(760,1.08),(860,1.0),(899,1.02)],"smooth")},
    effects=[{"type":"glow","tint":[0.8,0.96,1,0.45],"radius":46,"intensity":1.15}])

solid("core_shade","#A7DCEB10",88)
add_clip("core_shade","core_shade",5,0,FRAMES,[1385,500,150,150])

# tiny orbit satellites: 4 nodes around ring tied to catalog process
for i in range(4):
    a=math.radians(-90+i*90)
    x=round(1460+326*math.cos(a)-9); y=round(520+326*math.sin(a)-9)
    solid(f"node{i}", CYAN if i in (0,2) else "#D4F5FC",9)
    add_clip(f"node{i}",f"node{i}",5,0,FRAMES,[x,y,18,18],transform={
        "opacity":keys([(0,0),(95+i*16,1)],"smooth"),
        "scale_x":keys([(0,0.4),(110+i*16,1)],"smooth"),
        "scale_y":keys([(0,0.4),(110+i*16,1)],"smooth")})

# process label under eye
text("process","RECORD  /  FINGERPRINT  /  REPLAY  /  HEAL",19,"#8EB6C5","Menlo-Regular",align="center")
add_clip("process","process",6,0,FRAMES,[1010,930,900,40],transform={
    "opacity":keys([(0,0),(70,0.9)],"smooth")})

# subtle travelling data particle pulses from the eye
media["pulse"]={"type":"particles","seed":41,"rate":40,"burst":[
    {"at":75,"value":90},{"at":375,"value":120},{"at":675,"value":150}],
    "life_ms":1400,"life_random":0.35,"shape":"box","origin":[-1.0,0.5],"extent":[0,1],
    "angle":0,"spread":180,"speed":keys([(0,260),(1,460)],"linear") if False else 380,
    "speed_random":0.55,"gravity":[0,0],"drag":1.2,"color":"#A7ECF8","end_color":"#3A9DB055",
    "size":[2,4,0.5],"fade":[0,1,0],"fade_at":0.25,"streak_ms":10,"blend":"add"}
add_clip("pulse","pulse",4,0,FRAMES,[1010,70,900,900],transform={"opacity":keys([(100,0),(150,1)],"smooth")})

project={"version":1,"rate":str(FPS),"size":[W,H],"media":media,"clips":clips}
out=Path(__file__).resolve().with_name('argus-launch.json')
out.write_text(json.dumps(project,indent=2)+"\n")
LOGGER.info("%s %d media %d clips", out, len(media), len(clips))
