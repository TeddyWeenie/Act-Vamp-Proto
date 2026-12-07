# keys.json for keysheet.py when the renderer wrote none (Volf's render_keys.py): name, ms per frame
import sys, json
out, name, n, ms = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
json.dump([dict(name=name, ms=ms, hit=False, shout=False) for _ in range(n)], open(out, "w", encoding="utf-8"), ensure_ascii=False)
