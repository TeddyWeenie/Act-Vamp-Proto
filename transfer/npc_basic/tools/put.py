# PUT a file to a Tripo signed upload URL with the grant's required headers. usage: python put.py <file> <url> (owner id from env TRIPO_OWNER)
import sys, urllib.request, os
f, url = sys.argv[1], sys.argv[2]; data = open(f, "rb").read()
r = urllib.request.Request(url, data=data, method="PUT", headers={"Content-Length": str(len(data)), "Content-Type": "image/png",
    "If-None-Match": "*", "X-Amz-Meta-Owner-User-Id": os.environ["TRIPO_OWNER"]})
print(os.path.basename(os.path.dirname(os.path.dirname(f))), os.path.basename(f), urllib.request.urlopen(r).status)
