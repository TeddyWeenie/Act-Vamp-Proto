# Download a Tripo signed URL (browser User-Agent; Python's default UA gets 403). usage: python dl.py <url> <out>
import sys, urllib.request
r = urllib.request.Request(sys.argv[1], headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36"})
d = urllib.request.urlopen(r).read(); open(sys.argv[2], "wb").write(d); print(sys.argv[2], len(d))
