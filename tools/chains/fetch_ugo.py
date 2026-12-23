import re, json, sys, time, urllib.request, html
UA={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36'}
B='https://www.ugo.cz'
def get(u):
    for i in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=30).read().decode('utf8','replace')
        except Exception as e: err=e; time.sleep(2)
    print('ERR',u,err,file=sys.stderr); return ''
home=get(B+'/cs/produkty')
cats=sorted(set(re.findall(r'href="(/cs/produkty/[a-z0-9-]+)"',home)))
det=set(re.findall(r'href="(/cs/produkty/detail/[^"]+)"',home))
for c in cats:
    det|=set(re.findall(r'href="(/cs/produkty/detail/[^"]+)"',get(B+c)))
print(len(cats),'cats',len(det),'products',file=sys.stderr)
def n(s):
    m=re.search(r'(\d+(?:[.,]\d+)?)',s or ''); return None if not m else float(m.group(1).replace(',','.'))
out=[]
for u in sorted(det):
    s=get(B+u)
    i=s.find('Výživové hodnoty</h2>'); t=re.search(r'<table.*?</table>',s[i:],re.S) if i>0 else None
    h1=re.search(r'<h1[^>]*>(.*?)</h1>',s,re.S)
    if not t or not h1: print('no table',u,file=sys.stderr); continue
    name=re.sub(r'<[^>]+>|\s+',' ',html.unescape(h1.group(1))).strip()
    heads=[re.sub(r'<[^>]+>','',x).strip() for x in re.findall(r'<th[^>]*>(.*?)</th>',t.group(0),re.S)][1:]
    rows={}
    for tr in re.findall(r'<tr.*?</tr>',t.group(0),re.S):
        c=[re.sub(r'<[^>]+>|\s+',' ',html.unescape(x)).strip() for x in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>',tr,re.S)]
        if len(c)>=2 and c[0]: rows[c[0]]=c[1:]
    def g(k,i=0):
        for kk,v in rows.items():
            if kk.lower().startswith(k) and len(v)>i: 
                if k=='energ': m=re.search(r'(\d+(?:[.,]\d+)?)\s*kcal',v[i]); return float(m.group(1).replace(',','.')) if m else None
                return n(v[i])
    cat=re.search(r'href="(/cs/produkty/[a-z0-9-]+)"[^>]*>[^<]*</a>\s*</li>\s*<li',s)
    out.append(dict(url=B+u,name=name,heads=heads,rows=rows,per100=dict(kcal=g('energ'),f=g('tuky'),c=g('sacharidy'),sug=g('z toho cukry') or g('cukry'),fib=g('vláknina'),p=g('bílkoviny'),salt=g('sůl')),
      portion_head=heads[1] if len(heads)>1 else None, pkcal=g('energ',1)))
    time.sleep(.3)
json.dump(out,open(sys.argv[1],'w'),ensure_ascii=False,indent=1); print(len(out),file=sys.stderr)
