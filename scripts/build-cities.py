# Builds src/data/cities.txt from GeoNames cities15000.txt (CC BY 4.0, https://www.geonames.org/).
# Usage: python3 -I scripts/build-cities.py cities15000.txt src/data/cities.txt
import sys, re, unicodedata
src, out = sys.argv[1], sys.argv[2]
latin = re.compile(r"^[A-Za-zÀ-ÖØ-öø-ÿĀ-žḀ-ỿ' .\-]+$")
rows = []
for line in open(src, encoding='utf-8'):
    f = line.rstrip('\n').split('\t')
    name, ascii_, alts, lat, lon, cc, pop = f[1], f[2], f[3], float(f[4]), float(f[5]), f[8], int(f[14] or 0)
    names = [name]
    strip = lambda t: ''.join(c for c in unicodedata.normalize('NFD', t) if unicodedata.category(c) != 'Mn')
    if ascii_ and ascii_ != name and strip(name).lower() != ascii_.lower() and latin.match(name) is None: names.append(ascii_)
    if False:
        for a in alts.split(','):
            a = a.strip()
            if a and a not in names and latin.match(a) and len(a) <= 30 and not a.isupper():
                names.append(a)
    names = [n.replace('|', ' ').replace(';', ' ') for n in names[:12]]
    rows.append((pop, f"{';'.join(names)}|{cc}|{lat:.2f}|{lon:.2f}|{pop//1000}"))
rows.sort(key=lambda r: -r[0])
open(out, 'w', encoding='utf-8').write('\n'.join(r[1] for r in rows) + '\n')
print(len(rows))
