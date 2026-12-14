import argparse
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

S = 2
W, H = 1080, 1350
PALETTES = [
    ("#F8F4EA", "#202B4B", "#4E5570", "#E7EAF2", "#FFDA8C", "#D9E2FA"),
    ("#F5F6EF", "#193C36", "#3D5A52", "#E6EDE5", "#DBEDB0", "#D9E9DB"),
]
FONT_CANDIDATES = [
    ("/System/Library/Fonts/STHeiti Light.ttc", "/System/Library/Fonts/STHeiti Medium.ttc"),
    ("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc", "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"),
    ("C:/Windows/Fonts/msjh.ttc", "C:/Windows/Fonts/msjhbd.ttc"),
]


def pick_fonts(custom):
    candidates=[(custom,custom)] if custom else FONT_CANDIDATES
    for regular,bold in candidates:
        if Path(regular).is_file():
            return [regular,bold if Path(bold).is_file() else regular]
    raise SystemExit("找不到繁中文字型。請用 --font 指定 Noto Sans CJK TC 或本機的繁中字型檔。")


def design(data, card, i, fonts, folder):
    base, ink, mute, soft, accent, low = PALETTES[i]
    im=Image.new("RGB",(W*S,H*S),base)
    draw=ImageDraw.Draw(im)
    def box(*args):
        return tuple(int(x*S) for x in args)

    def text(x,y,value,size,fill=ink,bold=False,max_width=None):
        if not value:
            return
        right=x+max_width if max_width else W-54
        selected=fonts[1 if bold else 0]
        f=ImageFont.truetype(selected,size*S)
        while draw.textlength(value,font=f) > (right-x)*S and size>24:
            size-=1
            f=ImageFont.truetype(selected,size*S)
        if draw.textlength(value,font=f) > (right-x)*S:
            raise ValueError("文案太長，請縮短："+value)
        draw.text(box(x,y),value,font=f,anchor="lt",fill=fill)

    def rect(x0,y0,x1,y1,fill,r=0):
        if r:
            draw.rounded_rectangle(box(x0,y0,x1,y1),radius=r*S,fill=fill)
        else:
            draw.rectangle(box(x0,y0,x1,y1),fill=fill)

    rect(0,0,W,12,ink)
    text(62,51,data.get("brand","百瀚智能教育")+"｜"+data["branch"],34,bold=True,max_width=650)
    rect(751,40,1017,91,soft,25)
    if data.get("phone"):
        text(774,53,str(data["year"])+" 招生諮詢",29,bold=True,max_width=230)
    else:
        text(778,53,"招生版型 · 待核",29,bold=True,max_width=220)
    text(58,130,card["title"],82,bold=True)
    text(64,230,card["subtitle"],35,fill=mute)
    if card.get("photo"):
        original=Image.open(folder/card["photo"]).convert("RGB")
        width,height=952*S,417*S
        banner=ImageOps.fit(original,(width,height),Image.Resampling.LANCZOS,centering=(0.5,0.48))
        mask=Image.new("L",(width,height))
        ImageDraw.Draw(mask).rounded_rectangle((0,0,width-1,height-1),radius=23*S,fill=255)
        im.paste(banner,box(64,282),mask)
        rect(888,656,1000,686,ink,14)
        text(907,662,"情境示意",18,"#FFFFFF",max_width=90)
    else:
        rect(64,282,1016,699,ink,24)
        rect(93,324,430,394,accent,20)
        text(113,345,"可洽詢的現有班級",33,ink,True,max_width=300)
        for index,row in enumerate(card["rows"]):
            text(102,455+108*index,row["label"],72,"#FFFFFF",True)
        draw.arc(box(696,303,983,661),0,315,fill=low,width=4*S)
        draw.arc(box(742,353,960,613),15,310,fill=low,width=3*S)

    rows=card["rows"]
    if not 1<=len(rows)<=2:
        raise ValueError("每張只列 1–2 個班或時段群組")
    text(65,729,"可洽詢的現班時段",33,bold=True)
    rect(64,778,1016,779,soft)
    for j,row in enumerate(rows):
        y=806+j*88
        rect(64,y-6,377,y+51,accent,14)
        text(83,y+5,row["label"],35,bold=True,max_width=281)
        text(403,y+9,row.get("time","") or "時段請洽分校",34,bold=True)
        rect(64,y+70,1016,y+71,soft)
    if card.get("detail"):
        text(65,969,card["detail"],29,fill=mute)
    rect(0,1023,W,H,ink)
    text(63,1058,card.get("cta","來電洽詢插班及分級評量"),38,accent,True)
    text(61,1118,data.get("phone") or "請洽分校",68,"#FFFFFF",True)
    text(65,1215,data.get("address",""),32,"#FFFFFF")
    text(65,1281,"開課、時段與名額以分校回覆為準。",27,low)
    return im


def main():
    parser=argparse.ArgumentParser(description="用已查證的招生資料產出兩張繁中 PNG")
    parser.add_argument("input",type=Path)
    parser.add_argument("outdir",type=Path)
    parser.add_argument("--font",help="自選繁中文字型的本機路徑")
    args=parser.parse_args()
    data=json.loads(args.input.read_text(encoding="utf8"))
    if len(data["cards"])!=2:
        parser.error("每校必須準備兩張 EDM")
    fonts=pick_fonts(args.font)
    rendered=[design(data,c,i,fonts,args.input.parent) for i,c in enumerate(data["cards"])]
    args.outdir.mkdir(parents=True,exist_ok=True)
    files=[args.outdir/f"{data['branch']}_{data['year']}_補員EDM_{i:02}.png" for i in (1,2)]
    if any(file.exists() for file in files):
        parser.error("目的地已有同名圖卡。請使用新資料夾。")
    for im,file in zip(rendered,files):
        im.save(file,optimize=True)
        print(file)


if __name__=="__main__":
    main()

