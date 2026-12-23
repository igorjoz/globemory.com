"""Consistent regional ownership for shared extracts and coastal points."""
import json
from zipfile import ZipFile
from shapely import STRtree, prepare, points
from shapely.geometry import shape


class Ownership:
    def __init__(self, cache, iso):
        self.files = [cache / "borders.json", cache / "VAT.geojson"]
        parts = json.loads(self.files[0].read_text())
        self.vatican = shape(json.loads(self.files[1].read_text())["features"][0]["geometry"])
        prepare(self.vatican)
        self.codes, self.shapes = zip(*[(code, shape(g)) for code, g in parts if code != "VAT"])
        prepare(self.shapes)
        self.tree = STRtree(self.shapes)
        self.islands = None
        if iso in ("AX","FI","SE"):
            # Small skerries absent from generalized polygons. Use island and
            # locality coordinates in all three neighbouring national dumps.
            labels, xy = [], []
            for area,code in (("AX","ALD"),("FI","FIN"),("SE","SWE")):
                path = cache / "regions" / area / "geo.zip"
                self.files.append(path)
                with ZipFile(path) as z:
                    for line in z.open(area+".txt"):
                        row=line.decode().split("\t")
                        x,y=float(row[5]),float(row[4])
                        if 18<x<23 and 58<y<62 and row[8]==area and (row[6]=="P" or row[7] in ("ISL","ISLS")):
                            labels.append(code)
                            xy.append((x*0.5,y))
            self.islands=STRtree(points(xy))
            self.labels=labels

    def country(self, point, address=None):
        if self.vatican.covers(point):
            return "VAT"
        matches=sorted({self.codes[i] for i in self.tree.query(point) if self.shapes[i].covers(point)})
        if matches:
            return address if address in matches else matches[0]
        if self.islands is not None and 19<point.x<21.8 and 59.4<point.y<60.9:
            idx=self.islands.query_nearest(points(point.x*0.5,point.y),max_distance=0.05,all_matches=False)
            if len(idx):
                return self.labels[idx[0]]
        # Do not let a country's own settlements claim remote points offshore.
        idx=self.tree.query_nearest(point,max_distance=0.06)
        if len(idx):
            return min(self.codes[i] for i in idx)
        return None
