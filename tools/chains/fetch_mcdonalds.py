import re, json, sys, time, urllib.request, html
UA={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36'}
B='https://www.mcdonalds.cz'
def get(u):
    for i in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=30).read().decode('utf8','replace')
        except Exception as e: err=e; time.sleep(2)
    print('ERR',u,err,file=sys.stderr); return ''
cats=['aktualni-nabidka','hovezi-burgery','kureci-a-ostatni','salaty','prilohy','omacky-a-zalivky','dezerty','napoje','snidane','mccafe','happy-meal']
urls={}
for c in cats:
    for p in re.findall(r'href="(/menu/%s/[a-z0-9-]+/)"'%c, get(B+'/menu/%s/'%c)): urls.setdefault(p,c)
print(len(urls),'products',file=sys.stderr)
def num(s):
    m=re.search(r'(<?)\s*(\d+(?:[.,]\d+)?)',s or ''); 
    return None if not m else float(m.group(2).replace(',','.'))
out=[]
for u,c in urls.items():
    s=get(B+u); s2=re.sub(r'<(script|style).*?</\1>','',s,flags=re.S)
    name=html.unescape(re.search(r'<h1[^>]*>(.*?)</h1>',s2,re.S).group(1)); name=re.sub(r'<[^>]+>|\s+',' ',name).strip()
    # every nutrition table (variants have several)
    opts={k:re.sub(r'\s+',' ',html.unescape(v)).strip() for k,v in re.findall(r'<option\s+value="([^"]+)"[^>]*>(.*?)</option>',s2,re.S)}
    rowsec=re.split(r'<div class="row ([^"]*?)w-full">',s2)
    tabs=[]; vars_=[]
    for k in range(1,len(rowsec),2):
        slug=rowsec[k].replace('active','').strip()
        for tb in re.findall(r'<table.*?</table>',rowsec[k+1],re.S): tabs.append(tb); vars_.append(opts.get(slug,slug))
    heads=[re.sub(r'<[^>]+>|\s+',' ',html.unescape(x)).strip() for x in re.findall(r'<(?:button|a|li|span)[^>]*(?:variant|size|tab)[^>]*>(.*?)</(?:button|a|li|span)>',s2,re.S)]
    for ti,tb in enumerate(tabs):
        rows={}
        for tr in re.findall(r'<tr.*?</tr>',tb,re.S):
            cells=[re.sub(r'<[^>]+>|\s+',' ',html.unescape(x)).strip() for x in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>',tr,re.S)]
            if len(cells)>=3: rows.setdefault(cells[0],[]).append(cells[1:3])
        if not rows: continue
        def v(k,i,unit=None):
            for r in rows.get(k,[]):
                if unit is None or unit in r[i]: return num(r[i])
            return None
        kc=v('Energie',0,'kcal'); kc100=v('Energie',1,'kcal')
        if kc is None: continue
        out.append(dict(url=B+u,cat=c,name=name,table=ti,n=len(tabs),var=vars_[ti],
          portion=dict(kcal=kc,f=v('Tuky',0),sat=v('Nasycené mastné kyseliny',0),c=v('Sacharidy',0),sug=v('Cukry',0),fib=v('Vláknina',0),p=v('Bílkoviny',0),salt=v('Sůl',0)),
          per100=dict(kcal=kc100,f=v('Tuky',1),c=v('Sacharidy',1),sug=v('Cukry',1),fib=v('Vláknina',1),p=v('Bílkoviny',1),salt=v('Sůl',1))))
    time.sleep(.3)
json.dump(out,open(sys.argv[1],'w'),ensure_ascii=False,indent=1)
print(len(out),'tables',file=sys.stderr)
