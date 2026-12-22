import sys,io,urllib.request,urllib.parse,concurrent.futures as cf
R='https://raw.githubusercontent.com/zuujis-cc0/'
def raw(repo,path):
    for k in range(3):
        try: return urllib.request.urlopen(R+repo+'/HEAD/'+urllib.parse.quote(path),timeout=60).read()
        except Exception as e: err=e
    print('ERR',repo,path,err); return None
def many(items): # [(repo,path)]
    with cf.ThreadPoolExecutor(12) as x: return list(x.map(lambda a:raw(*a),items))
